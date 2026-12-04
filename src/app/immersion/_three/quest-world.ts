// The objects of the secret quest « Les Archives Oubliées », as real things in
// the rooms: a folded paper on the floor of Salle Numérique, a conservation
// bench with a microscope in Salle Santé (four digits are engraved on its
// base), and one locked case in Salle Numérique that holds an access card and
// a second paper. Salle Santé also hides the way down (quest-passage.ts).
//
// Everything here is fiction made for the game: none of these objects is an
// exhibit, and the engraved number says nothing about a real instrument.
// The rules (which code, which steps) are in (app)/_lib/quest.ts.

import * as THREE from "three";
import { QUEST } from "../../(app)/_lib/quest";
import { ball, box, copies, cyl, glass, glow, hoop, mat, part, put, rod, steel, V } from "./kit";
import { schoolMicroscope } from "./models/societe";
import { buildPassage, type PaintWall, type Passage } from "./quest-passage";
import { themeOf } from "./themes";
import { KEYPAD_KEYS, cardTexture, engravingTextures, keypadTexture, labelTexture, paperTexture } from "./textures";
import type { Target } from "./world";

/** What the visitor can point at. */
export type QuestSpot = "paper" | "microscope" | "keypad" | "card" | "note2" | "uvnote" | "panel" | "reader" | "core";
/** What the visitor can pick up. */
export type QuestItem = "paper" | "card" | "note2";

/** Something the examination camera can turn around, like an exhibit. */
export type QuestSubject = {
  id: string;
  centre: THREE.Vector3;
  distance: number;
  /** For something much larger than an exhibit: how near and how far the camera may go, how low and how high. The room then stays lit around it. */
  range?: { min: number; max: number; low: number; high: number; /** The camera never goes further than this, whatever the screen. */ reach?: number };
  /** The height the camera starts at, as an angle above the object (0.1 by default). */
  elevation?: number;
  /** The camera turns slowly around it by itself while a text is on screen, in radians per second. */
  drift?: number;
  /** The camera stays on this side of the object (an angle around it, 0 = from +z) and cannot be turned around it: something against a wall. */
  facing?: number;
};

type BoxCollider = { x0: number; x1: number; z0: number; z1: number };

export type QuestProps = {
  group: THREE.Group;
  colliders: BoxCollider[];
  interactables: THREE.Object3D[];
  subjects: QuestSubject[];
  /** The hidden way down, in the room that has it. */
  way?: Passage;
  /** The quest's progress, as saved: papers already taken are gone, an opened case stays open. */
  setSteps(steps: readonly string[], animate: boolean): void;
  /** The visitor takes an object: it leaves its place and comes to them. `done` runs when it is in their hand. */
  collect(item: QuestItem, camera: THREE.Camera, done: () => void): boolean;
  /** True once the visitor has really looked at the engraved code: close enough, from the right side, with enough light. */
  sees(camera: THREE.Camera, torch: number, dt: number): boolean;
  tick(time: number, dt: number): void;
};

const brassOf = () => mat(0x9a8250, 0.36, 0.9);
const ironOf = () => mat(0x2a2c33, 0.45, 0.8);

/** A mesh that cannot be seen but can be pointed at. On layer 1 it cannot be pointed at either. */
function spot(geometry: THREE.BufferGeometry, target: Target) {
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
  mesh.userData.target = target;
  return mesh;
}
const enable = (mesh: THREE.Object3D, on: boolean) => mesh.layers.set(on ? 0 : 1);

/** A sheet folded in two and left half open on the floor: the crease stands up, the corners curl a little. */
function foldedSheet(width: number, depth: number) {
  const geometry = new THREE.PlaneGeometry(width, depth, 12, 4);
  geometry.rotateX(-Math.PI / 2);
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i += 1) {
    const across = Math.min(1, Math.abs(position.getX(i)) / (width / 2));
    const along = Math.min(1, Math.abs(position.getZ(i)) / (depth / 2));
    position.setY(i, 0.003 + 0.13 * width * (1 - across) ** 1.4 + 0.03 * width * across * across * along * along);
  }
  geometry.computeVertexNormals();
  const paper = mat(0xffffff, 0.92, 0, { map: paperTexture(), side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geometry, paper);
  mesh.castShadow = true;
  return mesh;
}

type Item = {
  id: QuestItem;
  object: THREE.Object3D;
  home: THREE.Vector3;
  turn: THREE.Quaternion;
  proxy: THREE.Mesh;
  taken: boolean;
  /** 0 = resting; otherwise the progress of the flight to the visitor's hand. */
  flight: number;
  to: THREE.Vector3;
  done: (() => void) | null;
  /** Can it be reached right now? (The case must be open.) */
  reachable: () => boolean;
};

function item(id: QuestItem, object: THREE.Object3D, proxy: THREE.Mesh, reachable: () => boolean = () => true): Item {
  return { id, object, home: object.position.clone(), turn: object.quaternion.clone(), proxy, taken: false, flight: 0, to: new THREE.Vector3(), done: null, reachable };
}

// ---------------------------------------------------------------------------
// Salle Numérique: the paper on the floor, and the locked case
// ---------------------------------------------------------------------------

/** Where things stand in the room (the entrance is at z = 0, the room runs towards -z). */
export const PAPER = { x: -5.45, z: -11.62, turn: 0.9 };
export const VAULT = { x: 6.15, z: -18.3 };
export const BENCH = { x: 4.5, z: -3.1 };

type Vault = {
  group: THREE.Group;
  items: Item[];
  caseProxy: THREE.Mesh;
  centre: THREE.Vector3;
  open: number;
  goal: number;
  tick(time: number, dt: number): void;
};

/** The locked case: a lacquered cabinet, a glass hood on two guide columns, a bolt, a keypad. Its front faces +z. */
function buildVault(highQuality: boolean): Vault {
  const g = new THREE.Group();
  const lacquer = mat(0x191b2d, 0.32, 0.25);
  const panel = mat(0x23263c, 0.5, 0.2);
  const brass = brassOf();
  const iron = ironOf();
  const TOP = 0.94;

  box(g, 1.08, 0.06, 0.7, brass, 0, 0.03, 0);
  box(g, 1.0, 0.84, 0.62, lacquer, 0, 0.48, 0).receiveShadow = true;
  box(g, 1.06, 0.04, 0.68, brass, 0, 0.92, 0);
  box(g, 0.86, 0.012, 0.46, mat(0x1c2350, 0.96), 0, TOP + 0.006, 0);
  // The front: two recessed panels framed with brass beading.
  for (const [centre, width] of [[-0.15, 0.58], [0.32, 0.24]] as const) {
    box(g, width, 0.62, 0.012, panel, centre, 0.48, 0.314);
    for (const side of [-1, 1]) {
      box(g, 0.012, 0.64, 0.016, brass, centre + (side * width) / 2, 0.48, 0.318);
      box(g, width, 0.012, 0.016, brass, centre, 0.48 + side * 0.31, 0.318);
    }
  }
  const plaque = part(
    g,
    new THREE.PlaneGeometry(0.44, 0.11),
    new THREE.MeshBasicMaterial({ map: labelTexture("Réserve · accès restreint", "#9a8250"), transparent: true, opacity: 0.9, toneMapped: false }),
    -0.15,
    0.66,
    0.322,
  );
  plaque.castShadow = false;

  // The keypad: a steel plate, twelve keys, a light that says locked or open.
  box(g, 0.15, 0.21, 0.014, iron, 0.32, 0.6, 0.327);
  const atlas = keypadTexture();
  KEYPAD_KEYS.forEach((_, index) => {
    const map = atlas.clone();
    map.repeat.set(1 / 3, 1 / 4);
    map.offset.set((index % 3) / 3, 1 - (Math.floor(index / 3) + 1) / 4);
    map.needsUpdate = true;
    box(g, 0.034, 0.034, 0.008, mat(0xffffff, 0.6, 0, { map }), 0.32 + ((index % 3) - 1) * 0.042, 0.663 - Math.floor(index / 3) * 0.042, 0.338);
  });
  box(g, 0.06, 0.03, 0.012, iron, 0.32, 0.74, 0.326);
  const led = mat(0xff4a3d, 0.4, 0, { emissive: 0xff2a1d, emissiveIntensity: 2 });
  ball(g, 0.008, led, 0.32, 0.74, 0.336, 12);

  // The hood: glass in a brass frame, sliding on two steel columns at the back.
  const HOOD = { w: 0.9, h: 0.36, d: 0.5, lift: 0.44 };
  for (const side of [-1, 1]) cyl(g, 0.011, 0.011, 0.94, steel(), side * 0.485, TOP + 0.47, -0.265, 12);
  const hood = put(g, new THREE.Group(), 0, TOP, 0);
  const glassGeometry = new THREE.BoxGeometry(HOOD.w, HOOD.h, HOOD.d);
  const pane = new THREE.Mesh(glassGeometry, glass(0xffffff, 0.1));
  put(hood, pane, 0, HOOD.h / 2, 0);
  put(hood, new THREE.LineSegments(new THREE.EdgesGeometry(glassGeometry), new THREE.LineBasicMaterial({ color: 0xb8bce0, transparent: true, opacity: 0.6 })), 0, HOOD.h / 2, 0);
  for (const y of [0.01, HOOD.h - 0.01]) {
    for (const side of [-1, 1]) {
      box(hood, HOOD.w + 0.02, 0.02, 0.02, brass, 0, y, (side * HOOD.d) / 2);
      box(hood, 0.02, 0.02, HOOD.d + 0.02, brass, (side * HOOD.w) / 2, y, 0);
    }
  }
  for (const x of [-1, 1]) for (const z of [-1, 1]) box(hood, 0.016, HOOD.h, 0.016, brass, (x * HOOD.w) / 2, HOOD.h / 2, (z * HOOD.d) / 2);
  for (const side of [-1, 1]) {
    for (const y of [0.03, HOOD.h - 0.03]) cyl(hood, 0.02, 0.02, 0.05, brass, side * 0.485, y, -0.265, 14);
    box(hood, 0.05, 0.02, 0.03, brass, side * 0.465, 0.03, -0.258);
    box(hood, 0.05, 0.02, 0.03, brass, side * 0.465, HOOD.h - 0.03, -0.258);
  }

  // The lock, on the strip of brass in front of the hood: a block, a bolt that goes into the hood's frame,
  // and a wheel that turns when the mechanism works.
  box(g, 0.16, 0.036, 0.062, brass, 0, TOP + 0.018, 0.297);
  const bolt = cyl(g, 0.007, 0.007, 0.07, steel(), 0.04, TOP + 0.012, 0.262, 12);
  bolt.rotation.x = Math.PI / 2;
  const wheel = put(g, new THREE.Group(), -0.04, TOP + 0.04, 0.297);
  cyl(wheel, 0.021, 0.021, 0.008, iron, 0, 0, 0, 20);
  box(wheel, 0.036, 0.008, 0.008, brass, 0, 0.007, 0);
  box(wheel, 0.008, 0.008, 0.036, brass, 0, 0.007, 0);

  // Inside: the access card on a small stand, and the second paper beside it.
  const cardGroup = put(g, new THREE.Group(), -0.18, TOP + 0.062, 0.02);
  cardGroup.rotation.set(-0.5, 0.25, 0);
  const face = cardTexture();
  box(cardGroup, 0.112, 0.071, 0.0018, mat(0x14172b, 0.4, 0.3));
  part(cardGroup, new THREE.PlaneGeometry(0.11, 0.0696), mat(0xffffff, 0.35, 0.1, { map: face, emissive: 0xffffff, emissiveMap: face, emissiveIntensity: 0.35 }), 0, 0, 0.0011);
  const stand = box(g, 0.13, 0.016, 0.05, glass(0xdff3ff, 0.35), -0.18, TOP + 0.02, 0.03);
  stand.rotation.y = 0.25;
  const note = foldedSheet(0.17, 0.12);
  put(g, note, 0.2, TOP + 0.012, 0.03).rotation.y = 0.4;

  // A soft light inside, which only comes on when the case opens.
  let inside: THREE.PointLight | null = null;
  if (highQuality) {
    inside = new THREE.PointLight(0xfff0d0, 0, 1.8, 2);
    put(g, inside, 0, TOP + 0.55, 0.1);
  }

  const caseProxy = put(g, spot(new THREE.BoxGeometry(1.14, 1.45, 0.82), { kind: "quest", id: "keypad", verb: "Composer le code", label: "Vitrine verrouillée" }), 0, 0.73, 0.04);
  const cardProxy = put(g, spot(new THREE.BoxGeometry(0.3, 0.3, 0.36), { kind: "quest", id: "card", verb: "Prendre", label: "Carte d’accès" }), -0.2, TOP + 0.12, 0.03);
  const noteProxy = put(g, spot(new THREE.BoxGeometry(0.34, 0.24, 0.36), { kind: "quest", id: "note2", verb: "Ramasser", label: "Feuillet plié" }), 0.22, TOP + 0.1, 0.03);

  const vault: Vault = {
    group: g,
    items: [],
    caseProxy,
    centre: new THREE.Vector3(0.12, 0.93, 0.2),
    open: 0,
    goal: 0,
    tick(time, dt) {
      // Just over two seconds: the wheel turns and the bolt goes back, then the hood rises.
      vault.open = THREE.MathUtils.clamp(vault.open + ((vault.goal > vault.open ? 1 : -1) * dt) / 2.2, Math.min(vault.open, vault.goal), Math.max(vault.open, vault.goal));
      const unlock = THREE.MathUtils.smoothstep(vault.open, 0, 0.28);
      const rise = THREE.MathUtils.smootherstep(vault.open, 0.26, 1);
      wheel.rotation.y = -unlock * Math.PI * 1.5;
      bolt.position.z = 0.262 + 0.034 * unlock;
      hood.position.y = TOP + HOOD.lift * rise;
      if (inside) inside.intensity = 4.5 * rise;
      const locked = vault.open === 0;
      led.color.setHex(locked ? 0xff4a3d : 0x3dff9a);
      led.emissive.setHex(locked ? 0xff2a1d : 0x1dff7a);
      led.emissiveIntensity = locked ? 1.4 + 0.8 * Math.sin(time * 2.2) : 2.4;
    },
  };
  const reachable = () => vault.open > 0.9;
  vault.items.push(item("card", cardGroup, cardProxy, reachable), item("note2", note, noteProxy, reachable));
  return vault;
}

// ---------------------------------------------------------------------------
// Salle Santé: the conservation bench and its microscope
// ---------------------------------------------------------------------------

type Bench = { group: THREE.Group; centre: THREE.Vector3; plate: THREE.Vector3 };

/** A work table of the museum's team: a microscope on a wooden base, a lamp, slides, a magnifier. The visitor's side is +z. */
function buildBench(highQuality: boolean): Bench {
  const g = new THREE.Group();
  const oak = mat(0x8a6a44, 0.62, 0.02);
  const walnut = mat(0x4a3826, 0.6, 0.02);
  const iron = ironOf();
  const brass = brassOf();
  const TOP = 0.92;

  const top = box(g, 1.5, 0.045, 0.75, oak, 0, TOP - 0.0225, 0);
  top.receiveShadow = true;
  for (const side of [-1, 1]) {
    box(g, 1.38, 0.1, 0.022, walnut, 0, TOP - 0.095, side * 0.33);
    box(g, 0.022, 0.1, 0.64, walnut, side * 0.69, TOP - 0.095, 0);
    for (const depth of [-1, 1]) box(g, 0.06, TOP - 0.045, 0.06, walnut, side * 0.68, (TOP - 0.045) / 2, depth * 0.31);
  }
  box(g, 1.3, 0.025, 0.5, walnut, 0, 0.22, 0);
  box(g, 0.5, 0.075, 0.012, oak, -0.3, TOP - 0.095, 0.343);
  ball(g, 0.014, brass, -0.3, TOP - 0.095, 0.358, 14);

  // The microscope on its base. The plate with the four digits is on the back of the base, away from the visitor.
  const BASE = { x: -0.12, h: 0.09 };
  box(g, 0.32, BASE.h, 0.26, walnut, BASE.x, TOP + BASE.h / 2, 0);
  box(g, 0.335, 0.006, 0.275, brass, BASE.x, TOP + BASE.h + 0.003, 0);
  const engraved = engravingTextures(QUEST.pin);
  const plate = part(
    g,
    new THREE.PlaneGeometry(0.2, 0.065),
    // Tarnished: in the room's own light the plate stays dark, and the digits with it.
    mat(0x6f6f6f, 0.5, 0.9, { map: engraved.map, bumpMap: engraved.bump, bumpScale: 2.5, envMapIntensity: 0.5 }),
    BASE.x,
    TOP + BASE.h / 2,
    -0.1306,
  );
  plate.rotation.y = Math.PI;
  plate.castShadow = false;
  const SCALE = 0.95;
  const holder = put(g, new THREE.Group(), BASE.x, TOP + BASE.h + 0.006 + 0.215 * SCALE, 0);
  holder.scale.setScalar(SCALE);
  schoolMicroscope(holder);

  // An articulated lamp, aimed at the instrument.
  const foot = V(0.54, TOP + 0.02, -0.2);
  const elbow = V(0.52, TOP + 0.38, -0.27);
  const head = V(0.3, TOP + 0.54, -0.12);
  const aim = V(BASE.x, TOP + 0.28, 0);
  cyl(g, 0.075, 0.085, 0.02, iron, foot.x, TOP + 0.01, foot.z, 28);
  rod(g, foot, elbow, 0.008, brass);
  rod(g, elbow, head, 0.008, brass);
  for (const joint of [foot, elbow, head]) ball(g, 0.014, iron, joint.x, joint.y, joint.z, 12);
  const shade = cyl(g, 0.028, 0.085, 0.12, mat(0x1f4d48, 0.4, 0.5, { side: THREE.DoubleSide }), head.x, head.y, head.z, 28);
  const beam = aim.clone().sub(head).normalize();
  shade.quaternion.setFromUnitVectors(V(0, -1, 0), beam);
  shade.position.addScaledVector(beam, 0.05);
  const bulb = ball(g, 0.022, glow(0xffe9c0, 2.2), head.x, head.y, head.z, 14);
  bulb.position.addScaledVector(beam, 0.07);
  bulb.castShadow = false;
  if (highQuality) {
    const light = new THREE.SpotLight(0xffe6bf, 26, 2.6, 0.62, 0.8, 2);
    light.position.copy(head);
    light.target.position.copy(aim);
    g.add(light, light.target);
  }

  // The tools of the trade: a tray of glass slides, a magnifier, a notebook and its pencil.
  box(g, 0.2, 0.03, 0.11, walnut, 0.36, TOP + 0.015, 0.2);
  copies(g, new THREE.BoxGeometry(0.0022, 0.05, 0.076), glass(0xdff3ff, 0.45), 9, (index, o) => {
    o.position.set(0.28 + index * 0.02, TOP + 0.045, 0.2);
    o.rotation.z = 0.12;
  });
  const lens = put(g, new THREE.Group(), -0.55, TOP + 0.008, 0.21);
  lens.rotation.y = 0.6;
  hoop(lens, 0.046, 0.006, brass);
  cyl(lens, 0.044, 0.044, 0.004, glass(0xeaf6ff, 0.3), 0, 0, 0, 28);
  rod(lens, V(0.05, 0, 0), V(0.15, 0, 0), 0.008, walnut);
  const book = put(g, new THREE.Group(), -0.52, TOP, -0.15);
  book.rotation.y = -0.2;
  box(book, 0.16, 0.024, 0.22, mat(0x22335a, 0.7), 0, 0.012, 0);
  box(book, 0.152, 0.018, 0.214, mat(0xeae6d8, 0.9), 0.003, 0.012, 0);
  box(book, 0.16, 0.003, 0.22, mat(0x22335a, 0.7), 0, 0.0255, 0);
  rod(book, V(-0.05, 0.032, -0.06), V(0.04, 0.032, 0.08), 0.004, mat(0xd9a520, 0.6), 6);
  // A small card on the table says what this is: a workplace, not an exhibit.
  const card = put(g, new THREE.Group(), 0.42, TOP, 0.3);
  card.rotation.x = -0.32;
  part(
    card,
    new THREE.PlaneGeometry(0.36, 0.09),
    new THREE.MeshBasicMaterial({ map: labelTexture("Atelier de conservation", "#14b8a6"), transparent: true, toneMapped: false }),
    0,
    0.05,
    0,
  ).castShadow = false;

  put(g, spot(new THREE.BoxGeometry(0.44, 0.62, 0.44), { kind: "quest", id: "microscope", verb: "Examiner", label: "Microscope de l’atelier" }), BASE.x, TOP + 0.34, 0);
  // The camera turns around a point low on the instrument, so that its base stays in view from close up.
  return { group: g, centre: new THREE.Vector3(BASE.x, TOP + 0.17, 0), plate: new THREE.Vector3(BASE.x, TOP + BASE.h / 2, -0.131) };
}

// ---------------------------------------------------------------------------

/** The quest's objects for one room, or null for a room that has none. */
export function buildQuestProps(slug: string, highQuality: boolean, paintWall?: PaintWall): QuestProps | null {
  if (slug !== "numerique" && slug !== "sante") return null;
  const group = new THREE.Group();
  const colliders: BoxCollider[] = [];
  const interactables: THREE.Object3D[] = [];
  const subjects: QuestSubject[] = [];
  const items: Item[] = [];
  let vault: Vault | null = null;
  let plate: { position: THREE.Vector3; normal: THREE.Vector3 } | null = null;
  let way: Passage | undefined;
  let gaze = 0;

  /** A point of an object, as the room sees it. (The room itself is not moved: its space is the scene's.) */
  const inRoom = (object: THREE.Object3D, point: THREE.Vector3) => {
    object.updateWorldMatrix(true, false);
    return object.localToWorld(point);
  };

  if (slug === "numerique") {
    // The first paper: on the floor between a display case and the wall, half hidden by the pedestal.
    const sheet = foldedSheet(0.21, 0.148);
    put(group, sheet, PAPER.x, 0, PAPER.z).rotation.y = PAPER.turn;
    const proxy = put(group, spot(new THREE.BoxGeometry(0.5, 0.34, 0.5), { kind: "quest", id: "paper", verb: "Ramasser" }), PAPER.x, 0.17, PAPER.z);
    items.push(item("paper", sheet, proxy));
    interactables.push(proxy);

    vault = buildVault(highQuality);
    put(group, vault.group, VAULT.x, 0, VAULT.z).rotation.y = -Math.PI / 2; // its front faces the room
    items.push(...vault.items);
    interactables.push(vault.caseProxy, ...vault.items.map((entry) => entry.proxy));
    colliders.push({ x0: VAULT.x - 0.36, x1: VAULT.x + 0.36, z0: VAULT.z - 0.56, z1: VAULT.z + 0.56 });
    subjects.push({ id: "quest:keypad", centre: inRoom(vault.group, vault.centre.clone()), distance: 1.55 });
  } else {
    const bench = buildBench(highQuality);
    put(group, bench.group, BENCH.x, 0, BENCH.z).rotation.y = -Math.PI / 2; // the visitor's side faces the room's axis
    bench.group.traverse((child) => {
      if ((child as THREE.Mesh).userData.target) interactables.push(child);
    });
    colliders.push({ x0: BENCH.x - 0.4, x1: BENCH.x + 0.4, z0: BENCH.z - 0.78, z1: BENCH.z + 0.78 });
    subjects.push({ id: "quest:microscope", centre: inRoom(bench.group, bench.centre.clone()), distance: 1.1 });
    const position = inRoom(bench.group, bench.plate.clone());
    const normal = inRoom(bench.group, bench.plate.clone().add(V(0, 0, -1))).sub(position);
    plate = { position, normal };

    way = buildPassage(themeOf(slug).wall, highQuality, paintWall);
    group.add(way.group);
    interactables.push(...way.interactables);
  }

  const refresh = () => {
    for (const entry of items) enable(entry.proxy, !entry.taken && entry.reachable());
    if (vault) enable(vault.caseProxy, vault.goal === 0);
  };
  refresh();

  const toCamera = new THREE.Vector3();
  const forward = new THREE.Vector3();
  let ready = false;

  return {
    group,
    colliders,
    interactables,
    subjects,
    way,
    setSteps(steps, animate) {
      way?.setSteps(steps, animate);
      for (const entry of items) {
        const taken = steps.includes(entry.id);
        if (entry.flight > 0 && taken) continue; // on its way to the visitor's hand
        entry.taken = taken;
        entry.flight = 0;
        entry.done = null;
        entry.object.visible = !taken;
        entry.object.position.copy(entry.home);
        entry.object.quaternion.copy(entry.turn);
        entry.object.scale.setScalar(1);
      }
      if (vault) {
        vault.goal = steps.includes("case") ? 1 : 0;
        if (!animate) vault.open = vault.goal;
      }
      refresh();
    },
    collect(id, camera, done) {
      const entry = items.find((candidate) => candidate.id === id);
      if (!entry || entry.taken || entry.flight > 0 || !entry.reachable()) return false;
      entry.taken = true;
      entry.flight = 0.0001;
      entry.done = done;
      // Towards the visitor's free hand: a little below the eyes, on the left.
      camera.getWorldDirection(forward);
      entry.to.copy(camera.position).addScaledVector(forward, 0.42);
      entry.to.y -= 0.24;
      entry.to.addScaledVector(toCamera.set(forward.z, 0, -forward.x).normalize(), 0.1);
      entry.object.parent?.updateWorldMatrix(true, false);
      entry.object.parent?.worldToLocal(entry.to);
      refresh();
      return true;
    },
    sees(camera, torch, dt) {
      if (!plate) return false;
      toCamera.copy(camera.position).sub(plate.position);
      const distance = toCamera.length();
      toCamera.divideScalar(distance);
      camera.getWorldDirection(forward);
      // From behind the instrument, looking at the plate, and near enough: with the flashlight on it reads from further away.
      const reading = toCamera.dot(plate.normal) > 0.5 && forward.dot(toCamera) < -0.9 && distance < (torch > 0.5 ? 2.4 : 0.85);
      gaze = reading ? gaze + dt : 0;
      return gaze > 0.8;
    },
    tick(time, dt) {
      for (const entry of items) {
        if (entry.flight === 0) continue;
        entry.flight = Math.min(1, entry.flight + dt / 0.55);
        const t = entry.flight;
        const ease = t * t * (3 - 2 * t);
        entry.object.position.lerpVectors(entry.home, entry.to, ease);
        entry.object.position.y += 0.1 * Math.sin(Math.PI * t);
        entry.object.rotateY(dt * 2.5);
        entry.object.scale.setScalar(1 - 0.65 * ease);
        if (t === 1) {
          entry.flight = 0;
          entry.object.visible = false;
          const done = entry.done;
          entry.done = null;
          done?.();
        }
      }
      if (vault) {
        vault.tick(time, dt);
        const now = vault.open > 0.9;
        if (now !== ready) {
          ready = now;
          refresh();
        }
      }
      way?.tick(time, dt);
    },
  };
}
