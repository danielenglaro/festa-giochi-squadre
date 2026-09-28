"use client";

import { fmtScore, joinNames } from "@/lib/format";
import type { PerformanceResult, PersonResult } from "@/lib/scoring";
import type { StatCard } from "@/lib/stats";
import type { EventDoc } from "@/lib/types";
import { Card } from "./ui";

export const MEDALS: Record<number, string> = { 1: "🥇", 2: "🥈", 3: "🥉" };

export function FinalRanking({
  items,
  event,
  compact = false,
}: {
  items: PerformanceResult[];
  event: EventDoc;
  compact?: boolean;
}) {
  return (
    <Card>
      <h3 className={`mb-3 font-extrabold ${compact ? "text-xl" : "text-3xl"}`}>🏆 Classifica finale</h3>
      <ol className="flex flex-col gap-2">
        {items.map((r) => (
          <li
            key={r.id}
            className={`flex items-center gap-3 rounded-2xl px-3 ${compact ? "py-2" : "py-3 text-2xl"} ${
              r.rank === 1 ? "bg-gold/15 border border-gold/40" : "bg-white/5"
            }`}
          >
            <span className={`w-10 text-center font-extrabold ${compact ? "" : "text-3xl"}`}>{r.rank ? (MEDALS[r.rank] ?? `${r.rank}°`) : "–"}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-bold">{joinNames(r.performerNames)}</span>
              {r.title && <span className="block truncate text-sm text-muted">{r.title}</span>}
            </span>
            <span className="text-right">
              <span className="block font-extrabold tabular-nums">{r.avg != null ? fmtScore(r.avg) : "n.c."}</span>
              <span className="block text-xs text-muted">
                {r.voteCount} {r.voteCount === 1 ? "voto" : "voti"}
                {r.rank === null && r.voteCount > 0 && ` · min ${event.settings.minVotes}`}
              </span>
            </span>
          </li>
        ))}
      </ol>
    </Card>
  );
}

export function PeopleRanking({ items, big = false }: { items: PersonResult[]; big?: boolean }) {
  return (
    <ol className="flex flex-col gap-2">
      {items.map((p) => (
        <li key={p.key} className={`flex items-center gap-3 rounded-2xl bg-white/5 px-4 ${big ? "py-3 text-3xl" : "py-2"}`}>
          <span className="w-12 text-center font-extrabold">{MEDALS[p.rank] ?? `${p.rank}°`}</span>
          <span className="flex-1 truncate font-bold">{p.name}</span>
          {p.performances > 1 && <span className="text-base text-muted">×{p.performances}</span>}
          <span className="font-extrabold tabular-nums">{fmtScore(p.score)}</span>
        </li>
      ))}
    </ol>
  );
}

/** Istogramma a serie singola: un solo colore, etichetta solo sui picchi, valore esatto al passaggio. */
export function Histogram({ data, big = false }: { data: { score: number; count: number }[]; big?: boolean }) {
  const max = Math.max(1, ...data.map((d) => d.count));
  return (
    <figure>
      <div className={`flex items-end gap-[2px] border-b border-line ${big ? "h-64" : "h-32"}`} role="img" aria-label="Distribuzione dei voti">
        {data.map((d) => (
          <div key={d.score} className="group relative flex h-full flex-1 flex-col items-center justify-end">
            <span
              className={`mb-1 font-bold tabular-nums text-ink transition-opacity ${big ? "text-2xl" : "text-xs"} ${
                d.count === max ? "opacity-100" : "opacity-0 group-hover:opacity-100"
              }`}
            >
              {d.count}
            </span>
            <div
              className="w-3/4 rounded-t-[4px] bg-cyan transition-all group-hover:brightness-125"
              style={{ height: `${(d.count / max) * 85}%`, minHeight: d.count ? 4 : 0 }}
              title={`${d.count} ${d.count === 1 ? "voto" : "voti"} da ${d.score}`}
            />
          </div>
        ))}
      </div>
      <div className="flex gap-[2px] pt-1">
        {data.map((d) => (
          <span key={d.score} className={`flex-1 text-center text-muted tabular-nums ${big ? "text-xl" : "text-xs"}`}>
            {d.score}
          </span>
        ))}
      </div>
      <table className="sr-only">
        <caption>Numero di voti per punteggio</caption>
        <tbody>
          {data.map((d) => (
            <tr key={d.score}>
              <th scope="row">{d.score}</th>
              <td>{d.count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

export function StatCardView({ stat, big = false }: { stat: StatCard; big?: boolean }) {
  return (
    <div className={big ? "flex flex-col items-center gap-6 text-center" : "flex flex-col gap-1"}>
      <div className={big ? "text-9xl animate-pop" : "text-3xl"}>{stat.emoji}</div>
      <h3 className={`font-bold uppercase tracking-widest text-muted ${big ? "text-3xl" : "text-xs"}`}>{stat.title}</h3>
      <p className={`font-extrabold leading-tight ${big ? "text-6xl text-yellow animate-slide-up" : "text-xl"}`}>{stat.headline}</p>
      {stat.histogram && (
        <div className={big ? "w-full max-w-3xl" : "my-2"}>
          <Histogram data={stat.histogram} big={big} />
        </div>
      )}
      <p className={big ? "max-w-3xl text-3xl text-muted" : "text-sm text-muted"}>{stat.detail}</p>
    </div>
  );
}

export function StatList({ stats }: { stats: StatCard[] }) {
  if (!stats.length) return null;
  return (
    <div className="flex flex-col gap-3">
      {stats.map((s) => (
        <Card key={s.id}>
          <StatCardView stat={s} />
        </Card>
      ))}
    </div>
  );
}
