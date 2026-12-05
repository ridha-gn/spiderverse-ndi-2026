import { describe, expect, it } from "vitest";
import { badgeLines } from "./badge-face";

describe("what the visitor's badge says", () => {
  it("prints the name in capitals, the visitor ID and the level", () => {
    expect(badgeLines({ name: "Zoé", code: "V-7K4Q-2P9X", level: 1 })).toEqual({ name: "ZOÉ", code: "V-7K4Q-2P9X", level: "Niveau\u00a01" });
    expect(badgeLines({ name: "Lina", code: "V-2222-2222", level: 3 }).level).toBe("Niveau\u00a03");
  });

  it("cuts a long name so that it fits the card", () => {
    const { name } = badgeLines({ name: "Marie-Charlotte Lefebvre", code: "V-2222-2222", level: 1 });
    expect([...name]).toHaveLength(14);
    expect(name).toBe("MARIE-CHARLOT…");
    expect(badgeLines({ name: "Abcdefghijklmn", code: "V-2222-2222", level: 1 }).name).toBe("ABCDEFGHIJKLMN");
  });
});
