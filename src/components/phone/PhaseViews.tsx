"use client";

import { useEffect, useState } from "react";
import { CHALLENGES } from "@/config/challenges";
import { REFERENCE_PLAYERS, TEAMS, type TeamId } from "@/config/teams";
import { dartsFor } from "@/lib/advantage";
import { photoUrlFor } from "@/lib/client/photos";
import { useServerNow } from "@/lib/client/useServerClock";
import { fmtPoints, fmtStopwatch } from "@/lib/format";
import { teamMembers, teamSize } from "@/lib/participants";
import { MAX_CHALLENGE_POINTS, TIE_SUSPENSE_MS, standings, teamTime, tiedOnPoints } from "@/lib/ranking";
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

/** Fase 1 dal telefono: la sfida in corso, chi sta giocando (col cronometro) e la classifica dei tempi. */
export function ChallengePhone({ event, challenges, teamId }: { event: EventDoc; challenges: ChallengeState[]; teamId: TeamId | null }) {
  const ch = CHALLENGES.find((c) => c.id === event.currentChallengeId);
  const state = challenges.find((c) => c.id === ch?.id);
  const run = challenges.find((c) => c.run)?.run ?? null;
  const now = useServerNow(!!run);
  const st = standings(event, challenges, now);
  const myTime = teamId ? teamTime(state, teamId) : null;
  return (
    <div className="flex flex-col gap-4">
      {ch && state ? (
        <Card className="animate-slide-up">
          <p className="text-sm font-bold uppercase tracking-widest text-muted">
            Sfida {CHALLENGES.indexOf(ch) + 1} di {CHALLENGES.length}
          </p>
          <h2 className="mt-1 text-3xl font-extrabold">
            {ch.emoji} {ch.title}
          </h2>
          <p className="mt-3 text-lg">{ch.description}</p>
          {run ? (
            <div className="mt-4 rounded-2xl p-3 text-center" style={{ background: `${TEAMS[run.teamId].color}55` }}>
              <p className="font-bold">{run.teamId === teamId ? "Tocca a voi! Forza! 💪" : `Stanno giocando ${TEAMS[run.teamId].article}`}</p>
              <p className="font-mono text-5xl font-extrabold tabular-nums">{fmtStopwatch(now - run.startedAt)}</p>
            </div>
          ) : (
            teamId && (
              <p className="mt-4 rounded-2xl bg-black/25 p-3 text-center text-xl font-bold">
                {myTime ? `Il vostro tempo: ${fmtStopwatch(myTime.ms)}` : "Non avete ancora giocato questa sfida"}
                {myTime?.players && (
                  <span className="block text-sm font-normal text-muted">
                    ({fmtStopwatch(myTime.raw)} in {myTime.players}, riportato a {REFERENCE_PLAYERS})
                  </span>
                )}
              </p>
            )
          )}
        </Card>
      ) : (
        <Notice emoji="💪" title="Le sfide stanno per cominciare" />
      )}
      <Card>
        <TeamBars values={st.points} order={st.order} highlight={teamId} format={fmtPoints} max={MAX_CHALLENGE_POINTS} pending={st.notStarted} caption="🏅 Punti: 4 al più veloce di ogni sfida, poi 3, 2, 1" />
      </Card>
    </div>
  );
}

/** Fine fase 1: posizione, tempo totale e soglia delle freccette della propria squadra. */
export function AdvantagePhone({
  event,
  challenges,
  teamId,
  participants,
}: {
  event: EventDoc;
  challenges: ChallengeState[];
  teamId: TeamId | null;
  participants: Participant[];
}) {
  const st = standings(event, challenges);
  const pos = teamId ? st.order.indexOf(teamId) : -1;
  // Pari punti: la TV svela la classifica con un po' di suspense, il telefono non deve rovinare la sorpresa.
  const suspense = !!teamId && tiedOnPoints(st, teamId);
  const [waiting, setWaiting] = useState(suspense);
  useEffect(() => {
    if (!waiting) return;
    const id = setTimeout(() => setWaiting(false), TIE_SUSPENSE_MS);
    return () => clearTimeout(id);
  }, [waiting]);
  const unresolved = !!teamId && st.ties.some((g) => g.includes(teamId));

  if (teamId && (waiting || unresolved)) {
    return (
      <Notice emoji="🥁" title={unresolved ? "Pari merito!" : "Pari punti!"}>
        {unresolved ? "Siete pari con un'altra squadra: decide lo spareggio. Guardate la TV!" : "Decide il tempo totale… guardate la TV! 📺"}
      </Notice>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {teamId && (
        <Card className="text-center animate-pop">
          <p className="text-muted">Dopo le sfide siete</p>
          <p className="text-6xl font-extrabold">{pos + 1}°</p>
          <p className="text-muted">
            con {fmtPoints(st.points[teamId])} · {fmtStopwatch(st.total[teamId])} in tutto
          </p>
          <p className="mt-4 rounded-2xl bg-black/25 p-3 text-xl font-bold">🎯 La vostra soglia nelle freccette: {dartsFor(pos, teamSize(participants, teamId!))}</p>
          <p className="mt-2 text-sm text-muted">Nella caccia ognuno tira una freccetta: se la somma non arriva alla soglia, ritirate un giro.</p>
        </Card>
      )}
      <Card>
        <TeamBars values={st.points} order={st.order} highlight={teamId} format={fmtPoints} max={MAX_CHALLENGE_POINTS} pending={st.notStarted} caption="Classifica finale delle sfide" />
      </Card>
      <p className="text-center text-muted">Tra poco parte la caccia al tesoro! 🗺️</p>
    </div>
  );
}
