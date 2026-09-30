import { describe, expect, it } from "vitest";
import { eligibleVoters, isJoined, matchParticipants, suggestTitle } from "../participants";
import type { Participant } from "../types";

const p = (displayName: string, extra: Partial<Participant> = {}): Participant => ({
  key: displayName.toLowerCase().replace(/ /g, "-"),
  displayName,
  createdAt: 0,
  joinedAt: null,
  ...extra,
});
const list = [p("Mario Rossi"), p("Maria"), p("Anna Mariani"), p("Luca")];

describe("isJoined", () => {
  it("distingue chi è entrato da chi è solo in lista", () => {
    expect(isJoined({ joinedAt: null })).toBe(false);
    expect(isJoined({ joinedAt: 123 })).toBe(true);
    expect(isJoined({})).toBe(true); // partecipanti creati prima della lista invitati
  });
});

describe("matchParticipants", () => {
  it("suggerisce solo i nomi che iniziano con quanto scritto", () => {
    expect(matchParticipants("mari", list).map((x) => x.displayName)).toEqual(["Mario Rossi", "Maria"]);
    expect(matchParticipants("a", list).map((x) => x.displayName)).toEqual(["Anna Mariani"]);
    expect(matchParticipants("ross", list)).toEqual([]);
    expect(matchParticipants("mario r", list).map((x) => x.displayName)).toEqual(["Mario Rossi"]);
  });
  it("ignora maiuscole e accenti e non suggerisce nulla a campo vuoto", () => {
    expect(matchParticipants("LÙCA", list).map((x) => x.displayName)).toEqual(["Luca"]);
    expect(matchParticipants("  ", list)).toEqual([]);
  });
});

describe("suggestTitle", () => {
  const people = [p("Anna", { song: "Felicità" }), p("Luca", { song: "Felicità " }), p("Sara", { song: "Volare" }), p("Zeno")];
  it("propone la canzone in lista", () => {
    expect(suggestTitle(["sara"], people)).toBe("Volare");
    expect(suggestTitle(["anna", "luca"], people)).toBe("Felicità");
  });
  it("lascia vuoto se non c'è canzone o se sono diverse", () => {
    expect(suggestTitle(["zeno"], people)).toBe("");
    expect(suggestTitle(["anna", "sara"], people)).toBe("");
    expect(suggestTitle(["anna", "zeno"], people)).toBe("Felicità");
  });
});

describe("eligibleVoters", () => {
  it("conta solo chi è entrato e non si sta esibendo", () => {
    const people = [p("Anna", { joinedAt: 1 }), p("Luca", { joinedAt: 2 }), p("Sara"), p("Zeno", { joinedAt: 3 })];
    expect(eligibleVoters(["anna"], people)).toBe(2);
    expect(eligibleVoters(["sara"], people)).toBe(3);
  });
});
