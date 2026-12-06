import { describe, expect, it } from "vitest";
import { addToAlbum, parsePrefs } from "./prefs";

describe("the album of caught photos", () => {
  it("keeps only exhibit ids, once each", () => {
    expect(parsePrefs({ album: ["espace-01", "espace-01", "x", 3, "societe-f2"] }).album).toEqual(["espace-01", "societe-f2"]);
  });

  it("starts empty for settings stored before the album existed", () => {
    expect(parsePrefs({ v: 1, best: 420, guideSeen: true, sound: true, slow: false }).album).toEqual([]);
    expect(parsePrefs(null).album).toEqual([]);
  });

  it("never keeps more than 64 photos", () => {
    const ids = Array.from({ length: 80 }, (_, i) => `salle${"abcdefghij"[i % 10]}${"abcdefgh"[Math.floor(i / 10)]}-0${(i % 9) + 1}`);
    expect(parsePrefs({ album: ids }).album).toHaveLength(64);
  });

  it("adds a photo once: adding it again changes nothing", () => {
    const prefs = parsePrefs({});
    const once = addToAlbum(prefs, "sante-03");
    expect(once.album).toEqual(["sante-03"]);
    expect(addToAlbum(once, "sante-03")).toBe(once);
  });
});
