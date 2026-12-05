import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { CHECK_IN_LINES, HOST_LINES, sentences } from "./narration";
import type { VoiceEngine } from "./narrator";
import { RECORDINGS, mouthAt, recordedVoice } from "./recorded-voice";

// Her welcome and her check-in questions, all said with the same recorded voice.
const hostSentences = [...Object.values(HOST_LINES), ...Object.values(CHECK_IN_LINES)].flatMap((line) => sentences(line));

describe("the receptionist's recorded voice", () => {
  it("records only the receptionist's own sentences, every one of them once a voice is chosen, with its file", () => {
    const recorded = Object.keys(RECORDINGS.sentences);
    for (const sentence of recorded) expect(hostSentences).toContain(sentence);
    if (RECORDINGS.voice) expect(recorded.sort()).toEqual([...hostSentences].sort());
    for (const { file, seconds, mouth } of Object.values(RECORDINGS.sentences)) {
      expect(file).toMatch(/^\/voix\/accueil\/[\w-]+\.mp3$/);
      expect(existsSync(join(process.cwd(), "public", file))).toBe(true);
      expect(seconds).toBeGreaterThan(0.3);
      expect(mouth.length).toBeGreaterThan(2);
      for (const [ms, shape] of mouth) {
        expect(typeof ms).toBe("number");
        expect(["P", "A", "E", "O", "U", "_", "."]).toContain(shape);
      }
    }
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
