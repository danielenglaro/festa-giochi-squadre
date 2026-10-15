import type { EventDoc } from "../lib/types";

/** Documento Firestore della festa (l'app ne gestisce una sola, all'indirizzo base del sito). */
export const EVENT_ID = "ho-sbagliato-evento";

export function defaultEvent(title: string): EventDoc {
  return {
    title,
    phase: "arrivi",
    outfitVote: "closed",
    teamsRevealed: false,
    currentChallengeId: null,
    adjustMs: {},
    standingsTiebreak: null,
    huntStartedAt: null,
    huntEndedAt: null,
    winnerTeam: null,
    revealStep: 0,
    hiddenSlips: [],
    huntRules: false,
  };
}
