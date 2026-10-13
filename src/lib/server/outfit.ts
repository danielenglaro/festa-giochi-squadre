import { currentDuel, progress, remainingIn, rankOutfits, roundLabel, type Bracket } from "../outfit";
import type { OutfitVoteStatus, Participant } from "../types";
import { photoUrl } from "./photos";
import { bracketsCol } from "./paths";

export interface Contestant {
  key: string;
  name: string;
  character: string | null;
  photoUrl: string | null;
}

export interface BracketView {
  status: OutfitVoteStatus;
  /** Nessun altro ha ancora la foto: torneo impossibile per ora. */
  empty: boolean;
  duel: { a: Contestant; b: Contestant } | null;
  round: { label: string; index: number; count: number; bye: Contestant | null } | null;
  progress: { done: number; total: number };
  champion: Contestant | null;
}

export function contestant(p: Participant | undefined, key: string, screenKey?: string): Contestant {
  return { key, name: p?.displayName ?? "?", character: p?.character ?? null, photoUrl: photoUrl(key, p?.photoAt ?? null, screenKey) };
}

export function bracketView(status: OutfitVoteStatus, b: Bracket | null, people: Map<string, Participant>): BracketView {
  const c = (k: string) => contestant(people.get(k), k);
  if (!b) return { status, empty: false, duel: null, round: null, progress: { done: 0, total: 0 }, champion: null };
  const cur = currentDuel(b);
  const r = cur ? b.rounds[cur.round] : null;
  return {
    status,
    empty: b.pool.length < 2,
    duel: cur ? { a: c(cur.duel.a), b: c(cur.duel.b) } : null,
    round: cur && r ? { label: roundLabel(remainingIn(r)), index: cur.index + 1, count: r.pairs.length, bye: r.bye ? c(r.bye) : null } : null,
    progress: progress(b),
    champion: b.champion ? c(b.champion) : null,
  };
}

export interface OutfitResultRow extends Contestant {
  rank: number;
  wins: number;
  duels: number;
  titles: number;
  winRate: number;
}

export interface OutfitResults {
  rows: OutfitResultRow[];
  /** Quanti hanno completato il torneo. */
  voters: number;
}

export async function outfitResults(slug: string, participants: Participant[], screenKey?: string): Promise<OutfitResults> {
  const snap = await bracketsCol(slug).get();
  const brackets = snap.docs.map((d) => d.data() as Bracket);
  const people = new Map(participants.map((p) => [p.key, p]));
  const rows = rankOutfits(brackets)
    .filter((s) => people.has(s.key))
    .map((s) => ({ ...s, ...contestant(people.get(s.key), s.key, screenKey) }));
  return { rows, voters: brackets.filter((b) => b.champion && b.rounds.length).length };
}
