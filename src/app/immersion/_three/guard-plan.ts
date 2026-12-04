// The guard of the security room (in the museum only) as plain numbers: where he sits, his way to the coffee
// corner and his routine, one step at a time. No three.js here, so the routine can be tested on its own
// (guard-plan.test.ts); guard.ts loads the character and plays what this says.
//
// The routine: seated at SOC-01, he works (his eyes on the monitors), watches the CCTV wall, looks around,
// thinks, yawns, for 40 to 90 seconds; then he gets up, walks to the coffee corner, drinks for 10 to 15 seconds
// and walks back to sit. SOC-01 is one of the mission's stations: when the visitor comes within 2.5 m of it or
// uses it, he gets up and goes for a coffee (or stays there), so the desk is always free; he comes back once
// the visitor has been away from it for a few seconds. He waits when the visitor stands in his way, and the
// visitor cannot walk through him (guard.ts gives him a small collider while he stands).
// With reduced motion he never walks: seated while the desk is free, standing at the coffee corner while the
// visitor is at the desk.
//
// Room coordinates of soc-layout.ts: the desk is centred on (0, -9.3), the CCTV wall is at z = -13.75 and the
// coffee counter along the east wall, from z = -3 to z = -1. Yaw 0 faces +z; a positive yaw turns towards +x.

export type Point = { x: number; z: number };

export const GUARD = {
  /** His pelvis when seated on the SOC-01 chair, facing the CCTV wall (-z); the seat is `lift` higher than the animation's. */
  seat: { x: 0, z: -8.55, lift: 0.03 },
  /**
   * His way, from beside the chair to the coffee corner: past the desk's east end, then across the room to the
   * north end of the counter, where he does not stand between the visitor and the machine.
   */
  way: [
    { x: 0.6, z: -7.85 },
    { x: 2.3, z: -7.35 },
    { x: 8.0, z: -4.0 },
    { x: 9.2, z: -3.5 },
  ] as readonly Point[],
  /** What he looks towards while he drinks: the desk and the room. */
  watch: { x: 0, z: -8 },
  /** The room he takes up when standing, in metres. */
  radius: 0.3,
  /** Walking pace, in metres per second: the pace of the walk animation, so his feet do not slide. */
  speed: 0.82,
} as const;

/** The SOC-01 desk and its chair (the first collider of SOC_COLLIDERS). */
export const DESK_BOX = { x0: -1.6, x1: 1.6, z0: -9.9, z1: -8.3 } as const;
/** Closer to the desk than this (m), the visitor wants it: the guard leaves it free. */
export const DESK_RADIUS = 2.5;
/** The visitor ahead of him, closer than `distance` (m) and within `angle` (radians) of his way: he waits. */
export const BLOCK = { distance: 1.25, angle: 1.2 } as const;
/** Within this distance (m), he glances at the visitor. */
export const GLANCE_RADIUS = 4.5;

/** In seconds. `work` and `drink` are ranges: each break and each cup lasts a random time between the two. */
export const GUARD_TIMES = {
  work: [40, 90],
  drink: [10, 15],
  rise: 0.9,
  sit: 0.9,
  /** How long the visitor must have left the desk before he comes back to it. */
  returnAfter: 4,
  /** A glance at the visitor, and how long before the next one. */
  glance: 2.5,
  glanceEvery: 12,
} as const;

/** What he does while seated. `look`, `think` and `yawn` are played once (their length, a little shorter than the clip). */
export type Activity = "work" | "watch" | "look" | "think" | "yawn";
const ACTIVITIES: { name: Activity; weight: number; seconds: readonly [number, number] }[] = [
  { name: "work", weight: 0.4, seconds: [8, 16] },
  { name: "watch", weight: 0.3, seconds: [6, 12] },
  { name: "look", weight: 0.12, seconds: [8.4, 8.4] },
  { name: "think", weight: 0.1, seconds: [16.4, 16.4] },
  { name: "yawn", weight: 0.08, seconds: [6.2, 6.2] },
];

export type Phase = "seated" | "rising" | "walking" | "coffee" | "sitting";

export type GuardState = {
  phase: Phase;
  x: number;
  z: number;
  yaw: number;
  /** Seconds since the phase began. */
  t: number;
  /** Seated: seconds of work left before the coffee break. At the coffee corner: seconds of drinking left. */
  left: number;
  activity: Activity;
  activityLeft: number;
  /** Walking: how far along the way (0 = beside the chair, WAY_LENGTH = at the coffee corner), and which way. */
  s: number;
  dir: 1 | -1;
  /** Walking, but waiting for the visitor to step out of the way. */
  paused: boolean;
  /** Seconds since the visitor last wanted the desk. */
  away: number;
  /** Seconds left of a glance at the visitor, and before the next one may start. */
  glance: number;
  glanceWait: number;
  seed: number;
};

export type GuardInput = {
  dt: number;
  /** Where the visitor stands, when they are in the room. */
  visitor: Point | null;
  /** The visitor is using SOC-01 (its close-up and panel are open). */
  using: boolean;
  reduced: boolean;
};

/** The animation each moment plays (the clips of public/models/cyber/guard.glb). */
export type Clip = "sit" | "look" | "think" | "yawn" | "stand" | "walk" | "drink";
/** Where his head turns: the visitor, the monitors in front of him, the CCTV wall above them, or as the animation goes. */
export type Gaze = "visitor" | "monitors" | "cctv" | "clip";

const TURN_RATE = 3; // radians per second
const SEATED_YAW = Math.PI;

const segments = GUARD.way.slice(1).map((to, i) => {
  const from = GUARD.way[i];
  return { from, to, length: Math.hypot(to.x - from.x, to.z - from.z) };
});
/** The length of the way from the chair to the coffee corner, in metres. */
export const WAY_LENGTH = segments.reduce((sum, seg) => sum + seg.length, 0);
export const COFFEE_SPOT = GUARD.way[GUARD.way.length - 1];

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const smooth = (k: number) => k * k * (3 - 2 * k);
const yawTo = (from: Point, to: Point) => Math.atan2(to.x - from.x, to.z - from.z);
const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

/** The yaw turned from `from` toward `to` by at most `max` radians, the short way round. */
function turnToward(from: number, to: number, max: number): number {
  const delta = wrap(to - from);
  return Math.abs(delta) <= max ? to : from + Math.sign(delta) * max;
}

/** The point `s` metres along the way, and the direction of the way there (walking towards the coffee). */
export function wayAt(s: number): Point & { heading: number } {
  let rest = clamp(s, 0, WAY_LENGTH);
  for (const seg of segments) {
    if (rest <= seg.length || seg === segments[segments.length - 1]) {
      const k = seg.length > 0 ? Math.min(1, rest / seg.length) : 0;
      return { x: seg.from.x + (seg.to.x - seg.from.x) * k, z: seg.from.z + (seg.to.z - seg.from.z) * k, heading: yawTo(seg.from, seg.to) };
    }
    rest -= seg.length;
  }
  return { ...COFFEE_SPOT, heading: 0 };
}

/** A pseudo-random number in [0, 1) and the next seed (mulberry32): the same routine for the same seed. */
function random(seed: number): [number, number] {
  const next = (seed + 0x6d2b79f5) >>> 0;
  let r = Math.imul(next ^ (next >>> 15), next | 1);
  r ^= r + Math.imul(r ^ (r >>> 7), r | 61);
  return [((r ^ (r >>> 14)) >>> 0) / 4294967296, next];
}

function between(seed: number, [low, high]: readonly [number, number]): [number, number] {
  const [value, next] = random(seed);
  return [low + (high - low) * value, next];
}

/** The next thing he does at the desk: never the same one-off gesture twice in a row. */
function pickActivity(seed: number, previous: Activity): [Activity, number, number] {
  const choices = ACTIVITIES.filter((a) => a.name !== previous || a.name === "work" || a.name === "watch");
  const total = choices.reduce((sum, a) => sum + a.weight, 0);
  const [draw, next] = random(seed);
  let value = draw * total;
  let chosen = choices[0];
  for (const a of choices) {
    chosen = a;
    if (value < a.weight) break;
    value -= a.weight;
  }
  const [seconds, after] = between(next, chosen.seconds);
  return [chosen.name, seconds, after];
}

/** How far a point is from the SOC-01 desk (0 on it). */
export function deskDistance(p: Point): number {
  const dx = Math.max(DESK_BOX.x0 - p.x, 0, p.x - DESK_BOX.x1);
  const dz = Math.max(DESK_BOX.z0 - p.z, 0, p.z - DESK_BOX.z1);
  return Math.hypot(dx, dz);
}

/** The visitor uses the desk, or is close enough to want it. */
export const deskWanted = (visitor: Point | null, using: boolean) => using || (visitor !== null && deskDistance(visitor) < DESK_RADIUS);

/** Is the visitor in his way, a little ahead of him? */
export function inTheWay(at: Point, heading: number, visitor: Point | null): boolean {
  if (!visitor) return false;
  const distance = Math.hypot(visitor.x - at.x, visitor.z - at.z);
  return distance < BLOCK.distance && Math.abs(wrap(yawTo(at, visitor) - heading)) < BLOCK.angle;
}

export function newGuard(seed = 2026): GuardState {
  const [left, s1] = between(seed, GUARD_TIMES.work);
  const [activityLeft, s2] = between(s1, ACTIVITIES[0].seconds);
  return {
    phase: "seated",
    x: GUARD.seat.x,
    z: GUARD.seat.z,
    yaw: SEATED_YAW,
    t: 0,
    left,
    activity: "work",
    activityLeft,
    s: 0,
    dir: 1,
    paused: false,
    away: GUARD_TIMES.returnAfter,
    glance: 0,
    glanceWait: 0,
    seed: s2,
  };
}

const seated = (g: GuardState): GuardState => {
  const [left, s1] = between(g.seed, GUARD_TIMES.work);
  const [activity, activityLeft, s2] = pickActivity(s1, g.activity);
  return { ...g, phase: "seated", x: GUARD.seat.x, z: GUARD.seat.z, yaw: SEATED_YAW, t: 0, left, activity, activityLeft, s: 0, dir: 1, paused: false, seed: s2 };
};
const rising = (g: GuardState, t = 0): GuardState => ({ ...g, phase: "rising", t, paused: false });
const atCoffee = (g: GuardState): GuardState => {
  const [left, seed] = between(g.seed, GUARD_TIMES.drink);
  return { ...g, phase: "coffee", x: COFFEE_SPOT.x, z: COFFEE_SPOT.z, t: 0, left, s: WAY_LENGTH, dir: 1, paused: false, seed };
};

/** With reduced motion: no walking. Seated while the desk is free, at the coffee corner while it is wanted. */
function stayStill(g: GuardState, wanted: boolean): GuardState {
  if (wanted) {
    const there = g.phase === "coffee" ? g : { ...atCoffee(g), left: 0 };
    return { ...there, yaw: yawTo(COFFEE_SPOT, GUARD.watch) };
  }
  if (g.phase === "coffee" && g.away < GUARD_TIMES.returnAfter) return g;
  if (g.phase !== "seated") return { ...seated(g), activity: "work" };
  // His work never ends in a coffee break, and his eyes stay on the monitors.
  return { ...g, activity: "work", left: Math.max(g.left, 1) };
}

/** One step of `dt` seconds of his routine. */
export function stepGuard(g: GuardState, input: GuardInput): GuardState {
  const { dt, visitor, using, reduced } = input;
  const wanted = deskWanted(visitor, using);
  let next: GuardState = { ...g, t: g.t + dt, away: wanted ? 0 : g.away + dt };

  // A glance at the visitor who comes close; again a while later if they stay.
  const near = visitor !== null && Math.hypot(visitor.x - g.x, visitor.z - g.z) < GLANCE_RADIUS;
  next.glanceWait = Math.max(0, g.glanceWait - dt);
  next.glance = near ? Math.max(0, g.glance - dt) : 0;
  if (near && next.glanceWait === 0) {
    next.glance = GUARD_TIMES.glance;
    next.glanceWait = GUARD_TIMES.glanceEvery;
  }

  if (reduced) return stayStill(next, wanted);

  switch (g.phase) {
    case "seated": {
      if (wanted) return rising(next);
      next.left -= dt;
      if (next.left <= 0) return rising(next);
      next.activityLeft -= dt;
      if (next.activityLeft <= 0) {
        const [activity, activityLeft, seed] = pickActivity(next.seed, g.activity);
        next = { ...next, activity, activityLeft, seed };
      }
      return next;
    }
    case "rising": {
      // Out of the chair, to the side of it, turning towards the way.
      const k = smooth(clamp(next.t / GUARD_TIMES.rise, 0, 1));
      const start = GUARD.way[0];
      next.x = GUARD.seat.x + (start.x - GUARD.seat.x) * k;
      next.z = GUARD.seat.z + (start.z - GUARD.seat.z) * k;
      next.yaw = turnToward(g.yaw, wayAt(0).heading, TURN_RATE * dt);
      if (next.t >= GUARD_TIMES.rise) return { ...next, phase: "walking", t: 0, s: 0, dir: 1, x: start.x, z: start.z };
      return next;
    }
    case "sitting": {
      // Back into the chair; if the visitor comes for the desk meanwhile, he gets up again from where he is.
      if (wanted) return rising(next, Math.max(0, GUARD_TIMES.rise - (g.t / GUARD_TIMES.sit) * GUARD_TIMES.rise));
      const k = smooth(clamp(next.t / GUARD_TIMES.sit, 0, 1));
      const start = GUARD.way[0];
      next.x = start.x + (GUARD.seat.x - start.x) * k;
      next.z = start.z + (GUARD.seat.z - start.z) * k;
      next.yaw = turnToward(g.yaw, SEATED_YAW, TURN_RATE * dt);
      if (next.t >= GUARD_TIMES.sit) return seated(next);
      return next;
    }
    case "walking": {
      // Walking back to the desk while the visitor comes for it: he turns round, back to the coffee.
      const dir: 1 | -1 = g.dir < 0 && wanted ? 1 : g.dir;
      const here = wayAt(g.s);
      const heading = dir > 0 ? here.heading : wrap(wayAt(Math.max(0, g.s - 0.01)).heading + Math.PI);
      if (inTheWay(here, heading, visitor)) return { ...next, dir, paused: true, yaw: turnToward(g.yaw, heading, TURN_RATE * dt) };
      const s = clamp(g.s + dir * GUARD.speed * dt, 0, WAY_LENGTH);
      const there = wayAt(s);
      next = { ...next, dir, s, x: there.x, z: there.z, paused: false, yaw: turnToward(g.yaw, heading, TURN_RATE * dt) };
      if (dir > 0 && s >= WAY_LENGTH) return atCoffee(next);
      if (dir < 0 && s <= 0) return { ...next, phase: "sitting", t: 0 };
      return next;
    }
    case "coffee": {
      next.left = Math.max(0, g.left - dt);
      next.yaw = turnToward(g.yaw, yawTo(COFFEE_SPOT, GUARD.watch), TURN_RATE * dt);
      if (next.left === 0 && !wanted && next.away >= GUARD_TIMES.returnAfter) return { ...next, phase: "walking", t: 0, s: WAY_LENGTH, dir: -1 };
      return next;
    }
  }
}

/** The animation for this moment. */
export function guardClip(g: GuardState, reduced: boolean): Clip {
  if (reduced) return g.phase === "seated" ? "sit" : "stand";
  switch (g.phase) {
    case "seated":
      return g.activity === "work" || g.activity === "watch" ? "sit" : g.activity;
    case "rising":
      return "stand";
    case "sitting":
      return "sit";
    case "walking":
      return g.paused ? "stand" : "walk";
    case "coffee":
      return "drink";
  }
}

/** Where his head turns for this moment. */
export function guardGaze(g: GuardState): Gaze {
  if (g.paused || g.glance > 0) return "visitor";
  if (g.phase === "seated" && g.activity === "work") return "monitors";
  if (g.phase === "seated" && g.activity === "watch") return "cctv";
  return "clip";
}

/** He stands in the room (walking or at the coffee corner): the visitor cannot walk through him. */
export const guardSolid = (g: GuardState) => g.phase === "walking" || g.phase === "coffee";

/** How high he sits: the chair is a little higher than the animation's; nothing while standing. */
export function guardLift(g: GuardState): number {
  if (g.phase === "seated") return GUARD.seat.lift;
  if (g.phase === "rising") return GUARD.seat.lift * (1 - clamp(g.t / GUARD_TIMES.rise, 0, 1));
  if (g.phase === "sitting") return GUARD.seat.lift * clamp(g.t / GUARD_TIMES.sit, 0, 1);
  return 0;
}
