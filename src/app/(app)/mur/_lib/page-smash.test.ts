import { describe, expect, it } from "vitest";
import { parsePrefs } from "./prefs";
import { clipped, keepLeaves, playable } from "./page-smash";

const box = (left: number, top: number, width: number, height: number) => ({ left, top, width, height, right: left + width, bottom: top + height });

describe("the hidden « Casse-site » mode", () => {
  it("makes bricks of the innermost elements only", () => {
    // A paragraph holding a link, and a title: the link and the title are bricks, the paragraph is not.
    const tree: Record<string, string[]> = { p: ["a"], a: [], h1: [] };
    const contains = (outer: string, inner: string) => tree[outer].includes(inner);
    expect(keepLeaves(["h1", "p", "a"], contains)).toEqual(["h1", "a"]);
  });

  it("keeps only what can be hit: on screen, big enough, above the paddle", () => {
    expect(playable(box(10, 100, 200, 30), 400, 800)).toBe(true);
    expect(playable(box(10, 100, 5, 30), 400, 800)).toBe(false);
    expect(playable(box(10, 760, 200, 30), 400, 800)).toBe(false);
    expect(playable(box(10, -200, 200, 30), 400, 800)).toBe(false);
    expect(playable(box(500, 100, 200, 30), 400, 800)).toBe(false);
  });

  it("cuts a brick to the part that is on screen", () => {
    expect(clipped(box(-20, 40, 100, 40), 400, 800)).toEqual({ x: 0, y: 56, w: 80, h: 24 });
  });
});

describe("the wall’s settings", () => {
  it("survive anything found in storage", () => {
    expect(parsePrefs(null)).toEqual({ v: 1, best: 0, guideSeen: false, sound: true, slow: false, album: [] });
    expect(parsePrefs({ best: -4, sound: "oui", slow: true })).toEqual({ v: 1, best: 0, guideSeen: false, sound: true, slow: true, album: [] });
    expect(parsePrefs({ best: 1234.7, guideSeen: true, sound: false })).toMatchObject({ best: 1234, guideSeen: true, sound: false });
  });
});
