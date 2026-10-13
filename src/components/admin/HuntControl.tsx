"use client";

import { useState } from "react";
import { TEAM_IDS, TEAMS, type TeamId } from "@/config/teams";
import { advantageFor, describeAdvantage } from "@/lib/advantage";
import { useNow } from "@/lib/client/useNow";
import { fmtDuration } from "@/lib/format";
import { STUCK_AFTER_MS, requirement } from "@/lib/hunt";
import { HUNT_TOTAL_STEPS, type HuntStep } from "@/lib/huntTypes";
import { standings } from "@/lib/ranking";
import type { AdvantageSettings, ChallengeState, EventDoc, FeedItem, HuntState } from "@/lib/types";
import { TeamBars, TeamChip } from "../party";
import { Button, ErrorText, inputClass } from "../ui";
import { TieBreaker } from "./ChallengeControl";
import type { Actions } from "./useAdmin";

const ADV_LABELS: Record<keyof AdvantageSettings, string> = {
  darts: "🎯 Soglia frecciette graduata (60/80/100/120)",
  stagger: "⏱️ Partenze scaglionate (0/1/2/3 min)",
  jolly: "🃏 Jolly per gli aiuti (3/2/1/0)",
  sabotage: "😈 Sabotaggio della prima squadra",
};

/** Classifica finale delle sfide, scelta del vantaggio e via alla caccia. */
export function AdvantageControl({ event, challenges, act, busy }: { event: EventDoc; challenges: ChallengeState[] } & Actions) {
  const st = standings(event, challenges);
  const [text, setText] = useState(event.sabotage?.text ?? "");
  const anyAdvantage = Object.values(event.advantage).some(Boolean);
  const blocked = anyAdvantage && st.ties.length > 0;

  return (
    <div className="flex flex-col gap-4">
      <TeamBars values={st.total} order={st.order} caption="Classifica finale delle sfide" />
      {st.ties.length > 0 && (
        <TieBreaker ties={st.ties} onResolve={(order) => act({ action: "setStandingsTiebreak", order })} label="Parità in classifica: dopo lo spareggio indica l'ordine" />
      )}

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 font-bold">Vantaggio per la caccia (combinabili)</legend>
        {(Object.keys(ADV_LABELS) as (keyof AdvantageSettings)[]).map((k) => (
          <label key={k} className="flex items-center gap-3 rounded-xl bg-white/5 px-3 py-2">
            <input
              type="checkbox"
              className="h-5 w-5 accent-pink"
              checked={event.advantage[k]}
              onChange={(e) => act({ action: "setAdvantage", advantage: { ...event.advantage, [k]: e.target.checked } })}
            />
            {ADV_LABELS[k]}
          </label>
        ))}
        {!anyAdvantage && <p className="text-sm text-muted">Nessun vantaggio: soglia 100 per tutti, partenza insieme, niente jolly.</p>}
      </fieldset>

      {event.advantage.sabotage && (
        <div className="flex flex-col gap-2 rounded-2xl bg-pink/10 p-3">
          <p className="font-bold">
            😈 {st.order[0] ? `${TEAMS[st.order[0]].article} scelgono chi sabotare:` : "Sabotaggio"}
          </p>
          <div className="flex flex-wrap gap-2">
            {TEAM_IDS.filter((t) => t !== st.order[0]).map((t) => (
              <button
                key={t}
                onClick={() => act({ action: "setSabotage", target: event.sabotage?.target === t ? null : t, text })}
                className={`rounded-full px-4 py-2 font-bold ${event.sabotage?.target === t ? "ring-4 ring-ink" : "opacity-60"}`}
                style={{ background: TEAMS[t].color, color: TEAMS[t].ink }}
              >
                {TEAMS[t].name}
              </button>
            ))}
          </div>
          <input
            className={inputClass}
            placeholder="Penalità, es. partono con le scarpe slacciate"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onBlur={() => event.sabotage && act({ action: "setSabotage", target: event.sabotage.target, text })}
          />
        </div>
      )}

      <ul className="flex flex-col gap-1 text-sm">
        {st.order.map((t, i) => (
          <li key={t} className="flex flex-wrap items-center gap-2">
            <TeamChip teamId={t} className="w-24 justify-center" />
            {describeAdvantage(advantageFor(i, event.advantage)).join(" · ")}
          </li>
        ))}
      </ul>

      <Button className="text-lg" disabled={busy || blocked} onClick={() => confirm("Si parte con la caccia al tesoro?") && act({ action: "startHunt" })}>
        🗺️ Avvia la caccia al tesoro
      </Button>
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
  const now = useNow(true, 1000);
  if (!hunt.length) return <p className="text-muted">La caccia non è ancora partita.</p>;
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
          const stuck = !waiting && inStep > STUCK_AFTER_MS && !event.winnerTeam;
          const req = s ? requirement(s, h) : null;
          const attempts = h.quizAttempts.filter((a) => a.n === h.step);
          return (
            <section key={t} className={`flex flex-col gap-2 rounded-2xl border-2 p-3 ${stuck ? "border-yellow animate-glow" : "border-transparent"}`} style={{ background: `${TEAMS[t].color}22` }}>
              <div className="flex items-center justify-between">
                <TeamChip teamId={t} />
                <span className="font-bold tabular-nums">Tappa {h.step + 1}/{HUNT_TOTAL_STEPS}</span>
              </div>
              {s && (
                <p className="text-sm">
                  <b>{s.tipo.replace("_", " ")}</b> → {s.nascondiglio}
                  {s.foglietto && <span className="text-muted"> ({s.foglietto})</span>}
                </p>
              )}
              <p className={`text-sm tabular-nums ${stuck ? "font-bold text-yellow" : "text-muted"}`}>
                {waiting ? `Parte tra ${fmtDuration(h.startAt - now)}` : `${stuck ? "⚠️ Ferma da" : "Su questa tappa da"} ${fmtDuration(inStep)}`}
                {" · "}🃏 {h.jollyLeft} · ❌ codici {h.wrongCodes}
              </p>
              {attempts.length > 0 && (
                <ul className="text-xs text-muted">
                  {attempts.map((a) => (
                    <li key={a.at}>
                      ✗ {a.option} — {a.penalty.replace("Risposta sbagliata! ", "")}
                    </li>
                  ))}
                </ul>
              )}
              <div className="flex flex-wrap gap-2">
                {req === "darts" && (
                  <Button className="text-sm" disabled={busy} onClick={() => act({ action: "dartsPassed", teamId: t })}>
                    🎯 Frecciette superate ({h.dartsThreshold})
                  </Button>
                )}
                {req === "treasure" && !event.winnerTeam && (
                  <Button className="text-sm" disabled={busy} onClick={() => confirm(`${TEAMS[t].article} hanno trovato il tesoro?`) && act({ action: "setWinner", teamId: t })}>
                    🏆 Hanno trovato il tesoro!
                  </Button>
                )}
                {s?.aiuto && !h.helpShown.includes(h.step) && (
                  <Button variant="ghost" className="text-sm" disabled={busy} onClick={() => act({ action: "sendHelp", teamId: t })} title={s.aiuto}>
                    💡 Invia aiuto
                  </Button>
                )}
              </div>
              {s?.tipo !== "finale" && (
                <details className="text-xs text-muted">
                  <summary className="cursor-pointer">Emergenza</summary>
                  <button
                    className="mt-1 underline"
                    onClick={() => confirm(`Far passare ${TEAMS[t].article} alla tappa successiva senza codice?`) && act({ action: "forceUnlock", teamId: t })}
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
        {feed.slice(0, 6).map((f) => (
          <li key={f.id} className="text-muted">
            {new Date(f.at).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" })} · {f.text}
          </li>
        ))}
      </ul>
    </div>
  );
}
