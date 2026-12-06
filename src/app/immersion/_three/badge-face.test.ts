import { describe, expect, it } from "vitest";
import { GOLD, badgeLines } from "./badge-face";

const face = (name: string | null, code: string | null, level = 1, mvp = false) => ({ name, code, level, mvp });

/** WCAG contrast ratio between two "#RRGGBB" colours. */
function contrast(a: string, b: string): number {
  const luminance = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe("what the visitor's badge says", () => {
  it("prints the name in capitals, the visitor ID and the level", () => {
    expect(badgeLines(face("Zoé", "V-7K4Q-2P9X"))).toEqual({ name: "ZOÉ", code: "V-7K4Q-2P9X", level: "Niveau 1", title: null });
    expect(badgeLines(face("Lina", "V-2222-2222", 3)).level).toBe("Niveau 3");
  });

  it("cuts a long name so that it fits the card", () => {
    const { name } = badgeLines(face("Marie-Charlotte Lefebvre", "V-2222-2222"));
    expect([...name]).toHaveLength(14);
    expect(name).toBe("MARIE-CHARLOT…");
    expect(badgeLines(face("Abcdefghijklmn", "V-2222-2222")).name).toBe("ABCDEFGHIJKLMN");
  });

  it("prints « VISITEUR » and the level on a guest's badge, without a visitor ID", () => {
    expect(badgeLines(face(null, null, 3))).toEqual({ name: "VISITEUR", code: null, level: "Niveau 3", title: null });
  });

  it("prints « CARTE MVP » on the gold card, a guest's or a visitor's", () => {
    expect(badgeLines(face(null, null, 11, true)).title).toBe("CARTE MVP");
    expect(badgeLines(face("Lina", "V-2222-2222", 4, true))).toMatchObject({ name: "LINA", title: "CARTE MVP" });
  });

  it("writes the gold card's text dark enough on every shade of gold (≥ 4.5:1)", () => {
    for (const shade of [GOLD.light, GOLD.mid, GOLD.dark]) expect(contrast(GOLD.ink, shade)).toBeGreaterThanOrEqual(4.5);
  });
});
