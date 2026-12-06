import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parsePrefs, toggleSound } from "./prefs";

/** A Web Audio context that plays nothing but counts what each sound builds. */
function fakeAudio() {
  const built = { oscillators: 0, buffers: 0 };
  const param = { value: 0, setValueAtTime: () => undefined, exponentialRampToValueAtTime: () => undefined };
  const node = () => ({ connect: (next: unknown) => next ?? node(), start: () => undefined, stop: () => undefined, frequency: param, gain: param, type: "" });
  class FakeContext {
    static made = 0;
    state = "running";
    currentTime = 0;
    sampleRate = 8000;
    destination = {};
    constructor() {
      FakeContext.made += 1;
    }
    resume() {
      return Promise.resolve();
    }
    createOscillator() {
      built.oscillators += 1;
      return node();
    }
    createGain() {
      return node();
    }
    createBiquadFilter() {
      return node();
    }
    createBufferSource() {
      return { ...node(), buffer: null };
    }
    createBuffer(_channels: number, length: number) {
      built.buffers += 1;
      return { getChannelData: () => new Float32Array(length) };
    }
  }
  return { FakeContext, built };
}

describe("the wall's sounds", () => {
  let audio: ReturnType<typeof fakeAudio>;
  const activation = { hasBeenActive: false };

  beforeEach(() => {
    vi.resetModules();
    audio = fakeAudio();
    activation.hasBeenActive = false;
    vi.stubGlobal("AudioContext", audio.FakeContext);
    vi.stubGlobal("navigator", { userActivation: activation });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("never starts the audio before the visitor has clicked, touched or pressed a key", async () => {
    const { playSound } = await import("./sound");
    playSound("casse");
    playSound("bord");
    expect(audio.FakeContext.made).toBe(0);
    activation.hasBeenActive = true;
    playSound("casse");
    expect(audio.FakeContext.made).toBe(1);
  });

  it("has a sound for the paddle, the edge, a brick, its photo, a lost ball, a room won, a win and the end", async () => {
    const { MUR_SOUNDS, playSound } = await import("./sound");
    activation.hasBeenActive = true;
    for (const name of ["raquette", "bord", "casse", "photo", "perdue", "rangee", "gagne", "fin"] as const) {
      expect(MUR_SOUNDS).toContain(name);
      const before = audio.built.oscillators + audio.built.buffers;
      playSound(name);
      expect(audio.built.oscillators + audio.built.buffers, name).toBeGreaterThan(before);
    }
  });

  it("rings a bell for a note of the lullaby, and a soft chord when a room is cleared", async () => {
    const { playBell, playChord } = await import("./sound");
    playBell(440);
    expect(audio.FakeContext.made).toBe(0);
    activation.hasBeenActive = true;
    let before = audio.built.oscillators;
    playBell(440);
    expect(audio.built.oscillators).toBeGreaterThan(before);
    before = audio.built.oscillators;
    playChord([293.66, 369.99, 440]);
    expect(audio.built.oscillators - before).toBeGreaterThanOrEqual(3);
  });

  it("stays silent when the wall's sound is off, or when the 3D visit is muted", async () => {
    const { soundOn } = await import("./sound");
    expect(soundOn({ sound: true })).toBe(true);
    expect(soundOn({ sound: false })).toBe(false);
    expect(soundOn({ sound: true }, true)).toBe(false);
  });
});

describe("the sound toggle", () => {
  it("switches the sound off, then on again, and keeps the other settings", () => {
    const prefs = parsePrefs({ v: 1, best: 420, guideSeen: true, sound: true, slow: true });
    const off = toggleSound(prefs);
    expect(off).toEqual({ ...prefs, sound: false });
    expect(toggleSound(off)).toEqual(prefs);
  });

  it("is on by default, and an « off » stored in the browser is read back", () => {
    expect(parsePrefs(null).sound).toBe(true);
    expect(parsePrefs({ sound: false }).sound).toBe(false);
    expect(parsePrefs(JSON.parse(JSON.stringify(toggleSound(parsePrefs({}))))).sound).toBe(false);
  });
});
