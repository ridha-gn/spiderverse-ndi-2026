import { describe, expect, it } from "vitest";
import { EFFACEUR, FALL_SPEED, FIELD, MEMORY, POWERS, WIDE_SECONDS } from "../../../(app)/mur/_lib/wall";
import { bossAt, catchable, effaceurStart, erasersAt, fogsAt, itemsAt, paddleWidth } from "./duo-items";
import { duoWall, mergeFacts, tally, type DuoHeader, type Fact } from "./duo-rules";

const rect = { x: 100, y: 200, w: 40, h: 22 };
const LARGE = Object.keys(POWERS).find((k) => POWERS[k] === "large")!;
const FUSEE = Object.keys(POWERS).find((k) => POWERS[k] === "fusee")!;

describe("falling items", () => {
  it("items fall the same on two clocks", () => {
    const broken = [{ brick: "x", t: 1000, rect }];
    expect(itemsAt(broken, new Set(), 1500, false)).toEqual(itemsAt(broken, new Set(), 1500, false));
    const [photo] = itemsAt(broken, new Set(), 2000, true);
    expect(photo).toMatchObject({ id: "photo:x", kind: "photo", x: 120 - MEMORY.size / 2 });
    expect(photo.y).toBeCloseTo(211 - MEMORY.size / 2 + MEMORY.fall, 5);
  });
  it("a bonus brick drops its capsule instead of a photo", () => {
    const [capsule] = itemsAt([{ brick: LARGE, t: 0, rect }], new Set(), 1000, false);
    expect(capsule).toMatchObject({ id: `power:${LARGE}`, kind: "large", y: 200 + FALL_SPEED });
  });
  it("an item caught by one is gone for both", () => {
    expect(itemsAt([{ brick: "x", t: 0, rect }], new Set(["photo:x"]), 500, false)).toEqual([]);
  });
  it("is gone once below the field", () => {
    expect(itemsAt([{ brick: "x", t: 0, rect }], new Set(), 60_000, false)).toEqual([]);
  });
  it("the paddle catches what it touches", () => {
    const items = itemsAt([{ brick: "x", t: 0, rect }], new Set(), 0, true);
    expect(catchable(items, { x: 100, y: items[0].y + 10, w: 120, h: 14 })).toHaveLength(1);
    expect(catchable(items, { x: 600, y: items[0].y + 10, w: 120, h: 14 })).toHaveLength(0);
  });
});

describe("L'Effaceur à deux", () => {
  const HEADER: DuoHeader = { match: "m", host: 0, guest: 1, slow: false, startAt: 0 };
  const wall = duoWall([{ id: "a1", room: "a", kind: "reel", year: 2010 }], ["a"], false);
  const facts: Fact[] = [["s", "L0-0", 0, 0], ["h", "a1", 100, 0, 0], ["h", "a1", 200, 0, 0], ["h", "a1", 300, 1, 1]];
  it("the Effaceur starts after the last photo leaves", () => {
    const t = tally(mergeFacts(facts, []), wall, HEADER);
    const start = effaceurStart(t, [{ brick: "a1", t: 300, rect }])!;
    expect(start).toBeGreaterThan(300 + ((FIELD.h - rect.y) / MEMORY.fall) * 1000);
    expect(effaceurStart(tally(mergeFacts(facts.slice(0, 2), []), wall, HEADER), [])).toBeNull();
  });
  it("the boss sweeps like the solo one", () => {
    expect(bossAt(5000, 5000)).toEqual({ x: FIELD.w / 2 - EFFACEUR.w / 2, y: EFFACEUR.y - EFFACEUR.h / 2, w: EFFACEUR.w, h: EFFACEUR.h });
  });
  it("fogs come back one by one, at most fogMax, and go at the next hit", () => {
    const bricks = ["a", "b", "c", "d", "e", "f", "g", "h"];
    const every = EFFACEUR.fogEvery * 1000;
    expect(fogsAt(0, every - 1, false, bricks, new Map()).size).toBe(0);
    const one = fogsAt(0, every, false, bricks, new Map());
    expect(one.size).toBe(1);
    expect(fogsAt(0, every * 20, false, bricks, new Map()).size).toBe(EFFACEUR.fogMax);
    const [first] = [...one];
    expect(fogsAt(0, every + 10, false, bricks, new Map([[first, [every + 5]]])).has(first)).toBe(false);
  });
  it("fog order is the same on two PCs", () => {
    const bricks = ["a", "b", "c", "d"];
    expect([...fogsAt(0, 20_000, true, bricks, new Map())]).toEqual([...fogsAt(0, 20_000, true, bricks, new Map())]);
  });
  it("erasers fall from the boss and the catch removes them", () => {
    const every = EFFACEUR.eraserEvery * 1000;
    const [e] = erasersAt(0, every, false, new Set());
    expect(e.id).toBe("eraser:1");
    expect(erasersAt(0, every, false, new Set(["eraser:1"]))).toEqual([]);
  });
});

describe("bonuses on a paddle", () => {
  it("wide lasts 15 s for the catcher only", () => {
    const caught = new Map([[`power:${LARGE}`, { t: 1000, seat: 1 }]]);
    expect(paddleWidth(120, 1, caught, 2000)).toBe(192);
    expect(paddleWidth(120, 0, caught, 2000)).toBe(120);
    expect(paddleWidth(120, 1, caught, 1000 + WIDE_SECONDS * 1000)).toBe(120);
  });
  it("an eraser shrinks the catcher's paddle for a while", () => {
    const caught = new Map([["eraser:2", { t: 0, seat: 0 }]]);
    expect(paddleWidth(120, 0, caught, 100)).toBe(Math.round(120 * EFFACEUR.shrinkTo));
    expect(paddleWidth(120, 0, caught, EFFACEUR.shrink * 1000)).toBe(120);
  });
  it("the net cancels one loss: its owner posts n instead of l", () => {
    const HEADER: DuoHeader = { match: "m", host: 0, guest: 1, slow: false, startAt: 0 };
    const wall = duoWall([{ id: "a1", room: "a", kind: "reel", year: 2010 }], ["a"], false);
    const t = tally(mergeFacts([["c", `power:${FUSEE}`, 100, 1]], []), wall, HEADER);
    expect(t.nets).toBe(1);
    expect(tally(mergeFacts([["c", `power:${FUSEE}`, 100, 1], ["n", "L0-0", 200, 0]], []), wall, HEADER).nets).toBe(0);
  });
});
