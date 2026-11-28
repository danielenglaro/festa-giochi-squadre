"use client";

import { useState } from "react";
import { CHALLENGES } from "@/config/challenges";
import { REFERENCE_PLAYERS, TEAM_IDS, TEAMS, type TeamId } from "@/config/teams";
import { useServerNow } from "@/lib/client/useServerClock";
import { fmtPoints, fmtStopwatch, parseStopwatch } from "@/lib/format";
import { teamMembers } from "@/lib/participants";
import { CHALLENGE_POINTS, MAX_CHALLENGE_POINTS, challengeComplete, challengePlayers, challengeTimes, rankTeams, runGoAt, scaledNote, scalingOn, standings, teamTime } from "@/lib/ranking";
import type { ChallengeState, EventDoc, Participant } from "@/lib/types";
import { RunClock, TeamBars, TeamChip } from "../party";
import { Button, Collapsible, inputClass } from "../ui";
import type { Actions } from "./useAdmin";

type Props = { event: EventDoc; challenges: ChallengeState[]; participants: Participant[] } & Actions;

const STATUS: Record<string, string> = { none: "", shown: "👀", running: "⏱️", done: "✓" };

/**
 * I minigiochi: uno alla volta, una squadra alla volta, a cronometro.
 * Mostra il gioco → per ogni squadra "Via!" e "Stop" → ogni gioco dà 4-3-2-1 punti per posizione.
 * Un tempo sbagliato si corregge in qualsiasi momento (anche a gioco finito): i punti si ricalcolano subito.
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
  const unfinished = CHALLENGES.filter((c) => !challengeComplete(challenges.find((x) => x.id === c.id))).length;

  const skipToStandings = () => {
    const msg = unfinished
      ? `Andare subito alla classifica finale? ${unfinished === 1 ? "Il gioco non finito non dà" : `I ${unfinished} giochi non finiti non danno`} punti a nessuno.`
      : "Andare alla classifica finale?";
    if (confirm(msg)) act({ action: "setPhase", phase: "classifica" });
  };

  return (
    <div className="flex flex-col gap-4">
      <ol className="flex flex-wrap gap-1.5 text-sm">
        {CHALLENGES.map((c, i) => {
          const s = challenges.find((x) => x.id === c.id);
          const label = s ? (challengeComplete(s) ? "done" : s.status) : "none";
          return (
            <li key={c.id}>
              <button
                title={c.title}
                onClick={() => act({ action: "showChallenge", id: c.id })}
                disabled={running}
                className={`rounded-full px-2.5 py-1.5 disabled:opacity-60 ${c.id === current.id ? "bg-pink font-bold text-night" : label === "done" ? "bg-green/20" : "bg-white/5 hover:bg-white/10"}`}
              >
                {i + 1}. {c.emoji} {STATUS[label]}
              </button>
            </li>
          );
        })}
      </ol>

      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-muted">
          Gioco {idx + 1} di {CHALLENGES.length}
        </p>
        <h3 className="text-2xl font-extrabold">
          {current.emoji} {current.title}
        </h3>
        <p className="text-sm text-muted">{current.description}</p>
      </div>

      {current.perPerson && state && <ScalingSwitch {...props} state={state} />}

      {!state ? (
        <Button onClick={() => act({ action: "showChallenge", id: current.id })} disabled={busy} className="text-lg">
          📺 Mostra il gioco a tutti
        </Button>
      ) : (
        <Runs {...props} state={state} now={now} othersRunning={challenges.some((c) => c.run && c.id !== current.id)} />
      )}

      {state && challengeComplete(state) && !state.run && (
        <Button
          onClick={() => act(next ? { action: "showChallenge", id: next.id } : { action: "setPhase", phase: "classifica" })}
          disabled={busy}
          className="text-lg"
        >
          {next ? `Prossimo: ${next.emoji} ${next.title} ▶` : "🏆 Giochi finiti: classifica ▶"}
        </Button>
      )}

      <TeamBars values={st.points} order={st.order} format={fmtPoints} max={MAX_CHALLENGE_POINTS} pending={st.notStarted} caption="🏅 Punti (4-3-2-1 per gioco) · a pari punti: duello del bottle flip" />

      <Collapsible title="⚙️ Altro">
        <div className="flex flex-col gap-2">
          <Button variant="ghost" disabled={busy || running} onClick={skipToStandings}>
            ⏭ Basta giochi: vai alla classifica finale
          </Button>
          {state && (
            <Button
              variant="danger"
              className="text-sm"
              disabled={!!state.run}
              onClick={() => confirm(`Cancellare tutti i tempi di “${current.title}”?`) && act({ action: "resetChallenge", id: current.id })}
            >
              Azzera questo gioco
            </Button>
          )}
        </div>
      </Collapsible>
    </div>
  );
}

/**
 * Correzione per i giocatori (solo nei giochi "a persona"): accesa di base. Spegnerla chiede una conferma in più,
 * perché cambia i punti; serve se in questo gioco chi è in più sta fuori e giocano tutti nello stesso numero.
 */
function ScalingSwitch({ act, busy, state }: Props & { state: ChallengeState }) {
  const on = scalingOn(state);
  const turnOff = () => {
    if (!confirm(`Spegnere la correzione per i giocatori in questo gioco?\n\nI tempi conteranno così come sono, anche per le squadre più o meno numerose. Va bene solo se giocano tutte nello stesso numero (chi è in più sta fuori).`)) return;
    if (!confirm("Sicuro? I punti di questo gioco si ricalcolano subito.")) return;
    act({ action: "setScaling", id: state.id, on: false });
  };
  return (
    <div className={`flex items-center gap-3 rounded-2xl p-3 text-sm ${on ? "bg-white/5" : "border-2 border-yellow bg-yellow/10"}`}>
      <span className="flex-1">
        {on ? (
          <>⚖️ Correzione accesa: i tempi si riportano a {REFERENCE_PLAYERS} giocatori.</>
        ) : (
          <>
            ⚠️ <b>Correzione spenta</b>: i tempi contano così come sono.
          </>
        )}
      </span>
      {on ? (
        <button className="text-muted underline" disabled={busy} onClick={turnOff}>
          Spegni
        </button>
      ) : (
        <Button variant="ghost" className="px-3 py-1" disabled={busy} onClick={() => act({ action: "setScaling", id: state.id, on: true })}>
          Riaccendi
        </Button>
      )}
    </div>
  );
}

/** Le 4 squadre di questo gioco: chi ha già un tempo (correggibile), chi sta giocando, chi deve ancora giocare. */
function Runs({ act, busy, state, now, othersRunning, participants }: Props & { state: ChallengeState; now: number; othersRunning: boolean }) {
  const [confirmClear, setConfirmClear] = useState<TeamId | null>(null);
  const [editing, setEditing] = useState<TeamId | null>(null);
  const run = state.run;
  const complete = challengeComplete(state);
  const pos = complete ? rankTeams(challengeTimes(state), "asc").rank : null;
  const scaling = scalingOn(state);

  return (
    <div className="flex flex-col gap-3">
      {run && (
        <div className="flex flex-col items-center gap-3 rounded-3xl p-4" style={{ background: `${TEAMS[run.teamId].color}33` }}>
          <TeamChip teamId={run.teamId} className="text-lg" />
          <p className="font-mono text-6xl font-extrabold tabular-nums">
            <RunClock now={now} run={run} />
          </p>
          <div className="flex w-full gap-2">
            <Button onClick={() => act({ action: "stopRun", id: state.id })} disabled={busy || now < runGoAt(run)} className="flex-1 py-5 text-2xl">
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
          if (editing === t) {
            return (
              <li key={t} className="rounded-2xl bg-white/5 p-2">
                <TimeEditor
                  teamId={t}
                  initial={time}
                  busy={busy}
                  onCancel={() => setEditing(null)}
                  onSave={async (ms) => {
                    if (await act({ action: "setTime", id: state.id, teamId: t, ms })) setEditing(null);
                  }}
                />
              </li>
            );
          }
          return (
            <li key={t} className="flex flex-wrap items-center gap-3 rounded-2xl bg-white/5 p-2">
              <TeamChip teamId={t} className="w-24 justify-center" />
              <span className="flex-1 font-mono text-xl font-bold tabular-nums">
                {playing ? "⏱️ in gioco" : valid ? fmtStopwatch(valid.ms) : <span className="font-sans text-base font-normal text-muted">da giocare</span>}
                {pos && <span className="ml-2 font-sans text-sm text-green">+{CHALLENGE_POINTS[pos[t] - 1]} pt</span>}
                {valid?.players && (
                  <span className="ml-2 font-sans text-xs font-normal text-muted">
                    {scaledNote(valid, fmtStopwatch)} → ×{REFERENCE_PLAYERS}/{valid.players}
                  </span>
                )}
              </span>
              {scaling && (
                <PlayersControl
                  players={challengePlayers(state, t)}
                  members={teamMembers(participants, t).map((p) => p.displayName)}
                  locked={time !== undefined || playing}
                  busy={busy}
                  onSet={(players) => act({ action: "setPlayers", id: state.id, teamId: t, players })}
                />
              )}
              {time === undefined && !playing && (
                <Button onClick={() => act({ action: "startRun", id: state.id, teamId: t })} disabled={busy || !!run || othersRunning} className="px-5 py-2">
                  ▶ Via!
                </Button>
              )}
              {!playing && (
                <button className="text-sm text-muted underline" onClick={() => setEditing(t)} title="Scrivi il tempo giusto">
                  ✏️ {time === undefined ? "Scrivi" : "Correggi"}
                </button>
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

/**
 * Quanti giocano per la squadra in questo gioco. Prima del "Via!" si può cambiare (di base: quanti sono in squadra);
 * dal "Via!" in poi è fissato per tutto il gioco, anche a cronometro fermato: chi arriva dopo gioca dal prossimo.
 */
function PlayersControl({
  players,
  members,
  locked,
  busy,
  onSet,
}: {
  players?: number;
  members: string[];
  locked: boolean;
  busy: boolean;
  onSet: (n: number | null) => void;
}) {
  const n = players ?? members.length;
  const btn = "rounded-lg bg-white/5 px-2 hover:bg-white/10 disabled:opacity-40";
  return (
    <span className="flex w-full flex-col gap-0.5 pl-1 text-sm text-muted">
      <span className="flex items-center gap-2">
        <span title={locked ? "Fissato al Via: cambia dal prossimo gioco" : "Quanti giocano: si può cambiare fino al Via"}>
          👤 {locked ? "hanno giocato" : "giocano"} in <b className="text-ink">{n}</b>
          {locked && " 🔒"}
        </span>
        {!locked && (
          <>
            <button className={btn} disabled={busy || n <= 1} onClick={() => onSet(n - 1)} aria-label="Un giocatore in meno">
              −
            </button>
            <button className={btn} disabled={busy} onClick={() => onSet(n + 1)} aria-label="Un giocatore in più">
              +
            </button>
            {players !== undefined && players !== members.length && (
              <button className="underline" disabled={busy} onClick={() => onSet(null)}>
                ↺ tutti ({members.length})
              </button>
            )}
          </>
        )}
      </span>
      {!locked && <span className="truncate text-xs">{members.join(", ") || "nessuno in squadra"}</span>}
    </span>
  );
}

/** Scrive a mano il tempo cronometrato (quello vero: la correzione per i giocatori si applica da sola). */
function TimeEditor({ teamId, initial, busy, onSave, onCancel }: { teamId: TeamId; initial?: number; busy: boolean; onSave: (ms: number) => void; onCancel: () => void }) {
  const [text, setText] = useState(initial !== undefined ? fmtStopwatch(initial) : "");
  const ms = parseStopwatch(text);
  return (
    <form
      className="flex flex-wrap items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (ms !== null) onSave(ms);
      }}
    >
      <TeamChip teamId={teamId} className="w-24 justify-center" />
      <input autoFocus className={`${inputClass} w-32 font-mono`} value={text} onChange={(e) => setText(e.target.value)} placeholder="1:23.4" inputMode="decimal" />
      <Button type="submit" className="px-4 py-2" disabled={busy || ms === null}>
        Salva
      </Button>
      <button type="button" className="text-sm text-muted underline" onClick={onCancel}>
        Annulla
      </button>
      <span className="w-full text-xs text-muted">Il tempo del cronometro (minuti:secondi.decimi, oppure solo i secondi). I punti si aggiornano subito.</span>
    </form>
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
