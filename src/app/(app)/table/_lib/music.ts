"use client";

// The casino's music, generated in the browser with the Web Audio API: no audio file to load, license or credit.
// 70 % science fiction, 30 % Tunisia: a slow pad of detuned synthesizers, a soft darbuka (« doum » and « tek »,
// the maqsum rhythm), and every fourth bar a short phrase in a Hijaz scale on D, the colour of much Tunisian
// music. A reverb (a convolver fed with a decaying impulse made in code) gives it the echo of a real hall. It is
// on by default, quiet (casino settings, store/state.ts), starts at the visitor's first click or key (browsers
// allow no sound before), fades in and out, and falls silent while the tab is hidden. `bar` and `impulse` are
// plain data, so the tests can check them.

import { clientLogger } from "@/lib/logger/client";
import { seeded } from "./rng";

export const MUSIC_BPM = 90;
/** Hijaz on D, in semitones from D: D, E♭, F♯, G, A, B♭, C. */
export const HIJAZ = [0, 1, 4, 5, 7, 8, 10] as const;
/** D3. */
export const ROOT_HZ = 146.83;

const hz = (semitones: number) => ROOT_HZ * 2 ** (semitones / 12);
/** Four chords inside the scale: D, G minor, C minor, D. */
const CHORDS = [
  [0, 4, 7],
  [5, 8, 12],
  [10, 13, 17],
  [0, 4, 7],
] as const;
/** Maqsum: doum tek · tek doum · tek ·. */
const MAQSUM = ["doum", "tek", null, "tek", "doum", null, "tek", null] as const;
/** Short phrases, in scale degrees an octave up (indexes into HIJAZ, + 7 for the next octave). */
const PHRASES = [
  [4, 5, 4, 2, 1, 0],
  [2, 3, 4, 3, 2, 1],
  [0, 1, 2, 4, 2, 1],
  [4, 6, 5, 4, 2, 0],
] as const;

export type Bar = { pad: number[]; drum: ("doum" | "tek" | null)[]; phrase: number[] | null };

/** What bar `n` of the loop plays: the pad's notes (Hz), the darbuka's eight steps, and a phrase every fourth bar. */
export function bar(n: number): Bar {
  const chord = CHORDS[n % CHORDS.length];
  const degree = (d: number) => 12 + HIJAZ[d % 7] + 12 * Math.floor(d / 7);
  return {
    pad: [hz(chord[0] - 12), ...chord.map(hz)],
    drum: [...MAQSUM],
    phrase: n % 4 === 3 ? PHRASES[Math.floor(n / 4) % PHRASES.length].map((d) => hz(degree(d))) : null,
  };
}

/** A hall's echo, as the impulse a convolver needs: for each ear, `seconds` of noise dying away (to -60 dB),
 * from a seed (no recording). */
export function impulse(rate: number, seconds: number, seed: number): [Float32Array, Float32Array] {
  const length = Math.round(rate * seconds);
  const ear = (rng: () => number) => {
    const data = new Float32Array(length);
    for (let i = 0; i < length; i += 1) data[i] = (rng() * 2 - 1) * Math.exp((-6.9 * i) / length);
    return data;
  };
  return [ear(seeded(seed)), ear(seeded(seed + 1))];
}

/** How much of the echo is heard, against the dry music. */
const WET = 0.35;
const ECHO_SECONDS = 3;

const STEP = 60 / MUSIC_BPM / 2; // an eighth note, in seconds
const BAR = STEP * 8;

type Player = { start(volume: number): void; setVolume(volume: number): void; stop(): void };

/** A music player: one AudioContext, the loop scheduled a bar ahead. Volumes are 0 to 100. */
/** True before the visitor's first click or key on the page: browsers refuse sound until then. */
const beforeGesture = () => typeof navigator !== "undefined" && navigator.userActivation !== undefined && !navigator.userActivation.hasBeenActive;

export function createMusic(): Player {
  let ctx: AudioContext | null = null;
  let waiting: (() => void) | null = null;
  let out: GainNode | null = null;
  let timer: number | null = null;
  let next = 0;
  let count = 0;
  let level = 0;

  const gainFor = (volume: number) => (Math.max(0, Math.min(100, volume)) / 100) * 0.5;

  function pad(c: AudioContext, dest: AudioNode, notes: number[], at: number) {
    const filter = c.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 900;
    const env = c.createGain();
    env.gain.setValueAtTime(0.0001, at);
    env.gain.exponentialRampToValueAtTime(0.06, at + 0.8);
    env.gain.exponentialRampToValueAtTime(0.0001, at + BAR + 0.4);
    filter.connect(env).connect(dest);
    for (const f of notes) {
      for (const detune of [-7, 7]) {
        const osc = c.createOscillator();
        osc.type = "sawtooth";
        osc.frequency.value = f;
        osc.detune.value = detune;
        osc.connect(filter);
        osc.start(at);
        osc.stop(at + BAR + 0.5);
      }
    }
  }

  function drum(c: AudioContext, dest: AudioNode, kind: "doum" | "tek", at: number) {
    const env = c.createGain();
    env.connect(dest);
    if (kind === "doum") {
      const osc = c.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(95, at);
      osc.frequency.exponentialRampToValueAtTime(52, at + 0.25);
      env.gain.setValueAtTime(0.5, at);
      env.gain.exponentialRampToValueAtTime(0.0001, at + 0.3);
      osc.connect(env);
      osc.start(at);
      osc.stop(at + 0.32);
      return;
    }
    const length = Math.ceil(c.sampleRate * 0.06);
    const buffer = c.createBuffer(1, length, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.sin(i * i * 0.61) * (1 - i / length);
    const src = c.createBufferSource();
    src.buffer = buffer;
    const filter = c.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = 2500;
    env.gain.value = 0.22;
    src.connect(filter).connect(env);
    src.start(at);
  }

  function pluck(c: AudioContext, dest: AudioNode, f: number, at: number) {
    const osc = c.createOscillator();
    osc.type = "triangle";
    osc.frequency.value = f;
    const env = c.createGain();
    env.gain.setValueAtTime(0.0001, at);
    env.gain.exponentialRampToValueAtTime(0.09, at + 0.02);
    env.gain.exponentialRampToValueAtTime(0.0001, at + STEP * 1.6);
    osc.connect(env).connect(dest);
    osc.start(at);
    osc.stop(at + STEP * 1.7);
  }

  function schedule() {
    if (!ctx || !out) return;
    while (next < ctx.currentTime + BAR) {
      const b = bar(count);
      pad(ctx, out, b.pad, next);
      b.drum.forEach((kind, i) => kind && drum(ctx!, out!, kind, next + i * STEP));
      b.phrase?.forEach((f, i) => pluck(ctx!, out!, f, next + (i + 1) * STEP));
      next += BAR;
      count += 1;
    }
  }

  const failed = (step: string) => (error: unknown) => clientLogger.exception("Casino · musique", error, { step });
  const onVisible = () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend().catch(failed("suspend"));
    else ctx.resume().catch(failed("resume"));
  };
  const onGesture = () => void ctx?.resume().catch(failed("resume"));

  const stopWaiting = () => {
    if (!waiting) return;
    window.removeEventListener("pointerdown", waiting);
    window.removeEventListener("keydown", waiting);
    waiting = null;
  };

  const player: Player = {
    start(volume) {
      level = volume;
      // Before any click, an AudioContext would only be refused (with a warning): wait for the first one.
      if (!ctx && beforeGesture()) {
        if (!waiting) {
          waiting = () => {
            stopWaiting();
            player.start(level);
          };
          window.addEventListener("pointerdown", waiting);
          window.addEventListener("keydown", waiting);
        }
        return;
      }
      try {
        if (!ctx) {
          ctx = new AudioContext();
          out = ctx.createGain();
          out.gain.value = 0.0001;
          out.connect(ctx.destination);
          // The hall's echo, mixed under the dry sound.
          const [left, right] = impulse(ctx.sampleRate, ECHO_SECONDS, 46);
          const buffer = ctx.createBuffer(2, left.length, ctx.sampleRate);
          buffer.getChannelData(0).set(left);
          buffer.getChannelData(1).set(right);
          const echo = ctx.createConvolver();
          echo.buffer = buffer;
          const wet = ctx.createGain();
          wet.gain.value = WET;
          out.connect(echo).connect(wet).connect(ctx.destination);
          next = ctx.currentTime + 0.1;
          document.addEventListener("visibilitychange", onVisible);
          // Browsers start audio only after a click or a key: a saved « music on » waits for the visitor's first one.
          window.addEventListener("pointerdown", onGesture);
          window.addEventListener("keydown", onGesture);
        }
        if (!document.hidden) ctx.resume().catch(failed("resume"));
        out!.gain.cancelScheduledValues(ctx.currentTime);
        out!.gain.setTargetAtTime(Math.max(0.0001, gainFor(volume)), ctx.currentTime, 0.5);
        schedule();
        timer ??= window.setInterval(schedule, 400);
      } catch (error) {
        clientLogger.exception("Casino · musique", error, { step: "start" });
      }
    },
    setVolume(volume) {
      level = volume;
      if (ctx && out) out.gain.setTargetAtTime(Math.max(0.0001, gainFor(level)), ctx.currentTime, 0.1);
    },
    stop() {
      stopWaiting();
      if (timer !== null) window.clearInterval(timer);
      timer = null;
      const closing = ctx;
      if (!closing || !out) return;
      out.gain.setTargetAtTime(0.0001, closing.currentTime, 0.2);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pointerdown", onGesture);
      window.removeEventListener("keydown", onGesture);
      ctx = null;
      out = null;
      window.setTimeout(() => void closing.close().catch((error: unknown) => clientLogger.exception("Casino · musique", error, { step: "stop" })), 700);
    },
  };
  return player;
}

// One player for the whole casino: its pages and the 3D room hand it over without a gap.
let shared: Player | null = null;
let users = 0;
let stopping: number | null = null;

/** Starts (or keeps) the casino's music at `volume`; the returned function lets it go. */
export function holdMusic(volume: number): () => void {
  if (stopping !== null) window.clearTimeout(stopping);
  stopping = null;
  shared ??= createMusic();
  shared.start(volume);
  users += 1;
  return () => {
    users = Math.max(0, users - 1);
    if (users > 0) return;
    // A short grace: moving from one casino page to the next keeps the music playing.
    stopping = window.setTimeout(() => {
      shared?.stop();
      shared = null;
      stopping = null;
    }, 400);
  };
}

/** Changes the music's volume while it plays (a slider being moved). */
export function setMusicVolume(volume: number): void {
  shared?.setVolume(volume);
}
