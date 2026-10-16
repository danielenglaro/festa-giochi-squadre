"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";

// Suoni leggeri della TV, generati dal browser (niente file da caricare). Solo sulla schermata TV: i telefoni
// non li usano. I browser li permettono solo dopo un tocco sulla pagina, per questo c'è il pulsante "Attiva i suoni".

// Volume regolabile dalla TV (ricordato su quel PC). Di base alto: con la musica della festa i suoni devono
// farsi sentire. Il compressore evita che si sommino gracchiando.
const VOLUME_KEY = "pf_tv_volume";
export const MAX_VOLUME = 2;
let volume = 0.8;
try {
  const saved = Number(globalThis.localStorage?.getItem(VOLUME_KEY));
  if (saved > 0 && saved <= MAX_VOLUME) volume = saved;
} catch {
  // niente memoria: si parte dal volume di base
}
let ctx: AudioContext | null = null;
let bus: AudioNode | null = null;
let enabled = false;
const listeners = new Set<() => void>();

export const isSoundOn = () => enabled;
export const subscribeSound = (fn: () => void) => (listeners.add(fn), () => void listeners.delete(fn));

export async function setSoundOn(on: boolean) {
  if (on) {
    try {
      ctx ??= new AudioContext();
      if (!bus) {
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -14;
        comp.knee.value = 6;
        comp.ratio.value = 10;
        comp.attack.value = 0.003;
        comp.release.value = 0.15;
        comp.connect(ctx.destination);
        bus = comp;
      }
      await ctx.resume();
    } catch {
      // browser senza audio: si resta muti
    }
  }
  enabled = on && !!ctx && ctx.state === "running";
  listeners.forEach((fn) => fn());
  if (enabled) sfx.ding();
}

export const useSoundOn = () => useSyncExternalStore(subscribeSound, isSoundOn, () => false);

export function setVolume(v: number) {
  volume = Math.min(MAX_VOLUME, Math.max(0.05, v));
  try {
    localStorage.setItem(VOLUME_KEY, String(volume));
  } catch {
    // vale solo finché la pagina resta aperta
  }
  listeners.forEach((fn) => fn());
}

export const useVolume = () => useSyncExternalStore(subscribeSound, () => volume, () => volume);

/** Uscita audio pronta, o null se i suoni sono spenti. */
function out() {
  if (!enabled || !ctx || ctx.state !== "running") return null;
  const master = ctx.createGain();
  master.gain.value = volume;
  master.connect(bus ?? ctx.destination);
  return { c: ctx, master, t0: ctx.currentTime };
}

type Out = NonNullable<ReturnType<typeof out>>;

function tone(o: Out, freq: number, at: number, dur: number, type: OscillatorType = "sine", vol = 1, slideTo?: number) {
  const osc = o.c.createOscillator();
  const g = o.c.createGain();
  const start = o.t0 + at;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + dur);
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(vol, start + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(g).connect(o.master);
  osc.start(start);
  osc.stop(start + dur + 0.05);
}

function noise(o: Out, at: number, dur: number, vol: number, filter: BiquadFilterType, from: number, to = from) {
  const len = Math.max(1, Math.floor(o.c.sampleRate * dur));
  const buffer = o.c.createBuffer(1, len, o.c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = o.c.createBufferSource();
  src.buffer = buffer;
  const f = o.c.createBiquadFilter();
  f.type = filter;
  const start = o.t0 + at;
  f.frequency.setValueAtTime(from, start);
  f.frequency.exponentialRampToValueAtTime(to, start + dur);
  const g = o.c.createGain();
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(vol, start + Math.min(0.05, dur / 3));
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  src.connect(f).connect(g).connect(o.master);
  src.start(start);
  src.stop(start + dur + 0.05);
}

/** Un suono che non va non deve mai bloccare la TV: al massimo resta muta. */
const safe = <A extends unknown[]>(play: (...args: A) => void) => (...args: A) => {
  try {
    play(...args);
  } catch {
    // niente: la TV continua senza quel suono
  }
};

/** I suoni, ognuno con un ritardo in secondi (per accompagnare animazioni che partono dopo). */
const sounds = {
  /** Qualcosa che compare con un rimbalzo. */
  pop(delay = 0) {
    const o = out();
    if (o) tone(o, 520, delay, 0.12, "sine", 0.7, 880);
  },
  /** Qualcosa che entra scorrendo o un cambio di schermata. */
  whoosh(delay = 0) {
    const o = out();
    if (o) noise(o, delay, 0.45, 0.5, "bandpass", 400, 2600);
  },
  /** Parte il cronometro. */
  start(delay = 0) {
    const o = out();
    if (!o) return;
    tone(o, 660, delay, 0.12, "square", 0.25);
    tone(o, 990, delay + 0.16, 0.22, "square", 0.25);
  },
  /** Tempo salvato, notizia, conferma. */
  ding(delay = 0) {
    const o = out();
    if (!o) return;
    tone(o, 1320, delay, 0.7, "sine", 0.5);
    tone(o, 1980, delay, 0.5, "sine", 0.18);
  },
  /** Una notizia della caccia: tre note che salgono. */
  chime(delay = 0) {
    const o = out();
    if (!o) return;
    [784, 988, 1319].forEach((f, i) => tone(o, f, delay + i * 0.09, 0.45, "triangle", 0.35));
  },
  /** Rullo di tamburi che cresce, per la suspense. */
  drumroll(seconds: number, delay = 0) {
    const o = out();
    if (!o) return;
    for (let t = 0; t < seconds; t += 0.05) noise(o, delay + t, 0.06, 0.1 + 0.35 * (t / seconds), "bandpass", 180);
  },
  /** Piatto: il colpo finale di una rivelazione. */
  cymbal(delay = 0) {
    const o = out();
    if (o) noise(o, delay, 1.3, 0.35, "highpass", 6000, 3000);
  },
  /** Piccola fanfara: vincitori. */
  fanfare(delay = 0) {
    const o = out();
    if (!o) return;
    const notes: [number, number, number][] = [
      [523, 0, 0.16],
      [659, 0.16, 0.16],
      [784, 0.32, 0.16],
      [1047, 0.5, 0.7],
    ];
    for (const [f, at, dur] of notes) {
      tone(o, f, delay + at, dur, "triangle", 0.5);
      tone(o, f / 2, delay + at, dur, "sine", 0.25);
    }
  },
};

export const sfx = Object.fromEntries(Object.entries(sounds).map(([name, play]) => [name, safe(play as (...a: number[]) => void)])) as typeof sounds;

/** Suona quando `value` cambia (non al primo disegno della schermata). */
export function useSfxOnChange<T>(value: T, play: (prev: T, next: T) => void) {
  const prev = useRef(value);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      prev.current = value;
      return;
    }
    if (prev.current !== value) play(prev.current, value);
    prev.current = value;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- suona solo quando cambia il valore
  }, [value]);
}

/** Suona quando la parte di schermata compare. */
export function useSfxOnMount(play: () => void) {
  useEffect(() => {
    play();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo all'arrivo
  }, []);
}
