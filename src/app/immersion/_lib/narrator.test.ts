import { describe, expect, it } from "vitest";
import { SILENT, bestFrenchVoice, createNarrator, readingTime, type VoiceEngine, type VoiceState } from "./narrator";

/** A voice engine the test drives by hand: it records what it is asked to say and ends a sentence on demand. */
function fakeEngine(ready = true) {
  const said: string[] = [];
  const volumes: number[] = [];
  let cuts = 0;
  let pending: ((ok: boolean) => void) | null = null;
  const engine: VoiceEngine = {
    ready: () => ready,
    say(sentence, volume, done) {
      said.push(sentence);
      volumes.push(volume);
      pending = done;
      return () => {
        cuts += 1;
        pending = null;
      };
    },
  };
  return {
    engine,
    said,
    volumes,
    cuts: () => cuts,
    /** The sentence in progress ends (or fails). */
    end(ok = true) {
      const done = pending;
      pending = null;
      done?.(ok);
    },
    setReady(next: boolean) {
      ready = next;
    },
  };
}

function setup(voiceReady = true) {
  const voice = fakeEngine(voiceReady);
  const silent = fakeEngine();
  const states: VoiceState[] = [];
  const narrator = createNarrator({ voice: voice.engine, silent: silent.engine }, (state) => states.push(state));
  return { voice, silent, states, narrator, last: () => states[states.length - 1] };
}

const CARTEL = { id: "espace-01", kind: "exhibit" as const, sentences: ["Un.", "Deux.", "Trois."] };
const WELCOME = { id: "salle:espace", kind: "room" as const, sentences: ["Bienvenue."] };

describe("the museum's voice", () => {
  it("says a line sentence by sentence and shows each one as a subtitle", () => {
    const { voice, narrator, last } = setup();
    narrator.speak(CARTEL);
    expect(last()).toEqual({ status: "speaking", id: "espace-01", kind: "exhibit", sentence: "Un.", voiced: true });
    voice.end();
    expect(last().sentence).toBe("Deux.");
    voice.end();
    voice.end();
    expect(last()).toBe(SILENT);
    expect(voice.said).toEqual(["Un.", "Deux.", "Trois."]);
  });

  it("never says two things at once: a new line cuts the one before", () => {
    const { voice, narrator, last } = setup();
    narrator.speak(CARTEL);
    narrator.speak(WELCOME);
    expect(voice.cuts()).toBe(1);
    expect(last().id).toBe("salle:espace");
    // The end of the sentence that was cut must not move the new line forward.
    voice.end();
    expect(last()).toBe(SILENT);
    expect(voice.said).toEqual(["Un.", "Bienvenue."]);
  });

  it("pauses, then resumes from the start of the sentence it was on", () => {
    const { voice, narrator, last } = setup();
    narrator.speak(CARTEL);
    voice.end();
    narrator.pause();
    expect(last()).toMatchObject({ status: "paused", sentence: "Deux." });
    narrator.pause();
    narrator.resume();
    expect(last()).toMatchObject({ status: "speaking", sentence: "Deux." });
    expect(voice.said).toEqual(["Un.", "Deux.", "Deux."]);
    voice.end();
    voice.end();
    expect(last()).toBe(SILENT);
  });

  it("replays from the first sentence, and stops when asked", () => {
    const { voice, narrator, last } = setup();
    narrator.speak(CARTEL);
    voice.end();
    narrator.speak(CARTEL);
    expect(last().sentence).toBe("Un.");
    narrator.stop();
    expect(last()).toBe(SILENT);
    narrator.resume();
    narrator.stop();
    expect(voice.said).toEqual(["Un.", "Deux.", "Un."]);
  });

  it("rolls the subtitles alone when there is no French voice or the volume is at zero", () => {
    const none = setup(false);
    none.narrator.speak(WELCOME);
    expect(none.narrator.canSpeak()).toBe(false);
    expect(none.last()).toMatchObject({ sentence: "Bienvenue.", voiced: false });
    expect(none.voice.said).toEqual([]);
    none.silent.end();
    expect(none.last()).toBe(SILENT);

    const muted = setup();
    muted.narrator.setVolume(0);
    muted.narrator.speak(WELCOME);
    expect(muted.voice.said).toEqual([]);
    expect(muted.last().voiced).toBe(false);
  });

  it("keeps a sentence on screen when the voice fails on it, then tries the voice again", () => {
    const { voice, silent, narrator, last } = setup();
    narrator.speak(CARTEL);
    voice.end(false);
    expect(last()).toMatchObject({ sentence: "Un.", voiced: false });
    silent.end();
    expect(last()).toMatchObject({ sentence: "Deux.", voiced: true });
  });

  it("passes the volume on, kept between 0 and 1", () => {
    const { voice, narrator } = setup();
    narrator.setVolume(0.4);
    narrator.speak(WELCOME);
    narrator.setVolume(7);
    narrator.speak(WELCOME);
    expect(voice.volumes).toEqual([0.4, 1]);
  });

  it("tells a line's own listener how it ended: said to the end, or cut short", () => {
    const { voice, narrator } = setup();
    const ends: string[] = [];
    const line = (id: string) => ({ ...WELCOME, id, end: (said: boolean) => ends.push(`${id}:${said}`) });
    narrator.speak(line("a"));
    voice.end();
    expect(ends).toEqual(["a:true"]);
    narrator.speak(line("b"));
    narrator.stop();
    expect(ends).toEqual(["a:true", "b:false"]);
    narrator.speak(line("c"));
    narrator.speak(line("d"));
    expect(ends).toEqual(["a:true", "b:false", "c:false"]);
    // Paused is not over: the listener waits for the end, or for the stop.
    narrator.pause();
    expect(ends).toHaveLength(3);
    narrator.stop();
    expect(ends[3]).toBe("d:false");
  });

  it("lets the end of a line start the next one, as in a dialogue", () => {
    const { voice, narrator, last } = setup();
    narrator.speak({ ...WELCOME, id: "question", end: (said) => said && narrator.speak({ ...WELCOME, id: "suite", sentences: ["Suite."] }) });
    voice.end();
    expect(last()).toMatchObject({ status: "speaking", id: "suite", sentence: "Suite." });
    voice.end();
    expect(last()).toBe(SILENT);
  });

  it("says nothing for an empty line", () => {
    const { voice, narrator, last } = setup();
    narrator.speak({ id: "vide", kind: "room", sentences: [] });
    expect(last()).toBe(SILENT);
    expect(voice.said).toEqual([]);
  });
});

describe("choosing the device's French voice", () => {
  it("prefers French of France, and a natural voice among those", () => {
    const voices = [
      { name: "Microsoft David", lang: "en-US" },
      { name: "Amélie", lang: "fr-CA" },
      { name: "Microsoft Hortense", lang: "fr-FR" },
      { name: "Microsoft Denise Online (Natural)", lang: "fr-FR" },
      { name: "Google français", lang: "fr-FR" },
    ];
    expect(bestFrenchVoice(voices)?.name).toBe("Microsoft Denise Online (Natural)");
    expect(bestFrenchVoice(voices.slice(0, 3))?.name).toBe("Microsoft Hortense");
    expect(bestFrenchVoice(voices.slice(0, 2))?.name).toBe("Amélie");
    expect(bestFrenchVoice([{ name: "Thomas", lang: "fr_FR" }])?.name).toBe("Thomas");
  });

  it("never picks a voice that runs online: the text would leave the device", () => {
    const voices = [
      { name: "Microsoft Hortense", lang: "fr-FR", localService: true },
      { name: "Microsoft Denise Online (Natural)", lang: "fr-FR", localService: false },
      { name: "Google français", lang: "fr-FR", localService: false },
    ];
    expect(bestFrenchVoice(voices)?.name).toBe("Microsoft Hortense");
    expect(bestFrenchVoice(voices.slice(1))).toBeNull();
  });

  it("finds none when the device has no French voice", () => {
    expect(bestFrenchVoice([{ name: "Microsoft David", lang: "en-US" }, { name: "Frida", lang: "fro" }])).toBeNull();
    expect(bestFrenchVoice([])).toBeNull();
  });
});

describe("subtitles without a voice", () => {
  it("stay long enough to be read", () => {
    expect(readingTime("Oui.")).toBe(1400);
    expect(readingTime("x".repeat(100))).toBe(6200);
  });
});
