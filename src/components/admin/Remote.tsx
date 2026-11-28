"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CHALLENGES } from "@/config/challenges";
import { TEAM_IDS, TEAMS, type TeamId } from "@/config/teams";
import { useEventData } from "@/lib/client/useEventData";
import { useServerNow } from "@/lib/client/useServerClock";
import { fmtStopwatch } from "@/lib/format";
import { challengeComplete, teamTime } from "@/lib/ranking";
import { ErrorText, EventGate, Notice } from "../ui";
import { AdminGate, useAdminActions } from "./useAdmin";

/** Dopo uno Stop il tasto grande resta fermo un attimo: un doppio tocco non deve far partire la squadra dopo. */
const COOLDOWN_MS = 1500;

const buzz = (ms: number | number[]) => {
  try {
    navigator.vibrate?.(ms);
  } catch {
    // niente vibrazione: pazienza
  }
};

/** Tiene acceso lo schermo del telefono finché la pagina è aperta (dove il browser lo permette). */
function useWakeLock() {
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    const request = async () => {
      try {
        lock = (await (navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } }).wakeLock?.request("screen")) ?? null;
      } catch {
        // non supportato o negato: lo schermo si spegne come sempre
      }
    };
    void request();
    const again = () => document.visibilityState === "visible" && void request();
    document.addEventListener("visibilitychange", again);
    return () => {
      document.removeEventListener("visibilitychange", again);
      void lock?.release().catch(() => {});
    };
  }, []);
}

/**
 * Telecomando dal telefono della regia: un tasto enorme ▶ Via / ⏹ Stop per le squadre in ordine
 * (Rossi, Blu, Verdi, Gialli), il gioco in corso e il passaggio al prossimo. Il resto (correzioni, giocatori,
 * spareggi) si fa dalla regia sul PC.
 */
export function Remote() {
  const data = useEventData();
  const { act, busy, error } = useAdminActions();
  const event = data.event;
  const ch = CHALLENGES.find((c) => c.id === event?.currentChallengeId) ?? CHALLENGES[0];
  const idx = CHALLENGES.indexOf(ch);
  const next = CHALLENGES[idx + 1];
  const state = data.challenges.find((c) => c.id === ch.id);
  const run = data.challenges.find((c) => c.run)?.run ?? null;
  const runningHere = !!state?.run;
  const now = useServerNow(!!run);
  const [picked, setPicked] = useState<TeamId | null>(null);
  const [cooling, setCooling] = useState(false);
  useWakeLock();

  const todo = TEAM_IDS.filter((t) => state?.times[t] === undefined);
  const upNext = picked && todo.includes(picked) ? picked : (todo[0] ?? null);

  const start = async (teamId: TeamId) => {
    buzz(60);
    if (await act({ action: "startRun", id: ch.id, teamId })) setPicked(null);
  };
  const stop = async () => {
    buzz([40, 60, 40]);
    setCooling(true);
    setTimeout(() => setCooling(false), COOLDOWN_MS);
    await act({ action: "stopRun", id: ch.id });
  };

  const big = "flex w-full flex-1 flex-col items-center justify-center gap-2 rounded-[2.5rem] font-extrabold shadow-2xl transition active:scale-95 disabled:opacity-40";

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-3 p-4 select-none">
      <EventGate {...data}>
        {event && (
          <>
            <header className="flex items-center gap-2">
              <button
                className="rounded-xl bg-white/5 px-3 py-2 text-xl disabled:opacity-30"
                disabled={busy || !!run || idx === 0}
                onClick={() => act({ action: "showChallenge", id: CHALLENGES[idx - 1].id })}
                aria-label="Gioco precedente"
              >
                ◀
              </button>
              <div className="min-w-0 flex-1 text-center">
                <p className="text-xs font-bold uppercase tracking-widest text-muted">
                  Gioco {idx + 1} di {CHALLENGES.length}
                </p>
                <p className="truncate text-xl font-extrabold">
                  {ch.emoji} {ch.title}
                </p>
              </div>
              <button
                className="rounded-xl bg-white/5 px-3 py-2 text-xl disabled:opacity-30"
                disabled={busy || !!run || !next}
                onClick={() => next && act({ action: "showChallenge", id: next.id })}
                aria-label="Gioco successivo"
              >
                ▶
              </button>
            </header>

            {event.phase !== "sfide" && (
              <p className="rounded-xl bg-yellow/15 p-2 text-center text-sm">TV e telefoni non sono sui minigiochi: il primo tasto li porta qui.</p>
            )}

            {/* Le 4 squadre in ordine: tempo fatto, in gioco o da giocare. Toccandone una da giocare si sceglie chi parte. */}
            <ul className="grid grid-cols-4 gap-2">
              {TEAM_IDS.map((t) => {
                const time = teamTime(state, t);
                const playing = state?.run?.teamId === t;
                const selectable = !run && state && time === null;
                return (
                  <li key={t}>
                    <button
                      disabled={!selectable}
                      onClick={() => setPicked(t)}
                      className={`flex w-full flex-col items-center rounded-2xl px-1 py-2 text-sm font-bold ${upNext === t && !run ? "ring-4 ring-white" : ""} ${time ? "opacity-60" : ""}`}
                      style={{ background: TEAMS[t].color, color: TEAMS[t].ink }}
                    >
                      {TEAMS[t].name}
                      <span className="font-mono text-xs font-normal">{playing ? "⏱️" : time ? fmtStopwatch(time.ms) : "—"}</span>
                    </button>
                  </li>
                );
              })}
            </ul>

            {/* Il tasto grande. */}
            {!state || event.phase !== "sfide" ? (
              <button className={`${big} bg-cyan text-4xl text-night`} disabled={busy} onClick={() => act({ action: "showChallenge", id: ch.id })}>
                📺
                <span>Mostra il gioco</span>
              </button>
            ) : runningHere && state.run ? (
              <button className={`${big} border-[10px] bg-white text-red-600`} style={{ borderColor: TEAMS[state.run.teamId].color }} disabled={busy} onClick={stop}>
                <span className="text-8xl leading-none">⏹</span>
                <span className="text-6xl">STOP</span>
                <span className="rounded-full px-5 py-1 text-2xl" style={{ background: TEAMS[state.run.teamId].color, color: TEAMS[state.run.teamId].ink }}>
                  {TEAMS[state.run.teamId].name}
                </span>
                <span className="font-mono text-5xl tabular-nums text-night">{fmtStopwatch(now - state.run.startedAt)}</span>
              </button>
            ) : run ? (
              <Notice emoji="⏱️" title={`Sta giocando ${TEAMS[run.teamId].article} in un altro gioco`}>
                Torna a quel gioco con le frecce per fermarli.
              </Notice>
            ) : upNext ? (
              <button className={`${big} text-white`} style={{ background: TEAMS[upNext].color, color: TEAMS[upNext].ink }} disabled={busy || cooling} onClick={() => start(upNext)}>
                <span className="text-8xl leading-none">▶</span>
                <span className="text-5xl">VIA!</span>
                <span className="text-3xl">{TEAMS[upNext].name}</span>
                {cooling && <span className="text-base font-normal">un attimo…</span>}
              </button>
            ) : challengeComplete(state) && next ? (
              <button className={`${big} bg-pink text-3xl text-night`} disabled={busy || cooling} onClick={() => act({ action: "showChallenge", id: next.id })}>
                <span className="text-6xl">{next.emoji}</span>
                <span>Prossimo gioco ▶</span>
                <span className="text-xl font-bold">{next.title}</span>
              </button>
            ) : (
              <button className={`${big} bg-pink text-3xl text-night`} disabled={busy || cooling} onClick={() => act({ action: "setPhase", phase: "classifica" })}>
                🏆
                <span>Giochi finiti: classifica ▶</span>
              </button>
            )}

            <ErrorText>{error}</ErrorText>

            <footer className="flex items-center justify-between text-sm text-muted">
              <Link href="/admin" className="underline">
                ← Regia completa
              </Link>
              {runningHere && (
                <button className="underline" disabled={busy} onClick={() => confirm("Annullare questa prova? Il tempo non viene salvato.") && act({ action: "cancelRun", id: ch.id })}>
                  Annulla prova
                </button>
              )}
            </footer>
          </>
        )}
      </EventGate>
    </main>
  );
}

/** La pagina del telecomando: solo per la regia. */
export default function RemoteApp() {
  return <AdminGate>{() => <Remote />}</AdminGate>;
}
