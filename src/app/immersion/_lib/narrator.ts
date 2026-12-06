// The museum's voice: reads a text aloud, one sentence at a time, and tells the
// interface which sentence it is on so the subtitles follow.
//
// Only one thing is ever said at once: starting a narration ends the one before.
//
// The narrator does not know how sound is produced. It is given two "voice
// engines": one that speaks (today the browser's own French voice, free and
// without any key) and a silent one that only keeps time, so subtitles still
// roll when no French voice exists or the sound is off. Another engine
// (recorded files, a speech service chosen by the team) can replace the first
// without touching the rest.

export type VoiceEngine = {
  /** Can this engine speak French right now? */
  ready(): boolean;
  /**
   * Says one sentence at this volume (0 to 1), then calls `done` once: true when it was said to
   * the end, false when it could not be said. Returns a way to cut it short (then `done` is not called).
   */
  say(sentence: string, volume: number, done: (said: boolean) => void): () => void;
};

/** What is being said: an exhibit's description, a room's welcome, the receptionist, the guard of the security room. */
export type LineKind = "exhibit" | "room" | "reception" | "guard" | "hostess";
export type Line = {
  id: string;
  kind: LineKind;
  sentences: readonly string[];
  /**
   * Called once, when the line is over: true when it was said to its last sentence, false when it
   * was cut short (stopped, or replaced by another line). What follows a line in a dialogue hangs here.
   */
  end?: (said: boolean) => void;
};

export type VoiceState = {
  status: "idle" | "speaking" | "paused";
  /** The line being said (or paused), and the sentence it is on: the subtitle. */
  id: string | null;
  kind: LineKind | null;
  sentence: string | null;
  /** False when the sentence is only shown, not heard (no French voice, or sound off). */
  voiced: boolean;
};

export const SILENT: VoiceState = { status: "idle", id: null, kind: null, sentence: null, voiced: false };

export type Narrator = {
  /** Says this line from its first sentence; whatever was being said stops. */
  speak(line: Line): void;
  /** Stops after remembering the sentence, so `resume` says it again from its start. */
  pause(): void;
  resume(): void;
  stop(): void;
  /** 0 to 1. At 0 nothing is heard and the subtitles roll alone. Applies from the next sentence. */
  setVolume(volume: number): void;
  /** Is a French voice available on this device? */
  canSpeak(): boolean;
  state(): VoiceState;
};

export function createNarrator(engines: { voice: VoiceEngine; silent: VoiceEngine }, onChange: (state: VoiceState) => void): Narrator {
  let line: Line | null = null;
  let index = 0;
  let status: VoiceState["status"] = "idle";
  let voiced = false;
  let volume = 1;
  /** Cuts the sentence being said. */
  let cut: (() => void) | null = null;
  /** Counts what was started: an answer from an older sentence is ignored. */
  let turn = 0;

  const state = (): VoiceState =>
    line && status !== "idle" ? { status, id: line.id, kind: line.kind, sentence: line.sentences[index] ?? null, voiced } : SILENT;
  const publish = () => onChange(state());

  function halt() {
    turn += 1;
    cut?.();
    cut = null;
  }

  function say(engine: VoiceEngine) {
    if (!line) return;
    const mine = (turn += 1);
    voiced = engine === engines.voice;
    publish();
    cut = engine.say(line.sentences[index], volume, (said) => {
      if (mine !== turn) return;
      // A voice that fails (refused by the browser, lost mid-sentence) gives way to the silent
      // one for this sentence: the subtitle stays on screen for as long as it takes to read.
      if (!said && engine === engines.voice) say(engines.silent);
      else next(index + 1);
    });
  }

  /** The line is over: the interface is told first, then whoever was waiting for its end. */
  function over(said: boolean, tell = true) {
    const ended = line;
    line = null;
    status = "idle";
    cut = null;
    if (tell) publish();
    ended?.end?.(said);
  }

  function next(at: number) {
    if (!line) return;
    index = at;
    if (index >= line.sentences.length) {
      over(true);
      return;
    }
    say(volume > 0 && engines.voice.ready() ? engines.voice : engines.silent);
  }

  return {
    speak(next_) {
      halt();
      // The line this one replaces was cut short; the interface only hears of the new one.
      over(false, false);
      if (next_.sentences.length === 0) {
        line = null;
        status = "idle";
        publish();
        return;
      }
      line = next_;
      status = "speaking";
      next(0);
    },
    pause() {
      if (status !== "speaking") return;
      halt();
      status = "paused";
      publish();
    },
    resume() {
      if (status !== "paused") return;
      status = "speaking";
      next(index);
    },
    stop() {
      if (status === "idle") return;
      halt();
      over(false);
    },
    setVolume(next_) {
      volume = Math.min(1, Math.max(0, next_));
    },
    canSpeak: () => engines.voice.ready(),
    state,
  };
}

// ── The engines ──────────────────────────────────────────────────────────────

/** What we need to know of a browser voice to choose one. */
export type VoiceInfo = { name: string; lang: string; localService?: boolean };

/**
 * The French voice to use among those the device offers: French of France first, and the natural
 * sounding ones before the others (their names say so: « Natural », « Enhanced »…). Voices that run
 * online (localService false) are never chosen.
 */
export function bestFrenchVoice<V extends VoiceInfo>(voices: readonly V[]): V | null {
  let best: V | null = null;
  let top = -1;
  for (const voice of voices) {
    const lang = voice.lang.replace("_", "-").toLowerCase();
    if (lang !== "fr" && !lang.startsWith("fr-")) continue;
    // Privacy by design (« Conforme by design »): only the device's own voices. An online voice sends the
    // text to its maker's servers (Google, Microsoft…), which our privacy policy says never happens.
    if (voice.localService === false) continue;
    let score = 0;
    if (lang === "fr" || lang === "fr-fr") score += 4;
    if (/natural|neural|online|premium|enhanced|am[ée]lior/i.test(voice.name)) score += 3;
    else if (/google/i.test(voice.name)) score += 2;
    if (score > top) {
      top = score;
      best = voice;
    }
  }
  return best;
}

/** The browser's own speech synthesis: free, nothing to install, but the voice depends on the device. */
export function browserVoice(): VoiceEngine {
  const synth = typeof window !== "undefined" && "speechSynthesis" in window ? window.speechSynthesis : null;
  const pick = () => (synth ? bestFrenchVoice(synth.getVoices()) : null);
  // Browsers load their list of voices late: asking once makes them start.
  pick();
  // Kept here while it is said: some browsers forget an utterance nobody holds, and never say it has ended.
  let current: SpeechSynthesisUtterance | null = null;
  return {
    ready: () => pick() !== null,
    say(sentence, volume, done) {
      const voice = pick();
      if (!synth || !voice) {
        done(false);
        return () => {};
      }
      let over = false;
      const end = (said: boolean) => {
        if (over) return;
        over = true;
        clearTimeout(watchdog);
        current = null;
        done(said);
      };
      // A voice that never answers (lost network for an online voice, a browser that stays mute) is
      // given up after three times the time the sentence takes to read: the subtitle takes over.
      const watchdog = setTimeout(() => {
        if (over) return;
        synth.cancel();
        end(false);
      }, readingTime(sentence) * 3 + 5000);
      const utterance = new SpeechSynthesisUtterance(sentence);
      current = utterance;
      utterance.voice = voice;
      utterance.lang = voice.lang;
      utterance.volume = volume;
      // A touch slower than the default: a guide's pace, easier to follow while walking.
      utterance.rate = 0.96;
      utterance.onend = () => end(true);
      utterance.onerror = () => end(false);
      synth.speak(utterance);
      return () => {
        over = true;
        clearTimeout(watchdog);
        if (current === utterance) current = null;
        synth.cancel();
      };
    },
  };
}

/** How long a sentence stays on screen when nobody says it: a calm reading pace, never less than a blink. */
export const readingTime = (sentence: string): number => Math.max(1400, sentence.length * 62);

/** Says nothing: only waits for as long as the sentence takes to read. */
export function silentVoice(): VoiceEngine {
  return {
    ready: () => true,
    say(sentence, _volume, done) {
      const timer = setTimeout(() => done(true), readingTime(sentence));
      return () => clearTimeout(timer);
    },
  };
}
