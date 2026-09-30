"use client";

import { useEffect } from "react";
import type { Performance } from "../types";
import { CLOSE_GRACE_MS, secondsLeft } from "../voting";
import { useNow } from "./useNow";

/**
 * Secondi rimasti al conto alla rovescia di un'esibizione (null se non è partito).
 * Scaduto il tempo, chiede al server di chiudere il voto: così si chiude anche se
 * la pagina del regista è chiusa, vecchia o senza rete.
 */
export function useCountdown(slug: string, perf: Pick<Performance, "status" | "closesAt"> | null): number | null {
  const now = useNow(!!perf?.closesAt && perf.status === "open");
  const left = perf ? secondsLeft(perf, now) : null;
  const expired = left === 0;
  useEffect(() => {
    if (!expired) return;
    const id = setTimeout(() => {
      fetch(`/api/events/${slug}/tick`, { method: "POST" }).catch(() => {});
    }, CLOSE_GRACE_MS + 500);
    return () => clearTimeout(id);
  }, [expired, slug]);
  return left;
}
