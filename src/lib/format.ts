import { round1 } from "./scoring";

/** "Anna" · "Anna e Luca" · "Anna, Luca e Sara" */
export function joinNames(names: string[]): string {
  return names.length <= 1 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} e ${names[names.length - 1]}`;
}

/** 7.25 → "7,3" */
export function fmtScore(x: number): string {
  return round1(x).toLocaleString("it-IT", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

const FACES = ["😖", "😬", "😕", "😐", "🙂", "😊", "😄", "😍", "🤩", "🔥"];

/** Faccina di reazione per un voto, scalata sull'intervallo del voto. */
export function scoreEmoji(score: number, min: number, max: number): string {
  const t = max === min ? 1 : (score - min) / (max - min);
  return FACES[Math.round(t * (FACES.length - 1))];
}
