import { REFERENCE_PLAYERS } from "../config/teams";

// Il vantaggio delle sfide è la soglia della prova delle freccette nella caccia: chi è primo in classifica
// (punti, a parità il tempo) ha la soglia più bassa. Con 5–6 tiri (uno a testa) un dilettante fa circa 35–55 punti in tutto:
// la prima passa quasi sempre al primo giro, l'ultima probabilmente deve ritirare. Perde solo un po' di tempo.

/** Soglia per posizione nella classifica delle sfide (1° / 2° / 3° / 4°). */
export const DARTS_BY_POSITION = [30, 40, 50, 60];

/**
 * Soglia della squadra in posizione `position` (0 = prima). Tira una freccetta a testa: con più giocatori
 * la soglia sale in proporzione (in 6, 40 → 48), così un tiro in più non è un vantaggio.
 */
export function dartsFor(position: number, players: number = REFERENCE_PLAYERS): number {
  const base = DARTS_BY_POSITION[Math.min(Math.max(position, 0), DARTS_BY_POSITION.length - 1)];
  return Math.round((base * Math.max(players, 1)) / REFERENCE_PLAYERS);
}
