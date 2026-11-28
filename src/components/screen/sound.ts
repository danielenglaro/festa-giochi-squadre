"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { COUNTDOWN_MS } from "@/config/challenges";

// Suoni della TV: quelli brevi generati dal browser, il 3-2-1, la fine e il ticchettio da file in public/audio/. Solo sulla schermata TV: i telefoni
// non li usano. I browser li permettono solo dopo un tocco sulla pagina, per questo c'è il pulsante "Attiva i suoni".

// Volume regolabile dalla TV (ricordato su quel PC): con la musica della festa può servire alzarlo.
const VOLUME_KEY = "pf_tv_volume";
export const MAX_VOLUME = 1;
let volume = 0.16;
try {
  const saved = Number(globalThis.localStorage?.getItem(VOLUME_KEY));
  if (saved > 0 && saved <= MAX_VOLUME) volume = saved;
} catch {
  // niente memoria: si parte dal volume di base
}
let ctx: AudioContext | null = null;
let enabled = false;
const listeners = new Set<() => void>();

export const isSoundOn = () => enabled;
export const subscribeSound = (fn: () => void) => (listeners.add(fn), () => void listeners.delete(fn));

export async function setSoundOn(on: boolean) {
  if (on) {
    try {
      ctx ??= new AudioContext();
      await ctx.resume();
    } catch {
      // browser senza audio: si resta muti
    }
  }
  enabled = on && !!ctx && ctx.state === "running";
  if (!enabled) stopTickLoop();
  // I suoni registrati si scaricano subito: il primo Via deve suonare in tempo.
  else Object.values(SAMPLES).forEach((url) => void loadSample(url));
  listeners.forEach((fn) => fn());
  if (enabled) sfx.ding();
}

export const useSoundOn = () => useSyncExternalStore(subscribeSound, isSoundOn, () => false);

export function setVolume(v: number) {
  volume = Math.min(MAX_VOLUME, Math.max(0.05, v));
  if (tickLoop) tickLoop.gain.gain.value = volume * TICK_GAIN;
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
  master.connect(ctx.destination);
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
  /** Il 3-2-1 registrato: `goIn` = secondi che mancano al VIA (il "VIA" del file cade lì). */
  countdown(goIn: number) {
    void playSample(SAMPLES.countdown, goIn - COUNTDOWN_MS / 1000);
  },
  /** Si ferma il cronometro: suono di fine. */
  stop(delay = 0) {
    void playSample(SAMPLES.stop, delay);
  },
  /** Tempo salvato, notizia, conferma. */
  ding(delay = 0) {
    const o = out();
    if (!o) return;
    tone(o, 1320, delay, 0.7, "sine", 0.5);
    tone(o, 1980, delay, 0.5, "sine", 0.18);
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

/* ------------------------- Suoni registrati ------------------------- */

// File in public/audio/: ritagliati senza silenzi. Si scaricano all'accensione dei suoni.
const SAMPLES = {
  /** Conto alla rovescia: "3" a 0 s, "2" a 1,008 s, "1" a 1,990 s, "VIA" a 3,016 s (= COUNTDOWN_MS). */
  countdown: "/audio/via.m4a",
  /** Fine della prova (allo Stop). */
  stop: "/audio/fine.m4a",
  /** Il ticchettio della bomba, 60 s, in loop mentre una squadra gioca. */
  tick: "/audio/ticking.m4a",
};
/** I file sono registrati più piano dei suoni generati: un po' di spinta in più. */
const SAMPLE_GAIN = 2;
const TICK_GAIN = SAMPLE_GAIN;
const samples = new Map<string, Promise<AudioBuffer | null>>();

function loadSample(url: string): Promise<AudioBuffer | null> {
  if (!ctx) return Promise.resolve(null);
  const c = ctx;
  let p = samples.get(url);
  if (!p) {
    p = fetch(url)
      .then((r) => r.arrayBuffer())
      .then((b) => c.decodeAudioData(b))
      .catch(() => {
        samples.delete(url);
        return null;
      });
    samples.set(url, p);
  }
  return p;
}

/**
 * Suona un file fra `delay` secondi. Con `delay` negativo (siamo già in ritardo) parte subito, ma da metà file,
 * così resta a tempo con lo schermo.
 */
async function playSample(url: string, delay = 0) {
  if (!enabled || !ctx) return;
  const asked = ctx.currentTime;
  const buf = await loadSample(url);
  if (!buf || !enabled || !ctx) return;
  const late = ctx.currentTime - asked; // il tempo perso a scaricarlo
  const at = delay - late;
  if (-at >= buf.duration) return;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const gain = ctx.createGain();
  gain.gain.value = volume * SAMPLE_GAIN;
  src.connect(gain).connect(ctx.destination);
  src.start(ctx.currentTime + Math.max(0, at), Math.max(0, -at));
}

let tickLoop: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
let tickWanted = false;

async function startTickLoop() {
  tickWanted = true;
  if (!enabled || !ctx || tickLoop) return;
  const buf = await loadSample(SAMPLES.tick);
  // Nel frattempo la squadra può aver già finito, o i suoni essere stati spenti.
  if (!buf || !ctx || !tickWanted || !enabled || tickLoop) return;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  const gain = ctx.createGain();
  gain.gain.value = volume * TICK_GAIN;
  src.connect(gain).connect(ctx.destination);
  src.start();
  tickLoop = { src, gain };
}

function stopTickLoop() {
  tickWanted = false;
  try {
    tickLoop?.src.stop();
  } catch {
    // già fermo
  }
  tickLoop = null;
}

/**
 * Ticchettio in loop finché `active` è vero: la suspense mentre una squadra gioca.
 * Se i suoni sono spenti non si sente, e parte da solo appena si accendono.
 */
export function useTicking(active: boolean) {
  const on = useSoundOn();
  useEffect(() => {
    if (!active || !on) return;
    void startTickLoop().catch(() => {});
    return stopTickLoop;
  }, [active, on]);
}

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
