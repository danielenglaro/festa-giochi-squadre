import { TEAM_IDS, type TeamId } from "../config/teams";
import { nameKey } from "./names";
import type { Participant } from "./types";

/** Nomi della lista che iniziano con quanto scritto finora ("ma" → "Mario", "Maria"; "mario r" → "Mario Rossi"). */
export function matchParticipants(query: string, participants: Participant[], limit = 8): Participant[] {
  const q = nameKey(query);
  if (!q) return [];
  return participants.filter((p) => p.key.startsWith(q)).slice(0, limit);
}

export const byName = (a: Pick<Participant, "displayName">, b: Pick<Participant, "displayName">) =>
  a.displayName.localeCompare(b.displayName, "it");

/** Quanti sono in squadra (per riportare i tempi a REFERENCE_PLAYERS giocatori). */
export const teamSize = (participants: Pick<Participant, "teamId">[], teamId: TeamId) => participants.filter((p) => p.teamId === teamId).length;

export function teamMembers(participants: Participant[], teamId: TeamId): Participant[] {
  return participants.filter((p) => p.teamId === teamId).sort(byName);
}

/**
 * Distribuisce le persone senza squadra (o tutte, con `all`) tenendo le squadre il più possibile pari.
 * Restituisce le nuove assegnazioni chiave → squadra.
 */
export function balanceTeams(participants: Participant[], all: boolean, rng: () => number = Math.random): Record<string, TeamId> {
  const counts = Object.fromEntries(TEAM_IDS.map((t) => [t, 0])) as Record<TeamId, number>;
  const toPlace: Participant[] = [];
  for (const p of participants) {
    if (p.noTeam) continue; // fuori dalle squadre apposta: non si rimette dentro
    if (!all && p.teamId) counts[p.teamId]++;
    else toPlace.push(p);
  }
  const shuffled = [...toPlace];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const result: Record<string, TeamId> = {};
  for (const p of shuffled) {
    const min = Math.min(...TEAM_IDS.map((t) => counts[t]));
    const candidates = TEAM_IDS.filter((t) => counts[t] === min);
    const team = candidates[Math.floor(rng() * candidates.length)];
    counts[team]++;
    result[p.key] = team;
  }
  return result;
}
