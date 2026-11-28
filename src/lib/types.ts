// Tipi condivisi tra client, server e logica di calcolo.
import type { TeamId } from "../config/teams";

export type { TeamId };

/** Le fasi della serata, nell'ordine. Il regista passa dall'una all'altra; TV e telefoni seguono. */
export const PHASES = ["arrivi", "outfit", "squadre", "sfide", "classifica", "premiazione"] as const;
export type Phase = (typeof PHASES)[number];

export const PHASE_LABEL: Record<Phase, string> = {
  arrivi: "🚪 Arrivi",
  outfit: "👗 Torneo outfit",
  squadre: "🎨 Squadre",
  sfide: "🎲 Minigiochi",
  classifica: "🏆 Classifica squadre",
  premiazione: "👑 Premiazione outfit",
};

export type OutfitVoteStatus = "closed" | "open" | "done";

/** Fasi della gara dei costumi: si saltano se il festeggiato non la vuole. */
export const OUTFIT_PHASES: readonly Phase[] = ["outfit", "premiazione"];
/** C'è la gara dei costumi? (di base sì) */
export const outfitOn = (event: Pick<EventDoc, "outfitContest">) => event.outfitContest !== false;
/** Le fasi di questa serata, senza quelle della gara dei costumi se è spenta. */
export const activePhases = (event: Pick<EventDoc, "outfitContest">): Phase[] => PHASES.filter((p) => outfitOn(event) || !OUTFIT_PHASES.includes(p));

export interface EventDoc {
  title: string;
  /** Riga piccola sotto il titolo, es. "2026". */
  edition?: string;
  phase: Phase;
  outfitVote: OutfitVoteStatus;
  /** Le squadre sono state annunciate: i telefoni si colorano. */
  teamsRevealed: boolean;
  currentChallengeId: string | null;
  /** Ordine scelto dal regista dopo il duello del bottle flip, per sciogliere le parità di punti. */
  standingsTiebreak: TeamId[] | null;
  /** Slide della premiazione outfit. */
  revealStep: number;
  /** false = niente gara dei costumi (né torneo né premiazione): decide il festeggiato. */
  outfitContest?: boolean;
}

export interface ParticipantDoc {
  displayName: string;
  createdAt: number;
  teamId: TeamId | null;
  /** Primo accesso dal proprio telefono. */
  loggedInAt: number | null;
  /** Quando è stata salvata la foto dell'outfit (serve anche a invalidare la cache). null = niente foto. */
  photoAt: number | null;
  /** "Da che epoca arrivi?" es. "Antica Roma": compare sotto il nome in TV e nel torneo. */
  character?: string;
  /** Ha finito il suo torneo outfit. */
  outfitDoneAt?: number | null;
  /** Fuori dalle squadre apposta (fa solo il torneo outfit, o è andato via): niente minigiochi. */
  noTeam?: boolean;
}
export interface Participant extends ParticipantDoc {
  key: string;
}

export type ChallengeStatus = "shown" | "running" | "done";

/** La squadra che sta giocando adesso: il cronometro parte da `startedAt` (ora del server). */
export interface ChallengeRun {
  teamId: TeamId;
  startedAt: number;
  /** Quanti erano in squadra quando è partito il cronometro. */
  players?: number;
  /** Ripreso dopo uno Stop per sbaglio. */
  resumed?: boolean;
  /**
   * Fine del conto alla rovescia 3-2-1 (ora del server). Al primo Via è uguale a `startedAt`; quando si riprende,
   * `startedAt` è nel passato (così il tempo continua da dov'era) e il cronometro resta fermo fino a `goAt`.
   */
  goAt?: number;
}

/**
 * Stato di una sfida; il documento esiste da quando il regista la mostra.
 * Si gioca una squadra alla volta, a cronometro: conta il tempo, vince il più basso.
 */
export interface ChallengeDoc {
  status: ChallengeStatus;
  /** Tempo di ogni squadra che ha già giocato, in ms. */
  times: Partial<Record<TeamId, number>>;
  run: ChallengeRun | null;
  shownAt: number;
  /** Giocatori di ogni squadra in quella prova (fissati alla partenza): servono a riportare i tempi a 5. */
  players?: Partial<Record<TeamId, number>>;
  /** false = la regia ha spento la correzione per i giocatori in questo gioco (vale solo nei giochi "a persona"). */
  scaling?: boolean;
}
export interface ChallengeState extends ChallengeDoc {
  id: string;
}

export interface FeedDoc {
  text: string;
  at: number;
  teamId?: TeamId | null;
}
export interface FeedItem extends FeedDoc {
  id: string;
}
