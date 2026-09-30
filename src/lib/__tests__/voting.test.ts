import { describe, expect, it } from "vitest";
import { acceptsVotes, CLOSE_GRACE_MS, secondsLeft } from "../voting";

describe("secondsLeft", () => {
  it("è null finché il regista non chiede di chiudere", () => {
    expect(secondsLeft({ status: "open", closesAt: null }, 0)).toBeNull();
    expect(secondsLeft({ status: "closed", closesAt: 5000 }, 0)).toBeNull();
  });
  it("conta i secondi rimasti e si ferma a zero", () => {
    expect(secondsLeft({ status: "open", closesAt: 10_000 }, 0)).toBe(10);
    expect(secondsLeft({ status: "open", closesAt: 10_000 }, 9_100)).toBe(1);
    expect(secondsLeft({ status: "open", closesAt: 10_000 }, 12_000)).toBe(0);
    expect(secondsLeft({ status: "open", closesAt: 900_000 }, 0)).toBe(10);
  });
});

describe("acceptsVotes", () => {
  it("accetta voti durante il conto alla rovescia più la tolleranza, poi basta", () => {
    expect(acceptsVotes({ status: "open", closesAt: null }, 99_999)).toBe(true);
    expect(acceptsVotes({ status: "open", closesAt: 10_000 }, 10_000 + CLOSE_GRACE_MS)).toBe(true);
    expect(acceptsVotes({ status: "open", closesAt: 10_000 }, 10_001 + CLOSE_GRACE_MS)).toBe(false);
    expect(acceptsVotes({ status: "pending", closesAt: null }, 0)).toBe(false);
  });
});
