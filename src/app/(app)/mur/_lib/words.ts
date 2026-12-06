// A few words of « Le Mur de l'Oubli » that depend on the game: shared by the /mur page and the 3D screen.

import type { Mur } from "./wall";

/** How many blows beat L'Effaceur, in words: eight, five in slow mode (wall.ts EFFACEUR). */
export const blows = (slow: boolean): string => (slow ? "cinq" : "huit");

/** The title of the end of a game: won (after L'Effaceur, or a wall without it), or lost (to the wall, or to L'Effaceur). */
export function endTitle(phase: Mur["phase"], stage: Mur["stage"]): string {
  if (phase === "gagne") return stage === "effaceur" ? "Le musée est sauvé" : "Le mur est tombé";
  return stage === "effaceur" ? "L’Effaceur s’enfuit…" : "Le mur tient bon";
}
