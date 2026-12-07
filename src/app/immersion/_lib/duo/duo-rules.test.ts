import { describe, expect, it } from "vitest";
import { POINTS } from "../../../(app)/mur/_lib/wall";
import { DUO, duoWall, mergeBalls, mergeFacts, tally, trimFacts, type DuoHeader, type Fact, type Trajectory } from "./duo-rules";

const HEADER: DuoHeader = { match: "m1", host: 0, guest: 1, slow: false, startAt: 1_000_000 };
const SPECS = [
  { id: "a1", room: "a", kind: "reel" as const, year: 2010 },
  { id: "a2", room: "a", kind: "futur" as const, year: 2030 },
  { id: "b1", room: "b", kind: "reel" as const, year: 2012 },
];
const WALL = duoWall(SPECS, ["a", "b"], false);
const traj = (over: Partial<Trajectory>): Trajectory => ({ ball: "L0-0", seq: 1, by: 0, t: 0, x: 400, y: 500, vx: 100, vy: -300, contact: 0, ...over });
const start: Fact[] = [
  ["s", "L0-0", 0, 0],
  ["s", "L0-1", 0, 1],
];
/** Breaks a real brick (3 hits): two by `first`, the breaking one by `by` at `t`. */
const breakReal = (brick: string, t: number, by: number, rally = 1, first = by): Fact[] => [
  ["h", brick, t - 20, first, 0],
  ["h", brick, t - 10, first, 0],
  ["h", brick, t, by, rally],
];

describe("duo wall", () => {
  it("is harder than solo: real cases take 3 hits, imagined ones 4", () => {
    expect(WALL.bricks.map((b) => b.max)).toEqual([3, 4, 3]);
  });
  it("slow match uses slow figures", () => {
    expect(duoWall(SPECS, ["a", "b"], true).bricks.map((b) => b.max)).toEqual([2, 3, 2]);
    expect(DUO.slow.bossHp).toBe(10);
    expect(DUO.normal.bossHp).toBe(16);
  });
});

describe("mergeBalls", () => {
  it("merge keeps the higher seq when an older post arrives", () => {
    expect(mergeBalls([traj({ seq: 3 })], [traj({ seq: 2, by: 1 })]).get("L0-0")?.seq).toBe(3);
    expect(mergeBalls([traj({ seq: 2 })], [traj({ seq: 3, by: 1 })]).get("L0-0")?.by).toBe(1);
  });
  it("equal seq from two authors: earlier contact wins, then lower seat", () => {
    expect(mergeBalls([traj({ seq: 4, by: 0, contact: 500 })], [traj({ seq: 4, by: 1, contact: 490 })]).get("L0-0")?.by).toBe(1);
    expect(mergeBalls([traj({ seq: 4, by: 1, contact: 500 })], [traj({ seq: 4, by: 0, contact: 500 })]).get("L0-0")?.by).toBe(0);
  });
});

describe("mergeFacts", () => {
  it("keeps each fact once, in time order, the lower seat first on a tie", () => {
    const a: Fact[] = [["h", "a1", 30, 1, 0], ["t", "L0-0", 10, 0]];
    const b: Fact[] = [["h", "a1", 30, 0, 0], ["t", "L0-0", 10, 0]];
    expect(mergeFacts(a, b)).toEqual([["t", "L0-0", 10, 0], ["h", "a1", 30, 0, 0], ["h", "a1", 30, 1, 0]]);
  });
});

describe("tally", () => {
  it("tally counts hits per brick from both players", () => {
    const facts = mergeFacts([...start, ["h", "a1", 100, 0, 0], ["h", "a1", 200, 0, 0]], [["h", "a1", 300, 1, 1]]);
    const t = tally(facts, WALL, HEADER);
    expect(t.left.get("a1")).toBe(0);
    expect(t.breaks).toEqual([{ brick: "a1", t: 300, by: 1 }]);
    expect(t.score).toBe(3 * POINTS.touche + POINTS.casse);
  });
  it("ignores a hit on a brick already broken", () => {
    const facts = mergeFacts([...start, ...breakReal("a1", 300, 0)], [["h", "a1", 305, 1, 1]]);
    expect(tally(facts, WALL, HEADER).score).toBe(3 * POINTS.touche + POINTS.casse);
  });
  it("rally combo: a second break before the ball touches a paddle again", () => {
    const facts = mergeFacts([...start, ...breakReal("a1", 300, 0, 1), ...breakReal("b1", 5000, 0, 2)], []);
    const t = tally(facts, WALL, HEADER);
    expect(t.combos).toBe(1);
    // b1 alone fills room b: it is cleared too.
    expect(t.score).toBe(6 * POINTS.touche + 2 * POINTS.casse + POINTS.casse + POINTS.rangee);
  });
  it("duo combo when two different players break within 1000 ms", () => {
    const at = (gap: number) => tally(mergeFacts([...start, ...breakReal("a1", 1000, 0)], breakReal("b1", 1000 + gap, 1)), WALL, HEADER);
    expect(at(1000).duoCombos).toBe(1);
    expect(at(1000).score - at(1001).score).toBe(POINTS.casse);
    expect(at(1001).duoCombos).toBe(0);
  });
  it("a room is cleared once all its cases are broken", () => {
    const four: Fact[] = [["h", "a2", 400, 0, 0], ["h", "a2", 410, 0, 0], ["h", "a2", 420, 0, 0], ["h", "a2", 430, 0, 1]];
    const t = tally(mergeFacts([...start, ...breakReal("a1", 300, 0), ...four], []), WALL, HEADER);
    expect(t.cleared).toEqual(["a"]);
    expect(t.wallDoneAt).toBeNull();
  });
  it("losing one ball of two asks for a rescue by the other player after 5 more breaks", () => {
    const t = tally(mergeFacts([...start, ["l", "L0-0", 900, 0]], []), WALL, HEADER);
    expect(t.lives).toBe(3);
    expect(t.rescues).toEqual([{ n: 1, after: 5, from: 1, launched: false }]);
    const back = tally(mergeFacts([...start, ["l", "L0-0", 900, 0]], [["s", "R1", 5000, 1]]), WALL, HEADER);
    expect(back.rescues[0].launched).toBe(true);
    expect(back.inPlay.has("R1")).toBe(true);
  });
  it("losing the last ball costs a life; 3 lives → perdu", () => {
    const life = (n: number): Fact[] => [["s", `L${n}-0`, n * 10_000, 0], ["l", `L${n}-0`, n * 10_000 + 500, 0]];
    const one = tally(mergeFacts(life(0), []), WALL, HEADER);
    expect([one.lives, one.lifeLostAt]).toEqual([2, 500]);
    const all = tally(mergeFacts([...life(0), ...life(1), ...life(2)], []), WALL, HEADER);
    expect([all.lives, all.result]).toEqual([0, "perdu"]);
  });
  it("a late touch after a lost fact cancels the loss", () => {
    const owner: Fact[] = [...start, ["l", "L0-0", 900, 0]];
    expect(tally(mergeFacts(owner, [["t", "L0-0", 880, 1]]), WALL, HEADER).lost.size).toBe(0);
    expect(tally(mergeFacts(owner, [["t", "L0-0", 1200, 1]]), WALL, HEADER).lost.size).toBe(0);
    expect(tally(mergeFacts(owner, [["t", "L0-0", 600, 1]]), WALL, HEADER).lost.size).toBe(1);
  });
  it("a caught item counts once, for its first catcher", () => {
    const t = tally(mergeFacts([...start, ["c", "photo:a1", 700, 0]], [["c", "photo:a1", 690, 1]]), WALL, HEADER);
    expect(t.caught.get("photo:a1")).toEqual({ t: 690, seat: 1 });
    expect(t.score).toBe(POINTS.souvenir);
  });
  it("L'Effaceur only takes hits once the wall is broken, and falls at 0", () => {
    const wall = duoWall([SPECS[0]], ["a"], true);
    const boss: Fact[] = Array.from({ length: DUO.slow.bossHp }, (_, i) => ["b", 2000 + i, i % 2] as Fact);
    const early = tally(mergeFacts([...start, ["b", 100, 0]], []), wall, { ...HEADER, slow: true });
    expect(early.bossHp).toBe(DUO.slow.bossHp);
    const t = tally(mergeFacts([...start, ["h", "a1", 100, 0, 0], ["h", "a1", 200, 1, 1], ...boss], []), wall, { ...HEADER, slow: true }, 1500);
    expect([t.wallDoneAt, t.bossHp, t.result]).toEqual([200, 0, "gagne"]);
  });
});

describe("trimFacts", () => {
  it("drops old touches unless their ball fell", () => {
    const own: Fact[] = [["t", "x", 0, 0], ["t", "y", 0, 0], ["t", "z", 15_000, 0], ["h", "a1", 0, 0, 0]];
    const merged: Fact[] = [...own, ["l", "y", 10, 1]];
    expect(trimFacts(own, merged, 20_000)).toEqual([["t", "y", 0, 0], ["t", "z", 15_000, 0], ["h", "a1", 0, 0, 0]]);
  });
});
