"use client";

// The wall's sounds, synthesised with the Web Audio API: no audio file to load or credit.
// Played only after the player has pressed a key or touched the screen, so browsers allow them: the
// audio context is never created before the page has had a user gesture (no autoplay).

import { clientLogger } from "@/lib/logger/client";

export type MurSound =
  | "touche"
  | "casse"
  | "photo"
  | "raquette"
  | "bord"
  | "bonus"
  | "perdue"
  | "rangee"
  | "gagne"
  | "fin"
  | "page";

/** Every sound, for the tests and the README. */
export const MUR_SOUNDS: readonly MurSound[] = ["touche", "casse", "photo", "raquette", "bord", "bonus", "perdue", "rangee", "gagne", "fin", "page"];

let context: AudioContext | null = null;
let unavailable = false;

/** Whether the visitor has already clicked, touched or pressed a key on the page (browsers without the API: yes). */
function hadGesture(): boolean {
  if (typeof navigator === "undefined") return false;
  const activation = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
  return activation ? activation.hasBeenActive : true;
}

function audio(): AudioContext | null {
  if (unavailable || !hadGesture()) return null;
  try {
    context ??= new AudioContext();
    if (context.state === "suspended") void context.resume();
    return context;
  } catch (error) {
    unavailable = true;
    clientLogger.exception("Musée · Mur de l’Oubli", error, { step: "son" });
    return null;
  }
}

/** Whether the wall may make a sound: its own setting, and the 3D visit's « couper le son » when played there. */
export const soundOn = (prefs: { sound: boolean }, visitMuted = false): boolean => prefs.sound && !visitMuted;

function note(ctx: AudioContext, frequency: number, start: number, length: number, type: OscillatorType, volume: number, slideTo?: number) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, start);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + length);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + length + 0.02);
}

/** A short burst of crackle: a brick giving way. */
function crack(ctx: AudioContext, start: number, length: number, band: number, volume: number) {
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * length), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.sin(i * i * 0.61) * (1 - i / data.length) ** 2;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = band;
  const gain = ctx.createGain();
  gain.gain.value = volume;
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start(start);
}

/** One note of the lullaby as a small bell (a tone and its bright partial), and a quiet echo of it. */
export function playBell(frequency: number): void {
  const ctx = audio();
  if (!ctx) return;
  const t = ctx.currentTime + 0.005;
  for (const [at, volume] of [
    [0, 0.12],
    [0.36, 0.04],
  ] as const) {
    note(ctx, frequency, t + at, 1.6, "sine", volume);
    note(ctx, frequency * 2.01, t + at, 0.7, "sine", volume * 0.35);
  }
}

/** A room cleared: the chord of the tune's bar, soft and held. */
export function playChord(frequencies: readonly number[]): void {
  const ctx = audio();
  if (!ctx) return;
  const t = ctx.currentTime + 0.005;
  frequencies.forEach((hz, i) => note(ctx, hz, t + i * 0.04, 1.2, "sine", 0.05));
}

export function playSound(name: MurSound): void {
  const ctx = audio();
  if (!ctx) return;
  const t = ctx.currentTime + 0.005;
  switch (name) {
    case "touche":
      crack(ctx, t, 0.05, 2400, 0.35);
      break;
    case "casse":
      // The piece gives way: a crack, a low thud, and a glassy ring.
      crack(ctx, t, 0.16, 900, 0.5);
      note(ctx, 180, t, 0.12, "triangle", 0.12);
      note(ctx, 1568, t + 0.02, 0.25, "sine", 0.05);
      break;
    case "photo":
      // The memory's photo appears: a camera's click and a soft rising chime.
      crack(ctx, t + 0.12, 0.03, 4200, 0.3);
      note(ctx, 880, t + 0.16, 0.35, "sine", 0.07, 1320);
      note(ctx, 1320, t + 0.24, 0.4, "sine", 0.05);
      break;
    case "raquette":
      note(ctx, 440, t, 0.07, "square", 0.05);
      break;
    case "bord":
      // The ball on the edge of the field: a soft, short tick, quieter than the paddle.
      note(ctx, 620, t, 0.045, "sine", 0.06);
      break;
    case "bonus":
      [523, 784, 1047].forEach((f, i) => note(ctx, f, t + i * 0.06, 0.18, "triangle", 0.13));
      break;
    case "perdue":
      note(ctx, 300, t, 0.25, "sine", 0.18);
      note(ctx, 200, t + 0.15, 0.35, "sine", 0.16);
      break;
    case "rangee":
      [659, 784, 988, 1319].forEach((f, i) => note(ctx, f, t + i * 0.08, 0.3, "triangle", 0.12));
      break;
    case "gagne":
      [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => note(ctx, f, t + i * 0.09, 0.4, "triangle", 0.13));
      break;
    case "fin":
      // The game is over: three notes going down, gently.
      [392, 330, 262].forEach((f, i) => note(ctx, f, t + 0.35 + i * 0.22, 0.45, "triangle", 0.12));
      break;
    case "page":
      crack(ctx, t, 0.25, 600, 0.6);
      note(ctx, 110, t, 0.3, "sawtooth", 0.06);
      break;
  }
}
