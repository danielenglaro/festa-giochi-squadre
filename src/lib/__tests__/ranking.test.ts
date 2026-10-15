import { describe, expect, it } from "vitest";
import { challengeComplete, challengeTimes, rankTeams, standings, teamTime } from "../ranking";
import type { ChallengeState } from "../types";

const ch = (id: string, extra: Partial<ChallengeState> = {}): ChallengeState => ({
  id,
  status: "running",
  times: {},
  run: null,
  shownAt: 0,
  ...extra,
});

describe("rankTeams", () => {
  it("con i tempi vince il più basso e le parità restano da spareggiare", () => {
    const r = rankTeams({ rossi: 50, blu: 30, verdi: 50, gialli: 90 }, "asc");
    expect(r.order[0]).toBe("blu");
    expect(r.rank).toEqual({ blu: 1, rossi: 2, verdi: 2, gialli: 4 });
    expect(r.ties).toEqual([["rossi", "verdi"]]);
  });
  it("lo spareggio scioglie la parità", () => {
    const r = rankTeams({ rossi: 50, blu: 30, verdi: 50, gialli: 90 }, "asc", ["verdi", "rossi"]);
    expect(r.order).toEqual(["blu", "verdi", "rossi", "gialli"]);
    expect(r.ties).toEqual([]);
  });
});

describe("challengeTimes", () => {
  it("tempi salvati; chi non ha giocato vale 0", () => {
    expect(challengeTimes(ch("penna", { times: { rossi: 61_000, blu: 45_500 } }))).toEqual({ rossi: 61_000, blu: 45_500, verdi: 0, gialli: 0 });
  });
  it("con `now` conta anche il cronometro che sta scorrendo", () => {
    const doc = ch("penna", { times: { rossi: 61_000 }, run: { teamId: "verdi", startedAt: 1_000 } });
    expect(challengeTimes(doc, 13_500).verdi).toBe(12_500);
    expect(challengeTimes(doc).verdi).toBe(0);
  });
  it("una sfida è completa quando tutte e 4 hanno un tempo", () => {
    expect(challengeComplete(ch("penna", { times: { rossi: 1, blu: 2, verdi: 3 } }))).toBe(false);
    expect(challengeComplete(ch("penna", { times: { rossi: 1, blu: 2, verdi: 3, gialli: 4 } }))).toBe(true);
  });
});

describe("squadra più numerosa", () => {
  it("sfide a persona: il tempo si riporta a 5 giocatori (60 s in 6 → 50 s)", () => {
    const doc = ch("cucchiaio", { times: { rossi: 60_000, blu: 55_000 }, players: { rossi: 6, blu: 5 } });
    expect(challengeTimes(doc)).toMatchObject({ rossi: 50_000, blu: 55_000 });
    expect(teamTime(doc, "rossi")).toEqual({ ms: 50_000, raw: 60_000, players: 6 });
    expect(teamTime(doc, "blu")).toEqual({ ms: 55_000, raw: 55_000, players: null });
  });
  it("penna e torre non si correggono; tempi vecchi senza giocatori restano come sono", () => {
    expect(challengeTimes(ch("penna", { times: { rossi: 60_000 }, players: { rossi: 6 } })).rossi).toBe(60_000);
    expect(challengeTimes(ch("bicchieri", { times: { rossi: 60_000 } })).rossi).toBe(60_000);
  });
  it("anche il cronometro dal vivo vale riportato a 5", () => {
    const doc = ch("bicchieri", { times: {}, run: { teamId: "verdi", startedAt: 0, players: 6 } });
    expect(challengeTimes(doc, 12_000).verdi).toBe(10_000);
  });
  it("i punti si danno sui tempi riportati a 5", () => {
    const doc = ch("cucchiaio", { times: { rossi: 58_000, blu: 50_000, verdi: 52_000, gialli: 70_000 }, players: { rossi: 6, blu: 5, verdi: 5, gialli: 5 } });
    const st = standings({ adjustMs: {}, standingsTiebreak: null }, [doc]);
    expect(st.points).toEqual({ rossi: 4, blu: 3, verdi: 2, gialli: 1 });
  });
});

describe("standings", () => {
  const challenges = [
    ch("penna", { times: { rossi: 60_000, blu: 40_000, verdi: 50_000, gialli: 70_000 } }),
    ch("cucchiaio", { times: { rossi: 30_000, blu: 45_000, verdi: 30_000, gialli: 20_000 } }),
  ];
  it("punti per posizione (4-3-2-1, tempi identici a pari punti); a parità di punti vince il tempo totale", () => {
    const st = standings({ adjustMs: {}, standingsTiebreak: null }, challenges);
    expect(st.points).toEqual({ rossi: 5, blu: 5, verdi: 6, gialli: 5 });
    expect(st.total).toEqual({ rossi: 90_000, blu: 85_000, verdi: 80_000, gialli: 90_000 });
    expect(st.order.slice(0, 2)).toEqual(["verdi", "blu"]);
    expect(st.played).toEqual({ rossi: 2, blu: 2, verdi: 2, gialli: 2 });
    expect(st.ties).toEqual([["rossi", "gialli"]]);
  });
  it("le correzioni del regista spostano il totale (mai sotto zero), che conta solo a parità di punti", () => {
    const st = standings({ adjustMs: { gialli: -5_000, rossi: -999_999 }, standingsTiebreak: null }, challenges);
    expect(st.total.gialli).toBe(85_000);
    expect(st.total.rossi).toBe(0);
    expect(st.order.slice(0, 2)).toEqual(["verdi", "rossi"]);
  });
  it("una sfida disastrosa non condanna: tre vittorie battono un tempo totale migliore", () => {
    const four = ["penna", "cucchiaio", "torre", "bicchieri"].map((id, i) =>
      ch(id, { times: i === 0 ? { rossi: 900_000, blu: 20_000, verdi: 21_000, gialli: 22_000 } : { rossi: 10_000, blu: 32_000, verdi: 31_000, gialli: 30_000 } }),
    );
    const st = standings({ adjustMs: {}, standingsTiebreak: null }, four);
    expect(st.points.rossi).toBe(1 + 4 * 3);
    expect(st.total.rossi).toBeGreaterThan(st.total.blu);
    expect(st.order[0]).toBe("rossi");
  });
  it("una sfida a metà non dà ancora punti", () => {
    const st = standings({ adjustMs: {}, standingsTiebreak: null }, [ch("penna", { times: { rossi: 1_000, blu: 2_000, verdi: 3_000 } })]);
    expect(st.points).toEqual({ rossi: 0, blu: 0, verdi: 0, gialli: 0 });
  });
  it("a metà sfida chi non ha ancora giocato va in fondo, non in testa", () => {
    const mid = [ch("penna", { times: { rossi: 60_000, blu: 40_000 }, run: { teamId: "verdi", startedAt: 0 } })];
    const st = standings({ adjustMs: {}, standingsTiebreak: null }, mid, 10_000);
    expect(st.order).toEqual(["verdi", "blu", "rossi", "gialli"]);
    expect(st.notStarted).toEqual(["gialli"]);
  });
  it("durante una prova il totale cresce col cronometro", () => {
    const live = [...challenges, ch("torre", { times: {}, run: { teamId: "verdi", startedAt: 0 } })];
    expect(standings({ adjustMs: {}, standingsTiebreak: null }, live, 7_000).total.verdi).toBe(87_000);
  });
});
