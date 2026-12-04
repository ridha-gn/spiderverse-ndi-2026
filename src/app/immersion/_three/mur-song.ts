// « La berceuse de la Lune », the music of the Mur de l'Oubli's hall, composed by the team as plain data:
// a slow tune of small bells over a soft pad, in D major, with a long echo that answers each note and the
// ring of a large hall (sound.ts plays it, like the other atmospheres of soundscape.ts). Dreamy and calm, for
// a room of the moon, the stars and the years: nothing here is a recording or someone else's tune.

export type Song = {
  /** Seconds per step: an eighth note at 80 beats a minute. */
  step: number;
  /** One chord per bar, in hertz, held as a soft pad; its lowest note, an octave down, is the bass. */
  chords: number[][];
  /** The tune: the same number of steps for each bar, a note in hertz or 0 for a rest. */
  lead: number[];
  /** How long a bell rings, in seconds. */
  ring: number;
  /** The echo after each note: its delay in seconds, and how much comes back each time (0 to 1). */
  echo: [number, number];
  /** How long the hall rings, in seconds. */
  space: number;
};

// Equal temperament, A4 = 440 Hz.
const note = (semitonesFromA4: number) => Math.round(440 * 2 ** (semitonesFromA4 / 12) * 100) / 100;
const A2 = note(-24);
const B2 = note(-22);
const C3s = note(-20);
const D3 = note(-19);
const E3 = note(-17);
const F3s = note(-15);
const G2 = note(-26);
const A3 = note(-12);
const C4s = note(-8);
const A4 = note(0);
const B4 = note(2);
const C5s = note(4);
const D5 = note(5);
const E5 = note(7);
const F5s = note(9);
const A5 = note(12);
const B5 = note(14);

/** D, B minor, G, A: four bars, twice, the second time the tune climbs higher before it settles. */
const D = [D3, F3s, A3, C4s];
const Bm = [B2, D3, F3s, A3];
const G = [G2, B2, D3, F3s];
const A = [A2, C3s, E3, A3];

export const MUR_SONG: Song = {
  step: 60 / 80 / 2,
  chords: [D, Bm, G, A, D, Bm, G, A],
  // prettier-ignore
  lead: [
    F5s, 0, A5, 0, E5, 0, D5, 0,
    B4, 0, D5, 0, F5s, 0, 0, 0,
    D5, 0, B4, 0, A4, 0, B4, 0,
    E5, 0, 0, 0, C5s, 0, 0, 0,
    F5s, 0, A5, 0, B5, 0, A5, 0,
    F5s, 0, D5, 0, E5, 0, 0, 0,
    D5, 0, B4, 0, D5, 0, E5, 0,
    C5s, 0, 0, 0, A4, 0, 0, 0,
  ],
  ring: 1.8,
  // A dotted echo: three steps later, about half as loud each time.
  echo: [(60 / 80 / 2) * 3, 0.45],
  space: 3.4,
};

/** Steps in one bar of a song. */
export const stepsPerBar = (song: Song) => song.lead.length / song.chords.length;

/** Seconds before the song starts again. */
export const songLength = (song: Song) => song.lead.length * song.step;
