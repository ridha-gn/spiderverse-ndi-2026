import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { EXHIBITS, QUESTIONS } from "@/content/museum";
import { HOST_LINES, ROOM_WELCOMES, exhibitNarration, sentences } from "./narration";
import type { VoiceEngine } from "./narrator";
import { ALL_RECORDINGS, RECORDINGS, ROOM_RECORDINGS, mouthAt, recordedVoice } from "./recorded-voice";

const hostSentences = Object.values(HOST_LINES).flatMap((line) => sentences(line));

describe("the receptionist's recorded voice", () => {
  it("records only the receptionist's own sentences, every one of them once a voice is chosen, with its file", () => {
    const recorded = Object.keys(RECORDINGS.sentences);
    for (const sentence of recorded) expect(hostSentences).toContain(sentence);
    if (RECORDINGS.voice) expect(recorded.sort()).toEqual([...hostSentences].sort());
    for (const { file, seconds, mouth } of Object.values(RECORDINGS.sentences)) {
      expect(file).toMatch(/^\/voix\/accueil\/[\w-]+\.mp3$/);
      expect(existsSync(join(process.cwd(), "public", file))).toBe(true);
      expect(seconds).toBeGreaterThan(0.3);
      expect(mouth?.length).toBeGreaterThan(2);
      for (const [ms, shape] of mouth ?? []) {
        expect(typeof ms).toBe("number");
        expect(["P", "A", "E", "O", "U", "_", "."]).toContain(shape);
      }
    }
  });

  it("is heard in the visit along with the rooms' voice", () => {
    for (const [sentence, recording] of Object.entries(RECORDINGS.sentences)) expect(ALL_RECORDINGS.sentences[sentence]).toBe(recording);
    for (const sentence of Object.keys(ROOM_RECORDINGS.sentences)) expect(ALL_RECORDINGS.sentences[sentence]).toBeDefined();
  });

  it("shapes the mouth from the last change at or before the moment", () => {
    const track: [number, string][] = [
      [0, "."],
      [120, "P"],
      [200, "A"],
      [380, "E"],
    ];
    expect(mouthAt(track, 0)).toBe(".");
    expect(mouthAt(track, 150)).toBe("P");
    expect(mouthAt(track, 379)).toBe("A");
    expect(mouthAt(track, 5000)).toBe("E");
    expect(mouthAt([[0, "?"]], 10)).toBe(".");
  });

  it("hands a sentence it has not recorded to the device's voice", () => {
    const said = vi.fn(() => () => {});
    const fallback: VoiceEngine = { ready: () => true, say: said };
    const voice = recordedVoice(fallback, { voice: null, sentences: {} });
    const done = vi.fn();
    voice.say("Bienvenue dans la Salle Espace.", 0.8, done);
    expect(said).toHaveBeenCalledWith("Bienvenue dans la Salle Espace.", 0.8, done);
    expect(voice.mouth()).toBeNull();
    expect(voice.ready()).toBe(true);
  });
});

describe("the rooms' recorded voice", () => {
  const welcomes = Object.values(ROOM_WELCOMES).flatMap((text) => sentences(text));
  const said = new Set(welcomes);
  for (const exhibit of EXHIBITS) {
    const question = QUESTIONS.find((q) => q.restores === exhibit.id);
    for (const saved of [true, false]) exhibitNarration(exhibit, { saved, question }).forEach((s) => said.add(s));
  }

  it("records only what the rooms say, every room's welcome once a voice is chosen, each with its file", () => {
    const recorded = Object.keys(ROOM_RECORDINGS.sentences);
    for (const sentence of recorded) expect(said.has(sentence)).toBe(true);
    if (ROOM_RECORDINGS.voice) for (const sentence of welcomes) expect(recorded).toContain(sentence);
    else expect(recorded).toEqual([]);
    for (const { file, seconds } of Object.values(ROOM_RECORDINGS.sentences)) {
      expect(file).toMatch(/^\/voix\/salles\/[\w-]+\.mp3$/);
      expect(existsSync(join(process.cwd(), "public", file))).toBe(true);
      expect(seconds).toBeGreaterThan(0.3);
    }
  });

  it("plays a room's recording, without moving anyone's lips", () => {
    const fallback: VoiceEngine = { ready: () => true, say: vi.fn(() => () => {}) };
    const play = vi.fn(() => Promise.resolve());
    vi.stubGlobal("Audio", class { preload = ""; currentTime = 0; volume = 1; paused = false; onended = null; onerror = null; play = play; pause() {} });
    vi.stubGlobal("window", {});
    const sentence = "Bienvenue dans la Salle Espace.";
    const voice = recordedVoice(fallback, { voice: null, sentences: { [sentence]: { file: "/voix/salles/espace-bienvenue-1.mp3", seconds: 1.8 } } });
    voice.say(sentence, 0.8, () => {});
    expect(play).toHaveBeenCalled();
    expect(fallback.say).not.toHaveBeenCalled();
    expect(voice.mouth()).toBe(".");
    vi.unstubAllGlobals();
  });
});
