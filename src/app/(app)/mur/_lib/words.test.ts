import { describe, expect, it } from "vitest";
import { EFFACEUR } from "./wall";
import { blows, endTitle } from "./words";

describe("the words of the wall", () => {
  it("says how many blows beat L’Effaceur: eight, five in slow mode", () => {
    expect(blows(false)).toBe("huit");
    expect(blows(true)).toBe("cinq");
    expect(EFFACEUR.hp).toBe(8);
    expect(EFFACEUR.hpSlow).toBe(5);
  });

  it("titles the end of a game by how it ended", () => {
    expect(endTitle("gagne", "effaceur")).toBe("Le musée est sauvé");
    expect(endTitle("gagne", "vide")).toBe("Le mur est tombé");
    expect(endTitle("perdu", "mur")).toBe("Le mur tient bon");
    expect(endTitle("perdu", "effaceur")).toBe("L’Effaceur s’enfuit…");
  });
});
