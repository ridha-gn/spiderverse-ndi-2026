import * as THREE from "three";

/**
 * Plans how dice are thrown into a tray so that they stop on the faces the server already chose.
 * Pure maths on three's Vector3 / Quaternion: no meshes, no DOM. The randomness below is only the
 * look of the throw (spots, spins); the faces always come from the caller.
 */

export type DieFace = 1 | 2 | 3 | 4 | 5 | 6;

/** Which way each face points on the die (opposite faces add to 7). */
export const FACE_NORMALS: Record<DieFace, [number, number, number]> = {
  1: [0, 1, 0],
  6: [0, -1, 0],
  2: [1, 0, 0],
  5: [-1, 0, 0],
  3: [0, 0, 1],
  4: [0, 0, -1],
};

/** The tray's inside, in the table's local frame; the visitor stands at +z. */
export type Tray = { x0: number; x1: number; z0: number; z1: number; floor: number };

export const THROW_SECONDS = 1.6;

const UP = new THREE.Vector3(0, 1, 0);
const TWO_PI = Math.PI * 2;

// Timeline, as fractions of THROW_SECONDS.
const BOUNCES_END = 0.8; // the last hop has landed
const SPIN_END = 0.85; // the spin has stopped; only the small wobble is left
const BOUNCE_HEIGHTS = [0.22, 0.08, 0.03]; // metres, each hop lower than the last
const BOUNCE_SHARES = [0.4, 0.35, 0.25]; // share of the bouncing time taken by each hop
const START_LIFT = 0.05; // how far above its rest height the die starts
const WOBBLE_RADIANS = 0.07; // about 4 degrees
/** How far a die's centre ends from the front wall's limit, in die sizes: clear of the wall, in the camera's sight. */
const FRONT_CLEAR = 1.5;

/** The die's pose when it lies on the floor with `face` up, turned `yaw` about the vertical. */
export function restingQuaternion(face: DieFace, yaw: number): THREE.Quaternion {
  const upright = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(...FACE_NORMALS[face]), UP);
  return new THREE.Quaternion().setFromAxisAngle(UP, yaw).multiply(upright);
}

/** Everything one die needs to be placed at any time; callers treat it as opaque. */
export type DieThrow = {
  start: THREE.Vector3;
  end: THREE.Vector3;
  /** Where the straight path would go if the walls did not fold it back (see `fold`). */
  aimX: number;
  aimZ: number;
  loX: number;
  hiX: number;
  loZ: number;
  hiZ: number;
  final: THREE.Quaternion;
  spinAxis: THREE.Vector3;
  turns: number;
  wobbleAxis: THREE.Vector3;
};

/** Small seeded generator (mulberry32): the same seed always gives the same throw. */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One plan per face. Each die gets its own lane in x, so two dice end apart and keep to their side. */
export function planThrow(faces: readonly DieFace[], tray: Tray, size: number, seed: number): DieThrow[] {
  const rand = seeded(seed);
  const between = (a: number, b: number) => a + (b - a) * rand();
  const half = size / 2;
  // The die's centre stays inside the tray shrunk by half a die.
  const loX = tray.x0 + half;
  const hiX = tray.x1 - half;
  const loZ = tray.z0 + half;
  const hiZ = tray.z1 - half;
  const lane = (hiX - loX) / faces.length;
  const rest = tray.floor + half;

  return faces.map((face, i) => {
    // The lane, minus a margin on the inner sides so that neighbours are more than 1.3 sizes apart.
    const margin = size * 0.7;
    const laneLo = loX + i * lane + (i > 0 ? margin : 0);
    const laneHi = loX + (i + 1) * lane - (i < faces.length - 1 ? margin : 0);
    const endX = between(laneLo, laneHi);
    // The die ends in the back part of the tray: by the front wall (the visitor's side, +z), the wall would hide all
    // but its top from the camera, which looks down only a little.
    const endZ = between(loZ, Math.max(loZ, hiZ - FRONT_CLEAR * size));
    const startX = (laneLo + laneHi) / 2;
    const startZ = hiZ - between(0, size * 0.5); // above the visitor's edge

    // The throw runs toward the far wall and is folded back off it, so the path never leaves the tray.
    // Alone, a die may also hit a side wall.
    const bounceOffSide = faces.length === 1 && rand() < 0.5;
    const aimX = bounceOffSide ? 2 * (endX < (loX + hiX) / 2 ? loX : hiX) - endX : endX;
    const aimZ = 2 * loZ - endZ;

    const yaw = between(0, TWO_PI);
    const axis = new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5);
    if (axis.lengthSq() < 1e-6) axis.set(1, 0, 0);
    const wobbleAngle = between(0, TWO_PI);
    return {
      start: new THREE.Vector3(startX, rest + START_LIFT, startZ),
      end: new THREE.Vector3(endX, rest, endZ),
      aimX,
      aimZ,
      loX,
      hiX,
      loZ,
      hiZ,
      final: restingQuaternion(face, yaw),
      spinAxis: axis.normalize(),
      turns: between(2, 4),
      wobbleAxis: new THREE.Vector3(Math.cos(wobbleAngle), 0, Math.sin(wobbleAngle)),
    };
  });
}

/** Folds a coordinate back inside [lo, hi] as if it bounced off the walls. */
function fold(v: number, lo: number, hi: number): number {
  if (v < lo) v = 2 * lo - v;
  if (v > hi) v = 2 * hi - v;
  return Math.min(hi, Math.max(lo, v));
}

const easeOutCubic = (x: number) => 1 - (1 - x) ** 3;

/** Height above rest: a lift at the start, then hops that get lower. */
function heightAbove(t: number, plan: DieThrow): number {
  const bouncing = BOUNCES_END * THROW_SECONDS;
  if (t >= bouncing) return 0;
  let from = 0;
  for (let k = 0; k < BOUNCE_HEIGHTS.length; k++) {
    const to = from + BOUNCE_SHARES[k] * bouncing;
    if (t < to) {
      const arc = BOUNCE_HEIGHTS[k] * Math.sin((Math.PI * (t - from)) / (to - from));
      // Only the first hop begins above the floor: the lift melts away over it.
      const lift = k === 0 ? (plan.start.y - plan.end.y) * (1 - (t - from) / (to - from)) : 0;
      return arc + lift;
    }
    from = to;
  }
  return 0;
}

const spin = new THREE.Quaternion();
const wobble = new THREE.Quaternion();

/** Places a die at time `t` (seconds). Returns true once it has settled. */
export function poseAt(
  plan: DieThrow,
  t: number,
  out: { position: THREE.Vector3; quaternion: THREE.Quaternion },
): boolean {
  if (t >= THROW_SECONDS) {
    out.position.copy(plan.end);
    out.quaternion.copy(plan.final);
    return true;
  }
  t = Math.max(0, t);
  const progress = easeOutCubic(t / THROW_SECONDS);
  out.position.set(
    fold(plan.start.x + (plan.aimX - plan.start.x) * progress, plan.loX, plan.hiX),
    plan.end.y + heightAbove(t, plan),
    fold(plan.start.z + (plan.aimZ - plan.start.z) * progress, plan.loZ, plan.hiZ),
  );

  // Turning about a fixed axis, slowing down to the final pose.
  const spinning = 1 - easeOutCubic(Math.min(1, t / (SPIN_END * THROW_SECONDS)));
  spin.setFromAxisAngle(plan.spinAxis, plan.turns * TWO_PI * spinning);
  out.quaternion.copy(plan.final).multiply(spin);

  // Then a small damped rocking, exactly zero at the end.
  const settling = (t - SPIN_END * THROW_SECONDS) / ((1 - SPIN_END) * THROW_SECONDS);
  if (settling > 0) {
    wobble.setFromAxisAngle(plan.wobbleAxis, WOBBLE_RADIANS * Math.sin(settling * TWO_PI) * (1 - settling));
    out.quaternion.premultiply(wobble);
  }
  return false;
}
