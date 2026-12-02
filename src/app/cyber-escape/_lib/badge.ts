// Lock 6, « Le lecteur de badge »: a pretend badge reader with a classic bug.
// It copies the name on the badge into eight cells of memory without checking
// its length, and the cell right after them holds the holder's role. A ninth
// character lands on the role.
//
// The same function draws the memory in the browser and decides on the server
// whether the console opens (answers.ts): nothing is executed, it is a game.

export const NAME_CELLS = 8;
/** Cells drawn after the role: writing there crashes the reader. */
export const SPARE_CELLS = 2;
export const ROLE_START = "V";

export const ROLES: Readonly<Record<string, string>> = { V: "visiteur", G: "gardien", A: "administrateur" };
/** The role the restoration console asks for. */
export const ROLE_NEEDED = "A";

export type Reading = {
  /** The name as the reader stores it: capitals, no spaces. */
  name: string;
  /** The eight name cells then the role cell, as they are after the copy. */
  cells: readonly string[];
  /** What was written past the role cell, if anything. */
  spill: string;
  outcome: "vide" | "plante" | "role";
  /** The role read after the copy (only when the reader did not crash). */
  role: string;
  opens: boolean;
};

export function badgeName(raw: string): string {
  return raw.normalize("NFKC").replace(/\s+/g, "").toUpperCase();
}

export function readBadge(raw: string): Reading {
  const name = badgeName(raw);
  const cells: string[] = [...Array<string>(NAME_CELLS).fill(""), ROLE_START];
  // The bug: no length check. Every character is copied, one cell after the other.
  [...name].slice(0, NAME_CELLS + 1).forEach((char, index) => {
    cells[index] = char;
  });
  const spill = [...name].slice(NAME_CELLS + 1).join("");
  const role = cells[NAME_CELLS];
  const outcome = name === "" ? "vide" : spill ? "plante" : "role";
  return { name, cells, spill, outcome, role, opens: outcome === "role" && role === ROLE_NEEDED };
}
