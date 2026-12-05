// « Le hall s'éveille », the music of the reception hall, composed by the team as plain data: a few slow
// bells over warm chords, in C major like the hall's own note, played quietly and ringing through the marble
// hall (sound.ts plays it with the same player as the Mur de l'Oubli's song). Welcoming and unhurried, in the
// background of the receptionist's voice: nothing here is a recording or someone else's tune.

import type { Song } from "./mur-song";

// Equal temperament, A4 = 440 Hz.
const note = (semitonesFromA4: number) => Math.round(440 * 2 ** (semitonesFromA4 / 12) * 100) / 100;
const E2 = note(-29);
const F2 = note(-28);
const G2 = note(-26);
const A2 = note(-24);
const B2 = note(-22);
const C3 = note(-21);
const D3 = note(-19);
const E3 = note(-17);
const G3 = note(-14);
const A3 = note(-12);
const B3 = note(-10);
const F4 = note(-4);
const G4 = note(-2);
const A4 = note(0);
const B4 = note(2);
const C5 = note(3);
const D5 = note(5);
const E5 = note(7);
const G5 = note(10);

/** C, A minor, F, G, then C, E minor, F, G: open chords with their seventh or sixth, soft and warm. */
const C = [C3, E3, G3, B3];
const Am = [A2, C3, E3, G3];
const F = [F2, A2, C3, E3];
const G = [G2, D3, G3, A3];
const Em = [E2, G2, B2, D3];

export const ACCUEIL_SONG: Song = {
  // An eighth note at 66 beats a minute: slower than the Mur de l'Oubli's lullaby.
  step: 60 / 66 / 2,
  chords: [C, Am, F, G, C, Em, F, G],
  // prettier-ignore
  lead: [
    E5, 0, 0, 0, G4, 0, C5, 0,
    B4, 0, 0, 0, A4, 0, 0, 0,
    C5, 0, 0, 0, A4, 0, F4, 0,
    G4, 0, 0, 0, D5, 0, 0, 0,
    E5, 0, 0, 0, G5, 0, E5, 0,
    D5, 0, 0, 0, B4, 0, 0, 0,
    A4, 0, C5, 0, F4, 0, A4, 0,
    G4, 0, 0, 0, 0, 0, 0, 0,
  ],
  ring: 2.2,
  // A slow echo, four steps later, that fades quickly: the marble answers, it does not repeat.
  echo: [(60 / 66 / 2) * 4, 0.35],
  space: 3.8,
};
