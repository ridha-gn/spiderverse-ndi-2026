"use client";

// The wall's sounds, synthesised with the Web Audio API: no audio file to load or credit.
// Played only after the player has pressed a key or touched the screen, so browsers allow them.

import { clientLogger } from "@/lib/logger/client";

export type MurSound = "touche" | "casse" | "raquette" | "bonus" | "perdue" | "rangee" | "gagne" | "page";

let context: AudioContext | null = null;
let unavailable = false;

function audio(): AudioContext | null {
  if (unavailable) return null;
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

export function playSound(name: MurSound): void {
  const ctx = audio();
  if (!ctx) return;
  const t = ctx.currentTime + 0.005;
  switch (name) {
    case "touche":
      crack(ctx, t, 0.05, 2400, 0.35);
      break;
    case "casse":
      crack(ctx, t, 0.16, 900, 0.5);
      note(ctx, 180, t, 0.12, "triangle", 0.12);
      break;
    case "raquette":
      note(ctx, 440, t, 0.07, "square", 0.05);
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
    case "page":
      crack(ctx, t, 0.25, 600, 0.6);
      note(ctx, 110, t, 0.3, "sawtooth", 0.06);
      break;
  }
}
