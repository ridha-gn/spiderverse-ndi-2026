import { describe, expect, it } from "vitest";
import { SOC_BOUNDS, SOC_COLLIDERS, socSpots } from "./soc-layout";
import {
  BLOCK,
  COFFEE_SPOT,
  DESK_BOX,
  DESK_RADIUS,
  GUARD,
  GUARD_TIMES,
  WAY_LENGTH,
  deskDistance,
  guardClip,
  guardGaze,
  guardSolid,
  newGuard,
  stepGuard,
  wayAt,
  type GuardInput,
  type GuardState,
  type Point,
} from "./guard-plan";

const DT = 1 / 30;
const FAR: Point = { x: -8, z: -1.5 }; // by the posters, far from the desk and from his way
const AT_DESK: Point = { x: 0, z: -7.2 }; // where the visitor stands to use SOC-01

type Visitor = Point | null | ((time: number, g: GuardState) => Point | null);

/** Runs his routine for `seconds`, calling `each` after every step. */
function run(g: GuardState, seconds: number, visitor: Visitor = null, options: Partial<GuardInput> = {}, each?: (g: GuardState, time: number) => void) {
  let time = 0;
  for (let i = 0; i < Math.round(seconds / DT); i += 1) {
    const where = typeof visitor === "function" ? visitor(time, g) : visitor;
    g = stepGuard(g, { dt: DT, visitor: where, using: false, reduced: false, ...options });
    time += DT;
    each?.(g, time);
  }
  return g;
}

/** Runs until `until` says so (or `limit` seconds): the state then, and the time it took. */
function runUntil(g: GuardState, until: (g: GuardState) => boolean, visitor: Visitor = null, options: Partial<GuardInput> = {}, limit = 400) {
  let time = 0;
  while (!until(g) && time < limit) {
    const where = typeof visitor === "function" ? visitor(time, g) : visitor;
    g = stepGuard(g, { dt: DT, visitor: where, using: false, reduced: false, ...options });
    time += DT;
  }
  return { g, time };
}

const inside = (p: Point, b: { x0: number; x1: number; z0: number; z1: number }, margin = 0) =>
  p.x > b.x0 - margin && p.x < b.x1 + margin && p.z > b.z0 - margin && p.z < b.z1 + margin;

describe("the guard's way", () => {
  it("is the desk's own collider that he keeps free", () => {
    expect(SOC_COLLIDERS).toContainEqual(DESK_BOX);
  });

  it("runs from beside the chair to the coffee counter without touching any furniture", () => {
    expect(WAY_LENGTH).toBeGreaterThan(5);
    for (let s = 0; s <= WAY_LENGTH; s += 0.05) {
      const p = wayAt(s);
      for (const box of SOC_COLLIDERS) expect(inside(p, box, GUARD.radius), `${s.toFixed(2)} m along the way`).toBe(false);
      expect(inside(p, SOC_BOUNDS, -GUARD.radius)).toBe(true);
    }
  });

  it("ends at the coffee corner, beside the machine but not between the visitor and it", () => {
    const coffee = socSpots(true).find((s) => s.lock === "decor-coffee")!;
    const [cx, , cz] = coffee.centre;
    expect(Math.hypot(COFFEE_SPOT.x - cx, COFFEE_SPOT.z - cz)).toBeLessThan(1.5);
    // The visitor uses the machine from the west (its close-up looks east along z = cz): he is not on that line.
    expect(Math.abs(COFFEE_SPOT.z - cz)).toBeGreaterThan(coffee.size[2] / 2 + GUARD.radius);
  });

  it("seats him on the chair, inside the desk's collider", () => {
    expect(inside(GUARD.seat, DESK_BOX)).toBe(true);
  });
});

describe("the guard's routine", () => {
  it("works seated for 40 to 90 seconds, then goes for a coffee", () => {
    for (const seed of [1, 7, 42, 2026, 99999]) {
      const { g, time } = runUntil(newGuard(seed), (s) => s.phase === "rising", FAR);
      expect(g.phase).toBe("rising");
      expect(time).toBeGreaterThanOrEqual(GUARD_TIMES.work[0] - DT);
      expect(time).toBeLessThanOrEqual(GUARD_TIMES.work[1] + DT);
    }
  });

  it("changes what he does at the desk: working, watching the cameras, a look around…", () => {
    const seen = new Set<string>();
    for (const seed of [1, 2, 3, 4, 5, 6]) run(newGuard(seed), 40, FAR, {}, (g) => g.phase === "seated" && seen.add(g.activity));
    expect(seen.has("work")).toBe(true);
    expect(seen.has("watch")).toBe(true);
    expect(seen.size).toBeGreaterThanOrEqual(3);
  });

  it("gets up, walks to the coffee corner, drinks for 10 to 15 seconds, walks back and sits", () => {
    const phases: string[] = [];
    let drinking = 0;
    let g = newGuard(5);
    run(g, 220, FAR, {}, (s) => {
      if (phases[phases.length - 1] !== s.phase) phases.push(s.phase);
      if (s.phase === "coffee" && phases.filter((p) => p === "coffee").length === 1) drinking += DT;
      g = s;
    });
    expect(phases.slice(0, 6)).toEqual(["seated", "rising", "walking", "coffee", "walking", "sitting"]);
    expect(phases).toContain("seated");
    expect(phases.indexOf("seated", 1)).toBeGreaterThan(0);
    expect(drinking).toBeGreaterThanOrEqual(GUARD_TIMES.drink[0] - 0.1);
    expect(drinking).toBeLessThanOrEqual(GUARD_TIMES.drink[1] + 0.1);
  });

  it("walks at the pace of his walk animation", () => {
    const { g } = runUntil(newGuard(3), (s) => s.phase === "walking", FAR);
    const later = run(g, 2, FAR);
    expect(later.s).toBeCloseTo(2 * GUARD.speed, 1);
  });

  it("plays the right animation and looks at his monitors or the CCTV wall while he works", () => {
    const g = newGuard(1);
    expect(guardClip(g, false)).toBe("sit");
    expect(guardGaze(g)).toBe("monitors");
    expect(guardGaze({ ...g, activity: "watch" })).toBe("cctv");
    expect(guardClip({ ...g, phase: "walking" }, false)).toBe("walk");
    expect(guardClip({ ...g, phase: "walking", paused: true }, false)).toBe("stand");
    expect(guardClip({ ...g, phase: "coffee" }, false)).toBe("drink");
  });

  it("is the same routine for the same seed", () => {
    expect(run(newGuard(11), 120, FAR)).toEqual(run(newGuard(11), 120, FAR));
  });
});

describe("the SOC-01 desk is always free for the visitor", () => {
  it("he gets up and leaves when the visitor comes within 2.5 m of it", () => {
    const close = { x: 0, z: DESK_BOX.z1 + DESK_RADIUS - 0.1 };
    expect(deskDistance(close)).toBeLessThan(DESK_RADIUS);
    const g = stepGuard(newGuard(1), { dt: DT, visitor: close, using: false, reduced: false });
    expect(g.phase).toBe("rising");
    const later = run(g, 20, close);
    expect(later.phase).toBe("coffee");
  });

  it("he does not get up for a visitor further away", () => {
    const g = run(newGuard(1), 10, { x: 0, z: DESK_BOX.z1 + DESK_RADIUS + 0.3 });
    expect(g.phase).toBe("seated");
  });

  it("he leaves when the visitor uses the desk, wherever the camera is", () => {
    const g = stepGuard(newGuard(1), { dt: DT, visitor: FAR, using: true, reduced: false });
    expect(g.phase).toBe("rising");
  });

  it("is off the chair and out of the close-up within a few seconds", () => {
    // The close-up looks at the desk from 2.3 m south of its centre: nobody may stand between.
    const g = run(newGuard(1), 4, AT_DESK, { using: true });
    expect(g.phase).toBe("walking");
    expect(g.x).toBeGreaterThan(DESK_BOX.x1 + GUARD.radius);
  });

  it("waits at the coffee corner while the visitor is at the desk, and comes back a few seconds after they leave", () => {
    let g = run(newGuard(1), 90, AT_DESK);
    expect(g.phase).toBe("coffee");
    expect(g.x).toBeCloseTo(COFFEE_SPOT.x);
    g = run(g, GUARD_TIMES.returnAfter - 0.5, FAR);
    expect(g.phase).toBe("coffee");
    const { g: back, time } = runUntil(g, (s) => s.phase === "seated", FAR);
    expect(back.phase).toBe("seated");
    expect(time).toBeLessThan(WAY_LENGTH / GUARD.speed + GUARD_TIMES.sit + 2);
  });

  it("turns back to the coffee when the visitor comes for the desk while he walks back", () => {
    let g = run(newGuard(1), 40, AT_DESK);
    g = runUntil(g, (s) => s.phase === "walking" && s.dir === -1, FAR).g;
    g = run(g, 3, FAR);
    expect(g.dir).toBe(-1);
    const s = g.s;
    g = run(g, 1, AT_DESK);
    expect(g.dir).toBe(1);
    expect(g.s).toBeGreaterThan(s);
  });

  it("gets up again if the visitor comes while he sits down", () => {
    let g = run(newGuard(1), 40, AT_DESK);
    g = runUntil(g, (s) => s.phase === "sitting", FAR).g;
    g = stepGuard(g, { dt: DT, visitor: AT_DESK, using: false, reduced: false });
    expect(g.phase).toBe("rising");
  });
});

describe("the guard and the visitor in the room", () => {
  it("waits when the visitor stands in his way, then goes on", () => {
    const { g: walking } = runUntil(newGuard(1), (s) => s.phase === "walking" && s.s > 3, FAR);
    const ahead = wayAt(walking.s + 0.9);
    let g = run(walking, 5, ahead);
    expect(g.paused).toBe(true);
    expect(g.s).toBeCloseTo(walking.s, 1);
    expect(guardClip(g, false)).toBe("stand");
    expect(guardGaze(g)).toBe("visitor");
    g = run(g, 2, FAR);
    expect(g.paused).toBe(false);
    expect(g.s).toBeGreaterThan(walking.s + 1);
  });

  it("does not wait for a visitor beside him or behind him", () => {
    const { g: walking } = runUntil(newGuard(1), (s) => s.phase === "walking" && s.s > 3, FAR);
    const behind = wayAt(walking.s - 0.9);
    const g = run(walking, 1, behind);
    expect(g.paused).toBe(false);
  });

  it("never walks into the visitor, wherever they stand", () => {
    // (From 1.5 m on: a visitor standing right where he gets up is handled by guard.ts, which lets them step away.)
    for (let s = 1.5; s < WAY_LENGTH; s += 0.7) {
      const visitor = wayAt(s);
      let closest = Infinity;
      run(newGuard(1), 150, (time, g) => (g.phase === "walking" || g.phase === "rising" ? visitor : FAR), {}, (g) => {
        if (g.phase === "walking") closest = Math.min(closest, Math.hypot(g.x - visitor.x, g.z - visitor.z));
      });
      // His collider (radius 0.3) never reaches the visitor's body (the museum's PLAYER_RADIUS, 0.42).
      expect(closest, `visitor ${s.toFixed(1)} m along his way`).toBeGreaterThan(0.72);
      expect(BLOCK.distance).toBeGreaterThan(0.72);
    }
  });

  it("is solid only while standing in the room", () => {
    const g = newGuard(1);
    expect(guardSolid(g)).toBe(false);
    expect(guardSolid({ ...g, phase: "walking" })).toBe(true);
    expect(guardSolid({ ...g, phase: "coffee" })).toBe(true);
  });

  it("glances at the visitor who comes close, briefly", () => {
    const watching = (from: GuardState, visitor: Point) => {
      let looked = 0;
      run(from, 10, visitor, {}, (g) => {
        if (guardGaze(g) === "visitor") looked += DT;
      });
      return looked;
    };
    // Seated, the visitor a few steps away from the desk (not close enough to want it).
    const aside = { x: 3.5, z: -6 };
    expect(deskDistance(aside)).toBeGreaterThan(DESK_RADIUS);
    const seatedLook = watching(newGuard(1), aside);
    expect(seatedLook).toBeGreaterThan(1);
    expect(seatedLook).toBeLessThanOrEqual(GUARD_TIMES.glance + 0.1);
    // At the coffee corner, the visitor coming to the machine.
    const drinking = { ...run(newGuard(1), 20, AT_DESK), left: 30 };
    expect(drinking.phase).toBe("coffee");
    const coffeeLook = watching(drinking, { x: 7.2, z: -2.4 });
    expect(coffeeLook).toBeGreaterThan(1);
    expect(coffeeLook).toBeLessThanOrEqual(GUARD_TIMES.glance + 0.1);
    // Nobody near: no glance.
    expect(watching(newGuard(1), FAR)).toBe(0);
  });
});

describe("the guard with reduced motion", () => {
  it("never walks: seated while the desk is free, at the coffee corner while it is wanted", () => {
    let g = newGuard(1);
    const places = new Set<string>();
    const phases = new Set<string>();
    const each = (s: GuardState) => {
      places.add(`${s.x},${s.z}`);
      phases.add(s.phase);
      expect(guardClip(s, true)).toMatch(/^(sit|stand)$/);
    };
    g = run(g, 120, FAR, { reduced: true }, each);
    expect(g.phase).toBe("seated");
    g = run(g, 5, AT_DESK, { reduced: true }, each);
    expect(g.phase).toBe("coffee");
    g = run(g, 10, FAR, { reduced: true }, each);
    expect(g.phase).toBe("seated");
    expect([...phases].sort()).toEqual(["coffee", "seated"]);
    expect([...places].sort()).toEqual([`${COFFEE_SPOT.x},${COFFEE_SPOT.z}`, `${GUARD.seat.x},${GUARD.seat.z}`].sort());
  });
});
