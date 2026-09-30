import { describe, expect, it } from "vitest";
import { buildResults, buildRevealSlides } from "../results";
import { rankPerformances } from "../scoring";
import { computeStats } from "../stats";
import type { EventDoc } from "../types";
import { people, perf, settings, vote } from "./fixtures";

const P = people("Anna", "Luca", "Mario", "Sara", "Zeno");
const perfs = [perf("a", ["anna"], 0), perf("b", ["luca"], 0), perf("c", ["anna", "luca"], 0)];
const votes = [
  // Mario e Sara votano uguale (anime gemelle), Zeno è severo e lento, Sara veloce
  vote("a", "mario", 9, 5000), vote("a", "sara", 9, 1000), vote("a", "zeno", 2, 30000), vote("a", "luca", 10, 4000),
  vote("b", "mario", 7, 5000), vote("b", "sara", 7, 1000), vote("b", "zeno", 6, 30000), vote("b", "anna", 7, 4000),
  vote("c", "mario", 10, 5000), vote("c", "sara", 10, 1000), vote("c", "zeno", 3, 30000),
];

const stats = () =>
  computeStats({
    performances: perfs,
    participants: P,
    votes,
    results: rankPerformances(perfs, P, votes, settings, 10),
    settings,
    scoreMin: 1,
    scoreMax: 10,
  });
const card = (id: string) => stats().find((c) => c.id === id);

describe("computeStats", () => {
  it("trova la più divisiva e la più unanime", () => {
    expect(card("divisive")?.headline).toContain("Anna e Luca");
    expect(card("consensus")?.headline).toContain("Luca");
  });
  it("trova i giudici estremi, le anime gemelle e il più veloce", () => {
    expect(card("judges")?.headline).toMatch(/^Zeno 🧊/);
    expect(card("soulmates")?.headline).toBe("Mario & Sara");
    expect(card("fastest")?.headline).toBe("Sara");
  });
  it("conta i voti massimi e costruisce l'istogramma", () => {
    expect(card("tens")?.detail).toMatch(/^3 voti da 10/);
    const h = card("histogram")!.histogram!;
    expect(h).toHaveLength(10);
    expect(h.reduce((a, b) => a + b.count, 0)).toBe(votes.length);
  });
  it("rispetta le statistiche disattivate e non si rompe senza voti", () => {
    const none = computeStats({
      performances: perfs, participants: P, votes: [], results: [],
      settings: { ...settings, statsEnabled: ["histogram", "judges"] }, scoreMin: 1, scoreMax: 10,
    });
    expect(none).toEqual([]);
  });
});

describe("buildRevealSlides", () => {
  it("svela dal fondo al primo, poi persone, statistiche e riepilogo", () => {
    const event = { scoreMin: 1, scoreMax: 10, settings } as EventDoc;
    const slides = buildRevealSlides(buildResults(event, perfs, P, votes));
    const kinds = slides.map((s) => (s.kind === "podium" ? `podium${s.rank}` : s.kind));
    expect(kinds.slice(0, 5)).toEqual(["intro", "podium3", "podium2", "podium1", "people"]);
    expect(kinds.at(-1)).toBe("final");
  });
});

describe("buildResults", () => {
  it("ignora le esibizioni annunciate ma mai votate", () => {
    const event = { scoreMin: 1, scoreMax: 10, settings } as EventDoc;
    const announced = { ...perf("x", ["zeno"]), status: "pending" as const };
    const res = buildResults(event, [...perfs, announced], P, votes);
    expect(res.performances.map((r) => r.id)).not.toContain("x");
  });
});
