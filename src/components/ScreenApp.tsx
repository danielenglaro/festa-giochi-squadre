"use client";

import { QRCodeSVG } from "qrcode.react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { CHALLENGES } from "@/config/challenges";
import { HUNT_RULES } from "@/config/huntRules";
import { TEAM_IDS, TEAMS, type TeamId } from "@/config/teams";
import { dartsFor } from "@/lib/advantage";
import { getJson } from "@/lib/client/api";
import { photoUrlFor } from "@/lib/client/photos";
import { useEventData, type EventData } from "@/lib/client/useEventData";
import { useServerNow } from "@/lib/client/useServerClock";
import { fmtDuration, fmtPoints, fmtStopwatch } from "@/lib/format";
import { HUNT_TOTAL_STEPS } from "@/lib/huntTypes";
import { outfitSlides } from "@/lib/outfitSlides";
import { teamMembers, teamSize } from "@/lib/participants";
import {
  CHALLENGE_POINTS,
  MAX_CHALLENGE_POINTS,
  TIE_SUSPENSE_MS,
  challengeComplete,
  challengeTimes,
  rankTeams,
  scaledNote,
  standings,
  teamTime,
  tiedOnPoints,
} from "@/lib/ranking";
import type { OutfitResults } from "@/lib/server/outfit";
import type { EventDoc, Participant } from "@/lib/types";
import { celebrate } from "./celebrate";
import { MAX_VOLUME, setSoundOn, setVolume, sfx, useSfxOnChange, useSfxOnMount, useSoundOn, useVolume } from "./screen/sound";
import { NeonTitle } from "./NeonTitle";
import { Avatar, HuntProgress, TeamBars } from "./party";
import { OutfitRevealSlide } from "./screen/OutfitReveal";
import { EventGate, Notice } from "./ui";

const noSubscribe = () => () => {};

/** URL d'ingresso per il QR: dipende dal dominio su cui gira l'app, noto solo nel browser. */
function useJoinUrl() {
  return useSyncExternalStore(noSubscribe, () => `${window.location.origin}/`, () => "");
}

type Ctx = { event: EventDoc; data: EventData; screenKey: string | null; joinUrl: string };

export default function ScreenApp({ screenKey }: { screenKey: string | null }) {
  const data = useEventData();
  const joinUrl = useJoinUrl();
  const event = data.event;

  return (
    <main className="relative flex min-h-screen flex-1 flex-col items-center justify-center overflow-hidden p-10">
      <FullscreenButton />
      <SoundButton />
      <EventGate {...data}>
        {event && (
          <>
            <Scene ctx={{ event, data, screenKey, joinUrl }} />
          </>
        )}
      </EventGate>
    </main>
  );
}

function Scene({ ctx }: { ctx: Ctx }) {
  useSfxOnChange(ctx.event.phase, () => sfx.whoosh());
  useSfxOnChange(ctx.event.huntRules ?? false, () => sfx.whoosh());
  switch (ctx.event.phase) {
    case "arrivi":
      return <Arrivals ctx={ctx} />;
    case "outfit":
      return <OutfitLive ctx={ctx} />;
    case "squadre":
      return <Teams ctx={ctx} />;
    case "sfide":
      return <ChallengesLive ctx={ctx} />;
    case "vantaggio":
      return ctx.event.huntRules ? <HuntRules /> : <AdvantageScene ctx={ctx} />;
    case "caccia":
      return <HuntLive ctx={ctx} />;
    case "finale":
      return <Winner ctx={ctx} />;
    case "premiazione":
      return <Awards ctx={ctx} />;
  }
}

const photo = (ctx: Ctx, p: Participant) => photoUrlFor(p, ctx.screenKey);

/* ------------------------------- Arrivi ------------------------------- */

function Arrivals({ ctx }: { ctx: Ctx }) {
  const people = ctx.data.participants;
  const inside = people.filter((p) => p.loggedInAt);
  // Tutti quelli entrati (o già fotografati), l'ultimo arrivato per primo; senza foto compaiono le iniziali.
  const lastSeen = (p: Participant) => Math.max(p.loggedInAt ?? 0, p.photoAt ?? 0);
  const wall = people.filter((p) => lastSeen(p) > 0).sort((a, b) => lastSeen(b) - lastSeen(a));
  useSfxOnChange(wall.length, (a, b) => b > a && sfx.pop());
  return (
    <div className="grid w-full max-w-7xl grid-cols-[auto_1fr] items-center gap-16">
      <div className="flex flex-col items-center gap-6">
        <NeonTitle title={ctx.event.title} edition={ctx.event.edition} size="md" />
        {ctx.joinUrl && (
          <div className="rounded-3xl bg-white p-5 animate-glow">
            <QRCodeSVG value={ctx.joinUrl} size={280} />
          </div>
        )}
        <p className="max-w-sm text-center text-2xl text-muted">Inquadra il QR ed entra con la password (fattela dare da Daniele)</p>
        <p className="text-4xl font-extrabold tabular-nums">
          {inside.length} <span className="text-2xl font-normal text-muted">/ {people.length} dentro</span>
        </p>
      </div>
      <ul className="flex max-h-[85vh] flex-wrap content-start justify-center gap-6 overflow-hidden">
        {wall.map((p) => (
          <li key={p.key} className="flex w-40 flex-col items-center gap-2 text-center animate-pop">
            <Avatar name={p.displayName} src={photo(ctx, p)} size={150} />
            <span className="w-full truncate text-xl font-bold">{p.displayName}</span>
            {p.character && <span className="-mt-2 w-full truncate text-lg text-cyan">{p.character}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

/* --------------------------- Torneo outfit --------------------------- */

function OutfitLive({ ctx }: { ctx: Ctx }) {
  const voters = ctx.data.participants.filter((p) => p.loggedInAt);
  const done = voters.filter((p) => p.outfitDoneAt).length;
  const withPhoto = ctx.data.participants.filter((p) => p.photoAt);
  const open = ctx.event.outfitVote === "open";
  useSfxOnChange(done, (a, b) => b > a && sfx.pop());
  useSfxOnChange(open, () => sfx.ding());
  return (
    <div className="flex w-full max-w-6xl flex-col items-center gap-10 text-center">
      <div className="text-8xl animate-wiggle">👗</div>
      <h1 className="text-7xl font-extrabold">Il torneo del miglior outfit</h1>
      <p className="text-4xl text-muted">{open ? "Votate dal telefono: scegliete il vostro preferito, sfida dopo sfida!" : "Il voto è chiuso: la classifica a fine serata 👑"}</p>
      <div className="w-full max-w-3xl">
        <div className="h-8 overflow-hidden rounded-full bg-white/10">
          <div className="h-full rounded-full bg-gradient-to-r from-pink to-yellow transition-all duration-700" style={{ width: `${voters.length ? (done / voters.length) * 100 : 0}%` }} />
        </div>
        <p className="mt-3 text-3xl font-bold tabular-nums">
          {done} su {voters.length} hanno scelto il loro campione
        </p>
      </div>
      <ul className="flex flex-wrap justify-center gap-4">
        {withPhoto.map((p) => (
          <li key={p.key}>
            <Avatar name={p.displayName} src={photo(ctx, p)} size={96} ring={p.outfitDoneAt ? "#4dffa6" : undefined} />
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ------------------------------- Squadre ------------------------------- */

function Teams({ ctx }: { ctx: Ctx }) {
  // Le squadre compaiono una ogni mezzo secondo: un "pop" per ognuna, poi il piatto.
  const reveal = () => {
    TEAM_IDS.forEach((_, i) => sfx.pop(i * 0.5));
    sfx.cymbal(TEAM_IDS.length * 0.5);
  };
  useSfxOnMount(() => ctx.event.teamsRevealed && reveal());
  useSfxOnChange(ctx.event.teamsRevealed, (_, now) => now && reveal());
  if (!ctx.event.teamsRevealed) {
    return (
      <div className="flex flex-col items-center gap-6 text-center">
        <div className="text-9xl animate-wiggle">🥁</div>
        <h1 className="text-7xl font-extrabold">Tra poco le squadre…</h1>
      </div>
    );
  }
  return (
    <div className="grid w-full max-w-7xl grid-cols-4 gap-6">
      {TEAM_IDS.map((t, i) => (
        <section key={t} className="flex flex-col gap-4 rounded-3xl p-5 animate-pop" style={{ background: `${TEAMS[t].color}33`, animationDelay: `${i * 0.5}s` }}>
          <h2 className="rounded-2xl py-3 text-center text-5xl font-extrabold" style={{ background: TEAMS[t].color, color: TEAMS[t].ink }}>
            {TEAMS[t].name}
          </h2>
          <ul className="flex flex-col gap-3">
            {teamMembers(ctx.data.participants, t).map((p) => (
              <li key={p.key} className="flex items-center gap-3">
                <Avatar name={p.displayName} src={photo(ctx, p)} size={60} ring={TEAMS[t].color} />
                <span className="min-w-0 truncate text-2xl font-bold">{p.displayName}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/* ------------------------------- Sfide ------------------------------- */

function ChallengesLive({ ctx }: { ctx: Ctx }) {
  const { event, data } = ctx;
  const ch = CHALLENGES.find((c) => c.id === event.currentChallengeId);
  const state = data.challenges.find((c) => c.id === ch?.id);
  const run = data.challenges.find((c) => c.run)?.run ?? null;
  const now = useServerNow(!!run);
  const st = standings(event, data.challenges, now);
  const savedTimes = data.challenges.reduce((n, c) => n + Object.keys(c.times).length, 0);
  useSfxOnChange(ch?.id ?? null, () => sfx.whoosh());
  useSfxOnChange(run ? `${run.teamId}-${run.startedAt}` : null, (_, next) => next && sfx.start());
  useSfxOnChange(savedTimes, (a, b) => b > a && sfx.ding());

  // Una squadra in gioco: tutto lo schermo è per lei e per il suo cronometro.
  if (run && ch && state) {
    const team = TEAMS[run.teamId];
    const valid = challengeTimes(state);
    const done = TEAM_IDS.filter((t) => state.times[t] !== undefined).sort((a, b) => valid[a] - valid[b]);
    return (
      <div className="grid w-full max-w-7xl grid-cols-[minmax(0,2fr)_minmax(0,1fr)] items-center gap-12">
        <div className="flex flex-col items-center gap-6 text-center">
          <p className="text-3xl font-bold text-muted">
            {ch.emoji} {ch.title}
          </p>
          <p className="rounded-[2rem] px-12 py-4 text-8xl font-extrabold" style={{ background: team.color, color: team.ink }}>
            {team.name}
          </p>
          <p className="font-mono text-[11rem] font-extrabold leading-none tabular-nums">{fmtStopwatch(now - run.startedAt)}</p>
        </div>
        <div className="flex flex-col gap-3">
          <p className="text-2xl font-bold text-muted">Tempi di questa sfida</p>
          {done.length === 0 && <p className="text-2xl text-muted">Sono i primi a giocare!</p>}
          {done.map((t, i) => (
            <p key={t} className="flex items-center justify-between rounded-2xl px-5 py-3 text-3xl font-bold" style={{ background: `${TEAMS[t].color}33` }}>
              <span>
                {i + 1}° {TEAMS[t].name}
              </span>
              <span className="flex flex-col items-end font-mono tabular-nums">
                {fmtStopwatch(valid[t])}
                <span className="text-lg font-normal text-muted">{scaledNote(teamTime(state, t), fmtStopwatch)}</span>
              </span>
            </p>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="grid w-full max-w-7xl grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-10">
      <div className="flex flex-col gap-8">
        {ch && state && (
          <div key={ch.id} className="animate-slide-up">
            <p className="text-2xl font-bold uppercase tracking-widest text-muted">
              Sfida {CHALLENGES.indexOf(ch) + 1} di {CHALLENGES.length} · {challengeComplete(state) ? "finita" : "una squadra alla volta"}
            </p>
            <h1 className="text-7xl font-extrabold">
              {ch.emoji} {ch.title}
            </h1>
            {!challengeComplete(state) && <p className="mt-4 text-3xl text-muted">{ch.description}</p>}
          </div>
        )}
        <TeamBars values={st.points} order={st.order} big format={fmtPoints} max={MAX_CHALLENGE_POINTS} pending={st.notStarted} caption="🏅 Punti: 4 al più veloce di ogni sfida, poi 3, 2, 1" />
      </div>
      <TimesTable ctx={ctx} />
    </div>
  );
}

/** Tempi per sfida (squadre × sfide) e totale. */
function TimesTable({ ctx }: { ctx: Ctx }) {
  const st = standings(ctx.event, ctx.data.challenges);
  return (
    <table className="w-full self-start text-center text-xl">
      <thead>
        <tr className="text-muted">
          <th className="text-left font-normal">Squadra</th>
          {CHALLENGES.map((c) => (
            <th key={c.id} className={`font-normal ${c.id === ctx.event.currentChallengeId ? "text-yellow" : ""}`} title={c.title}>
              {c.emoji}
            </th>
          ))}
          <th className="font-bold">Punti</th>
        </tr>
      </thead>
      <tbody>
        {st.order.map((t) => (
          <tr key={t} className="border-t border-line">
            <td className="py-2 text-left font-bold">
              <span className="mr-2 inline-block h-3 w-3 rounded-full" style={{ background: TEAMS[t].color }} />
              {TEAMS[t].name}
            </td>
            {CHALLENGES.map((c) => {
              const doc = ctx.data.challenges.find((x) => x.id === c.id);
              const time = teamTime(doc, t);
              const pos = challengeComplete(doc) ? rankTeams(challengeTimes(doc), "asc").rank[t] : null;
              return (
                <td key={c.id} className="font-mono text-lg leading-tight tabular-nums text-muted">
                  {time ? fmtStopwatch(time.ms) : "–"}
                  {time?.players && <span className="block text-xs">{scaledNote(time, fmtStopwatch)}</span>}
                  {pos && <span className="block text-base font-bold text-ink">+{CHALLENGE_POINTS[pos - 1]}</span>}
                </td>
              );
            })}
            <td className="font-extrabold tabular-nums">
              {st.points[t]}
              <span className="block font-mono text-sm font-normal text-muted">{fmtStopwatch(st.total[t])}</span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/* ------------------------------ Vantaggio ------------------------------ */

function AdvantageScene({ ctx }: { ctx: Ctx }) {
  const st = standings(ctx.event, ctx.data.challenges);
  const tied = (t: TeamId) => tiedOnPoints(st, t);
  const hasTie = TEAM_IDS.some(tied);
  const unresolved = new Set(st.ties.flat());
  const [revealed, setRevealed] = useState(!hasTie);
  useSfxOnMount(() => {
    // Le righe entrano dal 4° al 1°; con lo spareggio, rullo di tamburi finché la TV non svela.
    st.order.forEach((t, i) => !(hasTie && tied(t)) && sfx.pop((3 - i) * 0.6));
    if (hasTie) sfx.drumroll((TIE_SUSPENSE_MS - 1900) / 1000, 1.9);
    else sfx.ding(2.1);
  });
  useEffect(() => {
    if (revealed) return;
    const id = setTimeout(() => {
      setRevealed(true);
      celebrate();
      sfx.cymbal();
      sfx.fanfare(0.15);
    }, TIE_SUSPENSE_MS);
    return () => clearTimeout(id);
  }, [revealed]);
  return (
    <div className="flex w-full max-w-6xl flex-col gap-8">
      <h1 className="text-center text-6xl font-extrabold">🏆 Classifica finale delle sfide</h1>
      <ol className="flex flex-col gap-4">
        {st.order.map((t, i) => {
          const isTied = tied(t);
          const enter = `${(3 - i) * 0.6}s`;
          // Pari punti: prima un mistero col tamburo, poi il tempo decide e la riga si svela.
          if (isTied && !revealed) {
            return (
              <li key={t} className="flex items-center gap-6 rounded-3xl bg-white/5 p-5 animate-slide-up" style={{ animationDelay: enter }}>
                <span className="w-20 text-6xl font-extrabold">{i + 1}°</span>
                <span className="w-56 rounded-2xl bg-white/10 py-2 text-center text-4xl font-extrabold animate-wiggle">🥁 ?</span>
                <span className="flex-1 text-4xl font-extrabold tabular-nums">{fmtPoints(st.points[t])}</span>
                <span className="text-3xl text-muted">⏱️ spareggio…</span>
              </li>
            );
          }
          return (
            <li
              key={t}
              className={`flex items-center gap-6 rounded-3xl p-5 ${isTied ? "animate-pop" : "animate-slide-up"}`}
              style={{ background: `${TEAMS[t].color}33`, animationDelay: isTied ? `${(3 - i) * 0.9}s` : enter }}
            >
              <span className="w-20 text-6xl font-extrabold">{st.rank[t]}°</span>
              <span className="w-56 rounded-2xl py-2 text-center text-4xl font-extrabold" style={{ background: TEAMS[t].color, color: TEAMS[t].ink }}>
                {TEAMS[t].name}
              </span>
              <span className="flex flex-1 items-baseline gap-4 tabular-nums">
                <span className="text-4xl font-extrabold">{fmtPoints(st.points[t])}</span>
                <span className={`font-mono text-2xl ${isTied ? "font-bold text-yellow" : "text-muted"}`}>⏱️ {fmtStopwatch(st.total[t])}</span>
              </span>
              <span className="rounded-full bg-black/30 px-6 py-2 text-4xl font-extrabold">🎯 {unresolved.has(t) ? "?" : dartsFor(i, teamSize(ctx.data.participants, t))}</span>
            </li>
          );
        })}
      </ol>
      {hasTie && !revealed && <p className="text-center text-4xl font-extrabold text-yellow animate-pulse">⚖️ Pari punti! Decide il tempo totale…</p>}
      <p className="text-center text-3xl text-muted">
        Il vantaggio è la soglia delle freccette nella caccia: ognuno tira una freccetta e la somma deve arrivare almeno alla vostra soglia, altrimenti si ritira un
        giro.
      </p>
    </div>
  );
}

function HuntRules() {
  useSfxOnMount(() => HUNT_RULES.forEach((_, i) => sfx.whoosh(i * 0.5)));
  return (
    <div className="flex w-full max-w-6xl flex-col gap-10">
      <h1 className="text-center text-6xl font-extrabold">📜 Le regole della caccia</h1>
      <ul className="flex flex-col gap-6">
        {HUNT_RULES.map((r, i) => (
          <li key={r.titolo} className="flex items-center gap-8 rounded-3xl bg-white/5 p-6 animate-slide-up" style={{ animationDelay: `${i * 0.5}s` }}>
            <span className="text-7xl">{r.icona}</span>
            <div className="flex flex-col gap-1">
              <span className="text-4xl font-extrabold">{r.titolo}</span>
              <span className="text-3xl text-muted">{r.testo}</span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ------------------------------- Caccia ------------------------------- */

function HuntLive({ ctx }: { ctx: Ctx }) {
  const { event, data } = ctx;
  const now = useServerNow(true, 1000);
  const total = HUNT_TOTAL_STEPS;
  return (
    <div className="grid w-full max-w-7xl grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-12">
      <div className="flex flex-col gap-8">
        <div className="flex items-baseline justify-between">
          <h1 className="text-6xl font-extrabold">🗺️ Caccia al tesoro</h1>
          {event.huntStartedAt && <span className="text-6xl font-extrabold tabular-nums">{fmtDuration((event.huntEndedAt ?? now) - event.huntStartedAt)}</span>}
        </div>
        {TEAM_IDS.map((t) => {
          const h = data.hunt.find((x) => x.teamId === t);
          const done = h ? (event.winnerTeam === t ? total : h.step) : 0;
          return (
            <HuntProgress key={t} teamId={t} done={done} total={total} big>
              {h && now < h.startAt && <span className="text-2xl text-muted">Parte tra {fmtDuration(h.startAt - now)}</span>}
            </HuntProgress>
          );
        })}
      </div>
      <Feed ctx={ctx} />
    </div>
  );
}

function Feed({ ctx }: { ctx: Ctx }) {
  const latest = ctx.data.feed.find((f) => f.at >= (ctx.event.huntStartedAt ?? 0))?.id ?? null;
  useSfxOnChange(latest, (_, next) => next && sfx.chime());
  return (
    <ul className="flex flex-col gap-3">
      {/* Solo le notizie della caccia: quelle delle sfide di prima qui non c'entrano. */}
      {ctx.data.feed
        .filter((f) => f.at >= (ctx.event.huntStartedAt ?? 0))
        .slice(0, 7)
        .map((f, i) => (
          <li
            key={f.id}
            className={`rounded-2xl px-5 py-3 animate-slide-up ${i === 0 ? "text-3xl font-bold" : "text-xl text-muted"}`}
            style={{ background: f.teamId ? `${TEAMS[f.teamId].color}${i === 0 ? "55" : "26"}` : "rgb(255 255 255 / 0.05)" }}
          >
            {f.text}
          </li>
        ))}
    </ul>
  );
}

/* ------------------------------- Finale ------------------------------- */

function Winner({ ctx }: { ctx: Ctx }) {
  const w = ctx.event.winnerTeam;
  useEffect(() => {
    if (!w) return;
    celebrate([TEAMS[w].color, "#ffffff", "#ffd23f"], 5000);
    sfx.cymbal();
    sfx.fanfare(0.2);
  }, [w]);
  if (!w) return <Notice emoji="🏁" title="La caccia è finita" />;
  const team = TEAMS[w];
  return (
    <div className="fixed inset-0 flex flex-col items-center justify-center gap-8 text-center" style={{ background: `radial-gradient(circle, ${team.color}, var(--color-night) 80%)` }}>
      <div className="text-[10rem] leading-none animate-wiggle">🏆</div>
      <p className="text-5xl font-bold">Il tesoro è stato trovato da…</p>
      <h1 className="text-[9rem] font-extrabold leading-none animate-pop">{team.article}!</h1>
      <ul className="flex max-w-6xl flex-wrap justify-center gap-6">
        {teamMembers(ctx.data.participants, w).map((p) => (
          <li key={p.key} className="flex flex-col items-center gap-2">
            <Avatar name={p.displayName} src={photo(ctx, p)} size={110} ring="#ffffff" />
            <span className="text-2xl font-bold">{p.displayName}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ----------------------------- Premiazione ----------------------------- */

function Awards({ ctx }: { ctx: Ctx }) {
  const [results, setResults] = useState<OutfitResults | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    getJson<OutfitResults>(`/api/outfit/results${ctx.screenKey ? `?k=${ctx.screenKey}` : ""}`)
      .then(setResults)
      .catch((e) => setError((e as Error).message));
  }, [ctx.screenKey]);
  if (error) return <Notice emoji="🔒" title="Classifica non disponibile">{error} — apri la TV dal link della regia.</Notice>;
  if (!results) return <Notice emoji="🥁" title="Calcolo i risultati…" />;
  const slides = outfitSlides(results);
  const step = Math.min(ctx.event.revealStep, slides.length - 1);
  return <AwardSlide key={step} slide={slides[step]} />;
}

function AwardSlide({ slide }: { slide: ReturnType<typeof outfitSlides>[number] }) {
  useSfxOnMount(() => sfx.whoosh());
  return (
    <div className="flex w-full flex-1 items-center justify-center animate-slide-up">
      <OutfitRevealSlide slide={slide} />
    </div>
  );
}

/* ------------------------------- Varie ------------------------------- */

/** I browser fanno partire i suoni solo dopo un tocco: si accendono qui, una volta, sul PC della TV. */
function SoundButton() {
  const on = useSoundOn();
  const volume = useVolume();
  return (
    <div className="absolute right-44 top-4 z-50 flex items-center gap-2">
      {on && (
        <label className="flex items-center gap-2 rounded-xl bg-white/5 px-3 py-2 text-sm text-muted opacity-40 hover:opacity-100">
          Volume
          <input
            type="range"
            min={0.05}
            max={MAX_VOLUME}
            step={0.05}
            value={volume}
            onChange={(e) => setVolume(Number(e.target.value))}
            onPointerUp={() => sfx.ding()}
            onKeyUp={() => sfx.ding()}
            className="w-32 accent-pink"
          />
          <span className="w-10 tabular-nums">{Math.round((volume / MAX_VOLUME) * 100)}%</span>
        </label>
      )}
      <button
        onClick={() => void setSoundOn(!on)}
        className={`rounded-xl px-3 py-2 text-sm hover:opacity-100 ${on ? "bg-white/5 text-muted opacity-40" : "bg-pink/20 text-ink opacity-80"}`}
      >
        {on ? "🔊 Suoni accesi" : "🔇 Attiva i suoni"}
      </button>
    </div>
  );
}

function FullscreenButton() {
  return (
    <button
      onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())}
      className="absolute right-4 top-4 z-50 rounded-xl bg-white/5 px-3 py-2 text-sm text-muted opacity-40 hover:opacity-100"
    >
      ⛶ Schermo intero
    </button>
  );
}
