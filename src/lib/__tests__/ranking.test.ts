import { describe, expect, it } from "vitest";
import { CHALLENGES } from "../../config/challenges";
import { challengeResult, rankTeams, standings } from "../ranking";
import type { ChallengeState } from "../types";

const order = CHALLENGES.find((c) => c.mode === "order")!;
const hits = CHALLENGES.find((c) => c.mode === "hits")!;

const ch = (id: string, extra: Partial<ChallengeState> = {}): ChallengeState => ({
  id,
  status: "running",
  finishOrder: [],
  hits: {},
  tiebreak: null,
  shownAt: 0,
  ...extra,
});

describe("rankTeams", () => {
  it("ordina per valore e segnala le parità", () => {
    const r = rankTeams({ rossi: 5, blu: 8, verdi: 5, gialli: 1 });
    expect(r.order[0]).toBe("blu");
    expect(r.rank).toEqual({ blu: 1, rossi: 2, verdi: 2, gialli: 4 });
    expect(r.ties).toEqual([["rossi", "verdi"]]);
  });
  it("lo spareggio scioglie la parità", () => {
    const r = rankTeams({ rossi: 5, blu: 8, verdi: 5, gialli: 1 }, ["verdi", "rossi"]);
    expect(r.order).toEqual(["blu", "verdi", "rossi", "gialli"]);
    expect(r.ties).toEqual([]);
  });
});

describe("challengeResult", () => {
  it("ordine d'arrivo: 4/3/2/1 man mano che le squadre finiscono", () => {
    const r = challengeResult(order, ch(order.id, { finishOrder: ["verdi", "rossi"] }));
    expect(r.points).toEqual({ verdi: 4, rossi: 3, blu: 0, gialli: 0 });
  });
  it("sfida mostrata ma non iniziata: zero punti", () => {
    expect(challengeResult(order, ch(order.id, { status: "shown", finishOrder: ["verdi"] })).points.verdi).toBe(0);
  });
  it("centri: i punti contano solo a sfida chiusa", () => {
    const running = ch(hits.id, { hits: { rossi: 3, blu: 5, verdi: 1, gialli: 2 } });
    expect(challengeResult(hits, running).points.blu).toBe(0);
    expect(challengeResult(hits, running).rank.blu).toBe(1);
    expect(challengeResult(hits, { ...running, status: "done" }).points).toEqual({ blu: 4, rossi: 3, gialli: 2, verdi: 1 });
  });
  it("centri a pari merito senza spareggio: posizione condivisa", () => {
    const r = challengeResult(hits, ch(hits.id, { status: "done", hits: { rossi: 3, blu: 3, verdi: 1 } }));
    expect(r.ties).toEqual([["rossi", "blu"]]);
    expect(r.points.rossi).toBe(4);
    expect(r.points.blu).toBe(4);
  });
});

describe("standings", () => {
  it("somma sfide e punti extra", () => {
    const st = standings({ bonus: { gialli: 2 }, standingsTiebreak: null }, [
      ch(order.id, { status: "done", finishOrder: ["rossi", "blu", "verdi", "gialli"] }),
    ]);
    expect(st.total).toEqual({ rossi: 4, blu: 3, verdi: 2, gialli: 3 });
    expect(st.ties).toEqual([["blu", "gialli"]]);
  });
});
