import { describe, expect, it } from "vitest";
import { rankPeople, rankPerformances } from "../scoring";
import { people, perf, settings, vote } from "./fixtures";

const P = people("Anna", "Luca", "Mario", "Sara");

describe("rankPerformances", () => {
  it("ordina per media e assegna i nomi", () => {
    const res = rankPerformances(
      [perf("a", ["anna"]), perf("b", ["luca"])],
      P,
      [vote("a", "mario", 6), vote("a", "sara", 8), vote("b", "mario", 9), vote("b", "sara", 9)],
      settings,
      10,
    );
    expect(res.map((r) => [r.id, r.rank, r.avg])).toEqual([["b", 1, 9], ["a", 2, 7]]);
    expect(res[0].performerNames).toEqual(["Luca"]);
  });

  it("ignora gli autovoti anche se presenti nei dati", () => {
    const [r] = rankPerformances([perf("a", ["anna"])], P, [vote("a", "anna", 10), vote("a", "luca", 4)], settings, 10);
    expect(r.avg).toBe(4);
    expect(r.voteCount).toBe(1);
  });

  it("nei duetti blocca l'autovoto di tutti gli esibenti", () => {
    const [r] = rankPerformances(
      [perf("d", ["anna", "luca"])],
      P,
      [vote("d", "anna", 10), vote("d", "luca", 10), vote("d", "mario", 7)],
      settings,
      10,
    );
    expect(r.avg).toBe(7);
  });

  it("spareggia con il numero di voti massimi, poi pari merito", () => {
    const res = rankPerformances(
      [perf("a", ["anna"]), perf("b", ["luca"]), perf("c", ["sara"])],
      P,
      [
        vote("a", "mario", 10), vote("a", "sara", 6), // media 8, un 10
        vote("b", "mario", 8), vote("b", "sara", 8), // media 8, nessun 10
        vote("c", "mario", 10), vote("c", "luca", 6), // identica ad "a"
      ],
      settings,
      10,
    );
    expect(res.map((r) => [r.id, r.rank])).toEqual([["a", 1], ["c", 1], ["b", 3]]);
  });

  it("lascia fuori classifica le esibizioni senza voti o sotto soglia", () => {
    const res = rankPerformances(
      [perf("a", ["anna"]), perf("b", ["luca"]), perf("c", ["sara"])],
      P,
      [vote("a", "mario", 5), vote("a", "sara", 5), vote("b", "mario", 9)],
      { minVotes: 2 },
      10,
    );
    expect(res.map((r) => [r.id, r.rank])).toEqual([["a", 1], ["b", null], ["c", null]]);
  });
});

describe("rankPeople", () => {
  const perfs = [perf("a", ["anna"]), perf("d", ["anna", "luca"])];
  const votes = [vote("a", "mario", 6), vote("d", "mario", 10)];

  it("il punteggio del duetto vale per ogni esibente e si fa la media", () => {
    const ranked = rankPerformances(perfs, P, votes, settings, 10);
    const res = rankPeople(ranked, P, "avg");
    expect(res.map((p) => [p.name, p.score, p.rank])).toEqual([["Luca", 10, 1], ["Anna", 8, 2]]);
  });

  it("con 'best' conta la migliore esibizione", () => {
    const ranked = rankPerformances(perfs, P, votes, settings, 10);
    const res = rankPeople(ranked, P, "best");
    expect(res.map((p) => [p.name, p.score, p.rank])).toEqual([["Anna", 10, 1], ["Luca", 10, 1]]);
  });
});
