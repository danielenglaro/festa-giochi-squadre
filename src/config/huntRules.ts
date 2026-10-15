// Regole della caccia al tesoro: le mostra la TV prima di partire (fase "Vantaggio", pulsante in regia).

export const HUNT_RULES: { icona: string; titolo: string; testo: string }[] = [
  {
    icona: "📱",
    titolo: "Gli indizi sono sul telefono",
    testo: "Risolvete l'indizio, trovate il foglietto e scrivete il codice: si sblocca il prossimo.",
  },
  {
    icona: "📍",
    titolo: "Si gioca qui e fuori",
    testo: "Tutto è nascosto in questo piano (la taverna) e all'aperto: i piani di sopra sono off-limits.",
  },
  {
    icona: "🧠",
    titolo: "Vietata l'intelligenza artificiale",
    testo: "Niente ChatGPT e compagnia: che gusto c'è a vincere se gli indizi li ha risolti qualcun altro?",
  },
  {
    icona: "🤫",
    titolo: "Occhio a non farvi scoprire",
    testo: "Ogni squadra ha i suoi indizi, ma il modo per risolverli è lo stesso: le altre squadre hanno le orecchie lunghe.",
  },
  {
    icona: "⏳",
    titolo: "Niente tentativi a caso",
    testo: "Ogni codice o risposta sbagliata blocca tutta la squadra per un po' (fino a un minuto): con i codici, più sbagliate più aspettate.",
  },
  {
    icona: "🙈",
    titolo: "I foglietti degli altri non si toccano",
    testo: "Se trovate quello di un'altra squadra, rimettetelo dov'era.",
  },
];
