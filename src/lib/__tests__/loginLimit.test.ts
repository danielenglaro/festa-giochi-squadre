import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { MAX_WRONG_PER_MINUTE, loginWait, noteWrongLogin } = await import("../server/loginLimit");

describe("freno ai tentativi d'ingresso", () => {
  it("dopo troppi errori in un minuto si aspetta, poi si riprova", () => {
    const t0 = 1_000_000;
    for (let i = 0; i < MAX_WRONG_PER_MINUTE - 1; i++) noteWrongLogin("1.2.3.4", t0 + i);
    expect(loginWait("1.2.3.4", t0 + 100)).toBe(0);
    noteWrongLogin("1.2.3.4", t0 + 100);
    expect(loginWait("1.2.3.4", t0 + 200)).toBeGreaterThan(50);
    expect(loginWait("5.6.7.8", t0 + 200)).toBe(0);
    expect(loginWait("1.2.3.4", t0 + 61_000)).toBe(0);
  });
});
