"use client";

import { useEffect, useState } from "react";

/** Ora corrente che si aggiorna ogni `everyMs`, solo mentre `active` è vero (timer e conti alla rovescia). */
export function useNow(active: boolean, everyMs = 250): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(id);
  }, [active, everyMs]);
  return now;
}
