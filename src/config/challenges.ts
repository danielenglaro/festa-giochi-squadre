// I minigiochi. Si gioca una squadra alla volta, a cronometro: ogni gioco dà 4-3-2-1 punti per posizione,
// vince chi ne ha di più (a parità di punti: duello del bottle flip). La descrizione compare sui telefoni e sulla TV
// quando il regista mostra il gioco.

/**
 * Conto alla rovescia 3-2-1 prima di ogni Via e di ogni Riprendi: il cronometro parte alla fine.
 * I tempi seguono il suono public/audio/via.m4a (misurati sul file): "3" all'inizio, "2" a 1,008 s,
 * "1" a 1,990 s, "VIA" a 3,016 s.
 */
export const COUNTDOWN_MS = 3016;
const COUNTDOWN_STEPS_MS = [1008, 1990];

/** Il numero da mostrare quando mancano `remainingMs` al VIA (3, 2 o 1), al tempo col suono. */
export function countdownNumber(remainingMs: number): number {
  const elapsed = COUNTDOWN_MS - remainingMs;
  return elapsed < COUNTDOWN_STEPS_MS[0] ? 3 : elapsed < COUNTDOWN_STEPS_MS[1] ? 2 : 1;
}

export interface Challenge {
  id: string;
  title: string;
  emoji: string;
  /** Come si gioca, per chi legge dal telefono. Il cronometro si ferma quando la squadra ha finito. */
  description: string;
  /**
   * Lo fanno tutti, uno dopo l'altro: in più persone ci vuole di più, quindi il tempo si riporta a REFERENCE_PLAYERS
   * giocatori. Nei giochi senza questo flag il compito è lo stesso per tutti e i giocatori si danno solo il cambio.
   * La regia può spegnere la correzione per un singolo gioco (es. se chi è in più sta fuori).
   */
  perPerson?: boolean;
  /** Video che spiega il gioco, sulla TV quando viene mostrato: file in public/video/ (es. "/video/cucchiaio.mp4"). */
  video?: string;
}

export const CHALLENGES: Challenge[] = [
  {
    id: "pingpong",
    title: "Ping pong nei bicchieri",
    emoji: "🏓",
    description:
      "I bicchieri sono messi a triangolo. A turno lanciate la pallina da ping pong: quando entra in un bicchiere, quel bicchiere è fatto. Vi date il cambio a ogni lancio. Il cronometro si ferma quando c'è una pallina in ogni bicchiere.",
  },
  {
    id: "cucchiaio",
    title: "Pallina col cucchiaio",
    emoji: "🥄",
    description:
      "In fila, ognuno con un cucchiaio in bocca. La pallina da ping pong passa da un cucchiaio all'altro, senza mani, fino all'ultimo che la fa cadere nel cesto. Se cade, si riparte dal primo! Il cronometro si ferma quando la pallina è nel cesto.",
    perPerson: true,
  },
  {
    id: "biscotto",
    video: "/video/biscotto.mp4",
    title: "Biscotto dalla fronte alla bocca",
    emoji: "🍪",
    description:
      "Uno alla volta: biscotto sulla fronte e, muovendo solo la faccia, fatelo scendere fino in bocca. Senza mani! Se cade, si rimette sulla fronte. Appena uno ce la fa, tocca al prossimo. Il cronometro si ferma quando ce l'hanno fatta tutti.",
    perPerson: true,
  },
  {
    id: "percorso",
    video: "/video/percorso.mp4",
    title: "Percorso col palloncino",
    emoji: "🎈",
    description:
      "Sul tavolo c'è un percorso con gli ostacoli. Uno alla volta, gonfiate un palloncino e usate la sua aria per spingere la pallina da ping pong fino al traguardo. Niente mani! Il cronometro si ferma quando l'ultimo ha portato la pallina al traguardo.",
    perPerson: true,
  },
  {
    id: "piramide",
    video: "/video/piramide.mp4",
    title: "Piramide col palloncino",
    emoji: "🥤",
    description:
      "Palloncino sgonfio in bocca: infilatelo in un bicchiere e gonfiatelo, così si allarga e lo tiene. Senza mani, portate un bicchiere alla volta e costruite la piramide, dandovi il cambio a ogni bicchiere. Il cronometro si ferma quando la piramide è finita.",
  },
  {
    id: "bottiglia",
    video: "/video/bottiglia.mp4",
    title: "Bicchiere sulla bottiglia",
    emoji: "🍾",
    description:
      "Con un colpetto fate saltare un bicchiere dal bordo del tavolo: deve finire infilato sopra la bottiglia. Tre tentativi a testa, poi tocca al prossimo; finito il giro si ricomincia dal primo. Il cronometro si ferma appena il bicchiere resta sulla bottiglia.",
  },
  {
    id: "lattine",
    video: "/video/lattine.mp4",
    title: "Lattine soffiate",
    emoji: "🥫",
    description:
      "Uno alla volta, soffiate sulla pila di lattine vuote per portarla oltre il traguardo, senza farla cadere. Se cade, si rimette su alla partenza. Il cronometro si ferma quando l'ultimo ha passato il traguardo.",
    perPerson: true,
  },
  {
    id: "piano",
    video: "/video/piano.mp4",
    title: "Piano inclinato",
    emoji: "🎱",
    description:
      "Il tavolo è inclinato e in mezzo c'è un ostacolo. A turno lanciate la pallina del biliardino sul piano: deve finire in uno dei bicchieri appesi. Vi date il cambio a ogni lancio. Il cronometro si ferma quando tutti i bicchieri hanno una pallina.",
  },
  {
    id: "bulloni",
    video: "/video/bulloni.mp4",
    title: "Bulloni con lo stuzzicadenti",
    emoji: "🔩",
    description:
      "Con uno stuzzicadenti grosso tenuto in bocca, prendete un bullone e mettetelo sulla pila. Senza mani! Vi date il cambio a ogni bullone. Il cronometro si ferma quando nella pila ci sono tutti e 10 i bulloni.",
  },
  {
    id: "moneta",
    video: "/video/moneta.mp4",
    title: "Moneta nella forchetta",
    emoji: "🪙",
    description:
      "In fondo al tavolo c'è una forchetta. Fate rotolare una moneta dall'altra parte del tavolo: deve infilarsi tra i rebbi della forchetta. Tre tentativi a testa, poi tocca al prossimo; finito il giro si ricomincia dal primo. Il cronometro si ferma appena una moneta resta nella forchetta.",
  },
  {
    id: "testa",
    title: "Bicchiere in testa",
    emoji: "🚶",
    description:
      "Uno alla volta, attraversate la sala con un bicchiere in testa, senza toccarlo. Se cade, si torna alla partenza. All'arrivo si passa il bicchiere al prossimo. Il cronometro si ferma quando sono arrivati tutti.",
    perPerson: true,
  },
  {
    id: "cintura",
    video: "/video/cintura.mp4",
    title: "Pallina nella cintura",
    emoji: "🎄",
    description:
      "Uno alla volta, indossate la cintura col bicchiere davanti e la pallina appesa al filo. Muovendo solo il bacino, fate entrare la pallina nel bicchiere. Senza mani! Appena uno ce la fa, tocca al prossimo. Il cronometro si ferma quando ce l'hanno fatta tutti.",
    perPerson: true,
  },
];

/** Lo spareggio a pari punti, fuori classifica: lo giocano solo le squadre pari, la regia segna chi vince. */
export const DUEL = {
  title: "Duello del bottle flip",
  emoji: "⚔️",
  video: "/video/duello.mp4",
  description:
    "Una bottiglia al centro del tavolo, su una linea con 4 posizioni per parte. A turno, uno per squadra fa un bottle flip con una bottiglia piena solo sul fondo: se resta in piedi, la bottiglia del centro si sposta di una posizione verso gli avversari. Vince chi la porta fino in fondo al lato avversario.",
};
