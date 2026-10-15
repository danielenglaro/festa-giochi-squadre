// Fase 1: le sfide di gruppo. Si gioca una squadra alla volta, a cronometro: ogni sfida dà 4-3-2-1 punti
// per posizione, vince chi ne ha di più (a parità, il tempo totale più basso). La descrizione compare sui telefoni e sulla TV quando il regista mostra la sfida.

export interface Challenge {
  id: string;
  title: string;
  emoji: string;
  /** Come si gioca, per chi legge dal telefono. Il cronometro si ferma quando la squadra ha finito. */
  description: string;
  /** Si gioca uno dopo l'altro: in più persone ci vuole di più, quindi il tempo si riporta a 5 giocatori. */
  perPerson?: boolean;
}

const PER_PERSON_NOTE = " Per una squadra più numerosa il tempo viene riportato a 5 persone.";

export const CHALLENGES: Challenge[] = [
  {
    id: "penna",
    title: "Penna nella bottiglia",
    emoji: "🖊️",
    description:
      "Una penna legata a 6 fili: ognuno di voi tiene un filo. Tutti insieme dovete infilare la penna nel collo della bottiglia. Il cronometro si ferma quando la penna è dentro.",
  },
  {
    id: "cucchiaio",
    title: "Pallina col cucchiaio",
    emoji: "🥄",
    description:
      "Cucchiaio in bocca: la pallina da ping pong deve passare da tutti i membri della squadra senza usare le mani. Se cade, si riparte dal primo! Il cronometro si ferma quando arriva all'ultimo." +
      PER_PERSON_NOTE,
    perPerson: true,
  },
  {
    id: "torre",
    title: "Torre di bicchieri",
    emoji: "🥤",
    description:
      "Costruite una piramide da 10 bicchieri usando una sola mano a testa. L'ultimo bicchiere in cima lo mette un compagno bendato, guidato solo dalla vostra voce. Il cronometro si ferma quando la piramide è completa.",
  },
  {
    id: "bicchieri",
    title: "Pallina nei bicchieri",
    emoji: "🏓",
    description:
      "A turno, ognuno tira la pallina da ping pong finché non fa centro in un bicchiere, poi passa al prossimo. Il cronometro si ferma quando tutta la squadra ha fatto centro." +
      PER_PERSON_NOTE,
    perPerson: true,
  },
];
