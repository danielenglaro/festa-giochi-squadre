// Codici dei foglietti: 4 cifre, facili da scrivere col tastierino del telefono.

export type Rng = () => number;

export function generateCodes(slipIds: string[], rng: Rng = Math.random): Record<string, string> {
  const used = new Set<string>();
  const codes: Record<string, string> = {};
  for (const id of slipIds) {
    let code: string;
    do code = String(Math.floor(rng() * 10000)).padStart(4, "0");
    while (used.has(code));
    used.add(code);
    codes[id] = code;
  }
  return codes;
}

export const normalizeCode = (raw: string) => raw.replace(/\D/g, "");

export type CodeCheck = "ok" | "wrong" | "other-team" | "used" | "later";

const slipPrefix = (slip: string) => slip.replace(/\d+$/, "");
const slipNumber = (slip: string) => Number(slip.match(/\d+$/)?.[0] ?? 0);

/**
 * Il codice inserito è quello del foglietto che la squadra sta cercando?
 * - `prefix`: lettera della squadra (R, B, …)
 * - `expectedSlip`: foglietto dello step corrente (null se lo step non ne ha, es. frecciette)
 * - `found`: quanti foglietti la squadra ha già trovato
 * "other-team": di un'altra squadra; "used": già usato; "later": di una tappa successiva.
 */
export function checkCode(
  raw: string,
  prefix: string,
  expectedSlip: string | null,
  found: number,
  codes: Record<string, string>,
): CodeCheck {
  const code = normalizeCode(raw);
  const slip = code ? Object.keys(codes).find((id) => codes[id] === code) : undefined;
  if (!slip) return "wrong";
  if (slipPrefix(slip) !== prefix) return "other-team";
  if (slip === expectedSlip) return "ok";
  return slipNumber(slip) <= found ? "used" : "later";
}

export const CODE_MESSAGES: Record<Exclude<CodeCheck, "ok">, string> = {
  wrong: "Codice sbagliato: controllate bene il foglietto.",
  "other-team": "Questo foglietto non è vostro! Rimettetelo dov'era, senza farvi vedere 🤫",
  used: "Questo foglietto l'avete già usato.",
  later: "Questo foglietto è di una tappa successiva: rimettetelo dov'era e seguite l'indizio!",
};
