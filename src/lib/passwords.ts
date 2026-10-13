// Password facili da dettare a voce: una parola semplice + 2 cifre (es. "gatto42").

const WORDS = [
  "gatto", "cane", "sole", "luna", "mare", "pane", "mela", "pera", "fiore", "stella",
  "torta", "pizza", "rana", "lupo", "orso", "volpe", "treno", "nave", "razzo", "palla",
  "neve", "vento", "fuoco", "isola", "piuma", "conchiglia", "ciliegia", "banana", "limone", "fragola",
  "tigre", "leone", "zebra", "koala", "panda", "delfino", "balena", "foca", "gufo", "aquila",
];

export function generatePassword(rng: () => number = Math.random, taken: Set<string> = new Set()): string {
  for (;;) {
    const word = WORDS[Math.floor(rng() * WORDS.length)];
    const pwd = `${word}${String(Math.floor(rng() * 90) + 10)}`;
    if (!taken.has(pwd)) return pwd;
  }
}

/** Confronto tollerante: maiuscole e spazi non contano. */
export const normalizePassword = (p: string) => p.toLowerCase().replace(/\s+/g, "");
