"use client";

import { QRCodeSVG } from "qrcode.react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { CHALLENGES, DUEL } from "@/config/challenges";
import { REFERENCE_PLAYERS, TEAM_IDS, TEAMS } from "@/config/teams";
import { getJson } from "@/lib/client/api";
import { photoUrlFor } from "@/lib/client/photos";
import { useEventData, type EventData } from "@/lib/client/useEventData";
import { useServerOffset } from "@/lib/client/useServerClock";
import { useNow } from "@/lib/client/useNow";
import { fmtPoints, fmtStopwatch } from "@/lib/format";
import { outfitSlides } from "@/lib/outfitSlides";
import { teamMembers } from "@/lib/participants";
import {
  CHALLENGE_POINTS,
  MAX_CHALLENGE_POINTS,
  challengeComplete,
  challengeTimes,
  rankTeams,
  runGoAt,
  scaledNote,
  scalingOn,
  standings,
  teamTime,
} from "@/lib/ranking";
import type { OutfitResults } from "@/lib/server/outfit";
import { outfitOn, type EventDoc, type Participant } from "@/lib/types";
import { celebrate } from "./celebrate";
import { MAX_VOLUME, setSoundOn, setVolume, sfx, useSfxOnChange, useSfxOnMount, useSoundOn, useTicking, useVolume } from "./screen/sound";
import { NeonTitle } from "./NeonTitle";
import { Avatar, RunClock, TeamBars } from "./party";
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
  switch (ctx.event.phase) {
    case "arrivi":
      return <Arrivals ctx={ctx} />;
    case "outfit":
      return <OutfitLive ctx={ctx} />;
    case "squadre":
      return <Teams ctx={ctx} />;
    case "sfide":
      return <ChallengesLive ctx={ctx} />;
    case "classifica":
      return <FinalStandings ctx={ctx} />;
    case "premiazione":
      return <Awards ctx={ctx} />;
  }
}

const photo = (ctx: Ctx, p: Participant) => photoUrlFor(p, ctx.screenKey);

/* ------------------------------- Arrivi ------------------------------- */

/** Senza gara dei costumi nessuno deve entrare dal telefono: al posto del QR, la faccia del festeggiato e il titolo. */
function Welcome({ ctx }: { ctx: Ctx }) {
  return (
    <div className="fixed inset-0 flex items-center justify-center overflow-hidden bg-night">
      {/* eslint-disable-next-line @next/next/no-img-element -- foto fissa a tutto schermo */}
      <img src="/francesco.jpg" alt="" className="absolute inset-0 h-full w-full object-cover opacity-75" style={{ objectPosition: "50% 65%" }} />
      <div className="absolute inset-0 bg-gradient-to-b from-night/70 via-transparent to-night/70" />
      <div className="relative animate-pop">
        <NeonTitle title={ctx.event.title} edition={ctx.event.edition} size="xl" />
      </div>
    </div>
  );
}

function Arrivals({ ctx }: { ctx: Ctx }) {
  if (!outfitOn(ctx.event)) return <Welcome ctx={ctx} />;
  return <ArrivalsWall ctx={ctx} />;
}

function ArrivalsWall({ ctx }: { ctx: Ctx }) {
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

/* ----------------------------- Minigiochi ----------------------------- */

function ChallengesLive({ ctx }: { ctx: Ctx }) {
  const { event, data } = ctx;
  const ch = CHALLENGES.find((c) => c.id === event.currentChallengeId);
  const state = data.challenges.find((c) => c.id === ch?.id);
  const run = data.challenges.find((c) => c.run)?.run ?? null;
  const offset = useServerOffset();
  const now = useNow(!!run, 100) + offset;
  const st = standings(event, data.challenges, now);
  const savedTimes = data.challenges.reduce((n, c) => n + Object.keys(c.times).length, 0);
  useSfxOnChange(ch?.id ?? null, () => sfx.whoosh());
  // Via: trombetta, poi ticchettio finché gioca; Stop (tempo salvato): campanella.
  // A ogni Via (e Riprendi): il 3-2-1 registrato col VIA a tempo col cronometro, poi il ticchettio finché gioca.
  useSfxOnChange(run ? `${run.teamId}-${runGoAt(run)}` : null, (_, next) => {
    if (!next || !run) return;
    sfx.countdown((runGoAt(run) - (Date.now() + offset)) / 1000);
  });
  useTicking(!!run && now >= runGoAt(run));
  useSfxOnChange(savedTimes, (a, b) => b > a && sfx.stop());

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
          <p className="font-mono text-[11rem] font-extrabold leading-none tabular-nums">
            <RunClock now={now} run={run} />
          </p>
        </div>
        <div className="flex flex-col gap-3">
          <p className="text-2xl font-bold text-muted">Tempi di questo gioco</p>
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

  const complete = challengeComplete(state);
  return (
    <div className="grid w-full max-w-7xl grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-10">
      <div className="flex flex-col gap-6">
        {ch && state && (
          <div key={ch.id} className="flex flex-col gap-4 animate-slide-up">
            <p className="text-2xl font-bold uppercase tracking-widest text-muted">
              Gioco {CHALLENGES.indexOf(ch) + 1} di {CHALLENGES.length} · {complete ? "finito" : "una squadra alla volta"}
            </p>
            <h1 className="text-7xl font-extrabold">
              {ch.emoji} {ch.title}
            </h1>
            {!complete && (
              <>
                <p className="text-3xl text-muted">{ch.description}</p>
                {scalingOn(state) && <p className="text-2xl text-muted">⚖️ Per le squadre più o meno numerose il tempo si riporta a {REFERENCE_PLAYERS} giocatori.</p>}
                {/* Video che spiega il gioco: gira in loop, senza audio, finché non hanno giocato tutti. */}
                {ch.video && <video key={ch.video} src={ch.video} autoPlay loop muted playsInline className="max-h-[45vh] w-full rounded-3xl bg-black object-contain" />}
              </>
            )}
          </div>
        )}
        {(!ch || !state || complete) && (
          <TeamBars values={st.points} order={st.order} big format={fmtPoints} max={MAX_CHALLENGE_POINTS} pending={st.notStarted} caption="🏅 Punti: 4 al più veloce di ogni gioco, poi 3, 2, 1" />
        )}
      </div>
      <TimesTable ctx={ctx} />
    </div>
  );
}

/** Tempi di ogni gioco (righe) per squadra (colonne), coi punti presi; in alto i punti totali. */
function TimesTable({ ctx }: { ctx: Ctx }) {
  const st = standings(ctx.event, ctx.data.challenges);
  return (
    <table className="w-full self-start text-center">
      <thead>
        <tr>
          <th />
          {TEAM_IDS.map((t) => (
            <th key={t} className="px-1 pb-2">
              <span className="block rounded-xl py-1 text-xl font-extrabold" style={{ background: TEAMS[t].color, color: TEAMS[t].ink }}>
                {TEAMS[t].name}
              </span>
              <span className="block pt-1 text-2xl font-extrabold tabular-nums">{fmtPoints(st.points[t])}</span>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {CHALLENGES.map((c) => {
          const doc = ctx.data.challenges.find((x) => x.id === c.id);
          const pos = challengeComplete(doc) ? rankTeams(challengeTimes(doc), "asc").rank : null;
          const current = c.id === ctx.event.currentChallengeId;
          return (
            <tr key={c.id} className={`border-t border-line ${current ? "bg-yellow/10" : ""}`}>
              <td className={`py-1 pr-2 text-left text-2xl ${current ? "" : "opacity-70"}`} title={c.title}>
                {c.emoji}
              </td>
              {TEAM_IDS.map((t) => {
                const time = teamTime(doc, t);
                return (
                  <td key={t} className="whitespace-nowrap font-mono text-base tabular-nums text-muted">
                    {time ? fmtStopwatch(time.ms) : "–"}
                    {pos && <span className="ml-1 font-sans font-bold text-ink">+{CHALLENGE_POINTS[pos[t] - 1]}</span>}
                  </td>
                );
              })}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/* ------------------------------ Classifica ------------------------------ */

/**
 * Classifica finale dei minigiochi: le righe entrano dal 4° al 1°. A pari punti si fa il duello del bottle flip:
 * la TV lo annuncia e aspetta che la regia segni chi ha vinto. Poi festa coi colori della vincitrice.
 */
function FinalStandings({ ctx }: { ctx: Ctx }) {
  const st = standings(ctx.event, ctx.data.challenges);
  const dueling = new Set(st.ties.flat());
  const done = st.ties.length === 0;
  const winner = done ? st.order[0] : null;
  const key = st.order.join();
  /** Classifica (ordine) già festeggiata: corona, coriandoli e foto della squadra vincitrice. */
  const [celebrated, setCelebrated] = useState<string | null>(null);
  const party = done && celebrated === key;
  useSfxOnMount(() => {
    st.order.forEach((_, i) => sfx.pop((3 - i) * 0.6));
    if (!done) sfx.drumroll(2, 1.9);
  });
  useEffect(() => {
    if (!done) return;
    const id = setTimeout(() => {
      setCelebrated(key);
      if (winner) celebrate([TEAMS[winner].color, "#ffffff", "#ffd23f"], 5000);
      sfx.cymbal();
      sfx.fanfare(0.15);
    }, 2400);
    return () => clearTimeout(id);
  }, [done, key, winner]);

  return (
    <div className="flex w-full max-w-6xl flex-col gap-8">
      <h1 className="text-center text-6xl font-extrabold">🏆 Classifica finale dei minigiochi</h1>
      <ol className="flex flex-col gap-4">
        {st.order.map((t, i) => (
          <li
            key={t}
            className={`flex items-center gap-6 rounded-3xl p-5 animate-slide-up ${dueling.has(t) ? "ring-4 ring-yellow" : ""}`}
            style={{ background: `${TEAMS[t].color}33`, animationDelay: `${(3 - i) * 0.6}s` }}
          >
            <span className="w-20 text-6xl font-extrabold">{st.rank[t]}°</span>
            <span className="w-56 rounded-2xl py-2 text-center text-4xl font-extrabold" style={{ background: TEAMS[t].color, color: TEAMS[t].ink }}>
              {TEAMS[t].name}
            </span>
            <span className="flex-1 text-4xl font-extrabold tabular-nums">{fmtPoints(st.points[t])}</span>
            {dueling.has(t) ? (
              <span className="text-4xl font-extrabold text-yellow animate-wiggle">{DUEL.emoji} spareggio</span>
            ) : (
              st.rank[t] === 1 && party && <span className="text-6xl animate-wiggle">👑</span>
            )}
          </li>
        ))}
      </ol>
      {!done && (
        <div className="flex flex-col items-center gap-3 rounded-3xl border-4 border-yellow bg-yellow/10 p-6 text-center animate-pop">
          <p className="text-5xl font-extrabold">
            {DUEL.emoji} {DUEL.title}!
          </p>
          {st.ties.map((g) => (
            <p key={g.join()} className="text-4xl font-extrabold">
              {g.map((t, i) => (
                <span key={t}>
                  {i > 0 && <span className="text-muted"> contro </span>}
                  <span style={{ color: TEAMS[t].color }}>{TEAMS[t].name}</span>
                </span>
              ))}
            </p>
          ))}
          <div className="flex w-full items-center gap-6 text-left">
            <video src={DUEL.video} autoPlay loop muted playsInline className="max-h-[30vh] w-1/2 rounded-2xl bg-black object-contain" />
            <p className="flex-1 text-2xl text-muted">{DUEL.description}</p>
          </div>
        </div>
      )}
      {winner && party && (
        <ul className="flex flex-wrap justify-center gap-4 animate-slide-up">
          {teamMembers(ctx.data.participants, winner).map((p) => (
            <li key={p.key} className="flex flex-col items-center gap-1">
              <Avatar name={p.displayName} src={photo(ctx, p)} size={90} ring={TEAMS[winner].color} />
              <span className="text-xl font-bold">{p.displayName}</span>
            </li>
          ))}
        </ul>
      )}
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
            step={0.01}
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
