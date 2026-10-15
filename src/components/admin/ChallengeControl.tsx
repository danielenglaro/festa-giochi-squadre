"use client";

import { useState } from "react";
import { CHALLENGES } from "@/config/challenges";
import { REFERENCE_PLAYERS, TEAM_IDS, TEAMS, type TeamId } from "@/config/teams";
import { useServerNow } from "@/lib/client/useServerClock";
import { fmtPoints, fmtStopwatch } from "@/lib/format";
import { MAX_CHALLENGE_POINTS, challengeComplete, scaledNote, standings, teamTime } from "@/lib/ranking";
import type { ChallengeState, EventDoc } from "@/lib/types";
import { TeamBars, TeamChip } from "../party";
import { Button, Collapsible } from "../ui";
import type { Actions } from "./useAdmin";

type Props = { event: EventDoc; challenges: ChallengeState[] } & Actions;

const STATUS: Record<string, string> = { none: "da fare", shown: "mostrata", running: "in corso", done: "✓ finita" };

/**
 * Fase 1: una sfida alla volta, una squadra alla volta, a cronometro.
 * Mostra la sfida → per ogni squadra "Via!" e "Stop" → ogni sfida dà 4-3-2-1 punti per posizione; a parità di punti vince il tempo totale più basso.
 */
export function ChallengeControl(props: Props) {
  const { event, challenges, act, busy } = props;
  const current = CHALLENGES.find((c) => c.id === event.currentChallengeId) ?? CHALLENGES[0];
  const state = challenges.find((c) => c.id === current.id);
  const running = challenges.some((c) => c.run);
  const now = useServerNow(running);
  const idx = CHALLENGES.indexOf(current);
  const next = CHALLENGES[idx + 1];
  const st = standings(event, challenges, now);

  return (
    <div className="flex flex-col gap-4">
      <ol className="flex flex-wrap gap-2 text-sm">
        {CHALLENGES.map((c, i) => {
          const s = challenges.find((x) => x.id === c.id);
          const label = s ? (challengeComplete(s) ? "done" : s.status) : "none";
          return (
            <li key={c.id}>
              <button
                onClick={() => act({ action: "showChallenge", id: c.id })}
                disabled={running}
                className={`rounded-full px-3 py-1.5 disabled:opacity-60 ${c.id === current.id ? "bg-pink font-bold text-night" : "bg-white/5 hover:bg-white/10"}`}
              >
                {i + 1}. {c.emoji} {STATUS[label]}
              </button>
            </li>
          );
        })}
      </ol>

      <div>
        <h3 className="text-2xl font-extrabold">
          {current.emoji} {current.title}
        </h3>
        <p className="text-sm text-muted">{current.description}</p>
      </div>

      {!state ? (
        <Button onClick={() => act({ action: "showChallenge", id: current.id })} disabled={busy} className="text-lg">
          📺 Mostra la sfida a tutti
        </Button>
      ) : (
        <Runs {...props} state={state} now={now} othersRunning={challenges.some((c) => c.run && c.id !== current.id)} />
      )}

      {state && challengeComplete(state) && !state.run && (
        <Button
          onClick={() => act(next ? { action: "showChallenge", id: next.id } : { action: "setPhase", phase: "vantaggio" })}
          disabled={busy}
          className="text-lg"
        >
          {next ? `Prossima: ${next.emoji} ${next.title} ▶` : "🎁 Sfide finite: classifica e soglie ▶"}
        </Button>
      )}

      <TeamBars values={st.points} order={st.order} format={fmtPoints} max={MAX_CHALLENGE_POINTS} pending={st.notStarted} caption="🏅 Punti (4-3-2-1 per sfida) · a parità vince il tempo totale" />

      <Collapsible title="± Correzioni del tempo">
        <p className="mb-3 text-sm text-muted">Per sistemare un errore: aggiunge o toglie secondi al tempo totale, che conta solo a parità di punti. Per un tempo sbagliato in una sfida usa ↺ Rifai.</p>
        <ul className="flex flex-col gap-2">
          {TEAM_IDS.map((t) => (
            <li key={t} className="flex items-center gap-3">
              <TeamChip teamId={t} className="w-24 justify-center" />
              <Button variant="ghost" className="px-3 py-1" onClick={() => act({ action: "adjustTime", teamId: t, deltaMs: -5000 })}>
                −5 s
              </Button>
              <span className="w-16 text-center tabular-nums">{((event.adjustMs?.[t] ?? 0) / 1000).toFixed(0)} s</span>
              <Button variant="ghost" className="px-3 py-1" onClick={() => act({ action: "adjustTime", teamId: t, deltaMs: 5000 })}>
                +5 s
              </Button>
            </li>
          ))}
        </ul>
        {state && (
          <Button
            variant="danger"
            className="mt-3 text-sm"
            disabled={!!state.run}
            onClick={() => confirm(`Azzerare tutti i tempi di “${current.title}”?`) && act({ action: "resetChallenge", id: current.id })}
          >
            Azzera questa sfida
          </Button>
        )}
      </Collapsible>
    </div>
  );
}

/** Le 4 squadre di questa sfida: chi ha già un tempo, chi sta giocando, chi deve ancora giocare. */
function Runs({ act, busy, state, now, othersRunning }: Props & { state: ChallengeState; now: number; othersRunning: boolean }) {
  const [confirmClear, setConfirmClear] = useState<TeamId | null>(null);
  const run = state.run;

  return (
    <div className="flex flex-col gap-3">
      {run && (
        <div className="flex flex-col items-center gap-3 rounded-3xl p-4" style={{ background: `${TEAMS[run.teamId].color}33` }}>
          <TeamChip teamId={run.teamId} className="text-lg" />
          <p className="font-mono text-6xl font-extrabold tabular-nums">{fmtStopwatch(now - run.startedAt)}</p>
          <div className="flex w-full gap-2">
            <Button onClick={() => act({ action: "stopRun", id: state.id })} disabled={busy} className="flex-1 py-5 text-2xl">
              ⏹ Stop
            </Button>
            <Button variant="ghost" onClick={() => confirm("Annullare questa prova? Il tempo non viene salvato.") && act({ action: "cancelRun", id: state.id })} disabled={busy}>
              Annulla
            </Button>
          </div>
        </div>
      )}

      <ul className="flex flex-col gap-2">
        {TEAM_IDS.map((t) => {
          const time = state.times[t];
          const valid = teamTime(state, t);
          const playing = run?.teamId === t;
          return (
            <li key={t} className="flex items-center gap-3 rounded-2xl bg-white/5 p-2">
              <TeamChip teamId={t} className="w-24 justify-center" />
              <span className="flex-1 font-mono text-xl font-bold tabular-nums">
                {playing ? "⏱️ in gioco" : valid ? fmtStopwatch(valid.ms) : <span className="font-sans text-base font-normal text-muted">da giocare</span>}
                {valid?.players && (
                  <span className="ml-2 font-sans text-xs font-normal text-muted">
                    {scaledNote(valid, fmtStopwatch)} → ×{REFERENCE_PLAYERS}/{valid.players}
                  </span>
                )}
              </span>
              {time === undefined && !playing && (
                <Button onClick={() => act({ action: "startRun", id: state.id, teamId: t })} disabled={busy || !!run || othersRunning} className="px-5 py-2">
                  ▶ Via!
                </Button>
              )}
              {time !== undefined &&
                (confirmClear === t ? (
                  <Button variant="danger" className="px-3 py-1 text-sm" onClick={async () => (await act({ action: "clearTime", id: state.id, teamId: t }), setConfirmClear(null))}>
                    Sì, rifai
                  </Button>
                ) : (
                  <button className="text-sm text-muted underline" disabled={!!run} onClick={() => setConfirmClear(t)}>
                    ↺ Rifai
                  </button>
                ))}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Spareggio: tocca le squadre a pari merito dalla migliore alla peggiore. */
export function TieBreaker({ ties, onResolve, label }: { ties: TeamId[][]; onResolve: (order: TeamId[]) => void; label: string }) {
  const [picked, setPicked] = useState<TeamId[]>([]);
  const tied = ties.flat();
  const remaining = tied.filter((t) => !picked.includes(t));
  const pick = (t: TeamId) => {
    const next = [...picked, t];
    // Quando in ogni gruppo resta una sola squadra, l'ordine è completo.
    const done = ties.every((g) => g.filter((x) => !next.includes(x)).length <= 1);
    if (done) {
      onResolve([...next, ...tied.filter((x) => !next.includes(x))]);
      setPicked([]);
    } else setPicked(next);
  };
  return (
    <div className="rounded-2xl border-2 border-yellow bg-yellow/10 p-3">
      <p className="mb-2 font-bold">⚖️ {label}</p>
      <div className="flex flex-wrap gap-2">
        {remaining.map((t) => (
          <button key={t} onClick={() => pick(t)} className="rounded-full px-4 py-2 font-bold" style={{ background: TEAMS[t].color, color: TEAMS[t].ink }}>
            {TEAMS[t].name}
          </button>
        ))}
      </div>
      {picked.length > 0 && <p className="mt-2 text-sm text-muted">Ordine: {picked.map((t) => TEAMS[t].name).join(" › ")}</p>}
    </div>
  );
}
