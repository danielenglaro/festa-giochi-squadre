"use client";

import { useState } from "react";
import type { QuizResponse } from "@/app/api/hunt/quiz/route";
import type { HuntMe, StepView } from "@/lib/huntTypes";
import { Button, Card, ErrorText } from "../ui";
import { STEP_TITLE, StepContent } from "./StepContent";

/** Cosa fa la squadra dal telefono: inserire il codice di un foglietto, rispondere al quiz. */
export interface HuntActions {
  code: (code: string) => Promise<{ ok: boolean; message: string }>;
  quiz: (option: string) => Promise<QuizResponse>;
}

/**
 * La schermata della caccia di una squadra: la tappa corrente e cosa fare per andare avanti.
 * La usano sia il telefono vero sia l'anteprima della regia, così si vede esattamente la stessa cosa.
 */
export function HuntScreen({ me, actions, onChanged }: { me: HuntMe; actions: HuntActions; onChanged: () => void }) {
  const current = me.steps.find((s) => s.n === me.current)!;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm font-bold">
        Tappa {me.current + 1} di {me.totalSteps}
      </p>

      <Card key={current.n} className="animate-pop">
        <h2 className="mb-4 text-center text-lg font-extrabold uppercase tracking-wide text-muted">{current.titolo ?? STEP_TITLE[current.kind]}</h2>
        <StepContent step={current} />
        {current.help && (
          <p className="mt-4 rounded-2xl bg-yellow/15 p-3 text-center">
            💡 <b>Aiuto:</b> {current.help}
          </p>
        )}
      </Card>

      <NextAction me={me} step={current} actions={actions} onDone={onChanged} />

    </div>
  );
}

/** Cosa fare per passare alla tappa successiva. */
function NextAction({ me, step, actions, onDone }: { me: HuntMe; step: StepView; actions: HuntActions; onDone: () => void }) {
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
  if (me.next === "quiz" && step.kind === "quiz") return <QuizPad step={step} actions={actions} onDone={onDone} />;
  return <CodeForm actions={actions} onDone={onDone} />;
}

function QuizPad({ step, actions, onDone }: { step: Extract<StepView, { kind: "quiz" }>; actions: HuntActions; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [penalty, setPenalty] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const answer = async (option: string) => {
    setBusy(true);
    setError(null);
    try {
      const r = await actions.quiz(option);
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

  if (!step.opzioni) return <OpenAnswer tried={step.eliminated} busy={busy} error={error} onAnswer={answer} />;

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

/** Domanda aperta: la squadra scrive la risposta, quelle sbagliate restano barrate sotto. */
function OpenAnswer({ tried, busy, error, onAnswer }: { tried: string[]; busy: boolean; error: string | null; onAnswer: (a: string) => Promise<void> }) {
  const [text, setText] = useState("");
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onAnswer(text.trim());
    setText("");
  };
  return (
    <Card>
      <form onSubmit={submit} className="flex flex-col gap-3">
        <label htmlFor="quiz-answer" className="text-center font-bold">
          ✍️ Scrivete la vostra risposta.
        </label>
        <input
          id="quiz-answer"
          autoComplete="off"
          maxLength={60}
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="rounded-2xl border border-line bg-night px-4 py-3 text-center text-3xl font-bold outline-none focus:border-pink"
        />
        <Button type="submit" disabled={busy || !text.trim()} className="text-lg">
          {busy ? "Controllo…" : "Rispondi"}
        </Button>
        <ErrorText>{error}</ErrorText>
        {tried.length > 0 && <p className="text-center text-muted">Già provate: {tried.map((t, i) => <s key={i} className="mx-1">{t}</s>)}</p>}
      </form>
    </Card>
  );
}

function CodeForm({ actions, onDone }: { actions: HuntActions; onDone: () => void }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const r = await actions.code(code);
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
          📝 Trovato il foglietto? Scrivete il codice.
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
