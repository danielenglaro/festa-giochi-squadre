import { describe, expect, it } from "vitest";
import { challengeComplete, challengeTimes, rankTeams, runElapsed, scalingOn, standings, teamTime } from "../ranking";
import { parseStopwatch } from "../format";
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
    expect(challengeTimes(ch("pingpong", { times: { rossi: 61_000, blu: 45_500 } }))).toEqual({ rossi: 61_000, blu: 45_500, verdi: 0, gialli: 0 });
  });
  it("con `now` conta anche il cronometro che sta scorrendo", () => {
    const doc = ch("pingpong", { times: { rossi: 61_000 }, run: { teamId: "verdi", startedAt: 1_000 } });
    expect(challengeTimes(doc, 13_500).verdi).toBe(12_500);
    expect(challengeTimes(doc).verdi).toBe(0);
  });
  it("una sfida è completa quando tutte e 4 hanno un tempo", () => {
    expect(challengeComplete(ch("pingpong", { times: { rossi: 1, blu: 2, verdi: 3 } }))).toBe(false);
    expect(challengeComplete(ch("pingpong", { times: { rossi: 1, blu: 2, verdi: 3, gialli: 4 } }))).toBe(true);
  });
});

describe("squadra più numerosa", () => {
  it("giochi a persona: il tempo si riporta a 4 giocatori (50 s in 5 → 40 s)", () => {
    const doc = ch("cucchiaio", { times: { rossi: 50_000, blu: 45_000 }, players: { rossi: 5, blu: 4 } });
    expect(challengeTimes(doc)).toMatchObject({ rossi: 40_000, blu: 45_000 });
    expect(teamTime(doc, "rossi")).toEqual({ ms: 40_000, raw: 50_000, players: 5 });
    expect(teamTime(doc, "blu")).toEqual({ ms: 45_000, raw: 45_000, players: null });
  });
  it("i giochi a compito fisso non si correggono; tempi senza giocatori restano come sono", () => {
    expect(challengeTimes(ch("pingpong", { times: { rossi: 60_000 }, players: { rossi: 6 } })).rossi).toBe(60_000);
    expect(challengeTimes(ch("cucchiaio", { times: { rossi: 60_000 } })).rossi).toBe(60_000);
  });
  it("anche una squadra più piccola si riporta a 4 (30 s in 3 → 40 s)", () => {
    expect(challengeTimes(ch("biscotto", { times: { blu: 30_000 }, players: { blu: 3 } })).blu).toBe(40_000);
  });
  it("la regia può spegnere la correzione in un singolo gioco", () => {
    const doc = ch("cucchiaio", { times: { rossi: 60_000 }, players: { rossi: 6 }, scaling: false });
    expect(scalingOn(doc)).toBe(false);
    expect(challengeTimes(doc).rossi).toBe(60_000);
    expect(teamTime(doc, "rossi")).toEqual({ ms: 60_000, raw: 60_000, players: null });
    expect(scalingOn(ch("pingpong", { scaling: true }))).toBe(false);
  });
  it("anche il cronometro dal vivo vale riportato a 4", () => {
    const doc = ch("cucchiaio", { times: {}, run: { teamId: "verdi", startedAt: 0, players: 5 } });
    expect(challengeTimes(doc, 10_000).verdi).toBe(8_000);
  });
  it("i punti si danno sui tempi riportati", () => {
    const doc = ch("cucchiaio", { times: { rossi: 58_000, blu: 50_000, verdi: 52_000, gialli: 70_000 }, players: { rossi: 6, blu: 5, verdi: 5, gialli: 5 } });
    const st = standings({ standingsTiebreak: null }, [doc]);
    expect(st.points).toEqual({ rossi: 4, blu: 3, verdi: 2, gialli: 1 });
  });
});

describe("standings", () => {
  const challenges = [
    ch("pingpong", { times: { rossi: 60_000, blu: 40_000, verdi: 50_000, gialli: 70_000 } }),
    ch("piramide", { times: { rossi: 30_000, blu: 45_000, verdi: 30_000, gialli: 20_000 } }),
  ];
  it("punti per posizione (4-3-2-1, tempi identici a pari punti); a pari punti si fa il duello, il tempo non conta", () => {
    const st = standings({ standingsTiebreak: null }, challenges);
    expect(st.points).toEqual({ rossi: 5, blu: 5, verdi: 6, gialli: 5 });
    expect(st.order[0]).toBe("verdi");
    expect(st.rank).toMatchObject({ verdi: 1, rossi: 2, blu: 2, gialli: 2 });
    expect(st.ties).toEqual([["rossi", "blu", "gialli"]]);
  });
  it("dopo il duello la regia indica l'ordine e la parità sparisce", () => {
    const st = standings({ standingsTiebreak: ["gialli", "rossi", "blu"] }, challenges);
    expect(st.order).toEqual(["verdi", "gialli", "rossi", "blu"]);
    expect(st.ties).toEqual([]);
  });
  it("un tempo corretto cambia subito i punti", () => {
    const fixed = [challenges[0], ch("piramide", { times: { ...challenges[1].times, blu: 10_000 } })];
    expect(standings({ standingsTiebreak: null }, fixed).points.blu).toBe(4 + 4);
  });
  it("un gioco disastroso non condanna: conta la posizione, non il distacco", () => {
    const four = ["pingpong", "cucchiaio", "biscotto", "percorso"].map((id, i) =>
      ch(id, { times: i === 0 ? { rossi: 900_000, blu: 20_000, verdi: 21_000, gialli: 22_000 } : { rossi: 10_000, blu: 32_000, verdi: 31_000, gialli: 30_000 } }),
    );
    const st = standings({ standingsTiebreak: null }, four);
    expect(st.points.rossi).toBe(1 + 4 * 3);
    expect(st.order[0]).toBe("rossi");
  });
  it("un gioco a metà non dà ancora punti", () => {
    const st = standings({ standingsTiebreak: null }, [ch("pingpong", { times: { rossi: 1_000, blu: 2_000, verdi: 3_000 } })]);
    expect(st.points).toEqual({ rossi: 0, blu: 0, verdi: 0, gialli: 0 });
  });
  it("chi non ha ancora giocato nulla è segnato a parte", () => {
    const mid = [ch("pingpong", { times: { rossi: 60_000, blu: 40_000 }, run: { teamId: "verdi", startedAt: 0 } })];
    expect(standings({ standingsTiebreak: null }, mid, 10_000).notStarted).toEqual(["gialli"]);
  });
});

describe("parseStopwatch", () => {
  it("capisce minuti:secondi.decimi o solo secondi", () => {
    expect(parseStopwatch("1:23.4")).toBe(83_400);
    expect(parseStopwatch("1:23")).toBe(83_000);
    expect(parseStopwatch("83,4")).toBe(83_400);
    expect(parseStopwatch(" 45 ")).toBe(45_000);
    expect(parseStopwatch("0:05.25")).toBe(5_250);
  });
  it("rifiuta quello che non è un tempo", () => {
    expect(parseStopwatch("")).toBeNull();
    expect(parseStopwatch("1:75")).toBeNull();
    expect(parseStopwatch("abc")).toBeNull();
  });
});

describe("conto alla rovescia 3-2-1", () => {
  it("al Via il tempo resta a zero finché non finisce il 3-2-1", () => {
    const run = { startedAt: 10_000, goAt: 10_000 };
    expect(runElapsed(run, 8_000)).toBe(0);
    expect(runElapsed(run, 12_500)).toBe(2_500);
  });
  it("a Riprendi il tempo resta fermo a dov'era durante il 3-2-1, poi continua", () => {
    // Fermati a 21 s; ripresa alle 100 s con 3 s di conto: goAt 103 s, startedAt 103 − 21 = 82 s.
    const run = { startedAt: 82_000, goAt: 103_000 };
    expect(runElapsed(run, 101_000)).toBe(21_000);
    expect(runElapsed(run, 105_000)).toBe(23_000);
  });
  it("i tempi dal vivo usano lo stesso conto", () => {
    const doc = ch("pingpong", { times: {}, run: { teamId: "verdi", startedAt: 82_000, goAt: 103_000 } });
    expect(challengeTimes(doc, 101_000).verdi).toBe(21_000);
  });
});
