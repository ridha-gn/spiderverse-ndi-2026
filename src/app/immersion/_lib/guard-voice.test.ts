import { describe, expect, it } from "vitest";
import { GUARD_LINES, guardLine, type GuardLine } from "./guard-lines";
import { GUARD_RECORDINGS, withGuardVoice } from "./guard-voice";
import { RECORDINGS } from "./recorded-voice";

const GUARD_SENTENCES = new Set((Object.keys(GUARD_LINES) as GuardLine[]).flatMap((key) => guardLine(key).sentences));

describe("the guard's recorded voice", () => {
  it("records only the guard's own sentences, each with its file, length and mouth", () => {
    for (const [sentence, recording] of Object.entries(GUARD_RECORDINGS.sentences)) {
      expect(GUARD_SENTENCES.has(sentence)).toBe(true);
      expect(recording.file).toMatch(/^\/voix\/garde\/[\w-]+\.mp3$/);
      expect(recording.seconds).toBeGreaterThan(0);
      expect(Array.isArray(recording.mouth)).toBe(true);
    }
  });

  it("is kept apart from the receptionist's, and both are heard", () => {
    const both = withGuardVoice(RECORDINGS, {
      voice: null,
      sentences: { "Bien joué !": { file: "/voix/garde/first-1.mp3", seconds: 0.8, mouth: [[0, "E"]] } },
    });
    for (const sentence of Object.keys(RECORDINGS.sentences)) expect(both.sentences[sentence]).toBe(RECORDINGS.sentences[sentence]);
    expect(both.sentences["Bien joué !"].file).toBe("/voix/garde/first-1.mp3");
    expect(both.voice).toBe(RECORDINGS.voice);
    for (const sentence of Object.keys(RECORDINGS.sentences)) expect(GUARD_SENTENCES.has(sentence)).toBe(false);
  });
});
