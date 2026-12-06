// The Tunisian touches of the casino room (docs/superpowers/specs/2026-12-04-casino-upgrade-design.md §6), kept
// subtle so the room stays 70 % science fiction: a ring of zellige around the stage, a band of zellige along the
// foot of the walls, a red runner edged with zellige down the aisle, a blue door of Sidi Bou Said on the right
// wall, copper lanterns over the aisle, a
// chechia-red band around the stage, and holographic dust drifting in the spotlights. Everything is drawn in code.
//
// And the hall around them (docs/superpowers/specs/2026-12-06-casino-tables-design.md §9.2): a walnut wainscot with a
// brass rail above the zellige band, a coffered ceiling edged with a cyan cove line, and brass sconces between the
// columns, their glow emissive (no real-time light). The carpet and the damask are the room's shell (casino-room.ts).

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { CasinoLayout } from "../_lib/casino-layout";
import { copies } from "./kit";
import { CASINO_TILE, casinoMaterials, tileUvs } from "./casino-materials";
import { glowTexture, sidiBouSaidDoorTexture, zelligeTexture } from "./textures";

const CHECHIA = 0xb91c1c;
const COPPER = 0xb87333;

/** The wainscot: from the copper rail on the zellige band (0.6 m) up to its brass rail (1.3 m), against the wall. */
const WAINSCOT = { y0: 0.632, y1: 1.305, depth: 0.025, rail: { y0: 1.3, y1: 1.335, depth: 0.05 } };
/** The coffered ceiling: the cornice along the walls, and the beams between the coffers, hanging below the ceiling. */
const COFFERS = { cornice: { deep: 0.3, out: 0.4 }, beam: { wide: 0.22, deep: 0.3 }, across: 2.75, along: 9 };
/** The sconces' height, at the middle of their glass. */
const SCONCE_Y = 2.3;

/** A box of `length` along x, `high` up, `deep` along z, its map tiled to its size, moved and turned into place. */
function piece(length: number, high: number, deep: number, tile: readonly [number, number], at: [number, number, number], turn = 0) {
  const geometry = tileUvs(new THREE.BoxGeometry(length, high, deep), length, high, tile);
  geometry.rotateY(turn);
  geometry.translate(...at);
  return geometry;
}

export function buildCasinoDecor(group: THREE.Group, L: CasinoLayout, room: { w: number; d: number; high: number; reduced: boolean; hq: boolean }): { tick(time: number, dt: number): void } {
  const { w, d, high, reduced, hq } = room;

  // ---- Zellige: a ring on the floor around the stage, and a band along the foot of three walls ------------
  const ringTex = zelligeTexture();
  ringTex.repeat.set(10, 10);
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(L.stage.r + 0.25, L.stage.r + 0.6, 96),
    new THREE.MeshStandardMaterial({ map: ringTex, roughness: 0.3, metalness: 0.15 }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(L.stage.x, 0.006, L.stage.z);
  ring.receiveShadow = true;
  group.add(ring);
  const band = (length: number) => {
    const tex = zelligeTexture();
    tex.repeat.set(length / 0.6, 1);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(length, 0.6), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35, metalness: 0.1 }));
    m.receiveShadow = true;
    group.add(m);
    return m;
  };
  const left = band(d - 0.4);
  left.position.set(-w / 2 + 0.012, 0.3, -d / 2);
  left.rotation.y = Math.PI / 2;
  const right = band(d - 0.4);
  right.position.set(w / 2 - 0.012, 0.3, -d / 2);
  right.rotation.y = -Math.PI / 2;
  const far = band(w - 0.4);
  far.position.set(0, 0.3, -d + 0.012);
  // A copper rail on top of the bands.
  const rail = new THREE.MeshStandardMaterial({ color: COPPER, roughness: 0.3, metalness: 0.9 });
  for (const [x, z, len, turn] of [
    [-w / 2 + 0.02, -d / 2, d - 0.4, Math.PI / 2],
    [w / 2 - 0.02, -d / 2, d - 0.4, Math.PI / 2],
    [0, -d + 0.02, w - 0.4, 0],
  ] as const) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(len, 0.03, 0.03), rail);
    bar.position.set(x, 0.615, z);
    bar.rotation.y = turn;
    group.add(bar);
  }

  // ---- A chechia-red band around the foot of the stage ----------------------------------------------------
  const felt = new THREE.Mesh(new THREE.CylinderGeometry(L.stage.r + 0.085, L.stage.r + 0.085, 0.07, 72, 1, true), new THREE.MeshStandardMaterial({ color: CHECHIA, roughness: 0.85 }));
  felt.position.set(L.stage.x, 0.045, L.stage.z);
  group.add(felt);

  // ---- A runner down the aisle, from the door to the stage: chechia red edged with zellige -----------------
  // In the hall, it fills the long floor and leads the eye to the wheel. It lies in the free corridor.
  const from = L.corridor.z1;
  const to = L.stage.z + L.stage.r + 0.7;
  const runLength = from - to;
  if (runLength > 1) {
    const runner = new THREE.Mesh(new THREE.PlaneGeometry(1.2, runLength), new THREE.MeshStandardMaterial({ color: 0x5c1212, roughness: 0.95 }));
    runner.rotation.x = -Math.PI / 2;
    runner.position.set(0, 0.004, (from + to) / 2);
    runner.receiveShadow = true;
    group.add(runner);
    for (const side of [-1, 1]) {
      const tex = zelligeTexture();
      tex.repeat.set(1, runLength / 0.18);
      const edge = new THREE.Mesh(new THREE.PlaneGeometry(0.18, runLength), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35, metalness: 0.1 }));
      edge.rotation.x = -Math.PI / 2;
      edge.position.set(side * 0.69, 0.005, (from + to) / 2);
      edge.receiveShadow = true;
      group.add(edge);
    }
  }

  // ---- The door of Sidi Bou Said, on the right wall ---------------------------------------------------------
  const door = new THREE.Group();
  door.position.set(L.door.x, 0, L.door.z);
  door.rotation.y = L.door.turn;
  group.add(door);
  const leaf = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.62), new THREE.MeshStandardMaterial({ map: sidiBouSaidDoorTexture(), transparent: true, roughness: 0.6 }));
  leaf.position.set(0, 1.31, 0.03);
  door.add(leaf);
  // Its step, in white stone.
  const step = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 0.3), new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.7 }));
  step.position.set(0, 0.04, 0.15);
  step.receiveShadow = true;
  door.add(step);

  // ---- Copper lanterns over the aisle, their light warm and pierced ---------------------------------------
  // Every other one sheds a real light, and only on capable devices: each light costs every lit surface.
  const lanterns = L.lanterns.map((at, i) => {
    const hang = new THREE.Group();
    hang.position.set(at.x, high, at.z);
    group.add(hang);
    const chainLength = high - at.y - 0.25;
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, chainLength, 6), rail);
    chain.position.y = -chainLength / 2;
    hang.add(chain);
    const body = new THREE.Group();
    body.position.y = -chainLength - 0.2;
    hang.add(body);
    const shell = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.11, 0.36, 8, 1, true),
      new THREE.MeshStandardMaterial({ color: COPPER, roughness: 0.35, metalness: 0.9, side: THREE.DoubleSide, emissive: 0x5a2a00, emissiveIntensity: 0.4 }),
    );
    body.add(shell);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.16, 8), rail);
    cap.position.y = 0.26;
    body.add(cap);
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffc078, toneMapped: false }));
    body.add(flame);
    if (hq && i % 2 === 0) body.add(new THREE.PointLight(0xffb36b, 7, 8, 1.6));
    return { hang, phase: i * 1.7 };
  });

  // ---- Holographic dust drifting in the spotlights over the stage -----------------------------------------
  const COUNT = hq ? 140 : 70;
  const positions = new Float32Array(COUNT * 3);
  const seed = (i: number) => {
    const x = Math.sin(i * 78.233 + 1.3) * 43758.5453;
    return x - Math.floor(x);
  };
  for (let i = 0; i < COUNT; i += 1) {
    const a = seed(i) * Math.PI * 2;
    const r = seed(i + 500) * (L.stage.r + 1);
    positions.set([L.stage.x + Math.cos(a) * r, 0.3 + seed(i + 900) * (high - 1), L.stage.z + 1 + Math.sin(a) * r], i * 3);
  }
  const dustGeometry = new THREE.BufferGeometry();
  dustGeometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const dust = new THREE.Points(
    dustGeometry,
    new THREE.PointsMaterial({ color: 0xa5f3fc, size: 0.018, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
  );
  group.add(dust);

  // ---- The hall: wainscot, coffers, cove line and sconces (one or two draw calls each) -------------------------
  const m = casinoMaterials(hq);
  // The wainscot and its brass rail on the three walls with the zellige band; on the right wall, around the door.
  const panels: THREE.BufferGeometry[] = [];
  const rails: THREE.BufferGeometry[] = [];
  const panelHigh = WAINSCOT.y1 - WAINSCOT.y0;
  const railHigh = WAINSCOT.rail.y1 - WAINSCOT.rail.y0;
  /** A run of wainscot along a wall, from `a` to `b` along it; `toWall` places a point `out` from the wall. */
  const run = (a: number, b: number, toWall: (along: number, out: number) => [number, number], turn: number) => {
    const length = Math.abs(b - a);
    if (length < 0.3) return;
    const mid = (a + b) / 2;
    const [px, pz] = toWall(mid, 0.003 + WAINSCOT.depth / 2);
    panels.push(piece(length, panelHigh, WAINSCOT.depth, CASINO_TILE.wainscot, [px, (WAINSCOT.y0 + WAINSCOT.y1) / 2, pz], turn));
    // Stiles every 1.5 m or so: the wainscot reads as panels.
    const count = Math.max(1, Math.round(length / 1.5));
    for (let i = 0; i <= count; i += 1) {
      const [sx, sz] = toWall(Math.min(a, b) + (i / count) * length, 0.003 + 0.018);
      panels.push(piece(0.06, panelHigh, 0.036, CASINO_TILE.wainscot, [sx, (WAINSCOT.y0 + WAINSCOT.y1) / 2, sz], turn));
    }
    const [rx, rz] = toWall(mid, 0.002 + WAINSCOT.rail.depth / 2);
    rails.push(piece(length, railHigh, WAINSCOT.rail.depth, CASINO_TILE.walnut, [rx, (WAINSCOT.rail.y0 + WAINSCOT.rail.y1) / 2, rz], turn));
  };
  const leftWall = (along: number, out: number): [number, number] => [-w / 2 + out, along];
  const rightWall = (along: number, out: number): [number, number] => [w / 2 - out, along];
  const farWall = (along: number, out: number): [number, number] => [along, -d + out];
  run(-0.2, -d + 0.2, leftWall, Math.PI / 2);
  // The door of Sidi Bou Said stands in a gap of the wainscot, its step's width and a little more.
  const doorHalf = 0.8;
  run(-0.2, L.door.z + doorHalf, rightWall, -Math.PI / 2);
  run(L.door.z - doorHalf, -d + 0.2, rightWall, -Math.PI / 2);
  run(-w / 2 + 0.2, w / 2 - 0.2, farWall, 0);
  const wainscot = new THREE.Mesh(mergeGeometries(panels), m.wainscot);
  wainscot.receiveShadow = true;
  const brassRail = new THREE.Mesh(mergeGeometries(rails), m.brass);
  group.add(wainscot, brassRail);
  for (const g of [...panels, ...rails]) g.dispose();

  // The coffered ceiling: a cornice along the four walls, beams across and along between them, in dark walnut. The
  // beams across stand clear of the lanterns and the stage's spotlights (between them); the beams along are a little
  // shallower, so that where they cross the two never share a face.
  const beams: THREE.BufferGeometry[] = [];
  const { cornice, beam } = COFFERS;
  const top = high - cornice.deep / 2;
  beams.push(
    piece(w, cornice.deep, cornice.out, CASINO_TILE.wainscot, [0, top, -cornice.out / 2]),
    piece(w, cornice.deep, cornice.out, CASINO_TILE.wainscot, [0, top, -d + cornice.out / 2]),
    piece(d - 2 * cornice.out, cornice.deep, cornice.out, CASINO_TILE.wainscot, [-w / 2 + cornice.out / 2, top, -d / 2], Math.PI / 2),
    piece(d - 2 * cornice.out, cornice.deep, cornice.out, CASINO_TILE.wainscot, [w / 2 - cornice.out / 2, top, -d / 2], Math.PI / 2),
  );
  const inner = { x: w / 2 - cornice.out, z0: -cornice.out, z1: -d + cornice.out };
  for (let x = COFFERS.across / 2; x < inner.x - 1; x += COFFERS.across) {
    for (const side of [-1, 1]) beams.push(piece(inner.z0 - inner.z1, beam.deep, beam.wide, CASINO_TILE.wainscot, [side * x, high - beam.deep / 2, -d / 2], Math.PI / 2));
  }
  for (let i = 1; i < COFFERS.along; i += 1) {
    const z = inner.z0 + ((inner.z1 - inner.z0) * i) / COFFERS.along;
    beams.push(piece(2 * inner.x, beam.deep - 0.02, beam.wide, CASINO_TILE.wainscot, [0, high - (beam.deep - 0.02) / 2, z]));
  }
  const coffers = new THREE.Mesh(mergeGeometries(beams), m.wainscot);
  group.add(coffers);
  for (const g of beams) g.dispose();
  // The cove line: a thin cyan light along the cornice's inner edge, all round.
  const coveY = high - cornice.deep - 0.012;
  const cove = [
    piece(2 * inner.x, 0.02, 0.02, [1, 1], [0, coveY, inner.z0]),
    piece(2 * inner.x, 0.02, 0.02, [1, 1], [0, coveY, inner.z1]),
    piece(inner.z0 - inner.z1, 0.02, 0.02, [1, 1], [-inner.x, coveY, -d / 2], Math.PI / 2),
    piece(inner.z0 - inner.z1, 0.02, 0.02, [1, 1], [inner.x, coveY, -d / 2], Math.PI / 2),
  ];
  group.add(new THREE.Mesh(mergeGeometries(cove), new THREE.MeshBasicMaterial({ color: 0x22d3ee, toneMapped: false })));
  for (const g of cove) g.dispose();

  // The sconces: a brass backplate and arm holding a warm glass, and the glow they throw on the fabric around them.
  // Three draw calls for all of them (instances of one geometry and one material each), and no real-time light.
  const sconceBrass = mergeGeometries([
    new THREE.BoxGeometry(0.13, 0.3, 0.02).translate(0, 0, -0.09),
    new THREE.BoxGeometry(0.03, 0.03, 0.1).translate(0, -0.1, -0.04),
    new THREE.CylinderGeometry(0.06, 0.04, 0.05, 16).translate(0, -0.085, 0),
    new THREE.CylinderGeometry(0.012, 0.012, 0.05, 8).translate(0, 0.1, 0),
  ]);
  const sconceGlass = new THREE.CylinderGeometry(0.045, 0.055, 0.14, 16).translate(0, 0, 0);
  const sconceGlow = new THREE.PlaneGeometry(1.1, 1.5).translate(0, 0.12, -0.085);
  const place = (i: number, o: THREE.Object3D) => {
    const s = L.sconces[i];
    o.position.set(s.x, SCONCE_Y, s.z);
    o.rotation.y = s.turn;
  };
  const n = L.sconces.length;
  copies(group, sconceBrass, m.brass, n, place);
  copies(group, sconceGlass, new THREE.MeshBasicMaterial({ color: 0xffd9a0, toneMapped: false }), n, place);
  copies(
    group,
    sconceGlow,
    new THREE.MeshBasicMaterial({ map: glowTexture("255,190,120"), transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
    n,
    place,
  );

  return {
    tick(time, dt) {
      if (reduced) return;
      for (const { hang, phase } of lanterns) hang.rotation.z = Math.sin(time * 0.7 + phase) * 0.05;
      const p = dustGeometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < COUNT; i += 1) {
        const y = p.getY(i) + dt * (0.2 + seed(i + 1300) * 0.25);
        p.setY(i, y > high - 0.7 ? 0.3 : y);
      }
      p.needsUpdate = true;
    },
  };
}
