"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CHALLENGES } from "@/config/challenges";
import { TEAM_IDS, TEAMS, type TeamId } from "@/config/teams";
import { useEventData } from "@/lib/client/useEventData";
import { useServerNow } from "@/lib/client/useServerClock";
import { fmtStopwatch } from "@/lib/format";
import { challengeComplete, runElapsed, runGoAt, teamTime } from "@/lib/ranking";
import type { ChallengeRun, ChallengeState } from "@/lib/types";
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

type Times = Partial<Record<TeamId, number>>;
/** Quello che il server ha appena confermato, mostrato subito: il tempo reale sui telefoni a volte arriva in ritardo. */
type Overlay = { id: string; run: ChallengeRun | null; times: Times };

const sameRun = (a: ChallengeRun | null | undefined, b: ChallengeRun | null) => (a ?? null) === b || (!!a && !!b && a.teamId === b.teamId && a.startedAt === b.startedAt);

/**
 * Telecomando dal telefono della regia: un tasto enorme ▶ Via / ⏹ Stop per le squadre in ordine
 * (Rossi, Blu, Verdi, Gialli), il gioco in corso e il passaggio al prossimo. Dopo uno Stop lo schermo si divide:
 * sopra "Riprendi" (se lo Stop era per sbaglio), sotto la squadra dopo. Il resto (correzioni, giocatori,
 * spareggi) si fa dalla regia sul PC.
 */
export function Remote() {
  const data = useEventData();
  const { act, busy, error } = useAdminActions();
  const event = data.event;
  const ch = CHALLENGES.find((c) => c.id === event?.currentChallengeId) ?? CHALLENGES[0];
  const idx = CHALLENGES.indexOf(ch);
  const next = CHALLENGES[idx + 1];
  const [overlay, setOverlay] = useState<Overlay | null>(null);
  const [lastStopped, setLastStopped] = useState<{ id: string; teamId: TeamId } | null>(null);
  const [picked, setPicked] = useState<TeamId | null>(null);
  const [cooling, setCooling] = useState(false);
  useWakeLock();

  const snap = data.challenges.find((c) => c.id === ch.id);
  // Il tempo reale ha raggiunto quello che il server ci ha detto: da qui vale di nuovo lui.
  const caughtUp = !!overlay && !!snap && sameRun(snap.run, overlay.run) && TEAM_IDS.every((t) => snap.times[t] === overlay.times[t]);
  // (Aggiornare lo stato durante il disegno è il modo di React per "adattarsi" a un dato nuovo, senza effetti.)
  if (caughtUp) setOverlay(null);
  const live = overlay && overlay.id === ch.id && !caughtUp;
  const state: ChallengeState | undefined = live
    ? { ...(snap ?? { id: ch.id, status: "running", shownAt: 0, times: {}, run: null }), run: overlay.run, times: overlay.times }
    : snap;
  const run = live ? overlay.run : (data.challenges.find((c) => c.run)?.run ?? null);
  const runningHere = !!state?.run;
  const now = useServerNow(!!run);

  const todo = TEAM_IDS.filter((t) => state?.times[t] === undefined);
  const upNext = picked && todo.includes(picked) ? picked : (todo[0] ?? null);
  const split = !run && lastStopped?.id === ch.id && state?.times[lastStopped.teamId] !== undefined ? lastStopped.teamId : null;

  /** Mostra subito il risultato; dopo 20 s comanda comunque il tempo reale (se nel frattempo il PC ha cambiato qualcosa). */
  const show = (o: Overlay) => {
    setOverlay(o);
    setTimeout(() => setOverlay((cur) => (cur === o ? null : cur)), 20_000);
  };
  const cool = () => {
    setCooling(true);
    setTimeout(() => setCooling(false), COOLDOWN_MS);
  };

  const start = async (teamId: TeamId) => {
    buzz(60);
    const r = await act<{ run: ChallengeRun }>({ action: "startRun", id: ch.id, teamId });
    if (r?.run) show({ id: ch.id, run: r.run, times: { ...state?.times } });
    if (r) {
      setPicked(null);
      setLastStopped(null);
    }
  };
  const stop = async () => {
    buzz([40, 60, 40]);
    cool();
    const r = await act<{ stopped: { teamId: TeamId; ms: number } | null }>({ action: "stopRun", id: ch.id });
    if (r?.stopped) {
      show({ id: ch.id, run: null, times: { ...state?.times, [r.stopped.teamId]: r.stopped.ms } });
      setLastStopped({ id: ch.id, teamId: r.stopped.teamId });
    }
  };
  const resume = async (teamId: TeamId) => {
    buzz(60);
    const r = await act<{ run: ChallengeRun }>({ action: "resumeRun", id: ch.id, teamId });
    if (r?.run) {
      const times = { ...state?.times };
      delete times[teamId];
      show({ id: ch.id, run: r.run, times });
      setLastStopped(null);
    }
  };
  const goTo = (id: string) => {
    setLastStopped(null);
    act({ action: "showChallenge", id });
  };

  const big = "relative flex w-full flex-1 flex-col items-center justify-center gap-2 overflow-hidden rounded-[2.5rem] font-extrabold shadow-2xl transition active:scale-95 disabled:opacity-40";

  /** Il tasto della prossima cosa da fare: Via alla prossima squadra, prossimo gioco o classifica. */
  const nextButton = (small: boolean) =>
    upNext ? (
      <button className={`${big} text-white`} style={{ background: TEAMS[upNext].color, color: TEAMS[upNext].ink }} disabled={busy || cooling} onClick={() => start(upNext)}>
        <span className={`${small ? "text-6xl" : "text-8xl"} leading-none`}>▶</span>
        <span className={small ? "text-4xl" : "text-5xl"}>VIA!</span>
        <span className="text-3xl">{TEAMS[upNext].name}</span>
      </button>
    ) : challengeComplete(state) && next ? (
      <button className={`${big} bg-pink text-3xl text-night`} disabled={busy || cooling} onClick={() => goTo(next.id)}>
        <span className="text-6xl">{next.emoji}</span>
        <span>Prossimo gioco ▶</span>
        <span className="text-xl font-bold">{next.title}</span>
      </button>
    ) : (
      <button className={`${big} bg-pink text-3xl text-night`} disabled={busy || cooling} onClick={() => act({ action: "setPhase", phase: "classifica" })}>
        🏆
        <span>Giochi finiti: classifica ▶</span>
      </button>
    );

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-3 p-4 select-none">
      <EventGate {...data}>
        {event && (
          <>
            <header className="flex items-center gap-2">
              <button
                className="rounded-xl bg-white/5 px-3 py-2 text-xl disabled:opacity-30"
                disabled={busy || !!run || idx === 0}
                onClick={() => goTo(CHALLENGES[idx - 1].id)}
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
                onClick={() => next && goTo(next.id)}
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
              <button className={`${big} bg-cyan text-4xl text-night`} disabled={busy} onClick={() => goTo(ch.id)}>
                📺
                <span>Mostra il gioco</span>
              </button>
            ) : runningHere && state.run && now < runGoAt(state.run) ? (
              <div className={`${big} text-white`} style={{ background: TEAMS[state.run.teamId].color, color: TEAMS[state.run.teamId].ink }}>
                <span className="text-2xl">{TEAMS[state.run.teamId].article} si preparano…</span>
                <span key={Math.min(3, Math.ceil((runGoAt(state.run) - now) / 1000))} className="animate-pop text-[10rem] leading-none">
                  {Math.min(3, Math.ceil((runGoAt(state.run) - now) / 1000))}
                </span>
              </div>
            ) : runningHere && state.run ? (
              <StopButton className={big} teamId={state.run.teamId} ms={runElapsed(state.run, now)} disabled={busy} onStop={stop} />
            ) : run ? (
              <Notice emoji="⏱️" title={`Sta giocando ${TEAMS[run.teamId].article} in un altro gioco`}>
                Torna a quel gioco con le frecce per fermarli.
              </Notice>
            ) : split ? (
              <div className="flex flex-1 flex-col gap-3">
                <button
                  className={`${big} border-4 bg-night text-ink`}
                  style={{ borderColor: TEAMS[split].color }}
                  disabled={busy || cooling}
                  onClick={() => resume(split)}
                >
                  <span className="text-5xl leading-none">⏯</span>
                  <span className="text-3xl">Riprendi {TEAMS[split].name}</span>
                  <span className="font-mono text-2xl font-bold text-muted">da {fmtStopwatch(state.times[split] ?? 0)}</span>
                </button>
                {nextButton(true)}
              </div>
            ) : (
              nextButton(false)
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

/** Lo Stop: sfondo col colore della squadra che sfuma, un grande bottone tondo che pulsa, il cronometro. */
function StopButton({ className, teamId, ms, disabled, onStop }: { className: string; teamId: TeamId; ms: number; disabled: boolean; onStop: () => void }) {
  const team = TEAMS[teamId];
  return (
    <button
      className={`${className} text-white`}
      style={{ background: `radial-gradient(circle at 50% 38%, ${team.color} 0%, color-mix(in srgb, ${team.color} 35%, #120b2e) 55%, #120b2e 100%)` }}
      disabled={disabled}
      onClick={onStop}
    >
      <span className="relative flex h-44 w-44 items-center justify-center">
        <span className="absolute inset-0 animate-ping rounded-full bg-white/25" style={{ animationDuration: "1.6s" }} />
        <span className="relative flex h-44 w-44 items-center justify-center rounded-full bg-white shadow-[0_0_50px_rgb(255_255_255/0.45)]">
          <span className="h-16 w-16 rounded-2xl" style={{ background: team.color }} />
        </span>
      </span>
      <span className="mt-2 text-5xl tracking-[0.3em]">STOP</span>
      <span className="font-mono text-6xl tabular-nums drop-shadow">{fmtStopwatch(ms)}</span>
      <span className="rounded-full bg-black/30 px-5 py-1 text-xl">{team.article} stanno giocando</span>
    </button>
  );
}

/** La pagina del telecomando: solo per la regia. */
export default function RemoteApp() {
  return <AdminGate>{() => <Remote />}</AdminGate>;
}
