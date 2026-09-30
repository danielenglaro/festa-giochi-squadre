"use client";

import { useEffect, useState } from "react";

/** Ora corrente che si aggiorna 4 volte al secondo, solo mentre `active` è vero (per i conti alla rovescia). */
export function useNow(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [active]);
  return now;
}
