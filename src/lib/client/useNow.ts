"use client";

import { useEffect, useState } from "react";

/** Ora corrente che si aggiorna ogni `everyMs`, solo mentre `active` è vero (timer e conti alla rovescia). */
export function useNow(active: boolean, everyMs = 250): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    // Subito un'ora fresca: altrimenti il primo disegno userebbe quella di quando il timer si era fermato.
    const first = setTimeout(() => setNow(Date.now()), 0);
    const id = setInterval(() => setNow(Date.now()), everyMs);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [active, everyMs]);
  return now;
}
