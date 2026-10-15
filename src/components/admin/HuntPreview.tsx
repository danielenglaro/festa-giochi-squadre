"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { TEAM_IDS, TEAMS, isTeamId, type TeamId } from "@/config/teams";
import { DARTS_BY_POSITION } from "@/lib/advantage";
import { CODE_MESSAGES } from "@/lib/codes";
import { checkStepCode, codeLockMs, foundSlips, huntMe, newHuntDoc, quizAnswerOk, quizRetryAt, requirement, type MediaKind } from "@/lib/hunt";
import type { HuntStep } from "@/lib/huntTypes";
import type { QuizAttempt } from "@/lib/types";
import { HuntScreen, type HuntActions } from "../hunt/HuntScreen";
import { STEP_TITLE } from "../hunt/StepContent";
import { TeamChip } from "../party";
import { Button, Card, ErrorText, Shell, Spinner } from "../ui";
import { AdminGate, useHuntInfo } from "./useAdmin";

export default function HuntPreview() {
  return <AdminGate>{() => <Preview />}</AdminGate>;
}

/** Stato simulato di una squadra: vive solo in questa pagina, la partita vera non viene toccata. */
interface Sim {
  step: number;
  help: number[];
  solved: number[];
  attempts: QuizAttempt[];
  wrongStreak: number;
  codeLockUntil: number;
}
const freshSim = (step = 0): Sim => ({ step, help: [], solved: [], attempts: [], wrongStreak: 0, codeLockUntil: 0 });

/** Squadra e tappa restano nell'indirizzo: ricaricando (o dopo una modifica) si torna allo stesso punto. */
function readUrl(): { team: TeamId; step: number } {
  const q = new URLSearchParams(window.location.search);
  const team = q.get("team");
  const step = Number(q.get("step"));
  return { team: isTeamId(team) ? team : "rossi", step: Number.isInteger(step) && step >= 0 && step < 8 ? step : 0 };
}

/** Ogni quanto rileggere i contenuti: così una modifica agli indizi compare da sola. */
const REFRESH_MS = 2000;

function Preview() {
  const { info, error, reload } = useHuntInfo();
  const [team, setTeam] = useState<TeamId>(() => readUrl().team);
  const [sim, setSim] = useState<Sim>(() => freshSim(readUrl().step));
  const [darts, setDarts] = useState(DARTS_BY_POSITION[1]);

  useEffect(() => {
    history.replaceState(null, "", `?team=${team}&step=${sim.step}`);
  }, [team, sim.step]);

  useEffect(() => {
    const id = setInterval(() => document.visibilityState === "visible" && reload(), REFRESH_MS);
    return () => clearInterval(id);
  }, [reload]);

  if (error) return <ErrorText>{error}</ErrorText>;
  if (!info) return <Spinner />;

  const steps = info.steps[team];
  const step = steps[sim.step];
  const codes = Object.fromEntries(info.slips.map((s) => [s.id, s.code]));
  const doc = {
    ...newHuntDoc({ startAt: 0, darts }),
    step: sim.step,
    helpShown: sim.help,
    quizSolved: sim.solved,
    quizAttempts: sim.attempts,
    wrongStreak: sim.wrongStreak,
    codeLockUntil: sim.codeLockUntil,
  };
  const media = (n: number, kind: MediaKind) => {
    const id = `${team}-${n}-${kind}`;
    return info.media[id] ? `/api/hunt/media/${id}?v=${info.media[id]}` : null;
  };
  // Partenza a 0: nell'anteprima la squadra è sempre già partita.
  const me = huntMe(team, steps, doc, 0, media, null);
  const next = requirement(step, doc);

  const goTo = (t: TeamId, n: number) => {
    setTeam(t);
    setSim(freshSim(n));
  };
  const advance = () => setSim((s) => ({ ...s, step: Math.min(s.step + 1, steps.length - 1) }));

  // Le stesse regole del server, ma solo su questa pagina.
  const actions: HuntActions = {
    code: async (raw) => {
      const wait = sim.codeLockUntil - Date.now();
      if (wait > 0) throw new Error(`Codice sbagliato: riprovate tra ${Math.ceil(wait / 1000)} secondi`);
      const check = checkStepCode(raw, step, TEAMS[team].prefix, foundSlips(steps, doc), codes);
      if (check === "wrong") {
        const streak = sim.wrongStreak + 1;
        setSim((s) => ({ ...s, wrongStreak: streak, codeLockUntil: Date.now() + codeLockMs(streak) }));
      }
      if (check !== "ok") return { ok: false, message: CODE_MESSAGES[check] };
      if (next === "quiz") return { ok: false, message: "Prima rispondete alla domanda del quiz!" };
      setSim((s) => ({ ...s, wrongStreak: 0 }));
      advance();
      return { ok: true, message: "Foglietto giusto! Ecco il prossimo indizio 🎉" };
    },
    quiz: async (option) => {
      if (step.tipo !== "quiz") throw new Error("Non c'è nessun quiz da risolvere adesso");
      const wait = (quizRetryAt({ quizAttempts: sim.attempts }, step.n) ?? 0) - Date.now();
      if (wait > 0) throw new Error(`Aspettate ancora ${Math.ceil(wait / 1000)} secondi prima di riprovare`);
      if (quizAnswerOk(step, option)) {
        setSim((s) => ({ ...s, solved: [...s.solved, step.n] }));
        if (!step.foglietto) advance();
        return { correct: true };
      }
      setSim((s) => ({ ...s, attempts: [...s.attempts, { n: step.n, option, at: Date.now() }] }));
      return { correct: false };
    },
  };

  return (
    <Shell wide>
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-3xl font-extrabold">🔍 Anteprima indizi</h1>
        <span className="flex gap-2 text-sm">
          <Link href="/admin" className="rounded-xl bg-white/5 px-3 py-1.5">
            ← Regia
          </Link>
          <Link href="/admin/prepara" className="rounded-xl bg-white/5 px-3 py-1.5">
            🧭 Prepara la caccia
          </Link>
        </span>
      </header>
      <p className="-mt-2 text-sm text-muted">
        Il telefono qui sotto mostra esattamente quello che vedrà la squadra. Puoi giocarci: codici, quiz e freccette restano solo in questa pagina. Le modifiche agli indizi
        compaiono da sole.
      </p>
      {info.missingPlaceholders.length > 0 && (
        <p className="rounded-xl bg-yellow/15 p-3 text-sm">⏳ Da decidere: {info.missingPlaceholders.join(", ")}</p>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[16rem_390px_minmax(0,1fr)] lg:items-start">
        <StepList team={team} current={sim.step} steps={info.steps} onPick={goTo} />
        <PhoneFrame team={team}>
          <HuntScreen key={team} me={me} actions={actions} onChanged={() => {}} />
        </PhoneFrame>
        <div className="flex flex-col gap-4">
          <Controls
            next={next}
            darts={darts}
            setDarts={setDarts}
            hasHelp={!!step.aiuto}
            helpOn={sim.help.includes(step.n)}
            toggleHelp={() => setSim((s) => ({ ...s, help: s.help.includes(step.n) ? s.help.filter((n) => n !== step.n) : [...s.help, step.n] }))}
            onDarts={advance}
            onRestart={() => setSim((s) => ({ ...s, help: s.help.filter((n) => n !== step.n), solved: s.solved.filter((n) => n !== step.n), attempts: s.attempts.filter((a) => a.n !== step.n) }))}
            canPrev={sim.step > 0}
            canNext={sim.step < steps.length - 1}
            onPrev={() => goTo(team, sim.step - 1)}
            onNext={() => goTo(team, sim.step + 1)}
          />
          <Backstage step={step} code={step.foglietto ? codes[step.foglietto] : null} media={media} />
        </div>
      </div>
    </Shell>
  );
}

function StepList({ team, current, steps, onPick }: { team: TeamId; current: number; steps: Record<TeamId, HuntStep[]>; onPick: (t: TeamId, n: number) => void }) {
  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex flex-wrap gap-1.5">
        {TEAM_IDS.map((t) => (
          <button key={t} onClick={() => onPick(t, 0)} className={t === team ? "" : "opacity-40 hover:opacity-80"} aria-pressed={t === team}>
            <TeamChip teamId={t} className="text-sm" />
          </button>
        ))}
      </div>
      <ol className="flex flex-col gap-1">
        {steps[team].map((s) => (
          <li key={s.n}>
            <button
              onClick={() => onPick(team, s.n)}
              className={`w-full rounded-xl px-3 py-2 text-left text-sm ${s.n === current ? "bg-pink font-bold text-night" : "bg-white/5 hover:bg-white/10"}`}
            >
              <span className="block">
                {s.n + 1}. {s.titolo ?? STEP_TITLE[s.tipo]}
              </span>
              <span className={`block truncate text-xs ${s.n === current ? "text-night/80" : "text-muted"}`}>→ {s.nascondiglio}</span>
            </button>
          </li>
        ))}
      </ol>
    </Card>
  );
}

/** Un telefono finto, con lo sfondo della squadra come lo vedono loro. */
function PhoneFrame({ team, children }: { team: TeamId; children: React.ReactNode }) {
  const c = TEAMS[team].color;
  return (
    <div
      className="relative mx-auto h-[780px] w-[390px] transform-gpu overflow-y-auto rounded-[2.75rem] border-[10px] border-black/70 p-4 shadow-2xl"
      style={{ background: `radial-gradient(30rem 22rem at 50% -10%, ${c}cc, transparent 70%), linear-gradient(${c}33, ${c}33), var(--color-night)` }}
    >
      <div className="mb-4 flex items-center justify-between rounded-2xl bg-black/25 px-3 py-2 text-sm">
        <b>Squadra {TEAMS[team].name}</b>
        <span className="text-muted">anteprima</span>
      </div>
      {children}
    </div>
  );
}

function Controls(p: {
  next: string;
  darts: number;
  setDarts: (n: number) => void;
  hasHelp: boolean;
  helpOn: boolean;
  toggleHelp: () => void;
  onDarts: () => void;
  onRestart: () => void;
  canPrev: boolean;
  canNext: boolean;
  onPrev: () => void;
  onNext: () => void;
}) {
  return (
    <Card className="flex flex-col gap-3 p-4">
      <h2 className="font-extrabold">🎮 Simula</h2>
      <div className="flex flex-wrap gap-2">
        <Button variant="ghost" className="px-3 py-2 text-sm" disabled={!p.canPrev} onClick={p.onPrev}>
          ◀ Tappa prima
        </Button>
        <Button variant="ghost" className="px-3 py-2 text-sm" disabled={!p.canNext} onClick={p.onNext}>
          Tappa dopo ▶
        </Button>
        <Button variant="ghost" className="px-3 py-2 text-sm" onClick={p.onRestart}>
          ↺ Ricomincia la tappa
        </Button>
      </div>
      {p.hasHelp && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="h-5 w-5 accent-pink" checked={p.helpOn} onChange={p.toggleHelp} />
          💡 Il regista ha inviato l&apos;aiuto
        </label>
      )}
      {p.next === "darts" && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span>Soglia della squadra:</span>
          {DARTS_BY_POSITION.map((d) => (
            <button key={d} onClick={() => p.setDarts(d)} className={`rounded-full px-3 py-1 font-bold ${d === p.darts ? "bg-yellow text-night" : "bg-white/10"}`}>
              {d}
            </button>
          ))}
          <Button className="px-3 py-2 text-sm" onClick={p.onDarts}>
            🎯 Freccette superate
          </Button>
        </div>
      )}
      <p className="text-xs text-muted">Per andare avanti come la squadra: scrivi nel telefono il codice del foglietto (lo trovi qui sotto).</p>
    </Card>
  );
}

/** Dietro le quinte: quello che la squadra non vede. */
function Backstage({ step, code, media }: { step: HuntStep; code: string | null; media: (n: number, kind: MediaKind) => string | null }) {
  const rows: [string, React.ReactNode][] = [["Porta a", step.nascondiglio]];
  if (step.codice) rows.push(["Codice (senza foglietto)", step.codice]);
  if (step.foglietto) rows.push(["Foglietto", `${step.foglietto} · codice ${code || "— (genera i codici)"}${step.zona ? ` · ${step.zona}` : ""}`]);
  if (step.tipo === "cifrato" && step.soluzione) rows.push(["Soluzione", step.soluzione]);
  if (step.tipo === "cifrato" && step.testo_chiaro) rows.push(["Testo in chiaro", step.testo_chiaro]);
  if (step.tipo === "rebus" || step.tipo === "classifica") rows.push(["Soluzione", step.soluzione]);
  if (step.tipo === "finale" && step.soluzione) rows.push(["Soluzione", step.soluzione]);
  if (step.tipo === "quiz") {
    rows.push(["Risposta giusta", [step.corretta, ...(step.accetta ?? [])].join(" · ") + (step.opzioni ? "" : " (risposta aperta)")]);
    rows.push(["Dopo la risposta giusta", step.testo_successo ?? "Si passa subito alla tappa dopo (nessun foglietto)"]);
  }
  if (step.tipo === "vocale") {
    rows.push(["Cosa dice il vocale", step.testo_registrazione]);
    rows.push(["File", `assets/${step.audio}_contrario.mp3 ${media(step.n, "reversed") ? "✅" : "❌"} · _originale ${media(step.n, "original") ? "✅" : "❌"}`]);
  }
  if (step.tipo === "foto_zoom") rows.push(["Foto", `${step.cosaFotografare} ${media(step.n, "image") ? "✅" : "❌ manca"}`]);
  rows.push(["Aiuto", step.aiuto ?? "— nessuno"]);

  return (
    <Card className="flex flex-col gap-2 p-4">
      <h2 className="font-extrabold">🎬 Dietro le quinte · tappa {step.n + 1}</h2>
      <dl className="grid grid-cols-[8rem_minmax(0,1fr)] gap-x-3 gap-y-2 text-sm">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-muted">{k}</dt>
            <dd className="whitespace-pre-line">{v}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}
