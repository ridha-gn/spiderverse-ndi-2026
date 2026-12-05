// The hatch between « Le couloir sombre » and the room of « Le Mur de l'Oubli » (couloir-plan.ts): a square steel
// lid in a frame, with a keyhole. Seen from above it lies in the Mur room's floor; seen from below it is in the
// ceiling of the corridor's landing. Its lid opens upwards, on a hinge along its far side (towards -z), and stays
// open for the visit. The same build for both sides; only what is seen through the open hole differs.

import * as THREE from "three";
import { HATCH_HOLE } from "./couloir-plan";
import type { Collider, Target } from "./world";

export type Hatch = {
  group: THREE.Group;
  /** The invisible box pointed at to try the hatch. */
  proxy: THREE.Mesh;
  /** On the floor side: the open hole cannot be walked over (a circle, of no size while the hatch is closed). */
  collider: Collider & { r: number };
  /** Open or closed; `animate`: the lid swings up (otherwise, and with reduced motion, it is open at once). */
  setOpen(open: boolean, animate: boolean): void;
  /** Where the sound of the lid comes from. */
  centre: THREE.Vector3;
  tick(dt: number): void;
};

/** How far the lid swings, past upright (radians), and how long it takes. */
const OPEN_ANGLE = -1.85;
const OPEN_SECONDS = 1.4;
const NOWHERE = -1;

const std = (color: number, roughness: number, metalness = 0, extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });

function box(parent: THREE.Object3D, w: number, h: number, d: number, material: THREE.Material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

/**
 * `side`: "floor" (in the Mur room's floor, seen from above) or "ceiling" (in the corridor's ceiling, seen from
 * below). `at`: the centre of the opening, in the area's coordinates; `size`: the side of the square opening.
 */
export function buildHatch(options: { side: "floor" | "ceiling"; at: { x: number; y: number; z: number }; size: number; target: Target; reducedMotion: boolean }): Hatch {
  const { side, at, size, target, reducedMotion } = options;
  const group = new THREE.Group();
  group.position.set(at.x, at.y, at.z);
  // Up is +y from the floor; from the ceiling, the room's side is below (-y): `up` flips what faces the visitor.
  const up = side === "floor" ? 1 : -1;
  const steel = std(0x3b4048, 0.45, 0.8);
  const dark = std(0x23262c, 0.55, 0.7);
  const brass = std(0xb08d4a, 0.32, 0.9);
  const half = size / 2;

  // The frame around the opening, flush with the floor (or the ceiling).
  const rim = 0.09;
  for (const sign of [-1, 1]) {
    box(group, size + rim * 2, 0.03, rim, steel, 0, up * 0.012, sign * (half + rim / 2));
    box(group, rim, 0.03, size, steel, sign * (half + rim / 2), up * 0.012, 0);
  }

  // Through the open hole: the dark shaft and the way down (from above), or the warm room above (from below).
  const shaft = new THREE.Group();
  shaft.visible = false;
  group.add(shaft);
  const depth = 0.7;
  const wallMat = std(0x2a2826, 0.9);
  if (side === "ceiling") {
    for (const sign of [-1, 1]) {
      box(shaft, size, depth, 0.04, wallMat, 0, depth / 2, sign * (half - 0.02));
      box(shaft, 0.04, depth, size, wallMat, sign * (half - 0.02), depth / 2, 0);
    }
  }
  // From below, the warm light of the room above. From above, the room's floor is one solid box: the hole is a
  // black opening drawn just over it, with the top of the ladder that goes down standing out of it.
  const beyond = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size),
    new THREE.MeshBasicMaterial({ color: side === "floor" ? 0x010101 : 0x7a5440 }),
  );
  beyond.rotation.x = up > 0 ? -Math.PI / 2 : Math.PI / 2;
  beyond.position.y = side === "floor" ? 0.006 : depth;
  shaft.add(beyond);
  if (side === "floor") {
    for (const sign of [-1, 1]) {
      box(shaft, 0.04, 0.45, 0.04, brass, sign * 0.22, 0.225, -half + 0.12);
      box(shaft, 0.04, 0.04, 0.16, brass, sign * 0.22, 0.45, -half + 0.2);
    }
    box(shaft, 0.44, 0.03, 0.03, brass, 0, 0.012, -half + 0.12);
  }

  // The lid, on its hinge along the far side: a steel plate, its diamond tread, a ring handle and the keyhole.
  const hinge = new THREE.Group();
  hinge.position.set(0, up * 0.02, -half);
  group.add(hinge);
  const lid = new THREE.Group();
  lid.position.z = half;
  hinge.add(lid);
  box(lid, size - 0.02, 0.04, size - 0.02, steel);
  const tread = dark;
  for (let i = -2; i <= 2; i += 1) {
    const bar = box(lid, size * 0.8, 0.012, 0.03, tread, 0, up * 0.025, i * (size / 6));
    bar.rotation.y = 0.5;
  }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.012, 8, 20), brass);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(0, up * 0.035, half - 0.16);
  lid.add(ring);
  const plate = box(lid, 0.12, 0.012, 0.16, brass, size * 0.28, up * 0.027, half - 0.18);
  const keyhole = box(plate, 0.018, 0.01, 0.05, std(0x050505, 1), 0, up * 0.004, 0);
  keyhole.castShadow = false;
  for (const x of [-half * 0.6, half * 0.6]) box(hinge, 0.14, 0.05, 0.05, dark, x, 0, 0);

  // What the visitor points at: a box over the opening.
  const proxy = new THREE.Mesh(new THREE.BoxGeometry(size + 0.3, 0.5, size + 0.3), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
  proxy.position.y = up * 0.2;
  proxy.userData.target = target;
  group.add(proxy);

  const collider: Hatch["collider"] = { x: at.x, z: at.z, r: NOWHERE };
  let open = false;
  let k = 0; // 0 closed, 1 open
  const show = () => {
    // Upwards on both sides: into the Mur room, from its floor or from the corridor below.
    hinge.rotation.x = OPEN_ANGLE * (k * k * (3 - 2 * k));
    shaft.visible = k > 0;
  };
  show();

  return {
    group,
    proxy,
    collider,
    centre: new THREE.Vector3(at.x, at.y, at.z),
    setOpen(next, animate) {
      open = next;
      if (!animate || reducedMotion) k = open ? 1 : 0;
      collider.r = open && side === "floor" ? HATCH_HOLE : NOWHERE;
      show();
    },
    tick(dt) {
      const goal = open ? 1 : 0;
      if (k === goal) return;
      k = THREE.MathUtils.clamp(k + Math.sign(goal - k) * (dt / OPEN_SECONDS), 0, 1);
      show();
    },
  };
}
