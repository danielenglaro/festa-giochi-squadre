"use client";

import { TEAMS } from "@/config/teams";
import { fmtPoints, fmtStopwatch } from "@/lib/format";
import { MAX_CHALLENGE_POINTS, standings } from "@/lib/ranking";
import type { ChallengeState, EventDoc } from "@/lib/types";
import { TeamBars } from "../party";
import { Button, ErrorText } from "../ui";
import { TieBreaker } from "./ChallengeControl";
import type { Actions } from "./useAdmin";

/** Classifica finale dei minigiochi: parità da sciogliere, squadra vincitrice e via alla premiazione outfit. */
export function StandingsControl({ event, challenges, act, busy }: { event: EventDoc; challenges: ChallengeState[] } & Actions) {
  const st = standings(event, challenges);
  const blocked = st.ties.length > 0;
  const winner = blocked ? null : st.order[0];

  return (
    <div className="flex flex-col gap-4">
      <TeamBars values={st.points} order={st.order} format={fmtPoints} max={MAX_CHALLENGE_POINTS} pending={st.notStarted} caption="🏅 Classifica finale dei minigiochi (punti, a parità il tempo)" />
      {blocked && (
        <TieBreaker ties={st.ties} onResolve={(order) => act({ action: "setStandingsTiebreak", order })} label="Stessi punti e stesso tempo: dopo lo spareggio indica l'ordine" />
      )}
      {winner && (
        <p className="rounded-2xl p-3 text-center text-2xl font-extrabold" style={{ background: `${TEAMS[winner].color}33` }}>
          🏆 Vincono {TEAMS[winner].article.replace(/^I /, "i ")}! <span className="block font-mono text-sm font-normal text-muted">⏱️ {fmtStopwatch(st.total[winner])} in tutto</span>
        </p>
      )}
      <Button className="text-lg" disabled={busy} onClick={() => act({ action: "setPhase", phase: "premiazione" })}>
        👑 Gran finale: premiazione outfit ▶
      </Button>
      {blocked && <ErrorText>Sulla TV la classifica resta col punto interrogativo finché non risolvi la parità.</ErrorText>}
    </div>
  );
}
