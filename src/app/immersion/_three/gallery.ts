// The « Galerie haute » in the rotunda (docs/MUSEUM_SPEC.md §14): the balcony
// and its parapet, the two curved flights of stairs with lit steps, and the
// three doors on the balcony that lead to the games' rooms.
// The numbers (sizes, where one can walk) live in gallery-plan.ts.

import * as THREE from "three";
import { copies, tube, V } from "./kit";
import { GALLERY, GALLERY_ROOMS, RISE, STAIRS_ANGLE, stepArc } from "./gallery-plan";
import { R } from "./plan";
import { band } from "./podium";
import { portalTexture, signTexture } from "./textures";
import type { Target } from "./world";

export type Gallery = {
  group: THREE.Group;
  /** The doors on the balcony, as things the visitor can point at (only from upstairs). */
  interactables: THREE.Object3D[];
  /** `glow` is 0 normally and 1 when the portal lights up the architecture. */
  tick(time: number, glow: number): void;
};

/** Accent colour of each room, for the light at the end of its passage. */
export const GALLERY_TINTS: Record<string, { tint: string; accent: number }> = {
  "galerie-archives": { tint: "#c2414b", accent: 0xff5a5f },
  "galerie-table": { tint: "#7c3aed", accent: 0xf5d27a },
  "galerie-mur": { tint: "#c0703a", accent: 0xffb27a },
};

const { floor: FLOOR, slab: SLAB, inner: INNER, parapet: PARAPET, parapetHeight: PARAPET_H, doorW: DOOR_W, doorH: DOOR_H, lane: LANE } = GALLERY;

export function buildGallery(highQuality: boolean): Gallery {
  const group = new THREE.Group();
  const interactables: THREE.Object3D[] = [];
  const shadow = <T extends THREE.Mesh>(mesh: T) => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };
  const stone = new THREE.MeshStandardMaterial({ color: 0xc9c6bd, roughness: 0.7, emissive: 0xaab4ff, emissiveIntensity: 0 });
  const paving = new THREE.MeshStandardMaterial({ color: 0x3b3d4f, roughness: 0.35, metalness: 0.15 });
  const steps = new THREE.MeshStandardMaterial({ color: 0xb9b5ab, roughness: 0.62 });
  const treadStone = new THREE.MeshStandardMaterial({ color: 0xe8e4da, roughness: 0.22, metalness: 0.04 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xc9a45c, roughness: 0.28, metalness: 1 });
  const strip = new THREE.MeshBasicMaterial({ color: 0xffd9a0, toneMapped: false, fog: false });
  const gap = GALLERY.span; // the balcony stops where the stairs arrive, on both sides of +z

  // ---- The balcony: its floor, the parapet along its edge, a brass handrail ----------
  const slab = shadow(new THREE.Mesh(band(INNER, R - 0.03, FLOOR - SLAB, FLOOR, gap), paving));
  const parapet = shadow(new THREE.Mesh(band(INNER, INNER + PARAPET, FLOOR - SLAB - 0.08, FLOOR + PARAPET_H, gap), stone));
  const rail = new THREE.Mesh(band(INNER - 0.035, INNER + PARAPET + 0.035, FLOOR + PARAPET_H, FLOOR + PARAPET_H + 0.06, gap), brass);
  // A warm line of light under the edge of the balcony, as under the podium's steps.
  const underline = new THREE.Mesh(band(INNER - 0.012, INNER + 0.01, FLOOR - SLAB - 0.11, FLOOR - SLAB - 0.09, gap), strip);
  group.add(slab, parapet, rail, underline);

  // ---- The two flights of stairs -----------------------------------------------------
  // One step = a slice of ring between the parapet and the wall; every step is a copy of the same shape.
  const slice = (angle: number) => {
    const profile = [
      [INNER, 0],
      [R - 0.03, 0],
      [R - 0.03, 1],
      [INNER, 1],
      [INNER, 0],
    ].map(([r, y]) => new THREE.Vector2(r, y));
    return new THREE.LatheGeometry(profile, Math.max(2, Math.ceil(angle / 0.02)), 0, angle);
  };
  const list: { index: number; from: number; to: number; side: -1 | 1 }[] = [];
  for (const side of [-1, 1] as const) {
    for (let index = side < 0 ? 1 : 2; index <= GALLERY.steps; index += 1) {
      const [from, to] = stepArc(index, side);
      // The bottom step is shared by both flights: listed once, across the whole foot.
      if (index === 1) list.push({ index, from: STAIRS_ANGLE - GALLERY.foot, to: STAIRS_ANGLE + GALLERY.foot, side });
      else list.push({ index, from, to, side });
    }
  }
  // A lathe slice covers the directions [π/2 - angle, π/2] when not turned; turning it by ψ moves it by -ψ.
  const turn = (to: number) => Math.PI / 2 - to;
  const geometries = new Map<number, THREE.LatheGeometry>();
  const shapeOf = (angle: number) => {
    const key = Math.round(angle * 1e5);
    if (!geometries.has(key)) geometries.set(key, slice(angle));
    return geometries.get(key)!;
  };
  // The shared bottom step is twice as wide as the others: it gets its own shape.
  for (const wide of [true, false]) {
    const picked = list.filter((s) => (s.index === 1) === wide);
    const shape = shapeOf(picked[0].to - picked[0].from);
    shadow(
      copies(group, shape, steps, picked.length, (i, o) => {
        const s = picked[i];
        o.rotation.y = turn(s.to);
        o.scale.set(1, s.index * RISE - 0.04, 1);
      }),
    );
    shadow(
      copies(group, shape, treadStone, picked.length, (i, o) => {
        const s = picked[i];
        o.rotation.y = turn(s.to);
        o.position.y = s.index * RISE - 0.04;
        o.scale.set(1, 0.04, 1);
      }),
    );
  }
  // The parapet climbs with the stairs from the second step, its top following each step.
  const climbing = list.filter((s) => s.index >= 2);
  const parapetSlice = (() => {
    const profile = [
      [INNER, 0],
      [INNER + PARAPET, 0],
      [INNER + PARAPET, 1],
      [INNER, 1],
      [INNER, 0],
    ].map(([r, y]) => new THREE.Vector2(r, y));
    return new THREE.LatheGeometry(profile, 2, 0, climbing[0].to - climbing[0].from);
  })();
  shadow(
    copies(group, parapetSlice, stone, climbing.length, (i, o) => {
      const s = climbing[i];
      o.rotation.y = turn(s.to);
      o.scale.set(1, s.index * RISE + PARAPET_H, 1);
    }),
  );
  // A line of light under every nosing: at the low edge of each step.
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const middle = (INNER + PARAPET + R) / 2;
  copies(group, unit, strip, climbing.length, (i, o) => {
    const s = climbing[i];
    const edge = s.side > 0 ? s.from : s.to;
    o.position.set(Math.cos(edge) * middle, s.index * RISE - 0.055, Math.sin(edge) * middle);
    o.rotation.y = -edge;
    o.scale.set(R - INNER - PARAPET - 0.2, 0.016, 0.03);
  });
  // The handrail on the parapet, a smooth slope from the second step to the balcony.
  const railRadius = INNER + PARAPET / 2;
  for (const side of [-1, 1] as const) {
    const points: THREE.Vector3[] = [];
    for (let index = 2; index <= GALLERY.steps; index += 1) {
      const [from, to] = stepArc(index, side);
      const angle = (from + to) / 2;
      points.push(V(Math.cos(angle) * railRadius, index * RISE + PARAPET_H + 0.04, Math.sin(angle) * railRadius));
    }
    const end = STAIRS_ANGLE + side * (GALLERY.span + 0.02);
    points.push(V(Math.cos(end) * railRadius, FLOOR + PARAPET_H + 0.04, Math.sin(end) * railRadius));
    tube(group, points, 0.035, brass, false, 8);
  }

  // ---- The three doors on the balcony --------------------------------------------------
  const frame = new THREE.MeshStandardMaterial({ color: 0x9a8250, roughness: 0.36, metalness: 0.9 });
  const passage = new THREE.MeshStandardMaterial({ color: 0x1c1e30, roughness: 0.9 });
  for (const room of GALLERY_ROOMS) {
    const dx = Math.cos(room.angle);
    const dz = Math.sin(room.angle);
    const colours = GALLERY_TINTS[room.slug];
    const g = new THREE.Group();
    g.rotation.y = Math.atan2(-dx, -dz); // the passage runs along local -z
    g.position.y = FLOOR;
    const mid = -(R + LANE / 2 - 0.2);
    const lane = new THREE.Mesh(new THREE.PlaneGeometry(DOOR_W + 0.4, LANE), paving);
    lane.rotation.x = -Math.PI / 2;
    lane.position.set(0, 0.006, mid);
    const top = new THREE.Mesh(new THREE.PlaneGeometry(DOOR_W + 0.4, LANE), passage);
    top.rotation.x = Math.PI / 2;
    top.position.set(0, DOOR_H, mid);
    g.add(lane, top);
    for (const side of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.2, DOOR_H, LANE), passage);
      wall.position.set(side * (DOOR_W / 2 + 0.1), DOOR_H / 2, mid);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, DOOR_H + 0.28, 0.5), frame);
      post.position.set(side * (DOOR_W / 2 + 0.14), (DOOR_H + 0.28) / 2, -(R - 0.2));
      g.add(wall, post);
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(DOOR_W + 0.84, 0.28, 0.5), frame);
    lintel.position.set(0, DOOR_H + 0.14, -(R - 0.2));
    const glowing = new THREE.Mesh(new THREE.PlaneGeometry(DOOR_W, DOOR_H), new THREE.MeshBasicMaterial({ map: portalTexture(true, colours.tint), fog: false }));
    glowing.position.set(0, DOOR_H / 2, -(R + LANE - 0.3));
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 1),
      new THREE.MeshBasicMaterial({ map: signTexture(room.name, room.game), transparent: true, toneMapped: false, fog: false }),
    );
    sign.position.set(0, DOOR_H + 0.95, -(R - 0.08));
    g.add(lintel, glowing, sign);
    const target: Target = { kind: "door", slug: room.slug, name: room.name, open: true };
    const proxy = new THREE.Mesh(new THREE.PlaneGeometry(DOOR_W, DOOR_H), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    proxy.userData.target = target;
    proxy.userData.upstairs = true;
    proxy.position.set(0, DOOR_H / 2, -(R - 0.3));
    g.add(proxy);
    interactables.push(proxy);
    if (highQuality) {
      const light = new THREE.PointLight(colours.accent, 14, 7, 2);
      light.position.set(0, 2, -(R + 1));
      g.add(light);
    }
    group.add(g);
  }

  return {
    group,
    interactables,
    tick(time, glow) {
      // The steps' lines of light breathe slowly, like the podium's; brighter while the portal is open.
      strip.color.setHex(0xffd9a0).multiplyScalar(0.8 + 0.12 * Math.sin(time * 0.9) + 0.3 * glow);
      stone.emissiveIntensity = 0.3 * glow;
    },
  };
}
