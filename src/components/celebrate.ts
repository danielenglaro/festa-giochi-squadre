"use client";

import confetti from "canvas-confetti";

/** Pioggia di coriandoli (rispetta "riduci movimento"). */
export function celebrate(colors = ["#ff4fa3", "#ffd23f", "#3ee6ff", "#4dffa6"], ms = 2500) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const end = Date.now() + ms;
  (function frame() {
    confetti({ particleCount: 6, angle: 60, spread: 70, origin: { x: 0 }, colors });
    confetti({ particleCount: 6, angle: 120, spread: 70, origin: { x: 1 }, colors });
    if (Date.now() < end) requestAnimationFrame(frame);
  })();
  confetti({ particleCount: 200, spread: 120, origin: { y: 0.6 }, colors });
}
