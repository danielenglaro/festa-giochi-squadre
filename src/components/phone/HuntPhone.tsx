"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { TEAMS, type TeamId } from "@/config/teams";
import { getJson, postJson } from "@/lib/client/api";
import { useNow } from "@/lib/client/useNow";
import { fmtDuration } from "@/lib/format";
import type { HuntMe } from "@/lib/huntTypes";
import type { HuntState } from "@/lib/types";
import { celebrate } from "../celebrate";
import { HuntScreen, type HuntActions } from "../hunt/HuntScreen";
import { Button, ErrorText, Notice, Spinner } from "../ui";

/** La caccia vista dal telefono di una squadra. */
export function HuntPhone({ teamId, state, winner }: { teamId: TeamId; state: HuntState | undefined; winner: TeamId | null }) {
  const [me, setMe] = useState<HuntMe | null>(null);
  const [error, setError] = useState<string | null>(null);
  const now = useNow(!!me?.waiting, 500);

  // Più richieste in volo (cambi ravvicinati): vale solo l'ultima partita, non l'ultima arrivata.
  const latest = useRef(0);
  const load = useCallback(() => {
    const id = ++latest.current;
    getJson<HuntMe>(`/api/hunt/me`)
      .then((m) => id === latest.current && (setMe(m), setError(null)))
      .catch((e) => id === latest.current && setError((e as Error).message));
  }, []);

  // Tornando sul telefono (schermo riacceso) si riallinea, anche se nel frattempo la rete è caduta.
  useEffect(() => {
    const onVisible = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [load]);

  // Ricarica gli indizi ogni volta che cambia l'avanzamento pubblico della squadra.
  const version = state
    ? [state.step, state.startAt, state.helpShown.length, state.quizAttempts.length, state.quizSolved.length, state.codeLockUntil, winner].join("|")
    : "none";
  useEffect(() => {
    if (version !== "none") load();
  }, [version, load]);

  // Se la partenza è nel futuro, allo scadere del conto alla rovescia ricarica.
  const startIn = me?.waiting ? me.startAt! - now : 0;
  useEffect(() => {
    if (me?.waiting && startIn <= 0) load();
  }, [me?.waiting, startIn, load]);

  useEffect(() => {
    if (me?.next === "won") celebrate([TEAMS[teamId].color, "#ffffff", "#ffd23f"]);
  }, [me?.next, teamId]);

  if (!state) return <Notice emoji="🗺️" title="La caccia sta per cominciare">Tenete il telefono a portata di mano!</Notice>;
  if (!me) {
    if (!error) return <Spinner label="Carico l'indizio…" />;
    return (
      <div className="flex flex-col items-center gap-3">
        <ErrorText>{error}</ErrorText>
        <Button variant="ghost" onClick={load}>
          Riprova
        </Button>
      </div>
    );
  }

  if (me.waiting) {
    return (
      <Notice emoji="⏳" title="Partite tra poco!">
        <p>La caccia sta per partire: tenetevi pronti!</p>
        <p className="mt-4 text-6xl font-extrabold tabular-nums text-ink">{fmtDuration(Math.max(0, startIn))}</p>
      </Notice>
    );
  }

  if (me.next === "won") return <Notice emoji="🏆" title="Avete trovato il tesoro!">Siete i campioni della caccia! 🎉</Notice>;
  if (me.next === "lost" && winner) {
    return <Notice emoji="🏁" title={`${TEAMS[winner].article} hanno trovato il tesoro!`}>La caccia è finita. Guardate lo schermo!</Notice>;
  }

  return (
    <>
      {error && <ErrorText>{error}</ErrorText>}
      <HuntScreen key={me.teamId} me={me} actions={LIVE_ACTIONS} onChanged={load} />
    </>
  );
}

/** Le azioni vere: scrivono sull'avanzamento della squadra. */
const LIVE_ACTIONS: HuntActions = {
  code: (code) => postJson(`/api/hunt/code`, { code }),
  quiz: (option) => postJson(`/api/hunt/quiz`, { option }),
};
