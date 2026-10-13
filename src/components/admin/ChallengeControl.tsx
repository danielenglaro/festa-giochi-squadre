"use client";

import { useState } from "react";
import { CHALLENGES } from "@/config/challenges";
import { TEAM_IDS, TEAMS, type TeamId } from "@/config/teams";
import { challengeResult, standings } from "@/lib/ranking";
import type { ChallengeState, EventDoc } from "@/lib/types";
import { TeamBars, TeamChip } from "../party";
import { Button, Collapsible } from "../ui";
import type { Actions } from "./useAdmin";

type Props = { event: EventDoc; challenges: ChallengeState[] } & Actions;

const STATUS: Record<string, string> = { none: "da fare", shown: "mostrata", running: "in corso", done: "✓ finita" };

/** Fase 1: una sfida alla volta. Mostra → Via! → risultati (ordine d'arrivo o centri) → chiudi. */
export function ChallengeControl(props: Props) {
  const { event, challenges, act, busy } = props;
  const current = CHALLENGES.find((c) => c.id === event.currentChallengeId) ?? CHALLENGES[0];
  const state = challenges.find((c) => c.id === current.id);
  const idx = CHALLENGES.indexOf(current);
  const next = CHALLENGES[idx + 1];
  const st = standings(event, challenges);

  return (
    <div className="flex flex-col gap-4">
      <ol className="flex flex-wrap gap-2 text-sm">
        {CHALLENGES.map((c, i) => {
          const s = challenges.find((x) => x.id === c.id)?.status ?? "none";
          return (
            <li key={c.id}>
              <button
                onClick={() => act({ action: "showChallenge", id: c.id })}
                className={`rounded-full px-3 py-1.5 ${c.id === current.id ? "bg-pink font-bold text-night" : "bg-white/5 hover:bg-white/10"}`}
              >
                {i + 1}. {c.emoji} {STATUS[s]}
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

      {!state && (
        <Button onClick={() => act({ action: "showChallenge", id: current.id })} disabled={busy} className="text-lg">
          📺 Mostra la sfida a tutti
        </Button>
      )}
      {state?.status === "shown" && (
        <Button onClick={() => act({ action: "startChallenge", id: current.id })} disabled={busy} className="text-lg">
          ▶️ Via!
        </Button>
      )}
      {state && state.status !== "shown" && (current.mode === "order" ? <OrderInput {...props} id={current.id} state={state} /> : <HitsInput {...props} id={current.id} state={state} />)}

      {state?.status === "done" && (
        <div className="flex flex-wrap gap-2">
          {next ? (
            <Button onClick={() => act({ action: "showChallenge", id: next.id })} disabled={busy} className="flex-1">
              Prossima: {next.emoji} {next.title} ▶
            </Button>
          ) : (
            <Button onClick={() => act({ action: "setPhase", phase: "vantaggio" })} disabled={busy} className="flex-1">
              🎁 Sfide finite: classifica e vantaggio ▶
            </Button>
          )}
          <Button variant="ghost" onClick={() => act({ action: "reopenChallenge", id: current.id })} disabled={busy}>
            Riapri
          </Button>
        </div>
      )}

      <TeamBars values={st.total} order={st.order} caption="Classifica" />

      <Collapsible title="± Punti extra / correzioni">
        <ul className="flex flex-col gap-2">
          {TEAM_IDS.map((t) => (
            <li key={t} className="flex items-center gap-3">
              <TeamChip teamId={t} className="w-24 justify-center" />
              <Button variant="ghost" className="px-3 py-1" onClick={() => act({ action: "addBonus", teamId: t, delta: -1 })}>
                −1
              </Button>
              <span className="w-8 text-center tabular-nums">{event.bonus?.[t] ?? 0}</span>
              <Button variant="ghost" className="px-3 py-1" onClick={() => act({ action: "addBonus", teamId: t, delta: 1 })}>
                +1
              </Button>
            </li>
          ))}
        </ul>
        {state && (
          <Button variant="danger" className="mt-3 text-sm" onClick={() => confirm(`Azzerare “${current.title}”?`) && act({ action: "resetChallenge", id: current.id })}>
            Azzera questa sfida
          </Button>
        )}
      </Collapsible>
    </div>
  );
}

function OrderInput({ act, busy, id, state }: Props & { id: string; state: ChallengeState }) {
  const left = TEAM_IDS.filter((t) => !state.finishOrder.includes(t));
  return (
    <div className="flex flex-col gap-3">
      {state.status === "running" && (
        <>
          <p className="font-bold">Tocca le squadre nell&apos;ordine in cui finiscono:</p>
          <div className="grid grid-cols-2 gap-2">
            {left.map((t) => (
              <button
                key={t}
                disabled={busy}
                onClick={() => act({ action: "teamFinished", id, teamId: t })}
                className="rounded-2xl py-5 text-2xl font-extrabold transition active:scale-95 disabled:opacity-50"
                style={{ background: TEAMS[t].color, color: TEAMS[t].ink }}
              >
                {TEAMS[t].name} ✋
              </button>
            ))}
          </div>
        </>
      )}
      {state.finishOrder.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {state.finishOrder.map((t, i) => (
            <span key={t} className="rounded-full px-3 py-1 font-bold" style={{ background: TEAMS[t].color, color: TEAMS[t].ink }}>
              {i + 1}° {TEAMS[t].name} +{[4, 3, 2, 1][i]}
            </span>
          ))}
          <button className="text-sm text-muted underline" disabled={busy} onClick={() => act({ action: "undoFinished", id })}>
            ↩ Annulla l&apos;ultima
          </button>
        </div>
      )}
    </div>
  );
}

function HitsInput({ act, busy, id, state }: Props & { id: string; state: ChallengeState }) {
  const ch = CHALLENGES.find((c) => c.id === id)!;
  const result = challengeResult(ch, { ...state, status: "done" });
  const running = state.status === "running";
  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col gap-2">
        {TEAM_IDS.map((t) => (
          <li key={t} className="flex items-center gap-3">
            <TeamChip teamId={t} className="w-24 justify-center" />
            <Button variant="ghost" className="px-4 py-2 text-xl" disabled={busy || !running} onClick={() => act({ action: "addHit", id, teamId: t, delta: -1 })}>
              −
            </Button>
            <span className="w-12 text-center text-3xl font-extrabold tabular-nums">{state.hits[t] ?? 0}</span>
            <Button className="px-5 py-2 text-xl" disabled={busy || !running} onClick={() => act({ action: "addHit", id, teamId: t, delta: 1 })}>
              +1 🎯
            </Button>
            <span className="text-sm text-muted">{result.rank[t]}°</span>
          </li>
        ))}
      </ul>
      {running && result.ties.length > 0 && (
        <TieBreaker ties={result.ties} onResolve={(order) => act({ action: "setTiebreak", id, order })} label="Parità di centri: dopo lo spareggio indica chi ha vinto" />
      )}
      {running && (
        <Button onClick={() => act({ action: "closeChallenge", id })} disabled={busy || result.ties.length > 0}>
          ⏹ Chiudi la sfida e assegna i punti
        </Button>
      )}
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
