import { describe, expect, it } from "vitest";
import { HUNT } from "../../config/hunt";
import { SLIPS_PER_TEAM, TEAM_IDS, TEAMS, allSlipIds } from "../../config/teams";
import { DARTS_BY_POSITION, dartsFor } from "../advantage";
import { checkCode, generateCodes } from "../codes";
import { advance, checkStepCode, cipherText, codeLockMs, stuckHeat, foundSlips, huntMe, newHuntDoc, quizAnswerOk, requirement } from "../hunt";
import { HUNT_TOTAL_STEPS } from "../huntTypes";
import { generatePassword, normalizePassword } from "../passwords";

const media = () => "/media";

describe("contenuti della caccia", () => {
  it.each(TEAM_IDS)("%s: 8 step, foglietti in ordine, finale in fondo", (t) => {
    const steps = HUNT[t];
    expect(steps).toHaveLength(HUNT_TOTAL_STEPS);
    steps.forEach((s, i) => expect(s.n).toBe(i));
    const slips = steps.filter((s) => s.foglietto).map((s) => s.foglietto);
    expect(slips.length).toBeLessThanOrEqual(SLIPS_PER_TEAM);
    expect(slips.length).toBeGreaterThanOrEqual(4);
    expect(slips).toEqual(slips.map((_, i) => `${TEAMS[t].prefix}${i + 1}`));
    expect(steps.at(-1)!.tipo).toBe("finale");
    for (const s of steps) if (s.tipo === "quiz" && s.opzioni) expect(s.opzioni).toContain(s.corretta);
    for (const s of steps) if (s.foglietto) expect(s.zona).toBeTruthy();
  });
  it("freccette alle tappe 1, 3, 5 e 7: due tappe tra una squadra e l'altra", () => {
    const at = TEAM_IDS.map((t) => HUNT[t].findIndex((s) => s.tipo === "sfida_frecciette"));
    expect([...at].sort()).toEqual([0, 2, 4, 6]);
  });
});

describe("cifrati", () => {
  it("inverso: genera il testo al contrario", () => {
    expect(cipherText({ n: 0, tipo: "cifrato", nascondiglio: "", foglietto: null, modalita: "tastierino", istruzione: "", testo_chiaro: "DOVE I PP" })).toBe(
      "3 666 888 33 0 444 0 7 7",
    );
    expect(cipherText({ n: 0, tipo: "cifrato", nascondiglio: "", foglietto: null, modalita: "inverso", istruzione: "", testo_chiaro: "CON LA BARCA" })).toBe(
      "ACRAB AL NOC",
    );
  });
});

describe("codici dei foglietti", () => {
  const codes = generateCodes(allSlipIds());
  it("20 codici diversi da 4 cifre", () => {
    const values = Object.values(codes);
    expect(values).toHaveLength(20);
    expect(new Set(values).size).toBe(20);
    values.forEach((c) => expect(c).toMatch(/^\d{4}$/));
  });
  it("riconosce giusto, altra squadra, già usato e tappa successiva", () => {
    expect(checkCode(codes.R2, "R", "R2", 1, codes)).toBe("ok");
    expect(checkCode(` ${codes.R2.slice(0, 2)} ${codes.R2.slice(2)} `, "R", "R2", 1, codes)).toBe("ok");
    expect(checkCode(codes.B2, "R", "R2", 1, codes)).toBe("other-team");
    expect(checkCode(codes.R1, "R", "R2", 1, codes)).toBe("used");
    expect(checkCode(codes.R5, "R", "R2", 1, codes)).toBe("later");
    expect(checkCode("xxxx", "R", "R2", 1, codes)).toBe("wrong");
  });
  it("durante le freccette nessun codice sblocca", () => {
    expect(checkCode(codes.R3, "R", null, 2, codes)).toBe("later");
  });
});

describe("avanzamento", () => {
  const steps = HUNT.rossi;
  it("partenza ritardata: niente indizi prima del via", () => {
    const doc = newHuntDoc({ startAt: 10_000, darts: 80 });
    expect(huntMe("rossi", steps, doc, 5_000, media, null)).toMatchObject({ waiting: true, steps: [] });
    const me = huntMe("rossi", steps, doc, 10_000, media, null);
    expect(me.waiting).toBe(false);
    expect(me.steps).toHaveLength(1);
    expect(me.next).toBe("code");
  });
  it("mostra la soglia della squadra e mai soluzioni o nascondigli", () => {
    let doc = newHuntDoc({ startAt: 0, darts: 80 });
    doc = { ...doc, ...advance(doc, steps, 1) };
    doc = { ...doc, ...advance(doc, steps, 2) };
    const me = huntMe("rossi", steps, doc, 3, media, null);
    expect(me.next).toBe("darts");
    expect(me.steps.at(-1)).toMatchObject({ kind: "sfida_frecciette", soglia: 80 });
    const json = JSON.stringify(me);
    expect(json).not.toContain("Cabinato");
    expect(json).not.toContain("Forno");
    expect(foundSlips(steps, doc)).toBe(2);
  });
  it("quiz: le opzioni sbagliate spariscono, la giusta sblocca il testo di successo", () => {
    const quiz = steps.find((s) => s.tipo === "quiz")!;
    const doc = {
      ...newHuntDoc({ startAt: 0, darts: 100 }),
      step: quiz.n,
      quizAttempts: [{ n: quiz.n, option: "72", at: 1 }],
    };
    expect(requirement(quiz, doc)).toBe("quiz");
    const view = huntMe("rossi", steps, doc, 1, media, null).steps.at(-1)!;
    expect(view).toMatchObject({ kind: "quiz", eliminated: ["72"], retryAt: 60_001, solved: false, successo: null });
    const solved = { ...doc, quizSolved: [quiz.n] };
    expect(requirement(quiz, solved)).toBe("code");
    expect(huntMe("rossi", steps, solved, 1, media, null).steps.at(-1)).toMatchObject({ solved: true });
  });
  it("quiz aperto: accetta il numero giusto scritto in tanti modi", () => {
    const quiz = { n: 0, tipo: "quiz" as const, nascondiglio: "", foglietto: null, domanda: "", corretta: "47", accetta: ["quarantasette"], testo_successo: "" };
    for (const a of ["47", " 47 giorni", "Il 47° giorno", "QUARANTASETTE!"]) expect(quizAnswerOk(quiz, a)).toBe(true);
    for (const a of ["24", "48", "47 o 24", "", "470"]) expect(quizAnswerOk(quiz, a)).toBe(false);
  });
  it("regia: la squadra si scalda piano col tempo sulla tappa, rossa a 15 minuti", () => {
    expect([0, 5, 7.5, 15, 40].map((m) => stuckHeat(m * 60_000))).toEqual([0, 1 / 3, 0.5, 1, 1]);
  });
  it("quiz aperto con soldi: conta l'unità (5 euro è sbagliato)", () => {
    const palla = { n: 0, tipo: "quiz" as const, nascondiglio: "", foglietto: null, domanda: "", corretta: "0,05", accetta: ["5 centesimi", "cinque centesimi di euro", "5"] };
    for (const a of ["0,05", "0.05 €", "€0,05", "5 centesimi", "5 cent", "5 centesimi di euro", "cinque centesimi di euro", "5"]) expect(quizAnswerOk(palla, a), a).toBe(true);
    for (const a of ["5 euro", "5€", "€ 5", "0,5", "50 centesimi", "10 centesimi", "0,10"]) expect(quizAnswerOk(palla, a), a).toBe(false);
  });
  it("pendolo dei Verdi: niente foglietto, vale il numero di serie scritto due volte", () => {
    const pendolo = HUNT.verdi.find((s) => s.codice)!;
    expect(pendolo.foglietto).toBeNull();
    const codes = { V1: "1111", V2: "2222" };
    expect(checkStepCode("6262", pendolo, "V", 1, codes)).toBe("ok");
    expect(checkStepCode(" 62 62 ", pendolo, "V", 1, codes)).toBe("ok");
    for (const wrong of ["66", "124", "62", "12"]) expect(checkStepCode(wrong, pendolo, "V", 1, codes)).toBe("wrong");
    expect(checkStepCode("2222", pendolo, "V", 1, codes)).toBe("later");
  });
  it("codici sbagliati: attesa di 10 s in più ogni volta, al massimo 60", () => {
    expect([1, 2, 3, 6, 7, 20].map(codeLockMs)).toEqual([10_000, 20_000, 30_000, 60_000, 60_000, 60_000]);
  });
  it("il vocale originale arriva solo con l'aiuto", () => {
    const vocale = steps.find((s) => s.tipo === "vocale")!;
    const doc = { ...newHuntDoc({ startAt: 0, darts: 100 }), step: vocale.n };
    expect(huntMe("rossi", steps, doc, 1, media, null).steps.at(-1)).toMatchObject({ originalUrl: null, help: null });
    const helped = { ...doc, helpShown: [vocale.n] };
    expect(huntMe("rossi", steps, helped, 1, media, null).steps.at(-1)).toMatchObject({ originalUrl: "/media" });
  });
  it("vincitore e sconfitti", () => {
    const doc = newHuntDoc({ startAt: 0, darts: 100 });
    expect(huntMe("rossi", steps, doc, 1, media, "rossi").next).toBe("won");
    expect(huntMe("rossi", steps, doc, 1, media, "blu").next).toBe("lost");
  });
});

describe("vantaggio: soglia delle freccette", () => {
  it("30 / 40 / 50 / 60 dal primo al quarto", () => {
    expect([0, 1, 2, 3].map((i) => dartsFor(i))).toEqual([30, 40, 50, 60]);
    expect(DARTS_BY_POSITION).toHaveLength(4);
  });
  it("squadra da 6: un tiro in più, soglia più alta in proporzione", () => {
    expect([0, 1, 2, 3].map((i) => dartsFor(i, 6))).toEqual([36, 48, 60, 72]);
    expect(dartsFor(1, 5)).toBe(40);
    expect(dartsFor(1, 4)).toBe(32);
  });
  it("fuori scala resta nei limiti", () => {
    expect(dartsFor(-1)).toBe(30);
    expect(dartsFor(9)).toBe(60);
  });
});

describe("password", () => {
  it("parola + 2 cifre, senza doppioni", () => {
    const taken = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const pwd = generatePassword(Math.random, taken);
      expect(pwd).toMatch(/^[a-z]+\d{2}$/);
      expect(taken.has(pwd)).toBe(false);
      taken.add(pwd);
    }
  });
  it("maiuscole e spazi non contano", () => {
    expect(normalizePassword(" Gatto 42 ")).toBe("gatto42");
  });
});
