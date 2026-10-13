"use client";

import { CHALLENGES } from "@/config/challenges";
import { TEAMS, type TeamId } from "@/config/teams";
import { advantageFor, describeAdvantage } from "@/lib/advantage";
import { photoUrlFor } from "@/lib/client/photos";
import { teamMembers } from "@/lib/participants";
import { challengeResult, standings, zeroTeams } from "@/lib/ranking";
import type { ChallengeState, EventDoc, Participant } from "@/lib/types";
import { Avatar, TeamBars } from "../party";
import { Card, Notice } from "../ui";

/** L'annuncio della squadra: animazione e compagni. */
export function TeamReveal({ me, participants }: { me: Participant; participants: Participant[] }) {
  if (!me.teamId) return <Notice emoji="🤔" title="Non sei in nessuna squadra">Chiedi al festeggiato!</Notice>;
  const team = TEAMS[me.teamId];
  const mates = teamMembers(participants, me.teamId);
  return (
    <div className="flex flex-col items-center gap-5 py-4 text-center">
      <p className="text-xl text-muted animate-slide-up">La tua squadra è…</p>
      <div className="rounded-[2rem] px-10 py-6 text-6xl font-extrabold shadow-2xl animate-pop" style={{ background: team.color, color: team.ink }}>
        {team.name}
      </div>
      <ul className="grid w-full grid-cols-2 gap-3 animate-slide-up" style={{ animationDelay: "0.6s" }}>
        {mates.map((p) => (
          <li key={p.key} className="flex items-center gap-2 rounded-2xl bg-black/25 p-2 text-left">
            <Avatar name={p.displayName} src={photoUrlFor(p)} size={44} />
            <span className="min-w-0">
              <span className="block truncate font-bold">{p.key === me.key ? "Tu" : p.displayName}</span>
              {p.character && <span className="block truncate text-sm text-ink/70">{p.character}</span>}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Fase 1 dal telefono: la sfida in corso e la classifica. */
export function ChallengePhone({ event, challenges, teamId }: { event: EventDoc; challenges: ChallengeState[]; teamId: TeamId | null }) {
  const ch = CHALLENGES.find((c) => c.id === event.currentChallengeId);
  const state = challenges.find((c) => c.id === ch?.id);
  const st = standings(event, challenges);
  return (
    <div className="flex flex-col gap-4">
      {ch && state ? (
        <Card className="animate-slide-up">
          <p className="text-sm font-bold uppercase tracking-widest text-muted">
            Sfida {CHALLENGES.indexOf(ch) + 1} di {CHALLENGES.length} ·{" "}
            {state.status === "shown" ? "preparatevi!" : state.status === "running" ? "in corso" : "finita"}
          </p>
          <h2 className="mt-1 text-3xl font-extrabold">
            {ch.emoji} {ch.title}
          </h2>
          <p className="mt-3 text-lg">{ch.description}</p>
          {teamId && state.status !== "shown" && <MyResult teamId={teamId} challengeId={ch.id} challenges={challenges} />}
        </Card>
      ) : (
        <Notice emoji="💪" title="Le sfide stanno per cominciare" />
      )}
      <Card>
        <TeamBars values={st.total} order={st.order} highlight={teamId} caption="Classifica" />
      </Card>
    </div>
  );
}

function MyResult({ teamId, challengeId, challenges }: { teamId: TeamId; challengeId: string; challenges: ChallengeState[] }) {
  const ch = CHALLENGES.find((c) => c.id === challengeId)!;
  const state = challenges.find((c) => c.id === challengeId);
  const r = challengeResult(ch, state);
  const hits = state?.hits[teamId] ?? 0;
  if (ch.mode === "hits" && state?.status === "running") return <Big>🎯 {hits} centri finora</Big>;
  if (!r.rank[teamId]) return <Big>Forza {TEAMS[teamId].name}! 💪</Big>;
  return (
    <Big>
      {r.rank[teamId]}° posto{state?.status === "done" || ch.mode === "order" ? ` · +${r.points[teamId]} punti` : ""}
    </Big>
  );
}

const Big = ({ children }: { children: React.ReactNode }) => <p className="mt-4 rounded-2xl bg-black/25 p-3 text-center text-2xl font-extrabold">{children}</p>;

/** Fine fase 1: classifica e vantaggio della propria squadra. */
export function AdvantagePhone({ event, challenges, teamId }: { event: EventDoc; challenges: ChallengeState[]; teamId: TeamId | null }) {
  const st = standings(event, challenges);
  const pos = teamId ? st.order.indexOf(teamId) : -1;
  return (
    <div className="flex flex-col gap-4">
      {teamId && (
        <Card className="text-center animate-pop">
          <p className="text-muted">Dopo le sfide siete</p>
          <p className="text-6xl font-extrabold">{pos + 1}°</p>
          <ul className="mt-3 flex flex-wrap justify-center gap-2">
            {describeAdvantage(advantageFor(pos, event.advantage)).map((d) => (
              <li key={d} className="rounded-full bg-black/25 px-3 py-1">
                {d}
              </li>
            ))}
          </ul>
          {event.advantage.sabotage && event.sabotage?.target === teamId && (
            <p className="mt-3 rounded-2xl bg-pink/20 p-3">😈 Sabotaggio in arrivo: {event.sabotage.text}</p>
          )}
        </Card>
      )}
      <Card>
        <TeamBars values={st.order.length ? st.total : zeroTeams()} order={st.order} highlight={teamId} caption="Classifica finale delle sfide" />
      </Card>
      <p className="text-center text-muted">Tra poco parte la caccia al tesoro! 🗺️</p>
    </div>
  );
}
