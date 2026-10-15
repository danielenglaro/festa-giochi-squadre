import { TEAM_IDS, type TeamId } from "../config/teams";
import { CHALLENGES } from "../config/challenges";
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
 * Classifica per valore: con "asc" vince il più basso (i tempi), con "desc" il più alto.
 * Dentro un gruppo a pari valore decide `tiebreak` (ordine scelto dal regista) solo se lo contiene tutto.
 */
export function rankTeams(
  values: TeamNumbers,
  direction: "asc" | "desc",
  tiebreak: TeamId[] | null = null,
  teams: readonly TeamId[] = TEAM_IDS,
): Ranked {
  const groups = new Map<number, TeamId[]>();
  for (const t of teams) groups.set(values[t], [...(groups.get(values[t]) ?? []), t]);
  const sorted = [...groups.entries()].sort((a, b) => (direction === "asc" ? a[0] - b[0] : b[0] - a[0])).map(([, g]) => g);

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

/**
 * Tempi di una sfida per squadra (ms; 0 = non ha ancora giocato).
 * Con `now` include anche il tempo che sta scorrendo per la squadra in gioco (grafico dal vivo).
 */
export function challengeTimes(doc: Pick<ChallengeDoc, "times" | "run"> | undefined, now?: number): TeamNumbers {
  const times = { ...zeroTeams(), ...(doc?.times ?? {}) };
  if (doc?.run && now !== undefined) times[doc.run.teamId] = Math.max(0, now - doc.run.startedAt);
  return times;
}

/** Punti di ogni sfida, dal 1° al 4° classificato (tempi identici: stessi punti). */
export const CHALLENGE_POINTS = [4, 3, 2, 1];
/** Il massimo dei punti: primi in tutte le sfide. */
export const MAX_CHALLENGE_POINTS = CHALLENGE_POINTS[0] * CHALLENGES.length;

export interface Standings extends Ranked {
  /** Punti delle sfide finite (tutte e 4 le squadre hanno un tempo): conta la posizione, non il distacco. */
  points: TeamNumbers;
  /** Tempo totale (ms) delle sfide giocate, più le correzioni del regista: decide a parità di punti. */
  total: TeamNumbers;
  /** Quante sfide ha già giocato ogni squadra (con `now`, conta anche quella in corso). */
  played: TeamNumbers;
  /** Tempi per sfida (id sfida → ms per squadra). */
  byChallenge: Record<string, TeamNumbers>;
  /** Squadre che non hanno ancora giocato nessuna sfida. */
  notStarted: TeamId[];
}

/**
 * Classifica della fase 1: in ogni sfida il tempo più basso prende 4 punti, poi 3, 2, 1. Così una sfida andata
 * malissimo costa al massimo una posizione e si può recuperare. Vince chi ha più punti; a parità, il tempo
 * totale più basso (con le correzioni del regista). Durante le sfide, a parità di punti viene prima chi ha
 * giocato di più: chi non ha ancora giocato ha un tempo più basso solo per questo.
 */
export function standings(event: Pick<EventDoc, "adjustMs" | "standingsTiebreak">, challenges: ChallengeState[], now?: number): Standings {
  const total = zeroTeams();
  const points = zeroTeams();
  const played = zeroTeams();
  const byChallenge: Record<string, TeamNumbers> = {};
  for (const ch of CHALLENGES) {
    const doc = challenges.find((c) => c.id === ch.id);
    const times = challengeTimes(doc, now);
    byChallenge[ch.id] = times;
    for (const t of TEAM_IDS) {
      total[t] += times[t];
      if (doc?.times?.[t] !== undefined || (now !== undefined && doc?.run?.teamId === t)) played[t]++;
    }
    if (challengeComplete(doc)) {
      const { rank } = rankTeams(challengeTimes(doc), "asc");
      for (const t of TEAM_IDS) points[t] += CHALLENGE_POINTS[rank[t] - 1];
    }
  }
  for (const t of TEAM_IDS) total[t] = Math.max(0, total[t] + (event.adjustMs?.[t] ?? 0));
  const key = zeroTeams();
  // Punti (max 20) prima, poi sfide giocate, poi tempo (ms): numeri che restano interi esatti.
  for (const t of TEAM_IDS) key[t] = -points[t] * 1e11 - played[t] * 1e9 + Math.min(total[t], 1e9 - 1);
  const notStarted = TEAM_IDS.filter((t) => played[t] === 0);
  return { ...rankTeams(key, "asc", event.standingsTiebreak), points, total, played, byChallenge, notStarted };
}

/** Squadre a pari punti con un'altra: sulla TV si scoprono con un po' di suspense. */
export const tiedOnPoints = (st: Pick<Standings, "points">, t: TeamId) => TEAM_IDS.some((o) => o !== t && st.points[o] === st.points[t]);
/** Quanto dura la suspense dello spareggio sulla TV (i telefoni aspettano lo stesso tempo). */
export const TIE_SUSPENSE_MS = 3 * 600 + 4000;

/** Hanno giocato tutte le squadre? */
export function challengeComplete(doc: Pick<ChallengeDoc, "times"> | undefined): boolean {
  return TEAM_IDS.every((t) => doc?.times?.[t] !== undefined);
}
