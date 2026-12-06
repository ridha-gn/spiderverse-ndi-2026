// The table mode of the 3D visit (no three.js): while the visitor plays at a table of the casino, the page drives
// the game with the keyboard, and the visit keeps only the keys that leave the table.

import type { TableGame } from "../_lib/casino-tables";

/** The keys the visit keeps at a table: E and Échap end the examination, as everywhere else. */
const VISIT_KEYS: ReadonlySet<string> = new Set(["KeyE", "Escape"]);

/** Who handles a key: the visit (walking, the flashlight, leaving) or the page (the table's own keys). */
export function tableKeyOwner(code: string, table: TableGame | null): "visit" | "page" {
  if (table === null) return "visit";
  return VISIT_KEYS.has(code) ? "visit" : "page";
}
