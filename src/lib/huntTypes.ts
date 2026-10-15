import type { TeamId } from "../config/teams";

// Tipi della caccia al tesoro. I CONTENUTI (indizi, soluzioni, nascondigli) stanno in src/config/hunt.ts,
// che è solo lato server: al telefono arriva una "vista" ripulita (StepView) dalle API.

/** Step per squadra (0–7): l'ultimo è il finale. Un test controlla che i contenuti lo rispettino. */
export const HUNT_TOTAL_STEPS = 8;

export const ZONES = ["Esterno", "Ingresso", "Sala", "Sala giochi", "Cucina", "Bagno", "Camera", "Homegym", "Da decidere"] as const;
export type Zone = (typeof ZONES)[number];

export type CipherMode = "specchio" | "inverso" | "numeri" | "cesare_piu_1" | "tastierino";

/** Una riga della classifica dei record (stile vecchio videogioco). */
export interface ScoreRow {
  pos: string;
  nome: string;
  punti: string;
}

interface StepBase {
  n: number;
  /** Dove porta l'indizio (solo regia). */
  nascondiglio: string;
  /** Stanza, per la guida "Nascondi i foglietti" (solo per gli step con foglietto). */
  zona?: Zone;
  /** Foglietto nascosto nel nascondiglio (es. "R1"); null per freccette e finale. */
  foglietto: string | null;
  /** Aiuto mostrato quando il regista lo invia ("💡 Invia aiuto"). */
  aiuto?: string;
  /** Codice fisso senza foglietto: un numero da trovare sul posto (es. il pendolo dei Verdi). */
  codice?: string;
  /** Titolo sul telefono al posto di quello del tipo (es. "🧩 Hide and seek" invece di "🧩 Indovinello"). */
  titolo?: string;
}

export type HuntStep = StepBase &
  (
    | { tipo: "indovinello"; testo: string }
    | {
        tipo: "classifica";
        /** Le righe della classifica, dalla prima all'ultima. */
        righe: ScoreRow[];
        /** Come si risolve (solo regia). */
        soluzione: string;
      }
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
    | {
        tipo: "quiz";
        domanda: string;
        /** Risposte tra cui scegliere; senza, la squadra scrive la risposta (domanda aperta). */
        opzioni?: string[];
        corretta: string;
        /** Domanda aperta: altre risposte accettate oltre a quella giusta (i numeri valgono anche con unità, es. "47 giorni"). */
        accetta?: string[];
        /** Dopo la risposta giusta, dove cercare il foglietto. Senza foglietto la risposta giusta sblocca subito la tappa dopo. */
        testo_successo?: string;
      }
    /** Il finale è un rebus (su più righe), oppure un testo. */
    | { tipo: "finale"; rebus?: string; testo?: string; soluzione?: string }
  );

export type StepKind = HuntStep["tipo"];

/** Quello che il telefono di una squadra vede di uno step sbloccato. */
export type StepView = {
  n: number;
  /** Aiuto già sbloccato (testo); per il vocale l'aiuto è l'audio originale. */
  help: string | null;
  /** Esiste un aiuto per questo step? */
  hasHelp: boolean;
  /** Step superato: si mostra nello storico. */
  done: boolean;
  titolo?: string;
  /** Si va avanti scrivendo un numero trovato sul posto, non il codice di un foglietto. */
  fixedCode?: boolean;
} & (
  | { kind: "indovinello"; testo: string }
  | { kind: "classifica"; righe: ScoreRow[] }
  | { kind: "foto_zoom"; didascalia: string; imageUrl: string | null }
  | { kind: "cifrato"; modalita: CipherMode; istruzione: string; testo: string }
  | { kind: "rebus"; rebus: string }
  | { kind: "sfida_frecciette"; testo: string; soglia: number }
  | { kind: "vocale"; reversedUrl: string | null; originalUrl: string | null }
  /** opzioni null = domanda aperta; eliminated sono le risposte sbagliate già provate; prima di retryAt (ora del server) non si risponde. */
  | { kind: "quiz"; domanda: string; opzioni: string[] | null; eliminated: string[]; retryAt: number | null; solved: boolean; successo: string | null }
  | { kind: "finale"; rebus: string | null; testo: string | null }
);

export interface HuntMe {
  teamId: TeamId;
  /** La caccia non è ancora partita per questa squadra. */
  waiting: boolean;
  /** Partenza scaglionata: quando parte (ms). */
  startAt: number | null;
  current: number;
  steps: StepView[];
  /** Cosa serve per andare avanti dallo step corrente. */
  next: "code" | "darts" | "quiz" | "treasure" | "won" | "lost";
  /** Dopo un codice sbagliato non si può riprovare fino a qui (ora del server). */
  codeLockUntil: number;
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
