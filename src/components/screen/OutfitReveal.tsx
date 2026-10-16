"use client";

import { useEffect } from "react";
import { fmtPercent } from "@/lib/format";
import type { OutfitSlide } from "@/lib/outfitSlides";
import type { OutfitResultRow } from "@/lib/server/outfit";
import { celebrate } from "../celebrate";
import { sfx } from "./sound";
import { Avatar } from "../party";

const MEDALS = { 1: "🥇", 2: "🥈", 3: "🥉" } as const;
const PODIUM_TITLE = { 3: "Terzo posto", 2: "Secondo posto", 1: "Il miglior outfit della serata è…" } as const;
const PODIUM_COLOR = { 3: "text-bronze", 2: "text-silver", 1: "text-gold" } as const;

const stats = (r: OutfitResultRow) =>
  `${fmtPercent(r.winRate)} di duelli vinti${r.titles ? ` · campione in ${r.titles} ${r.titles === 1 ? "torneo" : "tornei"}` : ""}`;

/** Una slide della premiazione outfit, pensata per la TV. */
export function OutfitRevealSlide({ slide }: { slide: OutfitSlide }) {
  const isWinner = slide.kind === "podium" && slide.rank === 1;
  useEffect(() => {
    if (!isWinner) return;
    celebrate();
    sfx.cymbal(0.3);
    sfx.fanfare(0.4);
  }, [isWinner]);

  switch (slide.kind) {
    case "intro":
      return (
        <div className="flex flex-col items-center gap-6 text-center">
          <div className="text-9xl animate-wiggle">👑</div>
          <h2 className="text-7xl font-extrabold animate-pop">Il miglior outfit</h2>
          <p className="text-3xl text-muted">
            {slide.voters} tornei giocati, migliaia di dubbi. Ecco com&apos;è andata!
          </p>
        </div>
      );

    case "rest":
      return (
        <div className="flex w-full max-w-5xl flex-col gap-4">
          <h2 className="text-center text-5xl font-extrabold">Ai piedi del podio… ma che stile! 💅</h2>
          <ol className="grid grid-cols-2 gap-3">
            {slide.rows.map((r, i) => (
              <li key={r.key} className="flex items-center gap-4 rounded-3xl bg-white/5 px-5 py-3 animate-slide-up" style={{ animationDelay: `${i * 0.4}s` }}>
                <span className="w-14 text-3xl font-extrabold text-muted">{r.rank}°</span>
                <Avatar name={r.name} src={r.photoUrl} size={72} />
                <span className="min-w-0">
                  <span className="block truncate text-3xl font-bold">{r.name}</span>
                  <span className="block text-xl text-muted">{fmtPercent(r.winRate)}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>
      );

    case "podium":
      return (
        <div className="flex flex-col items-center gap-6 text-center">
          <p className={`text-4xl font-bold uppercase tracking-widest ${PODIUM_COLOR[slide.rank]}`}>{PODIUM_TITLE[slide.rank]}</p>
          <div className="flex flex-wrap items-end justify-center gap-10">
            {slide.rows.map((r, i) => (
              <div key={r.key} className="flex flex-col items-center gap-3 animate-pop" style={{ animationDelay: `${0.8 + i * 0.4}s` }}>
                <div className="relative">
                  {r.photoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element -- foto servite dalle nostre API
                    <img src={r.photoUrl} alt={r.name} className={`rounded-[2rem] object-cover shadow-2xl ${isWinner ? "h-[52vh]" : "h-[42vh]"}`} />
                  ) : (
                    <Avatar name={r.name} src={null} size={280} />
                  )}
                  <span className="absolute -right-6 -top-6 text-8xl">{MEDALS[slide.rank]}</span>
                </div>
                <h2 className={`font-extrabold leading-tight ${isWinner ? "text-7xl" : "text-6xl"}`}>{r.name}</h2>
                {r.character && <p className="text-4xl text-cyan">{r.character}</p>}
                <p className="text-2xl text-muted">{stats(r)}</p>
              </div>
            ))}
          </div>
          {slide.rows.length > 1 && <p className="text-3xl text-muted">Pari merito! 🤝</p>}
        </div>
      );

    case "final":
      return (
        <div className="flex w-full max-w-4xl flex-col gap-4">
          <h2 className="text-center text-5xl font-extrabold">La classifica degli outfit</h2>
          <ol className="flex flex-col gap-2">
            {slide.rows.map((r) => (
              <li key={r.key} className="flex items-center gap-4 rounded-2xl bg-white/5 px-5 py-2 text-2xl">
                <span className="w-12 font-extrabold text-muted">{r.rank <= 3 ? MEDALS[r.rank as 1 | 2 | 3] : `${r.rank}°`}</span>
                <Avatar name={r.name} src={r.photoUrl} size={48} />
                <span className="flex-1 truncate font-bold">
                  {r.name}
                  {r.character && <span className="ml-3 font-normal text-muted">{r.character}</span>}
                </span>
                <span className="font-extrabold tabular-nums">{fmtPercent(r.winRate)}</span>
              </li>
            ))}
          </ol>
          <p className="mt-4 text-center text-4xl font-extrabold">Grazie a tutti e buona festa! 🎉</p>
        </div>
      );
  }
}
