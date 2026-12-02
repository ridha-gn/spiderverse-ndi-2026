// Salle Numérique: one model per exhibit, built in code (original work).

import * as THREE from "three";
import { TAU, V, around, ball, box, copies, cyl, dark, dna, glass, glow, gold, mat, part, put, rod, steel, type ExhibitObject } from "../kit";
import { real, realMap } from "../assets";
import { earthTexture, linesTexture, pcbTexture } from "../textures";

/** 2012 · A 35-dollar computer: a credit-card-sized board with its ports, pins and chips. */
export function nanoOrdinateur(): ExhibitObject {
  const group = new THREE.Group();
  const board = put(group, new THREE.Group());
  const W = 0.5;
  const D = 0.33;
  const pcb = new THREE.Mesh(new THREE.BoxGeometry(W, 0.01, D), [mat(0x0b4f2c, 0.6), mat(0x0b4f2c, 0.6), mat(0xffffff, 0.5, 0.1, { map: pcbTexture() }), mat(0x0e6a3a, 0.6), mat(0x0b4f2c, 0.6), mat(0x0b4f2c, 0.6)]);
  board.add(pcb);
  const y = 0.005;
  const chip = mat(0x15161a, 0.45, 0.2);
  const metal = mat(0xd4d7dc, 0.25, 0.95);
  // Processor (with its memory stacked on top) and the network chip.
  box(board, 0.075, 0.012, 0.075, chip, -0.03, y + 0.006, 0.01);
  box(board, 0.06, 0.004, 0.06, mat(0x2a2c33, 0.3, 0.4), -0.03, y + 0.014, 0.01);
  box(board, 0.05, 0.008, 0.05, chip, 0.1, y + 0.004, 0.02);
  // The row of 26 pins that lets you wire lights, sensors and motors.
  box(board, 0.2, 0.014, 0.03, chip, -0.12, y + 0.007, -0.14);
  copies(board, new THREE.BoxGeometry(0.004, 0.034, 0.004), gold(), 26, (i, o) => o.position.set(-0.212 + Math.floor(i / 2) * 0.0153, y + 0.024, -0.147 + (i % 2) * 0.014));
  // Video (yellow), audio (blue), two USB sockets, network socket, HDMI and power.
  const jack = cyl(board, 0.024, 0.024, 0.06, mat(0xe8c21f, 0.4, 0.3), -0.02, y + 0.03, -0.175, 20);
  jack.rotation.x = Math.PI / 2;
  cyl(board, 0.012, 0.012, 0.064, metal, -0.02, y + 0.03, -0.178, 16).rotation.x = Math.PI / 2;
  box(board, 0.04, 0.03, 0.04, mat(0x2f6fd0, 0.5), 0.07, y + 0.015, -0.15);
  cyl(board, 0.012, 0.012, 0.02, chip, 0.07, y + 0.018, -0.178, 14).rotation.x = Math.PI / 2;
  box(board, 0.075, 0.062, 0.06, metal, 0.225, y + 0.031, -0.07);
  for (const level of [0.016, 0.044]) box(board, 0.004, 0.018, 0.05, chip, 0.2635, y + level, -0.07);
  box(board, 0.085, 0.052, 0.065, metal, 0.215, y + 0.026, 0.07);
  box(board, 0.004, 0.036, 0.048, chip, 0.2585, y + 0.024, 0.07);
  box(board, 0.062, 0.024, 0.05, metal, -0.02, y + 0.012, 0.142);
  box(board, 0.03, 0.012, 0.022, metal, -0.235, y + 0.006, 0.11);
  // Memory card, sticking out underneath.
  box(board, 0.1, 0.006, 0.13, mat(0x1d3f8f, 0.5), -0.22, -0.01, 0.0);
  // Capacitor, regulators and status lights.
  cyl(board, 0.016, 0.016, 0.03, metal, -0.19, y + 0.015, 0.11, 16);
  box(board, 0.03, 0.008, 0.02, chip, -0.13, y + 0.004, 0.06);
  box(board, 0.02, 0.006, 0.03, chip, 0.12, y + 0.003, 0.1);
  const lights = [0x4ade80, 0xf87171, 0x4ade80, 0xfacc15, 0x4ade80].map((colour, i) => box(board, 0.008, 0.004, 0.005, glow(colour, 1.8), 0.16 + i * 0.014, y + 0.002, -0.13));
  board.rotation.set(0.95, 0, 0);
  // A clear stand, so the underside can be seen too.
  box(group, 0.3, 0.012, 0.16, glass(0xdfe8ff, 0.25), 0, -0.21, 0.02);
  for (const x of [-0.1, 0.1]) rod(group, V(x, -0.205, 0.05), V(x, -0.02, -0.02), 0.006, glass(0xdfe8ff, 0.35));
  return { group, tick: (time) => lights.forEach((light, i) => ((light.material as THREE.MeshStandardMaterial).emissiveIntensity = i === 3 ? (Math.sin(time * 9) > 0.2 ? 2.2 : 0.2) : 1.8)) };
}

/** 2015 · Free web security: a closed padlock and the certificate that proves a site is who it says it is. */
export function cadenas(): ExhibitObject {
  const group = new THREE.Group();
  const brass = mat(0xd9a93a, 0.28, 1);
  const lock = put(group, new THREE.Group(), -0.07, -0.02, 0.03);
  // Body with rounded sides.
  box(lock, 0.2, 0.17, 0.07, brass, 0, -0.06, 0);
  for (const side of [-1, 1]) cyl(lock, 0.035, 0.035, 0.17, brass, side * 0.1, -0.06, 0, 20);
  box(lock, 0.2, 0.012, 0.074, mat(0xb98a26, 0.35, 1), 0, -0.02, 0);
  // Shackle, closed.
  const shackle = part(lock, new THREE.TorusGeometry(0.07, 0.017, 14, 40, Math.PI), steel(), 0, 0.09, 0);
  shackle.castShadow = true;
  for (const side of [-1, 1]) cyl(lock, 0.017, 0.017, 0.07, steel(), side * 0.07, 0.057, 0, 16);
  // Keyhole.
  cyl(lock, 0.016, 0.016, 0.004, dark(), 0, -0.045, 0.0365, 20).rotation.x = Math.PI / 2;
  box(lock, 0.012, 0.04, 0.004, dark(), 0, -0.075, 0.0365);
  // The certificate: a sheet with lines of text, a seal and a ribbon.
  const sheet = put(group, new THREE.Group(), 0.09, 0.0, -0.06);
  sheet.rotation.set(-0.12, -0.35, 0.04);
  box(sheet, 0.24, 0.32, 0.004, mat(0xffffff, 0.85, 0, { map: linesTexture("#fbf8ef", ["#14172b", "#3b3f5c", "#0f766e"], 12, 256, 340) }));
  const seal = put(sheet, new THREE.Group(), 0.07, -0.1, 0.004);
  cyl(seal, 0.034, 0.034, 0.006, mat(0x12b76a, 0.4, 0.3), 0, 0, 0, 24).rotation.x = Math.PI / 2;
  around(14, (angle) => box(seal, 0.012, 0.012, 0.004, mat(0x0f9a59, 0.4, 0.3), Math.cos(angle) * 0.036, Math.sin(angle) * 0.036, 0).rotation.set(0, 0, angle));
  for (const side of [-1, 1]) box(seal, 0.016, 0.07, 0.002, mat(0x0f766e, 0.6), side * 0.014, -0.06, -0.001).rotation.z = side * 0.18;
  return { group };
}

/** 2018 · More than half of humanity online: the Earth at night, cities linked by arcs of light. */
export function reseauMondial(): ExhibitObject {
  const group = new THREE.Group();
  const R = 0.2;
  const spin = put(group, new THREE.Group());
  spin.rotation.z = 0.41;
  // City lights drawn by hand first; then NASA's Black Marble, the real Earth at night.
  const night = mat(0xffffff, 0.85, 0.1, { map: earthTexture(true), emissive: 0xffffff, emissiveMap: earthTexture(true), emissiveIntensity: 0.9 });
  part(spin, new THREE.SphereGeometry(R, 56, 36), night);
  realMap(night, "map", "terre/earth-night.jpg");
  realMap(night, "emissiveMap", "terre/earth-night.jpg");
  // Places spread over every inhabited continent, as [longitude, latitude].
  const places: [number, number][] = [[2, 48], [-74, 40], [-46, -23], [31, 30], [28, -26], [77, 28], [116, 40], [139, 35], [151, -33], [-99, 19], [3, 6], [106, -6], [37, 55], [-122, 37]];
  const point = ([lon, lat]: [number, number], radius = R) => {
    const phi = ((90 - lat) * Math.PI) / 180;
    const theta = ((lon + 180) * Math.PI) / 180;
    return V(-radius * Math.sin(phi) * Math.cos(theta), radius * Math.cos(phi), radius * Math.sin(phi) * Math.sin(theta));
  };
  const light = glow(0x67e8f9, 2.2);
  const links: [number, number][] = [[0, 1], [0, 3], [0, 12], [1, 9], [1, 2], [1, 13], [3, 4], [3, 5], [5, 6], [6, 7], [7, 8], [5, 11], [10, 0], [10, 4], [2, 10], [11, 8], [13, 7], [12, 6]];
  const pulses = links.map(([from, to]) => {
    const a = point(places[from]);
    const b = point(places[to]);
    const lift = 1 + 0.55 * (a.angleTo(b) / Math.PI) + 0.08;
    const middle = a.clone().add(b).normalize().multiplyScalar(R * lift);
    const curve = new THREE.QuadraticBezierCurve3(a, middle, b);
    part(spin, new THREE.TubeGeometry(curve, 28, 0.0016, 5), mat(0x67e8f9, 0.5, 0, { emissive: 0x67e8f9, emissiveIntensity: 1.1, transparent: true, opacity: 0.75 }));
    return { curve, dot: ball(spin, 0.006, light, a.x, a.y, a.z, 8) };
  });
  for (const place of places) {
    const p = point(place, R * 1.004);
    ball(spin, 0.0075, glow(0xfff2b0, 2.4), p.x, p.y, p.z, 8);
  }
  return {
    group,
    tick: (time) => {
      spin.rotation.y = time * 0.22;
      pulses.forEach(({ curve, dot }, i) => dot.position.copy(curve.getPoint((time * 0.35 + i * 0.37) % 1)));
    },
  };
}

/** 2020 · A universal library of source code: an open book of code, and the history of changes rising from it. */
export function archiveCode(): ExhibitObject {
  const group = new THREE.Group();
  const book = put(group, new THREE.Group(), 0, -0.14, 0);
  book.rotation.x = 0.35;
  const cover = mat(0x3a2a6b, 0.6, 0.1);
  box(book, 0.52, 0.012, 0.34, cover, 0, -0.012, 0);
  cyl(book, 0.016, 0.016, 0.34, cover, 0, -0.004, 0, 14).rotation.x = Math.PI / 2;
  const code = ["#ff7b72", "#79c0ff", "#a5d6ff", "#d2a8ff", "#7ee787", "#c9d1d9", "#ffa657"];
  for (const side of [-1, 1]) {
    const pages = put(book, new THREE.Group(), side * 0.126, 0.012, 0);
    pages.rotation.z = side * -0.09;
    box(pages, 0.24, 0.03, 0.32, mat(0xe9e4d6, 0.9));
    const page = part(pages, new THREE.PlaneGeometry(0.235, 0.315), new THREE.MeshBasicMaterial({ map: linesTexture("#0d1117", code, 18, 256, 340, true), toneMapped: false }), 0, 0.0155, 0);
    page.rotation.x = -Math.PI / 2;
  }
  // One page caught while turning.
  const turning = part(book, new THREE.PlaneGeometry(0.23, 0.31, 8, 1), mat(0xf4f0e4, 0.9, 0, { side: THREE.DoubleSide }), 0, 0.03, 0);
  turning.geometry.translate(0.115, 0, 0);
  turning.rotation.set(-Math.PI / 2, -1.05, 0);
  // The history of a project: versions linked to the ones they come from.
  const graph = put(group, new THREE.Group(), 0, 0.02, -0.02);
  const nodes = [V(0, 0, 0), V(0, 0.07, 0), V(0, 0.14, 0), V(0.08, 0.17, 0.02), V(0.08, 0.24, 0.02), V(0, 0.27, 0), V(-0.09, 0.2, -0.02), V(0, 0.34, 0)];
  const edges: [number, number][] = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [2, 5], [2, 6], [6, 5], [5, 7]];
  const wire = mat(0x9aa6ff, 0.5, 0, { emissive: 0x6b74e8, emissiveIntensity: 0.9 });
  for (const [a, b] of edges) rod(graph, nodes[a], nodes[b], 0.004, wire, 6);
  const beads = nodes.map((n, i) => ball(graph, i === 7 ? 0.02 : 0.014, glow([0x7ee787, 0x79c0ff, 0xd2a8ff][i % 3], 1.8), n.x, n.y, n.z, 14));
  return { group, tick: (time) => beads.forEach((bead, i) => bead.scale.setScalar(1 + 0.18 * Math.sin(time * 2 - i * 0.7))) };
}

/**
 * 2022 · 200 million protein structures: a protein drawn as a ribbon, in the
 * blue-to-orange colours used to show how sure the prediction is.
 * Illustrative fold, not a real entry of the database.
 */
export function proteine(): ExhibitObject {
  const group = new THREE.Group();
  const points: THREE.Vector3[] = [];
  const spiral = (centre: THREE.Vector3, axis: THREE.Vector3, turns: number, length: number, radius = 0.035) => {
    const u = V(0, 1, 0).cross(axis).normalize();
    if (u.lengthSq() < 0.01) u.set(1, 0, 0);
    const w = axis.clone().cross(u).normalize();
    const steps = Math.round(turns * 10);
    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps;
      const a = t * turns * TAU;
      points.push(centre.clone().addScaledVector(axis, (t - 0.5) * length).addScaledVector(u, Math.cos(a) * radius).addScaledVector(w, Math.sin(a) * radius));
    }
  };
  spiral(V(-0.15, 0.08, 0.02), V(0.25, 1, 0.1).normalize(), 5, 0.3);
  points.push(V(-0.08, 0.27, 0.08), V(0.0, 0.26, 0.1));
  spiral(V(0.02, 0.06, 0.1), V(0.1, -1, -0.2).normalize(), 4.5, 0.27);
  points.push(V(0.06, -0.14, 0.02), V(0.12, -0.16, -0.06));
  for (let i = 0; i <= 5; i += 1) points.push(V(0.14 + 0.012 * Math.sin(i * 2), -0.14 + i * 0.07, -0.08));
  points.push(V(0.2, 0.24, -0.04));
  for (let i = 0; i <= 5; i += 1) points.push(V(0.22 + 0.012 * Math.sin(i * 2), 0.2 - i * 0.07, 0.0));
  points.push(V(0.16, -0.2, 0.06), V(0.04, -0.22, 0.0));
  spiral(V(-0.06, -0.12, -0.08), V(-1, 0.3, 0.1).normalize(), 3.5, 0.22);
  points.push(V(-0.22, -0.06, -0.02), V(-0.26, -0.14, 0.04), V(-0.22, -0.22, 0.02));
  const curve = new THREE.CatmullRomCurve3(points, false, "catmullrom", 0.5);
  const geometry = new THREE.TubeGeometry(curve, 520, 0.014, 8);
  // Colour along the chain: confident parts in blue, uncertain ends in yellow and orange.
  const position = geometry.attributes.position;
  const colours = new Float32Array(position.count * 3);
  const ramp = [new THREE.Color(0xff7d45), new THREE.Color(0xffdb13), new THREE.Color(0x65cbf3), new THREE.Color(0x0053d6)];
  const colour = new THREE.Color();
  const rings = 521;
  for (let i = 0; i < position.count; i += 1) {
    const t = Math.floor(i / 9) / (rings - 1);
    const edge = Math.min(t, 1 - t);
    const confidence = Math.min(1, edge * 9) * (0.82 + 0.18 * Math.sin(t * 40));
    const scaled = confidence * (ramp.length - 1);
    const k = Math.min(ramp.length - 2, Math.floor(scaled));
    colour.copy(ramp[k]).lerp(ramp[k + 1], scaled - k);
    colours.set([colour.r, colour.g, colour.b], i * 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  const chain = put(group, new THREE.Group());
  const ribbon = part(chain, geometry, mat(0xffffff, 0.4, 0.05, { vertexColors: true }));
  ribbon.scale.set(1, 1, 1.6);
  // The real thing: AlphaFold's prediction for a chain of human haemoglobin, in its own confidence colours.
  real(chain, "numerique-05/af-p69905.glb", {
    prepare: (model) =>
      model.traverse((child) => {
        if (child instanceof THREE.Mesh) (child.material as THREE.MeshStandardMaterial).roughness = 0.4;
      }),
  });
  return { group };
}

/** 2034 (imagined) · Every school connected: a small schoolhouse, its antenna and the signal reaching it. */
export function ecoleConnectee(): ExhibitObject {
  const group = new THREE.Group();
  const wall = mat(0xf2e6cf, 0.85);
  const roof = mat(0xb5533c, 0.8);
  box(group, 0.4, 0.17, 0.26, wall, 0, -0.1, 0);
  // Pitched roof.
  const gable = new THREE.Shape([new THREE.Vector2(-0.22, 0), new THREE.Vector2(0.22, 0), new THREE.Vector2(0, 0.11)]);
  const roofGeometry = new THREE.ExtrudeGeometry(gable, { depth: 0.29, bevelEnabled: false });
  roofGeometry.translate(0, 0, -0.145);
  part(group, roofGeometry, roof, 0, -0.015, 0);
  // Door, lit windows, step.
  box(group, 0.06, 0.1, 0.006, mat(0x3a5f8f, 0.6), 0, -0.135, 0.131);
  for (const x of [-0.13, 0.13]) {
    box(group, 0.07, 0.06, 0.006, glow(0xfff2b0, 1.5), x, -0.09, 0.131);
    box(group, 0.004, 0.06, 0.008, wall, x, -0.09, 0.132);
    box(group, 0.07, 0.004, 0.008, wall, x, -0.09, 0.132);
  }
  box(group, 0.1, 0.012, 0.04, mat(0x9a958b, 0.9), 0, -0.19, 0.15);
  box(group, 0.56, 0.014, 0.42, mat(0x6f9d5b, 0.95), 0, -0.2, 0);
  // Bell turret.
  box(group, 0.05, 0.07, 0.05, wall, 0, 0.115, 0);
  part(group, new THREE.ConeGeometry(0.045, 0.05, 4), roof, 0, 0.175, 0).rotation.y = Math.PI / 4;
  // Antenna dish on the roof.
  const dish = put(group, new THREE.Group(), 0.13, 0.085, -0.04);
  rod(dish, V(0, -0.04, 0), V(0, 0.01, 0), 0.004, steel());
  const bowl = part(dish, new THREE.SphereGeometry(0.045, 20, 10, 0, TAU, 0, 0.9), mat(0xeeeeea, 0.4, 0.3, { side: THREE.DoubleSide }), 0, 0.055, 0);
  bowl.rotation.set(Math.PI + 0.5, 0, 0.3);
  // The signal: arcs widening towards the sky.
  const waves = [0.07, 0.11, 0.15].map((radius, i) => {
    const arc = part(group, new THREE.TorusGeometry(radius, 0.004, 8, 28, 1.3), glow(0x67e8f9, 1.8), 0.13, 0.14, -0.04);
    arc.rotation.set(0, 0.3, Math.PI / 2 - 0.65);
    arc.userData.phase = i;
    return arc;
  });
  // A small satellite passing overhead.
  const orbit = put(group, new THREE.Group(), 0, 0.3, 0);
  const satellite = put(orbit, new THREE.Group(), 0.2, 0, 0);
  box(satellite, 0.03, 0.02, 0.02, steel());
  for (const side of [-1, 1]) box(satellite, 0.03, 0.002, 0.016, mat(0x1d3f8f, 0.4, 0.4), side * 0.034, 0, 0);
  return {
    group,
    tick: (time) => {
      orbit.rotation.y = time * 0.5;
      waves.forEach((arc) => arc.scale.setScalar(1 + 0.12 * Math.sin(time * 3 - (arc.userData.phase as number) * 0.9)));
    },
  };
}

/** 2041 (imagined) · The world's memory in DNA: a sealed glass capsule holding a strand that stores data. */
export function capsuleAdn(): ExhibitObject {
  const group = new THREE.Group();
  const capsule = put(group, new THREE.Group());
  capsule.rotation.z = Math.PI / 2 - 0.25;
  part(capsule, new THREE.CapsuleGeometry(0.09, 0.3, 12, 32), glass(0xdff3ff, 0.2));
  for (const side of [-1, 1]) {
    cyl(capsule, 0.094, 0.094, 0.05, steel(), 0, side * 0.2, 0, 32);
    cyl(capsule, 0.05, 0.07, 0.03, mat(0x8d9099, 0.3, 0.9), 0, side * 0.238, 0, 24);
  }
  const strand = dna(capsule, 0.04, 0.32, 2.6, [0x67e8f9, 0xd2a8ff]);
  // Cradle and label plate.
  for (const x of [-0.12, 0.12]) {
    box(group, 0.02, 0.14, 0.14, dark(), x, -0.19 + x * 0.25, 0);
  }
  box(group, 0.4, 0.02, 0.2, mat(0x2b2d47, 0.5, 0.2), 0, -0.27, 0);
  const plate = part(group, new THREE.PlaneGeometry(0.16, 0.05), new THREE.MeshBasicMaterial({ map: linesTexture("#c9a45c", ["#3a2c0c"], 2, 256, 80), toneMapped: false }), 0, -0.255, 0.101);
  plate.rotation.x = -0.3;
  return { group, tick: (time) => (strand.rotation.y = time * 0.6) };
}
