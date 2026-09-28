"use client";

import confetti from "canvas-confetti";
import { useEffect } from "react";
import { fmtScore, joinNames } from "@/lib/format";
import type { RevealSlide } from "@/lib/results";
import type { EventDoc } from "@/lib/types";
import { FinalRanking, MEDALS, PeopleRanking, StatCardView } from "./ResultsViews";

const PODIUM_TITLE = { 3: "Terzo posto", 2: "Secondo posto", 1: "E il vincitore è…" } as const;
const PODIUM_COLOR = { 3: "text-bronze", 2: "text-silver", 1: "text-gold" } as const;

function celebrate() {
  const end = Date.now() + 2500;
  const colors = ["#ff4fa3", "#ffd23f", "#3ee6ff", "#4dffa6"];
  (function frame() {
    confetti({ particleCount: 6, angle: 60, spread: 70, origin: { x: 0 }, colors });
    confetti({ particleCount: 6, angle: 120, spread: 70, origin: { x: 1 }, colors });
    if (Date.now() < end) requestAnimationFrame(frame);
  })();
  confetti({ particleCount: 200, spread: 120, origin: { y: 0.6 }, colors });
}

/** Una slide del reveal, pensata per la TV (testo enorme). */
export function RevealSlideView({ slide, event }: { slide: RevealSlide; event: EventDoc }) {
  const isWinner = slide.kind === "podium" && slide.rank === 1;
  useEffect(() => {
    if (isWinner && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) celebrate();
  }, [isWinner]);

  switch (slide.kind) {
    case "intro":
      return (
        <div className="flex flex-col items-center gap-6 text-center">
          <div className="text-9xl animate-wiggle">🥁</div>
          <h2 className="text-7xl font-extrabold animate-pop">Il momento della verità</h2>
          <p className="text-3xl text-muted">Le votazioni sono chiuse. Scopriamo la classifica!</p>
        </div>
      );

    case "rest":
      return (
        <div className="flex w-full max-w-4xl flex-col gap-4">
          <h2 className="text-center text-5xl font-extrabold">Fuori dal podio… ma che grinta! 💪</h2>
          <ol className="flex flex-col gap-3">
            {slide.items.map((r, i) => (
              <li
                key={r.id}
                className="flex items-center gap-4 rounded-3xl bg-white/5 px-6 py-3 text-3xl animate-slide-up"
                style={{ animationDelay: `${i * 0.6}s` }}
              >
                <span className="w-16 font-extrabold text-muted">{r.rank}°</span>
                <span className="flex-1 truncate font-bold">
                  {joinNames(r.performerNames)}
                  {r.title && <span className="ml-3 text-2xl font-normal text-muted">{r.title}</span>}
                </span>
                <span className="font-extrabold tabular-nums">{fmtScore(r.avg!)}</span>
              </li>
            ))}
          </ol>
        </div>
      );

    case "podium":
      return (
        <div className="flex flex-col items-center gap-6 text-center">
          <p className={`text-4xl font-bold uppercase tracking-widest ${PODIUM_COLOR[slide.rank]}`}>{PODIUM_TITLE[slide.rank]}</p>
          <div className={`text-[10rem] leading-none ${isWinner ? "animate-wiggle" : "animate-pop"}`}>{MEDALS[slide.rank]}</div>
          {slide.items.map((r, i) => (
            <div key={r.id} className="animate-pop" style={{ animationDelay: `${0.8 + i * 0.4}s` }}>
              <h2 className={`font-extrabold leading-tight ${isWinner ? "text-8xl" : "text-7xl"}`}>{joinNames(r.performerNames)}</h2>
              {r.title && <p className="mt-2 text-4xl text-cyan">“{r.title}”</p>}
              <p className="mt-4 text-5xl font-extrabold text-yellow tabular-nums">
                {fmtScore(r.avg!)} <span className="text-3xl font-normal text-muted">/ {event.scoreMax}</span>
              </p>
            </div>
          ))}
          {slide.items.length > 1 && <p className="text-3xl text-muted">Pari merito! 🤝</p>}
        </div>
      );

    case "people":
      return (
        <div className="flex w-full max-w-4xl flex-col gap-4">
          <h2 className="text-center text-5xl font-extrabold">Classifica per {event.settings.labels.performer} {event.settings.labels.emoji}</h2>
          <p className="text-center text-2xl text-muted">Duetti e bis contano per ognuno</p>
          <PeopleRanking items={slide.items.slice(0, 8)} big />
        </div>
      );

    case "stat":
      return <StatCardView key={slide.stat.id} stat={slide.stat} big />;

    case "final":
      return (
        <div className="w-full max-w-4xl">
          <FinalRanking items={slide.items.slice(0, 10)} event={event} />
          <p className="mt-6 text-center text-4xl font-extrabold">Grazie a tutti e buona festa! 🎉</p>
        </div>
      );
  }
}
