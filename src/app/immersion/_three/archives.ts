// « Les Archives Oubliées »: the round chamber behind the armoured door, the
// end of the secret quest. Stone, metal and drawers all around, a platform of
// three steps in the middle and, floating above it, « Le Noyau de Mémoire »:
// a cracked crystal inside three brass rings. Fragments of glass drift around
// the room, each carrying the title of a real success shown in the museum; a
// ring of light counts the years from 2006 to 2046, and the last one is missing.
//
// When the visitor wakes the core, the fragments are drawn into it, the crystal
// opens on the last memory, the missing year lights up and the whole room with
// it; the fragments then come back in order, each under its year. Everything is driven by one number, `progress` (0 = asleep, 1 = restored),
// so the chamber can also be shown at once in either state.
//
// All of it is fiction made for the game, and the last memory is an imagined
// souvenir. Only the titles on the fragments are real: they are the museum's own.
// The plan (sizes, where one may walk) is in archive-plan.ts.

import * as THREE from "three";
import { ARCHIVE, ARCHIVE_SPAWN, archiveConstrain, archiveExit, archiveGround } from "./archive-plan";
import { TAU, V, around, ball, box, copies, cyl, glass, hoop, lathe, mat, part, put, slab, tube } from "./kit";
import { PASSAGE } from "./passage";
import type { QuestProps, QuestSubject } from "./quest-world";
import {
  TIMELINE,
  glowTexture,
  gradientTexture,
  lastYearTexture,
  masonryTexture,
  plaqueTexture,
  portalTexture,
  signTexture,
  timelineTexture,
} from "./textures";
import type { Area, Exhibit3D, Target } from "./world";

export type Archives = Area & {
  /** Where the core floats: what the camera turns around. */
  coreCentre: THREE.Vector3;
  /** Plays the restoration of the last memory; `done` runs once the room is fully lit. False if it is restored already, or under way. */
  restore(done: () => void): boolean;
  restoring(): boolean;
};

const R = ARCHIVE.radius;
const WALL = ARCHIVE.wall;
const TOP = ARCHIVE.top;
const DECK = ARCHIVE.steps[ARCHIVE.steps.length - 1].h;
/** The wall is divided in twelve bays by its pilasters; the doorway is in the middle of the first one (+z). */
const BAYS = 12;
const DOOR_ANGLE = Math.PI / 2;
const pilasterAngle = (index: number) => DOOR_ANGLE + ((index + 0.5) * TAU) / BAYS;
/** The ring of light with the years. */
const RING = { radius: 4.4, height: 0.9, y: 3.85 };
/** Where the fragments go once the memory is restored: hung under the ring, each near its own year. */
const SHELF = { radius: RING.radius - 0.2, y: RING.y - RING.height / 2 - 0.3, scale: 0.62 };

const seg = (p: number, from: number, to: number) => THREE.MathUtils.smoothstep(p, from, to);
const polar = (angle: number, radius: number, y = 0) => V(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
/** Turn (around y) of something standing at `angle` on a circle: its local +x away from the centre... */
const outward = (angle: number) => -angle;
/** ... or its local +z towards the centre. */
const inward = (angle: number) => -angle - Math.PI / 2;

function stone(u: number, v: number, colour: number, extra: THREE.MeshStandardMaterialParameters = {}) {
  const map = masonryTexture();
  map.repeat.set(u, v);
  return mat(colour, 0.86, 0.04, { map, ...extra });
}

const lightOf = (colour: number) => new THREE.MeshBasicMaterial({ color: colour, fog: false, toneMapped: false });
const hologram = (map: THREE.Texture | null, colour: number, side: THREE.Side = THREE.DoubleSide) =>
  new THREE.MeshBasicMaterial({ map, color: colour, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side, fog: false, toneMapped: false });

/** A mesh that cannot be seen but can be pointed at. */
function spot(geometry: THREE.BufferGeometry, target: Target) {
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
  mesh.userData.target = target;
  return mesh;
}

export function buildArchives(exhibits: Exhibit3D[], highQuality: boolean, reducedMotion: boolean): Archives {
  const group = new THREE.Group();
  const metal = mat(0x3a3d47, 0.42, 0.85);
  const brass = mat(0x9a8250, 0.36, 0.9);

  // ---- The room: floor, wall, dome, pilasters, drawers ------------------------
  const shell = put(group, new THREE.Group());
  const floor = new THREE.Mesh(new THREE.CircleGeometry(R, 72), stone((R * 2) / 1.6, (R * 2) / 1.6, 0x5b5e67));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  shell.add(floor);
  put(shell, new THREE.Mesh(new THREE.CylinderGeometry(R, R, WALL, 72, 1, true), stone(37, WALL / 1.6, 0x666a74, { side: THREE.BackSide })), 0, WALL / 2, 0);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(R, 72, 20, 0, TAU, 0, Math.PI / 2), stone(37, 5, 0x343741, { side: THREE.BackSide }));
  dome.scale.y = (TOP - WALL) / R;
  put(shell, dome, 0, WALL, 0);

  // Metal ribs run up the dome from each pilaster to the ring of the oculus.
  const rib = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => V((R - 0.09) * Math.cos((i / 12) * 1.4), WALL + (TOP - WALL - 0.09) * Math.sin((i / 12) * 1.4), 0))),
    40,
    0.09,
    6,
  );
  for (let i = 0; i < BAYS; i += 1) put(shell, new THREE.Mesh(rib, metal)).rotation.y = outward(pilasterAngle(i));
  copies(shell, new THREE.BoxGeometry(0.4, WALL, 0.55), metal, BAYS, (i, o) => {
    o.position.copy(polar(pilasterAngle(i), R - 0.2, WALL / 2));
    o.rotation.y = outward(pilasterAngle(i));
  });
  // A line of light on each pilaster: almost out while the core sleeps.
  const STRIP = new THREE.Color(0x8fe3ff);
  const strips = lightOf(0x000000);
  copies(shell, new THREE.BoxGeometry(0.03, WALL - 1, 0.07), strips, BAYS, (i, o) => {
    o.position.copy(polar(pilasterAngle(i), R - 0.41, WALL / 2));
    o.rotation.y = outward(pilasterAngle(i));
  });
  hoop(shell, R - 0.1, 0.1, metal, 0, WALL, 0);
  hoop(shell, R - 0.05, 0.06, brass, 0, 0.06, 0);

  // The archives themselves: drawers in every bay but the doorway's, each with its handle, its label and its lamp.
  const ROWS = 5;
  const columns: number[] = [];
  for (let bay = 1; bay < BAYS; bay += 1) for (let column = -2; column <= 2; column += 1) columns.push(DOOR_ANGLE + (bay * TAU) / BAYS + column * 0.07);
  const drawer = (radius: number, lift: number, aside = 0) => (index: number, o: THREE.Object3D) => {
    const angle = columns[Math.floor(index / ROWS)];
    o.position.copy(polar(angle, radius, 0.74 + (index % ROWS) * 0.6 + lift));
    o.position.x -= Math.sin(angle) * aside;
    o.position.z += Math.cos(angle) * aside;
    o.rotation.y = outward(angle);
  };
  const drawers = columns.length * ROWS;
  copies(shell, new THREE.BoxGeometry(0.12, 0.5, 0.58), mat(0x2b2f38, 0.5, 0.8), drawers, drawer(R - 0.08, 0));
  copies(shell, new THREE.BoxGeometry(0.035, 0.03, 0.2), brass, drawers, drawer(R - 0.15, 0.1));
  copies(shell, new THREE.BoxGeometry(0.01, 0.08, 0.24), mat(0xbdb49c, 0.9), drawers, drawer(R - 0.142, -0.08));
  const AMBER = new THREE.Color(0xffa23a);
  const CYAN = new THREE.Color(0x8fe9ff);
  const lamps = lightOf(0x000000);
  copies(shell, new THREE.BoxGeometry(0.012, 0.035, 0.035), lamps, drawers, drawer(R - 0.142, 0.18, 0.22));

  // Brass set in the floor: two circles, and a line from the platform to each pilaster.
  for (const radius of [4.7, 7]) {
    const inlay = new THREE.Mesh(new THREE.RingGeometry(radius, radius + 0.06, 96), brass);
    inlay.rotation.x = -Math.PI / 2;
    put(shell, inlay, 0, 0.004, 0);
  }
  copies(shell, new THREE.BoxGeometry(5.3, 0.008, 0.05), brass, BAYS, (i, o) => {
    o.position.copy(polar(pilasterAngle(i), 6.4, 0.003));
    o.rotation.y = outward(pilasterAngle(i));
  });

  // The oculus at the top of the dome, and the shaft of light that falls from it onto the core.
  const OCULUS = new THREE.Color(0xcfeaff);
  const oculus = new THREE.Mesh(new THREE.CircleGeometry(1.25, 40), lightOf(0x000000));
  oculus.rotation.x = Math.PI / 2;
  put(shell, oculus, 0, TOP - 0.06, 0);
  hoop(shell, 1.3, 0.07, brass, 0, TOP - 0.09, 0);
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(1.2, 2.3, TOP - 0.5, 40, 1, true),
    hologram(gradientTexture([[0, "#ffffff"], [0.55, "#5d7f99"], [1, "#000000"]]), 0xbfe4ff),
  );
  put(shell, shaft, 0, (TOP + 0.5) / 2 - 0.1, 0);
  const MOTES = 140;
  const motePositions = new Float32Array(MOTES * 3);
  for (let i = 0; i < MOTES; i += 1) {
    const angle = Math.random() * TAU;
    const radius = Math.sqrt(Math.random()) * 2.1;
    motePositions.set([Math.cos(angle) * radius, 0.5 + Math.random() * (TOP - 1.2), Math.sin(angle) * radius], i * 3);
  }
  const moteAttribute = new THREE.BufferAttribute(motePositions, 3);
  moteAttribute.setUsage(THREE.DynamicDrawUsage);
  const moteGeometry = new THREE.BufferGeometry();
  moteGeometry.setAttribute("position", moteAttribute);
  const motes = new THREE.Points(moteGeometry, new THREE.PointsMaterial({ color: 0xdff2ff, size: 0.028, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  motes.frustumCulled = false;
  shell.add(motes);

  // The name of the place, opposite the doorway; and the way back up.
  const lettering = (title: string, subtitle: string, width: number) =>
    new THREE.Mesh(new THREE.PlaneGeometry(width, width * 0.3125), new THREE.MeshBasicMaterial({ map: signTexture(title, subtitle), transparent: true, toneMapped: false, fog: false }));
  put(shell, lettering(ARCHIVE.name, "niveau −1 · ce que le musée avait oublié", 2.6), 0, 3.92, -(R - 0.25));
  const door = put(shell, new THREE.Group(), 0, 0, R - 0.22);
  const { width: doorWidth, height: doorHeight } = ARCHIVE.door;
  for (const side of [-1, 1]) box(door, 0.3, doorHeight + 0.3, 0.36, metal, side * (doorWidth / 2 + 0.15), (doorHeight + 0.3) / 2, 0);
  box(door, doorWidth + 0.9, 0.32, 0.36, metal, 0, doorHeight + 0.16, 0);
  put(door, new THREE.Mesh(new THREE.PlaneGeometry(doorWidth, doorHeight), new THREE.MeshBasicMaterial({ map: portalTexture(true, "#c98a4b"), fog: false })), 0, doorHeight / 2, 0.1).rotation.y = Math.PI;
  put(door, lettering("Salle Santé", "par l’escalier", 1.9), 0, doorHeight + 0.72, -0.23).rotation.y = Math.PI;
  const exitTarget: Target = { kind: "exit", name: "Remonter vers la Salle Santé", to: PASSAGE.room };
  const exitProxy = put(door, spot(new THREE.PlaneGeometry(doorWidth, doorHeight), exitTarget), 0, doorHeight / 2, -0.2);
  exitProxy.rotation.y = Math.PI;
  // Nothing of the room throws a shadow: only what stands in the middle does, under the oculus.
  shell.traverse((child) => (child.castShadow = false));

  // ---- The platform and the cradle of the core ------------------------------
  const centre = put(group, new THREE.Group());
  const paving = stone(3, 3, 0x70737d);
  let below = 0;
  for (const step of ARCHIVE.steps) {
    const disc = cyl(centre, step.r, step.r, step.h - below, paving, 0, (step.h + below) / 2, 0, 72);
    disc.castShadow = false;
    disc.receiveShadow = true;
    hoop(centre, step.r - 0.03, 0.022, brass, 0, step.h, 0).castShadow = false;
    below = step.h;
  }
  const circle = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.62, 72), hologram(null, 0x8fe3ff));
  circle.rotation.x = -Math.PI / 2;
  put(centre, circle, 0, DECK + 0.005, 0);
  lathe(centre, [[0.86, 0], [0.86, 0.07], [0.62, 0.13], [0.4, 0.5], [0.34, 0.82], [0.46, 0.96], [0.54, 1.02], [0.54, 1.06], [0, 1.06]], metal, 0, DECK, 0);
  hoop(centre, 0.63, 0.02, brass, 0, DECK + 0.135, 0);
  hoop(centre, 0.47, 0.02, brass, 0, DECK + 0.97, 0);
  const dish = lightOf(0x000000);
  cyl(centre, 0.42, 0.42, 0.012, dish, 0, DECK + 1.068, 0, 40).castShadow = false;
  // Three arms hold nothing: they only point at what floats above them.
  around(3, (angle) => {
    tube(centre, [polar(angle, 0.5, DECK + 0.98), polar(angle, 0.95, DECK + 1), polar(angle, 1.17, DECK + 1.16), polar(angle, 1.2, DECK + 1.36)], 0.035, metal);
    const tip = polar(angle, 1.2, DECK + 1.4);
    ball(centre, 0.055, dish, tip.x, tip.y, tip.z, 14).castShadow = false;
  });

  // ---- Le Noyau de Mémoire ------------------------------------------------------
  const coreCentre = V(0, ARCHIVE.core, 0);
  const core = put(group, new THREE.Group(), 0, ARCHIVE.core, 0);
  const studs = lightOf(0x000000);
  const rings = [0.72, 0.86, 1].map((radius, index) => {
    const pivot = put(core, new THREE.Group());
    hoop(pivot, radius, 0.022 + index * 0.004, brass);
    copies(pivot, new THREE.BoxGeometry(0.06, 0.034, 0.034), studs, 12, (k, o) => {
      o.position.copy(polar((k * TAU) / 12, radius));
      o.rotation.y = outward((k * TAU) / 12);
    });
    return pivot;
  });

  // The crystal: twenty shards that fit together. Asleep, it is cracked; restored, it opens like a flower.
  const crystal = put(core, new THREE.Group());
  const facets = mat(0xd8f4ff, 0.12, 0.05, { flatShading: true, emissive: 0x3db8ff, emissiveIntensity: 0.2, transparent: true });
  const facetEdges = new THREE.LineBasicMaterial({ color: 0xcfefff, transparent: true, opacity: 0.4 });
  const solid = new THREE.IcosahedronGeometry(0.34, 0);
  const corners = (solid.index ? solid.toNonIndexed() : solid).attributes.position;
  const shards = Array.from({ length: corners.count / 3 }, (_, face) => {
    const [a, b, c] = [0, 1, 2].map((k) => V().fromBufferAttribute(corners, face * 3 + k));
    const middle = V().add(a).add(b).add(c).divideScalar(3);
    const heart = middle.clone().negate(); // the middle of the crystal, seen from the shard
    for (const corner of [a, b, c]) corner.sub(middle);
    const geometry = new THREE.BufferGeometry().setFromPoints([a, b, c, heart, b, a, heart, c, b, heart, a, c]);
    geometry.computeVertexNormals();
    const mesh = part(crystal, geometry, facets, middle.x, middle.y, middle.z);
    mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geometry), facetEdges));
    return { mesh, middle, normal: middle.clone().normalize(), crack: 0.012 + Math.random() * 0.05 };
  });

  // What the crystal holds: the museum on the day it opened to everyone. A small rotunda of light,
  // and people walking to it from every side.
  const memory = put(core, new THREE.Group(), 0, -0.1, 0);
  const gilded = mat(0xffd98a, 0.35, 0.6, { emissive: 0xffb44a, emissiveIntensity: 0.9 });
  cyl(memory, 0.2, 0.21, 0.02, gilded, 0, 0.01, 0, 40);
  copies(memory, new THREE.CylinderGeometry(0.008, 0.008, 0.11, 8), gilded, 10, (k, o) => o.position.copy(polar((k * TAU) / 10, 0.14, 0.075)));
  hoop(memory, 0.145, 0.012, gilded, 0, 0.132, 0);
  part(memory, new THREE.SphereGeometry(0.15, 28, 12, 0, TAU, 0, Math.PI / 2), gilded, 0, 0.135, 0).scale.y = 0.8;
  ball(memory, 0.016, lightOf(0xfff3d6), 0, 0.27, 0, 12);
  cyl(memory, 0.4, 0.4, 0.004, glass(0xffe2a8, 0.16), 0, 0.002, 0, 48).castShadow = false;
  const PEOPLE = 36;
  const walkers = Array.from({ length: PEOPLE }, (_, i) => ({ angle: (i * TAU) / PEOPLE + Math.random() * 0.12, phase: Math.random(), pace: 0.03 + Math.random() * 0.02 }));
  const peopleAttribute = new THREE.BufferAttribute(new Float32Array(PEOPLE * 3), 3);
  peopleAttribute.setUsage(THREE.DynamicDrawUsage);
  const peopleGeometry = new THREE.BufferGeometry();
  peopleGeometry.setAttribute("position", peopleAttribute);
  const people = new THREE.Points(peopleGeometry, new THREE.PointsMaterial({ color: 0xfff1c8, size: 0.022, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  people.frustumCulled = false;
  memory.add(people);

  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture("150,225,255"), transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  core.add(halo);

  // A dial around the core: one mark per year. The last one is missing.
  const dial = put(core, new THREE.Group());
  dial.rotation.set(0.32, 0, 0.14);
  const marks = lightOf(0x000000);
  const markAngle = (year: number) => ((year - TIMELINE.first) * TAU) / TIMELINE.slots;
  hoop(dial, 1.02, 0.005, marks).castShadow = false;
  copies(dial, new THREE.BoxGeometry(0.08, 0.012, 0.012), marks, TIMELINE.last - TIMELINE.first, (k, o) => {
    const angle = markAngle(TIMELINE.first + k);
    o.position.copy(polar(angle, 1.07));
    o.rotation.y = outward(angle);
    if (k % 5 === 0) o.scale.x = 1.8;
  });
  const lastMark = put(dial, new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.022, 0.022), lightOf(0xffd27a)));
  lastMark.position.copy(polar(markAngle(TIMELINE.last), 1.09));
  lastMark.rotation.y = outward(markAngle(TIMELINE.last));

  // ---- The ring of years ------------------------------------------------------
  // Each texture is used twice: once to be read from outside the ring, once mirrored to be read from inside.
  const timeline = put(group, new THREE.Group(), 0, RING.y, 0);
  const lastSlot = (TIMELINE.last - TIMELINE.first) / TIMELINE.slots;
  timeline.rotation.y = Math.PI - (lastSlot + 0.5 / TIMELINE.slots) * TAU; // the missing year faces the visitor who walks in
  const bothSides = (map: THREE.Texture, colour: number, geometry: THREE.BufferGeometry) => {
    const mirrored = map.clone();
    mirrored.wrapS = THREE.RepeatWrapping;
    mirrored.repeat.x = -1;
    mirrored.needsUpdate = true;
    const materials = [hologram(map, colour, THREE.FrontSide), hologram(mirrored, colour, THREE.BackSide)];
    for (const material of materials) timeline.add(new THREE.Mesh(geometry, material));
    return materials;
  };
  const years = bothSides(timelineTexture(), 0xffffff, new THREE.CylinderGeometry(RING.radius, RING.radius, RING.height, 128, 1, true));
  const lastYear = bothSides(lastYearTexture(), 0xffffff, new THREE.CylinderGeometry(RING.radius, RING.radius, RING.height, 6, 1, true, lastSlot * TAU, TAU / TIMELINE.slots));

  // ---- The fragments ------------------------------------------------------------
  // Real successes of the museum, spread over its rooms and its years: their titles are the museum's own.
  const reals = exhibits.filter((exhibit) => exhibit.kind === "reel").sort((a, b) => a.year - b.year);
  const count = Math.min(reals.length, highQuality ? 14 : 8);
  const pane = glass(0x9fdcff, 0.2);
  const paneEdges = new THREE.LineBasicMaterial({ color: 0x9fe6ff, transparent: true, opacity: 0.6 });
  const fragments = Array.from({ length: count }, (_, i) => {
    const exhibit = reals[Math.floor((i * reals.length) / count)];
    const g = put(group, new THREE.Group());
    g.rotation.order = "YXZ";
    const jag = () => (Math.random() - 0.5) * 0.08;
    const outline = ([[-0.56, -0.2], [-0.3, -0.33], [0.38, -0.3], [0.6, -0.05], [0.47, 0.3], [-0.2, 0.34], [-0.6, 0.12]] as const).map(([x, y]) => [x + jag(), y + jag()] as [number, number]);
    const sheet = slab(g, outline, 0.016, pane);
    sheet.castShadow = false;
    g.add(new THREE.LineSegments(new THREE.EdgesGeometry(sheet.geometry), paneEdges));
    const map = plaqueTexture(exhibit.year, exhibit.title, "reel");
    const label = mat(0xffffff, 0.6, 0, { map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.25 });
    for (const side of [1, -1]) {
      const face = part(g, new THREE.PlaneGeometry(0.84, 0.328), label, 0, 0, side * 0.011);
      face.castShadow = false;
      if (side < 0) face.rotation.y = Math.PI;
    }
    return {
      group: g,
      label,
      angle: (i * TAU) / count + 0.35,
      radius: 4.9 + (i % 3) * 0.9,
      height: 2.5 + ((i * 7) % 5) * 0.28,
      phase: i * 1.7,
      /** Its place once restored: in date order, along the half of the ring that holds the real years. */
      slot: Math.PI / 2 - timeline.rotation.y - (((i + 0.5) / count) * (TIMELINE.turn - TIMELINE.first) * TAU) / TIMELINE.slots,
    };
  });

  // ---- Light ----------------------------------------------------------------------
  const ambientBase = highQuality ? 0.2 : 0.5;
  const ambient = new THREE.HemisphereLight(0x8fa6d8, 0x08090f, ambientBase);
  group.add(ambient);
  let coreLight: THREE.PointLight | null = null;
  let skyLight: THREE.SpotLight | null = null;
  let fill: THREE.DirectionalLight | null = null;
  const sconces: THREE.PointLight[] = [];
  if (highQuality) {
    coreLight = new THREE.PointLight(0x7fcfff, 0, 18, 1.5);
    core.add(coreLight);
    skyLight = new THREE.SpotLight(0xcfe6ff, 0, 14, 0.42, 0.6, 1.2);
    skyLight.castShadow = true;
    skyLight.shadow.mapSize.set(1024, 1024);
    skyLight.shadow.camera.near = 1;
    skyLight.shadow.camera.far = 11;
    skyLight.shadow.bias = -0.0005;
    put(group, skyLight, 0, TOP - 0.3, 0);
    group.add(skyLight.target);
    // Three warm lamps high on the wall, which only come on with the memory.
    around(3, (angle) => {
      const lamp = new THREE.PointLight(0xffdcb0, 0, 13, 1.6);
      lamp.position.copy(polar(angle, R - 1.6, WALL - 0.7));
      group.add(lamp);
      sconces.push(lamp);
    }, DOOR_ANGLE + Math.PI / 3);
  } else {
    // Phones: one soft light from above instead of the lamps.
    fill = new THREE.DirectionalLight(0xdfeaff, 0.7);
    fill.position.set(1.5, TOP, 2.5);
    group.add(fill);
  }
  const WHITE = new THREE.Color(0xffffff);
  const GOLD = new THREE.Color(0xffc24a);
  const COLD = new THREE.Color(0x7fcfff);
  const WARM = new THREE.Color(0xfff0d2);

  // ---- What can be pointed at -------------------------------------------------------
  const coreTarget: Target & { kind: "quest" } = { kind: "quest", id: "core", verb: "Examiner", label: "Le Noyau de Mémoire" };
  const coreProxy = put(group, spot(new THREE.CylinderGeometry(1.3, 1.3, 3.2, 20), coreTarget), 0, DECK + 1.6, 0);
  const subject: QuestSubject = {
    id: "quest:core",
    centre: coreCentre,
    distance: 4.3,
    elevation: -0.04,
    range: { min: 2.4, max: 6.4, low: -0.25, high: 0.55, reach: ARCHIVE.radius - 1.6 },
    drift: 0.11,
  };

  // ---- The restoration ------------------------------------------------------------
  let progress = 0; // 0 = the core sleeps, 1 = the last memory is restored
  let running = false;
  let finished: (() => void) | null = null;
  let spin = 0;
  const SECONDS = 10; // as long as its sound (the "memory" cue of sound.ts)

  function show(time: number, dt: number) {
    const p = progress;
    const wake = seg(p, 0, 0.12); // the rings gather speed
    const gather = seg(p, 0.5, 0.72); // the cracks close, the rings fall into line
    const open = seg(p, 0.7, 0.86); // the crystal opens on the memory
    const lit = seg(p, 0.58, 0.97); // the room lights up
    const flash = running ? Math.exp(-(((p - 0.73) / 0.045) ** 2)) : 0;
    // The pulse of a core that sleeps: it comes and goes, like a lamp about to fail.
    const falter = (1 - lit) * (0.5 + 0.5 * Math.sin(time * 2.3) * Math.sin(time * 7.1));

    spin += dt * (0.22 + 1.9 * wake * (1 - lit) + 0.25 * lit);
    const mess = 1 - gather;
    const shudder = reducedMotion ? 0 : mess * 0.05 * Math.sin(time * 9);
    rings[0].rotation.set(spin * 0.9, 0, 0.5 * mess + shudder);
    rings[1].rotation.set(0.35 * mess, spin * 0.6, Math.PI / 2 + spin * 0.4);
    rings[2].rotation.set(Math.PI / 2 + 0.25 * mess - shudder, spin * 0.3, spin * 0.7);
    studs.color.copy(CYAN).multiplyScalar(0.12 + 0.3 * falter + 0.88 * lit);
    dial.rotation.y = -spin * 0.2;
    marks.color.copy(CYAN).multiplyScalar(0.3 + 0.7 * lit);
    lastMark.scale.setScalar(Math.max(0.001, seg(p, 0.9, 0.98)));

    facets.emissiveIntensity = 0.12 + 0.25 * falter + 1.5 * gather - 0.8 * open + 2 * flash;
    facets.opacity = 1 - 0.5 * open;
    facetEdges.opacity = 0.35 + 0.5 * lit;
    for (const shard of shards) {
      shard.mesh.position.copy(shard.middle).addScaledVector(shard.normal, shard.crack * (1 - gather) + 0.3 * open);
      shard.mesh.scale.setScalar(1 - 0.22 * open);
    }
    crystal.rotation.set(0.2 * Math.sin(time * 0.11), time * 0.18, 0);

    memory.visible = open > 0.001;
    memory.scale.setScalar(Math.max(0.001, open));
    memory.rotation.y = -time * 0.1;
    if (memory.visible) {
      walkers.forEach((walker, i) => {
        const radius = 0.38 - ((time * walker.pace + walker.phase) % 1) * 0.2;
        peopleAttribute.setXYZ(i, Math.cos(walker.angle) * radius, 0.012, Math.sin(walker.angle) * radius);
      });
      peopleAttribute.needsUpdate = true;
    }

    halo.scale.setScalar(1.5 + 0.6 * wake + 3 * flash + 1.1 * lit);
    halo.material.opacity = Math.min(1, 0.2 + 0.2 * falter + 0.45 * lit + 0.6 * flash);
    halo.material.color.copy(COLD).lerp(WARM, open).multiplyScalar(1.3);
    if (coreLight) {
      coreLight.intensity = 1.5 + 2 * falter + 16 * lit + 40 * flash;
      coreLight.color.copy(COLD).lerp(WARM, open);
    }
    dish.color.copy(CYAN).multiplyScalar(0.15 + 0.3 * falter + 0.85 * lit);
    circle.material.opacity = Math.min(1, 0.12 + 0.2 * falter + 0.6 * lit + flash);

    oculus.material.color.copy(OCULUS).multiplyScalar(0.25 + 0.75 * lit);
    shaft.material.opacity = 0.05 + 0.09 * lit;
    motes.material.opacity = 0.25 + 0.4 * lit;
    if (skyLight) skyLight.intensity = 11 + 51 * lit;
    for (const lamp of sconces) lamp.intensity = 26 * lit;
    if (fill) fill.intensity = 0.7 + 1.3 * lit;
    area.ambientBase = ambientBase * (1 + 2.2 * lit);
    strips.color.copy(STRIP).multiplyScalar(0.1 + 0.9 * lit);
    // The drawers' lamps: amber and dim; they blink while the memory comes back, then turn to steady light.
    const blink = running && lit < 1 ? 0.5 + 0.5 * Math.sin(time * 14) : 0;
    lamps.color.copy(AMBER).lerp(CYAN, lit).multiplyScalar(0.3 + 0.7 * Math.max(lit, wake * blink));

    const flicker = 0.75 + 0.25 * Math.sin(time * 3.3) * Math.sin(time * 1.3);
    // When the missing year lights up, a wave of its gold runs through the whole ring: seen from anywhere in the room.
    const wave = running ? Math.exp(-(((p - 0.94) / 0.035) ** 2)) : 0;
    for (const material of years) {
      material.opacity = 0.3 * flicker * (1 - lit) + 0.95 * lit;
      material.color.copy(WHITE).lerp(GOLD, wave);
    }
    for (const material of lastYear) material.opacity = seg(p, 0.9, 0.98);

    fragments.forEach((fragment, i) => {
      const start = 0.08 + (0.34 * i) / fragments.length;
      const leave = seg(p, start, start + 0.2);
      const back = seg(p, 0.86 + (0.08 * i) / fragments.length, 0.92 + (0.08 * i) / fragments.length);
      const g = fragment.group;
      fragment.label.emissiveIntensity = 0.25 + 0.2 * lit;
      g.visible = back > 0 || leave < 1;
      if (back > 0) {
        // Back in order, under the ring of years.
        g.position.copy(polar(fragment.slot, SHELF.radius, SHELF.y + 0.03 * Math.sin(time * 0.7 + fragment.phase)));
        g.rotation.set(0.1, inward(fragment.slot), 0);
        g.scale.setScalar(SHELF.scale * back);
      } else if (leave < 1) {
        // Adrift in the room; then drawn to the core along a spiral, smaller and smaller.
        const fly = reducedMotion ? 0 : leave * leave;
        const angle = fragment.angle + 2.6 * fly;
        const float = 0.09 * Math.sin(time * 0.6 + fragment.phase);
        g.position.copy(polar(angle, THREE.MathUtils.lerp(fragment.radius, 0.3, fly), THREE.MathUtils.lerp(fragment.height + float, ARCHIVE.core, fly)));
        g.rotation.set(0.14 * (1 - fly), inward(angle) + 0.3 * Math.sin(time * 0.25 + fragment.phase) + 6 * fly, 0);
        g.scale.setScalar(1 - 0.9 * leave);
      }
    });

    for (let i = 0; i < MOTES; i += 1) {
      let y = motePositions[i * 3 + 1] - (0.03 + (i % 5) * 0.008) * dt;
      if (y < 0.5) y = TOP - 0.8;
      motePositions[i * 3 + 1] = y;
    }
    moteAttribute.needsUpdate = true;
    coreTarget.label = p === 1 ? "Le Dernier Souvenir" : "Le Noyau de Mémoire";
  }

  const quest: QuestProps = {
    group,
    colliders: [],
    interactables: [],
    subjects: [subject],
    setSteps(steps) {
      const restored = steps.includes("memory");
      // Being restored, or restored already: nothing to do. (The step is saved when the sequence ends.)
      if (restored ? running || progress === 1 : !running && progress === 0) return;
      running = false;
      finished = null;
      progress = restored ? 1 : 0;
    },
    collect: () => false,
    sees: () => false,
    tick() {},
  };

  const area: Archives = {
    id: ARCHIVE.id,
    name: ARCHIVE.name,
    group,
    colliders: [{ x: 0, z: 0, r: ARCHIVE.pedestal }],
    interactables: [coreProxy, exitProxy],
    stations: [],
    quest,
    ambient,
    ambientBase,
    coreCentre,
    constrain: archiveConstrain,
    ground: archiveGround,
    ceiling: () => WALL,
    trigger: (p) => (archiveExit(p.x, p.z) ? exitTarget : null),
    spawn: () => ({ ...ARCHIVE_SPAWN }),
    restore(done) {
      if (running || progress === 1) return false;
      running = true;
      finished = done;
      return true;
    },
    restoring: () => running,
    tick(time, dt) {
      if (running) {
        progress = Math.min(1, progress + dt / SECONDS);
        if (progress === 1) {
          running = false;
          const done = finished;
          finished = null;
          done?.();
        }
      }
      show(time, dt);
    },
  };
  show(0, 0);
  return area;
}
