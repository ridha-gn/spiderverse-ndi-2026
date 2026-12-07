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
// He also speaks to the visitor (guard-lines.ts) and leaves his routine for it (a "task"): when they first come
// in he gets up, turns to them, waves and talks (« prenez d’abord un café… »), glancing at the coffee corner;
// after their first and second challenge he turns to them and applauds; after the third he walks to the coffee
// machine, fills a cup, carries it to them along a way around the furniture (guard-path.ts) and holds it out
// until they take it. Then he goes back to his routine. Every turn is a turn on the spot before a step (never a
// step sideways), and the walk keeps the animation's own pace. With reduced motion he does not walk: he looks at
// the visitor while he speaks, and offers the cup from the coffee corner.
//
// Room coordinates of soc-layout.ts: the desk is centred on (0, -9.3), the CCTV wall is at z = -13.75 and the
// coffee counter along the east wall, from z = -3 to z = -1. Yaw 0 faces +z; a positive yaw turns towards +x.

import { ENERGY_MAX, ENERGY_PER_CUP, type Coffee } from "../../cyber-escape/_lib/room-life";
import type { GuardLine } from "../_lib/guard-lines";
import { CLEARANCE, findPath, pathAt, pathLength, type Point } from "./guard-path";
import { SOC_COLLIDERS } from "./soc-layout";

export type { Point };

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

/** Where he fills the cup: in front of the coffee machine (soc-room.ts puts it at x 9.6, z -2.5). */
export const POUR = { x: 8.2, z: -2.45 } as const;
/** Beside the exit door (x 6.5 on the north wall): where he holds out the glasses when he does not walk. */
export const DOOR_SPOT = { x: 5.0, z: -12.5 } as const;
export const MACHINE = { x: 9.6, z: -2.5 } as const;
/** He holds out the cup once this close to the visitor (m); he follows them when they go further than `far`. */
export const OFFER = { near: 1.05, far: 2.2 } as const;

/** How long each moment of a task lasts, in seconds (the gestures: a little shorter than their animation). */
export const TASK_TIMES = {
  /** At most this long to turn towards the visitor before the gesture starts anyway. */
  turn: 1.6,
  wave: 2.6,
  clap: 3.6,
  applaud: 4.6,
  /** He talks for as long as his voice is heard, at least `talk` and at most `talkMax`. */
  talk: 1.2,
  talkMax: 16,
  /** At the machine: the cup is in his hand after `cup`, filled after `pour`. */
  cup: 1.2,
  pour: 2.6,
  thanks: 2.2,
  /** Following the visitor with the cup: how often the way is drawn again. */
  replan: 0.6,
  /** How long he waits for a visitor standing in his way before he goes round them. */
  around: 1.5,
  /** From the start of the greeting's talk: when he glances at the coffee corner, and for how long. */
  glanceFrom: 0.6,
  glanceTo: 3.4,
} as const;

/** What he is busy with, outside his routine. `home`: on his way back to it. */
export type Task =
  | { kind: "greet"; step: "turn" | "wave" | "talk" }
  | { kind: "praise"; level: 1 | 2; step: "turn" | "clap" }
  /** Something to hand the visitor: a cup of coffee (filled at the machine first), or the night-vision glasses. */
  | { kind: "serve"; item: Item; step: "toMachine" | "pour" | "toVisitor" | "offer" | "thanks"; told: boolean }
  /** A word to the visitor, facing them: « place au piratage » once they had their coffee and snack. */
  | { kind: "talk"; line: GuardLine; step: "turn" | "talk" }
  | { kind: "home" };

/**
 * What he is asked to do: greet the visitor who comes in, cheer a challenge, bring a coffee, the glasses, or
 * (`hack`) send them off to the challenges once they had their coffee and snack.
 */
export type Request = "greet" | "first" | "second" | "serve" | "glasses" | "hack";

/** What he can hand over: a cup of coffee after the third challenge, the night-vision glasses once the exit door is open. */
export type Item = "cup" | "glasses";
/** His lines for each item: when he sets off, when he holds it out, when it is taken. */
const ITEM_LINES: Record<Item, { start: GuardLine; still: GuardLine; offer: GuardLine; thanks: GuardLine }> = {
  cup: { start: "serve", still: "serveStill", offer: "offer", thanks: "thanks" },
  glasses: { start: "glasses", still: "glassesOffer", offer: "glassesOffer", thanks: "glassesThanks" },
};

/** What he does while seated. `look`, `think` and `yawn` are played once (their length, a little shorter than the clip). */
export type Activity = "work" | "watch" | "look" | "think" | "yawn";
const ACTIVITIES: { name: Activity; weight: number; seconds: readonly [number, number] }[] = [
  { name: "work", weight: 0.4, seconds: [8, 16] },
  { name: "watch", weight: 0.3, seconds: [6, 12] },
  { name: "look", weight: 0.12, seconds: [8.4, 8.4] },
  { name: "think", weight: 0.1, seconds: [16.4, 16.4] },
  { name: "yawn", weight: 0.08, seconds: [6.2, 6.2] },
];

/** `stand`: standing still for a task (turning, a gesture, the cup); `route`: walking a way of guard-path.ts. */
export type Phase = "seated" | "rising" | "walking" | "coffee" | "sitting" | "stand" | "route";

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
  /** What he is busy with outside his routine, and for how long the present moment of it has lasted. */
  task: Task | null;
  taskT: number;
  /**
   * The way he walks in the `route` phase (`s` metres along it), and when he draws it again (following the
   * visitor with the cup, or going round a visitor who stays in his way).
   */
  route: readonly Point[];
  replan: number;
  /** He stops to turn on the spot before walking on. */
  turning: boolean;
  /** A cup of coffee in his hand, for the visitor. */
  carrying: boolean;
  /** The line he starts saying at this step (for the voice), if any. */
  cue: GuardLine | null;
};

export type GuardInput = {
  dt: number;
  /** Where the visitor stands, when they are in the room. */
  visitor: Point | null;
  /** The visitor is using SOC-01 (its close-up and panel are open). */
  using: boolean;
  reduced: boolean;
  /** His voice is still heard (a task's talk lasts as long as it). */
  speaking?: boolean;
};

/** The animation each moment plays (the clips of public/models/cyber/guard.glb). */
export type Clip = "sit" | "look" | "think" | "yawn" | "stand" | "walk" | "drink" | "wave" | "talk" | "clap" | "applaud" | "hold";
/** Where his head turns: the visitor, the monitors in front of him, the CCTV wall above them, or as the animation goes. */
export type Gaze = "visitor" | "monitors" | "cctv" | "coffee" | "clip";

const TURN_RATE = 3; // radians per second
/** Turning towards the visitor, standing: a little calmer. */
const FACE_RATE = 2.4;
/** The most he can still turn while he sits down (radians), with a margin: beyond it he turns first. */
const SIT_TURN = 2.1;
/** A way that turns more than this (radians) is turned on the spot first. */
const TURN_ON_SPOT = 0.6;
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
    task: null,
    taskT: 0,
    route: [],
    replan: 0,
    turning: false,
    carrying: false,
    cue: null,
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

// ---- Tasks --------------------------------------------------------------------------------

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const DESK_SIDE = GUARD.way[0];

/** Off along a way to `goal`, around the furniture. Already there: `arrive` at once. */
function routeTo(g: GuardState, goal: Point, input: GuardInput): GuardState {
  const way = findPath({ x: g.x, z: g.z }, goal);
  if (way.length < 2 || pathLength(way) < 0.05) return arrive({ ...g, route: way.length ? way : [{ x: g.x, z: g.z }] }, input);
  return { ...g, phase: "route", t: 0, route: way, s: 0, paused: false, turning: false, replan: TASK_TIMES.replan };
}

/** Standing still for the next moment of a task. */
const standFor = (g: GuardState, task: Task): GuardState => ({ ...g, phase: "stand", t: 0, task, taskT: 0, paused: false, turning: false });

/** The end of a way: what comes next depends on what he was walking for. */
function arrive(g: GuardState, input: GuardInput): GuardState {
  const task = g.task;
  const end = g.route[g.route.length - 1] ?? { x: g.x, z: g.z };
  const here = { ...g, x: end.x, z: end.z, route: [] as readonly Point[], s: 0, paused: false, turning: false };
  if (task?.kind === "serve" && task.step === "toMachine") return standFor(here, { ...task, step: "pour" });
  if (task?.kind === "serve" && task.step === "toVisitor") return offer(here);
  // Home: his chair (unless the visitor wants the desk now: then the coffee corner), or the coffee corner.
  if (distance(here, DESK_SIDE) < 0.05) {
    if (deskWanted(input.visitor, input.using)) return routeTo({ ...here, task: { kind: "home" } }, COFFEE_SPOT, input);
    return { ...here, phase: "sitting", t: 0, task: null, yaw: here.yaw };
  }
  return { ...atCoffee({ ...here, task: null }), yaw: here.yaw };
}

/** The cup held out to the visitor; the first time, « Tenez… ». */
function offer(g: GuardState): GuardState {
  const task = g.task as Extract<Task, { kind: "serve" }>;
  return { ...standFor(g, { ...task, step: "offer", told: true }), cue: task.told ? g.cue : ITEM_LINES[task.item].offer };
}

/** The task is over: back to his routine (his chair if the desk is free, otherwise the coffee corner). */
function goHome(g: GuardState, input: GuardInput): GuardState {
  const free: GuardState = { ...g, task: { kind: "home" }, taskT: 0, carrying: false };
  const wanted = deskWanted(input.visitor, input.using);
  if (!wanted && distance(g, DESK_SIDE) < 0.05) return { ...free, phase: "sitting", t: 0, task: null };
  if (distance(g, COFFEE_SPOT) < 0.05) return { ...atCoffee({ ...free, task: null }), yaw: g.yaw };
  return routeTo(free, wanted ? COFFEE_SPOT : DESK_SIDE, input);
}

/**
 * He is asked something (the visitor comes in, a challenge is solved). A greeting or a cheer never interrupts the
 * coffee he is bringing; the coffee interrupts anything. The line to say is in `cue` (now, or once he faces them).
 */
export function assignTask(g: GuardState, request: Request, input: GuardInput): GuardState {
  // The glasses take the place of a coffee not taken yet; nothing else interrupts a hand-over.
  const busy = g.task?.kind === "serve";
  if (busy && request !== "serve" && request !== "glasses") return g;
  if (g.task?.kind === "serve" && g.task.item === "glasses") return g;
  const base: GuardState = { ...g, taskT: 0, cue: null };
  if (input.reduced) {
    // No walking: he looks at the visitor while he speaks; the coffee is held out from the coffee corner.
    if (request !== "serve" && request !== "glasses") {
      const task: Task =
        request === "greet"
          ? { kind: "greet", step: "talk" }
          : request === "hack"
            ? { kind: "talk", line: "hack", step: "talk" }
            : { kind: "praise", level: request === "first" ? 1 : 2, step: "clap" };
      return { ...base, task, cue: request };
    }
    const at = input.visitor ?? GUARD.watch;
    const item: Item = request === "glasses" ? "glasses" : "cup";
    const spot = item === "cup" ? COFFEE_SPOT : DOOR_SPOT;
    return {
      ...standFor({ ...base, x: spot.x, z: spot.z, yaw: yawTo(spot, at), carrying: true }, { kind: "serve", item, step: "offer", told: true }),
      cue: ITEM_LINES[item].still,
    };
  }
  const task: Task =
    request === "greet"
      ? { kind: "greet", step: "turn" }
      : request === "serve"
        ? { kind: "serve", item: "cup", step: "toMachine", told: false }
        : request === "glasses"
          ? { kind: "serve", item: "glasses", step: "toVisitor", told: false }
        : request === "hack"
          ? { kind: "talk", line: "hack", step: "turn" }
        : { kind: "praise", level: request === "first" ? 1 : 2, step: "turn" };
  // The glasses are in his pocket: in his hand at once. The cup is filled at the machine first.
  const asked: GuardState = { ...base, task, cue: task.kind === "serve" ? ITEM_LINES[task.item].start : null, carrying: request === "glasses" };
  switch (g.phase) {
    case "seated":
      return rising(asked);
    case "sitting":
      // Halfway down: he gets up again from where he is.
      return rising(asked, Math.max(0, GUARD_TIMES.rise - (g.t / GUARD_TIMES.sit) * GUARD_TIMES.rise));
    case "rising":
      return asked;
    default:
      // Standing or walking: he stops where he is (on his way, he is always on free ground).
      return task.kind === "serve" ? routeTo(asked, serveGoal(task, input), input) : standFor(asked, task);
  }
}

/** Where a hand-over starts: the machine for a cup, the visitor (or the exit door) for the glasses. */
const serveGoal = (task: Extract<Task, { kind: "serve" }>, input: GuardInput): Point =>
  task.item === "cup" ? POUR : (input.visitor ?? DOOR_SPOT);

/** Once he is up from his chair: the task's first moment. */
function afterRise(g: GuardState, input: GuardInput): GuardState {
  const task = g.task!;
  if (task.kind === "serve") return routeTo(g, serveGoal(task, input), input);
  if (task.kind === "home") return goHome(g, input);
  return standFor(g, task);
}

/**
 * The visitor takes what he holds out (the cup is drunk, the glasses kept: the engine does that), and he says a
 * word about it. Null when he holds nothing out.
 */
export function takeCup(g: GuardState): GuardState | null {
  if (g.task?.kind !== "serve" || g.task.step !== "offer" || !g.carrying) return null;
  return { ...g, carrying: false, task: { ...g.task, step: "thanks" }, taskT: 0, cue: ITEM_LINES[g.task.item].thanks };
}

/** Can the visitor take what he holds out now? */
export const cupOffered = (g: GuardState) => g.task?.kind === "serve" && g.task.step === "offer" && g.carrying;

/** What he has in hand for the visitor (held out or still on its way), if anything. */
export const carriedItem = (g: GuardState): Item | null => (g.carrying && g.task?.kind === "serve" ? g.task.item : null);

/** Standing for a task: turning to the visitor (or the machine), then the gesture, the cup or the talk. */
function stand(g: GuardState, next: GuardState, input: GuardInput): GuardState {
  const { dt, visitor } = input;
  const task = g.task;
  if (!task || task.kind === "home") return goHome(next, input);
  const speaking = input.speaking ?? false;
  const facing = task.kind === "serve" && task.step === "pour" ? MACHINE : visitor;
  if (facing) next.yaw = turnToward(g.yaw, yawTo(g, facing), FACE_RATE * dt);
  const faced = !facing || Math.abs(wrap(yawTo(g, facing) - next.yaw)) < 0.25;
  const t = next.taskT;
  switch (task.kind) {
    case "greet":
      if (task.step === "turn" && (faced || t >= TASK_TIMES.turn)) return { ...next, task: { ...task, step: "wave" }, taskT: 0, cue: "greet" };
      if (task.step === "wave" && t >= TASK_TIMES.wave) return { ...next, task: { ...task, step: "talk" }, taskT: 0 };
      if (task.step === "talk" && ((!speaking && t >= TASK_TIMES.talk) || t >= TASK_TIMES.talkMax)) return goHome(next, input);
      return next;
    case "praise":
      if (task.step === "turn" && (faced || t >= TASK_TIMES.turn)) return { ...next, task: { ...task, step: "clap" }, taskT: 0, cue: task.level === 1 ? "first" : "second" };
      if (task.step === "clap" && t >= (task.level === 1 ? TASK_TIMES.clap : TASK_TIMES.applaud)) return goHome(next, input);
      return next;
    case "talk":
      if (task.step === "turn" && (faced || t >= TASK_TIMES.turn)) return { ...next, task: { ...task, step: "talk" }, taskT: 0, cue: task.line };
      if (task.step === "talk" && ((!speaking && t >= TASK_TIMES.talk) || t >= TASK_TIMES.talkMax)) return goHome(next, input);
      return next;
    case "serve":
      if (task.step === "pour") {
        if (t >= TASK_TIMES.cup) next.carrying = true;
        if (t >= TASK_TIMES.pour && visitor) return routeTo({ ...next, task: { ...task, step: "toVisitor" } }, visitor, input);
        return next;
      }
      if (task.step === "offer") {
        // The visitor walked off: he follows them, unless there is no closer place to stand.
        if (visitor && distance(g, visitor) > OFFER.far) {
          const way = findPath({ x: g.x, z: g.z }, visitor);
          if (way.length > 1 && pathLength(way) > 0.5) return { ...next, phase: "route", t: 0, route: way, s: 0, task: { ...task, step: "toVisitor" }, replan: TASK_TIMES.replan };
        }
        return next;
      }
      if (task.step === "thanks" && ((!speaking && t >= TASK_TIMES.thanks) || t >= TASK_TIMES.talkMax)) return goHome(next, input);
      return next;
  }
}

/** Walking a way of guard-path.ts: a turn on the spot first when the way turns a lot, then straight on. */
function walkRoute(g: GuardState, next: GuardState, input: GuardInput): GuardState {
  const { dt, visitor } = input;
  const task = g.task;
  const toVisitor = task?.kind === "serve" && task.step === "toVisitor";
  if (toVisitor && visitor) {
    if (distance(g, visitor) <= OFFER.near) return offer({ ...next, route: [], s: 0 });
    // The visitor moves: the way is drawn again now and then, towards where they are now.
    next.replan = g.replan - dt;
    const goal = g.route[g.route.length - 1];
    if (next.replan <= 0) {
      next.replan = TASK_TIMES.replan;
      if (!goal || distance(goal, visitor) > 0.5) {
        const way = findPath({ x: g.x, z: g.z }, visitor);
        if (way.length > 1) return { ...next, route: way, s: 0 };
      }
    }
  }
  const length = pathLength(g.route);
  const here = pathAt(g.route, g.s);
  const delta = wrap(here.heading - g.yaw);
  if (Math.abs(delta) > TURN_ON_SPOT) return { ...next, turning: true, paused: false, yaw: turnToward(g.yaw, here.heading, TURN_RATE * dt) };
  if (!toVisitor && visitor && inTheWay(here, here.heading, visitor)) {
    // The visitor is in his way: he waits a moment, then goes round them if they stay there.
    const waited = g.paused ? g.replan - dt : TASK_TIMES.around;
    if (waited <= 0) {
      const way = findPath({ x: g.x, z: g.z }, g.route[g.route.length - 1], [...SOC_COLLIDERS, around(visitor)]);
      if (way.length > 1) return { ...next, route: way, s: 0, paused: false, turning: false, replan: TASK_TIMES.around };
    }
    return { ...next, turning: false, paused: true, replan: waited > 0 ? waited : TASK_TIMES.around, yaw: turnToward(g.yaw, here.heading, TURN_RATE * dt) };
  }
  const s = Math.min(length, g.s + GUARD.speed * dt);
  const there = pathAt(g.route, s);
  next = { ...next, s, x: there.x, z: there.z, turning: false, paused: false, yaw: turnToward(g.yaw, there.heading, TURN_RATE * dt) };
  if (s >= length) return arrive(next, input);
  return next;
}

/** The visitor as a piece of furniture to go round: wide enough that, on the new way, they are never in his way. */
const around = (visitor: Point) => {
  const half = BLOCK.distance + 0.1 - CLEARANCE; // the way keeps the path-finder's clearance beyond the box
  return { x0: visitor.x - half, x1: visitor.x + half, z0: visitor.z - half, z1: visitor.z + half };
};

/** With reduced motion: a task never moves him. */
function stillTask(g: GuardState, next: GuardState, input: GuardInput, wanted: boolean): GuardState {
  const task = g.task!;
  const speaking = input.speaking ?? false;
  const done = (!speaking && next.taskT >= TASK_TIMES.talk) || next.taskT >= TASK_TIMES.talkMax;
  if (task.kind === "serve") {
    const at = input.visitor ?? GUARD.watch;
    const facing = { ...next, yaw: yawTo(next, at) };
    if (task.step === "thanks" && done) {
      // Back where he stays with reduced motion: his chair, or the coffee corner while the desk is wanted.
      return stayStill({ ...atCoffee({ ...facing, task: null, carrying: false }), left: 0 }, wanted);
    }
    return facing;
  }
  if (task.kind === "home" || done) return stayStill({ ...next, task: null }, wanted);
  return stayStill(next, wanted);
}

/** One step of `dt` seconds of his routine. */
export function stepGuard(g: GuardState, input: GuardInput): GuardState {
  const { dt, visitor, using, reduced } = input;
  const wanted = deskWanted(visitor, using);
  let next: GuardState = { ...g, t: g.t + dt, taskT: g.taskT + dt, away: wanted ? 0 : g.away + dt, cue: null };

  // A glance at the visitor who comes close; again a while later if they stay.
  const near = visitor !== null && Math.hypot(visitor.x - g.x, visitor.z - g.z) < GLANCE_RADIUS;
  next.glanceWait = Math.max(0, g.glanceWait - dt);
  next.glance = near ? Math.max(0, g.glance - dt) : 0;
  if (near && next.glanceWait === 0) {
    next.glance = GUARD_TIMES.glance;
    next.glanceWait = GUARD_TIMES.glanceEvery;
  }

  if (reduced) return g.task ? stillTask(g, next, input, wanted) : stayStill(next, wanted);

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
      // Up for the visitor: already turning towards them; otherwise towards his way.
      const toward = g.task && g.task.kind !== "serve" && visitor ? yawTo(next, visitor) : wayAt(0).heading;
      next.yaw = turnToward(g.yaw, toward, TURN_RATE * dt);
      if (next.t >= GUARD_TIMES.rise) {
        const up: GuardState = { ...next, x: start.x, z: start.z };
        return up.task ? afterRise(up, input) : { ...up, phase: "walking", t: 0, s: 0, dir: 1 };
      }
      return next;
    }
    case "sitting": {
      // Back into the chair; if the visitor comes for the desk meanwhile, he gets up again from where he is.
      if (wanted) return rising(next, Math.max(0, GUARD_TIMES.rise - (g.t / GUARD_TIMES.sit) * GUARD_TIMES.rise));
      // Facing too far from his desk to finish the turn while he sits down: he turns on the spot first.
      if (g.t === 0 && Math.abs(wrap(SEATED_YAW - g.yaw)) > SIT_TURN) return { ...next, t: 0, yaw: turnToward(g.yaw, SEATED_YAW, TURN_RATE * dt) };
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
    case "stand":
      return stand(g, next, input);
    case "route":
      return walkRoute(g, next, input);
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
  if (reduced) return g.phase === "seated" ? "sit" : g.carrying ? "hold" : "stand";
  switch (g.phase) {
    case "seated":
      return g.activity === "work" || g.activity === "watch" ? "sit" : g.activity;
    case "rising":
      return "stand";
    case "sitting":
      return g.t === 0 && Math.abs(wrap(SEATED_YAW - g.yaw)) > SIT_TURN ? "stand" : "sit";
    case "walking":
      return g.paused ? "stand" : "walk";
    case "coffee":
      return "drink";
    case "route":
      return g.paused || g.turning ? (g.carrying ? "hold" : "stand") : "walk";
    case "stand": {
      const task = g.task;
      if (task?.kind === "greet") return task.step === "wave" ? "wave" : task.step === "talk" ? "talk" : "stand";
      if (task?.kind === "praise") return task.step === "clap" ? (task.level === 1 ? "clap" : "applaud") : "stand";
      if (task?.kind === "talk") return task.step === "talk" ? "talk" : "stand";
      if (task?.kind === "serve") return task.step === "thanks" ? "talk" : g.carrying ? "hold" : "stand";
      return "stand";
    }
  }
}

/** Where his right hand goes, beyond the animation: the cup carried while he walks, or held out to the visitor. */
export function guardReach(g: GuardState): "carry" | "offer" | null {
  if (!g.carrying) return null;
  if (cupOffered(g)) return "offer";
  return g.phase === "route" && !g.paused && !g.turning ? "carry" : null;
}

/** Where his head turns for this moment. */
export function guardGaze(g: GuardState): Gaze {
  const task = g.task;
  // Greeting: « prenez d’abord un café… »: a glance at the coffee corner as he says it.
  if (task?.kind === "greet" && task.step === "talk" && g.taskT >= TASK_TIMES.glanceFrom && g.taskT < TASK_TIMES.glanceTo) return "coffee";
  if (task?.kind === "greet" || task?.kind === "praise" || task?.kind === "talk") return "visitor";
  if (task?.kind === "serve") return task.step === "offer" || task.step === "thanks" ? "visitor" : "clip";
  if (g.paused || g.glance > 0) return "visitor";
  if (g.phase === "seated" && g.activity === "work") return "monitors";
  if (g.phase === "seated" && g.activity === "watch") return "cctv";
  return "clip";
}

/** He stands in the room (walking or at the coffee corner): the visitor cannot walk through him. */
export const guardSolid = (g: GuardState) => g.phase === "walking" || g.phase === "coffee" || g.phase === "stand" || g.phase === "route";

/** How high he sits: the chair is a little higher than the animation's; nothing while standing. */
export function guardLift(g: GuardState): number {
  if (g.phase === "seated") return GUARD.seat.lift;
  if (g.phase === "rising") return GUARD.seat.lift * (1 - clamp(g.t / GUARD_TIMES.rise, 0, 1));
  if (g.phase === "sitting") return GUARD.seat.lift * clamp(g.t / GUARD_TIMES.sit, 0, 1);
  return 0;
}

/** The visitor drinks the cup he brought: the same energy as a cup from the machine, counted as a cup. */
export const drinkHandedCup = (c: Coffee): Coffee => ({ ...c, energy: Math.min(ENERGY_MAX, c.energy + ENERGY_PER_CUP), cups: c.cups + 1 });
