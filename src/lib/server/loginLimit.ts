import "server-only";

// Freno ai tentativi a caso sulla schermata d'ingresso: le password sono poche migliaia, uno script le proverebbe
// tutte in un paio di minuti. Contano solo i tentativi SBAGLIATI, per indirizzo: gli ospiti in casa escono tutti
// dallo stesso wifi, e chi scrive giusto non deve mai essere fermato. In memoria: basta per una festa.

const WINDOW_MS = 60_000;
export const MAX_WRONG_PER_MINUTE = 10;
const wrong = new Map<string, number[]>();

const recent = (ip: string, now: number) => (wrong.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);

/** Secondi da aspettare prima di poter riprovare (0 = si può). */
export function loginWait(ip: string, now = Date.now()): number {
  const list = recent(ip, now);
  if (list.length < MAX_WRONG_PER_MINUTE) return 0;
  return Math.ceil((list[0] + WINDOW_MS - now) / 1000);
}

export function noteWrongLogin(ip: string, now = Date.now()) {
  wrong.set(ip, [...recent(ip, now), now]);
  if (wrong.size > 5000) wrong.clear();
}

export const clientIp = (headers: Headers) => headers.get("x-forwarded-for")?.split(",")[0].trim() || headers.get("x-real-ip") || "local";
