// The scenery that makes each exhibition room its own place (themes.ts): a
// spaceship for Espace, a clinic for Santé, a greenhouse for Planète, a data
// centre for Numérique, an agora for Société. Everything is drawn in code, most of
// it instanced (one draw call for many copies), and no piece adds a light: the
// rooms keep the lights they had. Where things stand is in room-decor-plan.ts,
// which the tests check against the display cases, the aisle and the quest.

import * as THREE from "three";
import { box, copies, cyl, mat, put } from "./kit";
import { ROOM_D, ROOM_H, ROOM_W } from "./plan";
import {
  BAYS,
  ESPACE,
  NUMERIQUE,
  PLANETE,
  PLANTER_Z,
  SANTE,
  SOCIETE,
  coversName,
  pillarsOn,
  racks,
} from "./room-decor-plan";
import { codeTexture, leavesTexture, mosaicTexture, portholeTexture, sunbeamTexture } from "./room-textures";
import { glowTexture } from "./textures";
import type { Theme } from "./themes";

const HALF_W = ROOM_W / 2;

export type RoomDecor = { tick(time: number, dt: number): void };

type Options = { highQuality: boolean; reducedMotion: boolean };

const still: RoomDecor = { tick() {} };

/** Lights that give no light: they glow, whatever the room's lighting. */
const shine = (color: number, opacity = 1) =>
  new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, toneMapped: false, fog: false });

export function buildRoomDecor(group: THREE.Group, theme: Theme, options: Options): RoomDecor {
  const decor = new THREE.Group();
  decor.name = `Décor ${theme.shape}`;
  group.add(decor);
  const build = { hull: espace, clinic: sante, greenhouse: planete, datacentre: numerique, agora: societe }[theme.shape];
  const animated = build(decor, theme, options);
  // Nothing here throws a shadow: the rooms' spotlights are for the exhibits.
  decor.traverse((child) => {
    if (child instanceof THREE.Mesh) child.castShadow = false;
  });
  return options.reducedMotion ? still : animated;
}

// ---------------------------------------------------------------------------
// Espace: inside a spaceship
// ---------------------------------------------------------------------------

function espace(g: THREE.Group, theme: Theme): RoomDecor {
  const hull = mat(0x343a5c, 0.42, 0.75);
  const { post, depth, curve } = ESPACE.rib;
  const postHeight = ROOM_H - curve;
  // The ribs: a post against each wall, a quarter circle, a beam under the ceiling.
  copies(g, new THREE.BoxGeometry(post, postHeight, depth), hull, ESPACE.ribs.length * 2, (i, o) => {
    const side = i % 2 === 0 ? -1 : 1;
    o.position.set(side * (HALF_W - post / 2), postHeight / 2, ESPACE.ribs[i >> 1]);
  });
  copies(g, new THREE.TorusGeometry(curve - post / 2, post / 2, 6, 14, Math.PI / 2), hull, ESPACE.ribs.length * 2, (i, o) => {
    const side = i % 2 === 0 ? -1 : 1;
    o.position.set(side * (HALF_W - curve), postHeight, ESPACE.ribs[i >> 1]);
    if (side < 0) o.rotation.y = Math.PI;
    o.scale.set(1, 1, depth / post);
  });
  copies(g, new THREE.BoxGeometry(ROOM_W - 2 * curve, post, depth), hull, ESPACE.ribs.length, (i, o) => {
    o.position.set(0, ROOM_H - post / 2, ESPACE.ribs[i]);
  });

  // Portholes behind the display cases: the Earth, a nebula, in turn.
  const views = [portholeTexture("earth"), portholeTexture("nebula")];
  const rim = mat(0x8890b8, 0.3, 0.9);
  const { y, r } = ESPACE.porthole;
  let n = 0;
  for (const z of PLANTER_Z.map((p) => p.z)) {
    for (const side of [-1, 1] as const) {
      if (side < 0 && coversName(z, r + 0.1)) continue;
      const window = put(g, new THREE.Mesh(new THREE.CircleGeometry(r, 40), new THREE.MeshBasicMaterial({ map: views[n % 2], fog: false })), side * (HALF_W - 0.02), y, z);
      window.rotation.y = -side * (Math.PI / 2);
      put(g, new THREE.Mesh(new THREE.TorusGeometry(r + 0.03, 0.055, 8, 40), rim), side * (HALF_W - 0.03), y, z).rotation.y = Math.PI / 2;
      n += 1;
    }
  }

  // Runway lights along the aisle: a pulse runs from the door to the souvenirs.
  const { x: rx, from, to, step } = ESPACE.runway;
  const count = Math.floor((from - to) / step) + 1;
  const lights = copies(g, new THREE.BoxGeometry(0.14, 0.025, 0.07), shine(0xffffff), count * 2, (i, o) => {
    o.position.set((i % 2 === 0 ? -1 : 1) * rx, 0.013, from - (i >> 1) * step);
  });
  const dim = new THREE.Color(theme.accent).multiplyScalar(0.35);
  const bright = new THREE.Color(0xe8ecff);
  const colour = new THREE.Color();
  const paint = (time: number) => {
    const head = (time * 6) % (count + 8);
    for (let i = 0; i < count * 2; i += 1) {
      const k = i >> 1;
      const near = Math.max(0, 1 - Math.abs(k - head) / 2.5);
      lights.setColorAt(i, colour.copy(dim).lerp(bright, near));
    }
    if (lights.instanceColor) lights.instanceColor.needsUpdate = true;
  };
  paint(0);

  // A ringed planet turning high above the middle of the room.
  const P = ESPACE.planet;
  const planet = put(g, new THREE.Group(), P.x, P.y, P.z);
  planet.rotation.z = 0.38;
  const bands = document.createElement("canvas");
  bands.width = 8;
  bands.height = 128;
  const bg = bands.getContext("2d");
  if (bg) {
    ["#c9a477", "#e0c49a", "#a87850", "#e8d3b0", "#b88a5c", "#d6b285", "#9c6c48", "#e2c8a2"].forEach((c, i) => {
      bg.fillStyle = c;
      bg.fillRect(0, i * 16, 8, 16);
    });
  }
  const bandTexture = new THREE.CanvasTexture(bands);
  bandTexture.colorSpace = THREE.SRGBColorSpace;
  const globe = put(planet, new THREE.Mesh(new THREE.SphereGeometry(P.r, 40, 24), mat(0xffffff, 0.8, 0, { map: bandTexture, emissive: 0x2a1c10, emissiveIntensity: 0.6 })));
  const ring = put(planet, new THREE.Mesh(new THREE.RingGeometry(P.r * 1.3, P.ring, 64), shine(0xd8c6a4, 0.45)));
  ring.rotation.x = -Math.PI / 2;
  (ring.material as THREE.MeshBasicMaterial).side = THREE.DoubleSide;
  (ring.material as THREE.MeshBasicMaterial).depthWrite = false;

  return {
    tick(time) {
      paint(time);
      globe.rotation.y = time * 0.12;
    },
  };
}

// ---------------------------------------------------------------------------
// Santé: a bright clinic
// ---------------------------------------------------------------------------

function sante(g: THREE.Group, theme: Theme): RoomDecor {
  // Rounded coves where the long walls meet the ceiling.
  const cove = new THREE.CylinderGeometry(SANTE.cove, SANTE.cove, ROOM_D, 14, 1, true, Math.PI / 2, Math.PI / 2);
  const plaster = mat(0xe6f2f0, 0.85, 0, { side: THREE.DoubleSide });
  for (const side of [-1, 1]) {
    const mesh = put(g, new THREE.Mesh(cove, plaster), side * (HALF_W - SANTE.cove), ROOM_H - SANTE.cove, -ROOM_D / 2);
    mesh.rotation.x = Math.PI / 2;
    mesh.scale.x = side;
  }

  // The heartbeat line along both long walls: flat, a small bump, the spike, the slow wave.
  const { y, beat } = SANTE.heartbeat;
  const shape: [number, number][] = [
    [0, 0], [0.3, 0], [0.38, 0.04], [0.46, 0], [0.58, 0], [0.62, -0.05], [0.68, 0.3], [0.74, -0.12], [0.8, 0], [0.98, 0], [1.1, 0.07], [1.22, 0],
  ];
  const path: THREE.Vector2[] = []; // (along the wall: −z, height)
  for (let start = 1.2; start + beat <= ROOM_D - 0.3; start += beat) {
    for (const [a, h] of shape) path.push(new THREE.Vector2(start + a, y + h));
    path.push(new THREE.Vector2(start + beat, y));
  }
  const ribbon = (side: number) => {
    const positions: number[] = [];
    const half = 0.014;
    for (let i = 0; i < path.length - 1; i += 1) {
      const a = path[i];
      const b = path[i + 1];
      const x = side * (HALF_W - 0.012);
      positions.push(x, a.y - half, -a.x, x, a.y + half, -a.x, x, b.y + half, -b.x);
      positions.push(x, a.y - half, -a.x, x, b.y + half, -b.x, x, b.y - half, -b.x);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: 0x139c8c, side: THREE.DoubleSide, fog: false }));
    g.add(mesh);
  };
  ribbon(-1);
  ribbon(1);
  const lengths = [0];
  for (let i = 1; i < path.length; i += 1) lengths.push(lengths[i - 1] + path[i].distanceTo(path[i - 1]));
  const total = lengths[lengths.length - 1];
  const pointAt = (distance: number, out: THREE.Vector2) => {
    const d = ((distance % total) + total) % total;
    let i = 1;
    while (i < lengths.length - 1 && lengths[i] < d) i += 1;
    const k = (d - lengths[i - 1]) / Math.max(1e-6, lengths[i] - lengths[i - 1]);
    return out.copy(path[i - 1]).lerp(path[i], k);
  };
  const blips = [-1, 1].map((side) => {
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glowTexture(theme.glow), transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }),
    );
    sprite.scale.setScalar(0.32);
    g.add(sprite);
    return { sprite, side };
  });
  const at = new THREE.Vector2();
  const moveBlips = (time: number) => {
    for (const { sprite, side } of blips) {
      pointAt(time * 1.6 + (side > 0 ? total / 2 : 0), at);
      sprite.position.set(side * (HALF_W - 0.05), at.y, -at.x);
    }
  };
  moveBlips(0);

  // A double helix standing above the middle of the aisle, turning slowly on itself.
  const H = SANTE.helix;
  const helix = put(g, new THREE.Group(), H.x, H.y0, H.z);
  const length = H.y1 - H.y0;
  const beads = 44;
  const bead = new THREE.SphereGeometry(0.055, 12, 8);
  const strand = (offset: number, color: number) =>
    copies(helix, bead, mat(color, 0.35, 0.1, { emissive: color, emissiveIntensity: 0.35 }), beads, (i, o) => {
      const t = i / (beads - 1);
      const angle = t * H.turns * Math.PI * 2 + offset;
      o.position.set(H.r * Math.cos(angle), t * length, H.r * Math.sin(angle));
    });
  strand(0, 0x5eead4);
  strand(Math.PI, 0x9fb7ff);
  const rungs = 16;
  const baseColours = [0xf59e0b, 0xef4444, 0x22c55e, 0x3b82f6];
  const rung = new THREE.CylinderGeometry(0.018, 0.018, H.r, 6);
  rung.rotateZ(Math.PI / 2);
  for (const half of [0, 1]) {
    const mesh = copies(helix, rung, mat(0xffffff, 0.5), rungs, (i, o) => {
      const t = (i + 0.5) / rungs;
      const angle = t * H.turns * Math.PI * 2 + half * Math.PI;
      o.position.set((H.r / 2) * Math.cos(angle), t * length, (H.r / 2) * Math.sin(angle));
      o.rotation.y = -angle;
    });
    for (let i = 0; i < rungs; i += 1) mesh.setColorAt(i, new THREE.Color(baseColours[(i * 2 + half) % 4]));
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  return {
    tick(time) {
      moveBlips(time);
      helix.rotation.y = time * 0.25;
    },
  };
}

// ---------------------------------------------------------------------------
// Planète: a greenhouse
// ---------------------------------------------------------------------------

function planete(g: THREE.Group, _theme: Theme, { highQuality }: Options): RoomDecor {
  const leaves = leavesTexture();
  const moss = mat(0x1c3a20, 0.95);
  const leafMaterial = mat(0xffffff, 0.75, 0, { map: leaves, alphaTest: 0.45, side: THREE.DoubleSide });
  const { y0, y1, length } = PLANETE.living;
  const P = PLANETE.planter;
  const corten = mat(0x6b4127, 0.7, 0.35);
  const soil = mat(0x24170e, 1);
  const bushes: { x: number; y: number; z: number; s: number }[] = [];
  for (const { side, z } of PLANTER_Z) {
    // A living wall: moss behind, two layers of leaves.
    const x = side * (HALF_W - 0.02);
    put(g, new THREE.Mesh(new THREE.PlaneGeometry(length, y1 - y0), moss), x, (y0 + y1) / 2, z).rotation.y = -side * (Math.PI / 2);
    for (const layer of [0, 1]) {
      const geometry = new THREE.PlaneGeometry(length, y1 - y0);
      const uv = geometry.attributes.uv as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) * 2.3 + layer * 0.37 + z, uv.getY(i) * 1.75 + layer * 0.21);
      put(g, new THREE.Mesh(geometry, leafMaterial), side * (HALF_W - 0.05 - layer * 0.05), (y0 + y1) / 2, z).rotation.y = -side * (Math.PI / 2);
    }
    // The planter under it, with low plants.
    const px = side * (HALF_W - P.depth / 2);
    box(g, P.depth, P.height, P.length, corten, px, P.height / 2, z);
    box(g, P.depth - 0.06, 0.02, P.length - 0.06, soil, px, P.height - 0.03, z);
    for (let k = 0; k < 6; k += 1) bushes.push({ x: px + (Math.sin(k * 7.3 + z) * 0.12), y: P.height + 0.1, z: z - P.length / 2 + 0.18 + k * ((P.length - 0.36) / 5), s: 0.7 + 0.4 * Math.abs(Math.sin(k * 3.1 + z)) });
  }
  const greens = [0x2f7d3a, 0x3f9a46, 0x4caf50, 0x2a6b34];
  const bush = copies(g, new THREE.IcosahedronGeometry(0.19, 0), mat(0xffffff, 0.8, 0, { flatShading: true }), bushes.length, (i, o) => {
    const b = bushes[i];
    o.position.set(b.x, b.y, b.z);
    o.scale.setScalar(b.s);
    o.rotation.set(i, i * 1.7, 0);
  });
  for (let i = 0; i < bushes.length; i += 1) bush.setColorAt(i, new THREE.Color(greens[i % greens.length]));
  if (bush.instanceColor) bush.instanceColor.needsUpdate = true;

  // Vines from the beams of the glass roof.
  const vines: { x: number; z: number; drop: number }[] = [];
  for (const x of PLANETE.vines.x) {
    for (let z = -2.2; z > -21.5; z -= highQuality ? 0.9 : 1.6) {
      vines.push({ x: x + Math.sin(z * 3.7) * 0.05, z: z + Math.sin(z * 1.3) * 0.2, drop: 0.9 + Math.abs(Math.sin(z * 2.1 + x)) * (ROOM_H - 0.12 - PLANETE.vines.lowest - 0.9) });
    }
  }
  const stems = copies(g, new THREE.CylinderGeometry(0.008, 0.008, 1, 4), mat(0x2d4a22, 0.9), vines.length, (i, o) => {
    const v = vines[i];
    o.position.set(v.x, ROOM_H - 0.12 - v.drop / 2, v.z);
    o.scale.set(1, v.drop, 1);
  });
  stems.name = "lianes";
  const perVine = 9;
  const vineLeaf = new THREE.PlaneGeometry(0.11, 0.07);
  copies(g, vineLeaf, mat(0x3f9a46, 0.8, 0, { side: THREE.DoubleSide }), vines.length * perVine, (i, o) => {
    const v = vines[Math.floor(i / perVine)];
    const k = i % perVine;
    o.position.set(v.x + Math.sin(i) * 0.04, ROOM_H - 0.12 - ((k + 0.5) / perVine) * v.drop, v.z + Math.cos(i) * 0.04);
    o.rotation.set(Math.sin(i * 1.3), i * 0.9, Math.cos(i * 0.7));
  });

  // Two trees in the far corners.
  const bark = mat(0x4a3322, 0.9);
  const crown: { x: number; y: number; z: number; s: number }[] = [];
  for (const t of PLANETE.trees) {
    cyl(g, PLANETE.trunk * 0.6, PLANETE.trunk, 2.9, bark, t.x, 1.45, t.z, 10);
    cyl(g, 0.42, 0.36, 0.45, corten, t.x, 0.225, t.z, 16);
    for (let k = 0; k < 6; k += 1) {
      const a = (k / 6) * Math.PI * 2;
      crown.push({ x: t.x + Math.cos(a) * 0.55 * (t.x < 0 ? 0.8 : 0.8), y: 3.1 + (k % 2) * 0.35, z: t.z + Math.sin(a) * 0.55, s: 0.55 + (k % 3) * 0.12 });
    }
    crown.push({ x: t.x, y: 3.75, z: t.z, s: 0.7 });
  }
  const crowns = copies(g, new THREE.IcosahedronGeometry(1, 1), mat(0xffffff, 0.85, 0, { flatShading: true }), crown.length, (i, o) => {
    const c = crown[i];
    o.position.set(c.x, c.y, c.z);
    o.scale.setScalar(c.s);
  });
  for (let i = 0; i < crown.length; i += 1) crowns.setColorAt(i, new THREE.Color(greens[(i + 1) % greens.length]));
  if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
  return still;
}

// ---------------------------------------------------------------------------
// Numérique: a data centre
// ---------------------------------------------------------------------------

function rackTexture() {
  const element = document.createElement("canvas");
  element.width = 64;
  element.height = 256;
  const g = element.getContext("2d");
  if (g) {
    g.fillStyle = "#10141f";
    g.fillRect(0, 0, 64, 256);
    for (let y = 6; y < 250; y += 12) {
      g.fillStyle = "#1b2233";
      g.fillRect(4, y, 56, 10);
      g.fillStyle = "#0a0d14";
      for (let x = 8; x < 44; x += 4) g.fillRect(x, y + 3, 2, 5);
    }
    g.fillStyle = "#3a4560";
    g.fillRect(0, 0, 3, 256);
    g.fillRect(61, 0, 3, 256);
  }
  const texture = new THREE.CanvasTexture(element);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function numerique(g: THREE.Group, theme: Theme): RoomDecor {
  const all = racks();
  const R = NUMERIQUE.rack;
  copies(g, new THREE.BoxGeometry(R.depth, R.height, R.width - 0.02), mat(0xffffff, 0.55, 0.5, { map: rackTexture() }), all.length, (i, o) => {
    const r = all[i];
    o.position.set((r.x0 + r.x1) / 2, R.height / 2, (r.z0 + r.z1) / 2);
  });
  // Their lights, on the face turned to the room.
  const perRack = 10;
  const positions = new Float32Array(all.length * perRack * 3);
  const colours = new Float32Array(all.length * perRack * 3);
  const palette = [new THREE.Color(0x4dff9a), new THREE.Color(theme.accent), new THREE.Color(0xffb020), new THREE.Color(0x0a1018)];
  all.forEach((r, i) => {
    const face = r.x0 < 0 ? r.x1 + 0.004 : r.x0 - 0.004;
    for (let k = 0; k < perRack; k += 1) {
      const j = (i * perRack + k) * 3;
      positions[j] = face;
      positions[j + 1] = 0.25 + ((k * 7 + i * 3) % 17) * 0.105;
      positions[j + 2] = r.z1 - 0.12 - ((k * 5 + i) % 6) * 0.1;
      palette[(k + i) % 3].toArray(colours, j);
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const colourAttribute = new THREE.BufferAttribute(colours, 3);
  colourAttribute.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute("color", colourAttribute);
  const leds = new THREE.Points(geometry, new THREE.PointsMaterial({ size: 0.04, vertexColors: true, toneMapped: false, fog: false }));
  g.add(leds);

  // The raised floor's grid.
  const lines: number[] = [];
  const edge = HALF_W - R.depth;
  for (let x = -edge; x <= edge + 1e-6; x += NUMERIQUE.grid) lines.push(x, 0.006, -0.4, x, 0.006, -ROOM_D);
  for (let z = -0.6; z > -ROOM_D; z -= NUMERIQUE.grid) lines.push(-edge, 0.006, z, edge, 0.006, z);
  const gridGeometry = new THREE.BufferGeometry();
  gridGeometry.setAttribute("position", new THREE.Float32BufferAttribute(lines, 3));
  g.add(new THREE.LineSegments(gridGeometry, new THREE.LineBasicMaterial({ color: theme.accent, transparent: true, opacity: 0.2 })));

  // Cable trays under the ceiling, with their cables.
  const T = NUMERIQUE.trays;
  const steel = mat(0x5b6478, 0.45, 0.8);
  for (const side of [-1, 1]) {
    const x = side * T.x;
    box(g, T.width, 0.03, ROOM_D - 1, steel, x, T.y, -ROOM_D / 2);
    for (const lip of [-1, 1]) box(g, 0.02, 0.1, ROOM_D - 1, steel, x + lip * (T.width / 2), T.y + 0.05, -ROOM_D / 2);
    [0x2563eb, 0xf59e0b, 0x10b981].forEach((c, k) => {
      const cable = cyl(g, 0.025, 0.025, ROOM_D - 1.2, mat(c, 0.6), x - 0.14 + k * 0.14, T.y + 0.045, -ROOM_D / 2, 8);
      cable.rotation.x = Math.PI / 2;
    });
    for (let z = -2; z > -ROOM_D; z -= 3) cyl(g, 0.01, 0.01, ROOM_H - T.y, steel, x, (ROOM_H + T.y) / 2, z, 6);
  }

  // Two screens of scrolling code on the far wall.
  const S = NUMERIQUE.screens;
  const scrolls: THREE.Texture[] = [];
  for (const side of [-1, 1]) {
    box(g, S.w + 0.12, S.h + 0.12, 0.06, mat(0x0a0d14, 0.4, 0.6), side * S.x, S.y, -ROOM_D + 0.03);
    const texture = codeTexture();
    texture.offset.x = side > 0 ? 0.5 : 0;
    scrolls.push(texture);
    put(g, new THREE.Mesh(new THREE.PlaneGeometry(S.w, S.h), new THREE.MeshBasicMaterial({ map: texture, toneMapped: false, fog: false })), side * S.x, S.y, -ROOM_D + 0.065);
  }

  let nextBlink = 0;
  let seed = 1;
  return {
    tick(time, dt) {
      for (const texture of scrolls) texture.offset.y += dt * 0.06;
      // A few lights change every 0.4 s: well under three flashes a second.
      if (time < nextBlink) return;
      nextBlink = time + 0.4;
      const count = colours.length / 3;
      for (let n = 0; n < count / 12; n += 1) {
        seed = (seed * 16807) % 2147483647;
        const j = seed % count;
        palette[seed % 4].toArray(colours, j * 3);
      }
      colourAttribute.needsUpdate = true;
    },
  };
}

// ---------------------------------------------------------------------------
// Société: an agora, a town hall
// ---------------------------------------------------------------------------

function societe(g: THREE.Group, _theme: Theme, { highQuality }: Options): RoomDecor {
  const stone = mat(0xb48c68, 0.85);
  const A = SOCIETE.arcade;
  const span = 2.9;
  const archRadius = span / 2 - A.pillar / 2;
  const windowShape = () => {
    const w = span - A.pillar - 0.2;
    const shape = new THREE.Shape();
    const top = A.spring;
    shape.moveTo(-w / 2, SOCIETE.windows.y0);
    shape.lineTo(w / 2, SOCIETE.windows.y0);
    shape.lineTo(w / 2, top);
    shape.absarc(0, top, w / 2, 0, Math.PI, false);
    shape.lineTo(-w / 2, SOCIETE.windows.y0);
    return new THREE.ShapeGeometry(shape, 24);
  };
  const pane = new THREE.MeshBasicMaterial({ color: 0xffd9a0, toneMapped: false, fog: false });
  const mullion = mat(0x3a2619, 0.7);
  const beamTexture = sunbeamTexture();
  for (const side of [-1, 1] as const) {
    const pillars = pillarsOn(side);
    const x = side * (HALF_W - A.depth / 2);
    for (const z of pillars) {
      box(g, A.depth, A.spring, A.pillar, stone, x, A.spring / 2, z);
      box(g, A.depth + 0.06, 0.14, A.pillar + 0.12, stone, x, A.spring + 0.07, z);
      box(g, A.depth + 0.06, 0.18, A.pillar + 0.1, stone, x, 0.09, z);
    }
    for (let i = 0; i < pillars.length - 1; i += 1) {
      if (Math.abs(pillars[i] - pillars[i + 1] - span) > 1e-6) continue;
      const mid = (pillars[i] + pillars[i + 1]) / 2;
      const arch = put(g, new THREE.Mesh(new THREE.TorusGeometry(archRadius, 0.12, 8, 28, Math.PI), stone), side * (HALF_W - 0.1), A.spring + 0.14, mid);
      arch.rotation.y = Math.PI / 2;
      arch.scale.z = A.depth / 0.24;
      if (side < 0) continue;
      // The right wall opens on the sun: a window in each arch, and its light across the room.
      const glassMesh = put(g, new THREE.Mesh(windowShape(), pane), HALF_W - 0.015, 0, mid);
      glassMesh.rotation.y = -Math.PI / 2;
      box(g, 0.04, A.spring + archRadius - SOCIETE.windows.y0, 0.05, mullion, HALF_W - 0.03, (SOCIETE.windows.y0 + A.spring + archRadius - 0.2) / 2, mid);
      box(g, 0.04, 0.05, span - A.pillar - 0.2, mullion, HALF_W - 0.03, 2.3, mid);
      box(g, 0.25, 0.06, span - A.pillar - 0.1, stone, HALF_W - 0.12, SOCIETE.windows.y0 - 0.03, mid);
      if (!highQuality) continue;
      // A shaft of sunlight falling from the window towards the middle of the floor.
      const shaft = new THREE.Mesh(
        new THREE.PlaneGeometry(span - A.pillar - 0.4, 5.6),
        new THREE.MeshBasicMaterial({ map: beamTexture, transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }),
      );
      // Its width runs along the wall (z); its length slants from the window down to the floor.
      shaft.position.set(HALF_W - 2.6, 1.55, mid);
      shaft.rotation.set(0, -Math.PI / 2, -1.02, "ZYX");
      g.add(shaft);
    }
  }

  // Wooden beams across the ceiling.
  copies(g, new THREE.BoxGeometry(ROOM_W, SOCIETE.beam.width, 0.26), mat(0x3b2616, 0.75), BAYS.length, (i, o) => {
    o.position.set(0, SOCIETE.beam.y, BAYS[i]);
  });

  // Strings of pennants across the room.
  const P = SOCIETE.pennants;
  const flags: { x: number; y: number; z: number }[] = [];
  const string: number[] = [];
  for (const z of P.z) {
    const heightAt = (x: number) => P.high - P.sag * (1 - (x / (HALF_W - 0.1)) ** 2);
    for (let x = -HALF_W + 0.1; x < HALF_W - 0.1; x += 0.25) string.push(x, heightAt(x), z, x + 0.25, heightAt(Math.min(x + 0.25, HALF_W - 0.1)), z);
    for (let x = -HALF_W + 0.45; x < HALF_W - 0.3; x += 0.42) flags.push({ x, y: heightAt(x), z });
  }
  const stringGeometry = new THREE.BufferGeometry();
  stringGeometry.setAttribute("position", new THREE.Float32BufferAttribute(string, 3));
  g.add(new THREE.LineSegments(stringGeometry, new THREE.LineBasicMaterial({ color: 0x2a1a10 })));
  const triangle = new THREE.BufferGeometry();
  triangle.setAttribute("position", new THREE.Float32BufferAttribute([-0.13, 0, 0, 0.13, 0, 0, 0, -0.34, 0], 3));
  triangle.computeVertexNormals();
  const pennants = copies(g, triangle, mat(0xffffff, 0.8, 0, { side: THREE.DoubleSide }), flags.length, (i, o) => {
    o.position.set(flags[i].x, flags[i].y, flags[i].z);
  });
  const warm = [0xe2a85a, 0xc2703d, 0xf1dfbf, 0x5d7a6a, 0x8c3b2a, 0x7c8fd0];
  for (let i = 0; i < flags.length; i += 1) pennants.setColorAt(i, new THREE.Color(warm[i % warm.length]));
  if (pennants.instanceColor) pennants.instanceColor.needsUpdate = true;
  const o = new THREE.Object3D();
  const sway = (time: number) => {
    for (let i = 0; i < flags.length; i += 1) {
      o.position.set(flags[i].x, flags[i].y, flags[i].z);
      o.rotation.set(0.22 * Math.sin(time * 0.9 + flags[i].x * 0.8 + flags[i].z), 0, 0);
      o.updateMatrix();
      pennants.setMatrixAt(i, o.matrix);
    }
    pennants.instanceMatrix.needsUpdate = true;
  };

  // The round mosaic in the middle of the floor, edged with brass.
  const M = SOCIETE.mosaic;
  const mosaic = put(g, new THREE.Mesh(new THREE.CircleGeometry(M.r, 64), mat(0xffffff, 0.55, 0.05, { map: mosaicTexture() })), M.x, 0.008, M.z);
  mosaic.rotation.x = -Math.PI / 2;
  mosaic.receiveShadow = true;
  const edgeRing = put(g, new THREE.Mesh(new THREE.RingGeometry(M.r, M.r + 0.07, 64), mat(0xb4975a, 0.32, 0.95)), M.x, 0.01, M.z);
  edgeRing.rotation.x = -Math.PI / 2;

  return { tick: sway };
}
