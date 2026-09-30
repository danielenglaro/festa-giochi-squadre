"use client";

import { QRCodeSVG } from "qrcode.react";
import { useSyncExternalStore } from "react";
import { useEventData } from "@/lib/client/useEventData";
import { useCountdown } from "@/lib/client/useCountdown";
import { useResults } from "@/lib/client/useResults";
import { fmtScore, joinNames } from "@/lib/format";
import { buildRevealSlides } from "@/lib/results";
import { eligibleVoters, isJoined } from "@/lib/participants";
import { namesFor } from "@/lib/scoring";
import type { EventDoc, Participant, Performance } from "@/lib/types";
import { NeonTitle } from "./NeonTitle";
import { RevealSlideView } from "./RevealView";
import { EventGate, Notice } from "./ui";

const noSubscribe = () => () => {};

/** URL d'ingresso per il QR: dipende dal dominio su cui gira l'app, noto solo nel browser. */
function useJoinUrl(slug: string) {
  return useSyncExternalStore(noSubscribe, () => `${window.location.origin}/e/${slug}`, () => "");
}

export default function ScreenApp({ slug }: { slug: string }) {
  const data = useEventData(slug);
  const joinUrl = useJoinUrl(slug);
  const event = data.event;
  const revealing = event?.status === "revealing";
  const { results } = useResults(slug, revealing);
  const slides = results ? buildRevealSlides(results) : null;

  return (
    <main className="relative flex min-h-screen flex-1 flex-col items-center justify-center overflow-hidden p-10">
      <FullscreenButton />
      <EventGate {...data}>
        {event &&
          (revealing ? (
            slides ? (
              <div key={event.revealStep} className="flex w-full flex-1 items-center justify-center animate-slide-up">
                <RevealSlideView slide={slides[Math.min(event.revealStep, slides.length - 1)]} event={event} />
              </div>
            ) : (
              <Notice emoji="🥁" title="Calcolo i risultati…" />
            )
          ) : (
            <LiveView slug={slug} event={event} performances={data.performances} participants={data.participants} joinUrl={joinUrl} />
          ))}
      </EventGate>
    </main>
  );
}

function LiveView({
  slug,
  event,
  performances,
  participants,
  joinUrl,
}: {
  slug: string;
  event: EventDoc;
  performances: Performance[];
  participants: Participant[];
  joinUrl: string;
}) {
  const L = event.settings.labels;
  const current = performances.find((p) => p.id === event.currentPerformanceId) ?? null;
  // La TV è sempre accesa: allo scadere del conto alla rovescia fa chiudere il voto anche senza il regista.
  useCountdown(slug, current);
  const next = performances.find((p) => p.status === "pending" && p.id !== event.currentPerformanceId);

  if (event.status === "finished") {
    return (
      <div className="text-center">
        <div className="text-[9rem] animate-wiggle">🥁</div>
        <h1 className="text-7xl font-extrabold">Gara finita!</h1>
        <p className="mt-4 text-4xl text-muted">Tra poco il verdetto…</p>
      </div>
    );
  }

  if (current?.status === "pending") {
    return (
      <>
        <CornerQr url={joinUrl} />
        <div className="flex w-full max-w-5xl flex-col items-center gap-8 text-center">
          <p className="text-3xl font-bold uppercase tracking-[0.3em] text-pink">{L.emoji} Ora sul palco</p>
          <h1 key={current.id} className="text-9xl font-extrabold leading-tight animate-pop">
            {joinNames(namesFor(current.performerKeys, participants))}
          </h1>
          {current.title && <p className="text-6xl text-cyan animate-slide-up">“{current.title}”</p>}
          <p className="mt-6 text-3xl text-muted">Il voto si apre alla fine dell&apos;{L.performance} 🎶</p>
        </div>
      </>
    );
  }

  if (current?.status === "open") {
    const eligible = eligibleVoters(current.performerKeys, participants);
    const pct = eligible ? Math.min(100, (current.voteCount / eligible) * 100) : 0;
    return (
      <>
        <CornerQr url={joinUrl} />
        <div className="flex w-full max-w-5xl flex-col items-center gap-8 text-center">
          <p className="text-3xl font-bold uppercase tracking-[0.3em] text-yellow animate-pop">🗳️ Votate adesso!</p>
          <h1 className="text-8xl font-extrabold leading-tight">
            {joinNames(namesFor(current.performerKeys, participants))}
          </h1>
          {current.title && <p className="text-5xl text-cyan">“{current.title}”</p>}
          <div className="mt-6 w-full max-w-3xl">
            <div className="h-8 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-gradient-to-r from-pink to-yellow transition-all duration-700" style={{ width: `${pct}%` }} />
            </div>
            <p className="mt-3 text-3xl text-muted">
              <b className="text-ink tabular-nums">{current.voteCount}</b> su {eligible} hanno votato
              {current.voteCount >= eligible && eligible > 0 && " · tutti! 🎉"}
            </p>
          </div>
        </div>
      </>
    );
  }

  if (current?.status === "closed") {
    return (
      <>
        <CornerQr url={joinUrl} />
        <div className="flex flex-col items-center gap-6 text-center">
          <p className="text-3xl uppercase tracking-widest text-muted">Votazione chiusa</p>
          <h1 className="text-7xl font-extrabold">{joinNames(namesFor(current.performerKeys, participants))}</h1>
          {current.revealedAvg != null ? (
            <p className="text-[9rem] font-extrabold leading-none text-yellow animate-pop tabular-nums">{fmtScore(current.revealedAvg)}</p>
          ) : (
            <p className="text-4xl text-muted">Il punteggio resta segreto fino alla fine 🤫</p>
          )}
          {next && (
            <p className="mt-8 text-3xl text-muted">
              Prossimo: <b className="text-ink">{joinNames(namesFor(next.performerKeys, participants))}</b>
            </p>
          )}
        </div>
      </>
    );
  }

  // Lobby (o gara avviata senza esibizione in corso): QR grande e chi è entrato.
  return (
    <div className="grid w-full max-w-6xl items-center gap-12 md:grid-cols-[auto_1fr]">
      <div className="flex flex-col items-center gap-4">
        <div className="rounded-3xl bg-white p-5 shadow-2xl shadow-pink/30 animate-glow">
          {joinUrl && <QRCodeSVG value={joinUrl} size={320} />}
        </div>
        <p className="text-2xl text-muted">Inquadra e vota!</p>
        <p className="text-lg text-muted break-all">{joinUrl.replace(/^https?:\/\//, "")}</p>
      </div>
      <div className="flex flex-col items-center gap-6 text-center">
        <NeonTitle title={event.title} edition={event.edition} emoji={L.emoji} size="xl" />
        {next && event.status === "running" && (
          <p className="text-3xl text-muted">
            Prossimo sul palco: <b className="text-ink">{joinNames(namesFor(next.performerKeys, participants))}</b>
          </p>
        )}
        <div>
          <p className="mb-3 text-2xl text-muted">
            Entrati: <b className="text-ink tabular-nums">{participants.filter(isJoined).length}</b>
            {participants.some((p) => !isJoined(p)) && <> su {participants.length}</>}
          </p>
          <ul className="flex flex-wrap justify-center gap-3">
            {participants.map((p) =>
              isJoined(p) ? (
                <li key={p.key} className="rounded-full bg-card px-5 py-2 text-2xl font-bold animate-pop">
                  {p.displayName}
                </li>
              ) : (
                <li key={p.key} className="rounded-full border border-dashed border-line px-5 py-2 text-2xl text-muted">
                  {p.displayName}
                </li>
              ),
            )}
          </ul>
        </div>
      </div>
    </div>
  );
}

function CornerQr({ url }: { url: string }) {
  if (!url) return null;
  return (
    <div className="absolute bottom-6 right-6 flex flex-col items-center gap-1 opacity-80">
      <div className="rounded-xl bg-white p-2">
        <QRCodeSVG value={url} size={96} />
      </div>
      <span className="text-sm text-muted">Entra anche tu</span>
    </div>
  );
}

function FullscreenButton() {
  return (
    <button
      onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())}
      className="absolute right-4 top-4 rounded-xl bg-white/5 px-3 py-2 text-sm text-muted opacity-40 hover:opacity-100"
    >
      ⛶ Schermo intero
    </button>
  );
}
