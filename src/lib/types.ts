// Tipi condivisi tra client, server e logica di calcolo.
import type { TeamId } from "../config/teams";

export type { TeamId };

/** Le fasi della serata, nell'ordine. Il regista passa dall'una all'altra; TV e telefoni seguono. */
export const PHASES = ["arrivi", "outfit", "squadre", "sfide", "vantaggio", "caccia", "finale", "premiazione"] as const;
export type Phase = (typeof PHASES)[number];

export const PHASE_LABEL: Record<Phase, string> = {
  arrivi: "🚪 Arrivi",
  outfit: "👗 Torneo outfit",
  squadre: "🎨 Squadre",
  sfide: "💪 Sfide",
  vantaggio: "🎁 Vantaggio",
  caccia: "🗺️ Caccia al tesoro",
  finale: "🏆 Tesoro trovato",
  premiazione: "👑 Premiazione outfit",
};

export type OutfitVoteStatus = "closed" | "open" | "done";

export interface EventDoc {
  title: string;
  /** Riga piccola sotto il titolo, es. "2026". */
  edition?: string;
  phase: Phase;
  outfitVote: OutfitVoteStatus;
  /** Le squadre sono state annunciate: i telefoni si colorano. */
  teamsRevealed: boolean;
  currentChallengeId: string | null;
  /** Correzioni del regista al tempo totale delle sfide, in ms (anche negative). */
  adjustMs: Partial<Record<TeamId, number>>;
  /** Ordine scelto dal regista per sciogliere le parità (tempi identici) della classifica delle sfide. */
  standingsTiebreak: TeamId[] | null;
  huntStartedAt: number | null;
  /** Quando è stato trovato il tesoro (ferma il cronometro). */
  huntEndedAt: number | null;
  winnerTeam: TeamId | null;
  /** Slide della premiazione outfit. */
  revealStep: number;
  /** Foglietti già nascosti (guida "Nascondi i foglietti"). */
  hiddenSlips: string[];
  /** Fase "Vantaggio": la TV mostra le regole della caccia al posto della classifica. */
  huntRules?: boolean;
}

export interface ParticipantDoc {
  displayName: string;
  createdAt: number;
  teamId: TeamId | null;
  /** Primo accesso dal proprio telefono. */
  loggedInAt: number | null;
  /** Quando è stata salvata la foto dell'outfit (serve anche a invalidare la cache). null = niente foto. */
  photoAt: number | null;
  /** "Dove dovevi andare stasera?" es. "Funerale": compare sotto il nome in TV e nel torneo. */
  character?: string;
  /** Ha finito il suo torneo outfit. */
  outfitDoneAt?: number | null;
  /** Fuori dalle squadre apposta (fa solo il torneo outfit, o è andato via): niente sfide né caccia. */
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
}
export interface ChallengeState extends ChallengeDoc {
  id: string;
}

export interface QuizAttempt {
  n: number;
  option: string;
  at: number;
}

/** Avanzamento di una squadra nella caccia: pubblico, senza indizi. */
export interface HuntDoc {
  step: number;
  stepStartedAt: number;
  /** Partenza della caccia. */
  startAt: number;
  completed: { n: number; at: number }[];
  helpShown: number[];
  quizAttempts: QuizAttempt[];
  quizSolved: number[];
  dartsThreshold: number;
  wrongCodes: number;
  /** Troppi codici sbagliati di fila: si riprova dopo questo istante. */
  codeLockUntil: number;
  wrongStreak: number;
}
export interface HuntState extends HuntDoc {
  teamId: TeamId;
}

export interface FeedDoc {
  text: string;
  at: number;
  teamId?: TeamId | null;
}
export interface FeedItem extends FeedDoc {
  id: string;
}
