// The puff of dust raised by a slide or by a landing: a few dozen soft points
// near the visitor's feet that rise, spread and fade in under a second.

import * as THREE from "three";
import { glowTexture } from "./textures";

export type Dust = {
  points: THREE.Points;
  /** Call every frame of a slide: where the visitor is, which way they slide, how fast, and how high the floor is. */
  emit(x: number, z: number, directionX: number, directionZ: number, speed: number, dt: number, floor?: number): void;
  /** Landing after a jump or a fall: one ring of dust around the feet. `strength` goes from 0 to 1. */
  puff(x: number, z: number, floor: number, strength: number): void;
  update(dt: number): void;
  /** How many grains are in the air. */
  count(): number;
};

export function createDust(max = 56): Dust {
  const position = new Float32Array(max * 3).fill(-50);
  const colour = new Float32Array(max * 3);
  const velocity = new Float32Array(max * 3);
  const life = new Float32Array(max);
  const span = new Float32Array(max);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(position, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colour, 3));
  const material = new THREE.PointsMaterial({
    size: 0.46,
    map: glowTexture("255,255,255"),
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  let next = 0;
  let owed = 0;
  let alive = 0;

  return {
    points,
    emit(x, z, directionX, directionZ, speed, dt, floor = 0) {
      owed += dt * 12 * speed;
      while (owed >= 1) {
        owed -= 1;
        const i = next;
        next = (next + 1) % max;
        // Just ahead of the feet and to both sides, so that the visitor slides through it.
        const ahead = 0.5 + Math.random() * 0.7;
        const side = (Math.random() - 0.5) * 0.9;
        position.set([x + directionX * ahead - directionZ * side, floor + 0.04 + Math.random() * 0.1, z + directionZ * ahead + directionX * side], i * 3);
        velocity.set(
          [directionX * speed * 0.22 - directionZ * side * 1.4, 0.35 + Math.random() * 0.6, directionZ * speed * 0.22 + directionX * side * 1.4],
          i * 3,
        );
        span[i] = life[i] = 0.45 + Math.random() * 0.4;
      }
    },
    puff(x, z, floor, strength) {
      const grains = Math.round(6 + 10 * strength);
      for (let k = 0; k < grains; k += 1) {
        const i = next;
        next = (next + 1) % max;
        const angle = Math.random() * Math.PI * 2;
        const reach = 0.15 + Math.random() * 0.25;
        const push = (0.8 + Math.random() * 0.9) * (0.5 + strength);
        position.set([x + Math.cos(angle) * reach, floor + 0.03 + Math.random() * 0.06, z + Math.sin(angle) * reach], i * 3);
        velocity.set([Math.cos(angle) * push, 0.25 + Math.random() * 0.4, Math.sin(angle) * push], i * 3);
        span[i] = life[i] = 0.4 + Math.random() * 0.35;
      }
    },
    update(dt) {
      if (alive === 0 && life.every((seconds) => seconds <= 0)) return;
      alive = 0;
      for (let i = 0; i < max; i += 1) {
        if (life[i] <= 0) continue;
        life[i] -= dt;
        if (life[i] <= 0) {
          position[i * 3 + 1] = -50;
          colour.fill(0, i * 3, i * 3 + 3);
          continue;
        }
        alive += 1;
        for (let k = 0; k < 3; k += 1) position[i * 3 + k] += velocity[i * 3 + k] * dt;
        velocity[i * 3] *= 1 - 2.5 * dt;
        velocity[i * 3 + 1] *= 1 - 1.5 * dt;
        velocity[i * 3 + 2] *= 1 - 2.5 * dt;
        // Pale and warm; it brightens quickly, then fades.
        const age = 1 - life[i] / span[i];
        const glow = 0.2 * Math.min(1, age * 6) * (1 - age);
        colour.set([glow, glow * 0.93, glow * 0.82], i * 3);
      }
      geometry.attributes.position.needsUpdate = true;
      geometry.attributes.color.needsUpdate = true;
    },
    count: () => alive,
  };
}
