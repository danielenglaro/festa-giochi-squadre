import type { Participant } from "../types";

/** URL della foto di un ospite (la TV aggiunge la sua chiave `k`). */
export const photoUrlFor = (p: Pick<Participant, "key" | "photoAt">, screenKey?: string | null) =>
  p.photoAt ? `/api/photo/${p.key}?v=${p.photoAt}${screenKey ? `&k=${screenKey}` : ""}` : null;
