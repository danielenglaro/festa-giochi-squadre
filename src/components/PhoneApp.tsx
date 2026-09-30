"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { JoinResponse } from "@/app/api/events/[slug]/join/route";
import { postJson } from "@/lib/client/api";
import { getMyVotes, getSavedName, saveMyVote, saveName } from "@/lib/client/session";
import { useEventData } from "@/lib/client/useEventData";
import { useNow } from "@/lib/client/useNow";
import { useResults } from "@/lib/client/useResults";
import { fmtScore, joinNames, scoreEmoji } from "@/lib/format";
import { nameKey } from "@/lib/names";
import { isJoined, matchParticipants } from "@/lib/participants";
import { buildRevealSlides } from "@/lib/results";
import { namesFor } from "@/lib/scoring";
import type { EventDoc, Participant, Performance } from "@/lib/types";
import { secondsLeft } from "@/lib/voting";
import { NeonTitle } from "./NeonTitle";
import { FinalRanking, StatList } from "./ResultsViews";
import { Button, Card, ErrorText, EventGate, Notice, Shell, Spinner } from "./ui";

interface Me {
  key: string;
  displayName: string;
}

export default function PhoneApp({ slug }: { slug: string }) {
  const data = useEventData(slug);
  const [joined, setMe] = useState<Me | null>(null);
  const [restoring, setRestoring] = useState(true);

  // Rientro automatico con il nome salvato in questo browser.
  useEffect(() => {
    const saved = getSavedName(slug);
    const restore = saved
      ? postJson<JoinResponse>(`/api/events/${slug}/join`, { name: saved, confirm: true })
          .then((r) => r.role === "participant" && setMe({ key: r.key, displayName: r.displayName }))
          .catch(() => saveName(slug, null))
      : Promise.resolve();
    restore.finally(() => setRestoring(false));
  }, [slug]);

  // Se il regista ci rimuove, torniamo alla schermata d'ingresso.
  const removed = !!joined && !data.loading && !data.participants.some((p) => p.key === joined.key);
  const me = removed ? null : joined;
  useEffect(() => {
    if (removed) saveName(slug, null);
  }, [removed, slug]);

  const logout = () => {
    saveName(slug, null);
    setMe(null);
  };

  return (
    <Shell>
      <EventGate {...data}>
        {data.event && (
          <>
            <header className="py-3">
              <NeonTitle title={data.event.title} edition={data.event.edition} emoji={data.event.settings.labels.emoji} />
            </header>
            {restoring ? (
              <Spinner label="Ti riconosco…" />
            ) : me ? (
              <>
                <div className="flex items-center justify-between rounded-2xl bg-white/5 px-4 py-2 text-sm">
                  <span>
                    Sei <b>{me.displayName}</b>
                  </span>
                  <button onClick={logout} className="text-muted underline">
                    Non sei tu?
                  </button>
                </div>
                <PartyView slug={slug} me={me} event={data.event} performances={data.performances} participants={data.participants} />
              </>
            ) : (
              <JoinForm slug={slug} event={data.event} participants={data.participants} onJoined={setMe} />
            )}
          </>
        )}
      </EventGate>
    </Shell>
  );
}

function JoinForm({
  slug,
  event,
  participants,
  onJoined,
}: {
  slug: string;
  event: EventDoc;
  participants: Participant[];
  onJoined: (me: Me) => void;
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [existing, setExisting] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const suggestions = matchParticipants(name, participants);
  const exactMatch = suggestions.some((p) => p.key === nameKey(name));

  const join = async (confirm: boolean, asName = name) => {
    setBusy(true);
    setError(null);
    try {
      const r = await postJson<JoinResponse>(`/api/events/${slug}/join`, { name: asName, confirm });
      if (r.role === "admin") return router.push(`/e/${slug}/admin`);
      if (r.role === "exists") return setExisting(r.displayName);
      saveName(slug, r.displayName);
      onJoined({ key: r.key, displayName: r.displayName });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (existing) {
    return (
      <Card className="animate-pop text-center">
        <div className="text-5xl">🤔</div>
        <h2 className="mt-2 text-2xl font-extrabold">Sei già {existing}?</h2>
        <p className="mt-1 text-muted">Questo nome è già in gara. Se sei tu (magari hai cambiato telefono) rientra pure.</p>
        <div className="mt-4 flex flex-col gap-2">
          <Button onClick={() => join(true)} disabled={busy}>
            Sì, sono io: rientra
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              setExisting(null);
              setName("");
            }}
          >
            No, sono un altro: cambio nome
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <Card className="animate-slide-up">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (nameKey(name).length >= 2) join(false);
        }}
        className="flex flex-col gap-3"
      >
        <label htmlFor="name" className="text-xl font-bold">
          Come ti chiami?
        </label>
        <p className="-mt-2 text-sm text-muted">{event.subtitle ?? "Entra e preparati a votare!"}</p>
        <input
          id="name"
          autoFocus
          autoComplete="given-name"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setError(null);
          }}
          maxLength={30}
          placeholder="Inizia a scrivere il tuo nome…"
          className="rounded-2xl border border-line bg-night px-4 py-4 text-xl outline-none focus:border-pink"
        />
        {suggestions.length > 0 && !exactMatch && (
          <ul className="-mt-1 flex flex-col gap-1" aria-label="Nomi in lista">
            {suggestions.map((p) => (
              <li key={p.key}>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setName(p.displayName);
                    join(false, p.displayName);
                  }}
                  className="flex w-full items-center justify-between rounded-2xl bg-night-2 px-4 py-3 text-left text-lg font-bold hover:bg-white/10"
                >
                  {p.displayName}
                  <span className="text-sm font-normal text-muted">{isJoined(p) ? "già entrato" : "sono io 👉"}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {event.joinLocked && nameKey(name).length >= 2 && suggestions.length === 0 && (
          <p className="text-sm text-muted">Non trovo questo nome nella lista 🤔 Prova a scriverlo diversamente o chiedi al regista.</p>
        )}
        <ErrorText>{error}</ErrorText>
        <Button type="submit" disabled={busy || nameKey(name).length < 2} className="py-4 text-lg">
          {busy ? "Un attimo…" : "Entra nella festa 🎉"}
        </Button>
      </form>
    </Card>
  );
}

function PartyView({
  slug,
  me,
  event,
  performances,
  participants,
}: {
  slug: string;
  me: Me;
  event: EventDoc;
  performances: Performance[];
  participants: Participant[];
}) {
  const L = event.settings.labels;
  const current = performances.find((p) => p.id === event.currentPerformanceId) ?? null;
  const revealing = event.status === "revealing";
  const { results } = useResults(slug, revealing || event.status === "finished");
  const lastSlide = results ? buildRevealSlides(results).length - 1 : Infinity;

  if (event.status === "lobby") {
    return (
      <Notice emoji="🥳" title={`Ciao ${me.displayName}!`}>
        La gara sta per iniziare. Siete già in <b className="text-ink">{participants.filter(isJoined).length}</b>. Tieni il telefono a portata di mano!
      </Notice>
    );
  }

  if (event.status === "finished" || (revealing && event.revealStep < lastSlide)) {
    return (
      <Notice emoji="📺" title="Guarda lo schermo!">
        Le votazioni sono chiuse: il verdetto sta per essere svelato sulla TV. Rullo di tamburi… 🥁
      </Notice>
    );
  }

  if (revealing && results) {
    return (
      <div className="flex flex-col gap-4 animate-slide-up">
        <FinalRanking items={results.performances} event={event} compact />
        <StatList stats={results.stats} />
      </div>
    );
  }

  if (current?.status === "pending") {
    const names = joinNames(namesFor(current.performerKeys, participants));
    if (current.performerKeys.includes(me.key)) {
      return (
        <Notice emoji={L.emoji} title="Tocca a te!">
          Buona {L.performance}! Alla fine gli altri ti votano.
        </Notice>
      );
    }
    return (
      <Card className="animate-pop text-center">
        <p className="text-sm uppercase tracking-widest text-muted">{L.emoji} Ora sul palco</p>
        <h2 className="mt-1 text-4xl font-extrabold leading-tight">{names}</h2>
        {current.title && <p className="mt-1 text-xl text-cyan">“{current.title}”</p>}
        <div className="my-6 text-6xl animate-wiggle">🎶</div>
        <p className="text-muted">Goditi l&apos;{L.performance}: il voto si apre alla fine. Tieni il telefono a portata di mano!</p>
      </Card>
    );
  }

  if (current?.status === "open") {
    const names = joinNames(namesFor(current.performerKeys, participants));
    if (current.performerKeys.includes(me.key)) {
      return (
        <Notice emoji={L.emoji} title="Tocca a te!">
          Goditi il momento: gli altri ti stanno votando. Tu non puoi votare te stesso 😉
        </Notice>
      );
    }
    return <VotePad key={current.id} slug={slug} me={me} event={event} performance={current} performerNames={names} />;
  }

  const upcoming = performances.filter((p) => p.status === "pending" && p.id !== current?.id).slice(0, 3);
  return (
    <div className="flex flex-col gap-4">
      {current?.status === "closed" ? (
        <Notice emoji="⏳" title="Votazione chiusa">
          {current.revealedAvg != null ? (
            <>
              {joinNames(namesFor(current.performerKeys, participants))}{" "}
              {current.performerKeys.length > 1 ? "hanno" : "ha"} preso{" "}
              <b className="text-2xl text-yellow">{fmtScore(current.revealedAvg)}</b>
            </>
          ) : (
            <>Il voto resta segreto fino alla fine 🤫</>
          )}
        </Notice>
      ) : (
        <Notice emoji="🎶" title={`In attesa della prossima ${L.performance}`} />
      )}
      {upcoming.length > 0 && (
        <Card>
          <h3 className="mb-2 text-sm uppercase tracking-widest text-muted">Prossimi sul palco</h3>
          <ol className="flex flex-col gap-2">
            {upcoming.map((p) => (
              <li key={p.id} className="flex items-baseline justify-between gap-2">
                <span className="font-bold">{joinNames(namesFor(p.performerKeys, participants))}</span>
                {p.title && <span className="truncate text-sm text-muted">{p.title}</span>}
              </li>
            ))}
          </ol>
        </Card>
      )}
    </div>
  );
}

function VotePad({
  slug,
  me,
  event,
  performance,
  performerNames,
}: {
  slug: string;
  me: Me;
  event: EventDoc;
  performance: Performance;
  performerNames: string;
}) {
  const [sent, setSent] = useState<number | null>(() => getMyVotes(slug)[performance.id] ?? null);
  const [pending, setPending] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const scores = useMemo(
    () => Array.from({ length: event.scoreMax - event.scoreMin + 1 }, (_, i) => event.scoreMin + i),
    [event.scoreMin, event.scoreMax],
  );
  const shown = pending ?? sent;
  const now = useNow(!!performance.closesAt);
  const left = secondsLeft(performance, now);
  const expired = left === 0;

  // Il regista ha chiuso il voto: parte il conto alla rovescia, una vibrazione per avvisare.
  useEffect(() => {
    if (performance.closesAt) navigator.vibrate?.([80, 60, 80]);
  }, [performance.closesAt]);

  const vote = async (score: number) => {
    navigator.vibrate?.(score === event.scoreMax ? [30, 40, 30] : 20);
    setPending(score);
    setError(null);
    try {
      await postJson(`/api/events/${slug}/vote`, { name: me.displayName, performanceId: performance.id, score });
      saveMyVote(slug, performance.id, score);
      setSent(score);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setPending(null);
    }
  };

  return (
    <Card className="animate-pop">
      <p className="text-center text-sm uppercase tracking-widest text-yellow">🗳️ Vota adesso</p>
      <h2 className="text-center text-3xl font-extrabold leading-tight">{performerNames}</h2>
      {performance.title && <p className="text-center text-lg text-cyan">“{performance.title}”</p>}

      <div className="my-4 flex h-24 items-center justify-center text-7xl" aria-live="polite">
        {shown != null ? (
          <span key={shown} className="animate-pop">
            {scoreEmoji(shown, event.scoreMin, event.scoreMax)}
          </span>
        ) : (
          <span className="text-5xl opacity-60 animate-wiggle">🤔</span>
        )}
      </div>

      {left !== null && (
        <div
          role="status"
          className={`mb-3 rounded-2xl px-4 py-3 text-center text-2xl font-extrabold ${
            expired ? "bg-white/10 text-muted" : "bg-yellow text-night animate-countdown"
          }`}
        >
          {expired ? "⏱️ Tempo scaduto" : sent == null ? `⏳ Sbrigati a votare! ${left}s` : `⏳ Si chiude tra ${left}s`}
        </div>
      )}

      <div className="grid grid-cols-5 gap-2">
        {scores.map((s) => (
          <button
            key={s}
            onClick={() => vote(s)}
            disabled={pending !== null || expired}
            aria-pressed={shown === s}
            className={`aspect-square rounded-2xl text-2xl font-extrabold transition active:scale-90 ${
              shown === s
                ? "bg-yellow text-night scale-105 shadow-lg shadow-yellow/30"
                : "bg-night-2 border border-line hover:border-pink"
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      <div className="mt-4 min-h-12 text-center">
        <ErrorText>{error}</ErrorText>
        {!error && sent != null && pending === null && (
          <p className="text-green">
            ✓ Hai votato <b>{sent}</b>. Puoi cambiarlo finché la votazione è aperta.
          </p>
        )}
        {!error && sent == null && pending === null && <p className="text-muted">Tocca un numero per votare</p>}
        {pending !== null && <p className="text-muted">Invio…</p>}
      </div>
    </Card>
  );
}
