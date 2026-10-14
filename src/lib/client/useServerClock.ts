"use client";

import { useEffect, useState } from "react";
import { useNow } from "./useNow";

/**
 * Scarto tra l'orologio di questo dispositivo e quello del server (ms da sommare a Date.now()).
 * Il cronometro delle sfide parte e si ferma sul server: così TV, regia e telefoni mostrano lo stesso tempo
 * anche se gli orologi dei dispositivi non sono allineati.
 */
export function useServerOffset(): number {
  const [offset, setOffset] = useState(0);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      // Tre misure, teniamo quella con l'andata-e-ritorno più breve (la più precisa).
      let best: { rtt: number; offset: number } | null = null;
      for (let i = 0; i < 3; i++) {
        const t0 = Date.now();
        const res = await fetch("/api/time", { cache: "no-store" }).catch(() => null);
        const t1 = Date.now();
        const data = res ? await res.json().catch(() => null) : null;
        if (typeof data?.now !== "number") continue;
        const sample = { rtt: t1 - t0, offset: data.now - (t0 + t1) / 2 };
        if (!best || sample.rtt < best.rtt) best = sample;
      }
      if (!cancelled && best) setOffset(Math.round(best.offset));
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  return offset;
}

/** Ora del server, aggiornata ogni `everyMs` mentre `active` (per i cronometri che scorrono). */
export function useServerNow(active: boolean, everyMs = 100): number {
  const offset = useServerOffset();
  const now = useNow(active, everyMs);
  return now + offset;
}
