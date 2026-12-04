"use client";

// The security room's sounds, synthesised with the Web Audio API (no audio file to load or credit):
// the hum of the servers' fans, keys, the alarm under 20 %, a success tone, a refusal. Light on purpose,
// and silenced by the room's « Son » switch. Started only after a click, so browsers allow them.

import { clientLogger } from "@/lib/logger/client";

export type EscapeSound = "key" | "success" | "error" | "boot" | "alarm" | "door" | "plug" | "brew" | "ready" | "sip";

let context: AudioContext | null = null;
let unavailable = false;
let muted = false;
let hum: { gain: GainNode; pan: StereoPannerNode; stop: () => void } | null = null;
// Where the hum is heard from (room-life.ts humMix): set by the 3D room as the player walks. Without the 3D
// room (text mode), a middle level from both sides.
const HUM_LEVEL = 0.32;
let humAt = { gain: 0.56, pan: 0 };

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
    case "brew":
      // The machine: a low pump, then gurgles for the three seconds the cup takes.
      tone(ctx, 70, t, 2.9, "sawtooth", 0.025, 62);
      for (let i = 0; i < 14; i += 1) tone(ctx, 160 + ((i * 53) % 140), t + 0.4 + i * 0.18, 0.12, "sine", 0.05, 90);
      break;
    case "ready":
      tone(ctx, 988, t, 0.25, "sine", 0.07);
      tone(ctx, 1319, t + 0.14, 0.4, "sine", 0.07);
      break;
    case "sip":
      tone(ctx, 420, t, 0.16, "sine", 0.04, 260);
      tone(ctx, 380, t + 0.22, 0.14, "sine", 0.035, 240);
      break;
  }
}

/**
 * The servers: the rumble of their fans, the airy blow that laptop speakers can play, a 100 Hz electrical buzz,
 * and a mains hum, looping until stopped. How loud and from which side follows the player (placeHum).
 */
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
  // The fans' blow: the same noise, a band around 500 Hz, where small speakers still sound.
  const blow = ctx.createBufferSource();
  blow.buffer = buffer;
  blow.loop = true;
  blow.playbackRate.value = 3.1;
  const band = ctx.createBiquadFilter();
  band.type = "bandpass";
  band.frequency.value = 520;
  band.Q.value = 0.6;
  const blowGain = ctx.createGain();
  blowGain.gain.value = 0.9;
  // The electrical buzz of the power supplies: a soft sawtooth at 100 Hz, its harshness filtered off.
  const buzz = ctx.createOscillator();
  buzz.type = "sawtooth";
  buzz.frequency.value = 100;
  const buzzFilter = ctx.createBiquadFilter();
  buzzFilter.type = "lowpass";
  buzzFilter.frequency.value = 380;
  const buzzGain = ctx.createGain();
  buzzGain.gain.value = 0.05;
  const mains = ctx.createOscillator();
  mains.frequency.value = 50;
  const mainsGain = ctx.createGain();
  mainsGain.gain.value = 0.015;
  const gain = ctx.createGain();
  gain.gain.value = 0;
  gain.gain.linearRampToValueAtTime(HUM_LEVEL * humAt.gain, ctx.currentTime + 1.5);
  const pan = ctx.createStereoPanner();
  pan.pan.value = humAt.pan;
  noise.connect(filter).connect(gain);
  mains.connect(mainsGain).connect(gain);
  blow.connect(band).connect(blowGain).connect(gain);
  buzz.connect(buzzFilter).connect(buzzGain).connect(gain);
  gain.connect(pan).connect(ctx.destination);
  noise.start();
  blow.start();
  buzz.start();
  mains.start();
  hum = {
    gain,
    pan,
    stop: () => {
      noise.stop();
      blow.stop();
      buzz.stop();
      mains.stop();
      gain.disconnect();
      pan.disconnect();
    },
  };
}

function stopHum(): void {
  hum?.stop();
  hum = null;
}

/** Where the player hears the servers from (room-life.ts humMix): louder by the racks, from their side. */
export function placeHum(mix: { gain: number; pan: number }): void {
  if (Math.abs(mix.gain - humAt.gain) < 0.01 && Math.abs(mix.pan - humAt.pan) < 0.02) return;
  humAt = mix;
  if (!hum || !context) return;
  const now = context.currentTime;
  hum.gain.gain.cancelScheduledValues(now);
  hum.gain.gain.setTargetAtTime(HUM_LEVEL * mix.gain, now, 0.12);
  hum.pan.pan.setTargetAtTime(mix.pan, now, 0.12);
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
