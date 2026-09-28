"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { AdminAction } from "@/app/api/events/[slug]/admin/route";
import { postJson } from "@/lib/client/api";
import { useEventData } from "@/lib/client/useEventData";
import { useResults } from "@/lib/client/useResults";
import { joinNames } from "@/lib/format";
import { buildRevealSlides, type RevealSlide } from "@/lib/results";
import { namesFor } from "@/lib/scoring";
import type { EventDoc, Participant, Performance } from "@/lib/types";
import { FinalRanking, StatList } from "./ResultsViews";
import { Button, Card, ErrorText, EventGate, Notice, Shell, Spinner } from "./ui";

const STATUS_LABEL: Record<EventDoc["status"], string> = {
  lobby: "🟡 In attesa di iniziare",
  running: "🟢 Gara in corso",
  finished: "🏁 Gara finita",
  revealing: "🎬 Reveal in corso",
};

function useAdminActions(slug: string) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const act = async (body: AdminAction) => {
    setBusy(true);
    setError(null);
    try {
      await postJson(`/api/events/${slug}/admin`, body);
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { act, busy, error };
}

export default function AdminApp({ slug }: { slug: string }) {
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const data = useEventData(slug);
  const actions = useAdminActions(slug);

  useEffect(() => {
    fetch(`/api/events/${slug}/admin`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setIsAdmin(!!d.admin))
      .catch(() => setIsAdmin(false));
  }, [slug]);

  if (isAdmin === null) return <Spinner />;
  if (!isAdmin) {
    return (
      <Shell>
        <Notice emoji="🔒" title="Area del regista">
          Vai alla <Link href={`/e/${slug}`} className="text-pink underline">pagina d&apos;ingresso</Link> e scrivi il nome segreto al posto del tuo nome.
        </Notice>
      </Shell>
    );
  }

  return (
    <Shell wide>
      <EventGate {...data}>
        {data.event && (
          <>
            <header className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm uppercase tracking-widest text-muted">🎬 Regia</p>
                <h1 className="text-3xl font-extrabold">{data.event.title}</h1>
                <p className="text-muted">{STATUS_LABEL[data.event.status]}</p>
              </div>
              <nav className="flex flex-wrap gap-2 text-sm">
                <a href={`/e/${slug}/screen`} target="_blank" className="rounded-xl bg-white/5 px-3 py-2 hover:bg-white/10">📺 Apri schermo TV</a>
                <a href={`/e/${slug}`} target="_blank" className="rounded-xl bg-white/5 px-3 py-2 hover:bg-white/10">📱 Pagina partecipanti</a>
                <button
                  onClick={async () => (await actions.act({ action: "logout" })) && setIsAdmin(false)}
                  className="rounded-xl bg-white/5 px-3 py-2 text-muted hover:bg-white/10"
                >
                  Esci
                </button>
              </nav>
            </header>
            <ErrorText>{actions.error}</ErrorText>
            <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
              <div className="flex flex-col gap-4">
                <OnAir event={data.event} performances={data.performances} participants={data.participants} {...actions} />
                <Performances event={data.event} performances={data.performances} participants={data.participants} {...actions} />
                <AddPerformance event={data.event} participants={data.participants} {...actions} />
              </div>
              <div className="flex flex-col gap-4">
                <Finale slug={slug} event={data.event} performances={data.performances} {...actions} />
                <People event={data.event} performances={data.performances} participants={data.participants} {...actions} />
              </div>
            </div>
          </>
        )}
      </EventGate>
    </Shell>
  );
}

type Actions = ReturnType<typeof useAdminActions>;

function OnAir({ event, performances, participants, act, busy }: { event: EventDoc; performances: Performance[]; participants: Participant[] } & Actions) {
  const current = performances.find((p) => p.id === event.currentPerformanceId);
  const next = performances.find((p) => p.status === "pending");
  if (event.status === "finished" || event.status === "revealing") return null;

  const open = current?.status === "open" ? current : null;
  const eligible = open ? participants.filter((p) => !open.performerKeys.includes(p.key)).length : 0;

  return (
    <Card className={open ? "border-pink animate-glow" : ""}>
      <h2 className="mb-3 text-sm uppercase tracking-widest text-muted">In onda</h2>
      {open ? (
        <div className="flex flex-col gap-3">
          <p className="text-2xl font-extrabold">
            {joinNames(namesFor(open.performerKeys, participants))}
            {open.title && <span className="ml-2 text-lg font-normal text-cyan">“{open.title}”</span>}
          </p>
          <p className="text-lg">
            Voti: <b className="tabular-nums">{open.voteCount}</b> / {eligible}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => act({ action: "closeVoting" })} disabled={busy}>⏹ Chiudi votazione</Button>
            {next && (
              <Button variant="secondary" onClick={() => act({ action: "openVoting", id: next.id })} disabled={busy}>
                ⏭ Chiudi e apri la prossima ({joinNames(namesFor(next.performerKeys, participants))})
              </Button>
            )}
          </div>
        </div>
      ) : next ? (
        <div className="flex flex-col gap-3">
          <p className="text-muted">Nessuna votazione aperta. Prossima in scaletta:</p>
          <p className="text-2xl font-extrabold">
            {joinNames(namesFor(next.performerKeys, participants))}
            {next.title && <span className="ml-2 text-lg font-normal text-cyan">“{next.title}”</span>}
          </p>
          <Button onClick={() => act({ action: "openVoting", id: next.id })} disabled={busy} className="py-4 text-lg">
            ▶️ Apri il voto
          </Button>
        </div>
      ) : (
        <p className="text-muted">
          {performances.length ? "Scaletta terminata! Quando vuoi, chiudi la gara dal riquadro Finale." : "Aggiungi la prima esibizione qui sotto 👇"}
        </p>
      )}
    </Card>
  );
}

const PERF_STATUS: Record<Performance["status"], string> = { pending: "in scaletta", open: "🔴 voto aperto", closed: "✓ votata" };

function Performances({ event, performances, participants, act, busy }: { event: EventDoc; performances: Performance[]; participants: Participant[] } & Actions) {
  const L = event.settings.labels;
  const locked = event.status === "finished" || event.status === "revealing";
  return (
    <Card>
      <h2 className="mb-3 text-sm uppercase tracking-widest text-muted">
        Scaletta · {performances.length} {L.performances}
      </h2>
      {performances.length === 0 && <p className="text-muted">Ancora vuota.</p>}
      <ol className="flex flex-col gap-2">
        {performances.map((p, i) => (
          <li key={p.id} className={`flex flex-wrap items-center gap-2 rounded-2xl px-3 py-2 ${p.status === "open" ? "bg-pink/15" : "bg-white/5"}`}>
            <span className="w-6 text-muted tabular-nums">{i + 1}.</span>
            <span className="min-w-0 flex-1">
              <span className="block font-bold">{joinNames(namesFor(p.performerKeys, participants))}</span>
              <span className="block text-sm text-muted">
                {p.title || "—"} · {PERF_STATUS[p.status]}
                {p.status !== "pending" && ` · ${p.voteCount} ${p.voteCount === 1 ? "voto" : "voti"}`}
              </span>
            </span>
            <span className="flex gap-1">
              {!locked && p.status !== "open" && (
                <Button variant="ghost" className="px-3 py-2 text-sm" disabled={busy} onClick={() => act({ action: "openVoting", id: p.id })}>
                  {p.status === "closed" ? "Riapri" : "Apri"}
                </Button>
              )}
              <Button variant="ghost" className="px-3 py-2 text-sm" disabled={busy || i === 0} onClick={() => act({ action: "movePerformance", id: p.id, dir: "up" })} aria-label="Sposta su">↑</Button>
              <Button variant="ghost" className="px-3 py-2 text-sm" disabled={busy || i === performances.length - 1} onClick={() => act({ action: "movePerformance", id: p.id, dir: "down" })} aria-label="Sposta giù">↓</Button>
              <Button
                variant="danger"
                className="px-3 py-2 text-sm"
                disabled={busy}
                aria-label="Elimina"
                onClick={() =>
                  (p.voteCount === 0 || confirm(`Eliminare questa ${L.performance} e i suoi ${p.voteCount} voti?`)) &&
                  act({ action: "deletePerformance", id: p.id })
                }
              >
                🗑
              </Button>
            </span>
          </li>
        ))}
      </ol>
    </Card>
  );
}

function AddPerformance({ event, participants, act, busy }: { event: EventDoc; participants: Participant[] } & Actions) {
  const L = event.settings.labels;
  const [title, setTitle] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const toggle = (k: string) => setSelected((s) => (s.includes(k) ? s.filter((x) => x !== k) : [...s, k]));

  return (
    <Card>
      <h2 className="mb-3 text-sm uppercase tracking-widest text-muted">➕ Nuova {L.performance}</h2>
      <form
        className="flex flex-col gap-3"
        onSubmit={async (e) => {
          e.preventDefault();
          if (await act({ action: "addPerformance", title, performerKeys: selected })) {
            setTitle("");
            setSelected([]);
          }
        }}
      >
        <div>
          <p className="mb-2 text-sm text-muted">
            Chi si esibisce? (tocca più nomi per un duetto o un gruppo)
          </p>
          {participants.length === 0 ? (
            <p className="text-sm text-muted">Nessun partecipante: aspetta che entrino o aggiungili a mano a destra.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {participants.map((p) => (
                <button
                  type="button"
                  key={p.key}
                  onClick={() => toggle(p.key)}
                  aria-pressed={selected.includes(p.key)}
                  className={`rounded-full px-4 py-2 font-bold transition ${selected.includes(p.key) ? "bg-yellow text-night" : "border border-line bg-night-2"}`}
                >
                  {p.displayName}
                </button>
              ))}
            </div>
          )}
        </div>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={120}
          placeholder={`Titolo ${L.performanceTitle} (facoltativo)`}
          className="rounded-2xl border border-line bg-night px-4 py-3 outline-none focus:border-pink"
        />
        <Button type="submit" variant="secondary" disabled={busy || selected.length === 0}>
          Aggiungi in scaletta{selected.length > 1 ? ` (gruppo di ${selected.length})` : ""}
        </Button>
      </form>
    </Card>
  );
}

function People({ event, performances, participants, act, busy }: { event: EventDoc; performances: Performance[]; participants: Participant[] } & Actions) {
  const [name, setName] = useState("");
  const performing = new Set(performances.flatMap((p) => p.performerKeys));
  return (
    <Card>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-sm uppercase tracking-widest text-muted">👥 Partecipanti · {participants.length}</h2>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={event.joinLocked} disabled={busy} onChange={(e) => act({ action: "lockJoin", locked: e.target.checked })} />
          Blocca nuovi ingressi
        </label>
      </div>
      <ul className="flex flex-wrap gap-2">
        {participants.map((p) => (
          <li key={p.key} className="flex items-center gap-1 rounded-full bg-white/5 py-1 pl-3 pr-1">
            <span>{p.displayName}</span>
            <button
              disabled={busy}
              title={performing.has(p.key) ? "Compare in scaletta: toglilo prima da lì" : "Rimuovi (cancella anche i suoi voti)"}
              onClick={() => confirm(`Rimuovere ${p.displayName}? I suoi voti verranno cancellati.`) && act({ action: "removeParticipant", key: p.key })}
              className="rounded-full px-2 text-muted hover:bg-pink/20 hover:text-pink"
            >
              ×
            </button>
          </li>
        ))}
      </ul>
      <form
        className="mt-3 flex gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          if (await act({ action: "addParticipant", name })) setName("");
        }}
      >
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={30}
          placeholder="Aggiungi chi non ha il telefono"
          className="min-w-0 flex-1 rounded-2xl border border-line bg-night px-3 py-2 outline-none focus:border-pink"
        />
        <Button type="submit" variant="ghost" disabled={busy || name.trim().length < 2} className="py-2">
          Aggiungi
        </Button>
      </form>
    </Card>
  );
}

const slideLabel = (s: RevealSlide) =>
  s.kind === "intro" ? "Introduzione 🥁"
  : s.kind === "rest" ? "Fuori dal podio"
  : s.kind === "podium" ? `${s.rank}° posto`
  : s.kind === "people" ? "Classifica per persona"
  : s.kind === "stat" ? `${s.stat.emoji} ${s.stat.title}`
  : "Classifica finale";

function Finale({ slug, event, performances, act, busy }: { slug: string; event: EventDoc; performances: Performance[] } & Actions) {
  const [spoiler, setSpoiler] = useState(false);
  const closedCount = performances.filter((p) => p.status === "closed").length;
  const refresh = `${event.status}:${performances.map((p) => `${p.id}${p.voteCount}${p.status}`).join()}`;
  const { results, error } = useResults(slug, spoiler || event.status === "revealing", refresh);
  const slides = results ? buildRevealSlides(results) : [];

  return (
    <Card>
      <h2 className="mb-3 text-sm uppercase tracking-widest text-muted">🏁 Finale</h2>
      {(event.status === "lobby" || event.status === "running") && (
        <div className="flex flex-col gap-2">
          <p className="text-sm text-muted">{closedCount} {event.settings.labels.performances} votate. Quando la scaletta è finita:</p>
          <Button
            variant="secondary"
            disabled={busy || closedCount === 0}
            onClick={() => confirm("Chiudere la gara? I telefoni mostreranno “guarda lo schermo”.") && act({ action: "finish" })}
          >
            Termina la gara
          </Button>
        </div>
      )}
      {event.status === "finished" && (
        <div className="flex flex-col gap-2">
          <Button onClick={() => act({ action: "startReveal" })} disabled={busy} className="py-4 text-lg">🎬 Inizia il reveal sulla TV</Button>
          <Button variant="ghost" onClick={() => act({ action: "resume" })} disabled={busy}>↩︎ Riapri la gara</Button>
        </div>
      )}
      {event.status === "revealing" && (
        <div className="flex flex-col gap-3">
          <p className="text-center">
            Slide <b className="tabular-nums">{event.revealStep + 1}</b> / {slides.length || "…"}
            <br />
            <span className="text-lg font-bold">{slides[event.revealStep] ? slideLabel(slides[event.revealStep]) : ""}</span>
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="ghost" onClick={() => act({ action: "revealStep", delta: -1 })} disabled={busy || event.revealStep === 0}>◀ Indietro</Button>
            <Button onClick={() => act({ action: "revealStep", delta: 1 })} disabled={busy || event.revealStep >= slides.length - 1} className="py-4 text-lg">
              Avanti ▶
            </Button>
          </div>
          {slides[event.revealStep + 1] && <p className="text-center text-sm text-muted">Dopo: {slideLabel(slides[event.revealStep + 1])}</p>}
          <Button variant="ghost" onClick={() => act({ action: "resume" })} disabled={busy} className="text-sm">↩︎ Torna alla gara</Button>
        </div>
      )}

      <label className="mt-4 flex items-center gap-2 text-sm text-muted">
        <input type="checkbox" checked={spoiler} onChange={(e) => setSpoiler(e.target.checked)} />
        Mostrami i risultati in anteprima (spoiler!)
      </label>
      <ErrorText>{spoiler ? error : null}</ErrorText>
      {spoiler && results && (
        <div className="mt-3 flex flex-col gap-3">
          <FinalRanking items={results.performances} event={event} compact />
          <StatList stats={results.stats} />
        </div>
      )}
    </Card>
  );
}
