// Torneo outfit personale, come su Quizei: ogni turno si formano coppie a caso tra i rimasti,
// chi viene scelto passa, chi viene scartato esce. Se i rimasti sono dispari, uno a caso passa direttamente.

export type Rng = () => number;

export interface Duel {
  a: string;
  b: string;
  /** Il vincitore, quando il votante ha scelto. */
  w: string | null;
}

export interface Round {
  pairs: Duel[];
  /** Chi passa il turno senza sfida (rimasti dispari). */
  bye: string | null;
}

export interface Bracket {
  /** Partecipanti al torneo di questo votante (tutti con foto, tranne lui). */
  pool: string[];
  rounds: Round[];
  champion: string | null;
}

export function shuffle<T>(items: T[], rng: Rng = Math.random): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function newRound(entrants: string[], rng: Rng = Math.random): Round {
  const s = shuffle(entrants, rng);
  const bye = s.length % 2 === 1 ? s.pop()! : null;
  const pairs: Duel[] = [];
  for (let i = 0; i < s.length; i += 2) pairs.push({ a: s[i], b: s[i + 1], w: null });
  return { pairs, bye };
}

export function startBracket(pool: string[], rng: Rng = Math.random): Bracket {
  if (pool.length < 2) return { pool, rounds: [], champion: pool[0] ?? null };
  return { pool, rounds: [newRound(pool, rng)], champion: null };
}

/** Il duello da decidere adesso (null se il torneo è finito). */
export function currentDuel(b: Bracket): { round: number; index: number; duel: Duel } | null {
  if (b.champion) return null;
  const round = b.rounds.length - 1;
  const index = b.rounds[round]?.pairs.findIndex((d) => !d.w) ?? -1;
  return index < 0 ? null : { round, index, duel: b.rounds[round].pairs[index] };
}

/** Registra la scelta del votante; a turno completo prepara il successivo o proclama il campione. */
export function applyPick(b: Bracket, winner: string, rng: Rng = Math.random): Bracket {
  const cur = currentDuel(b);
  if (!cur) throw new Error("Il torneo è già finito");
  if (winner !== cur.duel.a && winner !== cur.duel.b) throw new Error("Scelta non valida");
  const rounds = b.rounds.map((r, i) =>
    i === cur.round ? { ...r, pairs: r.pairs.map((d, j) => (j === cur.index ? { ...d, w: winner } : d)) } : r,
  );
  const last = rounds[cur.round];
  if (last.pairs.some((d) => !d.w)) return { ...b, rounds };
  const survivors = [...last.pairs.map((d) => d.w!), ...(last.bye ? [last.bye] : [])];
  if (survivors.length === 1) return { ...b, rounds, champion: survivors[0] };
  return { ...b, rounds: [...rounds, newRound(survivors, rng)] };
}

/** Nome del turno in base a quanti outfit restano in gara. */
export function roundLabel(remaining: number): string {
  if (remaining <= 2) return "Finale";
  if (remaining <= 4) return "Semifinale";
  if (remaining <= 8) return "Quarti di finale";
  if (remaining <= 16) return "Ottavi di finale";
  return "Primo turno";
}

export const remainingIn = (r: Round) => r.pairs.length * 2 + (r.bye ? 1 : 0);

export function progress(b: Bracket): { done: number; total: number } {
  const done = b.rounds.reduce((n, r) => n + r.pairs.filter((d) => d.w).length, 0);
  return { done, total: Math.max(0, b.pool.length - 1) };
}

export interface OutfitScore {
  key: string;
  wins: number;
  duels: number;
  /** Tornei personali vinti. */
  titles: number;
  /** Percentuale di duelli vinti (0–1). */
  winRate: number;
  rank: number;
}

/**
 * Classifica globale: percentuale di duelli vinti in tutti i tornei (equa anche con i passaggi diretti),
 * a parità più tornei vinti, poi più duelli vinti. Chi non ha mai giocato un duello non è in classifica.
 */
export function rankOutfits(brackets: Bracket[]): OutfitScore[] {
  const stats = new Map<string, { wins: number; duels: number; titles: number }>();
  const get = (k: string) => stats.get(k) ?? stats.set(k, { wins: 0, duels: 0, titles: 0 }).get(k)!;
  for (const b of brackets) {
    for (const r of b.rounds)
      for (const d of r.pairs) {
        if (!d.w) continue;
        get(d.a).duels++;
        get(d.b).duels++;
        get(d.w).wins++;
      }
    if (b.champion && b.rounds.length) get(b.champion).titles++;
  }
  const list = [...stats.entries()]
    .filter(([, s]) => s.duels > 0)
    .map(([key, s]) => ({ key, ...s, winRate: s.wins / s.duels, rank: 0 }))
    .sort((x, y) => y.winRate - x.winRate || y.titles - x.titles || y.wins - x.wins);
  list.forEach((s, i) => {
    const prev = list[i - 1];
    s.rank = prev && prev.winRate === s.winRate && prev.titles === s.titles && prev.wins === s.wins ? prev.rank : i + 1;
  });
  return list;
}
