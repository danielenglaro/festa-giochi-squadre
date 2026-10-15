import "server-only";
import type { TeamId } from "./teams";
import type { HuntStep } from "../lib/huntTypes";

// Contenuti della caccia al tesoro (da caccia_al_tesoro_spec.md). SOLO LATO SERVER: questo file non deve mai
// finire nel JavaScript dei telefoni, altrimenti gli indizi si leggerebbero dal codice della pagina.

/* ------------------------------------------------------------------ */
/* DA COMPILARE: soggetti dei quadri. La pagina "Prepara" avvisa finché restano tra graffe. */
/* ------------------------------------------------------------------ */
export const PLACEHOLDERS = {
  /** Gialli step 3. Es. 🌊 se il quadro raffigura il mare */
  EMOJI_SOGGETTO_QUADRO_B: "{EMOJI_SOGGETTO_QUADRO_B}",
  /** Verdi step 6. Es. "i fiori" */
  SOGGETTO_QUADRO_C: "{SOGGETTO_QUADRO_C}",
};

export const missingPlaceholders = (): string[] =>
  Object.entries(PLACEHOLDERS)
    .filter(([, v]) => v.startsWith("{"))
    .map(([k]) => k);

export const COMMON = {
  frecciette:
    "Prima di proseguire dovete superare la prova delle freccette.\n" +
    "Raggiungete Daniele alla postazione: ognuno tira una freccetta e la somma deve superare i:",
  finale:
    "Avete frugato ovunque, dal camino fino alla vasca,\n" +
    "ma il tesoro non è qui: non cercatelo in nessuna tasca.\n" +
    "Uscite dalla porta e guardate di fronte a voi:\n" +
    "un'altra casa aspetta i suoi nuovi eroi. Correte!",
  penalita: [
    "Risposta sbagliata! Tutta la squadra fa 10 squat prima di riprovare.",
    "Risposta sbagliata! Restate immobili come statue per un minuto.",
    "Risposta sbagliata! Raggiungete il festeggiato e cantategli tanti auguri in coro.",
    "Risposta sbagliata! Il caposquadra fa 5 flessioni.",
    "Risposta sbagliata! Fate un trenino di squadra fino alla porta d'ingresso e ritorno.",
    "Risposta sbagliata! Ognuno dice una cosa che ama del festeggiato prima di riprovare.",
    "Risposta sbagliata! Per i prossimi 3 minuti potete parlare solo sussurrando.",
    "Risposta sbagliata! Fate un giro della stanza saltellando su un piede solo.",
  ],
};

const FOTO_DIDASCALIA = "Riconoscete questo dettaglio? Lì vi aspetta il prossimo foglietto.";
const DARTS = { tipo: "sfida_frecciette", nascondiglio: "Postazione del festeggiato (freccette)", foglietto: null, testo: COMMON.frecciette } as const;
const FINALE = { tipo: "finale", nascondiglio: "Tesoro – casa di fronte", foglietto: null, testo: COMMON.finale } as const;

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
      testo_registrazione: "Bravi! Ora andate dove si suda senza correre: il foglietto vi aspetta tra i manubri.",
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
      testo_chiaro: "DOVE I FIORI NON APPASSISCONO",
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
      nascondiglio: "Piano bar",
      zona: "Sala",
      foglietto: "R6",
      // Domanda aperta di logica: la risposta di pancia (24) è sbagliata.
      domanda: "In uno stagno le ninfee raddoppiano ogni giorno. In 48 giorni coprono tutto lo stagno. In quanti giorni ne coprono metà?",
      corretta: "47",
      accetta: ["quarantasette"],
      testo_successo: "Esatto! Ultima tappa prima del tesoro: andate dove si brinda alla salute del festeggiato.",
      aiuto: "Pensate al giorno prima di quello in cui lo stagno è pieno.",
    },
    { n: 7, ...FINALE },
  ],

  blu: [
    {
      n: 0,
      tipo: "indovinello",
      nascondiglio: "Sotto lo zerbino dell'ingresso",
      zona: "Ingresso",
      foglietto: "B1",
      testo:
        "Tutti mi passano sopra e nessuno mi chiede scusa,\n" +
        "sto davanti alla porta, che sia aperta o chiusa.\n" +
        "Chi entra si pulisce le scarpe sulla mia schiena:\n" +
        "sollevatemi piano, il foglietto vale la pena.",
      aiuto: "Lo incontrate prima ancora di entrare in casa.",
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
      tipo: "cifrato",
      nascondiglio: "Tra i dischi appesi (homegym)",
      zona: "Homegym",
      foglietto: "B3",
      modalita: "numeri",
      istruzione: "Ogni numero è una lettera (A=1, B=2, C=3… alfabeto di 26 lettere).",
      testo_mostrato: "20-18-1 / 9 / 4-9-19-3-8-9 / 1-16-16-5-19-9",
      soluzione: "TRA I DISCHI APPESI",
      aiuto: "La prima parola ha tre lettere e inizia con T.",
    },
    { n: 3, ...DARTS },
    {
      n: 4,
      tipo: "vocale",
      nascondiglio: "Tra i cuscini del divano",
      zona: "Sala",
      foglietto: "B4",
      testo_registrazione: "Bravi! Adesso concedetevi un attimo di riposo: il foglietto è nascosto tra i cuscini del divano.",
      audio: "audio/blu",
      aiuto: "Ascoltate il messaggio originale qui sotto.",
    },
    {
      n: 5,
      tipo: "rebus",
      nascondiglio: "Sotto il lavandino del bagno",
      zona: "Bagno",
      foglietto: "B5",
      rebus: "🌋 + N + 🦖",
      soluzione: "LAVA + N + DINO → LAVANDINO",
      aiuto: "Un vulcano, una lettera e un animale preistorico.",
    },
    {
      n: 6,
      tipo: "quiz",
      nascondiglio: "Lampadario (foglietto appeso, raggiungibile senza sedie)",
      zona: "Sala",
      foglietto: "B6",
      domanda: "In che anno l'uomo ha messo piede sulla Luna per la prima volta?",
      opzioni: ["1965", "1967", "1969", "1971", "1973"],
      corretta: "1969",
      testo_successo: "Esatto! Ultima tappa prima del tesoro: alzate lo sguardo, il foglietto è appeso alla luce più importante della sala.",
      aiuto: "Fine anni Sessanta.",
    },
    { n: 7, ...FINALE },
  ],

  verdi: [
    {
      n: 0,
      tipo: "indovinello",
      nascondiglio: "Pianoforte",
      zona: "Sala",
      foglietto: "V1",
      testo:
        "Ho denti bianchi e neri ma non ho mai morso,\n" +
        "se mi sfiori con le dita rispondo senza sforzo.\n" +
        "Non parlo con parole ma con note e melodia:\n" +
        "cercate vicino a me, prima che il foglietto voli via.",
      aiuto: "È uno strumento musicale.",
    },
    {
      n: 1,
      tipo: "foto_zoom",
      nascondiglio: "Pendolo",
      zona: "Sala",
      foglietto: "V2",
      didascalia: FOTO_DIDASCALIA,
      cosaFotografare: "La scritta «Walt» sul quadrante del pendolo",
      immagine: "foto/verdi_pendolo",
      aiuto: "Fa tic-tac… ma non è il cucù.",
    },
    {
      n: 2,
      tipo: "cifrato",
      nascondiglio: "Tasca di una giacca nell'armadio (camera)",
      zona: "Camera",
      foglietto: "V3",
      modalita: "cesare_piu_1",
      istruzione: "Ogni lettera ha fatto un passo avanti nell'alfabeto: la A è diventata B, la B è diventata C.",
      testo_mostrato: "VOB HJBDDB OFMM'BSNBEJP",
      soluzione: "UNA GIACCA NELL'ARMADIO",
      aiuto: "Fate fare a ogni lettera un passo indietro: la V torna U.",
    },
    {
      n: 3,
      tipo: "rebus",
      nascondiglio: "Sotto il biliardino",
      zona: "Sala giochi",
      foglietto: "V4",
      rebus: "🎱 − O + INO",
      soluzione: "BILIARDO − O + INO → BILIARDINO",
      aiuto: "Il gioco della palla numero 8, senza O, più un diminutivo.",
    },
    { n: 4, ...DARTS },
    {
      n: 5,
      tipo: "vocale",
      nascondiglio: "Cancellone in fondo al vialetto",
      zona: "Esterno",
      foglietto: "V5",
      testo_registrazione: "Bravi! Uscite di casa e percorrete il vialetto fino in fondo: il foglietto vi aspetta al cancello.",
      audio: "audio/verdi",
      aiuto: "Ascoltate il messaggio originale qui sotto.",
    },
    {
      n: 6,
      tipo: "quiz",
      nascondiglio: "Dietro il quadro C",
      zona: "Sala",
      foglietto: "V6",
      domanda: "Quante tessere ha un domino classico?",
      opzioni: ["24", "28", "32", "36", "40"],
      corretta: "28",
      testo_successo: `Esatto! Ultima tappa prima del tesoro: rientrate e cercate dietro il quadro con ${PLACEHOLDERS.SOGGETTO_QUADRO_C}.`,
      aiuto: "È un multiplo di 7.",
    },
    { n: 7, ...FINALE },
  ],

  gialli: [
    {
      n: 0,
      tipo: "indovinello",
      nascondiglio: "Camino",
      zona: "Sala",
      foglietto: "G1",
      testo:
        "D'inverno tutti mi stanno intorno, d'estate nessuno mi guarda,\n" +
        "mangio legna e sputo fumo, e la mia bocca nera non è bugiarda.\n" +
        "Babbo Natale, si dice, scende da me ogni anno:\n" +
        "cercate dove atterra, e i vostri sforzi ripagati saranno.",
      aiuto: "Pensate a dove entra Babbo Natale.",
    },
    {
      n: 1,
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
      n: 2,
      tipo: "cifrato",
      nascondiglio: "Dietro lo specchio del bagno",
      zona: "Bagno",
      foglietto: "G3",
      modalita: "specchio",
      istruzione: "Non riuscite a leggere? Forse vi serve un aiutino riflessivo.",
      testo_chiaro: "LO SPECCHIO DEL BAGNO NASCONDE UN SEGRETO: GUARDATE DIETRO DI LUI",
      aiuto: "Guardate lo schermo del telefono riflesso in uno specchio.",
    },
    {
      n: 3,
      tipo: "rebus",
      nascondiglio: "Dietro il quadro B",
      zona: "Sala",
      foglietto: "G4",
      rebus: `🟦 − ATO + O + ${PLACEHOLDERS.EMOJI_SOGGETTO_QUADRO_B}`,
      soluzione: "QUADRATO − ATO + O = QUADRO; l'emoji finale indica quale quadro",
      aiuto: "Partite da una forma geometrica.",
    },
    {
      n: 4,
      tipo: "quiz",
      nascondiglio: "Sotto il cuscino del letto (camera)",
      zona: "Camera",
      foglietto: "G5",
      domanda: "Quante ossa ha il corpo umano di un adulto?",
      opzioni: ["186", "196", "206", "216", "226"],
      corretta: "206",
      testo_successo: "Esatto! Ora andate dove si sogna: il foglietto vi aspetta sotto il cuscino del letto.",
      aiuto: "È un numero tra 200 e 210.",
    },
    { n: 5, ...DARTS },
    {
      n: 6,
      tipo: "vocale",
      nascondiglio: "Frigorifero (foglietto in bustina di plastica)",
      zona: "Cucina",
      foglietto: "G6",
      testo_registrazione:
        "Bravi! Ultima tappa prima del tesoro: andate dove le cose restano sempre fresche, il foglietto è nel frigorifero.",
      audio: "audio/gialli",
      aiuto: "Ascoltate il messaggio originale qui sotto.",
    },
    { n: 7, ...FINALE },
  ],
};
