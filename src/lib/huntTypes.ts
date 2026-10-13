// Tipi della caccia al tesoro. I CONTENUTI (indizi, soluzioni, nascondigli) stanno in src/config/hunt.ts,
// che è solo lato server: al telefono arriva una "vista" ripulita (StepView) dalle API.

/** Step per squadra (0–7): l'ultimo è il finale. Un test controlla che i contenuti lo rispettino. */
export const HUNT_TOTAL_STEPS = 8;

export const ZONES = ["Esterno", "Ingresso", "Sala", "Sala giochi", "Cucina", "Bagno", "Camera", "Homegym"] as const;
export type Zone = (typeof ZONES)[number];

export type CipherMode = "specchio" | "inverso" | "numeri" | "cesare_piu_1";

interface StepBase {
  n: number;
  /** Dove porta l'indizio (solo regia). */
  nascondiglio: string;
  /** Stanza, per la guida "Nascondi i foglietti" (solo per gli step con foglietto). */
  zona?: Zone;
  /** Foglietto nascosto nel nascondiglio (es. "R1"); null per frecciette e finale. */
  foglietto: string | null;
  /** Aiuto mostrato se il regista lo invia o la squadra usa un jolly. */
  aiuto?: string;
}

export type HuntStep = StepBase &
  (
    | { tipo: "indovinello"; testo: string }
    | {
        tipo: "foto_zoom";
        didascalia: string;
        /** Cosa fotografare (solo regia). */
        cosaFotografare: string;
        /** File in assets/ senza estensione (es. "foto/rossi_forno" → assets/foto/rossi_forno.jpg). */
        immagine: string;
      }
    | { tipo: "cifrato"; modalita: CipherMode; istruzione: string; testo_chiaro?: string; testo_mostrato?: string; soluzione?: string }
    | { tipo: "rebus"; rebus: string; soluzione: string }
    | { tipo: "sfida_frecciette"; testo: string }
    | {
        tipo: "vocale";
        testo_registrazione: string;
        /** Prefisso dei file in assets/ (es. "audio/rossi" → assets/audio/rossi_originale.mp3 e rossi_contrario.mp3). */
        audio: string;
      }
    | { tipo: "quiz"; domanda: string; opzioni: string[]; corretta: string; testo_successo: string }
    | { tipo: "finale"; testo: string }
  );

export type StepKind = HuntStep["tipo"];

/** Quello che il telefono di una squadra vede di uno step sbloccato. */
export type StepView = {
  n: number;
  /** Aiuto già sbloccato (testo); per il vocale l'aiuto è l'audio originale. */
  help: string | null;
  /** Esiste un aiuto per questo step? (per il pulsante jolly) */
  hasHelp: boolean;
  /** Step superato: si mostra nello storico. */
  done: boolean;
} & (
  | { kind: "indovinello"; testo: string }
  | { kind: "foto_zoom"; didascalia: string; imageUrl: string | null }
  | { kind: "cifrato"; modalita: CipherMode; istruzione: string; testo: string }
  | { kind: "rebus"; rebus: string }
  | { kind: "sfida_frecciette"; testo: string; soglia: number }
  | { kind: "vocale"; reversedUrl: string | null; originalUrl: string | null }
  | { kind: "quiz"; domanda: string; opzioni: string[]; eliminated: string[]; solved: boolean; successo: string | null }
  | { kind: "finale"; testo: string }
);

export interface HuntMe {
  teamId: string;
  /** La caccia non è ancora partita per questa squadra. */
  waiting: boolean;
  /** Partenza scaglionata: quando parte (ms). */
  startAt: number | null;
  current: number;
  steps: StepView[];
  jollyLeft: number;
  /** Cosa serve per andare avanti dallo step corrente. */
  next: "code" | "darts" | "quiz" | "treasure" | "won" | "lost";
  totalSteps: number;
}

/** Riga della guida "Nascondi i foglietti" e della pagina di stampa (solo regia). */
export interface SlipInfo {
  id: string;
  teamId: string;
  step: number;
  nascondiglio: string;
  zona: Zone;
  code: string;
}
