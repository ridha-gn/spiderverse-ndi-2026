"use client";

// The table's sounds, synthesised with the Web Audio API: no audio file to load or credit.
// Played only after a click or a key, so browsers allow them; silent if audio is unavailable.

import { clientLogger } from "@/lib/logger/client";

/** Every sound of the casino; each game has its own (GAME_SOUND), and outcomes share « gagne », « perdu »… */
export const TABLE_SOUNDS = [
  "jeton",
  "carte",
  "gagne",
  "perdu",
  "jackpot",
  "decouverte",
  "nova",
  "roue",
  "melange",
  "des",
  "bille",
  "rouleaux",
  "arret",
  "vitrine",
] as const;
export type TableSound = (typeof TABLE_SOUNDS)[number];

/** The sound of each game's main action: the wheel's ticks, the poker deck shuffled, the dice rattled, the
 * roulette ball, the jackpot's reels, the collection's glass. */
export const GAME_SOUND = {
  roue: "roue",
  poker: "melange",
  des: "des",
  roulette: "bille",
  jackpot: "rouleaux",
  collection: "vitrine",
} as const satisfies Record<string, TableSound>;

/** One note or one burst of noise in a sound, `at` seconds after it starts. */
export type SoundEvent = { at: number; length: number; gain: number } & ({ kind: "tone"; f: number; wave: OscillatorType } | { kind: "noise"; band: number });

const tone = (at: number, f: number, length: number, wave: OscillatorType, gain: number): SoundEvent => ({ kind: "tone", at, f, length, wave, gain });
const noise = (at: number, length: number, band: number, gain: number): SoundEvent => ({ kind: "noise", at, length, band, gain });

/** Ticks that slow down over `seconds`, like a wheel or a ball losing speed: tick k of n comes at 1 − √(1 − k/n). */
const slowing = (seconds: number, n: number, band: number, gain: number) =>
  Array.from({ length: n + 1 }, (_, k) => noise(seconds * (1 - Math.sqrt(1 - k / n)), 0.025, band, gain));

/** What sound `name` plays: plain data, so the tests can check it. `seconds` is how long a spinning sound lasts. */
export function soundRecipe(name: TableSound, seconds?: number): SoundEvent[] {
  switch (name) {
    case "jeton":
      return [noise(0, 0.05, 3200, 0.5), noise(0.06, 0.04, 2800, 0.35)];
    case "carte":
      return [noise(0, 0.16, 1400, 0.35)];
    case "gagne":
      return [tone(0, 660, 0.18, "triangle", 0.18), tone(0.12, 880, 0.3, "triangle", 0.18)];
    case "perdu":
      return [tone(0, 330, 0.25, "sine", 0.18), tone(0.15, 262, 0.35, "sine", 0.16)];
    case "jackpot":
      return [
        ...[523, 659, 784, 1047, 1319].map((f, i) => tone(i * 0.09, f, 0.35, "triangle", 0.15)),
        ...Array.from({ length: 6 }, (_, i) => noise(0.5 + i * 0.07, 0.04, 3000, 0.3)),
      ];
    case "decouverte":
      // A card discovered: three soft bells.
      return [1047, 1319, 1568].map((f, i) => tone(i * 0.11, f, 0.6, "sine", 0.12));
    case "nova":
      // Nova greets: two notes going up.
      return [tone(0, 523, 0.16, "sine", 0.12), tone(0.12, 784, 0.28, "sine", 0.12)];
    case "roue":
      // The wheel's pointer clicking over its pegs, slower and slower until it stops.
      return slowing(seconds ?? 3.2, 24, 3600, 0.22);
    case "melange":
      // A riffle shuffle, then the deck squared on the table.
      return [...Array.from({ length: 14 }, (_, i) => noise(i * 0.035, 0.03, 2600 + (i % 3) * 400, 0.18)), noise(0.62, 0.06, 1200, 0.3)];
    case "des":
      // Two dice rattled in the hand, then their two knocks on the felt.
      return [
        ...[0, 0.07, 0.11, 0.2, 0.26, 0.38].map((at) => noise(at, 0.03, 1100, 0.3)),
        tone(0.5, 140, 0.12, "sine", 0.35),
        tone(0.62, 120, 0.12, "sine", 0.3),
      ];
    case "bille": {
      // The ball's rumble round the bowl, its hops on the frets, and the clatter as it drops into a pocket.
      const run = seconds ?? 1.8;
      return [
        noise(0, run * 0.8, 500, 0.12),
        ...slowing(run - 0.4, 10, 4200, 0.12),
        ...[0.3, 0.23, 0.17, 0.09].map((before) => noise(run - before, 0.03, 2400, 0.3)),
      ];
    }
    case "rouleaux": {
      // The reels whirring until the last one stops.
      const run = seconds ?? 1.9;
      const count = Math.max(2, Math.floor((run - 0.1) / 0.06));
      return Array.from({ length: count + 1 }, (_, i) => noise(i * 0.06, 0.02, 2400, 0.12));
    }
    case "arret":
      // One reel stopping: a low clunk.
      return [tone(0, 110, 0.18, "sine", 0.3), noise(0, 0.04, 700, 0.25)];
    case "vitrine":
      // The collection's glass case: a light ring of glass.
      return [tone(0, 2093, 0.5, "sine", 0.08), tone(0.03, 3136, 0.4, "sine", 0.05)];
  }
}

let context: AudioContext | null = null;
let broken = false;

function audio(): AudioContext | null {
  if (broken) return null;
  try {
    context ??= new AudioContext();
    if (context.state === "suspended") void context.resume().catch((error: unknown) => clientLogger.exception("Musée · Table du Temps", error, { step: "son" }));
    return context;
  } catch (error) {
    broken = true;
    clientLogger.exception("Musée · Table du Temps", error, { step: "son" });
    return null;
  }
}

/** A short note that fades out. */
function playTone(ctx: AudioContext, frequency: number, start: number, length: number, type: OscillatorType, volume: number) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = frequency;
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + length + 0.02);
}

/** A burst of filtered noise: the click of chips, the swish of a card. */
function playNoise(ctx: AudioContext, start: number, length: number, band: number, volume: number) {
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * length), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  // Deterministic "noise": a sine of a growing phase is enough for a click.
  for (let i = 0; i < data.length; i += 1) data[i] = Math.sin(i * i * 0.37) * (1 - i / data.length);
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

/** The volume an effect plays at (0 to 100), or null for silence: the visitor's switch and volume, and `gate` from
 * the 3D visit (never while it is muted; scaled by its master volume, 0 to 1). */
export function effectVolume(view: { sound: boolean; sfxVolume: number } | null, gate: { allowed: boolean; master: number }): number | null {
  if (!view?.sound || !gate.allowed) return null;
  return view.sfxVolume * gate.master;
}

/** Plays one of the casino's sounds at `volume` (0 to 100, the visitor's effects volume); `seconds` sets how long
 * a spinning sound lasts (the wheel, the ball, the reels). */
export function playSound(name: TableSound, volume = 80, seconds?: number): void {
  const ctx = audio();
  if (!ctx || volume <= 0) return;
  const t = ctx.currentTime + 0.01;
  const v = Math.min(100, volume) / 80;
  for (const e of soundRecipe(name, seconds)) {
    if (e.kind === "tone") playTone(ctx, e.f, t + e.at, e.length, e.wave, e.gain * v);
    else playNoise(ctx, t + e.at, e.length, e.band, e.gain * v);
  }
}
