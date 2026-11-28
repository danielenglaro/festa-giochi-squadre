import type { EventDoc } from "../lib/types";

/**
 * Documento Firestore della festa (l'app ne gestisce una sola, all'indirizzo base del sito).
 * Diverso da quello della festa di Daniele ("ho-sbagliato-evento"): stesso database, dati separati.
 */
export const EVENT_ID = "macchina-del-tempo";

/**
 * Feste passate nello stesso database e sullo stesso indirizzo: le loro password non si danno più a nessuno,
 * così chi se ne ricorda una vecchia non entra al posto di un altro. (I loro cookie non valgono qui: sono legati alla festa.)
 */
export const PAST_EVENT_IDS = ["ho-sbagliato-evento"];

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
