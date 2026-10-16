import { describe, expect, it } from "vitest";
import { TEAM_IDS } from "../../config/teams";
import { balanceTeams, matchParticipants, teamSize } from "../participants";
import type { Participant } from "../types";

const p = (displayName: string, extra: Partial<Participant> = {}): Participant => ({
  key: displayName.toLowerCase().replace(/ /g, "-"),
  displayName,
  createdAt: 0,
  teamId: null,
  loggedInAt: null,
  photoAt: null,
  ...extra,
});
const list = [p("Mario Rossi"), p("Maria"), p("Anna Mariani"), p("Luca")];

describe("matchParticipants", () => {
  it("suggerisce solo i nomi che iniziano con quanto scritto", () => {
    expect(matchParticipants("mari", list).map((x) => x.displayName)).toEqual(["Mario Rossi", "Maria"]);
    expect(matchParticipants("ross", list)).toEqual([]);
    expect(matchParticipants("mario r", list).map((x) => x.displayName)).toEqual(["Mario Rossi"]);
  });
  it("ignora maiuscole e accenti e non suggerisce nulla a campo vuoto", () => {
    expect(matchParticipants("LÙCA", list).map((x) => x.displayName)).toEqual(["Luca"]);
    expect(matchParticipants("  ", list)).toEqual([]);
  });
});

describe("balanceTeams", () => {
  const people = Array.from({ length: 23 }, (_, i) => p(`Ospite ${i}`));
  it("distribuisce tutti con squadre che differiscono al massimo di uno", () => {
    const a = balanceTeams(people, true);
    expect(Object.keys(a)).toHaveLength(23);
    const counts = TEAM_IDS.map((t) => Object.values(a).filter((x) => x === t).length);
    expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1);
  });
  it("lascia dove sono quelli già in squadra e riempie le più piccole", () => {
    const fixed = [p("A", { teamId: "rossi" }), p("B", { teamId: "rossi" }), p("C", { teamId: "rossi" }), p("D"), p("E"), p("F")];
    const a = balanceTeams(fixed, false);
    expect(Object.keys(a).sort()).toEqual(["d", "e", "f"]);
    expect(Object.values(a)).not.toContain("rossi");
  });
  it("chi è fuori dalle squadre (solo outfit / andato via) non viene rimesso dentro né contato", () => {
    const guests = [p("A", { teamId: "rossi" }), p("B", { noTeam: true }), p("C")];
    for (const all of [false, true]) expect(Object.keys(balanceTeams(guests, all))).not.toContain("b");
    expect(teamSize([p("A", { teamId: "rossi" }), p("B", { noTeam: true, teamId: null }), p("C", { teamId: "rossi" })], "rossi")).toBe(2);
  });
});
