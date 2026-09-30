import type { Performance } from "./types";

/** Quanto dura il conto alla rovescia dopo "Chiudi votazione". */
export const CLOSE_COUNTDOWN_MS = 10_000;
/** Tolleranza lato server: orologi dei telefoni e rete non sono mai perfettamente allineati. */
export const CLOSE_GRACE_MS = 2_000;

/** Secondi rimasti al conto alla rovescia (arrotondati per eccesso), o null se non è partito. */
export function secondsLeft(perf: Pick<Performance, "status" | "closesAt">, now: number): number | null {
  if (perf.status !== "open" || !perf.closesAt) return null;
  // Limite superiore: il primo istante dopo la chiusura l'orologio della pagina può essere ancora vecchio.
  return Math.min(CLOSE_COUNTDOWN_MS / 1000, Math.max(0, Math.ceil((perf.closesAt - now) / 1000)));
}

/** Il server accetta ancora voti per questa esibizione? */
export function acceptsVotes(perf: Pick<Performance, "status" | "closesAt">, now: number): boolean {
  if (perf.status !== "open") return false;
  return !perf.closesAt || now <= perf.closesAt + CLOSE_GRACE_MS;
}
