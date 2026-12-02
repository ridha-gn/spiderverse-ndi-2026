// Salle Société: one model per exhibit, built in code (original work).

import * as THREE from "three";
import { TAU, V, around, ball, box, cyl, dark, glass, glow, hoop, lathe, mat, part, put, rod, steel, tube, white, type ExhibitObject } from "../kit";
import { real, realMap } from "../assets";
import { brailleTextures, chartTexture, earthTexture } from "../textures";

/** 2006 · Rights of persons with disabilities: a wheelchair and a page of Braille, tools of autonomy. */
export function fauteuil(): ExhibitObject {
  const group = new THREE.Group();
  const frame = mat(0x2f6fd0, 0.35, 0.6);
  const tyre = mat(0x17181c, 0.85);
  const fabric = mat(0x1f2230, 0.9);
  const chair = put(group, new THREE.Group(), -0.03, 0, 0);
  for (const side of [-1, 1]) {
    const z = side * 0.15;
    // Big wheel: tyre, push rim, hub and spokes.
    const wheel = put(chair, new THREE.Group(), -0.03, -0.07, z);
    part(wheel, new THREE.TorusGeometry(0.15, 0.012, 10, 48), tyre);
    part(wheel, new THREE.TorusGeometry(0.128, 0.005, 8, 48), steel(), 0, 0, side * 0.022);
    cyl(wheel, 0.016, 0.016, 0.03, steel(), 0, 0, 0, 14).rotation.x = Math.PI / 2;
    around(12, (angle) => rod(wheel, V(0, 0, 0), V(Math.cos(angle) * 0.145, Math.sin(angle) * 0.145, 0), 0.0016, steel(), 4));
    // Caster wheel at the front.
    part(chair, new THREE.TorusGeometry(0.035, 0.01, 8, 24), tyre, 0.17, -0.185, z * 0.85);
    rod(chair, V(0.17, -0.185, z * 0.85), V(0.16, -0.1, z * 0.85), 0.006, frame);
    // Side frame: seat rail, back post with handle, front post down to the footrest.
    rod(chair, V(-0.07, 0.0, z * 0.9), V(0.16, 0.0, z * 0.9), 0.008, frame);
    rod(chair, V(-0.07, -0.08, z * 0.9), V(-0.1, 0.22, z * 0.9), 0.008, frame);
    rod(chair, V(-0.1, 0.22, z * 0.9), V(-0.16, 0.225, z * 0.9), 0.008, frame);
    rod(chair, V(-0.125, 0.225, z * 0.9), V(-0.17, 0.225, z * 0.9), 0.011, tyre);
    rod(chair, V(0.16, 0.0, z * 0.9), V(0.2, -0.16, z * 0.8), 0.008, frame);
    rod(chair, V(-0.05, -0.08, z * 0.9), V(0.16, -0.1, z * 0.85), 0.006, frame);
    box(chair, 0.07, 0.006, 0.07, dark(), 0.225, -0.165, z * 0.6); // footplate
    rod(chair, V(-0.05, 0.085, z * 0.9), V(0.1, 0.085, z * 0.9), 0.009, fabric); // armrest
    rod(chair, V(0.08, 0.0, z * 0.9), V(0.08, 0.085, z * 0.9), 0.006, frame);
  }
  box(chair, 0.22, 0.02, 0.27, fabric, 0.05, 0.005, 0);
  const back = box(chair, 0.012, 0.17, 0.27, fabric, -0.09, 0.13, 0);
  back.rotation.z = 0.1;
  rod(chair, V(-0.03, -0.07, -0.135), V(-0.03, -0.07, 0.135), 0.006, steel());
  // The real thing: a wheelchair scanned for Poly Haven.
  real(chair, "societe-01/wheelchair_01_1k.gltf", { rotate: [0, Math.PI / 2, 0], onFloor: true, size: 0.9 });
  // A Braille page on a small lectern.
  const braille = brailleTextures();
  const page = put(group, new THREE.Group(), 0.3, -0.11, 0.07);
  page.rotation.set(-0.9, -0.5, 0);
  box(page, 0.16, 0.2, 0.006, mat(0xffffff, 0.9, 0, { map: braille.map, bumpMap: braille.bumpMap, bumpScale: 3 }));
  rod(group, V(0.3, -0.2, 0.07), V(0.3, -0.12, 0.06), 0.006, steel());
  cyl(group, 0.05, 0.055, 0.01, dark(), 0.3, -0.205, 0.07, 20);
  return { group };
}

/** 2007 · Galaxy Zoo: a spiral galaxy, and the magnifying glass of the volunteers who sorted a million of them. */
export function galaxie(): ExhibitObject {
  const group = new THREE.Group();
  const count = 4200;
  const positions = new Float32Array(count * 3);
  const colours = new Float32Array(count * 3);
  const colour = new THREE.Color();
  for (let i = 0; i < count; i += 1) {
    const bulge = i < count * 0.22;
    const t = Math.pow(Math.random(), bulge ? 2.2 : 0.75);
    const r = bulge ? t * 0.07 : 0.04 + t * 0.27;
    const arm = Math.floor(Math.random() * 2) * Math.PI;
    const angle = bulge ? Math.random() * TAU : arm + r * 13 + (Math.random() - 0.5) * (0.5 + 0.9 * (1 - t));
    const thickness = bulge ? 0.035 * (1 - t) : 0.012;
    positions.set([Math.cos(angle) * r, (Math.random() - 0.5) * thickness * 2, Math.sin(angle) * r], i * 3);
    if (bulge) colour.setRGB(1, 0.86, 0.6);
    else if (Math.random() < 0.08) colour.setRGB(1, 0.55, 0.7);
    else colour.setRGB(0.62 + 0.2 * Math.random(), 0.74 + 0.15 * Math.random(), 1);
    colours.set([colour.r, colour.g, colour.b], i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  const stars = new THREE.Points(
    geometry,
    new THREE.PointsMaterial({ size: 0.011, vertexColors: true, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  const disc = put(group, new THREE.Group());
  disc.rotation.set(0.5, 0, 0.25);
  disc.add(stars);
  ball(disc, 0.022, glow(0xffe2a8, 2.4), 0, 0, 0, 16);
  // The magnifying glass.
  const loupe = put(group, new THREE.Group(), 0.16, -0.02, 0.2);
  loupe.rotation.set(0.15, -0.5, 0);
  part(loupe, new THREE.TorusGeometry(0.1, 0.01, 12, 48), mat(0xc9a45c, 0.3, 1));
  const lens = part(loupe, new THREE.SphereGeometry(0.1, 32, 16), glass(0xdff3ff, 0.16));
  lens.scale.z = 0.12;
  rod(loupe, V(0.075, -0.075, 0), V(0.19, -0.19, 0), 0.013, mat(0x3b2a1a, 0.6));
  cyl(loupe, 0.016, 0.016, 0.02, mat(0xc9a45c, 0.3, 1), 0.078, -0.078, 0, 14).rotation.z = Math.PI / 4;
  return { group, tick: (time) => (stars.rotation.y = time * 0.12) };
}

/** 2009 · The first Repair Café: a toaster on the bench, opened up, with the tools that give it a second life. */
export function reparation(): ExhibitObject {
  const group = new THREE.Group();
  const chrome = mat(0xd9dce1, 0.18, 1);
  const toaster = put(group, new THREE.Group(), -0.06, 0, 0);
  box(toaster, 0.3, 0.17, 0.15, chrome, 0, -0.06, 0);
  for (const side of [-1, 1]) {
    const cheek = cyl(toaster, 0.075, 0.075, 0.3, chrome, 0, 0.025, 0, 28);
    cheek.rotation.z = Math.PI / 2;
    cheek.scale.set(0.45, 1, 1);
    box(toaster, 0.2, 0.012, 0.03, mat(0x0c0d12, 0.6), 0, 0.058, side * 0.035); // slots
    cyl(toaster, 0.012, 0.014, 0.012, dark(), side * 0.12, -0.151, 0.05, 10);
    cyl(toaster, 0.012, 0.014, 0.012, dark(), side * 0.12, -0.151, -0.05, 10);
  }
  box(toaster, 0.3, 0.02, 0.16, dark(), 0, -0.14, 0);
  box(toaster, 0.012, 0.09, 0.02, dark(), 0.156, -0.03, 0); // lever slot
  box(toaster, 0.03, 0.02, 0.05, dark(), 0.17, 0.0, 0); // lever
  cyl(toaster, 0.018, 0.018, 0.012, dark(), 0.158, -0.1, 0.045, 16).rotation.z = Math.PI / 2;
  // The side panel taken off, showing the heating wires.
  const panel = box(group, 0.26, 0.15, 0.006, chrome, -0.06, -0.12, 0.17);
  panel.rotation.x = 1.25;
  for (let i = 0; i < 5; i += 1) rod(toaster, V(-0.12, -0.11 + i * 0.03, 0.076), V(0.12, -0.11 + i * 0.03, 0.076), 0.002, glow(0xff7a3a, i % 2 ? 0.5 : 1.1), 5);
  tube(group, [V(-0.21, -0.12, -0.03), V(-0.27, -0.15, -0.08), V(-0.24, -0.15, -0.16), V(-0.14, -0.15, -0.19)], 0.006, mat(0x17181c, 0.8));
  box(group, 0.03, 0.022, 0.04, white(), -0.125, -0.15, -0.19);
  // Screwdriver.
  const driver = put(group, new THREE.Group(), 0.2, -0.14, 0.08);
  driver.rotation.set(0, 0.6, Math.PI / 2 - 0.08);
  cyl(driver, 0.016, 0.018, 0.1, mat(0xd0342c, 0.5), 0, 0.05, 0, 12);
  cyl(driver, 0.0045, 0.0045, 0.14, steel(), 0, -0.07, 0, 8);
  box(driver, 0.009, 0.014, 0.002, steel(), 0, -0.145, 0);
  real(driver, "societe-03/screwdriver_1k.gltf");
  // Spanner (then a real pair of pliers, like the screwdriver scanned for Poly Haven).
  const spanner = put(group, new THREE.Group(), 0.17, -0.152, -0.09);
  spanner.rotation.set(Math.PI / 2, 0, 0.9);
  box(spanner, 0.022, 0.18, 0.006, steel());
  for (const end of [-1, 1]) {
    const jaw = part(spanner, new THREE.TorusGeometry(0.02, 0.008, 6, 16, Math.PI * 1.4), steel(), 0, end * 0.1, 0);
    jaw.rotation.z = end > 0 ? -0.2 - Math.PI * 0.2 : Math.PI - 0.2 - Math.PI * 0.2;
  }
  real(spanner, "societe-03/pliers_1k.gltf");
  // A few screws and the bench.
  for (const [x, z] of [[0.11, 0.16], [0.14, 0.13], [0.09, 0.12]] as const) {
    cyl(group, 0.007, 0.007, 0.003, steel(), x, -0.157, z, 8);
    cyl(group, 0.003, 0.002, 0.016, steel(), x, -0.15, z, 6);
  }
  box(group, 0.66, 0.02, 0.5, mat(0x8a5a33, 0.75), 0, -0.17, 0);
  return { group };
}

/** 2015 · Seventeen shared goals: seventeen slabs standing in a circle around one planet. */
export function objectifs(): ExhibitObject {
  const group = new THREE.Group();
  const tilt = put(group, new THREE.Group());
  tilt.rotation.z = 0.41;
  const surface = mat(0xffffff, 0.62, 0.05, { map: earthTexture(), bumpScale: 2.5 });
  const earth = part(tilt, new THREE.SphereGeometry(0.12, 48, 32), surface);
  realMap(surface, "map", "terre/earth-colour.jpg");
  realMap(surface, "bumpMap", "terre/earth-relief.jpg");
  const ring = put(group, new THREE.Group());
  const colour = new THREE.Color();
  const slabs: THREE.Mesh[] = [];
  around(17, (angle, i) => {
    // Seventeen evenly spaced hues: our own palette, not the official emblem.
    colour.setHSL(i / 17, 0.9, 0.27);
    const pivot = put(ring, new THREE.Group());
    pivot.rotation.y = -angle;
    const slab = box(pivot, 0.02, 0.19, 0.075, mat(colour.getHex(), 0.75, 0), 0.255, 0, 0);
    slab.rotation.y = 0.35;
    slabs.push(slab);
  });
  hoop(group, 0.255, 0.006, mat(0xc9a45c, 0.3, 1), 0, -0.1, 0);
  cyl(group, 0.3, 0.31, 0.02, mat(0x2b2d47, 0.5, 0.2), 0, -0.115, 0, 48);
  cyl(group, 0.012, 0.02, 0.1, mat(0xc9a45c, 0.3, 1), 0, -0.16, 0, 12).position.y = -0.07;
  return {
    group,
    tick: (time) => {
      earth.rotation.y = time * 0.25;
      ring.rotation.y = -time * 0.1;
      slabs.forEach((slab, i) => (slab.position.y = 0.012 * Math.sin(time * 1.2 + i * 0.37)));
    },
  };
}

/** 2022 · Safe drinking water: a village hand pump, a full bucket and the drop that keeps falling. */
export function pompe(): ExhibitObject {
  const group = new THREE.Group();
  const iron = mat(0x2e6f5e, 0.45, 0.6);
  const concrete = mat(0xa6a39b, 0.95);
  cyl(group, 0.3, 0.32, 0.03, concrete, 0, -0.26, 0, 40);
  cyl(group, 0.1, 0.11, 0.04, concrete, -0.06, -0.225, 0, 24);
  // Stand, water tank and head.
  cyl(group, 0.03, 0.035, 0.3, iron, -0.06, -0.06, 0, 20);
  cyl(group, 0.048, 0.048, 0.1, iron, -0.06, 0.12, 0, 20);
  box(group, 0.1, 0.07, 0.07, iron, -0.06, 0.2, 0);
  cyl(group, 0.052, 0.052, 0.008, steel(), -0.06, 0.07, 0, 20);
  // Spout.
  tube(group, [V(-0.03, 0.12, 0), V(0.05, 0.125, 0), V(0.1, 0.11, 0), V(0.12, 0.07, 0)], 0.016, iron, false, 12);
  // The long handle, moving up and down.
  const handle = put(group, new THREE.Group(), -0.06, 0.215, 0);
  rod(handle, V(0.03, 0, 0), V(-0.36, 0, 0), 0.011, iron, 10);
  cyl(handle, 0.016, 0.016, 0.09, mat(0x17181c, 0.8), -0.33, 0, 0, 12).rotation.z = Math.PI / 2;
  cyl(group, 0.012, 0.012, 0.09, steel(), -0.06, 0.215, 0, 12).rotation.x = Math.PI / 2;
  // Bucket of water under the spout.
  lathe(group, [[0.055, 0], [0.075, 0.11], [0.079, 0.112]], mat(0xb9c0c8, 0.3, 0.9, { side: THREE.DoubleSide }), 0.12, -0.245, 0, 28);
  cyl(group, 0.055, 0.055, 0.004, steel(), 0.12, -0.243, 0, 24);
  cyl(group, 0.07, 0.07, 0.004, mat(0x5fb8f5, 0.08, 0.1, { transparent: true, opacity: 0.85 }), 0.12, -0.15, 0, 24);
  const bail = part(group, new THREE.TorusGeometry(0.078, 0.003, 6, 24, Math.PI), steel(), 0.12, -0.135, 0);
  bail.rotation.x = -0.9;
  const drop = ball(group, 0.011, mat(0x8fd0ff, 0.05, 0.1, { transparent: true, opacity: 0.9 }), 0.12, 0.05, 0, 12);
  drop.scale.y = 1.4;
  return {
    group,
    tick: (time) => {
      handle.rotation.z = 0.18 * Math.sin(time * 1.6);
      const fall = (time * 0.9) % 1;
      drop.position.y = 0.05 - 0.19 * fall * fall;
      drop.visible = fall < 0.97;
    },
  };
}

/**
 * A school microscope: built in code, then replaced by the scan made for Poly Haven when it arrives.
 * Also stands on the conservation bench of Salle Santé (quest-world.ts). Its eyepiece leans towards +z.
 */
export function schoolMicroscope(parent: THREE.Object3D, x = 0): THREE.Group {
  const body = mat(0xe9eef2, 0.35, 0.2);
  const metal = mat(0x2a2c33, 0.4, 0.7);
  const scope = put(parent, new THREE.Group(), x, 0, 0);
  box(scope, 0.17, 0.03, 0.22, metal, 0, -0.2, 0);
  // Curved arm.
  tube(scope, [V(0, -0.19, -0.08), V(0, -0.05, -0.1), V(0, 0.08, -0.08), V(0, 0.16, -0.02)], 0.024, body, false, 12);
  // Stage with its slide and clips, light underneath.
  box(scope, 0.14, 0.012, 0.13, metal, 0, -0.08, 0.02);
  box(scope, 0.075, 0.003, 0.025, glass(0xdff3ff, 0.5), 0, -0.072, 0.02);
  for (const side of [-1, 1]) box(scope, 0.006, 0.004, 0.05, steel(), side * 0.045, -0.07, 0.02);
  cyl(scope, 0.024, 0.03, 0.03, metal, 0, -0.17, 0.02, 16);
  ball(scope, 0.014, glow(0xfff2b0, 2), 0, -0.153, 0.02, 12);
  // Head, turret with three objectives, eyepiece tube.
  box(scope, 0.07, 0.06, 0.09, body, 0, 0.15, 0.01);
  cyl(scope, 0.034, 0.034, 0.016, metal, 0, 0.105, 0.03, 20);
  around(3, (angle, i) => {
    const lens = cyl(scope, 0.011, 0.008, 0.04 + i * 0.012, steel(), Math.cos(angle) * 0.018, 0.078 - i * 0.006, 0.03 + Math.sin(angle) * 0.018, 12);
    lens.rotation.set(Math.sin(angle) * 0.25, 0, -Math.cos(angle) * 0.25);
  }, 0.5);
  const eyepiece = cyl(scope, 0.018, 0.018, 0.13, body, 0, 0.225, 0.045, 16);
  eyepiece.rotation.x = 0.5;
  cyl(scope, 0.021, 0.021, 0.02, metal, 0, 0.285, 0.078, 16).rotation.x = 0.5;
  for (const side of [-1, 1]) cyl(scope, 0.022, 0.022, 0.016, metal, side * 0.036, -0.02, -0.09, 16).rotation.z = Math.PI / 2;
  // The real thing: a school microscope scanned for Poly Haven.
  real(scope, "societe-f1/vintage_microscope_1k.gltf", { onFloor: true });
  return scope;
}

/** 2036 (imagined) · Every class helps research: a school microscope and the tablet where pupils share what they see. */
export function microscope(): ExhibitObject {
  const group = new THREE.Group();
  const metal = mat(0x2a2c33, 0.4, 0.7);
  schoolMicroscope(group, -0.1);
  // The tablet: results shared with a research team.
  const tablet = put(group, new THREE.Group(), 0.16, -0.12, 0.04);
  tablet.rotation.set(-0.5, -0.45, 0);
  box(tablet, 0.22, 0.16, 0.01, metal);
  const screen = part(tablet, new THREE.PlaneGeometry(0.2, 0.14), mat(0xffffff, 0.3, 0, { map: chartTexture(), emissive: 0xffffff, emissiveMap: chartTexture(), emissiveIntensity: 0.85 }), 0, 0, 0.0056);
  box(group, 0.012, 0.11, 0.05, metal, 0.19, -0.165, -0.02).rotation.x = 0.45;
  box(group, 0.62, 0.016, 0.4, mat(0xc9a878, 0.7), 0, -0.222, 0);
  return { group, tick: (time) => ((screen.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.8 + 0.1 * Math.sin(time * 2)) };
}

/** 2040 (imagined) · Drinking water in every home: a house, its kitchen tap and a glass being filled. */
export function robinet(): ExhibitObject {
  const group = new THREE.Group();
  const beam = mat(0xe8dcc6, 0.8);
  // The house, as an open frame.
  const W = 0.25;
  const H = 0.22;
  const D = 0.16;
  for (const z of [-D, D]) {
    for (const x of [-W, W]) rod(group, V(x, -0.24, z), V(x, H - 0.24, z), 0.01, beam, 6);
    rod(group, V(-W, H - 0.24, z), V(0, H - 0.07, z), 0.01, beam, 6);
    rod(group, V(W, H - 0.24, z), V(0, H - 0.07, z), 0.01, beam, 6);
    rod(group, V(-W, H - 0.24, z), V(W, H - 0.24, z), 0.008, beam, 6);
  }
  for (const x of [-W, W]) rod(group, V(x, H - 0.24, -D), V(x, H - 0.24, D), 0.01, beam, 6);
  rod(group, V(0, H - 0.07, -D), V(0, H - 0.07, D), 0.01, beam, 6);
  box(group, W * 2 + 0.06, 0.016, D * 2 + 0.06, mat(0x8d8f94, 0.9), 0, -0.248, 0);
  // Kitchen counter with a sink.
  box(group, 0.3, 0.1, 0.16, mat(0xf2f2ee, 0.6), 0, -0.19, -0.02);
  box(group, 0.31, 0.012, 0.17, mat(0x6b4a2e, 0.6), 0, -0.134, -0.02);
  box(group, 0.13, 0.006, 0.1, steel(), -0.06, -0.127, -0.02);
  box(group, 0.11, 0.002, 0.08, mat(0x5a5f69, 0.3, 0.9), -0.06, -0.1235, -0.02);
  // Tap with a swan neck.
  cyl(group, 0.012, 0.014, 0.02, steel(), -0.06, -0.118, -0.075, 14);
  tube(group, [V(-0.06, -0.11, -0.075), V(-0.06, -0.01, -0.075), V(-0.06, 0.02, -0.05), V(-0.06, 0.0, -0.02), V(-0.06, -0.03, -0.015)], 0.008, steel(), false, 10);
  box(group, 0.04, 0.008, 0.012, steel(), -0.03, -0.1, -0.075);
  // A glass on the counter, filling up.
  const cup = put(group, new THREE.Group(), 0.08, -0.128, 0.0);
  lathe(cup, [[0.022, 0], [0.028, 0.08]], glass(0xeaf6ff, 0.3), 0, 0, 0, 20);
  cyl(cup, 0.022, 0.022, 0.003, glass(0xeaf6ff, 0.4), 0, 0.0015, 0, 20);
  const water = cyl(cup, 0.025, 0.022, 0.05, mat(0x5fb8f5, 0.08, 0.1, { transparent: true, opacity: 0.8 }), 0, 0.027, 0, 20);
  const stream = cyl(group, 0.003, 0.003, 0.09, mat(0x8fd0ff, 0.05, 0.1, { transparent: true, opacity: 0.8 }), -0.06, -0.078, -0.015, 8);
  const drop = ball(group, 0.007, glow(0x8fd0ff, 0.6), 0, H - 0.115, 0, 10);
  return {
    group,
    tick: (time) => {
      const level = 0.6 + 0.4 * (0.5 + 0.5 * Math.sin(time * 0.6));
      water.scale.y = level;
      water.position.y = 0.002 + 0.025 * level;
      stream.scale.x = stream.scale.z = 0.8 + 0.3 * Math.sin(time * 11);
      drop.scale.setScalar(1 + 0.25 * Math.sin(time * 2));
    },
  };
}
