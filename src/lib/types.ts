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

/** Vantaggi per la caccia, in base alla classifica delle sfide (spec §5). Combinabili. */
export interface AdvantageSettings {
  /** Soglia frecciette graduata (60/80/100/120) invece di 100 per tutti. */
  darts: boolean;
  /** Partenze scaglionate (0/1/2/3 minuti). */
  stagger: boolean;
  /** Jolly per chiedere un aiuto (3/2/1/0). */
  jolly: boolean;
  /** La prima sceglie una squadra a cui dare una penalità. */
  sabotage: boolean;
}

export interface Sabotage {
  target: TeamId;
  text: string;
}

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
  /** Punti extra/correzioni del regista, per squadra. */
  bonus: Partial<Record<TeamId, number>>;
  /** Ordine scelto dal regista per sciogliere le parità della classifica finale delle sfide. */
  standingsTiebreak: TeamId[] | null;
  advantage: AdvantageSettings;
  sabotage: Sabotage | null;
  huntStartedAt: number | null;
  /** Quando è stato trovato il tesoro (ferma il cronometro). */
  huntEndedAt: number | null;
  winnerTeam: TeamId | null;
  /** Slide della premiazione outfit. */
  revealStep: number;
  /** La TV mostra questa fase invece di quella in corso (null = segue la serata). */
  screen: Phase | null;
  /** Messaggio libero a tutto schermo sulla TV. */
  screenMessage: string | null;
  /** Foglietti già nascosti (guida "Nascondi i foglietti"). */
  hiddenSlips: string[];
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
}
export interface Participant extends ParticipantDoc {
  key: string;
}

export type ChallengeStatus = "shown" | "running" | "done";

/** Stato di una sfida; il documento esiste da quando il regista la mostra. */
export interface ChallengeDoc {
  status: ChallengeStatus;
  /** Sfide "order": squadre nell'ordine di arrivo. */
  finishOrder: TeamId[];
  /** Sfide "hits": centri per squadra. */
  hits: Partial<Record<TeamId, number>>;
  /** Spareggio: ordine scelto dal regista tra le squadre a pari centri. */
  tiebreak: TeamId[] | null;
  shownAt: number;
}
export interface ChallengeState extends ChallengeDoc {
  id: string;
}

export interface QuizAttempt {
  n: number;
  option: string;
  penalty: string;
  at: number;
}

/** Avanzamento di una squadra nella caccia: pubblico, senza indizi. */
export interface HuntDoc {
  step: number;
  stepStartedAt: number;
  /** Partenza (con l'eventuale ritardo del vantaggio). */
  startAt: number;
  completed: { n: number; at: number }[];
  jollyLeft: number;
  jollyUsed: number[];
  helpShown: number[];
  quizAttempts: QuizAttempt[];
  quizSolved: number[];
  dartsThreshold: number;
  wrongCodes: number;
  /** Troppi codici sbagliati di fila: si riprova dopo questo istante. */
  codeLockUntil: number;
  wrongStreak: number;
  /** Penalità di sabotaggio ricevuta (testo). */
  sabotage: string | null;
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
