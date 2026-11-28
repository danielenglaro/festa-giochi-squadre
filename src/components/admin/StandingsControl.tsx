"use client";

import { DUEL } from "@/config/challenges";
import { TEAMS } from "@/config/teams";
import { fmtPoints } from "@/lib/format";
import { MAX_CHALLENGE_POINTS, standings } from "@/lib/ranking";
import { outfitOn, type ChallengeState, type EventDoc } from "@/lib/types";
import { TeamBars } from "../party";
import { Button } from "../ui";
import { TieBreaker } from "./ChallengeControl";
import type { Actions } from "./useAdmin";

/** Classifica finale dei minigiochi: duelli per le parità di punti, squadra vincitrice e via alla premiazione outfit. */
export function StandingsControl({ event, challenges, act, busy }: { event: EventDoc; challenges: ChallengeState[] } & Actions) {
  const st = standings(event, challenges);
  const duel = st.ties.length > 0;
  const winner = st.rank[st.order[0]] === 1 && !st.ties.some((g) => g.includes(st.order[0])) ? st.order[0] : null;

  return (
    <div className="flex flex-col gap-4">
      <TeamBars values={st.points} order={st.order} format={fmtPoints} max={MAX_CHALLENGE_POINTS} pending={st.notStarted} caption="🏅 Classifica finale dei minigiochi" />
      {duel && (
        <div className="flex flex-col gap-2">
          <p className="text-sm text-muted">
            {DUEL.emoji} <b>{DUEL.title}</b>: {DUEL.description}
          </p>
          <TieBreaker
            ties={st.ties}
            onResolve={(order) => act({ action: "setStandingsTiebreak", order })}
            label={
              st.ties.every((g) => g.length === 2)
                ? "Pari punti: dopo il duello tocca la squadra che ha vinto"
                : "Pari punti: dopo i duelli tocca le squadre dalla prima all'ultima"
            }
          />
        </div>
      )}
      {event.standingsTiebreak && !duel && (
        <button className="self-start text-sm text-muted underline" onClick={() => confirm("Rifare lo spareggio?") && act({ action: "setStandingsTiebreak", order: [] })}>
          ↺ Rifai lo spareggio
        </button>
      )}
      {winner && (
        <p className="rounded-2xl p-3 text-center text-2xl font-extrabold" style={{ background: `${TEAMS[winner].color}33` }}>
          🏆 Vincono {TEAMS[winner].article.replace(/^I /, "i ")}!
        </p>
      )}
      {outfitOn(event) ? (
        <Button className="text-lg" disabled={busy} onClick={() => act({ action: "setPhase", phase: "premiazione" })}>
          👑 Gran finale: premiazione outfit ▶
        </Button>
      ) : (
        <p className="text-center text-sm text-muted">🎉 Niente gara dei costumi: la festa finisce qui.</p>
      )}
    </div>
  );
}
