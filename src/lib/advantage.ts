import type { AdvantageSettings } from "./types";

/** Valori per posizione in classifica (1° / 2° / 3° / 4°), spec §5. */
export const ADVANTAGE_TABLE = {
  darts: [60, 80, 100, 120],
  delayMinutes: [0, 1, 2, 3],
  jolly: [3, 2, 1, 0],
};
export const DEFAULT_DARTS = 100;

export const NO_ADVANTAGE: AdvantageSettings = { darts: false, stagger: false, jolly: false, sabotage: false };

export interface Advantage {
  darts: number;
  delayMinutes: number;
  jolly: number;
  /** Solo la prima: può sabotare un'altra squadra. */
  canSabotage: boolean;
}

/** Vantaggio della squadra arrivata in posizione `position` (0 = prima). */
export function advantageFor(position: number, s: AdvantageSettings): Advantage {
  const pick = (values: number[]) => values[Math.min(Math.max(position, 0), values.length - 1)];
  return {
    darts: s.darts ? pick(ADVANTAGE_TABLE.darts) : DEFAULT_DARTS,
    delayMinutes: s.stagger ? pick(ADVANTAGE_TABLE.delayMinutes) : 0,
    jolly: s.jolly ? pick(ADVANTAGE_TABLE.jolly) : 0,
    canSabotage: s.sabotage && position === 0,
  };
}

/** "Soglia 60 · parte subito · 3 jolly" */
export function describeAdvantage(a: Advantage): string[] {
  const parts = [`🎯 Soglia ${a.darts}`];
  parts.push(a.delayMinutes ? `⏱️ Parte dopo ${a.delayMinutes} min` : "🚀 Parte subito");
  if (a.jolly) parts.push(`🃏 ${a.jolly} jolly`);
  if (a.canSabotage) parts.push("😈 Sabotaggio");
  return parts;
}
