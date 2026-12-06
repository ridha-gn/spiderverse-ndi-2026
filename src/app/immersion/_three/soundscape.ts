// The museum's sound design, as data: what each floor sounds like, the
// atmosphere of each room, and the quiet "voice" of each display case.
//
// Everything is synthesised by sound.ts from these recipes. Nothing here is a
// recording, an archive or a scientific sonification of real data: these are
// evocations made by the team, and the interface says so.
//
// No import from three or from the browser: this file is plain data, checked
// by soundscape.test.ts against the museum's content.

import { ACCUEIL_SONG } from "./accueil-song";
import { MUR_SONG, type Song } from "./mur-song";

/** "rock": the rough stone of the hidden passage under Salle Santé, a little gritty underfoot. */
export type Surface = "marble" | "stone" | "wood" | "metal" | "rock";

/** One ingredient of an atmosphere. Levels are between 0 and 1, before the visitor's volume settings. */
export type Layer =
  /** A bed of filtered noise: air, wind, fans, a distant murmur. `sway` makes it breathe ([cycles per second, depth 0..1]). */
  | { kind: "air"; band: "low" | "band" | "high"; hz: number; q?: number; level: number; sway?: [number, number] }
  /** Sustained pure tones (in hertz). `beat` adds a slow tremolo, in cycles per second. */
  | { kind: "drone"; notes: number[]; level: number; beat?: number }
  /** An electrical hum: a fundamental and its first harmonics. */
  | { kind: "hum"; hz: number; level: number }
  /**
   * Short notes at random moments, `every` [min, max] seconds apart, picked in `notes` or anywhere in `range`.
   * `decay` is their length in seconds; `glide` bends the pitch (2 = ends an octave higher);
   * `burst` repeats the note; `swell` makes it grow instead of fading.
   */
  | { kind: "tones"; notes?: number[]; range?: [number, number]; every: [number, number]; level: number; decay: number; glide?: number; burst?: number; swell?: boolean }
  /** Tiny clicks: relays, keys, a ratchet. `tone` is their colour in hertz. */
  | { kind: "ticks"; every: [number, number]; level: number; tone: number; burst?: number }
  /** Music, looped: a tune of bells over a pad, with its own echo and the ring of the hall (mur-song.ts). */
  | { kind: "song"; song: Song; level: number };

export type Ambience = {
  /** What the floor is made of: decides the sound of every footstep. */
  surface: Surface;
  /** How much the room echoes (0 = dry, 1 = cathedral). */
  echo: number;
  /** The note played when the visitor walks in, in hertz. */
  key: number;
  layers: Layer[];
};

/** The atmosphere heard once behind the wall of Salle Santé, on the hidden stairs and in the maze under the room. */
export const PASSAGE_SOUND = "souterrain";

/** The Mur hall while its wall is played: the hall without its song, since each broken case rings the tune. */
export const MUR_PLAY_SOUND = "galerie-mur:jeu";

/**
 * Keyed by area id: "accueil", "rotonde", the slug of each room, "archives" (the chamber of the secret quest),
 * and "souterrain" (the passage that leads to it).
 */
export const AMBIENCES: Record<string, Ambience> = {
  // The reception hall: marble and carpet, the quiet breath of the ventilation, a warm low note, and
  // « Le hall s'éveille », a few slow bells that ring through the marble, kept low under the receptionist's voice.
  accueil: {
    surface: "marble",
    echo: 0.4,
    key: 261.6,
    layers: [
      { kind: "air", band: "band", hz: 260, q: 0.5, level: 0.13, sway: [0.04, 0.25] },
      { kind: "air", band: "band", hz: 900, q: 0.7, level: 0.03, sway: [0.06, 0.5] },
      { kind: "drone", notes: [130.8, 196], level: 0.01, beat: 0.07 },
      { kind: "song", song: ACCUEIL_SONG, level: 0.055 },
    ],
  },
  // A large marble hall under a dome: mostly air, and a long echo.
  rotonde: {
    surface: "marble",
    echo: 0.55,
    key: 293.7,
    layers: [
      { kind: "air", band: "band", hz: 320, q: 0.5, level: 0.16, sway: [0.05, 0.3] },
      { kind: "air", band: "band", hz: 1200, q: 0.6, level: 0.04, sway: [0.07, 0.6] },
      { kind: "drone", notes: [146.8, 220], level: 0.012, beat: 0.08 },
    ],
  },
  // The deck of a space station: a deep drone, distant instruments.
  espace: {
    surface: "metal",
    echo: 0.35,
    key: 220,
    layers: [
      { kind: "drone", notes: [98, 98.6, 146.8, 196], level: 0.06, beat: 0.06 },
      { kind: "air", band: "band", hz: 420, q: 0.6, level: 0.18 },
      { kind: "air", band: "high", hz: 5000, level: 0.012, sway: [0.11, 0.7] },
      { kind: "hum", hz: 120, level: 0.02 },
      { kind: "tones", notes: [880, 1174.7, 1318.5], every: [5, 12], level: 0.04, decay: 0.25 },
    ],
  },
  // A calm clinic: ventilation that breathes slowly, a soft monitor far away.
  sante: {
    surface: "stone",
    echo: 0.25,
    key: 261.6,
    layers: [
      { kind: "air", band: "band", hz: 350, q: 0.5, level: 0.34, sway: [0.2, 0.4] },
      { kind: "hum", hz: 100, level: 0.018 },
      { kind: "tones", notes: [659.3, 880], every: [7, 13], level: 0.028, decay: 0.12 },
    ],
  },
  // Outdoors under the canopy: wind, running water, a few birds.
  planete: {
    surface: "wood",
    echo: 0.15,
    key: 329.6,
    layers: [
      { kind: "air", band: "band", hz: 600, q: 0.5, level: 0.2, sway: [0.09, 0.6] },
      { kind: "tones", range: [2200, 4200], every: [0.15, 0.6], level: 0.014, decay: 0.05, glide: 1.25 },
      { kind: "tones", range: [2800, 3800], every: [4, 10], level: 0.03, decay: 0.16, glide: 1.45, burst: 3 },
    ],
  },
  // A machine room: fans, mains hum, data chattering.
  numerique: {
    surface: "metal",
    echo: 0.3,
    key: 246.9,
    layers: [
      { kind: "hum", hz: 100, level: 0.05 },
      { kind: "air", band: "band", hz: 700, q: 1.2, level: 0.32 },
      { kind: "ticks", every: [0.08, 0.5], level: 0.022, tone: 3500 },
      { kind: "tones", notes: [1760, 2093, 2637], every: [3, 8], level: 0.016, decay: 0.06 },
    ],
  },
  // A meeting place under lanterns: a warm chord, a murmur, small bells.
  societe: {
    surface: "wood",
    echo: 0.3,
    key: 349.2,
    layers: [
      { kind: "drone", notes: [220, 277.2, 329.6], level: 0.07, beat: 0.15 },
      { kind: "air", band: "band", hz: 500, q: 0.8, level: 0.24, sway: [0.5, 0.7] },
      { kind: "tones", notes: [523.3, 659.3, 784], every: [6, 14], level: 0.028, decay: 1.2 },
    ],
  },
  // The security room of the Cyber Escape (« Galerie haute »): air conditioning, the low hum of the building's
  // electricity, a keyboard somewhere, and now and then a console's beep. The racks have their own voice (MACHINES).
  "galerie-archives": {
    surface: "metal",
    echo: 0.25,
    key: 220,
    layers: [
      { kind: "air", band: "low", hz: 300, level: 0.16, sway: [0.05, 0.2] },
      { kind: "hum", hz: 50, level: 0.02 },
      { kind: "ticks", every: [3, 8], level: 0.012, tone: 2200, burst: 5 },
      { kind: "tones", notes: [1760, 2093], every: [9, 18], level: 0.012, decay: 0.09 },
    ],
  },
  // The hall of the Mur de l'Oubli (« Galerie haute »): a large room of stone under a sky of stars, its air,
  // and « La berceuse de la Lune », a slow tune of bells that echoes through the hall (mur-song.ts).
  "galerie-mur": {
    surface: "stone",
    echo: 0.6,
    key: 293.7,
    layers: [
      { kind: "air", band: "band", hz: 280, q: 0.5, level: 0.1, sway: [0.04, 0.3] },
      { kind: "song", song: MUR_SONG, level: 0.09 },
    ],
  },
  // The hidden passage: still, cold air, a very low hum of the building above, a drop of water now and then,
  // a little grit trickling somewhere, and far away the building settling. Mysterious, never frightening.
  souterrain: {
    surface: "rock",
    echo: 0.6,
    key: 174.6,
    layers: [
      { kind: "air", band: "band", hz: 190, q: 0.5, level: 0.12, sway: [0.03, 0.4] },
      { kind: "drone", notes: [49, 73.4], level: 0.03, beat: 0.04 },
      { kind: "tones", notes: [1568, 2093, 2349], every: [4, 11], level: 0.03, decay: 0.16, glide: 1.35 },
      { kind: "ticks", every: [7, 16], level: 0.01, tone: 2600, burst: 4 },
      { kind: "tones", range: [140, 210], every: [16, 32], level: 0.012, decay: 1.1, glide: 0.82, swell: true },
    ],
  },
  // Under the museum, a round stone chamber that nobody has entered for a long time: a very low
  // drone, still air, a long echo, and now and then a high note from the sleeping core.
  archives: {
    surface: "stone",
    echo: 0.7,
    key: 196,
    layers: [
      { kind: "drone", notes: [55, 82.4, 110.3], level: 0.07, beat: 0.05 },
      { kind: "air", band: "band", hz: 220, q: 0.5, level: 0.14, sway: [0.04, 0.4] },
      { kind: "tones", notes: [1318.5, 1975.5], every: [6, 14], level: 0.02, decay: 1.6 },
    ],
  },
};

AMBIENCES[MUR_PLAY_SOUND] = {
  ...AMBIENCES["galerie-mur"],
  layers: AMBIENCES["galerie-mur"].layers.filter((layer) => layer.kind !== "song"),
};

/** The voice of the server racks of the Cyber Escape security room (MACHINES), placed where they stand. */
export const SOC_RACKS_VOICE = "soc:racks";

/**
 * Machines that make a sound of their own, heard from where they stand: louder as the visitor comes close,
 * low from across the room (the engine places them like a display case's voice). Keyed by a name of their own,
 * never an exhibit's id.
 */
export const MACHINES: Record<string, Layer[]> = {
  // The racks of the security room: the fans blowing, the mains hum, a faint whine, the disks ticking.
  [SOC_RACKS_VOICE]: [
    { kind: "air", band: "band", hz: 420, q: 0.7, level: 0.3, sway: [0.15, 0.15] },
    { kind: "air", band: "high", hz: 3200, level: 0.035 },
    { kind: "hum", hz: 100, level: 0.07 },
    { kind: "ticks", every: [0.25, 1.4], level: 0.03, tone: 3000, burst: 3 },
  ],
};

/** The sound that seems to come from each display case, heard when the visitor is close. Keyed by exhibit id. */
export const VOICES: Record<string, Layer[]> = {
  // Espace
  "espace-01": [
    { kind: "tones", notes: [1480], every: [2.2, 3.4], level: 0.0784, decay: 0.5 },
    { kind: "drone", notes: [110, 110.6, 164.8], level: 0.06 },
  ],
  "espace-02": [{ kind: "tones", notes: [42], every: [2.2, 3.6], level: 0.0991, decay: 0.9, glide: 7, swell: true }],
  "espace-03": [
    { kind: "air", band: "band", hz: 320, q: 0.6, level: 0.112, sway: [0.25, 0.8] },
    { kind: "ticks", every: [1.5, 4], level: 0.0355, tone: 2600 },
  ],
  "espace-04": [{ kind: "drone", notes: [98, 98.5, 146.8, 196], level: 0.08, beat: 0.1 }],
  "espace-05": [
    { kind: "hum", hz: 120, level: 0.0425 },
    { kind: "tones", notes: [1318.5, 1568], every: [3, 6], level: 0.05, decay: 0.08 },
  ],
  "espace-f1": [
    { kind: "tones", range: [900, 1500], every: [0.8, 2], level: 0.103, decay: 0.09, glide: 1.4 },
    { kind: "air", band: "band", hz: 1800, q: 0.7, level: 0.0515 },
  ],
  "espace-f2": [
    { kind: "drone", notes: [164.8, 220], level: 0.0513 },
    { kind: "tones", notes: [2093], every: [4, 8], level: 0.0362, decay: 0.4 },
  ],
  // Santé
  "sante-01": [
    { kind: "ticks", every: [0.5, 1.4], level: 0.174, tone: 4200 },
    { kind: "tones", range: [500, 900], every: [1, 2.5], level: 0.124, decay: 0.08, glide: 1.3 },
  ],
  "sante-02": [{ kind: "drone", notes: [196, 246.9], level: 0.0367, beat: 0.12 }],
  "sante-03": [{ kind: "tones", notes: [1760, 2217.5], every: [1.5, 3.5], level: 0.0736, decay: 0.25 }],
  "sante-04": [{ kind: "tones", notes: [392, 493.9, 587.3], every: [2.5, 5], level: 0.0661, decay: 0.9 }],
  "sante-05": [
    { kind: "tones", range: [400, 900], every: [0.3, 0.9], level: 0.0462, decay: 0.07, glide: 1.5 },
    { kind: "drone", notes: [196], level: 0.0292 },
  ],
  "sante-f1": [{ kind: "tones", range: [1100, 1700], every: [1, 2.4], level: 0.257, decay: 0.06, glide: 1.6 }],
  "sante-f2": [
    { kind: "drone", notes: [220, 330], level: 0.0342 },
    { kind: "ticks", every: [1.2, 2.8], level: 0.0284, tone: 4200 },
  ],
  // Planète
  "planete-01": [
    { kind: "air", band: "band", hz: 500, q: 0.6, level: 0.0787, sway: [0.1, 0.7] },
    { kind: "drone", notes: [130.8, 196], level: 0.0197 },
  ],
  "planete-02": [
    { kind: "hum", hz: 150, level: 0.0513 },
    { kind: "air", band: "high", hz: 6000, level: 0.0139, sway: [0.3, 0.5] },
  ],
  "planete-03": [
    { kind: "air", band: "high", hz: 3000, level: 0.021, sway: [0.08, 0.8] },
    { kind: "tones", notes: [1174.7], every: [4, 7], level: 0.035, decay: 0.3 },
  ],
  "planete-04": [
    { kind: "tones", range: [2600, 3600], every: [2, 5], level: 0.0594, decay: 0.15, glide: 1.4, burst: 2 },
    { kind: "ticks", every: [2, 5], level: 0.0475, tone: 900 },
  ],
  "planete-05": [
    { kind: "air", band: "band", hz: 380, q: 0.5, level: 0.0804, sway: [0.12, 0.8] },
    { kind: "tones", range: [300, 520], every: [1.2, 3], level: 0.0425, decay: 0.12, glide: 1.5 },
  ],
  "planete-f1": [
    { kind: "air", band: "band", hz: 700, q: 0.5, level: 0.0869, sway: [0.1, 0.6] },
    { kind: "tones", range: [3000, 4000], every: [2.5, 6], level: 0.0244, decay: 0.14, glide: 1.4, burst: 3 },
  ],
  "planete-f2": [
    { kind: "hum", hz: 100, level: 0.05 },
    { kind: "drone", notes: [150.5, 200], level: 0.04, beat: 0.2 },
  ],
  // Numérique
  "numerique-01": [
    { kind: "tones", notes: [987.8, 1318.5, 1975.5], every: [0.9, 2.4], level: 0.138, decay: 0.05 },
    { kind: "ticks", every: [0.4, 1.5], level: 0.0826, tone: 3000 },
  ],
  "numerique-02": [
    { kind: "ticks", every: [1.2, 2.6], level: 0.602, tone: 1800, burst: 2 },
    { kind: "tones", notes: [1568], every: [1.5, 3], level: 0.2, decay: 0.1 },
  ],
  "numerique-03": [
    { kind: "ticks", every: [0.06, 0.3], level: 0.175, tone: 4200 },
    { kind: "tones", notes: [1760, 2349.3], every: [1, 3], level: 0.142, decay: 0.04 },
  ],
  "numerique-04": [{ kind: "ticks", every: [0.5, 1.8], level: 0.562, tone: 2600, burst: 5 }],
  "numerique-05": [{ kind: "tones", notes: [261.6, 329.6, 392, 493.9, 587.3], every: [0.5, 1.1], level: 0.0587, decay: 0.5 }],
  "numerique-f1": [{ kind: "tones", notes: [523.3, 659.3, 784, 1046.5], every: [1.5, 3], level: 0.088, decay: 0.35 }],
  // Four notes for the four letters of DNA.
  "numerique-f2": [{ kind: "tones", notes: [440, 523.3, 392, 493.9], every: [0.35, 0.6], level: 0.0784, decay: 0.2 }],
  // Société
  "societe-01": [
    { kind: "ticks", every: [0.25, 0.4], level: 0.0344, tone: 700 },
    { kind: "drone", notes: [174.6, 261.6], level: 0.0457 },
  ],
  "societe-02": [
    { kind: "air", band: "high", hz: 4000, level: 0.024, sway: [0.1, 0.8] },
    { kind: "tones", range: [1500, 3000], every: [0.8, 2.5], level: 0.0421, decay: 0.5 },
  ],
  "societe-03": [
    { kind: "ticks", every: [0.8, 2.4], level: 0.282, tone: 2300, burst: 5 },
    { kind: "hum", hz: 100, level: 0.0508 },
  ],
  "societe-04": [
    { kind: "drone", notes: [261.6, 329.6, 392], level: 0.0284, beat: 0.1 },
    { kind: "tones", notes: [523.3, 587.3, 659.3, 784, 880], every: [2, 4], level: 0.0189, decay: 0.8 },
  ],
  "societe-05": [
    { kind: "ticks", every: [1.6, 2.2], level: 0.219, tone: 500, burst: 2 },
    { kind: "tones", range: [1100, 1600], every: [0.9, 2], level: 0.188, decay: 0.06, glide: 1.6 },
  ],
  "societe-f1": [
    { kind: "tones", notes: [784, 1046.5, 1318.5], every: [1.2, 2.8], level: 0.12, decay: 0.12 },
    { kind: "ticks", every: [0.6, 1.6], level: 0.08, tone: 3200 },
  ],
  "societe-f2": [
    { kind: "tones", range: [1100, 1700], every: [0.7, 1.8], level: 0.114, decay: 0.06, glide: 1.6 },
    { kind: "air", band: "band", hz: 2500, q: 0.8, level: 0.0476 },
  ],
};

/** The floor of an area, for footsteps: marble when the area has no atmosphere of its own. */
export const surfaceOf = (areaId: string): Surface => AMBIENCES[areaId]?.surface ?? "marble";
