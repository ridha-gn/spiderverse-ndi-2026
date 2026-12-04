// The two flags of the reception hall, as plain numbers: where they hang and how
// each one is drawn. No 3D and no browser here, so the flags (flags.ts) and the
// tests read the same plan.
//
// They hang flat from brass poles high on the far wall of the hall, the wall a
// visitor faces as soon as they come in: Tunisia above the list of the rooms (on
// the left of the rotunda's doors), France above the brass plate of the dates (on
// the right). Both are above anyone's head, so they block no way, door or desk.

import { RECEPTION } from "./reception-plan";

const HALF_W = RECEPTION.width / 2;
const HALF_D = RECEPTION.depth / 2;

/** A rectangle drawn on the far wall: x across the wall, y up from the floor. */
export type WallRect = { x0: number; x1: number; y0: number; y1: number };

/**
 * What else is on the far wall (the numbers of reception.ts): the flags must not cover any of it.
 * The doorway with its brass frame, the « Rotonde » lettering over it, the board of the rooms and
 * the plate of the dates.
 */
export const FAR_WALL_FEATURES: Record<string, WallRect> = {
  doorway: { x0: -RECEPTION.door.width / 2 - 0.2, x1: RECEPTION.door.width / 2 + 0.2, y0: 0, y1: RECEPTION.door.height + 0.2 },
  lettering: { x0: -1.7, x1: 1.7, y0: RECEPTION.door.height + 0.95 - 0.54, y1: RECEPTION.door.height + 0.95 + 0.54 },
  board: { x0: -4.25 - 1.53, x1: -4.25 + 1.53, y0: 2.35 - 1.55, y1: 2.35 + 1.55 },
  plate: { x0: 4.25 - 1.8, x1: 4.25 + 1.8, y0: 2.5 - 0.57, y1: 2.5 + 0.57 },
};

/** Both national flags are 2:3 (height : length). */
export const FLAG_LENGTH = 1.65;
export const FLAG_HEIGHT = 1.1;

export type FlagId = "tunisie" | "france";

export type FlagSpot = {
  id: FlagId;
  /** Spoken and shown name (French). */
  label: string;
  /** Middle of the cloth, on the wall: x across, y up. */
  x: number;
  y: number;
};

/** The cloth hangs this far in front of the wall; the pole is a little further out. */
export const FLAG_OFF_WALL = 0.16;
/** The wall the flags hang on (z of the far wall). */
export const FLAG_WALL_Z = -HALF_D;

export const FLAGS: readonly FlagSpot[] = [
  { id: "tunisie", label: "Drapeau de la Tunisie", x: -4.25, y: 4.5 },
  { id: "france", label: "Drapeau de la France", x: 4.25, y: 4.5 },
];

/** The cloth of a flag, with its pole (a little wider and above it), as a rectangle on the wall. */
export function flagRect(flag: FlagSpot): WallRect {
  return {
    x0: flag.x - FLAG_LENGTH / 2 - 0.12,
    x1: flag.x + FLAG_LENGTH / 2 + 0.12,
    y0: flag.y - FLAG_HEIGHT / 2,
    y1: flag.y + FLAG_HEIGHT / 2 + 0.1,
  };
}

/** The height a visitor's head can reach, jumping included: everything below is the visitor's space. */
export const HEAD_ROOM = 2.4;
export const HALL = { halfWidth: HALF_W, height: RECEPTION.height };

export const overlaps = (a: WallRect, b: WallRect) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

// ---- How each flag is drawn ---------------------------------------------------------
// Coordinates on the cloth: u from the hoist (the pole side, 0) to the fly (1), v from the
// top (0) to the bottom (1), both as fractions of the flag's LENGTH (so v runs to 2/3).

/**
 * The flag of Tunisia, from Organic Law no. 99-56 of 30 June 1999 on the flag of the Republic of
 * Tunisia (Journal officiel de la République tunisienne no. 54, 6 July 1999), as transcribed by
 * Flags of the World, https://www.fotw.info/flags/tn_law.html, and drawn on the Wikimedia
 * construction sheet, https://commons.wikimedia.org/wiki/File:Flag_of_Tunisia_(construction_sheet).svg :
 * - a red rectangle whose width (hoist) is two thirds of its length;
 * - in its middle, where the diagonals cross, a white disc whose diameter is a third of the length;
 * - the crescent is what is left of a circle of diameter 1/4 of the length, centred on the disc,
 *   once a circle of diameter 1/5 of the length is taken away; that second circle is centred on
 *   the star's centre, so the crescent opens towards the fly;
 * - the five-pointed star's centre is on the horizontal axis, 1/30 of the length towards the fly
 *   from the middle, and its points touch a circle whose diameter is 15 % of the length; one point
 *   lies on the horizontal axis, aimed at the hoist (the Wikimedia drawing of the flag,
 *   https://commons.wikimedia.org/wiki/File:Flag_of_Tunisia.svg, has every one of these numbers).
 * Red as given by the same sources: #E70013.
 */
export const TUNISIA = {
  red: "#e70013",
  white: "#ffffff",
  ratio: 2 / 3,
  disc: { u: 0.5, v: 1 / 3, d: 1 / 3 },
  crescentOuter: { u: 0.5, v: 1 / 3, d: 1 / 4 },
  crescentInner: { u: 0.5 + 1 / 30, v: 1 / 3, d: 1 / 5 },
  star: { u: 0.5 + 1 / 30, v: 1 / 3, d: 0.15, points: 5 },
} as const;

/**
 * The flag of France: three equal vertical bands, blue at the hoist, white, red; 2:3. Colours are the
 * State's « bleu France » and « rouge Marianne » from the Système de design de l'État,
 * https://www.systeme-de-design.gouv.fr/fondamentaux/couleurs-palette
 */
export const FRANCE = {
  ratio: 2 / 3,
  bands: ["#000091", "#ffffff", "#e1000f"],
} as const;

/** The ten corners of a five-pointed star, in cloth units; the first point aims at the hoist (towards u = 0). */
export function starOutline(cu: number, cv: number, outerRadius: number): [number, number][] {
  // A regular pentagram's inner corners sit at r·sin(18°)/sin(126°) ≈ 0.382 r.
  const inner = (outerRadius * Math.sin(Math.PI / 10)) / Math.sin((7 * Math.PI) / 10);
  const corners: [number, number][] = [];
  for (let i = 0; i < 10; i += 1) {
    const angle = Math.PI + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? outerRadius : inner;
    corners.push([cu + r * Math.cos(angle), cv + r * Math.sin(angle)]);
  }
  return corners;
}
