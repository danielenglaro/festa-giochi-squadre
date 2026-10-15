import { checkCode, normalizeCode, type CodeCheck } from "./codes";
import type { HuntMe, HuntStep, StepView } from "./huntTypes";
import type { HuntDoc, TeamId } from "./types";

/** In regia ogni squadra si "scalda" col tempo passato sulla tappa: verde all'inizio, rossa a questo punto. */
export const STUCK_FULL_MS = 15 * 60_000;

/** Quanto è ferma una squadra, da 0 (appena arrivata alla tappa) a 1 (rossa). Cresce piano: nessuna soglia fissa. */
export const stuckHeat = (msOnStep: number) => Math.min(Math.max(msOnStep / STUCK_FULL_MS, 0), 1);

/** Colore del tempo sulla tappa: verde → giallo → arancione → rosso. */
export const heatColor = (heat: number) => `hsl(${Math.round(140 * (1 - heat))} 90% 55%)`;

export const reverseText = (s: string) => [...s].reverse().join("");

const KEYPAD = ["", "", "ABC", "DEF", "GHI", "JKL", "MNO", "PQRS", "TUV", "WXYZ"];

/** Come si scriveva un SMS sul vecchio cellulare: D = 3, O = 666, spazio = 0. */
export const keypadText = (s: string) =>
  [...s.toUpperCase()]
    .map((c) => {
      if (c === " ") return "0";
      const key = KEYPAD.findIndex((letters) => letters.includes(c));
      return key < 0 ? c : String(key).repeat(KEYPAD[key].indexOf(c) + 1);
    })
    .join(" ");

/** Testo da mostrare per un cifrato (lo specchio si rovescia con il CSS). */
export function cipherText(step: Extract<HuntStep, { tipo: "cifrato" }>): string {
  if (step.modalita === "inverso") return step.testo_mostrato ?? reverseText(step.testo_chiaro ?? "");
  if (step.modalita === "specchio") return step.testo_chiaro ?? "";
  if (step.modalita === "tastierino") return keypadText(step.testo_chiaro ?? "");
  return step.testo_mostrato ?? "";
}

/** Quanti foglietti la squadra ha già trovato (step con foglietto prima di quello corrente). */
export const foundSlips = (steps: HuntStep[], doc: Pick<HuntDoc, "step">) => steps.filter((s) => s.n < doc.step && s.foglietto).length;

/** Risposta scritta, senza maiuscole, spazi e punteggiatura: "47 Giorni!" → "47giorni". */
export const normalizeAnswer = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/€/g, "euro")
    .replace(/,/g, ".")
    .replace(/[^a-z0-9.]/g, "")
    .replace(/^\.+|\.+$/g, "");

const numbersIn = (s: string) => (s.match(/\d+(?:[.,]\d+)?/g) ?? []).map((n) => Number(n.replace(",", ".")));

/** La risposta al quiz è giusta? Per le domande aperte vale anche il solo numero giusto ("il 47° giorno"). */
export function quizAnswerOk(step: Extract<HuntStep, { tipo: "quiz" }>, answer: string): boolean {
  if (step.opzioni) return answer === step.corretta;
  const accepted = [step.corretta, ...(step.accetta ?? [])];
  // Le parole di contorno non contano ("l'ottavo giorno" = "ottavo"); le unità di misura sì ("5 euro" ≠ "5 centesimi").
  const core = (s: string) => normalizeAnswer(s.toLowerCase().replace(/\b(il|l'|lo|al|dopo|in|giorn[oi])\b/g, " "));
  if (accepted.some((a) => normalizeAnswer(a) === normalizeAnswer(answer) || core(a) === core(answer))) return true;
  const nums = numbersIn(answer);
  if (nums.length !== 1) return false;
  const numeric = (a: string) => (/^\d+(?:[.,]\d+)?$/.test(a.trim()) ? numbersIn(a)[0] : null);
  const low = answer.toLowerCase();
  // Con l'unità scritta si confronta col valore vero (in euro): "5 centesimi" = 0,05; "5 euro" = 5.
  if (/cent/.test(low)) return numeric(step.corretta) === Math.round(nums[0]) / 100;
  if (/euro|€/.test(low)) return numeric(step.corretta) === nums[0];
  return accepted.some((a) => numeric(a) === nums[0]);
}

/** Attesa dopo un codice sbagliato: 10 s, poi 20 s, 30 s… fino a 60 s, finché non indovinano un codice. */
export const codeLockMs = (wrongStreak: number) => Math.min(wrongStreak * 10_000, 60_000);

/** Dopo una risposta sbagliata al quiz si aspetta prima di riprovare. */
export const QUIZ_RETRY_MS = 60_000;

/** Da quando la squadra può rispondere di nuovo al quiz dello step n (null = subito). */
export function quizRetryAt(doc: Pick<HuntDoc, "quizAttempts">, n: number): number | null {
  const last = doc.quizAttempts.filter((a) => a.n === n).at(-1);
  return last ? last.at + QUIZ_RETRY_MS : null;
}

/** Il codice scritto sblocca la tappa? Prima il numero fisso della tappa (se c'è), poi i codici dei foglietti. */
export function checkStepCode(raw: string, step: HuntStep, prefix: string, found: number, codes: Record<string, string>): CodeCheck {
  if (step.codice && normalizeCode(raw) === step.codice) return "ok";
  return checkCode(raw, prefix, step.foglietto, found, codes);
}

export type Requirement = "code" | "darts" | "quiz" | "treasure";

/** Cosa serve per superare lo step. */
export function requirement(step: HuntStep, doc: Pick<HuntDoc, "quizSolved">): Requirement {
  if (step.tipo === "finale") return "treasure";
  if (step.tipo === "sfida_frecciette") return "darts";
  if (step.tipo === "quiz" && !doc.quizSolved.includes(step.n)) return "quiz";
  return "code";
}

export type MediaKind = "image" | "original" | "reversed";
export type MediaUrl = (n: number, kind: MediaKind) => string | null;

export function stepView(step: HuntStep, doc: HuntDoc, media: MediaUrl): StepView {
  const done = step.n < doc.step;
  const helpOpen = doc.helpShown.includes(step.n);
  const base = { n: step.n, help: helpOpen && step.aiuto ? step.aiuto : null, hasHelp: !!step.aiuto, done, titolo: step.titolo, fixedCode: !!step.codice };
  switch (step.tipo) {
    case "indovinello":
      return { ...base, kind: "indovinello", testo: step.testo };
    case "classifica":
      return { ...base, kind: "classifica", righe: step.righe };
    case "foto_zoom":
      return { ...base, kind: "foto_zoom", didascalia: step.didascalia, imageUrl: media(step.n, "image") };
    case "cifrato":
      return { ...base, kind: "cifrato", modalita: step.modalita, istruzione: step.istruzione, testo: cipherText(step) };
    case "rebus":
      return { ...base, kind: "rebus", rebus: step.rebus };
    case "sfida_frecciette":
      return { ...base, kind: "sfida_frecciette", soglia: doc.dartsThreshold, testo: step.testo };
    case "vocale":
      return {
        ...base,
        kind: "vocale",
        reversedUrl: media(step.n, "reversed"),
        originalUrl: helpOpen || done ? media(step.n, "original") : null,
      };
    case "quiz": {
      const solved = doc.quizSolved.includes(step.n);
      return {
        ...base,
        kind: "quiz",
        domanda: step.domanda,
        opzioni: step.opzioni ?? null,
        eliminated: doc.quizAttempts.filter((a) => a.n === step.n).map((a) => a.option),
        retryAt: solved ? null : quizRetryAt(doc, step.n),
        solved,
        successo: solved ? (step.testo_successo ?? null) : null,
      };
    }
    case "finale":
      return { ...base, kind: "finale", rebus: step.rebus ?? null, testo: step.testo ?? null };
  }
}

/** Tutto quello che il telefono di una squadra può vedere della caccia, adesso. */
export function huntMe(teamId: TeamId, steps: HuntStep[], doc: HuntDoc, now: number, media: MediaUrl, winner: TeamId | null): HuntMe {
  const waiting = now < doc.startAt;
  const current = steps[doc.step];
  return {
    teamId,
    waiting,
    startAt: doc.startAt,
    current: doc.step,
    steps: waiting ? [] : steps.filter((s) => s.n <= doc.step).map((s) => stepView(s, doc, media)),
    next: winner ? (winner === teamId ? "won" : "lost") : requirement(current, doc),
    codeLockUntil: doc.codeLockUntil,
    totalSteps: steps.length,
  };
}

/** Passa allo step successivo: si riparte senza attese per i codici sbagliati della tappa prima. */
export function advance(
  doc: HuntDoc,
  steps: HuntStep[],
  now: number,
): Pick<HuntDoc, "step" | "stepStartedAt" | "completed" | "wrongStreak" | "codeLockUntil"> {
  if (doc.step >= steps.length - 1) throw new Error("Già all'ultimo step");
  return { step: doc.step + 1, stepStartedAt: now, completed: [...doc.completed, { n: doc.step, at: now }], wrongStreak: 0, codeLockUntil: 0 };
}

export function newHuntDoc(o: { startAt: number; darts: number }): HuntDoc {
  return {
    step: 0,
    stepStartedAt: o.startAt,
    startAt: o.startAt,
    completed: [],
    helpShown: [],
    quizAttempts: [],
    quizSolved: [],
    dartsThreshold: o.darts,
    wrongCodes: 0,
    codeLockUntil: 0,
    wrongStreak: 0,
  };
}
