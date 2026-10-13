// Fase 1: le sfide di gruppo. La descrizione compare sui telefoni e sulla TV quando il regista mostra la sfida.

export type ChallengeMode = "order" | "hits";

export interface Challenge {
  id: string;
  title: string;
  emoji: string;
  /** Come si gioca, per chi legge dal telefono. */
  description: string;
  /** "order" = conta l'ordine di arrivo; "hits" = vince chi fa più centri. */
  mode: ChallengeMode;
}

export const CHALLENGES: Challenge[] = [
  {
    id: "penna",
    title: "Penna nella bottiglia",
    emoji: "🖊️",
    description:
      "Una penna legata a 6 fili: ognuno di voi tiene un filo. Tutti insieme dovete infilare la penna nel collo della bottiglia. Vince la squadra che ci riesce per prima!",
    mode: "order",
  },
  {
    id: "cucchiaio",
    title: "Pallina col cucchiaio",
    emoji: "🥄",
    description:
      "Cucchiaio in bocca: la pallina da ping pong deve passare da tutti i membri della squadra senza usare le mani. Se cade, si riparte dal primo!",
    mode: "order",
  },
  {
    id: "torre",
    title: "Torre di bicchieri",
    emoji: "🥤",
    description:
      "Costruite una piramide da 10 bicchieri usando una sola mano a testa. L'ultimo bicchiere in cima lo mette un compagno bendato, guidato solo dalla vostra voce.",
    mode: "order",
  },
  {
    id: "bicchieri",
    title: "Pallina nei bicchieri",
    emoji: "🏓",
    description: "A turno, ognuno tira 2 palline da ping pong nei bicchieri. Vince la squadra che fa più centri!",
    mode: "hits",
  },
];

/** Punti per posizione: 1° = 4, 2° = 3, 3° = 2, 4° = 1. */
export const POINTS_BY_RANK = [4, 3, 2, 1];
