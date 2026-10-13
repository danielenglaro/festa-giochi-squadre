import { describe, expect, it } from "vitest";
import { applyPick, currentDuel, progress, rankOutfits, remainingIn, roundLabel, startBracket, type Bracket } from "../outfit";

const people = (n: number) => Array.from({ length: n }, (_, i) => `p${i}`);

/** Gioca un torneo intero scegliendo sempre con `choose`. */
function play(pool: string[], choose: (a: string, b: string) => string = (a) => a): Bracket {
  let b = startBracket(pool);
  for (let guard = 0; !b.champion && guard < 1000; guard++) {
    const d = currentDuel(b)!.duel;
    b = applyPick(b, choose(d.a, d.b));
  }
  return b;
}

describe("torneo outfit", () => {
  it.each([2, 3, 5, 8, 13, 16, 24, 25, 40])("con %i partecipanti: N−1 scelte e un solo campione", (n) => {
    const b = play(people(n));
    expect(progress(b)).toEqual({ done: n - 1, total: n - 1 });
    expect(people(n)).toContain(b.champion);
    for (const r of b.rounds) {
      const inRound = [...r.pairs.flatMap((d) => [d.a, d.b]), ...(r.bye ? [r.bye] : [])];
      expect(new Set(inRound).size).toBe(inRound.length);
      expect(r.bye === null).toBe(inRound.length % 2 === 0);
    }
  });

  it("24 partecipanti: 24 → 12 → 6 → 3 (uno passa) → 2", () => {
    const b = play(people(24));
    expect(b.rounds.map(remainingIn)).toEqual([24, 12, 6, 3, 2]);
    expect(b.rounds[3].bye).not.toBeNull();
  });

  it("chi viene scartato esce, chi viene scelto passa", () => {
    const b = play(people(8));
    const losers = b.rounds[0].pairs.map((d) => (d.w === d.a ? d.b : d.a));
    const next = b.rounds[1].pairs.flatMap((d) => [d.a, d.b]);
    losers.forEach((l) => expect(next).not.toContain(l));
  });

  it("rifiuta un vincitore che non è nel duello", () => {
    const b = startBracket(people(4));
    expect(() => applyPick(b, "intruso")).toThrow();
  });

  it("con meno di due foto non c'è torneo", () => {
    expect(startBracket([])).toEqual({ pool: [], rounds: [], champion: null });
    expect(currentDuel(startBracket(["solo"]))).toBeNull();
  });

  it("nomi dei turni", () => {
    expect([2, 3, 4, 5, 8, 9, 16, 17].map(roundLabel)).toEqual([
      "Finale",
      "Semifinale",
      "Semifinale",
      "Quarti di finale",
      "Quarti di finale",
      "Ottavi di finale",
      "Ottavi di finale",
      "Primo turno",
    ]);
  });
});

describe("classifica outfit", () => {
  it("vince chi ha la percentuale di duelli vinti più alta", () => {
    const fav = (a: string, b: string) => (a === "p0" ? a : b === "p0" ? b : a < b ? a : b);
    const brackets = Array.from({ length: 10 }, () => play(people(8), fav));
    const ranking = rankOutfits(brackets);
    expect(ranking[0]).toMatchObject({ key: "p0", winRate: 1, titles: 10, rank: 1 });
    expect(ranking.every((r, i) => i === 0 || r.winRate <= ranking[i - 1].winRate)).toBe(true);
  });
  it("a parità di percentuale contano i tornei vinti", () => {
    const b1: Bracket = { pool: ["a", "b"], rounds: [{ pairs: [{ a: "a", b: "b", w: "a" }], bye: null }], champion: "a" };
    const b2: Bracket = { pool: ["a", "b"], rounds: [{ pairs: [{ a: "a", b: "b", w: "b" }], bye: null }], champion: "b" };
    const b3: Bracket = { pool: ["c", "d", "a"], rounds: [{ pairs: [{ a: "c", b: "d", w: "c" }], bye: "a" }], champion: null };
    const r = rankOutfits([b1, b2, b3]);
    expect(r.find((x) => x.key === "c")).toMatchObject({ winRate: 1, rank: 1 });
    expect(r.find((x) => x.key === "a")!.rank).toBe(r.find((x) => x.key === "b")!.rank);
  });
});
