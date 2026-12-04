// The Tunisian touches of the casino room (docs/superpowers/specs/2026-12-04-casino-upgrade-design.md §6), kept
// subtle so the room stays 70 % science fiction: a ring of zellige around the stage, a band of zellige along the
// foot of the walls, a red runner edged with zellige down the aisle, a blue door of Sidi Bou Said on the right
// wall, copper lanterns over the aisle, a
// chechia-red band around the stage, and holographic dust drifting in the spotlights. Everything is drawn in code.

import * as THREE from "three";
import type { CasinoLayout } from "../_lib/casino-layout";
import { sidiBouSaidDoorTexture, zelligeTexture } from "./textures";

const CHECHIA = 0xb91c1c;
const COPPER = 0xb87333;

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
