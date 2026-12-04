// How Nova, the casino's AI guide, walks its room: from post to post (casino-layout.ts), pausing at each, at a
// calm pace. It stops and turns to the visitor who comes near (once out of the entrance corridor, so it never
// blocks the way in), stays put while the visitor talks to it, and,
// while it waits at a post, turns to the station it recommends. With reduced motion it stands at its first post.
// Plain arithmetic, without three.js: the room (_three/casino-room.ts) only places the figure where this says.

import type { Footprint, Spot } from "./casino-layout";

/** Within this distance (m) of the visitor, Nova stops walking and turns to them. */
export const NOVA_STOP_RADIUS = 3;
/** Walking pace, in metres per second. */
export const NOVA_SPEED = 0.6;
/** Seconds Nova waits at each post. */
export const NOVA_PAUSE = 4;
/** How fast Nova turns, in radians per second. */
const TURN_RATE = 3;
/** Closer than this to a post (m), Nova is there. */
const ARRIVED = 0.02;

/** Where Nova stands and looks (yaw 0 faces +z), the post it walks to, and how long it still waits. */
export type Walker = { x: number; z: number; yaw: number; post: number; pause: number };

export function newWalker(posts: readonly Spot[]): Walker {
  return { x: posts[0].x, z: posts[0].z, yaw: 0, post: 1 % posts.length, pause: NOVA_PAUSE };
}

/** The yaw turned from `from` toward `to` by at most `max` radians, the short way round. */
function turnToward(from: number, to: number, max: number): number {
  const delta = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return Math.abs(delta) <= max ? to : from + Math.sign(delta) * max;
}

const yawTo = (w: { x: number; z: number }, at: Spot) => Math.atan2(at.x - w.x, at.z - w.z);

export type NovaInput = {
  dt: number;
  posts: readonly Spot[];
  /** Where the visitor stands, when they are in the room. */
  visitor: Spot | null;
  /** The visitor is talking to Nova (its panel is open). */
  talking: boolean;
  reduced: boolean;
  /** The station Nova recommends: it turns to it while it waits. */
  face: Spot | null;
  /** The way from the door to the stage: Nova never stops for the visitor inside it, it walks out first. */
  corridor?: Footprint | null;
};

export function stepNova(w: Walker, input: NovaInput): Walker {
  const { dt, posts, visitor, talking, reduced, face, corridor } = input;
  const turn = TURN_RATE * dt;
  if (reduced) {
    const home = posts[0];
    return { ...w, x: home.x, z: home.z, yaw: visitor ? yawTo(home, visitor) : w.yaw, post: 1 % posts.length, pause: NOVA_PAUSE };
  }
  const inWay = corridor != null && w.x > corridor.x0 && w.x < corridor.x1 && w.z > corridor.z0 && w.z < corridor.z1;
  const near = !inWay && visitor !== null && Math.hypot(visitor.x - w.x, visitor.z - w.z) < NOVA_STOP_RADIUS;
  if (near || talking) return { ...w, yaw: visitor ? turnToward(w.yaw, yawTo(w, visitor), turn) : w.yaw };
  if (w.pause > 0) return { ...w, pause: Math.max(0, w.pause - dt), yaw: face ? turnToward(w.yaw, yawTo(w, face), turn) : w.yaw };

  const goal = posts[w.post];
  const dx = goal.x - w.x;
  const dz = goal.z - w.z;
  const left = Math.hypot(dx, dz);
  const stride = NOVA_SPEED * dt;
  if (left <= Math.max(stride, ARRIVED)) {
    return { x: goal.x, z: goal.z, yaw: turnToward(w.yaw, Math.atan2(dx, dz), turn), post: (w.post + 1) % posts.length, pause: NOVA_PAUSE };
  }
  return { ...w, x: w.x + (dx / left) * stride, z: w.z + (dz / left) * stride, yaw: turnToward(w.yaw, Math.atan2(dx, dz), turn) };
}

/** The first sentence of one of Nova's lines, for its bubble: cut on a word, with « … », when longer than `max`. */
export function shortLine(text: string, max = 90): string {
  const trimmed = text.trim();
  if (!trimmed) return "";
  const end = trimmed.search(/[.!?…](\s|$)/);
  const first = end >= 0 ? trimmed.slice(0, end + 1) : trimmed;
  if (first.length <= max) return first;
  const cut = first.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > 0 ? cut.slice(0, space) : cut).replace(/[\s,;: ]+$/, "")}…`;
}
