import { TEAM_IDS, type TeamId } from "../config/teams";
import { CHALLENGES, POINTS_BY_RANK, type Challenge } from "../config/challenges";
import type { ChallengeDoc, ChallengeState, EventDoc } from "./types";

export type TeamNumbers = Record<TeamId, number>;
export const zeroTeams = (): TeamNumbers => ({ rossi: 0, blu: 0, verdi: 0, gialli: 0 });

export interface Ranked {
  /** Squadre dalla migliore alla peggiore. */
  order: TeamId[];
  /** Posizione (1 = primo). Le parità non risolte condividono la posizione. */
  rank: TeamNumbers;
  /** Gruppi di squadre ancora a pari merito (da spareggiare). */
  ties: TeamId[][];
}

/**
 * Classifica per valore (più alto = meglio). Dentro un gruppo a pari valore decide `tiebreak`
 * (ordine scelto dal regista) solo se contiene tutte le squadre del gruppo.
 */
export function rankTeams(values: TeamNumbers, tiebreak: TeamId[] | null = null, teams: readonly TeamId[] = TEAM_IDS): Ranked {
  const groups = new Map<number, TeamId[]>();
  for (const t of teams) groups.set(values[t], [...(groups.get(values[t]) ?? []), t]);
  const sorted = [...groups.entries()].sort((a, b) => b[0] - a[0]).map(([, g]) => g);

  const order: TeamId[] = [];
  const rank = zeroTeams();
  const ties: TeamId[][] = [];
  for (const group of sorted) {
    const start = order.length + 1;
    const resolved = group.length === 1 || (tiebreak && group.every((t) => tiebreak.includes(t)));
    if (resolved) {
      const g = tiebreak ? [...group].sort((a, b) => tiebreak.indexOf(a) - tiebreak.indexOf(b)) : group;
      g.forEach((t, i) => (rank[t] = start + i));
      order.push(...g);
    } else {
      group.forEach((t) => (rank[t] = start));
      order.push(...group);
      ties.push(group);
    }
  }
  return { order, rank, ties };
}

export interface ChallengeResult {
  points: TeamNumbers;
  /** Posizione per squadra; 0 = non ancora arrivata (sfide a ordine). */
  rank: TeamNumbers;
  /** Parità da spareggiare (solo sfide a centri). */
  ties: TeamId[][];
}

/** Punti di una sfida: 4/3/2/1 per posizione. Le sfide a centri valgono solo quando sono chiuse. */
export function challengeResult(ch: Challenge, doc: ChallengeDoc | undefined): ChallengeResult {
  const points = zeroTeams();
  const rank = zeroTeams();
  if (!doc || doc.status === "shown") return { points, rank, ties: [] };

  if (ch.mode === "order") {
    doc.finishOrder.forEach((t, i) => {
      rank[t] = i + 1;
      points[t] = POINTS_BY_RANK[i] ?? 0;
    });
    return { points, rank, ties: [] };
  }

  const hits = { ...zeroTeams(), ...doc.hits };
  const r = rankTeams(hits, doc.tiebreak);
  if (doc.status !== "done") return { points, rank: r.rank, ties: r.ties };
  for (const t of TEAM_IDS) points[t] = POINTS_BY_RANK[r.rank[t] - 1] ?? 0;
  return { points, rank: r.rank, ties: r.ties };
}

export interface Standings extends Ranked {
  total: TeamNumbers;
  /** Punti per sfida (id sfida → punti per squadra). */
  byChallenge: Record<string, TeamNumbers>;
}

/** Classifica della fase 1: somma dei punti delle sfide più eventuali punti extra del regista. */
export function standings(event: Pick<EventDoc, "bonus" | "standingsTiebreak">, challenges: ChallengeState[]): Standings {
  const total = zeroTeams();
  const byChallenge: Record<string, TeamNumbers> = {};
  for (const ch of CHALLENGES) {
    const { points } = challengeResult(ch, challenges.find((c) => c.id === ch.id));
    byChallenge[ch.id] = points;
    for (const t of TEAM_IDS) total[t] += points[t];
  }
  for (const t of TEAM_IDS) total[t] += event.bonus?.[t] ?? 0;
  return { ...rankTeams(total, event.standingsTiebreak), total, byChallenge };
}
