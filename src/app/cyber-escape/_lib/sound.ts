"use client";

// The security room's sounds, synthesised with the Web Audio API (no audio file to load or credit):
// the hum of the servers' fans, keys, the alarm under 20 %, a success tone, a refusal. Light on purpose,
// and silenced by the room's « Son » switch. Started only after a click, so browsers allow them.

import { clientLogger } from "@/lib/logger/client";

export type EscapeSound = "key" | "success" | "error" | "boot" | "alarm" | "door" | "plug";

let context: AudioContext | null = null;
let unavailable = false;
let muted = false;
let hum: { gain: GainNode; stop: () => void } | null = null;

function audio(): AudioContext | null {
  if (unavailable) return null;
  try {
    context ??= new AudioContext();
    if (context.state === "suspended") void context.resume();
    return context;
  } catch (error) {
    unavailable = true;
    clientLogger.exception("Cyber Escape · Son", error, { step: "contexte audio" });
    return null;
  }
}

function tone(ctx: AudioContext, frequency: number, start: number, length: number, type: OscillatorType, volume: number, to?: number) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, start);
  if (to) osc.frequency.linearRampToValueAtTime(to, start + length);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + length + 0.02);
}

function click(ctx: AudioContext, start: number) {
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.03), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.sin(i * i * 0.73) * (1 - i / data.length) ** 3;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "highpass";
  filter.frequency.value = 1800;
  const gain = ctx.createGain();
  gain.gain.value = 0.12;
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start(start);
}

export function play(name: EscapeSound): void {
  if (muted) return;
  const ctx = audio();
  if (!ctx) return;
  const t = ctx.currentTime + 0.005;
  switch (name) {
    case "key":
      click(ctx, t);
      break;
    case "success":
      [660, 880, 1320].forEach((f, i) => tone(ctx, f, t + i * 0.09, 0.35, "sine", 0.12));
      break;
    case "error":
      tone(ctx, 220, t, 0.18, "square", 0.05);
      tone(ctx, 165, t + 0.12, 0.25, "square", 0.05);
      break;
    case "boot":
      tone(ctx, 1000, t, 0.12, "square", 0.04);
      break;
    case "alarm":
      tone(ctx, 740, t, 0.45, "sawtooth", 0.035, 520);
      tone(ctx, 740, t + 0.5, 0.45, "sawtooth", 0.035, 520);
      break;
    case "door":
      tone(ctx, 90, t, 0.9, "sawtooth", 0.06, 60);
      [523, 784, 1047, 1568].forEach((f, i) => tone(ctx, f, t + 0.5 + i * 0.12, 0.6, "triangle", 0.1));
      break;
    case "plug":
      tone(ctx, 880, t, 0.08, "sine", 0.08);
      tone(ctx, 1320, t + 0.1, 0.12, "sine", 0.08);
      break;
  }
}

/** The servers' fans: filtered noise and a low mains hum, very quiet, looping until stopped. */
function startHum(): void {
  if (hum || muted) return;
  const ctx = audio();
  if (!ctx) return;
  const length = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < length; i += 1) {
    // Brown noise, from a fixed sequence: the same hum every time.
    const white = Math.sin(i * 12.9898 + i * i * 0.0001) * 43758.5453;
    last = (last + 0.02 * ((white - Math.floor(white)) * 2 - 1)) / 1.02;
    data[i] = last * 3.2;
  }
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;
  noise.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 420;
  const mains = ctx.createOscillator();
  mains.frequency.value = 50;
  const mainsGain = ctx.createGain();
  mainsGain.gain.value = 0.015;
  const gain = ctx.createGain();
  gain.gain.value = 0;
  gain.gain.linearRampToValueAtTime(0.09, ctx.currentTime + 1.5);
  noise.connect(filter).connect(gain);
  mains.connect(mainsGain).connect(gain);
  gain.connect(ctx.destination);
  noise.start();
  mains.start();
  hum = {
    gain,
    stop: () => {
      noise.stop();
      mains.stop();
      gain.disconnect();
    },
  };
}

function stopHum(): void {
  hum?.stop();
  hum = null;
}

/** Sound on or off; the ambience follows. */
export function setMuted(value: boolean): void {
  muted = value;
  if (muted) stopHum();
}

export function ambience(on: boolean): void {
  if (on && !muted) startHum();
  else stopHum();
}
