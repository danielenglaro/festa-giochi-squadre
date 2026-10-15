import { FieldValue } from "firebase-admin/firestore";
import type { NextRequest } from "next/server";
import { guestFrom } from "../identity";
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

/** Header con cui la pagina dice chi crede di essere (vedi src/lib/client/api.ts). */
export const EXPECTED_GUEST_HEADER = "x-guest-key";

/**
 * L'ospite che fa la richiesta (dal cookie). 401 se non è entrato o è stato tolto dalla lista.
 * Il cookie vale per tutto il browser: se in un'altra scheda è entrato un altro ospite, la pagina
 * crede ancora di essere il primo. In quel caso rifiutiamo, così non si salva nulla sulla persona sbagliata.
 */
export async function requireGuest(req: NextRequest, slug: string): Promise<Participant> {
  const guest = guestFrom(req, slug);
  if (!guest) throw new ApiError(401, "Entra con la tua password");
  const { key } = guest;
  const expected = req.headers.get(EXPECTED_GUEST_HEADER);
  if (expected && expected !== key) {
    throw new ApiError(409, "Su questo telefono è entrato un altro ospite: ricarico la pagina", "wrong-guest");
  }
  const snap = await participantsCol(slug).doc(key).get();
  if (!snap.exists) throw new ApiError(401, "Non sei più nella lista: chiedi al festeggiato");
  const data = snap.data() as ParticipantDoc;
  // Ospite cancellato e ricreato con lo stesso nome: il vecchio cookie era di un altro, si rientra con la password.
  if (data.createdAt !== guest.createdAt) throw new ApiError(401, "Entra con la tua password");
  return { key, ...data };
}

export async function requireTeam(req: NextRequest, slug: string): Promise<{ me: Participant; teamId: TeamId }> {
  const me = await requireGuest(req, slug);
  if (!me.teamId) throw new ApiError(403, "Non sei ancora in una squadra");
  return { me, teamId: me.teamId };
}

/** Notizia breve per la TV ("I Verdi hanno superato le freccette!"). */
export function feedDoc(text: string, teamId: TeamId | null = null): FeedDoc {
  return { text, at: Date.now(), teamId };
}
export const addFeed = (slug: string, text: string, teamId: TeamId | null = null) => feedCol(slug).add(feedDoc(text, teamId));

export const increment = FieldValue.increment;
