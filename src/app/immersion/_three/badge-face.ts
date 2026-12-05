// What the visitor's badge says: the name they chose at the reception (check-in.ts) or « VISITEUR » for a
// guest, their visitor ID when they have one, their level (_lib/progress.ts), and « CARTE MVP » once the
// badge has turned gold in the Archives Oubliées. Plain text, so the card's drawing (textures.ts) stays simple.

/** The visitor as their badge shows them: `name` and `code` null for a guest. */
export type BadgeFace = { name: string | null; code: string | null; level: number; mvp: boolean };

/** The gold card's colours: dark brown ink on three shades of gold, ≥ 4.5:1 on each (badge-face.test.ts). */
export const GOLD = { light: "#fbe7a1", mid: "#e9c35a", dark: "#c9952a", ink: "#3a2604" } as const;

/** How many characters of the name fit across the card. */
const NAME_FIT = 14;

export function badgeLines(face: BadgeFace): { name: string; code: string | null; level: string; title: string | null } {
  const letters = [...(face.name ?? "Visiteur").toLocaleUpperCase("fr")];
  const name = letters.length > NAME_FIT ? `${letters.slice(0, NAME_FIT - 1).join("")}…` : letters.join("");
  return { name, code: face.code, level: `Niveau ${face.level}`, title: face.mvp ? "CARTE MVP" : null };
}
