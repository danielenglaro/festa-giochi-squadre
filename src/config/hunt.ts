import "server-only";
import type { TeamId } from "./teams";
import type { HuntStep, Zone } from "../lib/huntTypes";

// Contenuti della caccia al tesoro. SOLO LATO SERVER: questo file non deve mai
// finire nel JavaScript dei telefoni, altrimenti gli indizi si leggerebbero dal codice della pagina.

/* ------------------------------------------------------------------ */
/* Tappe ancora da scrivere: anteprima e pagina "Prepara" le elencano finché c'è TBD.                */
/* ------------------------------------------------------------------ */
export const TBD = "⏳ DA DECIDERE";

// Segnaposti delle tappe ancora da scrivere: la modalità è già decisa, il contenuto no.
type Draft<T extends HuntStep["tipo"]> = Omit<Extract<HuntStep, { tipo: T }>, "n">;
const SPOT: { nascondiglio: string; zona: Zone } = { nascondiglio: TBD, zona: "Da decidere" };

const tbdIndovinello = (foglietto: string, spot = SPOT): Draft<"indovinello"> => ({ ...spot, foglietto, tipo: "indovinello", testo: TBD });
const tbdVocale = (foglietto: string, audio: string, spot = SPOT): Draft<"vocale"> => ({
  ...spot,
  foglietto,
  tipo: "vocale",
  testo_registrazione: TBD,
  audio,
  aiuto: "Ascoltate il messaggio originale qui sotto.",
});
const tbdTastierino = (foglietto: string, spot = SPOT): Draft<"cifrato"> => ({
  ...spot,
  foglietto,
  tipo: "cifrato",
  modalita: "tastierino",
  istruzione: "",
  testo_chiaro: "DA DECIDERE",
  aiuto: "Aprite il tastierino del telefono e guardate cosa c'è scritto sotto i numeri.",
});
const tbdHide = (foglietto: string, spot = SPOT): Draft<"indovinello"> => ({
  ...spot,
  foglietto,
  tipo: "indovinello",
  titolo: "🧩 Hide and seek",
  testo: TBD,
  aiuto: "La risposta è nascosta dentro la frase.",
});
const tbdQuiz = (): Draft<"quiz"> => ({
  nascondiglio: "Nessun foglietto: la risposta giusta sblocca la tappa dopo",
  foglietto: null,
  tipo: "quiz",
  domanda: TBD,
  corretta: TBD,
});

/** Le tappe ancora da scrivere, es. "Blu tappa 1". */
export const missingPlaceholders = (): string[] =>
  Object.entries(HUNT).flatMap(([team, steps]) =>
    steps.filter((s) => JSON.stringify(s).includes(TBD) || s.nascondiglio === TBD).map((s) => `${team[0].toUpperCase()}${team.slice(1)} tappa ${s.n + 1}`),
  );

export const COMMON = {
  frecciette:
    "Prima di proseguire dovete superare la prova delle freccette.\n" +
    "Raggiungete Daniele alla postazione: ognuno tira una freccetta e la somma deve arrivare almeno a:",
};

const FOTO_DIDASCALIA = "Riconoscete questo dettaglio? Lì vi aspetta il prossimo foglietto.";
const DARTS = { tipo: "sfida_frecciette", nascondiglio: "Postazione del festeggiato (freccette)", foglietto: null, testo: COMMON.frecciette } as const;
// Uguale per tutte le squadre. 💺 = POSTO − O + A = POSTA. Le cassette sono due: "ma quale?" li fa pensare a quella di fronte.
const FINALE = {
  tipo: "finale",
  nascondiglio: "Tesoro – cassetta della posta della casa di fronte (chiave scotchata dietro)",
  foglietto: null,
  rebus: "💺 − O + A",
  testo: "(ma quale?)",
  soluzione: "POSTO − O + A = POSTA → la cassetta della posta, ma quella della casa di fronte",
  aiuto: "🕳️ + DELLE + 🔤",
} as const;

export const HUNT: Record<TeamId, HuntStep[]> = {
  rossi: [
    {
      n: 0,
      tipo: "classifica",
      nascondiglio: "Cabinato arcade",
      zona: "Sala giochi",
      foglietto: "R1",
      // Senza aiuto: solo righe di testo. Le iniziali dall'alto in basso dicono ARCADE.
      // L'aiuto trasforma le righe nella schermata dei record di un vecchio videogioco.
      righe: [
        { pos: "1ST", nome: "ALE", punti: "999.990" },
        { pos: "2ND", nome: "RYU", punti: "874.300" },
        { pos: "3RD", nome: "CAT", punti: "811.650" },
        { pos: "4TH", nome: "ANT", punti: "790.020" },
        { pos: "5TH", nome: "DAN", punti: "655.400" },
        { pos: "6TH", nome: "EVA", punti: "612.880" },
        { pos: "7TH", nome: "MAT", punti: "498.100" },
        { pos: "8TH", nome: "ZOE", punti: "350.750" },
        { pos: "9TH", nome: "???", punti: "000.000" },
      ],
      soluzione: "Le prime lettere delle iniziali, dall'alto in basso: A-R-C-A-D-E → il cabinato arcade",
      aiuto: "Ecco com'era davvero questa schermata.",
    },
    {
      n: 1,
      tipo: "foto_zoom",
      nascondiglio: "Forno",
      zona: "Cucina",
      foglietto: "R2",
      didascalia: FOTO_DIDASCALIA,
      cosaFotografare: "Le feritoie di aerazione in acciaio del forno",
      immagine: "foto/rossi_forno",
      aiuto: "Siete in cucina, e lì dentro fa molto caldo.",
    },
    { n: 2, ...DARTS },
    {
      n: 3,
      tipo: "vocale",
      nascondiglio: "Tra i manubri (homegym)",
      zona: "Homegym",
      foglietto: "R3",
      testo_registrazione: "Non sono la spada nella roccia, ma sollevarmi è un'impresa altrettanto ardua. Chi di voi riuscirà ad alzarmi?",
      audio: "audio/rossi",
      aiuto: "Ascoltate il messaggio originale qui sotto.",
    },
    {
      n: 4,
      tipo: "cifrato",
      nascondiglio: "Dietro il quadro con i fiori",
      zona: "Sala",
      foglietto: "R4",
      // Senza aiuto: solo i numeri. È un SMS scritto sul tastierino del vecchio cellulare (666 = O, 0 = spazio).
      modalita: "tastierino",
      istruzione: "",
      testo_chiaro: "PRIMAVERA IN CORNICE",
      aiuto: "Aprite il tastierino del telefono e guardate cosa c'è scritto sotto i numeri.",
    },
    {
      n: 5,
      tipo: "indovinello",
      nascondiglio: "Vasca da bagno (camera)",
      zona: "Camera",
      foglietto: "R5",
      // Parola nascosta a cavallo di due parole: la diVA SCAppa → VASCA. Nessuna spiegazione sul telefono.
      titolo: "🧩 Hide and seek",
      testo: "Alla festa la diva scappa sempre prima della torta.",
      aiuto: "La risposta è nascosta dentro la frase.",
    },
    {
      n: 6,
      tipo: "quiz",
      nascondiglio: "Nessun foglietto: la risposta giusta sblocca il finale",
      foglietto: null,
      // Domanda aperta di logica: la risposta di pancia (24) è sbagliata.
      domanda: "In uno stagno le ninfee raddoppiano ogni giorno. In 48 giorni coprono tutto lo stagno. In quanti giorni ne coprono metà?",
      corretta: "47",
      accetta: ["quarantasette", "quarantasettesimo"],
      aiuto: "Pensate al giorno prima di quello in cui lo stagno è pieno.",
    },
    { n: 7, ...FINALE },
  ],

  // Stesse modalità dei Rossi nello stesso ordine (indovinello, foto, vocale, tastierino, hide and seek, quiz, finale);
  // cambia solo dove cadono le freccette: tappe 1, 3, 5, 7, due tappe tra una squadra e l'altra.
  // Blu: 🎯 alla 5.
  blu: [
    {
      n: 0,
      tipo: "rebus",
      titolo: "🧩 Indovinello",
      nascondiglio: "Dentro la custodia di Super Mario Galaxy (mobile alto e stretto dei giochi Wii)",
      zona: "Sala",
      foglietto: "B1",
      // Controller = un videogioco; fungo = Mario; galassia + stella = Galaxy: il gioco della Wii.
      rebus: "🎮 + 🍄 + 🌌 + ⭐",
      soluzione: "Controller = videogioco; fungo = Mario; galassia e stella = Galaxy → Super Mario Galaxy",
      aiuto: "Il fungo è il suo simbolo; la galassia è dove gioca stavolta. Cercatelo tra i giochi.",
    },
    {
      n: 1,
      tipo: "foto_zoom",
      nascondiglio: "Dietro il cucù",
      zona: "Sala",
      foglietto: "B2",
      didascalia: FOTO_DIDASCALIA,
      cosaFotografare: "La statuina con il cappello del cucù",
      immagine: "foto/blu_cucu",
      aiuto: "Ogni ora qualcuno si affaccia da una porticina.",
    },
    {
      n: 2,
      ...tbdVocale("B3", "audio/blu", { nascondiglio: "Lampadario (foglietto appeso, raggiungibile senza sedie)", zona: "Sala" }),
      testo_registrazione: "Sto sempre appeso a testa in giù, la sera divento il centro della stanza.",
    },
    { n: 3, ...tbdTastierino("B4", { nascondiglio: "Sotto il lavandino del bagno", zona: "Bagno" }), testo_chiaro: "SOTTO LE MANI PULITE" },
    { n: 4, ...DARTS },
    {
      n: 5,
      ...tbdHide("B5", { nascondiglio: "Mensola dei vini", zona: "Sala" }),
      // Parola nascosta a cavallo di due parole: braVI NIente → VINI.
      testo: "I ladri più bravi niente lasciano, nemmeno le briciole.",
    },
    {
      n: 6,
      ...tbdQuiz(),
      // Domanda aperta di logica: la risposta di pancia (10 centesimi) è sbagliata.
      domanda: "Una mazza e una palla costano in tutto 1,10 €. La mazza costa 1 € più della palla. Quanto costa la palla?",
      corretta: "0,05",
      accetta: ["5 centesimi", "5 cent", "cinque centesimi", "cinque cent", "cinque centesimi di euro", "5"],
      aiuto: "Se la palla costasse 10 centesimi, quanto costerebbe la mazza? E in tutto?",
    },
    { n: 7, ...FINALE },
  ],

  // Verdi: 🎯 alla 7, subito prima del finale. Il quiz sblocca le freccette.
  verdi: [
    {
      n: 0,
      tipo: "rebus",
      titolo: "🧩 Indovinello",
      nascondiglio: "Pianoforte",
      zona: "Sala",
      foglietto: "V1",
      // Il pianoforte ha 52 tasti bianchi e 36 neri: 88 in tutto.
      rebus: "52 ⚪ + 36 ⚫",
      soluzione: "52 tasti bianchi + 36 neri = gli 88 tasti del pianoforte",
      aiuto: "Fate la somma: dove trovate 88 cose bianche e nere?",
    },
    {
      n: 1,
      tipo: "foto_zoom",
      nascondiglio: "Pendolo (niente foglietto: il numero di serie 62 sotto le ore, raddoppiato)",
      zona: "Sala",
      foglietto: null,
      // Tranello: il numero più in basso sembra il 6 delle ore (→ 12, sbagliato); è il 62 nascosto sotto.
      codice: "124",
      didascalia: "Riconoscete questo dettaglio? Questa volta niente foglietto: trovate il numero più in basso e raddoppiatelo.",
      cosaFotografare: "La scritta «Walt» sul quadrante del pendolo",
      immagine: "foto/verdi_pendolo",
      aiuto: "Fa tic-tac… ma non è il cucù.",
    },
    {
      n: 2,
      ...tbdVocale("V2", "audio/verdi", { nascondiglio: "Sotto il biliardino", zona: "Sala giochi" }),
      testo_registrazione: "Le mie squadre non corrono mai, eppure ogni partita finisce col fiatone.",
    },
    { n: 3, ...tbdTastierino("V3", { nascondiglio: "Tasca di una giacca nell'armadio (camera)", zona: "Camera" }), testo_chiaro: "IN TASCA A CHI DORME APPESO" },
    {
      n: 4,
      ...tbdHide("V4", { nascondiglio: "Frigorifero (foglietto in bustina di plastica)", zona: "Cucina" }),
      // Parola nascosta a cavallo di due parole: offRI GOmme → FRIGO.
      testo: "Se offri gomme a tutti, diventi il re della festa.",
    },
    {
      n: 5,
      ...tbdQuiz(),
      // Domanda aperta di logica: la risposta di pancia (10) è sbagliata; l'ottavo giorno esce prima di scivolare.
      domanda:
        "Una lumaca è in fondo a un pozzo profondo 10 metri. Di giorno sale di 3 metri, di notte scivola giù di 2. In quanti giorni esce dal pozzo?",
      corretta: "8",
      accetta: ["otto", "ottavo"],
      aiuto: "Attenzione all'ultimo giorno: se arriva in cima, scivola ancora?",
    },
    { n: 6, ...DARTS },
    { n: 7, ...FINALE },
  ],

  // Gialli: 🎯 alla 1, si parte dalla postazione delle freccette.
  gialli: [
    { n: 0, ...DARTS },
    {
      n: 1,
      ...tbdIndovinello("G1", { nascondiglio: "Camino", zona: "Sala" }),
      // CAMINO + M = CAMMINO.
      testo: "Con una M in più, me ne andrei a piedi.",
      aiuto: "In Spagna mi usano per indicare la strada.",
    },
    {
      n: 2,
      tipo: "foto_zoom",
      nascondiglio: "Tegola decorata",
      zona: "Sala",
      foglietto: "G2",
      didascalia: FOTO_DIDASCALIA,
      cosaFotografare: "I fiori di stoffa e il muschio della tegola decorata",
      immagine: "foto/gialli_tegola",
      aiuto: "È una tegola, ma non sta sul tetto.",
    },
    {
      n: 3,
      ...tbdVocale("G3", "audio/gialli", { nascondiglio: "Cancellone in fondo al vialetto", zona: "Esterno" }),
      testo_registrazione: "Ho le sbarre ma non sono una prigione: chi vuole entrare deve passare da me.",
    },
    { n: 4, ...tbdTastierino("G4", { nascondiglio: "Dietro lo specchio del bagno", zona: "Bagno" }), testo_chiaro: "DIETRO CHI TI GUARDA OGNI MATTINA" },
    {
      n: 5,
      ...tbdHide("G5", { nascondiglio: "Sotto la panca della palestra", zona: "Homegym" }),
      // Parola nascosta a cavallo di due parole: PAN CArrè → PANCA.
      testo: "Per fare i toast serve il pan carrè.",
    },
    {
      n: 6,
      ...tbdQuiz(),
      // Ogni riga descrive a voce la precedente: 111221 = "tre 1, due 2, un 1" → 312211.
      domanda: "1 — 11 — 21 — 1211 — 111221 — ?",
      corretta: "312211",
      aiuto: "Leggete ad alta voce: «11» sono «due 1», cioè 21.",
    },
    { n: 7, ...FINALE },
  ],
};
