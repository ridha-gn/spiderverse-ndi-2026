import { describe, expect, it } from "vitest";
import { ACCUEIL_SONG } from "./accueil-song";
import { songLength, stepsPerBar } from "./mur-song";

describe("« Le hall s’éveille », the music of the reception hall", () => {
  it("has the same number of steps in every bar, and a chord for each bar", () => {
    expect(Number.isInteger(stepsPerBar(ACCUEIL_SONG))).toBe(true);
    expect(stepsPerBar(ACCUEIL_SONG)).toBe(8);
    for (const chord of ACCUEIL_SONG.chords) expect(chord.length).toBeGreaterThanOrEqual(3);
  });

  it("stays slow and calm: a loop of about twenty seconds, never two notes in a row", () => {
    expect(songLength(ACCUEIL_SONG)).toBeGreaterThan(15);
    expect(songLength(ACCUEIL_SONG)).toBeLessThan(40);
    for (let i = 1; i < ACCUEIL_SONG.lead.length; i += 1) expect(ACCUEIL_SONG.lead[i] > 0 && ACCUEIL_SONG.lead[i - 1] > 0).toBe(false);
  });

  it("plays notes every speaker can play, the bells above the pad", () => {
    const tune = ACCUEIL_SONG.lead.filter((hz) => hz > 0);
    for (const hz of tune) {
      expect(hz).toBeGreaterThan(300);
      expect(hz).toBeLessThan(1200);
    }
    for (const hz of ACCUEIL_SONG.chords.flat()) {
      expect(hz / 2).toBeGreaterThan(40); // the bass, an octave down
      expect(hz).toBeLessThan(Math.min(...tune));
    }
  });

  it("answers each note with an echo that dies away, and rings like a large hall", () => {
    const [delay, feedback] = ACCUEIL_SONG.echo;
    expect(delay).toBeGreaterThan(0.2);
    expect(delay).toBeLessThan(4); // the longest delay the engine makes
    expect(feedback).toBeGreaterThan(0);
    expect(feedback).toBeLessThan(0.7);
    expect(ACCUEIL_SONG.space).toBeGreaterThan(2);
  });
});
