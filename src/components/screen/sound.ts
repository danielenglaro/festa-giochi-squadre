"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";

// Suoni leggeri della TV, generati dal browser (niente file da caricare). Solo sulla schermata TV: i telefoni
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

/** Una nota di trombetta: due onde a dente di sega un po' stonate tra loro, filtro che si apre e vibrato. */
function brass(o: Out, freq: number, at: number, dur: number, vol = 0.32) {
  const start = o.t0 + at;
  const end = start + dur;
  const f = o.c.createBiquadFilter();
  f.type = "lowpass";
  f.Q.value = 2;
  f.frequency.setValueAtTime(700, start);
  f.frequency.exponentialRampToValueAtTime(freq * 6, start + 0.05);
  f.frequency.exponentialRampToValueAtTime(freq * 3.5, end);
  const g = o.c.createGain();
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(vol, start + 0.03);
  g.gain.setValueAtTime(vol * 0.85, Math.max(start + 0.04, end - 0.06));
  g.gain.exponentialRampToValueAtTime(0.0001, end + 0.05);
  const lfo = o.c.createOscillator();
  const depth = o.c.createGain();
  lfo.frequency.value = 5.5;
  depth.gain.setValueAtTime(0, start);
  depth.gain.linearRampToValueAtTime(dur > 0.3 ? freq * 0.012 : 0, start + 0.2);
  lfo.connect(depth);
  for (const detune of [-7, 7]) {
    const osc = o.c.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(freq, start);
    osc.detune.value = detune;
    depth.connect(osc.frequency);
    osc.connect(f);
    osc.start(start);
    osc.stop(end + 0.1);
  }
  f.connect(g).connect(o.master);
  lfo.start(start);
  lfo.stop(end + 0.1);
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
  /** Parte il cronometro: squillo di trombetta, "ta-ta-ta-taaa ta-taaa!". */
  start(delay = 0) {
    const o = out();
    if (!o) return;
    const notes: [number, number, number][] = [
      [392, 0, 0.13],
      [523, 0.15, 0.13],
      [659, 0.3, 0.13],
      [784, 0.45, 0.32],
      [659, 0.8, 0.13],
      [784, 0.95, 0.7],
    ];
    for (const [f, at, dur] of notes) brass(o, f, delay + at, dur);
  },
  /** Si ferma il cronometro: campanella del ring, due colpi. */
  stop(delay = 0) {
    const o = out();
    if (!o) return;
    for (const at of [0, 0.32]) {
      tone(o, 1180, delay + at, 1.2, "sine", 0.55);
      tone(o, 2950, delay + at, 0.5, "sine", 0.18);
      tone(o, 4100, delay + at, 0.25, "sine", 0.08);
    }
  },
  /** Un "bip" del conto alla rovescia 3-2-1 prima del Via. */
  countBeep(delay = 0) {
    const o = out();
    if (!o) return;
    tone(o, 587, delay, 0.32, "square", 0.22);
    tone(o, 1174, delay, 0.2, "sine", 0.12);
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

/* --------------------- Ticchettio (file registrato) --------------------- */

// Il ticchettio della bomba (public/audio/ticking.m4a, 60 s) in loop mentre una squadra gioca.
const TICK_URL = "/audio/ticking.m4a";
/** Il file è registrato più piano dei suoni generati: un po' di spinta in più. */
const TICK_GAIN = 2;
let tickBuffer: AudioBuffer | null = null;
let tickLoading: Promise<void> | null = null;
let tickLoop: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
let tickWanted = false;

async function startTickLoop() {
  tickWanted = true;
  if (!enabled || !ctx || tickLoop) return;
  const c = ctx;
  tickLoading ??= fetch(TICK_URL)
    .then((r) => r.arrayBuffer())
    .then((b) => c.decodeAudioData(b))
    .then((buf) => void (tickBuffer = buf))
    .catch(() => void (tickLoading = null));
  await tickLoading;
  // Nel frattempo la squadra può aver già finito, o i suoni essere stati spenti.
  if (!tickBuffer || !tickWanted || !enabled || tickLoop) return;
  const src = c.createBufferSource();
  src.buffer = tickBuffer;
  src.loop = true;
  const gain = c.createGain();
  gain.gain.value = volume * TICK_GAIN;
  src.connect(gain).connect(c.destination);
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
