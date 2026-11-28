"use client";

import { useEffect, useState, type ReactNode } from "react";
import { CHALLENGES } from "@/config/challenges";
import { TEAM_IDS, TEAMS } from "@/config/teams";
import { getJson } from "@/lib/client/api";
import { useEventData, type EventData } from "@/lib/client/useEventData";
import { fmtPercent } from "@/lib/format";
import { outfitSlides, type OutfitSlide } from "@/lib/outfitSlides";
import { teamSize } from "@/lib/participants";
import type { OutfitResults } from "@/lib/server/outfit";
import { PHASE_LABEL, activePhases, outfitOn, type EventDoc, type Phase } from "@/lib/types";
import { ChallengeControl } from "./admin/ChallengeControl";
import { Guests, WelcomeDesk } from "./admin/Guests";
import { StandingsControl } from "./admin/StandingsControl";
import { AdminGate, useAdminActions, usePasswords, type Actions } from "./admin/useAdmin";
import { NeonTitle } from "./NeonTitle";
import { Avatar } from "./party";
import { Button, Card, Collapsible, ErrorText, EventGate, Shell, inputClass } from "./ui";

export default function AdminApp() {
  return <AdminGate>{(screenKey, onLogout) => <Regia screenKey={screenKey} onLogout={onLogout} />}</AdminGate>;
}

type Ctx = { event: EventDoc; data: EventData; passwords: Record<string, string>; reloadPasswords: () => void } & Actions;

function Regia({ screenKey, onLogout }: { screenKey: string; onLogout: () => void }) {
  const data = useEventData();
  const actions = useAdminActions();
  const [pwdVersion, setPwdVersion] = useState(0);
  const passwords = usePasswords(`${pwdVersion}-${data.participants.length}`);

  return (
    <Shell wide>
      <EventGate {...data}>
        {data.event && (
          <>
            <header className="flex flex-col items-center gap-4">
              <NeonTitle title={data.event.title} edition={data.event.edition} size="sm" flicker="once" />
              <nav className="flex w-full flex-wrap items-center justify-center gap-2 text-sm">
                <a href={`/screen?k=${screenKey}`} target="_blank" className="rounded-xl bg-white/5 px-3 py-1.5 hover:bg-white/10">
                  📺 Apri schermo TV
                </a>
                <a href={"/admin/telecomando"} className="rounded-xl bg-pink/20 px-3 py-1.5 font-bold hover:bg-pink/30">
                  📱 Telecomando
                </a>
                <button
                  onClick={async () => (await actions.act({ action: "logout" })) && onLogout()}
                  className="rounded-xl bg-white/5 px-3 py-1.5 text-muted hover:bg-white/10"
                >
                  Esci
                </button>
              </nav>
              <PhaseStepper phases={activePhases(data.event)} phase={data.event.phase} onPick={(phase) => actions.act({ action: "setPhase", phase })} />
            </header>
            <ErrorText>{actions.error}</ErrorText>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start">
              <div className="flex min-w-0 flex-col gap-4">
                <NowCard
                 
                  event={data.event}
                  data={data}
                  passwords={passwords}
                  reloadPasswords={() => setPwdVersion((v) => v + 1)}
                  {...actions}
                />
              </div>
              <div className="flex min-w-0 flex-col gap-4">
                <Guests
                 
                  event={data.event}
                  participants={data.participants}
                  passwords={passwords}
                  onPasswordsChanged={() => setPwdVersion((v) => v + 1)}
                  {...actions}
                />
                <MoreOptions event={data.event} data={data} passwords={passwords} reloadPasswords={() => setPwdVersion((v) => v + 1)} {...actions} />
              </div>
            </div>
          </>
        )}
      </EventGate>
    </Shell>
  );
}

function PhaseStepper({ phases, phase, onPick }: { phases: Phase[]; phase: Phase; onPick: (p: Phase) => void }) {
  const current = phases.indexOf(phase);
  return (
    <ol className="flex flex-wrap justify-center gap-1.5 text-xs" aria-label="Fasi della serata">
      {phases.map((p, i) => (
        <li key={p}>
          <button
            aria-current={p === phase ? "step" : undefined}
            onClick={() => p !== phase && confirm(`Passare a “${PHASE_LABEL[p]}”? TV e telefoni cambieranno schermata.`) && onPick(p)}
            className={`rounded-full px-2.5 py-1 font-bold ${p === phase ? "bg-pink text-night" : i < current ? "bg-white/10" : "bg-white/5 text-muted"}`}
          >
            {PHASE_LABEL[p]}
          </button>
        </li>
      ))}
    </ol>
  );
}

function StepCard({ title, children, highlight = false }: { title: string; children: ReactNode; highlight?: boolean }) {
  return (
    <Card className={highlight ? "border-pink animate-glow" : ""}>
      <p className="text-xs font-bold uppercase tracking-widest text-pink">Adesso</p>
      <h2 className="mb-4 text-2xl font-extrabold">{title}</h2>
      {children}
    </Card>
  );
}

function NextButton({ ctx, phase, children }: { ctx: Ctx; phase: Phase; children: ReactNode }) {
  return (
    <Button onClick={() => ctx.act({ action: "setPhase", phase })} disabled={ctx.busy} className="w-full text-lg">
      {children}
    </Button>
  );
}

/* ------------------------------------------------------------------ */
/* "Adesso": cosa fare nella fase in corso.                            */
/* ------------------------------------------------------------------ */

function NowCard(ctx: Ctx) {
  const { event, data } = ctx;
  const people = data.participants;
  switch (event.phase) {
    case "arrivi": {
      const inside = people.filter((p) => p.loggedInAt).length;
      const photos = people.filter((p) => p.photoAt).length;
      const missing = people.filter((p) => !p.loggedInAt || !p.photoAt);
      return (
        <StepCard title="🚪 Accogli gli ospiti">
          <div className="mb-4 grid grid-cols-2 gap-3 text-center">
            <Stat label="entrati nell'app" value={`${inside}/${people.length}`} />
            <Stat label="con la foto" value={`${photos}/${people.length}`} />
          </div>
          <WelcomeDesk {...ctx} participants={people} onPasswordsChanged={ctx.reloadPasswords} />
          {missing.length > 0 && (
            <p className="mt-4 text-sm text-muted">
              Mancano: {missing.map((p) => `${p.displayName}${p.loggedInAt ? " (foto)" : ""}`).join(", ")}
            </p>
          )}
          <div className="mt-4 flex flex-col gap-3">
            <OutfitContestSwitch {...ctx} />
            {outfitOn(event) ? (
              <NextButton ctx={ctx} phase="outfit">
                👗 Ci sono tutti: apri il torneo outfit ▶
              </NextButton>
            ) : (
              <NextButton ctx={ctx} phase="squadre">
                🎨 Ci sono tutti: le squadre ▶
              </NextButton>
            )}
          </div>
        </StepCard>
      );
    }

    case "outfit": {
      const voters = people.filter((p) => p.loggedInAt);
      const done = voters.filter((p) => p.outfitDoneAt);
      const open = event.outfitVote === "open";
      return (
        <StepCard title="👗 Torneo del miglior outfit" highlight={open}>
          <Stat label="hanno scelto il loro campione" value={`${done.length}/${voters.length}`} />
          <div className="my-3 h-3 overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full bg-gradient-to-r from-pink to-yellow transition-all" style={{ width: `${voters.length ? (done.length / voters.length) * 100 : 0}%` }} />
          </div>
          {open && voters.length > done.length && (
            <p className="mb-3 text-sm text-muted">
              Stanno ancora votando: {voters.filter((p) => !p.outfitDoneAt).map((p) => p.displayName).join(", ")}
            </p>
          )}
          <div className="flex flex-col gap-2">
            {open ? (
              <Button variant="ghost" onClick={() => ctx.act({ action: "setOutfitVote", status: "done" })} disabled={ctx.busy}>
                ⏹ Chiudi il voto
              </Button>
            ) : (
              <Button variant="ghost" onClick={() => ctx.act({ action: "setOutfitVote", status: "open" })} disabled={ctx.busy}>
                ▶️ {event.outfitVote === "done" ? "Riapri" : "Apri"} il voto
              </Button>
            )}
            <NextButton ctx={ctx} phase="squadre">
              🎨 Avanti: le squadre ▶
            </NextButton>
          </div>
          <OutfitPreview />
        </StepCard>
      );
    }

    case "squadre": {
      const unassigned = people.filter((p) => !p.teamId && !p.noTeam);
      const announce = () =>
        (!unassigned.length ||
          confirm(`Senza squadra: ${unassigned.map((p) => p.displayName).join(", ")}.\n\nAnnunciare lo stesso? Quando arrivano li metti in squadra dal riquadro giallo dei minigiochi.`)) &&
        ctx.act({ action: "revealTeams", revealed: true });
      return (
        <StepCard title="🎨 Annuncia le squadre" highlight={!event.teamsRevealed}>
          {unassigned.length > 0 && (
            <p className="mb-3 rounded-xl bg-yellow/15 p-3 text-sm">
              Senza squadra: {unassigned.map((p) => p.displayName).join(", ")}. Se non sono ancora arrivati puoi annunciare lo stesso: quando arrivano li metti in squadra dal riquadro giallo dei minigiochi.
            </p>
          )}
          {event.teamsRevealed ? (
            <div className="flex flex-col gap-2">
              <p className="text-green">✓ Squadre annunciate: i telefoni sono colorati.</p>
              <Button onClick={() => ctx.act({ action: "showChallenge", id: CHALLENGES[0].id })} disabled={ctx.busy} className="text-lg">
                🎲 Si parte con i minigiochi ▶
              </Button>
              <button className="text-sm text-muted underline" onClick={() => ctx.act({ action: "revealTeams", revealed: false })}>
                Nascondi di nuovo le squadre
              </button>
            </div>
          ) : (
            <Button onClick={announce} disabled={ctx.busy} className="w-full text-lg">
              🥁 Annuncia le squadre!
            </Button>
          )}
        </StepCard>
      );
    }

    case "sfide":
      return (
        <StepCard title="🎲 Minigiochi a squadre">
          <LateGuests {...ctx} />
          <ChallengeControl {...ctx} challenges={data.challenges} participants={data.participants} />
        </StepCard>
      );

    case "classifica":
      return (
        <StepCard title="🏆 Classifica delle squadre">
          <StandingsControl {...ctx} challenges={data.challenges} />
        </StepCard>
      );

    case "premiazione":
      return <AwardsCard {...ctx} />;
  }
}

/** Chi è arrivato a giochi iniziati e non ha ancora una squadra: un tocco sul colore e gioca coi compagni. */
function LateGuests({ data, act, busy }: Ctx) {
  const waiting = data.participants.filter((p) => !p.teamId && !p.noTeam);
  if (!waiting.length) return null;
  return (
    <div className="mb-4 flex flex-col gap-2 rounded-2xl border-2 border-yellow bg-yellow/10 p-3">
      <p className="font-bold">🚪 Senza squadra: mettili in una squadra</p>
      {waiting.map((p) => (
        <div key={p.key} className="flex items-center gap-2">
          <span className="min-w-0 flex-1 truncate">{p.displayName}</span>
          {TEAM_IDS.map((t) => (
            <button
              key={t}
              disabled={busy}
              onClick={() => act({ action: "updateGuest", key: p.key, teamId: t })}
              className="rounded-full px-3 py-1 text-sm font-bold"
              style={{ background: TEAMS[t].color, color: TEAMS[t].ink }}
            >
              {TEAMS[t].name} {teamSize(data.participants, t)}
            </button>
          ))}
        </div>
      ))}
      <p className="text-xs text-muted">Il numero è quanti sono adesso in squadra. Nei giochi già giocati il numero di giocatori resta quello di allora.</p>
    </div>
  );
}

/** Gara dei costumi sì/no: la decide il festeggiato, anche a festa iniziata. Spenta, si saltano torneo e premiazione. */
function OutfitContestSwitch({ event, act, busy }: Ctx) {
  const on = outfitOn(event);
  const toggle = () => {
    const msg = on
      ? "Niente gara dei costumi? Si saltano il torneo outfit e la premiazione: dopo la classifica delle squadre la festa è finita. Si può riaccendere quando vuoi."
      : "Riaccendere la gara dei costumi (torneo outfit e premiazione)?";
    if (confirm(msg)) act({ action: "setOutfitContest", on: !on });
  };
  return (
    <div className={`flex items-center gap-3 rounded-2xl p-3 text-sm ${on ? "bg-white/5" : "border-2 border-yellow bg-yellow/10"}`}>
      <span className="flex-1">{on ? "👗 Gara dei costumi: sì (torneo e premiazione)" : "👗 Gara dei costumi: no, si salta"}</span>
      <button className="underline" disabled={busy} onClick={toggle}>
        {on ? "Non la facciamo" : "Facciamola"}
      </button>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-white/5 p-3">
      <p className="text-3xl font-extrabold tabular-nums">{value}</p>
      <p className="text-sm text-muted">{label}</p>
    </div>
  );
}

function useOutfitResults(refreshKey: unknown) {
  const [results, setResults] = useState<OutfitResults | null>(null);
  useEffect(() => {
    getJson<OutfitResults>(`/api/outfit/results`)
      .then(setResults)
      .catch(() => {});
  }, [refreshKey]);
  return results;
}

function OutfitPreview() {
  const [show, setShow] = useState(0);
  const results = useOutfitResults(show);
  return (
    <details className="mt-4" onToggle={(e) => e.currentTarget.open && setShow((s) => s + 1)}>
      <summary className="cursor-pointer text-sm text-muted">🙈 Sbircia la classifica (spoiler!)</summary>
      <ol className="mt-2 flex flex-col gap-1 text-sm">
        {results?.rows.slice(0, 10).map((r) => (
          <li key={r.key} className="flex items-center gap-2">
            <span className="w-6 text-muted">{r.rank}°</span>
            <Avatar name={r.name} src={r.photoUrl} size={28} />
            <span className="flex-1 truncate">{r.name}</span>
            <span className="tabular-nums text-muted">
              {fmtPercent(r.winRate)} · 🏆{r.titles}
            </span>
          </li>
        ))}
      </ol>
    </details>
  );
}

const SLIDE_LABEL = (s: OutfitSlide) =>
  s.kind === "intro" ? "Introduzione" : s.kind === "rest" ? "Fuori dal podio" : s.kind === "podium" ? `${s.rank}° posto` : "Classifica finale";

function AwardsCard(ctx: Ctx) {
  const results = useOutfitResults(ctx.event.phase);
  if (!results) return <StepCard title="👑 Premiazione outfit">Calcolo…</StepCard>;
  const slides = outfitSlides(results);
  const step = Math.min(ctx.event.revealStep, slides.length - 1);
  const total = slides.length;
  return (
    <StepCard title="👑 Premiazione outfit" highlight>
      <p className="text-lg">
        Sulla TV: <b>{SLIDE_LABEL(slides[step])}</b>
      </p>
      {step < total - 1 && <p className="text-sm text-muted">Poi: {SLIDE_LABEL(slides[step + 1])}</p>}
      <div className="mt-4 flex gap-2">
        <Button variant="ghost" onClick={() => ctx.act({ action: "revealStep", delta: -1, total })} disabled={ctx.busy || step === 0}>
          ◀ Indietro
        </Button>
        <Button onClick={() => ctx.act({ action: "revealStep", delta: 1, total })} disabled={ctx.busy || step >= total - 1} className="flex-1 text-lg">
          Avanti ▶
        </Button>
      </div>
      {slides[step].kind === "podium" && (
        <ul className="mt-4 flex flex-col gap-1 text-sm text-muted">
          {(slides[step] as Extract<OutfitSlide, { kind: "podium" }>).rows.map((r) => (
            <li key={r.key} className="flex items-center gap-2">
              <Avatar name={r.name} src={r.photoUrl} size={28} /> {r.name}
            </li>
          ))}
        </ul>
      )}
    </StepCard>
  );
}

/* ------------------------------------------------------------------ */
/* Pannelli laterali                                                   */
/* ------------------------------------------------------------------ */

function MoreOptions(ctx: Ctx) {
  const { act, busy } = ctx;
  const [typed, setTyped] = useState("");
  return (
    <Collapsible title="⚙️ Altre opzioni">
      <div className="flex flex-col gap-3 text-sm">
        <OutfitContestSwitch {...ctx} />
        <Button variant="danger" disabled={busy} onClick={() => confirm("Cancellare tutti i tempi dei minigiochi? Le squadre restano.") && act({ action: "resetChallenges" })}>
          Azzera i minigiochi
        </Button>
        <Button
          variant="danger"
          disabled={busy}
          onClick={() => confirm("Ricominciare la serata? Restano ospiti, squadre e foto; si cancellano minigiochi e tornei outfit.") && act({ action: "reset", keepGuests: true })}
        >
          Ricomincia la serata (tiene gli ospiti)
        </Button>
        <div className="flex flex-col gap-2 rounded-2xl border border-pink/40 p-3">
          <p>
            <b>Azzera tutto</b>: cancella anche ospiti, password e foto. Scrivi AZZERA per confermare.
          </p>
          <input className={inputClass} value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="AZZERA" />
          <Button variant="danger" disabled={busy || typed !== "AZZERA"} onClick={async () => (await act({ action: "reset", keepGuests: false })) && setTyped("")}>
            Azzera tutto
          </Button>
        </div>
      </div>
    </Collapsible>
  );
}
