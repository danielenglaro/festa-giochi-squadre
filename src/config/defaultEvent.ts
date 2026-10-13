import { NO_ADVANTAGE } from "../lib/advantage";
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
    bonus: {},
    standingsTiebreak: null,
    advantage: { ...NO_ADVANTAGE },
    sabotage: null,
    huntStartedAt: null,
    huntEndedAt: null,
    winnerTeam: null,
    revealStep: 0,
    screen: null,
    screenMessage: null,
    hiddenSlips: [],
  };
}
