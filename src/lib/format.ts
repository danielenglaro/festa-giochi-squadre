/** "Anna" · "Anna e Luca" · "Anna, Luca e Sara" */
export function joinNames(names: string[]): string {
  return names.length <= 1 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} e ${names[names.length - 1]}`;
}

/** 125000 → "2:05"; oltre l'ora "1:02:05". */
export function fmtDuration(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}

/** Cronometro: 83456 → "1:23.4" (minuti:secondi.decimi). */
export function fmtStopwatch(ms: number): string {
  const tenths = Math.max(0, Math.floor(ms / 100));
  const m = Math.floor(tenths / 600);
  const s = Math.floor((tenths % 600) / 10);
  return `${m}:${String(s).padStart(2, "0")}.${tenths % 10}`;
}

/**
 * Il contrario di fmtStopwatch, per correggere un tempo a mano: "1:23.4", "1:23", "83.4", "83,4", "83" → ms.
 * null se non si capisce.
 */
export function parseStopwatch(text: string): number | null {
  const m = /^\s*(?:(\d+)\s*:\s*)?(\d+)(?:[.,](\d+))?\s*$/.exec(text);
  if (!m) return null;
  const minutes = Number(m[1] ?? 0);
  const seconds = Number(m[2]);
  if (m[1] !== undefined && seconds >= 60) return null;
  const fraction = m[3] ? Number(`0.${m[3]}`) : 0;
  return Math.round((minutes * 60 + seconds + fraction) * 1000);
}

/** 0.784 → "78%" */
export const fmtPercent = (x: number) => `${Math.round(x * 100)}%`;

/** Punti delle sfide: "11 pt". */
export const fmtPoints = (n: number) => `${n} pt`;

/** "Mario Rossi" → "MR" (al posto della foto mancante). */
export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
