import { describe, expect, it } from "vitest";
import { CASINO_SIZE, casinoLayout, type Footprint } from "./casino-layout";
import { NOVA_PAUSE, NOVA_SPEED, NOVA_STOP_RADIUS, newWalker, shortLine, stepNova, type Walker } from "./nova-walk";

const L = casinoLayout(CASINO_SIZE.w, CASINO_SIZE.d);
const posts = L.posts;
const base = { posts, visitor: null, talking: false, reduced: false, face: null };

/** Angle difference folded into [-π, π]. */
const turnBetween = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const facing = (w: Walker, x: number, z: number) => Math.atan2(x - w.x, z - w.z);
const outside = (x: number, z: number, b: Footprint) => Math.hypot(Math.max(0, b.x0 - x, x - b.x1), Math.max(0, b.z0 - z, z - b.z1));

describe("Nova's walk", () => {
  it("walks from post to post, pausing at each, never faster than its pace", () => {
    let w = newWalker(posts);
    const reached = new Set<number>();
    for (let i = 0; i < 600; i += 1) {
      const next = stepNova(w, { ...base, dt: 0.1 });
      expect(Math.hypot(next.x - w.x, next.z - w.z)).toBeLessThanOrEqual(NOVA_SPEED * 0.1 + 1e-9);
      w = next;
      posts.forEach((p, k) => {
        if (Math.hypot(p.x - w.x, p.z - w.z) < 0.05) reached.add(k);
      });
    }
    expect(reached.size).toBeGreaterThanOrEqual(3);
  });

  it("waits at a post before leaving it", () => {
    const w = newWalker(posts);
    const later = stepNova(w, { ...base, dt: NOVA_PAUSE / 2 });
    expect(later.x).toBe(w.x);
    expect(later.z).toBe(w.z);
  });

  it("stops and turns to the visitor who comes within 3 m", () => {
    // Mid-way between two posts.
    let w = newWalker(posts);
    for (let i = 0; i < 70; i += 1) w = stepNova(w, { ...base, dt: 0.1 });
    const visitor = { x: w.x + 2, z: w.z };
    expect(Math.hypot(2, 0)).toBeLessThan(NOVA_STOP_RADIUS);
    let after = w;
    for (let i = 0; i < 20; i += 1) after = stepNova(after, { ...base, dt: 0.1, visitor });
    expect(after.x).toBe(w.x);
    expect(after.z).toBe(w.z);
    expect(Math.abs(turnBetween(after.yaw, facing(after, visitor.x, visitor.z)))).toBeLessThan(0.05);
  });

  it("keeps walking when the visitor is further than 3 m", () => {
    let w = newWalker(posts);
    for (let i = 0; i < 50; i += 1) w = stepNova(w, { ...base, dt: 0.1 });
    const next = stepNova(w, { ...base, dt: 0.1, visitor: { x: w.x + 6, z: w.z } });
    expect(Math.hypot(next.x - w.x, next.z - w.z)).toBeGreaterThan(0);
  });

  it("stays put while its panel is open", () => {
    let w = newWalker(posts);
    for (let i = 0; i < 70; i += 1) w = stepNova(w, { ...base, dt: 0.1 });
    const next = stepNova(w, { ...base, dt: 1, talking: true });
    expect([next.x, next.z]).toEqual([w.x, w.z]);
  });

  it("stands at its first post with reduced motion", () => {
    let w = newWalker(posts);
    for (let i = 0; i < 70; i += 1) w = stepNova(w, { ...base, dt: 0.1 });
    const still = stepNova(w, { ...base, dt: 0.1, reduced: true });
    expect([still.x, still.z]).toEqual([posts[0].x, posts[0].z]);
  });

  it("faces the station it recommends while it waits at a post", () => {
    const face = { x: L.jackpot.x, z: L.jackpot.z };
    let w = newWalker(posts);
    for (let i = 0; i < 20; i += 1) w = stepNova(w, { ...base, dt: 0.1, face });
    expect(Math.abs(turnBetween(w.yaw, facing(w, face.x, face.z)))).toBeLessThan(0.05);
  });

  it("does not stop in the entrance corridor: it first walks out of it", () => {
    const c = L.corridor;
    const inside = (w: Walker) => w.x > c.x0 && w.x < c.x1 && w.z > c.z0 && w.z < c.z1;
    // Mid-way between posts 1 and 2, right in the visitor's way, when the visitor comes in.
    let w: Walker = { x: 0, z: posts[1].z, yaw: -Math.PI / 2, post: 2, pause: 0 };
    expect(inside(w)).toBe(true);
    const visitor = { x: 0, z: -1.4 };
    for (let i = 0; i < 60; i += 1) w = stepNova(w, { ...base, dt: 0.1, visitor, corridor: c });
    expect(inside(w)).toBe(false);
    const still = stepNova(w, { ...base, dt: 0.1, visitor, corridor: c });
    expect([still.x, still.z]).toEqual([w.x, w.z]);
  });

  it("never walks into a table, the stage or a column", () => {
    let w = newWalker(posts);
    for (let i = 0; i < 2400; i += 1) {
      w = stepNova(w, { ...base, dt: 0.1 });
      for (const { id, box } of L.footprints) expect(outside(w.x, w.z, box), `${id} at ${w.x.toFixed(2)},${w.z.toFixed(2)}`).toBeGreaterThanOrEqual(0.35);
    }
  });
});

describe("shortLine", () => {
  it("keeps a short first sentence as it is", () => {
    expect(shortLine("Bienvenue au casino. Lancez la roue.")).toBe("Bienvenue au casino.");
  });

  it("cuts a long sentence on a word, with an ellipsis, within the limit", () => {
    const long = "Les souvenirs du futur de la salle Santé vous font hésiter : je vous en servirai davantage, pour que vous progressiez vraiment.";
    const short = shortLine(long);
    expect(short.length).toBeLessThanOrEqual(90);
    expect(short.endsWith("…")).toBe(true);
    const words = short.slice(0, -1).trim().split(/\s+/);
    for (const word of words) expect(long.split(/\s+/)).toContain(word);
  });

  it("gives nothing for nothing", () => {
    expect(shortLine("")).toBe("");
  });
});
