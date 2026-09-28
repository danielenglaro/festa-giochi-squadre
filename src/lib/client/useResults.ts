"use client";

import { useEffect, useState } from "react";
import type { Results } from "../results";

/** Scarica classifica e statistiche quando `enabled` diventa vero (o cambia `refreshKey`). */
export function useResults(slug: string, enabled: boolean, refreshKey: unknown = null) {
  const [results, setResults] = useState<Results | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    fetch(`/api/events/${slug}/results`, { cache: "no-store" })
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error ?? "Risultati non disponibili");
        if (!cancelled) {
          setResults(data);
          setError(null);
        }
      })
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [slug, enabled, refreshKey]);

  return { results: enabled ? results : null, error };
}
