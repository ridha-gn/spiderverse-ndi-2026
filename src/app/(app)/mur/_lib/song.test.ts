import { describe, expect, it } from "vitest";
import { MUR_SONG } from "../../../immersion/_three/mur-song";
import { TUNE, chordAt, noteAt } from "./song";

describe("the lullaby, one note per broken brick", () => {
  it("is the hall's tune without its rests: 26 notes", () => {
    expect(TUNE).toHaveLength(26);
    expect(TUNE.every((hz) => hz > 0)).toBe(true);
    expect(TUNE).toEqual(MUR_SONG.lead.filter((hz) => hz > 0));
  });

  it("starts again from the first note after the last one", () => {
    expect(noteAt(0)).toBe(MUR_SONG.lead[0]);
    expect(noteAt(26)).toBe(noteAt(0));
    expect(noteAt(27)).toBe(noteAt(1));
  });

  it("gives the chord of the bar each note is in", () => {
    expect(chordAt(0)).toEqual(MUR_SONG.chords[0]);
    expect(chordAt(TUNE.length - 1)).toEqual(MUR_SONG.chords[7]);
    expect(chordAt(TUNE.length)).toEqual(MUR_SONG.chords[0]);
  });
});
