// « La berceuse de la Lune », played by the wall itself: each broken brick rings the next note of the
// tune of the Mur's hall (immersion/_three/mur-song.ts, plain data), so a good rally plays the melody,
// and a cleared room ends its phrase with the chord of that bar.

import { MUR_SONG, stepsPerBar } from "../../../immersion/_three/mur-song";

/** Where each note of the tune sits in the song's steps (the rests left out). */
const STEPS: readonly number[] = MUR_SONG.lead.flatMap((hz, step) => (hz > 0 ? [step] : []));

/** The tune's notes in hertz, without its rests: 26 notes. */
export const TUNE: readonly number[] = STEPS.map((step) => MUR_SONG.lead[step]);

/** The n-th note the wall plays (from 0), the tune starting again after its last note. */
export const noteAt = (n: number): number => TUNE[((n % TUNE.length) + TUNE.length) % TUNE.length];

/** The chord of the bar the n-th note is in. */
export function chordAt(n: number): number[] {
  const step = STEPS[((n % STEPS.length) + STEPS.length) % STEPS.length];
  return MUR_SONG.chords[Math.floor(step / stepsPerBar(MUR_SONG))];
}
