// Tipi condivisi tra client, server e logica di calcolo.

export type EventStatus = "lobby" | "running" | "finished" | "revealing";
export type PerformanceStatus = "pending" | "open" | "closed";

export const STAT_IDS = [
  "divisive",
  "consensus",
  "judges",
  "perfectJuror",
  "soulmates",
  "tens",
  "fastest",
  "histogram",
] as const;
export type StatId = (typeof STAT_IDS)[number];

export interface EventSettings {
  /** Etichette per adattare l'app a eventi diversi dal karaoke. */
  labels: {
    performance: string; // es. "esibizione"
    performances: string; // es. "esibizioni"
    performer: string; // es. "cantante"
    performanceTitle: string; // es. "canzone"
    emoji: string; // es. "🎤"
  };
  /** Mostra il punteggio medio appena si chiude ogni esibizione (default: no, suspense fino al reveal). */
  showScoreAfterEach: boolean;
  /** Voti minimi perché un'esibizione entri in classifica. */
  minVotes: number;
  /** Come aggregare chi si esibisce più volte nella classifica per persona. */
  personAggregation: "avg" | "best";
  statsEnabled: StatId[];
}

export interface EventDoc {
  title: string;
  /** Riga piccola sotto il titolo, es. "2026". */
  edition?: string;
  subtitle?: string;
  scoreMin: number;
  scoreMax: number;
  status: EventStatus;
  currentPerformanceId: string | null;
  revealStep: number;
  /** true = si entra solo con un nome della lista invitati. */
  joinLocked: boolean;
  settings: EventSettings;
}

export interface ParticipantDoc {
  displayName: string;
  createdAt: number;
  /**
   * Quando è entrato dal proprio telefono. null = in lista ma non ancora entrato.
   * Assente nei partecipanti creati prima della lista invitati: contano come entrati.
   */
  joinedAt?: number | null;
  /** Canzone prevista (facoltativa): precompila il titolo quando il regista apre il voto. */
  song?: string;
}
export interface Participant extends ParticipantDoc {
  key: string;
}

export interface PerformanceDoc {
  title: string;
  position: number;
  performerKeys: string[];
  status: PerformanceStatus;
  openedAt: number | null;
  closedAt: number | null;
  voteCount: number;
  /** Il regista ha chiesto di chiudere: si vota ancora fino a questo istante (conto alla rovescia). */
  closesAt?: number | null;
  /** Valorizzato alla chiusura solo se settings.showScoreAfterEach. */
  revealedAvg?: number | null;
}
export interface Performance extends PerformanceDoc {
  id: string;
}

export interface VoteDoc {
  performanceId: string;
  voterKey: string;
  score: number;
  createdAt: number;
  updatedAt: number;
}
