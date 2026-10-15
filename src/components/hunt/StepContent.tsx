"use client";

import { useState } from "react";
import type { ScoreRow, StepView } from "@/lib/huntTypes";
import { arcadeFont } from "./arcadeFont";

/** Il contenuto di uno step della caccia, nel suo formato (indovinello in versi, rebus enorme, cifrato…). */
export function StepContent({ step, compact = false }: { step: StepView; compact?: boolean }) {
  switch (step.kind) {
    case "indovinello":
      return <p className={`whitespace-pre-line text-center italic leading-relaxed ${compact ? "text-base" : "text-xl"}`}>{step.testo}</p>;

    case "classifica":
      // Senza aiuto sono solo righe di testo; l'aiuto le trasforma nella schermata del videogioco.
      return step.help ? <ArcadeBoard rows={step.righe} compact={compact} /> : <PlainScores rows={step.righe} compact={compact} />;

    case "foto_zoom":
      return (
        <div className="flex flex-col gap-3">
          {step.imageUrl ? <ZoomImage src={step.imageUrl} /> : <Missing what="La foto" />}
          <p className="text-center text-lg">{step.didascalia}</p>
        </div>
      );

    case "cifrato":
      return (
        <div className="flex flex-col gap-3">
          {step.istruzione && <p className="text-center text-muted">{step.istruzione}</p>}
          <p
            className={`break-words rounded-2xl bg-black/30 p-4 text-center font-mono font-bold leading-snug tracking-wider ${compact ? "text-lg" : "text-2xl"}`}
            style={step.modalita === "specchio" ? { transform: "scaleX(-1)" } : undefined}
          >
            {step.testo}
          </p>
        </div>
      );

    case "rebus":
      return <p className={`whitespace-pre text-center font-extrabold leading-tight ${rebusSize(step.rebus, compact)}`}>{step.rebus}</p>;

    case "sfida_frecciette":
      return (
        <div className="flex flex-col items-center gap-4">
          <p className="whitespace-pre-line text-center text-lg">{step.testo}</p>
          <div className="flex flex-col items-center rounded-3xl border-4 border-yellow px-8 py-3">
            <span className="text-sm font-bold uppercase tracking-widest text-yellow">La vostra soglia</span>
            <span className="text-6xl font-extrabold tabular-nums">🎯 {step.soglia}</span>
          </div>
        </div>
      );

    case "vocale":
      return (
        <div className="flex flex-col gap-3">
          {step.reversedUrl ? <audio controls src={step.reversedUrl} className="w-full" /> : <Missing what="Il vocale" />}
          {/* L'unica tappa in cui servono internet o un'app (per rovesciare l'audio). */}
          <p className="rounded-xl bg-green/15 px-3 py-1.5 text-center text-sm leading-snug text-green">
            ✅ <b>Solo per questa tappa</b>
            <br />
            potete usare internet e le app.
          </p>
          {step.originalUrl && (
            <div className="rounded-2xl bg-white/5 p-3">
              <p className="mb-2 text-sm font-bold">Il messaggio originale:</p>
              <audio controls src={step.originalUrl} className="w-full" />
            </div>
          )}
        </div>
      );

    case "quiz":
      return (
        <div className="flex flex-col gap-2">
          <p className="text-center text-xl font-bold">{step.domanda}</p>
          {step.successo && <p className="rounded-2xl bg-green/15 p-4 text-center text-lg text-green">{step.successo}</p>}
        </div>
      );

    case "finale":
      return (
        <div className="flex flex-col gap-3">
          {step.rebus && <p className={`whitespace-pre text-center font-extrabold leading-tight ${rebusSize(step.rebus, compact)}`}>{step.rebus}</p>}
          {step.testo && <p className={`whitespace-pre-line text-center text-muted ${compact ? "text-sm" : "text-base"}`}>{step.testo}</p>}
        </div>
      );
  }
}

/** Il rebus non va mai a capo da solo: se una riga è lunga, si rimpicciolisce per stare nel telefono. */
function rebusSize(rebus: string, compact: boolean): string {
  const longest = Math.max(...rebus.split("\n").map((line) => [...line].length));
  if (compact) return longest > 9 ? "text-2xl" : "text-3xl";
  return longest > 9 ? "text-4xl" : "text-6xl";
}

/** Le righe della classifica come semplice testo, senza nessun indizio grafico. */
function PlainScores({ rows, compact }: { rows: ScoreRow[]; compact: boolean }) {
  return (
    <table className={`mx-auto border-separate border-spacing-x-4 tabular-nums ${compact ? "text-base" : "text-xl"}`}>
      <tbody>
        {rows.map((r) => (
          <tr key={r.pos}>
            <td>{r.pos}</td>
            <td>{r.nome}</td>
            <td className="text-right">{r.punti}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Podio oro / argento / bronzo, poi colori neon diversi per riga. */
const ROW_COLORS = ["#ffd23f", "#d7dcef", "#e59866", "#3ee6ff", "#ff4fa3", "#4dffa6", "#b48cff", "#ff9a3d"];

/** La schermata dei record di un vecchio videogioco: sfondo nero, caratteri a blocchi, "INSERT COIN" che lampeggia. */
function ArcadeBoard({ rows, compact }: { rows: ScoreRow[]; compact: boolean }) {
  return (
    <div
      className={`${arcadeFont.className} rounded-xl border-4 border-[#1c1c1c] bg-black px-3 ${compact ? "py-3 text-[9px]" : "py-5 text-[11px]"} leading-loose shadow-[inset_0_0_40px_rgba(62,230,255,0.12)]`}
    >
      <table className="mx-auto border-separate border-spacing-x-3">
        <tbody>
          {rows.map((r, i) => {
            const color = r.nome.includes("?") ? "#ffffff" : ROW_COLORS[i % ROW_COLORS.length];
            return (
              <tr key={r.pos} style={{ color, textShadow: `0 0 6px ${color}99` }}>
                <td>{r.pos}</td>
                <td>{r.nome}</td>
                <td className="text-right tabular-nums">{r.punti}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="mt-4 text-center text-[#ff4fa3] animate-blink" style={{ textShadow: "0 0 8px #ff4fa3" }}>
        INSERT COIN
      </p>
    </div>
  );
}

function Missing({ what }: { what: string }) {
  return <p className="rounded-2xl bg-white/5 p-4 text-center text-muted">{what} non è ancora pronto: chiedete al festeggiato!</p>;
}

/** Foto ingrandibile: toccandola si apre a tutto schermo e si può zoomare. */
function ZoomImage({ src }: { src: string }) {
  const [open, setOpen] = useState(false);
  const [zoom, setZoom] = useState(1);
  return (
    <>
      <button onClick={() => setOpen(true)} className="relative overflow-hidden rounded-2xl">
        {/* eslint-disable-next-line @next/next/no-img-element -- immagine protetta servita dalle nostre API */}
        <img src={src} alt="Dettaglio da riconoscere" className="max-h-[50vh] w-full object-cover" />
        <span className="absolute bottom-2 right-2 rounded-full bg-black/60 px-3 py-1 text-sm">🔍 Ingrandisci</span>
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex flex-col bg-black">
          <div className="flex items-center justify-between p-3">
            <div className="flex gap-2">
              <button onClick={() => setZoom((z) => Math.max(1, z - 0.5))} className="rounded-xl bg-white/10 px-4 py-2 text-xl">−</button>
              <button onClick={() => setZoom((z) => Math.min(5, z + 0.5))} className="rounded-xl bg-white/10 px-4 py-2 text-xl">+</button>
            </div>
            <button onClick={() => (setOpen(false), setZoom(1))} className="rounded-xl bg-white/10 px-4 py-2">Chiudi ✕</button>
          </div>
          <div className="flex-1 overflow-auto" style={{ touchAction: "pan-x pan-y pinch-zoom" }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- immagine protetta servita dalle nostre API */}
            <img src={src} alt="Dettaglio da riconoscere" style={{ width: `${zoom * 100}%`, maxWidth: "none" }} />
          </div>
        </div>
      )}
    </>
  );
}

export const STEP_TITLE: Record<StepView["kind"], string> = {
  indovinello: "🧩 Indovinello",
  classifica: "🧩 Indizio",
  foto_zoom: "🔍 Foto misteriosa",
  cifrato: "🔐 Messaggio cifrato",
  rebus: "🤔 Rebus",
  sfida_frecciette: "🎯 Sfida delle freccette",
  vocale: "🎧 Messaggio vocale",
  quiz: "❓ Quiz",
  finale: "🏁 Ultimo indizio",
};
