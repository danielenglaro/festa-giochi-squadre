import type { EventDoc } from "../lib/types";

/**
 * Documento Firestore della festa (l'app ne gestisce una sola, all'indirizzo base del sito).
 * Diverso da quello della festa di Daniele ("ho-sbagliato-evento"): stesso database, dati separati.
 */
export const EVENT_ID = "macchina-del-tempo";

export function defaultEvent(title: string): EventDoc {
  return {
    title,
    phase: "arrivi",
    outfitVote: "closed",
    teamsRevealed: false,
    currentChallengeId: null,
    standingsTiebreak: null,
    revealStep: 0,
    outfitContest: true,
  };
}
