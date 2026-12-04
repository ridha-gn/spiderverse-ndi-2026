// The rotunda's furniture, drawn in code (no model files): stone and oak
// benches, stone planters with small trees, lamp posts with warm globes,
// a banner in each room's colour high on the wall, and a brass compass rose
// inlaid in the floor around the podium. Where everything stands, and what the
// visitor cannot walk through, comes from decor-plan.ts.

import * as THREE from "three";
import { copies, mat } from "./kit";
import { BANNER, BENCH, LAMP, PLANTER, rotundaDecor, type Circle } from "./decor-plan";
import { PODIUM, R, doorAngle } from "./plan";
import { bannerTexture, compassTexture, glowTexture } from "./textures";

export type RotundaDecor = { group: THREE.Group; colliders: Circle[] };

/** `tints` = each room's colour, in the order of its door. */
export function buildRotundaDecor(tints: string[]): RotundaDecor {
  const group = new THREE.Group();
  const pieces = rotundaDecor(tints.length);
  const of = (kind: string) => pieces.filter((p) => p.kind === kind);
  // Every piece faces the centre: its local -z points at (0, 0).
  const facing = (o: THREE.Object3D, angle: number) => {
    o.rotation.y = Math.atan2(Math.cos(angle), Math.sin(angle));
  };
  const shadows = (mesh: THREE.Mesh) => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };

  const stone = mat(0xb4b1a8, 0.8);
  const oak = mat(0x7a5434, 0.55);
  const bronze = mat(0x3a332a, 0.45, 0.8);
  const brass = mat(0xc9a45c, 0.3, 1);

  // ---- Benches: an oak seat on two stone blocks ------------------------------------------
  const benches = of("bench");
  const benchAt = (index: number, o: THREE.Object3D, along = 0, y = 0) => {
    const b = benches[Math.floor(index / (along ? 2 : 1))];
    const tx = -Math.sin(b.angle);
    const tz = Math.cos(b.angle);
    o.position.set(b.x + tx * along, y, b.z + tz * along);
    facing(o, b.angle);
  };
  shadows(copies(group, new THREE.BoxGeometry(BENCH.length, 0.09, BENCH.depth), oak, benches.length, (i, o) => benchAt(i, o, 0, 0.46)));
  shadows(
    copies(group, new THREE.BoxGeometry(0.28, 0.42, BENCH.depth - 0.06), stone, benches.length * 2, (i, o) =>
      benchAt(i, o, i % 2 ? 0.8 : -0.8, 0.21),
    ),
  );

  // ---- Planters: a stone vase, a brass rim, soil, a trunk and a rounded crown -------------
  const planters = of("planter");
  const place = (list: typeof planters, y: number) => (i: number, o: THREE.Object3D) => o.position.set(list[i].x, y, list[i].z);
  shadows(copies(group, new THREE.CylinderGeometry(PLANTER.size, PLANTER.size * 0.78, 0.7, 20), stone, planters.length, place(planters, 0.35)));
  copies(group, new THREE.TorusGeometry(PLANTER.size, 0.035, 8, 28), brass, planters.length, (i, o) => {
    place(planters, 0.7)(i, o);
    o.rotation.x = Math.PI / 2;
  });
  copies(group, new THREE.CircleGeometry(PLANTER.size - 0.03, 20), mat(0x2a2018, 1), planters.length, (i, o) => {
    place(planters, 0.66)(i, o);
    o.rotation.x = -Math.PI / 2;
  });
  shadows(copies(group, new THREE.CylinderGeometry(0.05, 0.08, 1.3, 8), mat(0x4a3424, 0.9), planters.length, place(planters, 1.3)));
  const leaves = mat(0x2f6b46, 0.85, 0, { flatShading: true });
  const crown = new THREE.IcosahedronGeometry(0.62, 1);
  for (const [dx, dy, dz, scale] of [
    [0, 2.35, 0, 1],
    [0.32, 2.05, 0.12, 0.7],
    [-0.28, 2.12, -0.16, 0.72],
  ] as const) {
    shadows(
      copies(group, crown, leaves, planters.length, (i, o) => {
        o.position.set(planters[i].x + dx, dy, planters[i].z + dz);
        o.rotation.y = i * 1.7;
        o.scale.setScalar(scale);
      }),
    );
  }

  // ---- Lamp posts: a bronze post, a brass collar and a warm globe with its halo ----------
  const lamps = of("lamp");
  shadows(copies(group, new THREE.CylinderGeometry(0.2, 0.26, 0.3, 16), bronze, lamps.length, place(lamps, 0.15)));
  shadows(copies(group, new THREE.CylinderGeometry(0.055, 0.075, LAMP.height - 0.3, 10), bronze, lamps.length, place(lamps, LAMP.height / 2)));
  copies(group, new THREE.CylinderGeometry(0.12, 0.08, 0.12, 14), brass, lamps.length, place(lamps, LAMP.height));
  copies(
    group,
    new THREE.SphereGeometry(0.2, 18, 12),
    new THREE.MeshBasicMaterial({ color: 0xffe2b0, toneMapped: false, fog: false }),
    lamps.length,
    place(lamps, LAMP.height + 0.2),
  );
  const halo = new THREE.SpriteMaterial({
    map: glowTexture("255,214,150"),
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
  for (const lamp of lamps) {
    const sprite = new THREE.Sprite(halo);
    sprite.scale.setScalar(1.3);
    sprite.position.set(lamp.x, LAMP.height + 0.2, lamp.z);
    group.add(sprite);
  }

  // ---- Banners, one in each room's colour, high on the wall above its doorway ------------
  const height = BANNER.top - BANNER.bottom;
  tints.forEach((tint, index) => {
    const angle = doorAngle(index, tints.length);
    const holder = new THREE.Group();
    holder.position.set(Math.cos(angle) * (R - 0.08), 0, Math.sin(angle) * (R - 0.08));
    facing(holder, angle);
    const cloth = new THREE.Mesh(
      new THREE.PlaneGeometry(BANNER.width, height),
      mat(0xffffff, 0.9, 0, { map: bannerTexture(tint), transparent: true, alphaTest: 0.5, side: THREE.DoubleSide }),
    );
    cloth.rotation.y = Math.PI; // its face towards the centre
    cloth.position.set(0, (BANNER.top + BANNER.bottom) / 2, -0.06);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, BANNER.width + 0.3, 8), brass);
    rod.rotation.z = Math.PI / 2;
    rod.position.set(0, BANNER.top + 0.02, -0.08);
    holder.add(cloth, rod);
    group.add(holder);
  });

  // ---- The compass rose around the podium -------------------------------------------------
  const outer = PODIUM.radius + 2.4;
  const rose = new THREE.Mesh(
    new THREE.RingGeometry(PODIUM.radius + 0.1, outer, 96, 1),
    mat(0xffffff, 0.32, 0.55, { map: compassTexture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }),
  );
  // RingGeometry maps its uv over the square that holds it: the texture's edge is the ring's outer edge.
  rose.rotation.x = -Math.PI / 2;
  rose.position.y = 0.011;
  rose.receiveShadow = true;
  group.add(rose);

  return { group, colliders: pieces.flatMap((p) => p.colliders) };
}
