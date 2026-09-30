import { nameKey } from "./names";
import type { Participant, ParticipantDoc } from "./types";

/** È entrato dal proprio telefono? (i partecipanti creati prima della lista invitati contano come entrati) */
export function isJoined(p: Pick<ParticipantDoc, "joinedAt">): boolean {
  return p.joinedAt !== null;
}

/** Nomi della lista che iniziano con quanto scritto finora ("ma" → "Mario", "Maria"; "mario r" → "Mario Rossi"). */
export function matchParticipants(query: string, participants: Participant[], limit = 8): Participant[] {
  const q = nameKey(query);
  if (!q) return [];
  return participants.filter((p) => p.key.startsWith(q)).slice(0, limit);
}

/** Titolo proposto per un'esibizione: la canzone in lista, se tutti gli esibenti scelti ne hanno una sola in comune. */
export function suggestTitle(performerKeys: string[], participants: Participant[]): string {
  const byKey = new Map(participants.map((p) => [p.key, p]));
  const songs = new Set(performerKeys.map((k) => byKey.get(k)?.song?.trim()).filter((s): s is string => !!s));
  return songs.size === 1 ? [...songs][0] : "";
}

/** Quante persone possono votare un'esibizione: chi è entrato dal telefono, esclusi gli esibenti. */
export function eligibleVoters(performerKeys: string[], participants: Participant[]): number {
  return participants.filter((p) => isJoined(p) && !performerKeys.includes(p.key)).length;
}
