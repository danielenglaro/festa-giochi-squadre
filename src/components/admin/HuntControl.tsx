"use client";

import { useState } from "react";
import { REFERENCE_PLAYERS, TEAM_IDS, TEAMS, type TeamId } from "@/config/teams";
import { dartsFor } from "@/lib/advantage";
import { postJson } from "@/lib/client/api";
import { useServerNow } from "@/lib/client/useServerClock";
import { fmtDuration, fmtPoints } from "@/lib/format";
import { heatColor, requirement, stuckHeat } from "@/lib/hunt";
import { HUNT_TOTAL_STEPS, type HuntStep } from "@/lib/huntTypes";
import { teamSize } from "@/lib/participants";
import { MAX_CHALLENGE_POINTS, standings } from "@/lib/ranking";
import type { ChallengeState, EventDoc, FeedItem, HuntState, Participant } from "@/lib/types";
import { TeamBars, TeamChip } from "../party";
import { Button, ErrorText } from "../ui";
import { TieBreaker } from "./ChallengeControl";
import type { Actions } from "./useAdmin";

/** Classifica finale delle sfide (tempi), soglie delle freccette e via alla caccia. */
export function AdvantageControl({
  event,
  challenges,
  participants,
  act,
  busy,
  setError,
}: { event: EventDoc; challenges: ChallengeState[]; participants: Participant[] } & Actions) {
  const [startError, setStartError] = useState<string | null>(null);
  const start = async () => {
    if (!confirm("Si parte con la caccia al tesoro?")) return;
    setStartError(null);
    try {
      await postJson("/api/admin", { action: "startHunt" });
    } catch (e) {
      const msg = (e as Error).message;
      // Indizi ancora da scrivere: per le prove si può partire lo stesso.
      if (msg.startsWith("Mancano ancora degli indizi") && confirm(`${msg}\n\nAvviare lo stesso? (va bene per le prove)`)) {
        if (await act({ action: "startHunt", force: true })) setError(null);
      } else setStartError(msg);
    }
  };
  const st = standings(event, challenges);
  const blocked = st.ties.length > 0;

  return (
    <div className="flex flex-col gap-4">
      <TeamBars values={st.points} order={st.order} format={fmtPoints} max={MAX_CHALLENGE_POINTS} pending={st.notStarted} caption="🏅 Classifica finale delle sfide (punti, a parità il tempo)" />
      {blocked && (
        <TieBreaker ties={st.ties} onResolve={(order) => act({ action: "setStandingsTiebreak", order })} label="Stessi punti e stesso tempo: dopo lo spareggio indica l'ordine" />
      )}

      <div className="rounded-2xl bg-white/5 p-3">
        <p className="mb-2 font-bold">🎯 Il vantaggio: la soglia delle freccette nella caccia</p>
        <ul className="flex flex-col gap-1 text-sm">
          {st.order.map((t, i) => (
            <li key={t} className="flex items-center gap-2">
              <TeamChip teamId={t} className="w-24 justify-center" />
              {st.ties.some((g) => g.includes(t)) ? (
                <span className="text-yellow">pari merito · soglia dopo lo spareggio</span>
              ) : (
                <>
                  {i + 1}° · soglia <b>{dartsFor(i, teamSize(participants, t))}</b>
                  {teamSize(participants, t) !== REFERENCE_PLAYERS && <span className="text-muted">(in {teamSize(participants, t)})</span>}
                </>
              )}
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-muted">Ognuno tira una freccetta; se la somma non arriva alla soglia (basta pari), la squadra ritira un giro.</p>
      </div>

      <Button variant="ghost" disabled={busy} onClick={() => act({ action: "showHuntRules", show: !event.huntRules })}>
        {event.huntRules ? "🏆 Torna alla classifica sulla TV" : "📜 Mostra le regole della caccia sulla TV"}
      </Button>
      <Button className="text-lg" disabled={busy || blocked} onClick={start}>
        🗺️ Avvia la caccia al tesoro
      </Button>
      <ErrorText>{startError}</ErrorText>
      {blocked && <ErrorText>Prima risolvi la parità in classifica.</ErrorText>}
    </div>
  );
}

/** Plancia della caccia: dove sono le squadre, da quanto, cosa serve per sbloccarle. */
export function HuntControl({
  event,
  hunt,
  feed,
  steps,
  act,
  busy,
}: { event: EventDoc; hunt: HuntState[]; feed: FeedItem[]; steps: Record<TeamId, HuntStep[]> | null } & Actions) {
  const now = useServerNow(true, 1000);
  if (!hunt.length) return <p className="text-muted">La caccia non è ancora partita.</p>;
  const leader = Math.max(...hunt.map((h) => h.step));
  return (
    <div className="flex flex-col gap-4">
      {event.huntStartedAt && <p className="text-center text-3xl font-extrabold tabular-nums">⏱️ {fmtDuration((event.huntEndedAt ?? now) - event.huntStartedAt)}</p>}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {TEAM_IDS.map((t) => {
          const h = hunt.find((x) => x.teamId === t);
          const s = h && steps?.[t][h.step];
          if (!h) return null;
          const waiting = now < h.startAt;
          const inStep = now - Math.max(h.stepStartedAt, h.startAt);
          const heat = waiting || event.winnerTeam ? 0 : stuckHeat(inStep);
          const hot = heatColor(heat);
          const behind = leader - h.step;
          const req = s ? requirement(s, h) : null;
          const attempts = h.quizAttempts.filter((a) => a.n === h.step);
          return (
            <section
              key={t}
              className={`flex flex-col gap-2 rounded-2xl border-4 p-3 transition-colors ${heat >= 1 ? "animate-glow" : ""}`}
              style={{ borderColor: hot, background: `linear-gradient(${TEAMS[t].color}22, ${TEAMS[t].color}22), color-mix(in srgb, ${hot} ${Math.round(heat * 22)}%, transparent)` }}
            >
              <div className="flex items-center justify-between">
                <TeamChip teamId={t} />
                <span className="font-bold tabular-nums">
                  Tappa {h.step + 1}/{HUNT_TOTAL_STEPS}
                  {behind > 0 && <span className="ml-2 rounded-full bg-pink/20 px-2 py-0.5 text-xs text-pink">{behind === 1 ? "1 tappa dietro" : `${behind} tappe dietro`}</span>}
                </span>
              </div>
              {!waiting && (
                <div className="flex items-center gap-3">
                  <span className="w-16 text-2xl font-extrabold tabular-nums" style={{ color: hot }}>
                    {fmtDuration(inStep)}
                  </span>
                  <div className="h-3 flex-1 overflow-hidden rounded-full bg-white/10">
                    <div className="h-full rounded-full transition-all duration-1000" style={{ width: `${Math.max(heat * 100, 3)}%`, background: hot }} />
                  </div>
                </div>
              )}
              {s && (
                <p className="text-sm">
                  <b>{s.tipo.replace("_", " ")}</b> → {s.nascondiglio}
                  {s.foglietto && <span className="text-muted"> ({s.foglietto})</span>}
                </p>
              )}
              <p className="text-sm tabular-nums text-muted">
                {waiting ? `Parte tra ${fmtDuration(h.startAt - now)} · ` : ""}🎯 {h.dartsThreshold} · ❌ codici {h.wrongCodes}
              </p>
              {attempts.length > 0 && (
                <ul className="text-xs text-muted">
                  {attempts.map((a) => (
                    <li key={a.at}>
                      ✗ {a.option}
                    </li>
                  ))}
                </ul>
              )}
              <div className="flex flex-wrap gap-2">
                {req === "darts" && (
                  <Button className="text-sm" disabled={busy} onClick={() => act({ action: "dartsPassed", teamId: t })}>
                    🎯 Freccette superate ({h.dartsThreshold})
                  </Button>
                )}
                {req === "treasure" && !event.winnerTeam && (
                  <Button className="text-sm" disabled={busy} onClick={() => confirm(`${TEAMS[t].article} hanno trovato il tesoro?`) && act({ action: "setWinner", teamId: t })}>
                    🏆 Hanno trovato il tesoro!
                  </Button>
                )}
                {s?.aiuto && !h.helpShown.includes(h.step) && (
                  <Button variant="ghost" className="text-sm" disabled={busy} onClick={() => act({ action: "sendHelp", teamId: t, step: h.step })} title={s.aiuto}>
                    💡 Invia aiuto
                  </Button>
                )}
              </div>
              {s?.tipo !== "finale" && (
                <details className="text-xs text-muted">
                  <summary className="cursor-pointer">Emergenza</summary>
                  <button
                    className="mt-1 underline"
                    onClick={() => confirm(`Far passare ${TEAMS[t].article} alla tappa successiva senza codice?`) && act({ action: "forceUnlock", teamId: t, step: h.step })}
                  >
                    Foglietto perso: sblocca a mano la tappa successiva
                  </button>
                </details>
              )}
            </section>
          );
        })}
      </div>
      <ul className="flex flex-col gap-1 text-sm">
        {feed
          .filter((f) => f.at >= (event.huntStartedAt ?? 0))
          .slice(0, 6)
          .map((f) => (
            <li key={f.id} className="text-muted">
              {new Date(f.at).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" })} · {f.text}
            </li>
          ))}
      </ul>
    </div>
  );
}
