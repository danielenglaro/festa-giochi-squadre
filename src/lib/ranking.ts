import { REFERENCE_PLAYERS, TEAM_IDS, type TeamId } from "../config/teams";
import { CHALLENGES } from "../config/challenges";
import type { ChallengeDoc, ChallengeRun, ChallengeState, EventDoc } from "./types";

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
export function rawChallengeTimes(doc: Pick<ChallengeDoc, "times" | "run"> | undefined, now?: number): TeamNumbers {
  const times = { ...zeroTeams(), ...(doc?.times ?? {}) };
  if (doc?.run && now !== undefined) times[doc.run.teamId] = runElapsed(doc.run, now);
  return times;
}

/** Quando finisce il conto alla rovescia di questa prova. */
export const runGoAt = (run: Pick<ChallengeRun, "startedAt" | "goAt">) => run.goAt ?? run.startedAt;

/** Tempo trascorso di chi sta giocando: durante il 3-2-1 resta fermo (a zero, o a dov'era se ha ripreso). */
export function runElapsed(run: Pick<ChallengeRun, "startedAt" | "goAt">, now: number): number {
  return Math.max(0, Math.max(now, runGoAt(run)) - run.startedAt);
}

/** Giocatori della squadra in quella prova (quelli fissati alla partenza del cronometro), se noti. */
export function challengePlayers(doc: Pick<ChallengeDoc, "run" | "players"> | undefined, t: TeamId): number | undefined {
  return doc?.players?.[t] ?? (doc?.run?.teamId === t ? doc.run.players : undefined);
}

/**
 * La correzione per i giocatori vale in questo gioco? Solo nei giochi "a persona", e la regia può spegnerla
 * per il singolo gioco (es. chi è in più sta fuori e giocano tutti in 5).
 */
export function scalingOn(doc: (Pick<ChallengeDoc, "scaling"> & { id?: string }) | undefined, id = doc?.id): boolean {
  return !!CHALLENGES.find((c) => c.id === id)?.perPerson && doc?.scaling !== false;
}

/**
 * Tempi VALIDI del gioco: nei giochi "a persona" (si gioca uno dopo l'altro) il tempo è riportato a REFERENCE_PLAYERS
 * giocatori, es. 60 s in 6 → 50 s. Gli altri giochi, e i tempi senza numero di giocatori, restano come cronometrati.
 */
export function challengeTimes(
  doc: (Pick<ChallengeDoc, "times" | "run" | "players" | "scaling"> & { id?: string }) | undefined,
  now?: number,
): TeamNumbers {
  const times = rawChallengeTimes(doc, now);
  if (!scalingOn(doc)) return times;
  for (const t of TEAM_IDS) {
    const players = challengePlayers(doc, t);
    if (players && players !== REFERENCE_PLAYERS) times[t] = Math.round((times[t] * REFERENCE_PLAYERS) / players);
  }
  return times;
}

/** Punti di ogni sfida, dal 1° al 4° classificato (tempi identici: stessi punti). */
export const CHALLENGE_POINTS = [4, 3, 2, 1];
/** Il massimo dei punti: primi in tutte le sfide. */
export const MAX_CHALLENGE_POINTS = CHALLENGE_POINTS[0] * CHALLENGES.length;

/** Tempo di una squadra in una sfida già giocata: quello valido e, se è stato corretto per i giocatori, quello cronometrato. */
export function teamTime(
  doc: (Pick<ChallengeDoc, "times" | "run" | "players" | "scaling"> & { id?: string }) | undefined,
  t: TeamId,
): { ms: number; raw: number; players: number | null } | null {
  const raw = doc?.times?.[t];
  if (raw === undefined) return null;
  const ms = challengeTimes(doc)[t];
  return { ms, raw, players: ms !== raw ? (challengePlayers(doc, t) ?? null) : null };
}

/** "⚖️ 1:00 in 6": il tempo vero accanto a quello corretto (vuoto se non è stato corretto). */
export const scaledNote = (time: { raw: number; players: number | null } | null, fmt: (ms: number) => string) =>
  time?.players ? `⚖️ ${fmt(time.raw)} in ${time.players}` : "";

export interface Standings extends Ranked {
  /** Punti dei giochi finiti (tutte e 4 le squadre hanno un tempo): conta la posizione, non il distacco. */
  points: TeamNumbers;
  /** Quanti giochi ha già giocato ogni squadra (con `now`, conta anche quello in corso). */
  played: TeamNumbers;
  /** Squadre che non hanno ancora giocato nessun gioco. */
  notStarted: TeamId[];
}

/**
 * Classifica dei minigiochi: in ogni gioco il tempo più basso prende 4 punti, poi 3, 2, 1. Così un gioco andato
 * malissimo costa al massimo qualche punto e si recupera. Vince chi ha più punti; a parità di punti non conta il
 * tempo: si fa il duello del bottle flip e la regia segna l'ordine (`standingsTiebreak`).
 * I punti si calcolano sempre dai tempi salvati: un tempo corretto dalla regia cambia subito la classifica.
 */
export function standings(event: Pick<EventDoc, "standingsTiebreak">, challenges: ChallengeState[], now?: number): Standings {
  const points = zeroTeams();
  const played = zeroTeams();
  for (const ch of CHALLENGES) {
    const doc = challenges.find((c) => c.id === ch.id);
    for (const t of TEAM_IDS) {
      if (doc?.times?.[t] !== undefined || (now !== undefined && doc?.run?.teamId === t)) played[t]++;
    }
    if (challengeComplete(doc)) {
      const { rank } = rankTeams(challengeTimes(doc), "asc");
      for (const t of TEAM_IDS) points[t] += CHALLENGE_POINTS[rank[t] - 1];
    }
  }
  const negative = zeroTeams();
  for (const t of TEAM_IDS) negative[t] = -points[t];
  const notStarted = TEAM_IDS.filter((t) => played[t] === 0);
  return { ...rankTeams(negative, "asc", event.standingsTiebreak), points, played, notStarted };
}

/** Hanno giocato tutte le squadre? */
export function challengeComplete(doc: Pick<ChallengeDoc, "times"> | undefined): boolean {
  return TEAM_IDS.every((t) => doc?.times?.[t] !== undefined);
}
