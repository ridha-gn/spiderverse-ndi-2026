// Salle Espace: one model per exhibit, built in code (original work).

import * as THREE from "three";
import { TAU, V, around, ball, box, cyl, dark, glass, glow, hoop, lathe, lumpy, mat, noise, part, put, rod, slab, steel, white, type ExhibitObject } from "../kit";
import { real, realMap } from "../assets";
import { foilBump, gradientTexture, ringGlowTexture, rockTextures, solarTexture } from "../textures";

/** 2014 · Philae on comet 67P/Churyumov-Gerasimenko: two lobes, a neck, and the lander on the "head". */
export function philae(): ExhibitObject {
  const group = new THREE.Group();
  const rock = rockTextures("#4b4742", "#8f887c", "#171513", 36);
  rock.map.repeat.set(2, 1);
  rock.bumpMap.repeat.set(2, 1);
  const stone = mat(0xffffff, 0.97, 0, { map: rock.map, bumpMap: rock.bumpMap, bumpScale: 1.6 });

  // The large lobe ("body"), flattened on top where the neck begins.
  const comet = put(group, new THREE.Group());
  const body = part(comet, lumpy(0.2, (d) => 1 + 0.15 * noise(d, 2.2, 1) + 0.06 * noise(d, 6, 2) - 0.14 * Math.max(0, d.y) ** 2), stone);
  body.scale.set(1.28, 0.8, 1.02);
  // The small lobe ("head") and the neck between the two.
  const head = part(comet, lumpy(0.135, (d) => 1 + 0.17 * noise(d, 2.6, 5) + 0.06 * noise(d, 7, 3)), stone, 0.215, 0.15, 0.01);
  head.scale.set(1.1, 0.88, 1);
  part(comet, lumpy(0.082, (d) => 1 + 0.1 * noise(d, 4, 8)), stone, 0.125, 0.085, 0).scale.set(1.15, 1, 0.95);

  // Faint jets of dust and gas leaving the neck, as the comet warms up.
  const jet = new THREE.MeshBasicMaterial({ color: 0xcfd8ff, transparent: true, opacity: 0.03, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const jets = [-0.5, 0.1, 0.6].map((lean, index) => {
    const cone = part(group, new THREE.ConeGeometry(0.03 + index * 0.008, 0.2, 20, 1, true), jet);
    cone.geometry.translate(0, -0.1, 0);
    cone.rotation.set(lean * 0.5, 0, Math.PI + 0.5 + lean * 0.3);
    cone.position.set(0.09, 0.11, 0.03 * lean);
    cone.castShadow = false;
    return cone;
  });

  // Philae. A real lander is the size of a washing machine on a 4 km comet:
  // it is shown much larger here so that it can be seen at all.
  const lander = put(group, new THREE.Group(), 0.225, 0.312, 0.015);
  lander.rotation.set(0.1, 0.5, -0.16);
  lander.scale.setScalar(0.82);
  const cells = mat(0xffffff, 0.3, 0.4, { map: solarTexture(4, 3) });
  const foil = mat(0xe0b040, 0.34, 1, { bumpMap: foilBump(), bumpScale: 1.2 });
  const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.058, 6), [cells, foil, dark()]);
  put(lander, hull, 0, 0.03, 0);
  // The open "balcony" with its instruments, and the lid covered in solar cells.
  box(lander, 0.05, 0.012, 0.04, foil, 0.035, 0.066, 0);
  const lid = box(lander, 0.07, 0.004, 0.06, cells, -0.012, 0.063, 0);
  lid.rotation.z = 0.05;
  cyl(lander, 0.006, 0.006, 0.018, dark(), 0.05, 0.078, 0.012, 12);
  cyl(lander, 0.005, 0.005, 0.014, steel(), 0.05, 0.076, -0.012, 12);
  for (const side of [-1, 1]) {
    rod(lander, V(-0.03, 0.062, side * 0.03), V(-0.085, 0.1, side * 0.055), 0.0016, steel()); // radio antennas
    ball(lander, 0.0035, steel(), -0.085, 0.1, side * 0.055, 8);
  }
  // Landing gear: a central column and three legs, each ending in two feet with an ice screw.
  cyl(lander, 0.012, 0.016, 0.03, dark(), 0, -0.012, 0, 12);
  around(3, (angle) => {
    const out = V(Math.cos(angle), 0, Math.sin(angle));
    const hip = V(0, -0.02, 0).addScaledVector(out, 0.012);
    const foot = V(0, -0.075, 0).addScaledVector(out, 0.125);
    rod(lander, hip, foot, 0.0034, white());
    rod(lander, V(0, 0.006, 0).addScaledVector(out, 0.05), V(0, -0.05, 0).addScaledVector(out, 0.085), 0.002, steel());
    const side = V(-out.z, 0, out.x);
    for (const k of [-1, 1]) {
      const pad = foot.clone().addScaledVector(side, k * 0.014);
      cyl(lander, 0.011, 0.013, 0.005, steel(), pad.x, pad.y - 0.004, pad.z, 14);
      cyl(lander, 0.0012, 0.0004, 0.014, dark(), pad.x, pad.y - 0.012, pad.z, 6);
    }
  }, 0.4);
  // The MUPUS boom (a thermometer hammered into the ground) and the drill.
  rod(lander, V(0.02, 0.012, 0.05), V(0.06, -0.03, 0.14), 0.0022, steel());
  cyl(lander, 0.0035, 0.0012, 0.03, dark(), 0.062, -0.045, 0.142, 8);
  cyl(lander, 0.004, 0.004, 0.05, steel(), -0.03, -0.022, -0.035, 8);

  // The real thing: the shape of comet 67P measured by Rosetta's navigation camera.
  real(comet, "espace-01/67p.glb", {
    size: 0.96,
    // The comet is as dark as charcoal; a little lighter here so that its relief can be read.
    prepare: (model) =>
      model.traverse((child) => {
        if (child instanceof THREE.Mesh) child.material = mat(0x55504a, 1);
      }),
    // Philae then stands on the real ground: we look for it straight below the lander.
    placed: () => {
      group.updateWorldMatrix(true, true);
      const above = group.localToWorld(V(lander.position.x, 1, lander.position.z));
      const down = V(0, -1, 0).transformDirection(group.matrixWorld);
      const ground = new THREE.Raycaster(above, down).intersectObject(comet, true)[0];
      if (ground) lander.position.y = group.worldToLocal(ground.point).y + 0.068;
    },
  });

  return {
    group,
    tick: (time) => jets.forEach((cone, index) => ((cone.material as THREE.MeshBasicMaterial).opacity = 0.03 + 0.015 * Math.sin(time * 0.9 + index * 2))),
  };
}

/** 2015 · Gravitational waves: two black holes circling each other and the ripples they send through space-time. */
export function ondes(): ExhibitObject {
  const group = new THREE.Group();
  const N = 41;
  const RADIUS = 0.33;
  const positions = new Float32Array(N * N * 3);
  const index: number[] = [];
  const coordinate = (i: number) => (i / (N - 1) - 0.5) * 2 * RADIUS;
  const inside = (i: number, j: number) => Math.hypot(coordinate(i), coordinate(j)) <= RADIUS;
  for (let i = 0; i < N; i += 1) {
    for (let j = 0; j < N; j += 1) {
      const id = i * N + j;
      positions[id * 3] = coordinate(i);
      positions[id * 3 + 2] = coordinate(j);
      if (j < N - 1 && inside(i, j) && inside(i, j + 1)) index.push(id, id + 1);
      if (i < N - 1 && inside(i, j) && inside(i + 1, j)) index.push(id, id + N);
    }
  }
  const geometry = new THREE.BufferGeometry();
  const attribute = new THREE.BufferAttribute(positions, 3);
  attribute.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute("position", attribute);
  geometry.setIndex(index);
  const sheet = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color: 0x8fa0ff, transparent: true, opacity: 0.8 }));
  group.add(sheet);
  hoop(group, RADIUS + 0.008, 0.007, mat(0xc9a45c, 0.3, 1));

  const hole = () => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.SphereGeometry(0.034, 24, 16), new THREE.MeshBasicMaterial({ color: 0x000000 })));
    hoop(g, 0.045, 0.003, glow(0xffd9a0, 2.2)).rotation.x = Math.PI / 2 - 0.5;
    return put(group, g);
  };
  const holes = [hole(), hole()];
  holes[1].scale.setScalar(0.8);

  const SPEED = 2.4; // turns of the pair, in radians per second
  const height = (x: number, z: number, time: number) => {
    const r = Math.hypot(x, z);
    const well = -0.085 / (1 + (r / 0.075) ** 2);
    const fade = Math.min(1, Math.max(0, (r - 0.07) / 0.08)) * (1 - 0.55 * (r / RADIUS));
    return well + 0.02 * fade * Math.sin(r * 44 + 2 * Math.atan2(z, x) - 2 * SPEED * time);
  };
  const update = (time: number) => {
    for (let id = 0; id < N * N; id += 1) positions[id * 3 + 1] = height(positions[id * 3], positions[id * 3 + 2], time);
    attribute.needsUpdate = true;
    holes.forEach((h, k) => {
      const angle = SPEED * time + k * Math.PI;
      const distance = k === 0 ? 0.05 : 0.062;
      h.position.set(Math.cos(angle) * distance, -0.045, Math.sin(angle) * distance);
    });
  };
  update(0);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  group.rotation.x = 0.32;
  return { group, tick: update };
}

/** 2015 · A rocket's first stage back on its landing pad: legs out, grid fins open, nine engines. */
export function fusee(): ExhibitObject {
  const group = new THREE.Group();
  const soot = gradientTexture([[0, "#f5f5f1"], [0.5, "#efefea"], [0.74, "#a5a39e"], [1, "#4f4d49"]]);
  cyl(group, 0.05, 0.05, 0.56, mat(0xffffff, 0.45, 0.1, { map: soot }), 0, 0, 0, 32);
  cyl(group, 0.0508, 0.0508, 0.07, mat(0x16171c, 0.55, 0.3), 0, 0.315, 0, 32); // interstage
  cyl(group, 0.044, 0.044, 0.004, mat(0x08080a, 0.9), 0, 0.351, 0, 32);
  cyl(group, 0.051, 0.051, 0.012, steel(), 0, 0.27, 0, 32);

  around(4, (angle) => {
    const pivot = put(group, new THREE.Group());
    pivot.rotation.y = angle;
    // Grid fins: open lattices that steer the stage on the way down.
    const fin = put(pivot, new THREE.Group(), 0.052, 0.3, 0);
    for (let k = 0; k < 4; k += 1) box(fin, 0.06, 0.012, 0.0016, steel(), 0.032, 0, -0.021 + k * 0.014);
    for (let k = 0; k < 5; k += 1) box(fin, 0.0016, 0.012, 0.044, steel(), 0.004 + k * 0.014, 0, 0);
    // Landing legs: a wide carbon panel and a telescopic strut.
    const hip = V(0.05, -0.12, 0);
    const foot = V(0.2, -0.335, 0);
    const leg = rod(pivot, hip, foot, 0.012, mat(0x1b1c21, 0.5, 0.2), 4);
    leg.scale.set(1, 1, 2.2);
    rod(pivot, V(0.05, -0.27, 0), foot, 0.005, steel());
    cyl(pivot, 0.017, 0.02, 0.008, dark(), foot.x, foot.y - 0.006, foot.z, 16);
  }, Math.PI / 4);

  // Nine engines: eight in a ring and one in the centre.
  const bell = mat(0x3a3b40, 0.4, 0.8);
  cyl(group, 0.05, 0.047, 0.02, dark(), 0, -0.29, 0, 32);
  cyl(group, 0.007, 0.012, 0.03, bell, 0, -0.313, 0, 16);
  around(8, (angle) => cyl(group, 0.007, 0.012, 0.03, bell, Math.cos(angle) * 0.034, -0.313, Math.sin(angle) * 0.034, 16));

  // The pad, with its painted landing circles.
  cyl(group, 0.3, 0.3, 0.014, mat(0x2a2b30, 0.9), 0, -0.352, 0, 48);
  hoop(group, 0.24, 0.006, mat(0xf2f2ee, 0.7), 0, -0.345, 0);
  hoop(group, 0.11, 0.005, mat(0xf2c744, 0.7), 0, -0.345, 0);
  return { group };
}

/** 2019 · The first image of a black hole: a ring of light, brighter on one side, around a shadow. */
export function trouNoir(): ExhibitObject {
  const group = new THREE.Group();
  const shadow = new THREE.Mesh(new THREE.SphereGeometry(0.062, 32, 24), new THREE.MeshBasicMaterial({ color: 0x000000 }));
  group.add(shadow);
  // The glow always faces the visitor, like the published picture.
  const glare = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: ringGlowTexture(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }),
  );
  glare.scale.setScalar(0.62);
  group.add(glare);
  // The real thing: the picture published by the Event Horizon Telescope in 2019.
  // The black sphere is then sized to the shadow seen in the picture.
  realMap(glare.material, "map", "espace-04/m87-eht.jpg", () => {
    glare.scale.setScalar(0.8);
    shadow.scale.setScalar(0.82);
  });
  // Hot gas spiralling in, seen in 3D when you walk around the case.
  const count = 900;
  const positions = new Float32Array(count * 3);
  const colours = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    const r = 0.09 + Math.pow(Math.random(), 1.6) * 0.17;
    const angle = Math.random() * TAU;
    positions.set([Math.cos(angle) * r, (Math.random() - 0.5) * 0.012, Math.sin(angle) * r], i * 3);
    const heat = 1 - (r - 0.09) / 0.17;
    colours.set([1, 0.45 + 0.45 * heat, 0.12 + 0.5 * heat], i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  const gas = new THREE.Points(
    geometry,
    new THREE.PointsMaterial({ size: 0.012, vertexColors: true, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  gas.rotation.set(0.42, 0, 0.18);
  group.add(gas);
  return { group, tick: (time) => (gas.rotation.y = time * 0.5) };
}

/** 2022 · The James Webb telescope: 18 gold hexagonal mirrors above a five-layer sunshield. */
export function webb(): ExhibitObject {
  const group = new THREE.Group();
  // Everything below is the team's scale model: shown at once, then replaced by NASA's own model.
  const maquette = put(group, new THREE.Group());
  const mirror = mat(0xf2c75c, 0.2, 1, { emissive: 0x7a5410, emissiveIntensity: 0.55 });
  const R = 0.034;
  const optics = put(maquette, new THREE.Group(), 0, 0.1, 0);
  const hexagon = new THREE.CylinderGeometry(R * 0.95, R * 0.95, 0.008, 6);
  for (let q = -2; q <= 2; q += 1) {
    for (let r = -2; r <= 2; r += 1) {
      if (Math.abs(q + r) > 2 || (q === 0 && r === 0)) continue;
      const segment = part(optics, hexagon, mirror, R * 1.5 * q, R * Math.sqrt(3) * (r + q / 2), 0);
      segment.rotation.set(Math.PI / 2, Math.PI / 6, 0);
    }
  }
  const back = cyl(optics, 0.15, 0.15, 0.012, dark(), 0, 0, -0.012, 6);
  back.rotation.set(Math.PI / 2, Math.PI / 6, 0);
  // Secondary mirror on its tripod.
  const secondary = cyl(optics, 0.018, 0.018, 0.006, mirror, 0, 0, 0.3, 20);
  secondary.rotation.x = Math.PI / 2;
  for (const [x, y] of [[-0.1, -0.12], [0.1, -0.12], [0, 0.14]] as const) rod(optics, V(x, y, 0), V(0, 0, 0.3), 0.003, dark());
  cyl(optics, 0.012, 0.016, 0.07, dark(), 0, 0, 0.035, 12).rotation.x = Math.PI / 2;
  // Tower between the mirror and the sunshield.
  box(maquette, 0.05, 0.1, 0.05, dark(), 0, -0.08, -0.03);

  // Sunshield: five thin layers the shape of a kite, each a little smaller.
  const bump = foilBump();
  bump.repeat.set(3, 3);
  const outline: [number, number][] = [[-0.46, 0], [-0.24, 0.17], [0.24, 0.17], [0.46, 0], [0.24, -0.17], [-0.24, -0.17]];
  for (let layer = 0; layer < 5; layer += 1) {
    const sheet = slab(maquette, outline, 0.002, mat(layer === 0 ? 0xe4c9e6 : 0xcfd2dc, 0.22, 0.9, { bumpMap: bump, bumpScale: 0.6 }), 0, -0.14 - layer * 0.014, 0.05);
    sheet.rotation.x = Math.PI / 2;
    sheet.scale.setScalar(1 - layer * 0.035);
  }
  // Spacecraft bus, solar array and antenna, on the warm side.
  box(maquette, 0.11, 0.06, 0.11, mat(0xd8a93c, 0.35, 1, { bumpMap: bump, bumpScale: 0.8 }), 0, -0.235, 0.05);
  const array = box(maquette, 0.22, 0.004, 0.07, mat(0xffffff, 0.3, 0.4, { map: solarTexture(8, 2) }), 0, -0.25, -0.1);
  array.rotation.x = -0.35;
  const dish = lathe(maquette, [[0, 0], [0.02, 0.003], [0.035, 0.012]], white(), 0.03, -0.275, 0.07, 24);
  dish.rotation.x = Math.PI;
  group.rotation.set(-0.12, 0.4, 0);
  // NASA's model has flat paint colours: the mirrors and the foils get their metal back.
  real(maquette, "espace-05/jwst.glb", {
    rotate: [0, Math.PI / 2, 0],
    prepare: (model) =>
      model.traverse((child) => {
        if (!(child instanceof THREE.Mesh)) return;
        for (const material of [child.material].flat() as THREE.MeshStandardMaterial[]) {
          if (/gold|TopReflector|mirror/i.test(material.name)) {
            material.color.set(0xf2c75c);
            material.metalness = 1;
            material.roughness = 0.22;
            material.emissive.set(0x7a5410);
            material.emissiveIntensity = 0.45;
          } else if (/Foil|silver/i.test(material.name)) {
            material.metalness = 0.85;
            material.roughness = 0.32;
          }
        }
      }),
  });
  return { group };
}

/** 2038 (imagined) · A salad grown on the Moon: lettuces in lunar soil under a pressurised dome. */
export function saladeLunaire(): ExhibitObject {
  const group = new THREE.Group();
  cyl(group, 0.27, 0.29, 0.06, mat(0x3a3d4a, 0.5, 0.6), 0, -0.03, 0, 40);
  hoop(group, 0.262, 0.012, steel(), 0, 0.005, 0);
  const soil = rockTextures("#8a8884", "#c4c1ba", "#4a4845", 14);
  const ground = part(group, lumpy(0.24, (d) => 1 + 0.05 * noise(d, 5, 4)), mat(0xffffff, 1, 0, { map: soil.map, bumpMap: soil.bumpMap, bumpScale: 1.4 }), 0, 0, 0);
  ground.scale.y = 0.2;
  const greens = [mat(0x4fb35a, 0.55), mat(0x76c96a, 0.55), mat(0x3a9a4c, 0.6)];
  const leaf = new THREE.SphereGeometry(0.05, 14, 10);
  for (const [x, z, size] of [[-0.09, 0.04, 1], [0.1, 0.07, 0.85], [0.02, -0.1, 0.9]] as const) {
    const plant = put(group, new THREE.Group(), x, 0.045, z);
    plant.scale.setScalar(size);
    for (let ring = 0; ring < 3; ring += 1) {
      around(6 - ring, (angle, i) => {
        const pivot = put(plant, new THREE.Group());
        pivot.rotation.y = angle;
        const blade = part(pivot, leaf, greens[(i + ring) % 3], 0.036 - ring * 0.008, 0.012 + ring * 0.016, 0);
        blade.scale.set(1, 0.16, 0.62);
        blade.rotation.z = 0.35 + ring * 0.42;
      }, ring * 0.5);
    }
  }
  // Grow light and its supports, then the dome.
  hoop(group, 0.15, 0.007, glow(0xd58cff, 1.5), 0, 0.2, 0);
  around(3, (angle) => rod(group, V(Math.cos(angle) * 0.15, 0.2, Math.sin(angle) * 0.15), V(Math.cos(angle) * 0.24, 0.02, Math.sin(angle) * 0.24), 0.004, steel()));
  part(group, new THREE.SphereGeometry(0.262, 40, 20, 0, TAU, 0, Math.PI / 2), glass(0xdfe8ff, 0.16), 0, 0.005, 0);
  return { group };
}

/** 2041 (imagined) · A radio observatory on the far side of the Moon: a lander with four long antennas. */
export function observatoireLunaire(): ExhibitObject {
  const group = new THREE.Group();
  const soil = rockTextures("#84827e", "#bdbab3", "#403e3b", 30);
  const ground = part(group, lumpy(0.34, (d) => 1 + 0.04 * noise(d, 4, 6)), mat(0xffffff, 1, 0, { map: soil.map, bumpMap: soil.bumpMap, bumpScale: 2 }), 0, -0.06, 0);
  ground.scale.y = 0.16;
  const lander = put(group, new THREE.Group(), 0, 0.075, 0);
  const foil = mat(0xd8a93c, 0.35, 1, { bumpMap: foilBump(), bumpScale: 1 });
  cyl(lander, 0.075, 0.075, 0.06, foil, 0, 0.03, 0, 8);
  cyl(lander, 0.08, 0.08, 0.006, steel(), 0, 0.062, 0, 8);
  around(4, (angle) => {
    const out = V(Math.cos(angle), 0, Math.sin(angle));
    const foot = V(0, -0.075, 0).addScaledVector(out, 0.15);
    rod(lander, V(0, 0.02, 0).addScaledVector(out, 0.07), foot, 0.005, steel());
    rod(lander, V(0, 0.055, 0).addScaledVector(out, 0.07), foot.clone().lerp(V(0, 0.02, 0).addScaledVector(out, 0.07), 0.45), 0.003, steel());
    cyl(lander, 0.02, 0.024, 0.006, steel(), foot.x, foot.y, foot.z, 14);
  }, Math.PI / 4);
  // Four long antennas listening to the radio sky, on a turntable.
  cyl(lander, 0.02, 0.024, 0.03, dark(), 0, 0.08, 0, 16);
  around(4, (angle) => {
    const out = V(Math.cos(angle), 0.08, Math.sin(angle)).normalize();
    rod(lander, V(0, 0.09, 0), V(0, 0.09, 0).addScaledVector(out, 0.36), 0.0028, white());
  });
  const panel = box(lander, 0.13, 0.004, 0.09, mat(0xffffff, 0.3, 0.4, { map: solarTexture(4, 3) }), 0.05, 0.1, 0.085);
  panel.rotation.set(0.7, 0, 0);
  box(lander, 0.04, 0.03, 0.04, white(), -0.03, 0.08, -0.03);
  ball(lander, 0.006, glow(0x8fe3ff, 2), -0.03, 0.1, -0.03, 10);
  return { group };
}
