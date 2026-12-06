// The museum's sound engine. Every sound is synthesised with the Web Audio API
// from the recipes in soundscape.ts: no audio file to download or to credit,
// and nothing that could be mistaken for a real recording.
//
//   footsteps, slide ─┐
//   exhibit "voice" ──┼─► effects ─┬──────────► master ─► limiter ─► speakers
//   interface cues ───┘            └─► echo ──►   ▲
//   room atmosphere ─────► ambience ──────────────┘
//
// The visit works exactly the same without sound: every function here gives up
// quietly when the browser has no audio, or has not been allowed to play yet.

import { clientLogger } from "@/lib/logger/client";
import { AMBIENCES, MACHINES, VOICES, surfaceOf, type Layer, type Surface } from "./soundscape";
import { stepsPerBar, type Song } from "./mur-song";

export type AudioSettings = { muted: boolean; master: number; ambience: number; effects: number };
/** The short sounds of the interface and of the building. */
export type Cue =
  | "examine"
  | "close"
  | "door"
  | "arrive"
  | "locked"
  | "restore"
  | "complete"
  | "bump"
  | "portal"
  | "select"
  // The secret quest: a paper or a card picked up, a key of the keypad, a wrong code, the case opening, a detail noticed.
  | "paper"
  | "card"
  | "key"
  | "deny"
  | "unlatch"
  | "found"
  // The way down: the wall panel sliding away, the card reader, its answer, the armoured door.
  | "panel"
  | "reader"
  | "granted"
  | "vault"
  // The archives: the last memory coming back (ten seconds, in step with what the chamber shows).
  | "memory"
  // The badge turning into the gold MVP card: a bright rising chime and a shimmer.
  | "gold"
  // The coffee machine of the security room: the cup brewing, the cup ready, a sip.
  | "brew"
  | "brewed"
  | "sip"
  // The snacks beside it: a bite.
  | "crunch";
type Point = { x: number; y: number; z: number };

/** What the engine is playing right now. Used by the tests, which cannot listen. */
export type SoundProbe = {
  state: string;
  area: string | null;
  voice: string | null;
  sliding: boolean;
  surface: Surface;
  settings: AudioSettings;
  /** True while the atmosphere is lowered under the narrator's voice. */
  ducked: boolean;
  /** Loudness of the last few milliseconds (0 = silence) and its peak. */
  rms: number;
  peak: number;
  /** The last samples sent to the speakers, for the tests to analyse (loudness by frequency band). */
  wave: Float32Array | null;
  sampleRate: number;
  /** The last sounds started, oldest first: "12.40 step:marble". */
  log: string[];
};

export type Sound = {
  /** Browsers only allow sound after a click or a key press: call this from one. */
  unlock(): void;
  configure(settings: AudioSettings): void;
  /** The narrator is speaking (or has finished): the atmosphere steps back so the voice stays clear. */
  duck(on: boolean): void;
  /** Where the visitor's ears are and which way they face, for spatial sounds. */
  listener(at: Point, forwardX: number, forwardZ: number): void;
  /** The visitor is now in this area: changes the atmosphere, the echo and the floor. */
  area(id: string): void;
  /** One footstep. `effort` is 0 when walking and 1 when running. */
  step(effort: number, foot: number): void;
  /** The sole that brakes when the visitor stops: `strength` is 1 after a run, less after a walk. */
  scuff(strength: number): void;
  /** Pushing off for a jump. */
  jump(): void;
  /** Landing on both feet: `strength` is about 0.5 after a jump and 1 after a fall from the podium. */
  land(strength: number): void;
  /** The flashlight's switch: a click, a little brighter when it comes on. */
  /** The flashlight's switch, from one light to another ("off", "white", "uv"). While the ultraviolet light is on, its quiet hum goes on. */
  torch(mode: "off" | "white" | "uv", from?: "off" | "white" | "uv"): void;
  /** The slide: call every frame with its strength (1 = full speed), and with 0 when it ends. */
  slide(level: number): void;
  /** The display case the visitor is close to (or null), and how present it should be (0..1). */
  voice(id: string | null, at: Point | null, presence: number): void;
  cue(name: Cue, at?: Point): void;
  probe(): SoundProbe;
  dispose(): void;
};

type Graph = {
  audio: AudioContext;
  master: GainNode;
  ambience: GainNode;
  effects: GainNode;
  echo: GainNode;
  analyser: AnalyserNode;
  white: AudioBuffer;
  brown: AudioBuffer;
};

// How loud each family of sounds is, set by measuring the output (see docs/MUSEUM_SPEC.md §13):
// the room's atmosphere stays in the background, footsteps sit clearly above it,
// a display case's voice is just audible from two metres, cues and the slide are the loudest.
const STEP_GAIN = 9;
const SLIDE_GAIN = 0.8;
const VOICE_GAIN = 4;
const CUE_GAIN = 5;

/** Central frequency of the slide's hiss on each floor. */
const SLIDE_HZ: Record<Surface, number> = { marble: 1500, stone: 900, wood: 600, metal: 2600, rock: 750 };

function noiseBuffer(audio: AudioContext, seconds: number, brown: boolean) {
  const buffer = audio.createBuffer(1, Math.floor(audio.sampleRate * seconds), audio.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i += 1) {
    const white = Math.random() * 2 - 1;
    // Brown noise: each sample drifts from the previous one, which keeps only the low rumble.
    last = brown ? (last + 0.02 * white) / 1.02 : white;
    data[i] = brown ? last * 3.5 : white;
  }
  return buffer;
}

/** The echo of a large room: noise that dies away. */
function impulse(audio: AudioContext, seconds: number) {
  const length = Math.floor(audio.sampleRate * seconds);
  const buffer = audio.createBuffer(2, length, audio.sampleRate);
  for (let channel = 0; channel < 2; channel += 1) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 3);
  }
  return buffer;
}

type PingOptions = { glide?: number; swell?: boolean; delay?: number };

/** A pure note that fades away (or, with `swell`, grows and stops). */
function ping(g: Graph, out: AudioNode, hz: number, seconds: number, level: number, options: PingOptions = {}) {
  const start = g.audio.currentTime + (options.delay ?? 0);
  const oscillator = g.audio.createOscillator();
  const gain = g.audio.createGain();
  oscillator.frequency.setValueAtTime(hz, start);
  if (options.glide) oscillator.frequency.exponentialRampToValueAtTime(hz * options.glide, start + seconds);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(level, start + (options.swell ? seconds * 0.92 : Math.min(0.012, seconds / 4)));
  gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  oscillator.connect(gain).connect(out);
  oscillator.start(start);
  oscillator.stop(start + seconds + 0.03);
}

/** A burst of filtered noise: a sole, a click, a knock. With `to`, its colour sweeps: a whoosh. */
function burst(g: Graph, out: AudioNode, type: BiquadFilterType, hz: number, q: number, seconds: number, level: number, delay = 0, to?: number) {
  const start = g.audio.currentTime + delay;
  const source = g.audio.createBufferSource();
  source.buffer = g.white;
  const filter = g.audio.createBiquadFilter();
  filter.type = type;
  filter.frequency.setValueAtTime(hz, start);
  if (to) filter.frequency.exponentialRampToValueAtTime(to, start + seconds);
  filter.Q.value = q;
  const gain = g.audio.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(level, start + (to ? seconds * 0.4 : 0.004));
  gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  source.connect(filter).connect(gain).connect(out);
  source.start(start, Math.random());
  source.stop(start + seconds + 0.03);
}

/** A slow wobble applied to a volume. */
function wobble(audio: AudioContext, target: AudioParam, hz: number, depth: number) {
  const oscillator = audio.createOscillator();
  oscillator.frequency.value = hz;
  const amount = audio.createGain();
  amount.gain.value = depth;
  oscillator.connect(amount).connect(target);
  oscillator.start();
  return oscillator;
}

/** A small bell: a pure note, its octave and a faint third partial, struck at `at` and ringing away. */
function bell(g: Graph, out: AudioNode, hz: number, at: number, seconds: number, level: number) {
  for (const [ratio, share] of [
    [1, 1],
    [2, 0.22],
    [3.01, 0.06],
  ] as const) {
    const oscillator = g.audio.createOscillator();
    oscillator.frequency.value = hz * ratio;
    const gain = g.audio.createGain();
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(level * share, at + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds / ratio);
    oscillator.connect(gain).connect(out);
    oscillator.start(at);
    oscillator.stop(at + seconds / ratio + 0.05);
  }
}

/** A soft held chord: two slightly detuned voices per note, fading in and out over `seconds`. */
function pad(g: Graph, out: AudioNode, notes: number[], at: number, seconds: number, level: number) {
  const gain = g.audio.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(level, at + Math.min(0.9, seconds / 3));
  gain.gain.setValueAtTime(level, at + seconds * 0.8);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds + 1.2);
  gain.connect(out);
  const voices = [...notes.flatMap((hz) => [hz * 0.9977, hz * 1.0023]), notes[0] / 2];
  for (const hz of voices) {
    const oscillator = g.audio.createOscillator();
    oscillator.type = hz === notes[0] / 2 ? "sine" : "triangle";
    oscillator.frequency.value = hz;
    const share = g.audio.createGain();
    share.gain.value = hz === notes[0] / 2 ? 0.5 : 0.5 / voices.length;
    oscillator.connect(share).connect(gain);
    oscillator.start(at);
    oscillator.stop(at + seconds + 1.3);
  }
}

/**
 * Plays a song in a loop into `out`: the notes are scheduled a little ahead on the audio clock, so they keep time.
 * Each bell goes to the dry mix, to an echo that answers it (a delay fed back on itself, darker each time), and
 * to the hall's long ring (a convolver). Returns the function that stops it.
 */
function playSong(g: Graph, song: Song, level: number, out: AudioNode): () => void {
  const bus = g.audio.createGain();
  bus.gain.value = level;
  bus.connect(out);
  const voice = g.audio.createGain();
  voice.connect(bus);
  const delay = g.audio.createDelay(4);
  delay.delayTime.value = song.echo[0];
  const darker = g.audio.createBiquadFilter();
  darker.type = "lowpass";
  darker.frequency.value = 2400;
  const back = g.audio.createGain();
  back.gain.value = song.echo[1];
  voice.connect(delay).connect(darker).connect(back).connect(delay);
  const answer = g.audio.createGain();
  answer.gain.value = 0.7;
  darker.connect(answer).connect(bus);
  const hall = g.audio.createConvolver();
  hall.buffer = impulse(g.audio, song.space);
  const send = g.audio.createGain();
  send.gain.value = 0.55;
  voice.connect(send).connect(hall).connect(bus);
  const padOut = g.audio.createGain();
  padOut.gain.value = 0.5;
  padOut.connect(bus);
  padOut.connect(send);

  const perBar = stepsPerBar(song);
  let index = 0;
  let next = g.audio.currentTime + 0.15;
  let alive = true;
  let timer = 0;
  const schedule = () => {
    if (!alive) return;
    const now = g.audio.currentTime;
    if (g.audio.state === "running") {
      // Back from a long pause (a hidden tab): start again from the next step rather than catch up.
      if (next < now - 0.3) next = now + 0.05;
      while (next < now + 0.4) {
        const step = index % song.lead.length;
        if (step % perBar === 0) pad(g, padOut, song.chords[step / perBar], next, perBar * song.step, 0.5);
        const hz = song.lead[step];
        if (hz > 0) bell(g, voice, hz, next, song.ring, 1);
        index += 1;
        next += song.step;
      }
    }
    timer = window.setTimeout(schedule, 120);
  };
  schedule();
  return () => {
    alive = false;
    window.clearTimeout(timer);
    const now = g.audio.currentTime;
    bus.gain.setTargetAtTime(0, now, 0.3);
    window.setTimeout(() => bus.disconnect(), 3000);
  };
}

/** Plays a recipe of layers into `out` until the returned function is called. */
function play(g: Graph, layers: Layer[], out: AudioNode): () => void {
  let alive = true;
  const sources: AudioScheduledSourceNode[] = [];
  const timers = new Set<number>();
  const songs: (() => void)[] = [];
  /** Calls `fire` again and again, a random time apart; skips a turn while the sound is paused. */
  const sometimes = (every: [number, number], fire: () => void) => {
    const next = () => {
      const id = window.setTimeout(
        () => {
          timers.delete(id);
          if (!alive) return;
          if (g.audio.state === "running") fire();
          next();
        },
        (every[0] + Math.random() * (every[1] - every[0])) * 1000,
      );
      timers.add(id);
    };
    next();
  };

  for (const layer of layers) {
    if (layer.kind === "air") {
      const source = g.audio.createBufferSource();
      // Below 1 kHz the bed is made from brown noise, which sounds like a room rather than a hiss.
      // Its deep rumble is removed: small speakers cannot play it, and headphones would boom.
      const soft = layer.hz < 1000;
      source.buffer = soft ? g.brown : g.white;
      source.loop = true;
      const rumble = g.audio.createBiquadFilter();
      rumble.type = "highpass";
      rumble.frequency.value = soft ? 110 : 20;
      const filter = g.audio.createBiquadFilter();
      filter.type = layer.band === "low" ? "lowpass" : layer.band === "high" ? "highpass" : "bandpass";
      filter.frequency.value = layer.hz;
      filter.Q.value = layer.q ?? 0.7;
      const gain = g.audio.createGain();
      gain.gain.value = layer.level;
      source.connect(rumble).connect(filter).connect(gain).connect(out);
      source.start(0, Math.random() * 1.5);
      sources.push(source);
      if (layer.sway) sources.push(wobble(g.audio, gain.gain, layer.sway[0], layer.level * layer.sway[1]));
    } else if (layer.kind === "drone" || layer.kind === "hum") {
      const notes = layer.kind === "drone" ? layer.notes : [layer.hz, layer.hz * 2, layer.hz * 3];
      const weights = layer.kind === "drone" ? notes.map(() => 1 / notes.length) : [0.6, 0.28, 0.12];
      const gain = g.audio.createGain();
      gain.gain.value = layer.level;
      gain.connect(out);
      notes.forEach((hz, index) => {
        const oscillator = g.audio.createOscillator();
        oscillator.frequency.value = hz;
        const share = g.audio.createGain();
        share.gain.value = weights[index];
        oscillator.connect(share).connect(gain);
        oscillator.start();
        sources.push(oscillator);
      });
      if (layer.kind === "drone" && layer.beat) sources.push(wobble(g.audio, gain.gain, layer.beat, layer.level * 0.35));
    } else if (layer.kind === "tones") {
      sometimes(layer.every, () => {
        for (let k = 0; k < (layer.burst ?? 1); k += 1) {
          const hz = layer.notes
            ? layer.notes[Math.floor(Math.random() * layer.notes.length)]
            : (layer.range?.[0] ?? 440) + Math.random() * ((layer.range?.[1] ?? 880) - (layer.range?.[0] ?? 440));
          ping(g, out, hz, layer.decay, layer.level, { glide: layer.glide, swell: layer.swell, delay: k * 0.13 });
        }
      });
    } else if (layer.kind === "song") {
      songs.push(playSong(g, layer.song, layer.level, out));
    } else {
      sometimes(layer.every, () => {
        for (let k = 0; k < (layer.burst ?? 1); k += 1) burst(g, out, "bandpass", layer.tone * (0.9 + Math.random() * 0.2), 3, 0.02, layer.level, k * 0.07);
      });
    }
  }

  return () => {
    alive = false;
    for (const id of timers) window.clearTimeout(id);
    for (const stop of songs) stop();
    for (const source of sources) {
      try {
        source.stop();
      } catch {
        // Already stopped.
      }
    }
  };
}

/** How much of the atmosphere is left while the narrator speaks. */
const DUCKED = 0.45;

/**
 * @param alwaysOn Test mode: keep playing when the page is in the background, so that the levels can be measured.
 */
export function createSound(alwaysOn = false): Sound {
  let graph: Graph | null = null;
  let failed = false;
  let unlocked = false;
  let settings: AudioSettings = { muted: false, master: 0.8, ambience: 0.7, effects: 0.8 };
  let ducked = false;
  let wanted = "rotonde";
  let floor: Surface = "marble";
  let ambience: { id: string; gain: GainNode; stop: () => void } | null = null;
  let voice: { id: string; gain: GainNode; panner: PannerNode; stop: () => void } | null = null;
  let sliding: { source: AudioBufferSourceNode; filter: BiquadFilterNode; gain: GainNode } | null = null;
  /** The ultraviolet light's hum: wanted while it is on, playing once the sound can be heard. */
  let uvWanted = false;
  let hum: { gain: GainNode; sources: OscillatorNode[] } | null = null;
  const log: string[] = [];
  const timers = new Set<number>();

  const note = (g: Graph, what: string) => {
    log.push(`${g.audio.currentTime.toFixed(2)} ${what}`);
    if (log.length > 60) log.shift();
  };
  const later = (seconds: number, run: () => void) => {
    const id = window.setTimeout(() => {
      timers.delete(id);
      run();
    }, seconds * 1000);
    timers.add(id);
  };

  function build(): Graph | null {
    if (graph || failed) return graph;
    try {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) throw new Error("Web Audio indisponible");
      const audio = new Ctor();
      const master = audio.createGain();
      // A limiter, so that several sounds at once never become harsh.
      const limiter = audio.createDynamicsCompressor();
      limiter.threshold.value = -14;
      limiter.ratio.value = 6;
      const analyser = audio.createAnalyser();
      analyser.fftSize = 4096;
      master.connect(limiter).connect(analyser).connect(audio.destination);
      const ambienceBus = audio.createGain();
      const effects = audio.createGain();
      ambienceBus.connect(master);
      effects.connect(master);
      const echo = audio.createGain();
      echo.gain.value = AMBIENCES[wanted]?.echo ?? 0.3;
      const reverb = audio.createConvolver();
      reverb.buffer = impulse(audio, 1.7);
      effects.connect(echo).connect(reverb).connect(master);
      graph = { audio, master, ambience: ambienceBus, effects, echo, analyser, white: noiseBuffer(audio, 2, false), brown: noiseBuffer(audio, 3, true) };
      audio.onstatechange = () => sync();
      apply();
    } catch (error) {
      // No sound on this device: the visit works exactly the same without it.
      failed = true;
      clientLogger.warn("Musée · Immersion", "Son indisponible : la visite continue sans le son", {
        raison: error instanceof Error ? error.message : String(error),
      });
    }
    return graph;
  }

  /** The graph, but only when it can actually be heard. */
  const live = () => (graph && graph.audio.state === "running" ? graph : null);

  function apply() {
    if (!graph) return;
    const now = graph.audio.currentTime;
    graph.master.gain.setTargetAtTime(settings.master, now, 0.05);
    graph.ambience.gain.setTargetAtTime(settings.ambience * (ducked ? DUCKED : 1), now, 0.05);
    graph.effects.gain.setTargetAtTime(settings.effects, now, 0.05);
    const awake = !settings.muted && unlocked && (alwaysOn || !document.hidden);
    if (awake && graph.audio.state === "suspended") graph.audio.resume().then(sync, () => {});
    if (!awake && graph.audio.state === "running") graph.audio.suspend().catch(() => {});
  }

  /** Starts or stops the quiet electrical hum of the ultraviolet light: a low buzz and a faint high whine. */
  function syncHum() {
    const g = live();
    if (!g) return;
    const now = g.audio.currentTime;
    if (uvWanted && !hum) {
      const gain = g.audio.createGain();
      gain.gain.value = 0;
      gain.gain.setTargetAtTime(1, now + 0.15, 0.15);
      gain.connect(g.effects);
      const low = g.audio.createBiquadFilter();
      low.type = "lowpass";
      low.frequency.value = 420;
      low.connect(gain);
      const buzz = g.audio.createOscillator();
      buzz.type = "sawtooth";
      buzz.frequency.value = 100;
      const buzzLevel = g.audio.createGain();
      buzzLevel.gain.value = 0.006;
      buzz.connect(buzzLevel).connect(low);
      const whine = g.audio.createOscillator();
      whine.frequency.value = 7400;
      const whineLevel = g.audio.createGain();
      whineLevel.gain.value = 0.0012;
      whine.connect(whineLevel).connect(gain);
      buzz.start();
      whine.start();
      hum = { gain, sources: [buzz, whine] };
      note(g, "uv:hum:on");
    } else if (!uvWanted && hum) {
      const ending = hum;
      hum = null;
      ending.gain.gain.setTargetAtTime(0, now, 0.05);
      for (const source of ending.sources) source.stop(now + 0.4);
      note(g, "uv:hum:off");
    }
  }

  /** Makes the atmosphere match the area the visitor is in, with a crossfade. */
  function sync() {
    syncHum();
    const g = live();
    if (!g || ambience?.id === wanted) return;
    const now = g.audio.currentTime;
    if (ambience) {
      const old = ambience;
      old.gain.gain.setTargetAtTime(0, now, 0.4);
      later(2.5, () => {
        old.stop();
        old.gain.disconnect();
      });
    }
    const recipe = AMBIENCES[wanted];
    g.echo.gain.setTargetAtTime(recipe?.echo ?? 0.3, now, 0.5);
    if (!recipe) {
      ambience = null;
      return;
    }
    const gain = g.audio.createGain();
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(1, now, 0.6);
    gain.connect(g.ambience);
    ambience = { id: wanted, gain, stop: play(g, recipe.layers, gain) };
    note(g, `ambience:${wanted}`);
  }

  /** A sound placed in the room: it is heard from where the object stands. */
  function placed(g: Graph, at: Point) {
    const panner = new PannerNode(g.audio, { panningModel: "HRTF", distanceModel: "inverse", refDistance: 1.2, maxDistance: 14, rolloffFactor: 1.3 });
    panner.positionX.value = at.x;
    panner.positionY.value = at.y;
    panner.positionZ.value = at.z;
    panner.connect(g.effects);
    return panner;
  }

  const onVisibility = () => apply();
  document.addEventListener("visibilitychange", onVisibility);

  return {
    unlock() {
      unlocked = true;
      build();
      apply();
    },
    configure(next) {
      settings = { ...next };
      apply();
    },
    duck(on) {
      if (ducked === on) return;
      ducked = on;
      // Slower than a volume change: the room fades back a little, it is not switched off.
      graph?.ambience.gain.setTargetAtTime(settings.ambience * (ducked ? DUCKED : 1), graph.audio.currentTime, 0.3);
    },
    listener(at, forwardX, forwardZ) {
      const g = live();
      if (!g) return;
      const ears = g.audio.listener;
      if (ears.positionX) {
        ears.positionX.value = at.x;
        ears.positionY.value = at.y;
        ears.positionZ.value = at.z;
        ears.forwardX.value = forwardX;
        ears.forwardY.value = 0;
        ears.forwardZ.value = forwardZ;
        ears.upX.value = 0;
        ears.upY.value = 1;
        ears.upZ.value = 0;
      } else {
        // Older browsers.
        ears.setPosition(at.x, at.y, at.z);
        ears.setOrientation(forwardX, 0, forwardZ, 0, 1, 0);
      }
    },
    area(id) {
      wanted = id;
      floor = surfaceOf(id);
      sync();
    },
    step(effort, foot) {
      const g = live();
      if (!g) return;
      const out = g.effects;
      const loud = STEP_GAIN * (1 + 0.6 * effort);
      const vary = 0.94 + Math.random() * 0.12 - foot * 0.04;
      if (floor === "marble") {
        // Hard and bright: the sole clicks, the heel thuds, the hall answers.
        burst(g, out, "bandpass", 3200 * vary, 1.2, 0.035, 0.125 * loud);
        burst(g, out, "bandpass", 900 * vary, 2, 0.07, 0.2 * loud);
        ping(g, out, 118 * vary, 0.07, 0.04 * loud, { glide: 0.5 });
      } else if (floor === "rock") {
        // Rough stone underfoot: a dull knock, and a little grit under the sole.
        burst(g, out, "bandpass", 800 * vary, 0.9, 0.07, 0.15 * loud);
        burst(g, out, "highpass", 3800 * vary, 0.6, 0.05, 0.03 * loud, 0.015);
        ping(g, out, 90 * vary, 0.09, 0.035 * loud, { glide: 0.5 });
      } else if (floor === "stone") {
        // Duller and shorter: tiles that do not ring.
        burst(g, out, "bandpass", 1100 * vary, 0.8, 0.06, 0.14 * loud);
        ping(g, out, 100 * vary, 0.08, 0.03 * loud, { glide: 0.5 });
      } else if (floor === "wood") {
        // A hollow knock: the board resonates under the foot.
        burst(g, out, "bandpass", 210 * vary, 7, 0.09, 0.6 * loud);
        burst(g, out, "bandpass", 480 * vary, 3, 0.06, 0.32 * loud);
        burst(g, out, "lowpass", 1400, 0.7, 0.035, 0.12 * loud);
        ping(g, out, 85 * vary, 0.09, 0.03 * loud, { glide: 0.55 });
      } else {
        // A metal deck: a click, and the plate rings for a moment.
        burst(g, out, "bandpass", 2400 * vary, 2, 0.03, 0.06 * loud);
        for (const partial of [540, 1290, 2110]) ping(g, out, partial * vary, 0.22, 0.01 * loud);
        ping(g, out, 95 * vary, 0.08, 0.03 * loud, { glide: 0.55 });
      }
      note(g, `step:${floor}${effort > 0.5 ? ":run" : ""}`);
    },
    scuff(strength) {
      const g = live();
      if (!g) return;
      burst(g, g.effects, "bandpass", SLIDE_HZ[floor] * 0.6, 0.7, 0.14, 0.05 * STEP_GAIN * strength, 0, SLIDE_HZ[floor] * 0.35);
      note(g, `scuff:${floor}`);
    },
    jump() {
      const g = live();
      if (!g) return;
      // The soles leave the floor: a short rub that rises, and no heel.
      burst(g, g.effects, "bandpass", SLIDE_HZ[floor] * 0.7, 0.8, 0.1, 0.035 * STEP_GAIN, 0, SLIDE_HZ[floor] * 1.5);
      note(g, `jump:${floor}`);
    },
    land(strength) {
      const g = live();
      if (!g) return;
      // Both feet at once: the floor's own knock, with the weight of the body under it.
      const loud = STEP_GAIN * (0.45 + 0.75 * strength);
      const knock = { marble: 900, stone: 700, wood: 240, metal: 1500, rock: 620 }[floor];
      burst(g, g.effects, "bandpass", knock, 1.4, 0.09, 0.2 * loud);
      burst(g, g.effects, "lowpass", 260, 0.7, 0.12, 0.14 * loud);
      ping(g, g.effects, 74, 0.14, 0.05 * loud, { glide: 0.5 });
      if (floor === "metal") ping(g, g.effects, 540, 0.3, 0.012 * loud);
      note(g, `land:${floor}`);
    },
    torch(mode, from = "off") {
      uvWanted = mode === "uv";
      const g = live();
      if (!g) return;
      const out = g.effects;
      const on = mode !== "off";
      let at = 0;
      if (on && from !== "off") {
        // From one light to the other: the selector ring turns two notches before the button clicks.
        burst(g, out, "bandpass", 1900, 5, 0.018, 0.25);
        burst(g, out, "bandpass", 1700, 5, 0.018, 0.22, 0.07);
        at = 0.13;
      }
      // A push button: the spring gives way, then the contact snaps home.
      burst(g, out, "highpass", 2600, 0.7, 0.012, 0.5, at);
      burst(g, out, "bandpass", on ? 3400 : 2300, 4, 0.03, 0.4, at + 0.028);
      if (mode === "uv") {
        // The ultraviolet diode wakes with a faint rising whine.
        ping(g, out, 1900, 0.16, 0.014, { glide: 1.5, delay: at + 0.03 });
        burst(g, out, "bandpass", 6000, 2, 0.12, 0.012, at + 0.03, 8000);
      } else if (from === "uv" && !on) {
        ping(g, out, 1700, 0.14, 0.012, { glide: 0.6, delay: at + 0.03 });
      } else {
        ping(g, out, on ? 1250 : 880, 0.05, 0.03, { glide: 0.7, delay: at + 0.028 });
      }
      note(g, `torch:${mode === "white" ? "on" : mode === "uv" ? "uv" : "off"}`);
      syncHum();
    },
    slide(level) {
      const g = live();
      if (level <= 0 || !g) {
        if (!sliding) return;
        const ending = sliding;
        sliding = null;
        const audio = ending.source.context;
        ending.gain.gain.setTargetAtTime(0, audio.currentTime, 0.05);
        ending.source.stop(audio.currentTime + 0.3);
        if (g) note(g, "slide:end");
        return;
      }
      const now = g.audio.currentTime;
      if (!sliding) {
        const source = g.audio.createBufferSource();
        source.buffer = g.white;
        source.loop = true;
        const filter = g.audio.createBiquadFilter();
        filter.type = "bandpass";
        filter.Q.value = 0.9;
        filter.frequency.value = SLIDE_HZ[floor];
        const gain = g.audio.createGain();
        gain.gain.value = 0;
        source.connect(filter).connect(gain).connect(g.effects);
        source.start();
        sliding = { source, filter, gain };
        note(g, `slide:start:${floor}`);
      }
      // Fast: loud and bright. As friction wins, the hiss sinks and fades.
      sliding.gain.gain.setTargetAtTime(SLIDE_GAIN * level, now, 0.04);
      sliding.filter.frequency.setTargetAtTime(SLIDE_HZ[floor] * (0.6 + 0.7 * level), now, 0.05);
    },
    voice(id, at, presence) {
      const g = live();
      if (!g) return;
      const now = g.audio.currentTime;
      if (voice && voice.id !== id) {
        const old = voice;
        voice = null;
        old.gain.gain.setTargetAtTime(0, now, 0.25);
        later(1.2, () => {
          old.stop();
          old.gain.disconnect();
        });
      }
      if (!id || !at) return;
      if (!voice) {
        const layers = VOICES[id] ?? MACHINES[id];
        if (!layers) return;
        const gain = g.audio.createGain();
        gain.gain.value = 0;
        const panner = placed(g, at);
        gain.connect(panner);
        voice = { id, gain, panner, stop: play(g, layers, gain) };
        note(g, `voice:${id}`);
      }
      voice.gain.gain.setTargetAtTime(VOICE_GAIN * presence, now, 0.4);
    },
    cue(name, at) {
      const g = live();
      if (!g) return;
      const out = g.audio.createGain();
      out.gain.value = CUE_GAIN;
      out.connect(at ? placed(g, at) : g.effects);
      if (name === "examine") {
        // Leaning towards the glass: a breath, a rising note, and the glass answers.
        burst(g, out, "bandpass", 500, 0.8, 0.4, 0.05, 0, 1800);
        ping(g, out, 196, 0.45, 0.03, { glide: 1.5 });
        ping(g, out, 2637, 0.6, 0.018, { delay: 0.12 });
        ping(g, out, 3951, 0.5, 0.01, { delay: 0.12 });
      } else if (name === "close") {
        burst(g, out, "bandpass", 1600, 0.8, 0.3, 0.04, 0, 450);
        ping(g, out, 294, 0.4, 0.025, { glide: 0.667 });
      } else if (name === "door") {
        // The air of the doorway, then the heavy door.
        burst(g, out, "bandpass", 180, 0.7, 0.5, 0.1, 0, 700);
        ping(g, out, 70, 0.35, 0.12, { glide: 0.55 });
      } else if (name === "arrive") {
        const key = AMBIENCES[wanted]?.key ?? 293.7;
        ping(g, out, key, 1.4, 0.04);
        ping(g, out, key * 1.5, 1.6, 0.03, { delay: 0.16 });
      } else if (name === "locked") {
        ping(g, out, 92, 0.12, 0.12, { glide: 0.7 });
        ping(g, out, 88, 0.12, 0.1, { glide: 0.7, delay: 0.16 });
      } else if (name === "restore") {
        // A souvenir comes back: four rising notes and a shimmer.
        [660, 880, 990, 1320].forEach((hz, index) => ping(g, out, hz, 1.1, 0.035, { delay: index * 0.09 }));
        burst(g, out, "bandpass", 2000, 1, 0.8, 0.015, 0, 6000);
      } else if (name === "portal") {
        // The portal opens: air drawn in, a low note that rises, then the rotunda's own notes answer high up.
        burst(g, out, "bandpass", 260, 0.9, 1.7, 0.06, 0, 2600);
        ping(g, out, 73.4, 2.2, 0.09, { glide: 2 });
        [293.7, 440, 587.3, 880].forEach((hz, index) => ping(g, out, hz, 2.4, 0.03, { delay: 0.55 + index * 0.17 }));
        burst(g, out, "bandpass", 3200, 1, 1.2, 0.012, 1.1, 7000);
      } else if (name === "select") {
        // A room is chosen on the miniature: two small bright notes.
        ping(g, out, 880, 0.3, 0.02);
        ping(g, out, 1318.5, 0.45, 0.014, { delay: 0.06 });
      } else if (name === "gold") {
        // The band of light crosses the card: a shimmer, then a rising chime that rings on.
        burst(g, out, "highpass", 4200, 0.7, 1.4, 0.02, 0, 9000);
        [784, 987.8, 1174.7, 1568, 1975.5].forEach((hz, index) => ping(g, out, hz, 1.6, 0.035, { delay: 0.1 + index * 0.11 }));
        ping(g, out, 392, 2.2, 0.03, { delay: 0.1 });
      } else if (name === "complete") {
        [523.3, 659.3, 784, 1046.5, 1318.5].forEach((hz, index) => ping(g, out, hz, 1.8, 0.04, { delay: index * 0.12 }));
      } else if (name === "paper") {
        // A sheet of paper picked up: two soft rustles.
        burst(g, out, "highpass", 3800, 0.6, 0.09, 0.05);
        burst(g, out, "bandpass", 5200, 0.9, 0.12, 0.035, 0.07, 2600);
      } else if (name === "card") {
        // A plastic card lifted from its stand: a tick, and a small bright note.
        burst(g, out, "bandpass", 4200, 3, 0.02, 0.07);
        ping(g, out, 1568, 0.25, 0.018, { delay: 0.03 });
      } else if (name === "key") {
        // A key of the keypad: the rubber dome and its beep.
        burst(g, out, "bandpass", 2100, 3, 0.02, 0.06);
        ping(g, out, 1046.5, 0.07, 0.02);
      } else if (name === "deny") {
        // Wrong code: two low notes, never harsh.
        ping(g, out, 196, 0.16, 0.06);
        ping(g, out, 185, 0.22, 0.06, { delay: 0.17 });
      } else if (name === "unlatch") {
        // The case opens: two notes of approval, the wheel and the bolt, then the hood sliding up its columns.
        ping(g, out, 1318.5, 0.12, 0.03);
        ping(g, out, 1760, 0.2, 0.03, { delay: 0.1 });
        burst(g, out, "bandpass", 900, 2, 0.05, 0.12, 0.25);
        ping(g, out, 110, 0.12, 0.1, { glide: 0.6, delay: 0.25 });
        burst(g, out, "bandpass", 1400, 3, 0.04, 0.1, 0.55);
        burst(g, out, "bandpass", 700, 0.8, 1.2, 0.03, 0.65, 1500);
        ping(g, out, 880, 1.2, 0.02, { delay: 1.9 });
      } else if (name === "found") {
        // A detail noticed: one quiet note that hangs in the air.
        ping(g, out, 987.8, 0.9, 0.02);
        ping(g, out, 1480, 1.1, 0.012, { delay: 0.12 });
      } else if (name === "panel") {
        // A piece of wall gives way: a dull knock, then stone dragged over stone, then the stop.
        ping(g, out, 62, 0.3, 0.16, { glide: 0.6 });
        burst(g, out, "bandpass", 420, 1.2, 0.08, 0.1);
        burst(g, out, "bandpass", 240, 0.8, 1.7, 0.1, 0.7, 150);
        burst(g, out, "highpass", 2600, 0.5, 1.5, 0.012, 0.75);
        ping(g, out, 55, 0.35, 0.14, { glide: 0.55, delay: 2.4 });
        burst(g, out, "bandpass", 300, 1, 0.1, 0.08, 2.4);
      } else if (name === "reader") {
        // The card comes to the reader: a beep when it touches, then the quick ticks of the reading.
        ping(g, out, 1760, 0.09, 0.03, { delay: 0.45 });
        [0.62, 0.76, 0.9, 1.04].forEach((delay) => ping(g, out, 2093, 0.04, 0.014, { delay }));
      } else if (name === "granted") {
        // Access granted: three rising notes and the relay that answers.
        [1318.5, 1760, 2637].forEach((hz, index) => ping(g, out, hz, 0.3, 0.03, { delay: index * 0.09 }));
        burst(g, out, "bandpass", 900, 2.5, 0.04, 0.12, 0.3);
      } else if (name === "vault") {
        // The armoured door: its bars drawn back, the hub turning tooth by tooth, the two leaves rumbling
        // apart on their rails, the air of the room behind, and a last low stop. Then a chord that hangs.
        for (const delay of [0.1, 0.55]) {
          burst(g, out, "bandpass", 320, 2, 0.09, 0.16, delay);
          ping(g, out, 74, 0.22, 0.14, { glide: 0.6, delay });
        }
        [0.2, 0.34, 0.48, 0.62, 0.76, 0.9].forEach((delay) => burst(g, out, "bandpass", 1500, 4, 0.03, 0.05, delay));
        burst(g, out, "bandpass", 110, 0.7, 2.5, 0.2, 1.05, 70);
        ping(g, out, 46, 2.5, 0.12, { delay: 1.05, glide: 0.8 });
        burst(g, out, "bandpass", 1200, 0.8, 1.4, 0.03, 1.1, 4200);
        ping(g, out, 52, 0.5, 0.18, { glide: 0.5, delay: 3.4 });
        burst(g, out, "bandpass", 260, 1, 0.14, 0.1, 3.4);
        [146.8, 220, 329.6].forEach((hz, index) => ping(g, out, hz, 3.2, 0.025, { delay: 2.3 + index * 0.25 }));
      } else if (name === "brew") {
        // The machine: the pump's low growl, then the coffee gurgling into the cup for three seconds.
        ping(g, out, 70, 2.9, 0.05, { glide: 0.9 });
        burst(g, out, "lowpass", 260, 0.7, 2.9, 0.05, 0.1);
        for (let i = 0; i < 14; i += 1) ping(g, out, 160 + ((i * 53) % 140), 0.12, 0.05, { delay: 0.4 + i * 0.18, glide: 0.6 });
      } else if (name === "brewed") {
        // Ready: two bright notes.
        ping(g, out, 988, 0.25, 0.04);
        ping(g, out, 1319, 0.4, 0.04, { delay: 0.14 });
      } else if (name === "sip") {
        // A sip, then a second.
        ping(g, out, 420, 0.16, 0.03, { glide: 0.62 });
        ping(g, out, 380, 0.14, 0.025, { delay: 0.22, glide: 0.63 });
        burst(g, out, "bandpass", 900, 1.2, 0.12, 0.02, 0.02);
      } else if (name === "crunch") {
        // A packet rustles, then two crisp bites.
        burst(g, out, "highpass", 3200, 0.6, 0.18, 0.025);
        for (const delay of [0.22, 0.5]) {
          burst(g, out, "bandpass", 1800, 1.4, 0.07, 0.07, delay);
          burst(g, out, "bandpass", 700, 1.1, 0.06, 0.05, delay + 0.03);
        }
      } else if (name === "memory") {
        // The core wakes: a low swell, and its rings gathering speed.
        ping(g, out, 55, 3, 0.1, { swell: true });
        burst(g, out, "bandpass", 300, 0.9, 2.5, 0.04, 0.2, 1400);
        // The fragments come back one by one: the note of each room of the museum, higher and higher.
        const rooms = ["espace", "sante", "planete", "numerique", "societe"].map((id) => AMBIENCES[id]?.key ?? 261.6);
        for (let i = 0; i < 14; i += 1) ping(g, out, rooms[i % rooms.length] * 2 ** (1 + Math.floor(i / rooms.length)), 1.2, 0.022, { delay: 1.6 + i * 0.33 });
        // The cracks close: everything rises together.
        burst(g, out, "bandpass", 200, 0.8, 2.4, 0.07, 5, 4000);
        ping(g, out, 110, 2.3, 0.05, { delay: 5, glide: 4, swell: true });
        // The crystal opens on the memory: one deep stroke, a wide chord that hangs, and a shimmer.
        ping(g, out, 49, 0.9, 0.2, { delay: 7.3, glide: 0.6 });
        [73.4, 146.8, 220, 293.7, 370, 440, 587.3, 880].forEach((hz, index) => ping(g, out, hz, 5.5, index < 2 ? 0.08 : 0.04, { delay: 7.3 + index * 0.03 }));
        burst(g, out, "highpass", 5000, 0.6, 1.8, 0.03, 7.3);
        // The missing year lights up.
        [1174.7, 1480, 1760].forEach((hz, index) => ping(g, out, hz, 2.6, 0.025, { delay: 9 + index * 0.15 }));
      } else {
        ping(g, out, 80, 0.1, 0.14, { glide: 0.55 });
        burst(g, out, "bandpass", 600, 0.7, 0.1, 0.06);
      }
      note(g, `cue:${name}`);
    },
    probe() {
      const result: SoundProbe = {
        state: graph?.audio.state ?? (failed ? "unavailable" : "not started"),
        area: ambience?.id ?? null,
        voice: voice?.id ?? null,
        sliding: sliding !== null,
        surface: floor,
        settings: { ...settings },
        ducked,
        rms: 0,
        peak: 0,
        wave: null,
        sampleRate: graph?.audio.sampleRate ?? 0,
        log: [...log],
      };
      if (!graph) return result;
      const wave = new Float32Array(graph.analyser.fftSize);
      graph.analyser.getFloatTimeDomainData(wave);
      let squares = 0;
      for (const sample of wave) {
        squares += sample * sample;
        result.peak = Math.max(result.peak, Math.abs(sample));
      }
      result.rms = Math.sqrt(squares / wave.length);
      result.wave = wave;
      return result;
    },
    dispose() {
      document.removeEventListener("visibilitychange", onVisibility);
      for (const id of timers) window.clearTimeout(id);
      ambience?.stop();
      voice?.stop();
      for (const source of hum?.sources ?? []) source.stop();
      graph?.audio.close().catch(() => {});
      graph = null;
      failed = true;
    },
  };
}
