import type { OutfitResultRow, OutfitResults } from "./server/outfit";

export type OutfitSlide =
  | { kind: "intro"; voters: number }
  | { kind: "rest"; rows: OutfitResultRow[] }
  | { kind: "podium"; rank: 1 | 2 | 3; rows: OutfitResultRow[] }
  | { kind: "final"; rows: OutfitResultRow[] };

/** Premiazione: intro, fuori dal podio (fino al 10°), 3°, 2°, 1°, riepilogo. Le parità condividono la slide. */
export function outfitSlides(r: OutfitResults): OutfitSlide[] {
  const slides: OutfitSlide[] = [{ kind: "intro", voters: r.voters }];
  const rest = r.rows.filter((x) => x.rank > 3 && x.rank <= 10);
  if (rest.length) slides.push({ kind: "rest", rows: [...rest].reverse() });
  for (const rank of [3, 2, 1] as const) {
    const rows = r.rows.filter((x) => x.rank === rank);
    if (rows.length) slides.push({ kind: "podium", rank, rows });
  }
  slides.push({ kind: "final", rows: r.rows.slice(0, 10) });
  return slides;
}
