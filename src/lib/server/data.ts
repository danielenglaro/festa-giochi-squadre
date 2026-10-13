import { FieldValue } from "firebase-admin/firestore";
import type { NextRequest } from "next/server";
import { guestKeyFrom } from "../identity";
import type { ChallengeDoc, ChallengeState, EventDoc, FeedDoc, HuntDoc, Participant, ParticipantDoc, TeamId } from "../types";
import { ApiError } from "./http";
import { challengesCol, eventRef, feedCol, huntCol, participantsCol } from "./paths";

export async function loadEvent(slug: string): Promise<EventDoc> {
  const snap = await eventRef(slug).get();
  if (!snap.exists) throw new ApiError(404, "Evento non trovato");
  return snap.data() as EventDoc;
}

export async function loadParticipants(slug: string): Promise<Participant[]> {
  const snap = await participantsCol(slug).get();
  return snap.docs.map((d) => ({ key: d.id, ...(d.data() as ParticipantDoc) }));
}

export async function loadChallenges(slug: string): Promise<ChallengeState[]> {
  const snap = await challengesCol(slug).get();
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as ChallengeDoc) }));
}

export async function loadHunt(slug: string, teamId: TeamId): Promise<HuntDoc | null> {
  const snap = await huntCol(slug).doc(teamId).get();
  return snap.exists ? (snap.data() as HuntDoc) : null;
}

/** L'ospite che fa la richiesta (dal cookie). 401 se non è entrato o è stato tolto dalla lista. */
export async function requireGuest(req: NextRequest, slug: string): Promise<Participant> {
  const key = guestKeyFrom(req, slug);
  if (!key) throw new ApiError(401, "Entra con il tuo nome e la password");
  const snap = await participantsCol(slug).doc(key).get();
  if (!snap.exists) throw new ApiError(401, "Non sei più nella lista: chiedi al festeggiato");
  return { key, ...(snap.data() as ParticipantDoc) };
}

export async function requireTeam(req: NextRequest, slug: string): Promise<{ me: Participant; teamId: TeamId }> {
  const me = await requireGuest(req, slug);
  if (!me.teamId) throw new ApiError(403, "Non sei ancora in una squadra");
  return { me, teamId: me.teamId };
}

/** Notizia breve per la TV ("I Verdi hanno superato le frecciette!"). */
export function feedDoc(text: string, teamId: TeamId | null = null): FeedDoc {
  return { text, at: Date.now(), teamId };
}
export const addFeed = (slug: string, text: string, teamId: TeamId | null = null) => feedCol(slug).add(feedDoc(text, teamId));

export const increment = FieldValue.increment;
