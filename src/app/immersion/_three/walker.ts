// Walking in the security room on the game's page (/salles/cyber-escape): a small first-person step, as
// plain numbers so it can be tested on its own (walker.test.ts). The museum has its own engine; this one
// only needs to walk on a flat floor, turn, look up and down, and slide along walls and furniture.

import { WALK } from "./motion";

export type Box = { x0: number; x1: number; z0: number; z1: number };

/** Where the player stands and looks. Yaw 0 looks towards -z; a positive yaw turns to the left. */
export type Walker = { x: number; z: number; yaw: number; pitch: number };

/** Each between -1 and 1 (`look` may be larger: it is scaled by the time step). */
export type WalkInput = { forward: number; strafe: number; turn: number; look: number };

const TURN = 2.2; // radians per second, keys or joystick
const LOOK = 1.5;
export const PITCH_LIMIT = 0.6;

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

const within = (x: number, z: number, box: Box, radius: number) =>
  x > box.x0 - radius && x < box.x1 + radius && z > box.z0 - radius && z < box.z1 + radius;

/**
 * One step of `dt` seconds: turn, then move along x and then along z, each stopped by the boxes it would enter.
 * `speed` multiplies the walking pace (the coffee's energy on the game's page; 1 = an ordinary walk).
 */
export function stepWalker(w: Walker, input: WalkInput, dt: number, colliders: readonly Box[], bounds: Box, radius = 0.3, speed = 1): Walker {
  const yaw = w.yaw + input.turn * TURN * dt;
  const pitch = clamp(w.pitch + input.look * LOOK * dt, -PITCH_LIMIT, PITCH_LIMIT);

  // Forward is (-sin yaw, -cos yaw); right is (cos yaw, -sin yaw).
  let mx = -Math.sin(yaw) * input.forward + Math.cos(yaw) * input.strafe;
  let mz = -Math.cos(yaw) * input.forward - Math.sin(yaw) * input.strafe;
  const length = Math.hypot(mx, mz);
  if (length > 1) {
    mx /= length;
    mz /= length;
  }
  const step = WALK * speed * dt;

  let x = w.x + mx * step;
  for (const box of colliders) {
    if (within(x, w.z, box, radius)) x = mx > 0 ? box.x0 - radius : box.x1 + radius;
  }
  let z = w.z + mz * step;
  for (const box of colliders) {
    if (within(x, z, box, radius)) z = mz > 0 ? box.z0 - radius : box.z1 + radius;
  }
  x = clamp(x, bounds.x0 + radius, bounds.x1 - radius);
  z = clamp(z, bounds.z0 + radius, bounds.z1 - radius);
  return { x, z, yaw, pitch };
}

/**
 * What a click or a tap does while the mouse is not captured. A mouse that can be captured is captured
 * first, and nothing is used: the object just closed sits under the cursor, at the centre, and a click to
 * go on walking must not open it again. A mouse that cannot be captured uses the centre of the view, like E.
 * A finger or a pen uses what it touched.
 */
export function clickAction(input: { pointer: string; canLock: boolean }): "capture" | "use-centre" | "use-pointer" {
  if (input.pointer !== "mouse") return "use-pointer";
  return input.canLock ? "capture" : "use-centre";
}
