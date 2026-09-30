"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { AdminAction } from "@/app/api/events/[slug]/admin/route";
import { postJson } from "@/lib/client/api";
import { useEventData } from "@/lib/client/useEventData";
import { useResults } from "@/lib/client/useResults";
import { joinNames } from "@/lib/format";
import { useNow } from "@/lib/client/useNow";
import { eligibleVoters, isJoined, matchParticipants, suggestTitle } from "@/lib/participants";
import { buildRevealSlides, type RevealSlide } from "@/lib/results";
import { namesFor } from "@/lib/scoring";
import type { EventDoc, Participant, Performance } from "@/lib/types";
import { secondsLeft } from "@/lib/voting";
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
                <h1 className="text-3xl font-extrabold">
                  {data.event.title}
                  {data.event.edition && <span className="ml-2 text-xl font-bold text-muted">{data.event.edition}</span>}
                </h1>
                <p className="text-muted">{STATUS_LABEL[data.event.status]}</p>
              </div>
              <nav className="flex flex-wrap gap-2 text-sm">
                <a href={`/e/${slug}/screen`} target="_blank" className="rounded-xl bg-white/5 px-3 py-2 hover:bg-white/10">📺 Apri schermo TV</a>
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
                <WhoIsNext event={data.event} performances={data.performances} participants={data.participants} {...actions} />
                <History event={data.event} performances={data.performances} participants={data.participants} {...actions} />
              </div>
              <div className="flex flex-col gap-4">
                <Guests event={data.event} performances={data.performances} participants={data.participants} {...actions} />
                <Finale slug={slug} event={data.event} performances={data.performances} {...actions} />
              </div>
            </div>
          </>
        )}
      </EventGate>
    </Shell>
  );
}

type Actions = ReturnType<typeof useAdminActions>;
type Props = { event: EventDoc; performances: Performance[]; participants: Participant[] } & Actions;

const inputClass = "rounded-2xl border border-line bg-night px-4 py-3 outline-none focus:border-pink";

function OnAir({ event, performances, participants, act, busy }: Props) {
  const L = event.settings.labels;
  const current = performances.find((p) => p.id === event.currentPerformanceId && p.status !== "closed");
  const now = useNow(!!current?.closesAt);
  const left = current ? secondsLeft(current, now) : null;
  // Allo zero del conto alla rovescia la votazione si chiude da sola.
  useEffect(() => {
    if (left === 0) act({ action: "closeVoting", immediate: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- scatta una volta sola, quando arriva a zero
  }, [left === 0]);
  if (!current || event.status === "finished" || event.status === "revealing") return null;
  const open = current.status === "open";
  return (
    <Card className="border-pink animate-glow">
      <h2 className="mb-3 text-sm uppercase tracking-widest text-muted">{open ? "🔴 Voto aperto" : `${L.emoji} Sul palco · voto non ancora aperto`}</h2>
      <div className="flex flex-col gap-3">
        <p className="text-2xl font-extrabold">
          {joinNames(namesFor(current.performerKeys, participants))}
          {current.title && <span className="ml-2 text-lg font-normal text-cyan">“{current.title}”</span>}
        </p>
        {open ? (
          <>
            <p className="text-lg">
              Voti: <b className="tabular-nums">{current.voteCount}</b> / {eligibleVoters(current.performerKeys, participants)}
            </p>
            {left === null ? (
              <Button onClick={() => act({ action: "closeVoting" })} disabled={busy} className="self-start">
                ⏹ Chiudi votazione
              </Button>
            ) : (
              <div className="flex items-center gap-3">
                <span className="text-3xl font-extrabold tabular-nums text-yellow">⏳ {left}s</span>
                <Button variant="ghost" onClick={() => act({ action: "closeVoting", immediate: true })} disabled={busy}>
                  Chiudi subito
                </Button>
              </div>
            )}
          </>
        ) : (
          <>
            <p className="text-sm text-muted">TV e telefoni lo mostrano sul palco. Apri il voto quando finisce di cantare.</p>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => act({ action: "openVoting", id: current.id })} disabled={busy} className="py-4 text-lg">
                ▶️ Apri il voto
              </Button>
              <Button variant="ghost" onClick={() => act({ action: "deletePerformance", id: current.id })} disabled={busy}>
                ✕ Annulla
              </Button>
            </div>
          </>
        )}
      </div>
    </Card>
  );
}

/** "Chi tocca adesso?": tocchi uno o più nomi, il titolo si riempie con la canzone in lista, lo mostri sul palco. */
function WhoIsNext({ event, performances, participants, act, busy }: Props) {
  const L = event.settings.labels;
  const [selected, setSelected] = useState<string[]>([]);
  const [typedTitle, setTypedTitle] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  // Nascosto finché c'è qualcuno sul palco o un voto aperto: si sceglie il prossimo solo a voto chiuso.
  const onStage = performances.some((p) => p.id === event.currentPerformanceId && p.status !== "closed");
  if (onStage || event.status === "finished" || event.status === "revealing") return null;

  const title = typedTitle ?? suggestTitle(selected, participants);
  // Chi si è già esibito non si può più scegliere (per rifarlo, elimina la sua esibizione dallo storico).
  const performed = new Set(performances.flatMap((p) => p.performerKeys));
  const available = participants.filter((p) => !performed.has(p.key));
  const matching = search.trim() ? matchParticipants(search, available, available.length) : available;
  const shown = [...available.filter((p) => selected.includes(p.key) && !matching.includes(p)), ...matching];
  const toggle = (k: string) => {
    const next = selected.includes(k) ? selected.filter((x) => x !== k) : [...selected, k];
    setSelected(next);
    if (next.length === 0) setTypedTitle(null);
  };

  return (
    <Card>
      <h2 className="mb-1 text-sm uppercase tracking-widest text-muted">{L.emoji} Chi tocca adesso?</h2>
      <p className="mb-3 text-sm text-muted">Tocca un nome, o più nomi per un duetto o un gruppo.</p>
      {participants.length === 0 ? (
        <p className="text-muted">Prima aggiungi gli invitati nella lista qui a fianco.</p>
      ) : available.length === 0 ? (
        <p className="text-muted">Si sono esibiti tutti! 🎉 Quando vuoi, termina la gara dal riquadro Finale.</p>
      ) : (
        <form
          className="flex flex-col gap-3"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await act({ action: "announcePerformance", title, performerKeys: selected })) {
              setSelected([]);
              setTypedTitle(null);
              setSearch("");
            }
          }}
        >
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="🔍 Cerca un nome…"
            aria-label="Cerca chi si esibisce"
            className={inputClass}
          />
          <div className="flex flex-wrap gap-2">
            {shown.map((p) => (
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
            {shown.length === 0 && <p className="text-sm text-muted">Nessuno da far esibire con questo nome.</p>}
          </div>
          {selected.length > 0 && (
            <>
              <label className="flex flex-col gap-1 text-sm text-muted">
                Titolo {L.performanceTitle} (facoltativo)
                <input value={title} onChange={(e) => setTypedTitle(e.target.value)} maxLength={120} className={`${inputClass} text-base text-ink`} />
              </label>
              <Button type="submit" disabled={busy} className="py-4 text-lg">
                🎤 Mostra sul palco
              </Button>
            </>
          )}
        </form>
      )}
    </Card>
  );
}

const PERF_STATUS: Record<Performance["status"], string> = { pending: "🎤 sul palco", open: "🔴 voto aperto", closed: "✓ votata" };

function History({ event, performances, participants, act, busy }: Props) {
  const L = event.settings.labels;
  const locked = event.status === "finished" || event.status === "revealing";
  if (performances.length === 0) return null;
  return (
    <Card>
      <details className="group">
      <summary className="flex cursor-pointer list-none items-center justify-between text-sm uppercase tracking-widest text-muted">
        <span>
          {L.performances} · {performances.length}
        </span>
        <span className="transition group-open:rotate-180" aria-hidden>▾</span>
      </summary>
      <ol className="mt-3 flex flex-col gap-2">
        {[...performances].reverse().map((p) => (
          <li key={p.id} className={`flex flex-wrap items-center gap-2 rounded-2xl px-3 py-2 ${p.status === "open" ? "bg-pink/15" : "bg-white/5"}`}>
            <span className="min-w-0 flex-1">
              <span className="block font-bold">{joinNames(namesFor(p.performerKeys, participants))}</span>
              <span className="block text-sm text-muted">
                {p.title || "—"} · {PERF_STATUS[p.status]} · {p.voteCount} {p.voteCount === 1 ? "voto" : "voti"}
              </span>
            </span>
            <span className="flex gap-1">
              {!locked && p.status === "closed" && (
                <Button variant="ghost" className="px-3 py-2 text-sm" disabled={busy} onClick={() => act({ action: "openVoting", id: p.id })}>
                  Riapri
                </Button>
              )}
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
      </details>
    </Card>
  );
}

/** Canzone modificabile in linea: salva quando esci dal campo. */
function SongField({ participant, placeholder, act }: { participant: Participant; placeholder: string } & Actions) {
  const [value, setValue] = useState(participant.song ?? "");
  const save = () => {
    if (value.trim() !== (participant.song ?? "")) act({ action: "updateParticipant", key: participant.key, song: value });
  };
  return (
    <input
      value={value}
      onChange={(e) => setValue(e.target.value)}
      onBlur={save}
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      maxLength={120}
      placeholder={placeholder}
      aria-label={`Canzone di ${participant.displayName}`}
      className="min-w-0 flex-1 rounded-xl border border-transparent bg-transparent px-2 py-1 text-sm text-muted outline-none hover:border-line focus:border-pink focus:text-ink"
    />
  );
}

function Guests({ event, performances, participants, act, busy }: Props) {
  const L = event.settings.labels;
  const [name, setName] = useState("");
  const [song, setSong] = useState("");
  const joined = participants.filter(isJoined).length;
  const performing = new Set(performances.flatMap((p) => p.performerKeys));

  return (
    <Card>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm uppercase tracking-widest text-muted">
          👥 Invitati · <span className="text-ink">{joined}</span>/{participants.length} entrati
        </h2>
        <label className="flex items-center gap-2 text-sm" title="Se lo togli, chiunque può entrare scrivendo un nome nuovo">
          <input type="checkbox" checked={event.joinLocked} disabled={busy} onChange={(e) => act({ action: "lockJoin", locked: e.target.checked })} />
          Solo nomi in lista
        </label>
      </div>

      <form
        className="mb-3 flex flex-col gap-2 rounded-2xl bg-white/5 p-3"
        onSubmit={async (e) => {
          e.preventDefault();
          if (await act({ action: "addParticipant", name, song })) {
            setName("");
            setSong("");
          }
        }}
      >
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={30} placeholder="Nome" className={inputClass} />
        <input value={song} onChange={(e) => setSong(e.target.value)} maxLength={120} placeholder={`${L.performanceTitle[0].toUpperCase()}${L.performanceTitle.slice(1)} (facoltativa)`} className={inputClass} />
        <Button type="submit" variant="secondary" disabled={busy || name.trim().length < 2}>
          ➕ Aggiungi alla lista
        </Button>
      </form>

      {participants.length === 0 ? (
        <p className="text-sm text-muted">Lista vuota: aggiungi qui sopra chi viene alla festa.</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {participants.map((p) => (
            <li key={p.key} className="flex items-center gap-2 rounded-xl px-2 py-1 hover:bg-white/5">
              <span title={isJoined(p) ? "Entrato dal telefono" : "Non ancora entrato"}>{isJoined(p) ? "🟢" : "⚪"}</span>
              <span className="w-28 shrink-0 truncate font-bold">{p.displayName}</span>
              <SongField key={p.song ?? ""} participant={p} placeholder={`+ ${L.performanceTitle}`} act={act} busy={busy} error={null} />
              <button
                disabled={busy}
                title={performing.has(p.key) ? "Si è già esibito: non si può togliere" : "Togli dalla lista"}
                onClick={() => confirm(`Togliere ${p.displayName} dalla lista?`) && act({ action: "removeParticipant", key: p.key })}
                className="rounded-full px-2 text-muted hover:bg-pink/20 hover:text-pink disabled:opacity-40"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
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
          <p className="text-sm text-muted">
            {closedCount} {closedCount === 1 ? `${event.settings.labels.performance} votata` : `${event.settings.labels.performances} votate`}. Quando hanno cantato tutti:
          </p>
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

      <details className="group mt-6 rounded-2xl border border-pink/30 p-3">
        <summary className="flex cursor-pointer list-none items-center justify-between text-sm text-pink">
          <span>⚠️ Azzera</span>
          <span className="transition group-open:rotate-180" aria-hidden>▾</span>
        </summary>
        <div className="mt-3 flex flex-col gap-2">
          <Button
            variant="danger"
            disabled={busy}
            onClick={() =>
              confirm("Azzerare la gara?\n\nSi cancellano tutte le esibizioni e tutti i voti. La lista invitati resta.") &&
              act({ action: "reset", keepGuests: true })
            }
          >
            🧹 Azzera la gara (tieni gli invitati)
          </Button>
          <Button
            variant="danger"
            disabled={busy}
            onClick={() =>
              prompt("Cancelli TUTTO: esibizioni, voti e lista invitati. Non si può annullare.\n\nScrivi AZZERA per confermare:")
                ?.trim()
                .toUpperCase() === "AZZERA" && act({ action: "reset", keepGuests: false })
            }
          >
            🗑 Azzera tutto (anche gli invitati)
          </Button>
        </div>
      </details>
    </Card>
  );
}
