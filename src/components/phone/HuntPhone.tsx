"use client";

import { useCallback, useEffect, useState } from "react";
import type { QuizResponse } from "@/app/api/hunt/quiz/route";
import { TEAMS, type TeamId } from "@/config/teams";
import { getJson, postJson } from "@/lib/client/api";
import { useNow } from "@/lib/client/useNow";
import { fmtDuration } from "@/lib/format";
import type { HuntMe, StepView } from "@/lib/huntTypes";
import type { HuntState } from "@/lib/types";
import { celebrate } from "../celebrate";
import { STEP_TITLE, StepContent } from "../hunt/StepContent";
import { Button, Card, ErrorText, Notice, Spinner } from "../ui";

/** La caccia vista dal telefono di una squadra. */
export function HuntPhone({ teamId, state, winner }: { teamId: TeamId; state: HuntState | undefined; winner: TeamId | null }) {
  const [me, setMe] = useState<HuntMe | null>(null);
  const [error, setError] = useState<string | null>(null);
  const now = useNow(!!me?.waiting, 500);

  const load = useCallback(() => {
    getJson<HuntMe>(`/api/hunt/me`)
      .then((m) => (setMe(m), setError(null)))
      .catch((e) => setError((e as Error).message));
  }, []);

  // Ricarica gli indizi ogni volta che cambia l'avanzamento pubblico della squadra.
  const version = state
    ? [state.step, state.startAt, state.helpShown.length, state.quizAttempts.length, state.quizSolved.length, state.jollyLeft, winner].join("|")
    : "none";
  useEffect(() => {
    if (version !== "none") load();
  }, [version, load]);

  // Partenza scaglionata: allo scadere del conto alla rovescia ricarica.
  const startIn = me?.waiting ? me.startAt! - now : 0;
  useEffect(() => {
    if (me?.waiting && startIn <= 0) load();
  }, [me?.waiting, startIn, load]);

  useEffect(() => {
    if (me?.next === "won") celebrate([TEAMS[teamId].color, "#ffffff", "#ffd23f"]);
  }, [me?.next, teamId]);

  if (!state) return <Notice emoji="🗺️" title="La caccia sta per cominciare">Tenete il telefono a portata di mano!</Notice>;
  if (!me) return error ? <ErrorText>{error}</ErrorText> : <Spinner label="Carico l'indizio…" />;

  if (me.waiting) {
    return (
      <Notice emoji="⏳" title="Partite tra poco!">
        <p>Grazie al vantaggio delle sfide, le squadre partono in momenti diversi.</p>
        <p className="mt-4 text-6xl font-extrabold tabular-nums text-ink">{fmtDuration(Math.max(0, startIn))}</p>
      </Notice>
    );
  }

  if (me.next === "won") return <Notice emoji="🏆" title="Avete trovato il tesoro!">Siete i campioni della caccia! 🎉</Notice>;
  if (me.next === "lost" && winner) {
    return <Notice emoji="🏁" title={`${TEAMS[winner].article} hanno trovato il tesoro!`}>La caccia è finita. Guardate lo schermo!</Notice>;
  }

  const current = me.steps.find((s) => s.n === me.current)!;
  const history = me.steps.filter((s) => s.done).reverse();

  return (
    <div className="flex flex-col gap-4">
      {state.sabotage && state.step === 0 && (
        <div className="rounded-2xl border-2 border-pink bg-pink/15 p-3 text-center">
          <p className="font-extrabold text-pink">😈 Siete stati sabotati!</p>
          <p>{state.sabotage}</p>
        </div>
      )}
      <div className="flex items-center justify-between text-sm">
        <span className="font-bold">
          Tappa {me.current + 1} di {me.totalSteps}
        </span>
        {me.jollyLeft > 0 && <span className="rounded-full bg-white/10 px-3 py-1">🃏 {me.jollyLeft} jolly</span>}
      </div>

      <Card key={current.n} className="animate-pop">
        <h2 className="mb-4 text-center text-lg font-extrabold uppercase tracking-wide text-muted">{STEP_TITLE[current.kind]}</h2>
        <StepContent step={current} />
        <HelpBox step={current} jollyLeft={me.jollyLeft} onDone={load} />
      </Card>

      <NextAction me={me} step={current} onDone={load} />

      {history.length > 0 && (
        <details className="rounded-3xl border border-line bg-card/60 p-4">
          <summary className="cursor-pointer font-bold">📜 Indizi già risolti ({history.length})</summary>
          <ol className="mt-3 flex flex-col gap-4">
            {history.map((s) => (
              <li key={s.n} className="border-t border-line pt-3">
                <p className="mb-2 text-sm font-bold text-muted">
                  Tappa {s.n + 1} · {STEP_TITLE[s.kind]}
                </p>
                <StepContent step={s} compact />
              </li>
            ))}
          </ol>
        </details>
      )}
    </div>
  );
}

function HelpBox({ step, jollyLeft, onDone }: { step: StepView; jollyLeft: number; onDone: () => void }) {
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (step.help) {
    return (
      <p className="mt-4 rounded-2xl bg-yellow/15 p-3 text-center">
        💡 <b>Aiuto:</b> {step.help}
      </p>
    );
  }
  if (!step.hasHelp || jollyLeft <= 0 || step.kind === "finale") return null;

  const use = async () => {
    setBusy(true);
    setError(null);
    try {
      await postJson(`/api/hunt/jolly`, {});
      onDone();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
      setConfirm(false);
    }
  };

  return (
    <div className="mt-4 flex flex-col items-center gap-2">
      {confirm ? (
        <div className="flex gap-2">
          <Button onClick={use} disabled={busy}>
            Sì, usa un jolly
          </Button>
          <Button variant="ghost" onClick={() => setConfirm(false)}>
            No
          </Button>
        </div>
      ) : (
        <button onClick={() => setConfirm(true)} className="text-sm text-muted underline">
          🃏 Siete bloccati? Usate un jolly per un aiuto
        </button>
      )}
      <ErrorText>{error}</ErrorText>
    </div>
  );
}

/** Cosa fare per passare alla tappa successiva. */
function NextAction({ me, step, onDone }: { me: HuntMe; step: StepView; onDone: () => void }) {
  if (me.next === "darts") {
    return (
      <Card className="text-center">
        <p className="text-lg font-bold">🎯 Andate dal festeggiato!</p>
        <p className="text-muted">Quando superate la soglia, il prossimo indizio arriva da solo.</p>
      </Card>
    );
  }
  if (me.next === "treasure") {
    return (
      <Card className="text-center">
        <p className="text-2xl font-extrabold">🏃 Correte!</p>
        <p className="text-muted">Il primo che arriva al tesoro vince.</p>
      </Card>
    );
  }
  if (me.next === "quiz" && step.kind === "quiz") return <QuizPad step={step} onDone={onDone} />;
  return <CodeForm onDone={onDone} />;
}

function QuizPad({ step, onDone }: { step: Extract<StepView, { kind: "quiz" }>; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [penalty, setPenalty] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const answer = async (option: string) => {
    setBusy(true);
    setError(null);
    try {
      const r = await postJson<QuizResponse>(`/api/hunt/quiz`, { option });
      if (!r.correct) setPenalty(r.penalty);
      onDone();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (penalty) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-3xl border-4 border-pink bg-pink/15 p-5 text-center animate-pop">
        <div className="text-6xl">🙈</div>
        <p className="text-xl font-extrabold">{penalty}</p>
        <Button onClick={() => setPenalty(null)} className="w-full">
          Fatto! Riproviamo
        </Button>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-2">
      {step.opzioni.map((o) => {
        const out = step.eliminated.includes(o);
        return (
          <Button key={o} variant={out ? "ghost" : "secondary"} disabled={busy || out} onClick={() => answer(o)} className={`py-4 text-2xl ${out ? "line-through" : ""}`}>
            {o}
          </Button>
        );
      })}
      <ErrorText>{error}</ErrorText>
    </div>
  );
}

function CodeForm({ onDone }: { onDone: () => void }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const r = await postJson<{ ok: boolean; message: string }>(`/api/hunt/code`, { code });
      setMessage({ ok: r.ok, text: r.message });
      if (r.ok) {
        setCode("");
        onDone();
      }
    } catch (err) {
      setMessage({ ok: false, text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <form onSubmit={submit} className="flex flex-col gap-3">
        <label htmlFor="slip-code" className="text-center font-bold">
          📝 Avete trovato il foglietto? Scrivete il codice
        </label>
        <input
          id="slip-code"
          inputMode="numeric"
          autoComplete="off"
          maxLength={6}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
          placeholder="0000"
          className="rounded-2xl border border-line bg-night px-4 py-3 text-center font-mono text-4xl tracking-[0.5em] outline-none focus:border-pink"
        />
        <Button type="submit" disabled={busy || code.length < 4} className="text-lg">
          {busy ? "Controllo…" : "Sblocca"}
        </Button>
        {message && (
          <p className={`rounded-xl px-3 py-2 text-center ${message.ok ? "bg-green/15 text-green" : "bg-pink/15 text-pink"}`}>{message.text}</p>
        )}
      </form>
    </Card>
  );
}
