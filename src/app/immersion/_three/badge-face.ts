// What the visitor's personal badge says, once they have checked in at the reception (check-in.ts): the name
// they chose, their visitor ID, their level. Plain text, so the card's drawing (textures.ts) stays simple.

/** The visitor as their badge shows them. */
export type BadgeFace = { name: string; code: string; level: number };

/** How many characters of the name fit across the card. */
const NAME_FIT = 14;

export function badgeLines(face: BadgeFace): { name: string; code: string; level: string } {
  const letters = [...face.name.toLocaleUpperCase("fr")];
  const name = letters.length > NAME_FIT ? `${letters.slice(0, NAME_FIT - 1).join("")}…` : letters.join("");
  return { name, code: face.code, level: `Niveau ${face.level}` };
}
