// Salle Planète: one model per exhibit, built in code (original work).

import * as THREE from "three";
import { TAU, V, around, ball, box, copies, cyl, dark, glass, glow, hoop, lathe, lumpy, mat, noise, part, put, rod, steel, type ExhibitObject } from "../kit";
import { real, realMap } from "../assets";
import { earthTexture, gradientTexture, ozoneTexture, rockTextures, solarTexture } from "../textures";

/** A globe of the Earth, tilted on its axis. */
function globe(parent: THREE.Object3D, radius: number, night = false, clouds = false) {
  const tilt = put(parent, new THREE.Group());
  tilt.rotation.z = 0.41; // 23.4 degrees
  // Continents drawn by hand first; then NASA's satellite maps (Blue Marble, relief, night lights).
  const surface = mat(0xffffff, night ? 0.9 : 0.62, 0.05, { map: earthTexture(night), bumpScale: 2.5 });
  const earth = part(tilt, new THREE.SphereGeometry(radius, 56, 36), surface);
  realMap(surface, "map", night ? "terre/earth-night.jpg" : "terre/earth-colour.jpg");
  if (!night) realMap(surface, "bumpMap", "terre/earth-relief.jpg");
  // Clouds only exist as a real map: the layer stays hidden until it has arrived.
  let sky: THREE.Mesh | null = null;
  if (clouds) {
    const veil = mat(0xffffff, 0.9, 0, { transparent: true, depthWrite: false });
    const layer = part(tilt, new THREE.SphereGeometry(radius * 1.012, 56, 36), veil);
    layer.castShadow = false;
    layer.visible = false;
    realMap(veil, "alphaMap", "terre/earth-clouds.jpg", () => (layer.visible = true));
    sky = layer;
  }
  return { tilt, earth, sky };
}

/** 2015 · The Paris Agreement: one planet, on a desk globe every country can gather around. */
export function accordParis(): ExhibitObject {
  const group = new THREE.Group();
  const brass = mat(0xc9a45c, 0.3, 1);
  const { tilt, earth, sky } = globe(group, 0.2, false, true);
  // Thin blue line of the atmosphere.
  part(tilt, new THREE.SphereGeometry(0.208, 40, 24), mat(0x7fb8ff, 0.4, 0, { transparent: true, opacity: 0.16, side: THREE.BackSide, depthWrite: false }));
  // Meridian ring, axis and stand.
  const meridian = part(tilt, new THREE.TorusGeometry(0.228, 0.006, 10, 72, Math.PI), brass);
  meridian.rotation.z = -Math.PI / 2;
  rod(tilt, V(0, -0.235, 0), V(0, 0.235, 0), 0.004, brass);
  ball(tilt, 0.011, brass, 0, 0.238, 0, 12);
  cyl(group, 0.012, 0.016, 0.08, brass, -0.085, -0.265, 0, 16);
  lathe(group, [[0, 0], [0.13, 0], [0.135, 0.012], [0.07, 0.03], [0.02, 0.04], [0, 0.04]], mat(0x2b2118, 0.5, 0.1), -0.085, -0.34, 0);
  return {
    group,
    tick: (time) => {
      earth.rotation.y = time * 0.25;
      if (sky) sky.rotation.y = time * 0.28; // the clouds drift a little faster than the ground
    },
  };
}

/** 2020 · Cheap solar power: two photovoltaic panels on their ground mount. */
export function panneauxSolaires(): ExhibitObject {
  const group = new THREE.Group();
  const cells = mat(0xffffff, 0.18, 0.35, { map: solarTexture(6, 10), envMapIntensity: 1.6 });
  const aluminium = mat(0xcfd3da, 0.35, 0.9);
  const array = put(group, new THREE.Group(), 0, 0.03, 0);
  array.rotation.x = -0.6;
  for (const side of [-1, 1]) {
    const panel = put(array, new THREE.Group(), side * 0.142, 0, 0);
    box(panel, 0.27, 0.014, 0.45, aluminium);
    const face = part(panel, new THREE.PlaneGeometry(0.255, 0.435), cells, 0, 0.0075, 0);
    face.rotation.x = -Math.PI / 2;
    box(panel, 0.05, 0.012, 0.04, dark(), 0, -0.012, -0.15); // junction box
  }
  for (const z of [-0.12, 0.12]) box(array, 0.58, 0.016, 0.02, aluminium, 0, -0.016, z);
  for (const x of [-0.2, 0.2]) {
    rod(group, V(x, -0.2, 0.11), V(x, -0.06, 0.11), 0.008, aluminium);
    rod(group, V(x, -0.2, -0.1), V(x, 0.085, -0.1), 0.008, aluminium);
    rod(group, V(x, -0.2, 0.11), V(x, 0.02, -0.1), 0.005, aluminium);
    box(group, 0.06, 0.02, 0.3, mat(0x8d8f94, 0.9), x, -0.21, 0);
  }
  // A strip of ground: the panels share the land with grass.
  const ground = box(group, 0.7, 0.02, 0.5, mat(0x5d8f4e, 0.95), 0, -0.23, 0);
  ground.receiveShadow = true;
  return { group };
}

/** 2023 · The ozone layer is healing: the Earth, its protective veil and a satellite keeping watch. */
export function ozone(): ExhibitObject {
  const group = new THREE.Group();
  const { tilt, earth } = globe(group, 0.19);
  tilt.rotation.set(-0.95, 0, 0.2); // South Pole turned towards the visitor: that is where the hole was
  const veil = part(
    tilt,
    new THREE.SphereGeometry(0.222, 48, 32),
    new THREE.MeshBasicMaterial({ map: ozoneTexture(), transparent: true, depthWrite: false, side: THREE.DoubleSide }),
  );
  // The edge of the thinning area, closing year after year.
  const edge = hoop(tilt, 0.085, 0.004, glow(0xff9bd6, 1.6), 0, -0.206, 0);
  // A satellite on a polar orbit.
  const orbit = put(group, new THREE.Group());
  orbit.rotation.z = 1.25;
  const satellite = put(orbit, new THREE.Group(), 0.3, 0, 0);
  box(satellite, 0.03, 0.03, 0.045, mat(0xd8a93c, 0.35, 1));
  const wing = box(satellite, 0.004, 0.035, 0.09, mat(0xffffff, 0.3, 0.4, { map: solarTexture(2, 5) }), 0, 0, 0.07);
  wing.rotation.z = 0.3;
  cyl(satellite, 0.008, 0.012, 0.014, steel(), -0.02, 0, 0, 12).rotation.z = Math.PI / 2;
  // The real one: Aura, NASA's satellite that has measured the ozone layer since 2004.
  real(satellite, "planete-03/aura.glb", { rotate: [Math.PI / 2, 0, 0], size: 1.7 });
  hoop(orbit, 0.3, 0.0012, mat(0x9aa6ff, 0.6, 0, { transparent: true, opacity: 0.5 }));
  return {
    group,
    tick: (time) => {
      earth.rotation.y = time * 0.2;
      veil.rotation.y = time * 0.05;
      orbit.rotation.y = time * 0.55;
      edge.scale.setScalar(1 - 0.12 * (0.5 + 0.5 * Math.sin(time * 0.8)));
    },
  };
}

/** 2024 · The Iberian lynx: a bronze statuette (tufted ears, side whiskers, short black-tipped tail). */
export function lynx(): ExhibitObject {
  const group = new THREE.Group();
  const bronze = mat(0x9a6a3a, 0.42, 0.85);
  const patina = mat(0x2a211a, 0.5, 0.6);
  const sculpt = (r: number, sx: number, sy: number, sz: number, x: number, y: number, z: number, m = bronze) => {
    const piece = ball(group, r, m, x, y, z, 28);
    piece.scale.set(sx, sy, sz);
    return piece;
  };
  // Sitting pose, facing +x.
  sculpt(0.12, 1.0, 1.25, 0.95, -0.03, -0.02, 0).rotation.z = -0.25; // haunches and back
  sculpt(0.09, 0.9, 1.35, 0.9, 0.07, 0.06, 0).rotation.z = -0.1; // chest
  sculpt(0.075, 1.0, 0.95, 1.0, 0.115, 0.215, 0); // head
  sculpt(0.04, 1.15, 0.75, 0.95, 0.18, 0.195, 0); // muzzle
  ball(group, 0.01, patina, 0.224, 0.203, 0, 10); // nose
  for (const side of [-1, 1]) {
    ball(group, 0.009, mat(0xd9b24c, 0.2, 0.9), 0.172, 0.238, side * 0.032, 10); // eyes
    // Ears with their black tufts.
    const ear = part(group, new THREE.ConeGeometry(0.03, 0.075, 14), bronze, 0.09, 0.3, side * 0.045);
    ear.rotation.set(side * 0.22, 0, 0.12);
    const tuft = part(group, new THREE.ConeGeometry(0.006, 0.045, 8), patina, 0.083, 0.355, side * 0.054);
    tuft.rotation.set(side * 0.3, 0, 0.2);
    // The ruff: long whiskers on each side of the face.
    const ruff = part(group, new THREE.ConeGeometry(0.03, 0.085, 12), bronze, 0.125, 0.165, side * 0.062);
    ruff.rotation.set(side * 2.5, 0, 0.25);
    // Front legs, straight, and folded hind legs.
    rod(group, V(0.11, 0.02, side * 0.04), V(0.125, -0.165, side * 0.045), 0.022, bronze, 14);
    sculpt(0.028, 1.4, 0.6, 1, 0.14, -0.172, side * 0.045);
    sculpt(0.06, 1.25, 0.9, 0.7, -0.01, -0.12, side * 0.075);
    sculpt(0.026, 1.6, 0.6, 1, 0.06, -0.172, side * 0.085);
  }
  // Short tail with a dark tip.
  rod(group, V(-0.13, -0.13, 0), V(-0.2, -0.155, 0.02), 0.018, bronze, 12);
  ball(group, 0.02, patina, -0.208, -0.157, 0.022, 12);
  // The spotted coat, as dark inlays.
  const coat = put(group, new THREE.Group(), -0.03, -0.02, 0);
  coat.rotation.z = -0.25;
  copies(coat, new THREE.SphereGeometry(0.008, 8, 6), patina, 40, (i, o) => {
    const t = -0.75 + 1.5 * ((i + 0.5) / 40);
    const a = i * 2.399963;
    const r = Math.sqrt(1 - t * t);
    // Sunk into the bronze so that only a shallow cap shows: inlays, not studs.
    o.position.set(Math.cos(a) * r * 0.114, t * 0.143, Math.sin(a) * r * 0.108);
    o.scale.setScalar(1.2);
  });
  // A rock to sit on.
  const stone = rockTextures("#6d6a63", "#a8a398", "#2d2b28", 6);
  part(group, lumpy(0.2, (d) => 1 + 0.12 * noise(d, 3, 9)), mat(0xffffff, 0.95, 0, { map: stone.map, bumpMap: stone.bumpMap, bumpScale: 1.4 }), 0, -0.23, 0).scale.set(1.15, 0.3, 0.9);
  return { group };
}

/** 2026 · The High Seas Treaty: a block of open ocean with a whale, a shoal of fish and the seabed. */
export function hauteMer(): ExhibitObject {
  const group = new THREE.Group();
  const W = 0.5;
  const H = 0.4;
  // Water: a see-through block, darker towards the bottom.
  const sea = part(group, new THREE.BoxGeometry(W, H, W * 0.7), mat(0x2f7fb8, 0.1, 0, { transparent: true, opacity: 0.26, depthWrite: false, map: gradientTexture([[0, "#bfe6ff"], [1, "#0c3a66"]]) }));
  sea.castShadow = false;
  // Surface with moving swell.
  const surface = part(group, new THREE.PlaneGeometry(W, W * 0.7, 26, 18), mat(0x8fd0ff, 0.08, 0.1, { transparent: true, opacity: 0.7, side: THREE.DoubleSide }), 0, H / 2, 0);
  surface.rotation.x = -Math.PI / 2;
  const rest = Float32Array.from(surface.geometry.attributes.position.array);
  // Seabed.
  const sand = rockTextures("#b9a67c", "#e3d5ae", "#6f6243", 4);
  const bed = part(group, new THREE.BoxGeometry(W, 0.03, W * 0.7), mat(0xffffff, 1, 0, { map: sand.map, bumpMap: sand.bumpMap, bumpScale: 1 }), 0, -H / 2 - 0.015, 0);
  bed.receiveShadow = true;
  for (const [x, z, h, c] of [[-0.18, 0.08, 0.07, 0xe86a92], [-0.14, -0.06, 0.05, 0xffa94d], [0.19, 0.1, 0.06, 0xb07cf0]] as const) {
    around(5, (angle) => rod(group, V(x, -H / 2, z), V(x + Math.cos(angle) * 0.02, -H / 2 + h * (0.7 + 0.3 * Math.sin(angle * 3)), z + Math.sin(angle) * 0.02), 0.005, mat(c, 0.7), 6));
  }
  // A humpback whale: long body, knobbly head, very long flippers, wide tail.
  const whale = put(group, new THREE.Group(), 0, 0.02, 0);
  const skin = mat(0x2c3e55, 0.55, 0.1);
  const belly = mat(0xd9dee4, 0.6);
  const body = lathe(whale, [[0, -0.17], [0.022, -0.16], [0.04, -0.12], [0.05, -0.05], [0.047, 0.02], [0.034, 0.09], [0.018, 0.15], [0.008, 0.185], [0, 0.19]], skin, 0, 0, 0, 28);
  body.rotation.z = Math.PI / 2; // head towards +x
  body.scale.z = 0.9;
  const under = ball(whale, 0.045, belly, 0.04, -0.012, 0, 24);
  under.scale.set(2.3, 0.75, 0.82);
  for (const side of [-1, 1]) {
    const flipper = ball(whale, 0.02, skin, 0.045, -0.03, side * 0.07, 16);
    flipper.scale.set(1.1, 0.3, 3.4);
    flipper.rotation.set(side * 0.35, side * -0.5, 0);
    const fluke = ball(whale, 0.02, skin, -0.2, 0.0, side * 0.035, 16);
    fluke.scale.set(1.3, 0.25, 2.3);
    fluke.rotation.y = side * 0.5;
    ball(whale, 0.004, mat(0x0c0d12, 0.3), 0.115, 0.012, side * 0.036, 8);
  }
  const fin = part(whale, new THREE.ConeGeometry(0.012, 0.03, 8), skin, -0.07, 0.045, 0);
  fin.rotation.z = 0.7;
  // A shoal of small fish.
  const shoal = put(group, new THREE.Group(), 0, -0.07, 0);
  copies(shoal, new THREE.ConeGeometry(0.005, 0.022, 6), mat(0xcfd8e3, 0.3, 0.8), 34, (i, o) => {
    const a = i * 2.399963;
    o.position.set(-0.12 + Math.cos(a) * 0.05 * ((i % 5) / 5 + 0.3), Math.sin(i * 1.7) * 0.04, Math.sin(a) * 0.06);
    o.rotation.z = -Math.PI / 2;
  });
  return {
    group,
    tick: (time) => {
      const position = surface.geometry.attributes.position;
      for (let i = 0; i < position.count; i += 1) {
        const x = rest[i * 3];
        const y = rest[i * 3 + 1];
        position.setZ(i, 0.008 * Math.sin(x * 26 + time * 1.6) + 0.006 * Math.sin(y * 34 - time * 1.2));
      }
      position.needsUpdate = true;
      whale.position.set(Math.sin(time * 0.35) * 0.03, 0.02 + Math.sin(time * 0.7) * 0.012, 0);
      whale.rotation.z = Math.cos(time * 0.7) * 0.07;
      shoal.position.x = Math.sin(time * 0.5) * 0.05;
    },
  };
}

/** 2030 (imagined) · 30 % of the planet protected: ten tiles of land and sea, three of them left to thrive. */
export function airesProtegees(): ExhibitObject {
  const group = new THREE.Group();
  const R = 0.085;
  const tile = new THREE.CylinderGeometry(R * 0.96, R * 0.96, 1, 6);
  const cells: [number, number][] = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1], [2, -1], [-2, 1], [1, 1]];
  const kinds = ["forest", "bare", "bare", "sea", "bare", "bare", "reef", "bare", "bare", "bare"];
  const trunk = mat(0x6b4a2e, 0.9);
  const leaves = [mat(0x3f9a4f, 0.7), mat(0x58b560, 0.7), mat(0x2f7f44, 0.75)];
  cells.forEach(([q, r], index) => {
    const x = R * 1.5 * q;
    const z = R * Math.sqrt(3) * (r + q / 2);
    const kind = kinds[index];
    const protectedTile = kind === "forest" || kind === "reef";
    const height = kind === "sea" || kind === "reef" ? 0.05 : kind === "forest" ? 0.085 : 0.06 + (index % 3) * 0.008;
    const colour = kind === "sea" ? 0x7d8aa0 : kind === "reef" ? 0x2f86c8 : kind === "forest" ? 0x4f9a52 : [0x8f7b5d, 0x7d6c53, 0x9c8766][index % 3];
    const block = part(group, tile, mat(colour, 0.85), x, height / 2 - 0.1, z);
    block.scale.y = height;
    const top = height - 0.1;
    if (protectedTile) hoop(group, R * 0.86, 0.005, glow(0xfff2b0, 1.3), x, top + 0.004, z);
    if (kind === "forest") {
      for (let k = 0; k < 7; k += 1) {
        const a = k * 2.399963;
        const d = 0.012 + (k / 7) * 0.05;
        const size = 0.7 + ((k * 37) % 10) / 20;
        cyl(group, 0.004, 0.005, 0.03 * size, trunk, x + Math.cos(a) * d, top + 0.015 * size, z + Math.sin(a) * d, 6);
        part(group, new THREE.ConeGeometry(0.02 * size, 0.06 * size, 8), leaves[k % 3], x + Math.cos(a) * d, top + 0.055 * size, z + Math.sin(a) * d);
      }
    }
    if (kind === "reef") {
      // Coloured pebbles first; then a real staghorn coral, scanned by the Smithsonian.
      const reef = put(group, new THREE.Group(), x, top, z);
      for (let k = 0; k < 8; k += 1) {
        const a = k * 2.399963;
        const d = 0.01 + (k / 8) * 0.05;
        ball(reef, 0.012 + (k % 3) * 0.004, mat([0xe86a92, 0xffa94d, 0xb07cf0, 0xf2d16b][k % 4], 0.7), Math.cos(a) * d, 0.008, Math.sin(a) * d, 10);
      }
      real(reef, "planete-f1/coral.glb", {
        onFloor: true,
        size: 2.4,
        // The scan is a bleached museum skeleton: a warm tint brings back the colour of living staghorn coral.
        prepare: (model) =>
          model.traverse((child) => {
            if (child instanceof THREE.Mesh) (child.material as THREE.MeshStandardMaterial).color.set(0xf0a070);
          }),
      });
      const water = part(group, tile, glass(0x8fd0ff, 0.28), x, top + 0.02, z);
      water.scale.y = 0.04;
    }
    if (kind === "sea") {
      const water = part(group, tile, glass(0x8fb0cf, 0.25), x, top + 0.012, z);
      water.scale.y = 0.024;
    }
  });
  return { group };
}

/** 2039 (imagined) · Fusion: a tokamak cut open, magnetic coils around a ring of glowing plasma. */
export function tokamak(): ExhibitObject {
  const group = new THREE.Group();
  const MAJOR = 0.17;
  const OPEN = TAU * 0.78; // one quarter is cut away so the plasma can be seen
  const vessel = part(group, new THREE.TorusGeometry(MAJOR, 0.085, 20, 72, OPEN), mat(0x9aa3ad, 0.35, 0.85, { side: THREE.DoubleSide }));
  vessel.rotation.x = Math.PI / 2;
  const lining = part(group, new THREE.TorusGeometry(MAJOR, 0.078, 16, 72, OPEN), mat(0x4a4d57, 0.7, 0.4, { side: THREE.BackSide }));
  lining.rotation.x = Math.PI / 2;
  const plasma = part(group, new THREE.TorusGeometry(MAJOR, 0.042, 16, 96), glow(0xe58cff, 2.2));
  plasma.rotation.x = Math.PI / 2;
  const core = part(group, new THREE.TorusGeometry(MAJOR, 0.02, 10, 96), glow(0xfff0ff, 3));
  core.rotation.x = Math.PI / 2;
  // D-shaped coils around the vessel (only where it is not cut away).
  const copper = mat(0xc97a45, 0.35, 0.9);
  const outline: [number, number][] = [];
  for (let i = 0; i <= 28; i += 1) {
    const a = (i / 28) * TAU;
    outline.push([0.118 * Math.max(-0.8, Math.cos(a)), 0.14 * Math.sin(a)]);
  }
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  shape.holes.push(new THREE.Path(outline.map(([x, y]) => new THREE.Vector2(x * 0.84, y * 0.84))));
  const coil = new THREE.ExtrudeGeometry(shape, { depth: 0.022, bevelEnabled: false });
  coil.translate(0, 0, -0.011);
  const COILS = 18;
  for (let i = 0; i < COILS; i += 1) {
    const angle = (i / COILS) * TAU;
    if (angle > OPEN - 0.1 || angle < 0.1) continue;
    const pivot = put(group, new THREE.Group());
    pivot.rotation.y = -angle;
    part(pivot, coil, copper, MAJOR, 0, 0);
  }
  // Central solenoid, rings and base.
  cyl(group, 0.045, 0.045, 0.34, mat(0xb86f3f, 0.4, 0.85), 0, 0, 0, 28);
  for (const y of [-0.16, 0.16]) hoop(group, 0.3, 0.012, steel(), 0, y, 0, OPEN);
  cyl(group, 0.33, 0.35, 0.03, mat(0x3a3d4a, 0.6, 0.5), 0, -0.2, 0, 48);
  around(6, (angle) => box(group, 0.03, 0.05, 0.03, dark(), Math.cos(angle) * 0.3, -0.18, Math.sin(angle) * 0.3));
  return {
    group,
    tick: (time) => {
      (plasma.material as THREE.MeshStandardMaterial).emissiveIntensity = 2 + 0.5 * Math.sin(time * 2.3);
      core.rotation.z = time * 1.5;
    },
  };
}
