// The picture of each memory, shown when its brick breaks (docs/CASSE_SITE_SPEC.md). Three kinds, all free
// to show and credited in CREDITS.md:
// - the real photo the museum already has (the black hole, EHT/ESO, CC BY 4.0);
// - our own captures of the 3D visit's display cases, for the exhibits that have a 3D model there
//   (each model keeps its licence, see public/models/<id>/LICENSE.txt);
// - for the others, the exhibit's own drawing (ExhibitIcon.tsx) set on a lit plinth, as a picture.
//   Those SVG files are generated from the drawings by pictures.test.ts (MUR_PICTURES=write).

import type { Kind } from "./wall";

/** Exhibits that have a capture of their 3D model, in public/mur-photos/<id>.jpg. */
export const CAPTURED = [
  "espace-01",
  "espace-05",
  "planete-03",
  "planete-f1",
  "sante-01",
  "sante-02",
  "sante-05",
  "sante-f2",
  "numerique-05",
  "societe-01",
  "societe-03",
  "societe-f1",
] as const;

/** Real photos the museum already shows. */
export const REAL_PHOTOS: Readonly<Record<string, string>> = {
  "espace-04": "/models/espace-04/m87-eht.jpg",
};

export const PICTURE_DIR = "/mur-photos";

export function pictureUrl(id: string): string {
  if (REAL_PHOTOS[id]) return REAL_PHOTOS[id];
  if ((CAPTURED as readonly string[]).includes(id)) return `${PICTURE_DIR}/${id}.jpg`;
  return `${PICTURE_DIR}/${id}.svg`;
}

/** What kind of picture a memory has, for the credits and the alt text. */
export function pictureKind(id: string): "photo" | "capture" | "dessin" {
  if (REAL_PHOTOS[id]) return "photo";
  return (CAPTURED as readonly string[]).includes(id) ? "capture" : "dessin";
}

/**
 * An exhibit's drawing as a picture: the drawing (the inside of ExhibitIcon's 64 × 64 SVG) in white, lit
 * from above on a plinth, on the colour of its kind. 240 × 240, a few hundred bytes.
 */
export function pictureSvg(drawing: string, kind: Kind): string {
  const [inner, outer] = kind === "futur" ? ["#4b44a8", "#0b0d22"] : ["#14665f", "#06121c"];
  const ink = drawing.replaceAll("currentColor", "#f8fafc");
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" width="240" height="240">',
    '<defs><radialGradient id="g" cx="50%" cy="38%" r="70%">',
    `<stop offset="0" stop-color="${inner}"/><stop offset="1" stop-color="${outer}"/></radialGradient>`,
    '<radialGradient id="l" cx="50%" cy="0%" r="80%"><stop offset="0" stop-color="#fff" stop-opacity=".28"/>',
    '<stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>',
    '<rect width="240" height="240" fill="url(#g)"/>',
    '<path d="M70 0h100l50 205H20z" fill="url(#l)"/>',
    '<rect x="30" y="205" width="180" height="35" fill="#0a0d1c" fill-opacity=".75"/>',
    '<rect x="30" y="205" width="180" height="2" fill="#fff" fill-opacity=".2"/>',
    `<g transform="translate(36 24) scale(2.6)" fill="none" stroke="#f8fafc" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">${ink}</g>`,
    "</svg>",
  ].join("");
}

/** The browser's copies of the pictures, loaded once and drawn on a canvas when a brick breaks. */
export function loadPictures(ids: Iterable<string>): Map<string, HTMLImageElement> {
  const out = new Map<string, HTMLImageElement>();
  if (typeof Image === "undefined") return out;
  for (const id of ids) {
    const img = new Image();
    img.decoding = "async";
    img.src = pictureUrl(id);
    out.set(id, img);
  }
  return out;
}
