"use client";

import { useEffect, useRef, useState } from "react";
import type { QuizResponse } from "@/app/api/hunt/quiz/route";
import { TEAMS } from "@/config/teams";
import { useServerNow } from "@/lib/client/useServerClock";
import { CODE_MESSAGES } from "@/lib/codes";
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
  const flash = useUnlockFlash(me.current, !!current.help);

  return (
    <div className="flex flex-col gap-4">
      {flash && <UnlockFlash key={flash.id} kind={flash.kind} color={TEAMS[me.teamId].color} />}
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

type FlashKind = "step" | "help";

/** Si accende quando arriva una nuova tappa o un aiuto dalla regia (non all'apertura della pagina). */
function useUnlockFlash(step: number, hasHelp: boolean): { id: number; kind: FlashKind } | null {
  const seen = useRef({ step, hasHelp });
  const [flash, setFlash] = useState<{ id: number; kind: FlashKind } | null>(null);
  useEffect(() => {
    const prev = seen.current;
    seen.current = { step, hasHelp };
    const kind: FlashKind | null = step > prev.step ? "step" : hasHelp && !prev.hasHelp && step === prev.step ? "help" : null;
    if (!kind) return;
    setFlash({ id: Date.now(), kind });
    navigator.vibrate?.(kind === "step" ? [200, 80, 200, 80, 400] : [100, 60, 100, 60, 100, 60, 300]);
  }, [step, hasHelp]);
  // Lo spegnimento dipende solo dal lampo acceso: altri cambi (es. una risposta in ritardo) non lo lasciano a metà.
  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(null), 2600);
    return () => clearTimeout(t);
  }, [flash]);
  return flash;
}

/** A tutto schermo: una fascia del colore della squadra attraversa lo schermo, poi il messaggio. Si chiude da sola o toccandola. */
function UnlockFlash({ kind, color }: { kind: FlashKind; color: string }) {
  const [closed, setClosed] = useState(false);
  if (closed) return null;
  const [emoji, title, sub] = kind === "step" ? ["🔓", "Nuovo indizio!", "Si riparte!"] : ["💡", "È arrivato un aiuto!", "Guardate sotto l'indizio"];
  return (
    <div className="unlock-flash fixed inset-0 z-50 flex items-center justify-center overflow-hidden" style={{ ["--c" as string]: color }} onClick={() => setClosed(true)}>
      {/* Lampi a tutto schermo del colore della squadra */}
      <div className="unlock-strobe absolute inset-0" />
      {/* Raggi che girano dietro la scritta */}
      <div className="unlock-rays absolute left-1/2 top-1/2 aspect-square w-[260vmax]" />
      {/* Tre fasce che attraversano lo schermo */}
      {[0, 0.18, 0.36].map((delay, i) => (
        <div key={i} className="unlock-swoosh absolute inset-y-[-30%] w-[60%]" style={{ animationDelay: `${delay}s` }} />
      ))}
      {/* Onde d'urto dal centro */}
      {[0.25, 0.55].map((delay) => (
        <div key={delay} className="unlock-ring absolute left-1/2 top-1/2 aspect-square w-40 rounded-full border-[10px]" style={{ animationDelay: `${delay}s` }} />
      ))}
      <div className="unlock-text relative flex flex-col items-center gap-2 rounded-3xl bg-night/70 px-6 py-5 text-center backdrop-blur-sm">
        <span className="text-8xl">{emoji}</span>
        <span className="text-4xl font-extrabold" style={{ textShadow: `0 0 24px ${color}` }}>
          {title}
        </span>
        <span className="text-lg text-muted">{sub}</span>
      </div>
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
  return <CodeForm lockUntil={me.codeLockUntil} fixedCode={!!step.fixedCode} actions={actions} onDone={onDone} />;
}

function QuizPad({ step, actions, onDone }: { step: Extract<StepView, { kind: "quiz" }>; actions: HuntActions; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const now = useServerNow(!!step.retryAt, 250);
  const wait = step.retryAt ? Math.ceil((step.retryAt - now) / 1000) : 0;
  const locked = busy || wait > 0;
  const notice = wait > 0 ? `❌ Risposta sbagliata! Potete riprovare tra ${wait} secondi.` : error;

  const answer = async (option: string) => {
    setBusy(true);
    setError(null);
    try {
      await actions.quiz(option);
      onDone();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (!step.opzioni) return <OpenAnswer busy={busy} wait={wait} error={error} onAnswer={answer} />;

  return (
    <div className="grid grid-cols-1 gap-2">
      {step.opzioni.map((o) => {
        const out = step.eliminated.includes(o);
        return (
          <Button key={o} variant={out ? "ghost" : "secondary"} disabled={locked || out} onClick={() => answer(o)} className={`py-4 text-2xl ${out ? "line-through" : ""}`}>
            {o}
          </Button>
        );
      })}
      <ErrorText>{notice}</ErrorText>
    </div>
  );
}

/** Domanda aperta: la squadra scrive la risposta; dopo una sbagliata il pulsante lascia il posto all'attesa. */
function OpenAnswer({ busy, wait, error, onAnswer }: { busy: boolean; wait: number; error: string | null; onAnswer: (a: string) => Promise<void> }) {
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
        {wait > 0 ? (
          <p className="rounded-2xl bg-pink/15 px-4 py-3 text-center text-lg font-bold text-pink tabular-nums">❌ Risposta sbagliata! Potete riprovare tra {wait} secondi.</p>
        ) : (
          <Button type="submit" disabled={busy || !text.trim()} className="text-lg">
            Rispondi
          </Button>
        )}
        <ErrorText>{error}</ErrorText>
      </form>
    </Card>
  );
}

function CodeForm({ lockUntil, fixedCode, actions, onDone }: { lockUntil: number; fixedCode: boolean; actions: HuntActions; onDone: () => void }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const now = useServerNow(lockUntil > 0, 250);
  const wait = Math.ceil((lockUntil - now) / 1000);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const r = await actions.code(code);
      // Il codice sbagliato lo dice già il conto alla rovescia al posto del pulsante.
      if (r.message !== CODE_MESSAGES.wrong) setMessage({ ok: r.ok, text: r.message });
      if (r.ok) setCode("");
      // Anche col codice sbagliato: il conto alla rovescia arriva subito, senza aspettare il tempo reale.
      onDone();
    } catch (err) {
      const e = err as Error & { status?: number };
      // L'attesa la mostra già il conto alla rovescia al posto del pulsante.
      if (e.status !== 429) setMessage({ ok: false, text: e.message });
      onDone();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <form onSubmit={submit} className="flex flex-col gap-3">
        <label htmlFor="slip-code" className="text-center font-bold">
          {fixedCode ? "🔢 Trovato il numero? Scrivetelo qui." : "📝 Trovato il foglietto? Scrivete il codice."}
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
        {wait > 0 ? (
          <p className="rounded-2xl bg-pink/15 px-4 py-3 text-center text-lg font-bold text-pink tabular-nums">❌ Codice sbagliato! Potete riprovare tra {wait} secondi.</p>
        ) : (
          <Button type="submit" disabled={busy || code.length < (fixedCode ? 1 : 4)} className="text-lg">
            {busy ? "Controllo…" : "Sblocca"}
          </Button>
        )}
        {message && (
          <p className={`rounded-xl px-3 py-2 text-center ${message.ok ? "bg-green/15 text-green" : "bg-pink/15 text-pink"}`}>{message.text}</p>
        )}
      </form>
    </Card>
  );
}
