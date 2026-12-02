// The portal at the top of the stairs: a great brass ring held in a cradle,
// like the meridian of a globe, with a slow whirl of light inside it.
// It notices the visitor (the light grows as they come closer). When it is
// opened, the ring tips over until it lies flat and becomes the rim of a
// table of light, on which the miniature museum appears (miniature.ts).

import * as THREE from "three";
import { copies } from "./kit";
import { PORTAL } from "./plan";
import { glowTexture, vortexTexture } from "./textures";

export type Portal = {
  group: THREE.Group;
  /** The centre of the ring. It never tips: the miniature museum is placed here. */
  tray: THREE.Group;
  /**
   * `near` goes from 0 (the visitor is far away) to 1 (standing in front of the ring);
   * `reveal` from 0 (closed) to 1 (the miniature museum is fully shown).
   */
  tick(time: number, dt: number, near: number, reveal: number): void;
};

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const smooth = (value: number) => {
  const t = clamp01(value);
  return t * t * (3 - 2 * t);
};

export function buildPortal(highQuality: boolean): Portal {
  const group = new THREE.Group();
  const { ring: RING, pivot: PIVOT } = PORTAL;
  const brass = new THREE.MeshStandardMaterial({ color: 0xc9a45c, roughness: 0.26, metalness: 1 });
  const darkBrass = new THREE.MeshStandardMaterial({ color: 0x7a6436, roughness: 0.4, metalness: 1 });
  const stone = new THREE.MeshStandardMaterial({ color: 0x4a4c66, roughness: 0.5, metalness: 0.1 });
  const gem = new THREE.MeshStandardMaterial({ color: 0x9aa6ff, roughness: 0.3, emissive: 0x6b74e8, emissiveIntensity: 0.8 });
  const cast = <T extends THREE.Mesh>(mesh: T) => {
    mesh.castShadow = true;
    return mesh;
  };

  // ---- Base and cradle -------------------------------------------------------
  const baseProfile = [
    [1.0, 0],
    [1.0, 0.07],
    [0.9, 0.13],
    [0.86, 0.24],
    [0.74, 0.3],
    [0, 0.3],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const base = cast(new THREE.Mesh(new THREE.LatheGeometry(baseProfile, 64), stone));
  base.receiveShadow = true;
  group.add(base);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.02, 8, 64), brass);
  band.rotation.x = Math.PI / 2;
  band.position.y = 0.2;
  group.add(band);
  const boss = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.12, 24), brass));
  boss.position.y = 0.36;
  group.add(boss);
  // The cradle: half a ring under the great ring, from one pivot to the other.
  const cradle = cast(new THREE.Mesh(new THREE.TorusGeometry(RING + 0.17, 0.05, 12, 64, Math.PI), brass));
  cradle.rotation.z = Math.PI;
  cradle.position.y = PIVOT;
  group.add(cradle);
  for (const side of [-1, 1]) {
    const bearing = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.24, 20), darkBrass));
    bearing.rotation.z = Math.PI / 2;
    bearing.position.set(side * (RING + 0.1), PIVOT, 0);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.09, 20, 14), brass);
    knob.position.set(side * (RING + 0.24), PIVOT, 0);
    group.add(bearing, knob);
  }

  // ---- The great ring: it stands upright, and tips over when the portal opens ------------
  const gate = new THREE.Group();
  gate.position.y = PIVOT;
  group.add(gate);
  gate.add(cast(new THREE.Mesh(new THREE.TorusGeometry(RING, 0.075, 16, 96), brass)));
  gate.add(new THREE.Mesh(new THREE.TorusGeometry(RING - 0.1, 0.02, 8, 96), darkBrass));
  // Small lights set into both faces of the ring.
  const GEMS = 24;
  copies(gate, new THREE.SphereGeometry(0.028, 10, 8), gem, GEMS * 2, (index, o) => {
    const angle = (Math.floor(index / 2) / GEMS) * Math.PI * 2;
    o.position.set(Math.cos(angle) * RING, Math.sin(angle) * RING, index % 2 ? 0.07 : -0.07);
  });
  // Two circles of brass dashes that turn against each other inside the ring.
  const dashes = (radius: number, count: number, arc: number) => {
    const spin = new THREE.Group();
    copies(spin, new THREE.TorusGeometry(radius, 0.014, 6, 10, arc), brass, count, (index, o) => {
      o.rotation.z = (index / count) * Math.PI * 2;
    });
    gate.add(spin);
    return spin;
  };
  const outerDashes = dashes(RING - 0.19, 12, 0.3);
  const innerDashes = dashes(RING - 0.3, 8, 0.45);
  // The whirl of light: two layers turning in opposite directions.
  const veil = (texture: THREE.Texture) => {
    const mesh = new THREE.Mesh(
      new THREE.CircleGeometry(RING - 0.12, 64),
      new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        opacity: 0.4,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
      }),
    );
    gate.add(mesh);
    return mesh;
  };
  const veilA = veil(vortexTexture(5, 4.2));
  const veilB = veil(vortexTexture(3, -5.6));

  // ---- Light -----------------------------------------------------------------
  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: glowTexture("154,166,255"), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }),
  );
  halo.scale.setScalar(4.4);
  halo.position.y = PIVOT;
  group.add(halo);
  const spill = new THREE.Mesh(
    new THREE.CircleGeometry(2.6, 48),
    new THREE.MeshBasicMaterial({ map: glowTexture("154,166,255"), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }),
  );
  spill.rotation.x = -Math.PI / 2;
  spill.position.y = 0.02;
  group.add(spill);
  const light = new THREE.PointLight(0xaab4ff, 0, 11, 2);
  group.add(light);

  const tray = new THREE.Group();
  tray.position.y = PIVOT;
  group.add(tray);

  return {
    group,
    tray,
    tick(time, dt, near, reveal) {
      // Opening: the light flares, the ring tips over, then the light settles into a faint table.
      const flare = Math.sin(Math.PI * clamp01(reveal / 0.55));
      const tilt = smooth((reveal - 0.12) / 0.5);
      gate.rotation.x = (-Math.PI / 2) * tilt;
      const hurry = 0.22 + 0.5 * near + 2.6 * flare + 0.15 * reveal;
      outerDashes.rotation.z += dt * hurry;
      innerDashes.rotation.z -= dt * hurry * 1.4;
      veilA.rotation.z += dt * (0.16 + 0.3 * near + 1.2 * flare);
      veilB.rotation.z -= dt * (0.11 + 0.22 * near + 0.9 * flare);
      const breath = 0.5 + 0.5 * Math.sin(time * 1.4);
      const idle = 0.3 + 0.22 * near + 0.07 * breath;
      const opacity = THREE.MathUtils.lerp(idle + (1 - idle) * flare, 0.2, tilt);
      veilA.material.opacity = opacity;
      veilB.material.opacity = opacity * 0.8;
      gem.emissiveIntensity = 0.7 + 1.6 * near + 2.2 * Math.max(flare, reveal) + 0.3 * breath;
      halo.material.opacity = (0.08 + 0.14 * near + 0.5 * flare) * (1 - 0.6 * tilt);
      spill.material.opacity = 0.1 + 0.3 * near + 0.3 * reveal;
      // The lamp moves from in front of the ring to above the miniature museum.
      light.position.set(0, PIVOT + 0.2 + 1.5 * tilt, 0.7 * (1 - tilt));
      light.intensity = (highQuality ? 1 : 0.7) * (8 + 30 * near + 55 * flare + 42 * reveal);
    },
  };
}
