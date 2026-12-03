// The podium in the middle of the rotunda: a round marble platform under the
// oculus, a flight of stairs with lit steps, side walls with brass handrails,
// lamp columns at the foot and a stone balustrade all around the top.
// The numbers (sizes, where one can walk) live in plan.ts.

import * as THREE from "three";
import { copies, rod, slab, V } from "./kit";
import { PODIUM, STAIR_FOOT } from "./plan";
import { glowTexture, marbleTexture, podiumTexture } from "./textures";

export type Podium = {
  group: THREE.Group;
  /** `glow` is 0 normally and 1 when the portal lights up the architecture. */
  tick(time: number, glow: number): void;
};

const { radius: RADIUS, height: TOP, rise: RISE, tread: TREAD, stairHalf: HALF, rail: RAIL, cheek: CHEEK } = PODIUM;
const RAIL_H = 0.98; // height of the balustrade above the platform

/** A ring (or part of one) with a rectangular section, lying flat. The gap, if any, is centred on +z. */
export function band(inner: number, outer: number, y0: number, y1: number, gap = 0) {
  const profile = [
    [inner, y0],
    [outer, y0],
    [outer, y1],
    [inner, y1],
    [inner, y0],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  return new THREE.LatheGeometry(profile, 96, gap, Math.PI * 2 - gap * 2);
}

export function buildPodium(doorAngles: number[], highQuality: boolean): Podium {
  const group = new THREE.Group();
  const shadow = <T extends THREE.Mesh>(mesh: T, cast = true) => {
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    return mesh;
  };
  const marbleMap = marbleTexture();
  const mapped = (repeatX: number, repeatY: number) => {
    const map = marbleMap.clone();
    map.repeat.set(repeatX, repeatY);
    map.needsUpdate = true; // a copy of a canvas texture is not sent to the graphics card until told so
    return map;
  };
  const marble = new THREE.MeshStandardMaterial({ color: 0xffffff, map: mapped(2.4, 0.3), roughness: 0.18, metalness: 0.04 });
  const drumStone = new THREE.MeshStandardMaterial({ color: 0xcdc8be, map: mapped(9, 0.6), roughness: 0.34, metalness: 0.02 });
  const stone = new THREE.MeshStandardMaterial({ color: 0xb9b5ab, roughness: 0.62 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xc9a45c, roughness: 0.28, metalness: 1 });
  const strip = new THREE.MeshBasicMaterial({ color: 0xffd9a0, toneMapped: false, fog: false });

  // ---- The drum and its top ------------------------------------------------
  const profile = [
    [RADIUS + 0.16, 0],
    [RADIUS + 0.16, 0.14],
    [RADIUS + 0.07, 0.22],
    [RADIUS + 0.05, TOP - 0.24],
    [RADIUS + 0.12, TOP - 0.17],
    [RADIUS + 0.12, TOP],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  group.add(shadow(new THREE.Mesh(new THREE.LatheGeometry(profile, 96), drumStone)));
  const top = new THREE.Mesh(
    new THREE.CircleGeometry(RADIUS + 0.12, 96),
    new THREE.MeshStandardMaterial({ color: 0xffffff, map: podiumTexture(doorAngles), roughness: 0.2, metalness: 0.05 }),
  );
  top.rotation.x = -Math.PI / 2;
  top.position.y = TOP + 0.002;
  top.receiveShadow = true;
  group.add(top);
  // A thin line of light where the drum meets the rotunda's floor.
  const skirt = new THREE.Mesh(band(RADIUS + 0.16, RADIUS + 0.19, 0.015, 0.04), strip);
  group.add(skirt);

  // ---- The stairs ----------------------------------------------------------
  // The landing fills the gap between the round platform and the straight first step.
  const landing = shadow(new THREE.Mesh(new THREE.BoxGeometry(HALF * 2, TOP, 0.9), marble));
  landing.position.set(0, TOP / 2, RADIUS - 0.45);
  group.add(landing);
  const below = PODIUM.steps - 1; // steps under the platform
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const heightOf = (index: number) => TOP - (index + 1) * RISE;
  const bodies = copies(group, unit, stone, below, (index, o) => {
    const height = heightOf(index) - 0.04;
    o.position.set(0, height / 2, RADIUS + (index + 0.5) * TREAD);
    o.scale.set(HALF * 2, height, TREAD);
  });
  // The tread: a polished slab that overhangs the riser by three centimetres.
  const treads = copies(group, unit, marble, below, (index, o) => {
    o.position.set(0, heightOf(index) - 0.02, RADIUS + (index + 0.5) * TREAD + 0.015);
    o.scale.set(HALF * 2, 0.04, TREAD + 0.03);
  });
  for (const mesh of [bodies, treads]) shadow(mesh);
  // A warm line of light tucked under every nosing, the landing's included.
  copies(group, unit, strip, below + 1, (index, o) => {
    o.position.set(0, TOP - index * RISE - 0.055, RADIUS + index * TREAD + 0.02);
    o.scale.set(HALF * 2 - 0.3, 0.016, 0.016);
  });

  // ---- Side walls, handrails and lamp columns -----------------------------------
  const wallEnd = STAIR_FOOT + 0.05;
  const slope = RISE / TREAD;
  const wallTop = (z: number) => TOP + 0.5 - Math.max(0, z - RADIUS) * slope;
  const lampGlow = new THREE.SpriteMaterial({
    map: glowTexture("255,214,160"),
    transparent: true,
    opacity: 0.6,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
  const lampGlass = new THREE.MeshBasicMaterial({ color: 0xffe2b4, toneMapped: false, fog: false });
  const lamp = (x: number, y: number, z: number, size: number) => {
    const globe = new THREE.Mesh(new THREE.SphereGeometry(size, 24, 16), lampGlass);
    globe.position.set(x, y, z);
    const halo = new THREE.Sprite(lampGlow);
    halo.scale.setScalar(size * 9);
    halo.position.copy(globe.position);
    group.add(globe, halo);
  };
  const columnProfile = [
    [0.19, 0],
    [0.19, 0.06],
    [0.15, 0.1],
    [0.165, 0.16],
    [0.13, 0.22],
    [0.135, 0.6],
    [0.11, 0.98],
    [0.13, 1.02],
    [0.1, 1.06],
    [0.17, 1.14],
    [0.17, 1.18],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const columnGeometry = new THREE.LatheGeometry(columnProfile, 28);
  for (const side of [-1, 1]) {
    const x = side * (HALF + CHEEK / 2);
    // The wall follows the slope of the stairs, then runs level along the landing.
    const wall = slab(
      group,
      [
        [RADIUS - 0.55, 0],
        [wallEnd, 0],
        [wallEnd, wallTop(wallEnd)],
        [RADIUS, wallTop(RADIUS)],
        [RADIUS - 0.55, wallTop(RADIUS)],
      ],
      CHEEK,
      drumStone,
      x,
      0,
      0,
    );
    wall.rotation.y = -Math.PI / 2; // the outline was drawn as [z, y]
    wall.receiveShadow = true;
    // Brass handrail on short posts.
    const lift = 0.3;
    const from = V(x, wallTop(RADIUS) + lift, RADIUS - 0.4);
    const bend = V(x, wallTop(RADIUS) + lift, RADIUS);
    const to = V(x, wallTop(wallEnd) + lift, wallEnd - 0.12);
    rod(group, from, bend, 0.035, brass, 12);
    rod(group, bend, to, 0.035, brass, 12);
    for (const z of [RADIUS - 0.3, RADIUS + 0.55, RADIUS + 1.3, RADIUS + 2.0]) {
      rod(group, V(x, wallTop(z) - 0.02, z), V(x, wallTop(z) + lift, z), 0.018, brass, 8);
    }
    // At the foot: a turned column carrying a lamp.
    const base = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.46), drumStone));
    base.position.set(x, 0.17, wallEnd + 0.2);
    const column = shadow(new THREE.Mesh(columnGeometry, marble));
    column.position.set(x, 0.34, wallEnd + 0.2);
    const cap = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.06, 0.4), drumStone));
    cap.position.set(x, 0.34 + 1.21, wallEnd + 0.2);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.05, 0.1, 20), brass);
    cup.position.set(x, 0.34 + 1.29, wallEnd + 0.2);
    group.add(base, column, cap, cup);
    lamp(x, 0.34 + 1.5, wallEnd + 0.2, 0.17);
    // At the top: the post where the balustrade ends.
    const post = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.34, RAIL_H + 0.12, 0.34), drumStone));
    post.position.set(x, TOP + (RAIL_H + 0.12) / 2, RADIUS - 0.72);
    const postCap = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.42), marble);
    postCap.position.set(x, TOP + RAIL_H + 0.15, RADIUS - 0.72);
    group.add(post, postCap);
    lamp(x, TOP + RAIL_H + 0.3, RADIUS - 0.72, 0.1);
  }

  // ---- The balustrade ------------------------------------------------------
  const gap = Math.asin((HALF + CHEEK) / RAIL) + 0.02;
  group.add(shadow(new THREE.Mesh(band(RAIL - 0.12, RAIL + 0.12, TOP, TOP + 0.09, gap), drumStone), false));
  group.add(shadow(new THREE.Mesh(band(RAIL - 0.13, RAIL + 0.13, TOP + RAIL_H - 0.1, TOP + RAIL_H, gap), marble)));
  group.add(new THREE.Mesh(band(RAIL - 0.035, RAIL + 0.035, TOP + RAIL_H, TOP + RAIL_H + 0.012, gap), brass));
  const balusterProfile = [
    [0.07, 0],
    [0.07, 0.05],
    [0.04, 0.1],
    [0.078, 0.3],
    [0.06, 0.44],
    [0.034, 0.6],
    [0.05, 0.7],
    [0.07, 0.75],
    [0.07, 0.79],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const arc = Math.PI * 2 - gap * 2;
  const count = Math.round((arc * RAIL) / (highQuality ? 0.3 : 0.5));
  const balusters = copies(group, new THREE.LatheGeometry(balusterProfile, highQuality ? 12 : 8), marble, count, (index, o) => {
    const angle = gap + ((index + 0.5) / count) * arc; // measured from +z, like the bands
    o.position.set(Math.sin(angle) * RAIL, TOP + 0.09, Math.cos(angle) * RAIL);
  });
  balusters.castShadow = true;

  // ---- Light ---------------------------------------------------------------
  // Daylight from the oculus pools on the platform; one warm light fills the stairs.
  const pool = new THREE.Mesh(
    new THREE.CircleGeometry(RADIUS - 0.4, 48),
    new THREE.MeshBasicMaterial({
      map: glowTexture("214,226,255"),
      transparent: true,
      opacity: 0.2,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
  );
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = TOP + 0.012;
  group.add(pool);
  const fill = new THREE.PointLight(0xffdcae, 22, 8.5, 2);
  fill.position.set(0, 2.5, STAIR_FOOT - 0.4);
  group.add(fill);

  return {
    group,
    tick(time, glow) {
      const breath = 0.94 + 0.06 * Math.sin(time * 1.1);
      strip.color.setRGB(1, 0.85, 0.63).multiplyScalar((0.85 + 0.55 * glow) * breath);
      lampGlow.opacity = (0.55 + 0.3 * glow) * breath;
      fill.intensity = 22 + 26 * glow;
    },
  };
}
