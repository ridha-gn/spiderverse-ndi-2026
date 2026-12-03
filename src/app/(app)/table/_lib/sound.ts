"use client";

// The table's sounds, synthesised with the Web Audio API: no audio file to load or credit.
// Played only after a click or a key, so browsers allow them; silent if audio is unavailable.

import { clientLogger } from "@/lib/logger/client";

export type TableSound = "jeton" | "carte" | "gagne" | "perdu" | "jackpot";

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
function note(ctx: AudioContext, frequency: number, start: number, length: number, type: OscillatorType, volume: number) {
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
function noise(ctx: AudioContext, start: number, length: number, band: number, volume: number) {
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

export function playSound(name: TableSound): void {
  const ctx = audio();
  if (!ctx) return;
  const t = ctx.currentTime + 0.01;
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
  }
}
