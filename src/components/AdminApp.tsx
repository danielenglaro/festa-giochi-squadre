"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import type { AdminAction } from "@/app/api/events/[slug]/admin/route";
import { postJson } from "@/lib/client/api";
import { useCountdown } from "@/lib/client/useCountdown";
import { useEventData } from "@/lib/client/useEventData";
import { useResults } from "@/lib/client/useResults";
import { joinNames } from "@/lib/format";
import { eligibleVoters, isJoined, matchParticipants, suggestTitle } from "@/lib/participants";
import { buildRevealSlides, type RevealSlide } from "@/lib/results";
import { namesFor } from "@/lib/scoring";
import type { EventDoc, Participant, Performance } from "@/lib/types";
import { NeonTitle } from "./NeonTitle";
import { FinalRanking, StatList } from "./ResultsViews";
import { Button, Card, ErrorText, EventGate, Notice, Shell, Spinner } from "./ui";

const STATUS_LABEL: Record<EventDoc["status"], string> = {
  lobby: "🟡 In attesa di iniziare",
  running: "🟢 Gara in corso",
  finished: "🏁 Gara finita",
  revealing: "🏆 Premiazione in corso",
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
          Vai alla <Link href={`/e/${slug}`} className="text-pink underline">pagina d&apos;ingresso</Link> e scrivi la parola segreta al posto del tuo nome.
        </Notice>
      </Shell>
    );
  }

  return (
    <Shell wide>
      <EventGate {...data}>
        {data.event && (
          <>
            <header className="flex flex-col items-center gap-4">
              <NeonTitle title={data.event.title} edition={data.event.edition} emoji={data.event.settings.labels.emoji} size="sm" flicker="once" />
              <div className="flex w-full flex-wrap items-center justify-between gap-2 text-sm">
                <span className="rounded-full bg-white/5 px-3 py-1.5">{STATUS_LABEL[data.event.status]}</span>
                <span className="flex gap-2">
                  <a href={`/e/${slug}/screen`} target="_blank" className="rounded-xl bg-white/5 px-3 py-1.5 hover:bg-white/10">
                    📺 Apri schermo TV
                  </a>
                  <button
                    onClick={async () => (await actions.act({ action: "logout" })) && setIsAdmin(false)}
                    className="rounded-xl bg-white/5 px-3 py-1.5 text-muted hover:bg-white/10"
                  >
                    Esci
                  </button>
                </span>
              </div>
            </header>
            <ErrorText>{actions.error}</ErrorText>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start">
              <div className="flex min-w-0 flex-col gap-4">
                <NowCard slug={slug} event={data.event} performances={data.performances} participants={data.participants} {...actions} />
                <History event={data.event} performances={data.performances} participants={data.participants} {...actions} />
              </div>
              <div className="flex min-w-0 flex-col gap-4">
                <Guests event={data.event} performances={data.performances} participants={data.participants} {...actions} />
                <MoreOptions slug={slug} event={data.event} performances={data.performances} participants={data.participants} {...actions} />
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

/* ------------------------------------------------------------------ */
/* "Adesso": un solo riquadro che mostra il passo in corso e cosa fare. */
/* ------------------------------------------------------------------ */

function NowCard(props: Props & { slug: string }) {
  const { event, performances } = props;
  const current = performances.find((p) => p.id === event.currentPerformanceId && p.status !== "closed") ?? null;
  if (event.status === "revealing") return <AwardsStep {...props} />;
  if (event.status === "finished") return <FinishedStep {...props} />;
  if (current?.status === "pending") return <OnStageStep {...props} current={current} />;
  if (current?.status === "open") return <VotingStep {...props} current={current} />;
  return <PickStep {...props} />;
}

const STEPS = ["Scegli", "Sul palco", "Voto"];

function StepCard({ step, title, highlight = false, children }: { step?: number; title: string; highlight?: boolean; children: ReactNode }) {
  return (
    <Card className={highlight ? "border-pink animate-glow" : ""}>
      {step !== undefined && (
        <ol className="mb-4 flex flex-wrap items-center gap-2 text-xs" aria-label="Passi">
          {STEPS.map((label, i) => (
            <li key={label} className="flex items-center gap-2">
              <span
                aria-current={i === step ? "step" : undefined}
                className={`rounded-full px-2.5 py-1 font-bold ${
                  i === step ? "bg-pink text-night" : i < step ? "bg-white/10 text-ink" : "bg-white/5 text-muted"
                }`}
              >
                {i + 1}. {label}
              </span>
              {i < STEPS.length - 1 && <span className="text-muted">›</span>}
            </li>
          ))}
        </ol>
      )}
      <h2 className="mb-3 text-2xl font-extrabold">{title}</h2>
      {children}
    </Card>
  );
}

function PerformerLine({ perf, participants }: { perf: Performance; participants: Participant[] }) {
  return (
    <p className="text-3xl font-extrabold leading-tight">
      {joinNames(namesFor(perf.performerKeys, participants))}
      {perf.title && <span className="mt-1 block text-lg font-normal text-cyan">“{perf.title}”</span>}
    </p>
  );
}

/** Passo 1: tocchi uno o più nomi, il titolo si riempie con la canzone in lista, lo mostri sul palco. */
function PickStep({ event, performances, participants, act, busy }: Props) {
  const L = event.settings.labels;
  const [selected, setSelected] = useState<string[]>([]);
  const [typedTitle, setTypedTitle] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const title = typedTitle ?? suggestTitle(selected, participants);
  // Chi si è già esibito non si può più scegliere (per rifarlo, elimina la sua esibizione dallo storico).
  const performed = new Set(performances.flatMap((p) => p.performerKeys));
  const available = participants.filter((p) => !performed.has(p.key));
  const matching = search.trim() ? matchParticipants(search, available, available.length) : available;
  const shown = [...available.filter((p) => selected.includes(p.key) && !matching.includes(p)), ...matching];
  const votedCount = performances.filter((p) => p.status === "closed").length;

  const toggle = (k: string) => {
    const next = selected.includes(k) ? selected.filter((x) => x !== k) : [...selected, k];
    setSelected(next);
    if (next.length === 0) setTypedTitle(null);
  };
  const finish = () =>
    confirm("Terminare la gara?\n\nI telefoni mostreranno “guarda lo schermo” e potrai avviare la premiazione.") && act({ action: "finish" });

  if (participants.length === 0) {
    return (
      <StepCard step={0} title="Chi canta adesso?">
        <p className="text-muted">
          Prima aggiungi gli invitati nella lista <b className="text-ink">👥 Invitati</b>.
        </p>
      </StepCard>
    );
  }

  if (available.length === 0) {
    return (
      <StepCard title="Hanno cantato tutti! 🎉">
        <p className="mb-4 text-muted">Quando siete pronti, chiudi la gara e passa alla premiazione.</p>
        <Button onClick={finish} disabled={busy} className="w-full py-4 text-lg">
          🏁 Termina la gara
        </Button>
      </StepCard>
    );
  }

  return (
    <StepCard step={0} title="Chi canta adesso?">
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
        <p className="-mt-1 text-sm text-muted">Tocca un nome. Per un duetto o un gruppo toccane più di uno.</p>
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
              className={`rounded-full px-4 py-2.5 text-lg font-bold transition ${
                selected.includes(p.key) ? "bg-yellow text-night" : "border border-line bg-night-2 hover:border-pink"
              }`}
            >
              {selected.includes(p.key) && "✓ "}
              {p.displayName}
            </button>
          ))}
          {shown.length === 0 && <p className="text-sm text-muted">Nessuno con questo nome.</p>}
        </div>
        {selected.length > 0 && (
          <div className="flex flex-col gap-3 rounded-2xl bg-white/5 p-3 animate-slide-up">
            <label className="flex flex-col gap-1 text-sm text-muted">
              {L.performanceTitle[0].toUpperCase() + L.performanceTitle.slice(1)} (puoi lasciarla vuota)
              <input value={title} onChange={(e) => setTypedTitle(e.target.value)} maxLength={120} className={`${inputClass} text-base text-ink`} />
            </label>
            <Button type="submit" disabled={busy} className="py-4 text-lg">
              🎤 Mostra sul palco
            </Button>
          </div>
        )}
      </form>
      {votedCount > 0 && (
        <button onClick={finish} disabled={busy} className="mt-5 w-full text-center text-sm text-muted underline hover:text-ink">
          Hanno finito tutti? Termina la gara 🏁
        </button>
      )}
    </StepCard>
  );
}

/** Passo 2: TV e telefoni mostrano chi canta; il voto si apre a fine canzone. */
function OnStageStep({ current, participants, act, busy }: Props & { current: Performance }) {
  return (
    <StepCard step={1} title="Sul palco 🎤" highlight>
      <PerformerLine perf={current} participants={participants} />
      <p className="mt-3 text-sm text-muted">TV e telefoni mostrano chi sta cantando. Quando la canzone finisce:</p>
      <Button onClick={() => act({ action: "openVoting", id: current.id })} disabled={busy} className="mt-3 w-full py-4 text-lg">
        ▶️ Apri il voto
      </Button>
      <button
        onClick={() => act({ action: "deletePerformance", id: current.id })}
        disabled={busy}
        className="mt-4 w-full text-center text-sm text-muted underline hover:text-ink"
      >
        Persona sbagliata? Annulla
      </button>
    </StepCard>
  );
}

/** Passo 3: voti in arrivo; "Chiudi" avvia 10 secondi di conto alla rovescia, poi si chiude da solo. */
function VotingStep({ slug, current, participants, act, busy }: Props & { slug: string; current: Performance }) {
  const left = useCountdown(slug, current);
  // Allo zero la votazione si chiude subito (TV e telefoni fanno da riserva se questa pagina è chiusa).
  useEffect(() => {
    if (left === 0) act({ action: "closeVoting", immediate: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- scatta una volta sola, quando arriva a zero
  }, [left === 0]);
  const eligible = eligibleVoters(current.performerKeys, participants);
  const pct = eligible ? Math.min(100, (current.voteCount / eligible) * 100) : 0;

  return (
    <StepCard step={2} title={left === null ? "Votazione aperta 🗳️" : "Si chiude…"} highlight>
      <PerformerLine perf={current} participants={participants} />
      <div className="mt-4">
        <div className="h-3 overflow-hidden rounded-full bg-white/10">
          <div className="h-full rounded-full bg-gradient-to-r from-pink to-yellow transition-all duration-700" style={{ width: `${pct}%` }} />
        </div>
        <p className="mt-2 text-lg">
          Hanno votato <b className="tabular-nums">{current.voteCount}</b> su {eligible}
          {eligible > 0 && current.voteCount >= eligible && " · tutti! 🎉"}
        </p>
      </div>
      {left === null ? (
        <>
          <Button onClick={() => act({ action: "closeVoting" })} disabled={busy} className="mt-4 w-full py-4 text-lg">
            ⏹ Chiudi votazione
          </Button>
          <p className="mt-2 text-center text-xs text-muted">Sui telefoni parte un conto alla rovescia di 10 secondi.</p>
        </>
      ) : (
        <div className="mt-4 flex flex-col items-center gap-2">
          <span className="text-6xl font-extrabold tabular-nums text-yellow animate-countdown">⏳ {left}</span>
          <button onClick={() => act({ action: "closeVoting", immediate: true })} disabled={busy} className="text-sm text-muted underline hover:text-ink">
            Chiudi subito
          </button>
        </div>
      )}
    </StepCard>
  );
}

function FinishedStep({ act, busy }: Props) {
  return (
    <StepCard title="Gara finita! 🏁">
      <p className="mb-4 text-muted">
        Sui telefoni c&apos;è scritto &ldquo;guarda lo schermo&rdquo;. Quando siete pronti, la TV svela la classifica un passo alla volta.
      </p>
      <Button onClick={() => act({ action: "startReveal" })} disabled={busy} className="w-full py-4 text-lg">
        🏆 Inizia la premiazione
      </Button>
      <button onClick={() => act({ action: "resume" })} disabled={busy} className="mt-4 w-full text-center text-sm text-muted underline hover:text-ink">
        Manca qualcuno? Riapri la gara
      </button>
    </StepCard>
  );
}

const slideLabel = (s: RevealSlide) =>
  s.kind === "intro" ? "Introduzione 🥁"
  : s.kind === "rest" ? "Fuori dal podio"
  : s.kind === "podium" ? `${s.rank}° posto`
  : s.kind === "people" ? "Classifica per persona"
  : s.kind === "stat" ? `${s.stat.emoji} ${s.stat.title}`
  : "Classifica finale";

function AwardsStep({ slug, event, performances, act, busy }: Props & { slug: string }) {
  const refresh = `${event.status}:${performances.map((p) => `${p.id}${p.voteCount}${p.status}`).join()}`;
  const { results } = useResults(slug, true, refresh);
  const slides = results ? buildRevealSlides(results) : [];
  const step = event.revealStep;
  const last = slides.length > 0 && step >= slides.length - 1;

  return (
    <StepCard title="Premiazione 🏆" highlight>
      <p className="text-sm text-muted">
        Sulla TV adesso ({step + 1} di {slides.length || "…"}):
      </p>
      <p className="mb-4 text-2xl font-extrabold">{slides[step] ? slideLabel(slides[step]) : "…"}</p>
      {last ? (
        <p className="mb-2 text-center text-lg">Fine della premiazione! 🎉</p>
      ) : (
        <Button onClick={() => act({ action: "revealStep", delta: 1 })} disabled={busy || slides.length === 0} className="w-full py-5 text-xl">
          Avanti ▶
        </Button>
      )}
      {slides[step + 1] && <p className="mt-2 text-center text-sm text-muted">Dopo: {slideLabel(slides[step + 1])}</p>}
      <div className="mt-4 flex justify-between text-sm">
        <button
          onClick={() => act({ action: "revealStep", delta: -1 })}
          disabled={busy || step === 0}
          className="text-muted underline hover:text-ink disabled:opacity-40"
        >
          ◀ Indietro
        </button>
        <button onClick={() => act({ action: "resume" })} disabled={busy} className="text-muted underline hover:text-ink">
          Torna alla gara
        </button>
      </div>
    </StepCard>
  );
}

/* ------------------------------------------------------------------ */
/* Invitati, storico e opzioni                                          */
/* ------------------------------------------------------------------ */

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
      className="w-0 min-w-0 flex-1 rounded-xl border border-transparent bg-transparent px-2 py-1 text-sm text-muted outline-none hover:border-line focus:border-pink focus:text-ink"
    />
  );
}

function Guests({ event, performances, participants, act, busy }: Props) {
  const L = event.settings.labels;
  const [name, setName] = useState("");
  const [song, setSong] = useState("");
  const joined = participants.filter(isJoined).length;
  const performing = new Set(performances.flatMap((p) => p.performerKeys));
  const songLabel = L.performanceTitle[0].toUpperCase() + L.performanceTitle.slice(1);

  return (
    <Card>
      <h2 className="text-2xl font-extrabold">👥 Invitati</h2>
      <p className="mb-3 text-sm text-muted">
        {participants.length === 0 ? (
          "Aggiungi chi viene alla festa: entreranno toccando il proprio nome."
        ) : (
          <>
            <b className="text-ink">{joined}</b> su {participants.length} entrati dal telefono · 🟢 entrato · ⚪ non ancora
          </>
        )}
      </p>

      <form
        className="mb-3 flex flex-col gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          if (await act({ action: "addParticipant", name, song })) {
            setName("");
            setSong("");
          }
        }}
      >
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={30} placeholder="➕ Aggiungi un invitato" aria-label="Nome" className={inputClass} />
        {name.trim().length > 0 && (
          <div className="flex flex-col gap-2 animate-slide-up">
            <input value={song} onChange={(e) => setSong(e.target.value)} maxLength={120} placeholder={`${songLabel} (facoltativa)`} aria-label={songLabel} className={inputClass} />
            <Button type="submit" variant="secondary" disabled={busy || name.trim().length < 2}>
              Aggiungi {name.trim()}
            </Button>
          </div>
        )}
      </form>

      {participants.length > 0 && (
        <ul className="flex flex-col gap-1">
          {participants.map((p) => (
            <li key={p.key} className="flex items-center gap-2 rounded-xl px-2 py-1 hover:bg-white/5">
              <span title={isJoined(p) ? "Entrato dal telefono" : "Non ancora entrato"}>{isJoined(p) ? "🟢" : "⚪"}</span>
              <span className="w-24 shrink-0 truncate font-bold sm:w-28">{p.displayName}</span>
              <SongField key={p.song ?? ""} participant={p} placeholder={`+ ${L.performanceTitle}`} act={act} busy={busy} error={null} />
              <button
                disabled={busy || performing.has(p.key)}
                title={performing.has(p.key) ? "Si è già esibito: non si può togliere" : "Togli dalla lista"}
                aria-label={`Togli ${p.displayName}`}
                onClick={() => confirm(`Togliere ${p.displayName} dalla lista?`) && act({ action: "removeParticipant", key: p.key })}
                className="rounded-full px-2 text-muted hover:bg-pink/20 hover:text-pink disabled:opacity-20"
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

function Collapsible({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <Card>
      <details className="group">
        <summary className="flex cursor-pointer list-none items-center justify-between text-lg font-bold">
          <span>{title}</span>
          <span className="text-muted transition group-open:rotate-180" aria-hidden>
            ▾
          </span>
        </summary>
        <div className="mt-3">{children}</div>
      </details>
    </Card>
  );
}

const PERF_STATUS: Record<Performance["status"], string> = { pending: "🎤 sul palco", open: "🔴 voto aperto", closed: "✓ votata" };

function History({ event, performances, participants, act, busy }: Props) {
  const L = event.settings.labels;
  const locked = event.status === "finished" || event.status === "revealing";
  if (performances.length === 0) return null;
  return (
    <Collapsible title={`📜 Esibizioni fatte · ${performances.length}`}>
      <ol className="flex flex-col gap-2">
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
                  Riapri voto
                </Button>
              )}
              <Button
                variant="danger"
                className="px-3 py-2 text-sm"
                disabled={busy}
                aria-label="Elimina"
                onClick={() =>
                  confirm(
                    `Eliminare questa ${L.performance}${p.voteCount ? ` e i suoi ${p.voteCount} voti` : ""}? Chi l'ha fatta tornerà tra quelli da scegliere.`,
                  ) && act({ action: "deletePerformance", id: p.id })
                }
              >
                🗑
              </Button>
            </span>
          </li>
        ))}
      </ol>
    </Collapsible>
  );
}

function MoreOptions({ slug, event, act, busy }: Props & { slug: string }) {
  const [spoiler, setSpoiler] = useState(false);
  const { results, error } = useResults(slug, spoiler, event.status);
  return (
    <Collapsible title="⚙️ Altre opzioni">
      <div className="flex flex-col gap-5">
        <label className="flex items-start gap-3">
          <input type="checkbox" className="mt-1" checked={event.joinLocked} disabled={busy} onChange={(e) => act({ action: "lockJoin", locked: e.target.checked })} />
          <span>
            <b>Solo nomi in lista</b>
            <span className="block text-sm text-muted">Se lo togli, chiunque può entrare scrivendo un nome nuovo.</span>
          </span>
        </label>

        <div>
          <label className="flex items-start gap-3">
            <input type="checkbox" className="mt-1" checked={spoiler} onChange={(e) => setSpoiler(e.target.checked)} />
            <span>
              <b>Anteprima dei risultati</b>
              <span className="block text-sm text-muted">Solo per te: attenzione agli spoiler!</span>
            </span>
          </label>
          <ErrorText>{spoiler ? error : null}</ErrorText>
          {spoiler && results && (
            <div className="mt-3 flex flex-col gap-3">
              <FinalRanking items={results.performances} event={event} compact />
              <StatList stats={results.stats} />
            </div>
          )}
        </div>

        <div className="flex flex-col gap-2 rounded-2xl border border-pink/30 p-3">
          <b className="text-pink">⚠️ Ricomincia da capo</b>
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
      </div>
    </Collapsible>
  );
}
