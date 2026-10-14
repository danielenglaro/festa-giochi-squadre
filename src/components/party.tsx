"use client";

import type { CSSProperties, ReactNode } from "react";
import { TEAM_IDS, TEAMS, type TeamId } from "@/config/teams";
import { initials } from "@/lib/format";
import type { TeamNumbers } from "@/lib/ranking";

/** Foto dell'ospite, o le iniziali se manca. */
export function Avatar({ name, src, size = 48, ring }: { name: string; src: string | null; size?: number; ring?: string }) {
  const style: CSSProperties = { width: size, height: size, boxShadow: ring ? `0 0 0 3px ${ring}` : undefined };
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element -- foto servite dalle nostre API, già compresse
    <img src={src} alt={name} style={style} className="shrink-0 rounded-full bg-night-2 object-cover" />
  ) : (
    <span style={{ ...style, fontSize: size * 0.38 }} className="flex shrink-0 items-center justify-center rounded-full bg-white/10 font-bold text-muted">
      {initials(name)}
    </span>
  );
}

/** Etichetta colorata di una squadra. */
export function TeamChip({ teamId, className = "" }: { teamId: TeamId; className?: string }) {
  const t = TEAMS[teamId];
  return (
    <span className={`inline-flex items-center rounded-full px-3 py-1 font-bold ${className}`} style={{ background: t.color, color: t.ink }}>
      {t.name}
    </span>
  );
}

/** Sfondo a tutto schermo nel colore della squadra (dopo l'annuncio). */
export function TeamBackdrop({ teamId }: { teamId: TeamId | null }) {
  if (!teamId) return null;
  const c = TEAMS[teamId].color;
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 transition-colors duration-1000"
      style={{
        background: `radial-gradient(50rem 35rem at 50% -10%, ${c}cc, transparent 70%), radial-gradient(40rem 30rem at 50% 120%, ${c}88, transparent 70%), linear-gradient(${c}33, ${c}33), var(--color-night)`,
      }}
    />
  );
}

/**
 * Classifica a barre orizzontali, una riga per squadra, ordinata dal primo all'ultimo.
 * Le righe scorrono quando cambia chi è in testa; ogni barra ha nome e valore scritti, così il colore
 * non è mai l'unico modo per riconoscere la squadra.
 */
export function TeamBars({
  values,
  order,
  max,
  unit = "punti",
  big = false,
  highlight,
  caption,
  format = String,
  pending = [],
}: {
  values: TeamNumbers;
  /** Ordine delle righe: dalla migliore alla peggiore (per i tempi, dal più basso). */
  order: TeamId[];
  /** Fondo scala (almeno 1). */
  max?: number;
  unit?: string;
  big?: boolean;
  highlight?: TeamId | null;
  caption?: string;
  /** Come scrivere il valore (es. un tempo "1:23.4"). */
  format?: (value: number) => string;
  /** Squadre che non hanno ancora un valore: al posto del numero "da giocare". */
  pending?: TeamId[];
}) {
  const top = Math.max(1, max ?? 0, ...TEAM_IDS.map((t) => values[t]));
  const row = big ? 96 : 52;
  return (
    <figure className="w-full">
      {caption && <figcaption className={`mb-3 font-bold text-muted ${big ? "text-2xl" : "text-sm"}`}>{caption}</figcaption>}
      <div className="relative w-full" style={{ height: row * TEAM_IDS.length }} aria-hidden>
        {TEAM_IDS.map((t) => {
          const team = TEAMS[t];
          const pos = order.indexOf(t);
          const pct = (values[t] / top) * 100;
          return (
            <div
              key={t}
              className="absolute inset-x-0 flex items-center gap-3 transition-transform duration-700 ease-out"
              style={{ height: row, transform: `translateY(${pos * row}px)` }}
            >
              <span className={`shrink-0 text-right font-extrabold tabular-nums text-muted ${big ? "w-14 text-4xl" : "w-7 text-lg"}`}>{pos + 1}°</span>
              <span className={`shrink-0 font-bold ${big ? "w-40 text-4xl" : "w-16 text-base"} ${highlight === t ? "text-ink" : "text-ink/90"}`}>
                {team.name}
              </span>
              <div className={`relative flex-1 ${big ? "h-14" : "h-7"}`}>
                <div className="absolute inset-0 rounded-md bg-white/5" />
                <div
                  className="absolute inset-y-0 left-0 rounded-r-md ring-1 ring-white/50 transition-[width] duration-700 ease-out"
                  style={{ width: `${Math.max(pct, values[t] > 0 ? 2 : 0)}%`, background: team.color }}
                />
              </div>
              <span className={`shrink-0 text-right font-extrabold tabular-nums ${big ? "w-48 text-5xl" : "w-20 text-lg"}`}>
                {pending.includes(t) ? <span className={`font-normal text-muted ${big ? "text-2xl" : "text-xs"}`}>da giocare</span> : format(values[t])}
              </span>
            </div>
          );
        })}
      </div>
      <table className="sr-only">
        <caption>{caption ?? "Classifica"}</caption>
        <thead>
          <tr>
            <th>Posizione</th>
            <th>Squadra</th>
            <th>{unit}</th>
          </tr>
        </thead>
        <tbody>
          {order.map((t, i) => (
            <tr key={t}>
              <td>{i + 1}</td>
              <td>{TEAMS[t].name}</td>
              <td>{format(values[t])}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

/** Barra di avanzamento nella caccia (step completati su totale), senza indizi. */
export function HuntProgress({ teamId, done, total, big = false, children }: { teamId: TeamId; done: number; total: number; big?: boolean; children?: ReactNode }) {
  const team = TEAMS[teamId];
  return (
    <div className="flex flex-col gap-1">
      <div className={`flex items-baseline justify-between font-bold ${big ? "text-4xl" : "text-base"}`}>
        <span>{team.name}</span>
        <span className="tabular-nums text-muted">
          {done}/{total}
        </span>
      </div>
      <div className={`flex gap-1 ${big ? "h-10" : "h-4"}`} role="img" aria-label={`${team.name}: ${done} step su ${total}`}>
        {Array.from({ length: total }, (_, i) => (
          <div
            key={i}
            className="flex-1 rounded-sm ring-1 ring-white/30 transition-colors duration-700"
            style={{ background: i < done ? team.color : "rgb(255 255 255 / 0.06)" }}
          />
        ))}
      </div>
      {children}
    </div>
  );
}
