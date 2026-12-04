"use client";

// The table's sounds, synthesised with the Web Audio API: no audio file to load or credit.
// Played only after a click or a key, so browsers allow them; silent if audio is unavailable.

import { clientLogger } from "@/lib/logger/client";

export type TableSound = "jeton" | "carte" | "gagne" | "perdu" | "jackpot" | "decouverte" | "nova";

let context: AudioContext | null = null;
let broken = false;

function audio(): AudioContext | null {
  if (broken) return null;
  try {
    context ??= new AudioContext();
    if (context.state === "suspended") void context.resume();
    return context;
  } catch (error) {
    broken = true;
    clientLogger.exception("Musée · Table du Temps", error, { step: "son" });
    return null;
  }
}

/** A short note that fades out. */
function tone(ctx: AudioContext, frequency: number, start: number, length: number, type: OscillatorType, volume: number) {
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
function burst(ctx: AudioContext, start: number, length: number, band: number, volume: number) {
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

/** Plays one of the table's sounds at `volume` (0 to 100, the visitor's effects volume). */
/** The volume an effect plays at (0 to 100), or null for silence: the visitor's switch and volume, and `gate` from
 * the 3D visit (never while it is muted; scaled by its master volume, 0 to 1). */
export function effectVolume(view: { sound: boolean; sfxVolume: number } | null, gate: { allowed: boolean; master: number }): number | null {
  if (!view?.sound || !gate.allowed) return null;
  return view.sfxVolume * gate.master;
}

export function playSound(name: TableSound, volume = 80): void {
  const ctx = audio();
  if (!ctx || volume <= 0) return;
  const t = ctx.currentTime + 0.01;
  const v = Math.min(100, volume) / 80;
  const note = (c: AudioContext, f: number, at: number, length: number, type: OscillatorType, gain: number) => tone(c, f, at, length, type, gain * v);
  const noise = (c: AudioContext, at: number, length: number, band: number, gain: number) => burst(c, at, length, band, gain * v);
  switch (name) {
    case "jeton":
      noise(ctx, t, 0.05, 3200, 0.5);
      noise(ctx, t + 0.06, 0.04, 2800, 0.35);
      break;
    case "carte":
      noise(ctx, t, 0.16, 1400, 0.35);
      break;
    case "gagne":
      note(ctx, 660, t, 0.18, "triangle", 0.18);
      note(ctx, 880, t + 0.12, 0.3, "triangle", 0.18);
      break;
    case "perdu":
      note(ctx, 330, t, 0.25, "sine", 0.18);
      note(ctx, 262, t + 0.15, 0.35, "sine", 0.16);
      break;
    case "jackpot":
      [523, 659, 784, 1047, 1319].forEach((f, i) => note(ctx, f, t + i * 0.09, 0.35, "triangle", 0.15));
      for (let i = 0; i < 6; i += 1) noise(ctx, t + 0.5 + i * 0.07, 0.04, 3000, 0.3);
      break;
    case "decouverte":
      // A card discovered: three soft bells.
      [1047, 1319, 1568].forEach((f, i) => note(ctx, f, t + i * 0.11, 0.6, "sine", 0.12));
      break;
    case "nova":
      // Nova greets: two notes going up.
      note(ctx, 523, t, 0.16, "sine", 0.12);
      note(ctx, 784, t + 0.12, 0.28, "sine", 0.12);
      break;
  }
}
