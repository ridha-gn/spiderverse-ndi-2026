// « Jackpot Souvenir », played on its slot machine in the casino room: a cabinet 0.77 m wide, 0.80 m deep and 1.54 m
// tall at the model's own size, three drums behind its front panel (Salle, Année, Impact), its lever on the right, and a
// screen floating above. In the room it stands JACKPOT_SCALE times bigger on a walnut plinth (JACKPOT_PLINTH), so that
// it matches a standing visitor: JACKPOT_STANDS says where its parts are then.
// The machine's panels carry the museum's own French artwork, drawn in code (casino-screens.ts).
//
// The page drives it with commands (JackpotTableCommand). A pull repaints, unseen, the slot each drum will stop on with
// the server's value (opposite the one showing: casino-jackpot.ts, landingSlot), then the lever and the drums follow the
// planned pull (planPull, pullPoseAt), each drum blurred while it turns fast. The cabinet and the lever are code-built
// first (the stand-in, at the model's sizes); the prepared model (/models/casino/slot-machine.glb, casino-models-report.md
// « Slot machine ») takes their place once loaded, but only while the reels rest. The drums are the same on both. The
// machine is built in its own frame: it faces +z, where the visitor stands.

import * as THREE from "three";
import { clientLogger } from "@/lib/logger/client";
import { loadScene } from "./assets";
import { casinoMaterials } from "./casino-materials";
import { jackpotScreenTexture, reelStripTexture, repaintReelEntry, slotFrontTexture, slotLowerTexture, slotSignTexture } from "./casino-screens";
import { glowTexture } from "./textures";
import {
  PULL_SECONDS,
  REEL_IDS,
  REEL_SLOTS,
  jackpotControls,
  jackpotScreen,
  landingSlot,
  separateNeighbours,
  planPull,
  pullPoseAt,
  reelAngle,
  type JackpotControlId,
  type JackpotScreen,
  type JackpotTableCommand,
  type PullPlan,
  type PullPose,
  type ReelId,
  type ReelValues,
} from "../_lib/casino-jackpot";
import type { Target } from "./world";

/**
 * The slot machine, driven by the page. While a pull runs, only `set` and `screen` are heard: another `pull` or a `rest`
 * is ignored (the page refuses them anyway). The pieces move only when played: no idle reel or lever motion.
 */
export type JackpotTable = {
  /** The controls' invisible targets, of kind `casino-control` (game « jackpot », control « levier »): the lever and the machine's front. */
  interactables: THREE.Object3D[];
  command(c: JackpotTableCommand): void;
  /** The control under the pointer, lit; null for none. */
  hover(control: JackpotControlId | null): void;
  /** Puts a pull under way at its end, the reels on their values and the lever up, and calls `onLanded` once (nothing with no pull under way). */
  stop(): void;
  /** True when no pull is under way. */
  landed(): boolean;
  tick(dt: number): void;
  /** Told once per pull when the third reel has stopped; at once (inside `command`) with reduced motion. */
  onLanded: () => void;
};

const COMPONENT = "Musée · Casino des Souvenirs";
const MODEL = "casino/slot-machine.glb";
/** The screen's frame and title: the station's gold. */
const COLOUR = "#fbbf24";
const TAU = Math.PI * 2;
const SLOT = TAU / REEL_SLOTS;

/** The drums' radius (casino-models-report.md: the height of the model's strips, halved). */
export const DRUM_RADIUS = 0.1858;
/**
 * The three drums, in the machine's frame: the axis (along x) at each model node's x and y and 0.143 m behind its z (a
 * round drum whose front touches the model's strip), and each node's width.
 */
export const JACKPOT_REELS: readonly { x: number; y: number; z: number; w: number }[] = [
  { x: -0.1665, y: 0.6491, z: 0.0552 - 0.143, w: 0.1438 },
  { x: -0.0038, y: 0.6492, z: 0.0551 - 0.143, w: 0.1484 },
  { x: 0.165, y: 0.6492, z: 0.055 - 0.143, w: 0.1473 },
];
/**
 * Where the payline meets a drum: this angle above its front (radians). The front panel's payline (y 0.677 m, 0.42 down
 * its canvas) seen from the visitor's eyes falls on the drums 0.09–0.14 rad above their front.
 */
export const PAYLINE_TILT = 0.11;
/** The lever's pivot, in the machine's frame (the model's `slot-lever` node), and its ball at rest from the pivot. */
export const JACKPOT_LEVER = { pivot: { x: 0.4047, y: 0.4325, z: -0.0133 }, ball: { y: 0.329, z: 0.077, r: 0.028 }, lean: 0.2286 };
/** The machine, in its own frame (the model's metres, from its foot): the cabinet with its trim, the lever sticking out on the right. */
export const JACKPOT_MACHINE_BOX = { x0: -0.385, x1: 0.442, z0: -0.376, z1: 0.427, high: 1.544 };
/**
 * The screen floating above the machine: its middle, its size (its artwork's 1.774:1), and how far it leans its face down
 * to the visitor. It sits low over the machine's light and 1.0 wide (1.3 m in the room), so that the table view can come
 * close and still take in the whole screen with the machine.
 */
export const JACKPOT_SCREEN_AT = { y: 1.9, z: -0.02, w: 1.0, h: 0.564, tilt: 0.12 };

/**
 * How much bigger than the model the machine stands in the room. At the model's size its reels turned at waist height
 * (0.65 m) and its top stood under a visitor's eyes (1.65 m, engine.ts EYE); the user asked for a machine that matches
 * a standing visitor. With the plinth: its top at 2.21 m, its reels at 1.04 m, the lever's ball at 1.19 m (hand height).
 */
export const JACKPOT_SCALE = 1.3;
/**
 * The plinth the machine stands on, in room metres round the machine's middle: walnut with a brass edge, 0.05 m wider
 * than the scaled cabinet each side and from its back to its front trim (0.045 m ahead of it).
 */
export const JACKPOT_PLINTH = { h: 0.2, x0: -0.53, x1: 0.53, z0: -0.54, z1: 0.6 };
/** A length of the machine's frame, in room metres. */
const grow = (v: number) => v * JACKPOT_SCALE;
/** A height of the machine's frame, in room metres from the floor (the machine on its plinth). */
const lift = (y: number) => JACKPOT_PLINTH.h + y * JACKPOT_SCALE;
/**
 * The machine as it stands in the room: the local constants above (the model's metres) scaled by JACKPOT_SCALE and lifted
 * by the plinth, in room metres round the machine's spot (x, z from it, y from the floor). Everything placed in the room
 * round the machine (casino-room.ts) goes through these.
 */
export const JACKPOT_STANDS = {
  /** The cabinet with its trim and lever, from the floor (its plinth included) to the light on top. */
  box: { x0: grow(JACKPOT_MACHINE_BOX.x0), x1: grow(JACKPOT_MACHINE_BOX.x1), z0: grow(JACKPOT_MACHINE_BOX.z0), z1: grow(JACKPOT_MACHINE_BOX.z1), high: lift(JACKPOT_MACHINE_BOX.high) },
  reels: JACKPOT_REELS.map((r) => ({ x: grow(r.x), y: lift(r.y), z: grow(r.z), w: grow(r.w) })),
  /** The lever's ball at rest. */
  ball: { x: grow(JACKPOT_LEVER.pivot.x), y: lift(JACKPOT_LEVER.pivot.y + JACKPOT_LEVER.ball.y), z: grow(JACKPOT_LEVER.pivot.z + JACKPOT_LEVER.ball.z) },
  screen: { y: lift(JACKPOT_SCREEN_AT.y), z: grow(JACKPOT_SCREEN_AT.z), w: grow(JACKPOT_SCREEN_AT.w), h: grow(JACKPOT_SCREEN_AT.h), tilt: JACKPOT_SCREEN_AT.tilt },
  /** A point of the machine's own frame, in the room's metres round its spot. */
  at: (x: number, y: number, z: number) => ({ x: grow(x), y: lift(y), z: grow(z) }),
};
/** What the jackpot covers on the floor round its spot, in room metres: its plinth and, above it, its screen (wider than it). */
export const JACKPOT_TABLE_BOX = { x0: -0.65, x1: 0.65, z0: -0.54, z1: 0.6 };

/**
 * A drum's surface (its axis along x through the origin), `segments` facets round: slot k of the strip centred
 * PAYLINE_TILT + k · 2π / REEL_SLOTS above the front, so that turning the drum by reelAngle(k) (rotation.x, which moves
 * its front down) brings slot k to the payline. The strip's v runs from 0 to 1 upwards round it, slot k's middle at
 * (k + ½) / REEL_SLOTS (reelSlotRows); u across, left to right as seen from the front. Normals point outwards.
 */
export function drumGeometry(radius: number, width: number, segments = 80): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  for (let k = 0; k <= segments; k += 1) {
    const theta = -SLOT / 2 + (k / segments) * TAU;
    const a = theta + PAYLINE_TILT;
    const y = Math.sin(a);
    const z = Math.cos(a);
    const v = (theta + SLOT / 2) / TAU;
    positions.push(-width / 2, radius * y, radius * z, width / 2, radius * y, radius * z);
    normals.push(0, y, z, 0, y, z);
    uvs.push(0, v, 1, v);
  }
  const index: number[] = [];
  for (let k = 0; k < segments; k += 1) {
    const a = 2 * k;
    // a, a + 1 at this angle (left, right), a + 2, a + 3 at the next one up: counter-clockwise seen from outside.
    index.push(a, a + 1, a + 3, a, a + 3, a + 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  return geometry;
}

const std = (color: number, roughness: number, metalness = 0, extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });

function mesh(parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

/** A painted panel's material: its artwork, lit from within a little so that it reads in the dim hall. */
const painted = (map: THREE.Texture, glow: number, transparent = false) =>
  new THREE.MeshStandardMaterial({ map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: glow, roughness: 0.35, metalness: 0.05, transparent });

/** The glow of each painted panel (emissive intensity). */
const GLOW = { sign: 0.75, front: 0.5, lower: 0.55 } as const;

/** A panel in the model's place: `corners` are its top and bottom edges' middles (machine frame), `w` its width. */
function panel(parent: THREE.Object3D, material: THREE.Material, w: number, top: [number, number], bottom: [number, number]) {
  const [yt, zt] = top;
  const [yb, zb] = bottom;
  const h = Math.hypot(yt - yb, zt - zb);
  const plane = mesh(parent, new THREE.PlaneGeometry(w, h), material, 0, (yt + yb) / 2, (zt + zb) / 2);
  // Its top leans back by this angle (its up turns from +y towards -z).
  plane.rotation.x = -Math.atan2(zb - zt, yt - yb);
  plane.castShadow = false;
  return plane;
}

/**
 * The code-built cabinet and lever, at the model's sizes (casino-models-report.md): a walnut body with brass trims, the
 * sign, the front panel and the lower panel where the model has them, and the lever on its hub. The front panel's
 * windows open on the drums, built apart (they are the same for the model).
 */
function standInMachine(walnut: THREE.Material, brass: THREE.Material, panels: { sign: THREE.Material; front: THREE.Material; lower: THREE.Material }) {
  const cabinet = new THREE.Group();
  const W = 0.738; // the shell's width, x ±0.369
  const back = -0.376;
  // The base, the shelf under the lower panel, and the deck of buttons under the front panel.
  mesh(cabinet, new THREE.BoxGeometry(W, 0.29, 0.776), walnut, 0, 0.145, back + 0.388);
  mesh(cabinet, new THREE.BoxGeometry(W, 0.035, 0.776), walnut, 0, 0.3075, back + 0.388);
  // Its top stays under the drums' dark housing (y 0.45), which shows through the windows.
  mesh(cabinet, new THREE.BoxGeometry(W, 0.115, 0.576), walnut, 0, 0.3825, back + 0.288);
  // The tall body: its back, its two sides as far as the panels, its top; hollow where the drums turn.
  mesh(cabinet, new THREE.BoxGeometry(W, 0.89, 0.08), walnut, 0, 0.9, back + 0.04);
  for (const side of [-1, 1]) {
    mesh(cabinet, new THREE.BoxGeometry(0.02, 0.89, 0.536), walnut, side * (W / 2 - 0.01), 0.9, back + 0.268);
    // The brass edge round the panels, on each side.
    mesh(cabinet, new THREE.BoxGeometry(0.06, 0.9, 0.05), brass, side * 0.337, 0.895, 0.11).castShadow = false;
  }
  mesh(cabinet, new THREE.BoxGeometry(W, 0.02, 0.48), walnut, 0, 1.332, back + 0.24);
  // Brass bands: along the top, under the sign's foot, and at the front of the base (the trim, out to z 0.427).
  mesh(cabinet, new THREE.BoxGeometry(W + 0.01, 0.02, 0.03), brass, 0, 1.322, 0.09).castShadow = false;
  mesh(cabinet, new THREE.BoxGeometry(0.77, 0.045, 0.03), brass, 0, 0.31, 0.412).castShadow = false;
  // The sign, the front panel and the lower panel, at the model's corners.
  panel(cabinet, panels.sign, 0.6125, [1.316, 0.083], [0.8458, 0.0976]);
  panel(cabinet, panels.front, 0.6542, [0.839, 0.0868], [0.453, 0.1549]);
  // The lower panel's canvas spans the model's uv margins (0.016–0.984 × 0.012–0.988): a little larger than its glass.
  panel(cabinet, panels.lower, 0.6742 / 0.968, [0.3713, 0.2053], [0.3333, 0.3676]);
  // The light on top.
  mesh(cabinet, new THREE.CylinderGeometry(0.06, 0.07, 0.04, 24), brass, 0, 1.362, -0.01);
  const top = mesh(cabinet, new THREE.CylinderGeometry(0.055, 0.055, 0.14, 24), new THREE.MeshBasicMaterial({ color: 0xfff3c4, toneMapped: false }), 0, 1.452, -0.01);
  top.castShadow = false;
  mesh(cabinet, new THREE.CylinderGeometry(0.065, 0.06, 0.022, 24), brass, 0, 1.533, -0.01);
  // The lever's plate and hub on the right side, which stay; the lever turns about the hub's axis.
  const { pivot, ball, lean } = JACKPOT_LEVER;
  mesh(cabinet, new THREE.BoxGeometry(0.016, 0.1, 0.1), brass, 0.377, pivot.y, pivot.z).castShadow = false;
  mesh(cabinet, new THREE.CylinderGeometry(0.0305, 0.0305, 0.064, 20).rotateZ(Math.PI / 2), brass, pivot.x - 0.008, pivot.y, pivot.z);
  const lever = new THREE.Group();
  lever.position.set(pivot.x, pivot.y, pivot.z);
  const length = Math.hypot(ball.y, ball.z);
  const rod = mesh(lever, new THREE.CylinderGeometry(0.009, 0.011, length, 12), brass, 0, ball.y / 2, ball.z / 2);
  rod.rotation.x = lean;
  mesh(lever, new THREE.SphereGeometry(ball.r, 20, 14), std(0xb91c1c, 0.3, 0.1), 0, ball.y, ball.z);
  return { cabinet, lever };
}

/**
 * The plinth, in room metres: a walnut block on a dark recessed toe, a brass band round it just under its top edge, as a
 * group to add to the scaled machine (it undoes the scale and the lift, so that its sizes are the room's).
 */
function plinth(walnut: THREE.Material, brass: THREE.Material) {
  const group = new THREE.Group();
  group.scale.setScalar(1 / JACKPOT_SCALE);
  group.position.y = -JACKPOT_PLINTH.h / JACKPOT_SCALE;
  const { h, x0, x1, z0, z1 } = JACKPOT_PLINTH;
  const w = x1 - x0;
  const d = z1 - z0;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const toe = 0.04;
  mesh(group, new THREE.BoxGeometry(w - 0.04, toe, d - 0.04), std(0x120c08, 0.8), cx, toe / 2, cz).castShadow = false;
  mesh(group, new THREE.BoxGeometry(w, h - toe, d), walnut, cx, toe + (h - toe) / 2, cz);
  mesh(group, new THREE.BoxGeometry(w + 0.012, 0.025, d + 0.012), brass, cx, h - 0.035, cz).castShadow = false;
  return group;
}

export function buildJackpotTable(
  parent: THREE.Group,
  at: { x: number; z: number },
  turn: number,
  options: { reduced: boolean; highQuality: boolean; strips: Readonly<Record<ReelId, readonly string[]>>; onLanded?: () => void },
): JackpotTable {
  // The machine's own frame, scaled and lifted onto its plinth: everything in it (the stand-in, the model, the drums, the
  // lever about its pivot, the targets, the screen) grows with it.
  const machine = new THREE.Group();
  machine.position.set(at.x, JACKPOT_PLINTH.h, at.z);
  machine.rotation.y = turn;
  machine.scale.setScalar(JACKPOT_SCALE);
  parent.add(machine);
  const m = casinoMaterials(options.highQuality);
  machine.add(plinth(m.walnut, m.brass));

  // ---- The artwork, shared by the stand-in and the model -------------------------------------------------------
  const signMap = slotSignTexture();
  const frontMap = slotFrontTexture();
  const lowerMap = slotLowerTexture();

  // ---- The drums: built here, the same under the stand-in and the model ------------------------------------------
  /** What each drum's slots say now: the strips as built, with the values painted since. */
  const built = REEL_IDS.map((id) => [...options.strips[id]]);
  const entries = built.map((strip) => [...strip]);
  const sharp = REEL_IDS.map((id, i) => reelStripTexture(entries[i], false, id));
  // On a phone the blurred strips are skipped: the reels turn sharp.
  const blurred = options.highQuality ? REEL_IDS.map((id, i) => reelStripTexture(entries[i], true, id)) : null;
  const drumMaterials = sharp.map((map) =>
    options.highQuality
      ? new THREE.MeshStandardMaterial({ map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.6, roughness: 0.45, metalness: 0 })
      : new THREE.MeshBasicMaterial({ map }),
  );
  const drums = JACKPOT_REELS.map((reel, i) => {
    const drum = mesh(machine, drumGeometry(DRUM_RADIUS, reel.w), drumMaterials[i], reel.x, reel.y, reel.z);
    drum.castShadow = false;
    return drum;
  });
  // Round the drums, the dark inside of the cabinet: a box seen from within (its walls' inner faces only), behind the
  // front panel, so that what the windows show past the drums is dark, on the stand-in and the model alike.
  const housing = mesh(machine, new THREE.BoxGeometry(0.66, 0.39, 0.37), std(0x07060d, 0.9, 0, { side: THREE.BackSide }), 0, 0.645, -0.105);
  housing.castShadow = false;
  /** The slot at each payline, and whether each drum shows its blurred strip. */
  const showing: [number, number, number] = [0, 0, 0];
  const blur = [false, false, false];
  function setBlur(i: number, on: boolean) {
    if (!blurred || blur[i] === on) return;
    blur[i] = on;
    const material = drumMaterials[i] as THREE.MeshStandardMaterial;
    material.map = on ? blurred[i] : sharp[i];
    material.emissiveMap = material.map;
  }
  /** Writes `value` on slot `slot` of drum i, unless it says so already. */
  function paint(i: number, slot: number, value: string) {
    if (entries[i][slot] === value) return;
    entries[i][slot] = value;
    repaintReelEntry(sharp[i], REEL_IDS[i], slot, value);
  }

  // ---- The cabinet and the lever: the stand-in until the model is ready --------------------------------------------
  const standInPanels = { sign: painted(signMap, GLOW.sign), front: painted(frontMap, GLOW.front, true), lower: painted(lowerMap, GLOW.lower) };
  const standIn = standInMachine(m.walnut, m.brass, standInPanels);
  machine.add(standIn.cabinet, standIn.lever);
  /** The lever turned each frame (the stand-in's, then the model's), and its angle at rest. */
  let lever: THREE.Object3D = standIn.lever;
  let leverRest = 0;
  /** The lever's lit ring, round its ball at rest, when it is pointed at or focused. */
  const ring = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture("103,232,249"), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  const { pivot, ball } = JACKPOT_LEVER;
  ring.position.set(pivot.x, pivot.y + ball.y, pivot.z + ball.z);
  ring.scale.setScalar(0.2);
  ring.visible = false;
  machine.add(ring);

  // ---- The pull ------------------------------------------------------------------------------------------------
  let flight: { plan: PullPlan; t: number; to: [number, number, number] } | null = null;
  const pose: PullPose = { lever: 0, reels: [0, 0, 0], blur: [false, false, false] };
  function placeAtRest() {
    lever.rotation.x = leverRest;
    for (let i = 0; i < 3; i += 1) {
      drums[i].rotation.x = reelAngle(showing[i]);
      setBlur(i, false);
    }
  }
  function placePose() {
    lever.rotation.x = leverRest + pose.lever;
    for (let i = 0; i < 3; i += 1) {
      drums[i].rotation.x = pose.reels[i];
      setBlur(i, pose.blur[i]);
    }
  }
  /** The third reel has stopped: everything rests on the values, then the page is told, once. */
  function land(to: [number, number, number]) {
    flight = null;
    for (let i = 0; i < 3; i += 1) showing[i] = to[i];
    placeAtRest();
    light();
    api.onLanded();
  }
  function stop() {
    if (!flight) return;
    land(flight.to);
  }
  function pull(values: ReelValues, seed: number) {
    // Each drum stops opposite the slot showing now: that slot, out of sight, gets the server's value first.
    const to: [number, number, number] = [landingSlot(showing[0]), landingSlot(showing[1]), landingSlot(showing[2])];
    REEL_IDS.forEach((id, i) => {
      paint(i, to[i], values[id]);
      // A neighbour already saying the same would show it twice at the payline: another value goes there (out of sight too).
      for (const [slot, other] of separateNeighbours(entries[i], to[i], built[i])) paint(i, slot, other);
    });
    const plan = planPull(showing, seed);
    flight = { plan, t: 0, to };
    pullPoseAt(plan, 0, pose);
    placePose();
    light();
    if (options.reduced) stop();
  }
  /** The reels at once on these values, on the slots showing (null: the strips as built), the lever up. */
  function rest(values: ReelValues | null) {
    REEL_IDS.forEach((id, i) => {
      if (values) paint(i, showing[i], values[id]);
      else for (let slot = 0; slot < REEL_SLOTS; slot += 1) paint(i, slot, built[i][slot]);
    });
    placeAtRest();
  }

  // ---- The model, swapped in while the reels rest ------------------------------------------------------------------
  let model: { scene: THREE.Object3D; lever: THREE.Object3D } | null = null;
  const unusable = (error: unknown) =>
    clientLogger.error(COMPONENT, "Machine à sous réelle inutilisable : la machine construite par l’équipe reste", {
      file: MODEL,
      error: error instanceof Error ? error.message : String(error),
    });
  void loadScene(MODEL).then((scene) => {
    if (!scene) return; // not wanted (Save-Data, no browser) or not arrived (assets.ts has said so): the stand-in stays
    try {
      const modelLever = scene.getObjectByName("slot-lever");
      if (!modelLever) throw new Error("slot-lever absent du modèle");
      const found = new Set<string>();
      scene.traverse((child) => {
        if (!(child instanceof THREE.Mesh)) return;
        child.castShadow = true;
        child.receiveShadow = true;
        const material = child.material as THREE.MeshStandardMaterial;
        // The painted panels (plain white, their uvs kept) get the museum's artwork; the buttons stay plain.
        const art = material.name === "slot-sign" ? signMap : material.name === "slot-front" ? frontMap : material.name === "slot-lower" ? lowerMap : null;
        if (art) {
          found.add(material.name);
          material.map = art;
          material.color.set(0xffffff);
          material.emissive.set(0xffffff);
          material.emissiveMap = art;
          material.emissiveIntensity = material.name === "slot-sign" ? GLOW.sign : material.name === "slot-front" ? GLOW.front : GLOW.lower;
          // The front panel's reel windows are transparent: the drums show through.
          material.transparent = material.name === "slot-front";
          material.needsUpdate = true;
        } else if (material.name === "slot-button") {
          material.color.set(0xd9a93a);
          material.roughness = 0.35;
          material.metalness = 0.6;
        }
      });
      const missing = ["slot-sign", "slot-front", "slot-lower"].filter((name) => !found.has(name));
      if (missing.length > 0) throw new Error(`matériaux absents du modèle : ${missing.join(", ")}`);
      model = { scene, lever: modelLever };
    } catch (error) {
      unusable(error);
    }
    if (!flight) swapIn();
  });
  /**
   * The model takes the stand-in's place, at the same spot (the machine's frame is the model's own: it faces +z, its
   * cabinet centred on x = z = 0); called only while the reels rest. The drums stay as they are. The stand-in leaves only
   * once the model is in: a failure keeps the stand-in, never an empty machine.
   */
  function swapIn() {
    const next = model;
    if (!next) return;
    model = null;
    try {
      machine.add(next.scene);
    } catch (error) {
      machine.remove(next.scene);
      unusable(error);
      return;
    }
    machine.remove(standIn.cabinet, standIn.lever);
    for (const part of [standIn.cabinet, standIn.lever]) {
      part.traverse((child) => {
        if (!(child instanceof THREE.Mesh)) return;
        child.geometry.dispose();
        // The stand-in's own materials go; the casino's shared walnut and brass stay (casino-materials.ts).
        if (child.material !== m.walnut && child.material !== m.brass) (child.material as THREE.Material).dispose();
      });
    }
    lever = next.lever;
    leverRest = next.lever.rotation.x;
    placeAtRest();
  }

  // ---- The control: the lever and its ball, and the front of the machine ---------------------------------------------
  let busy = false;
  let focus: JackpotControlId | null = null;
  let hovered: JackpotControlId | null = null;
  const interactables: THREE.Object3D[] = [];
  const name = jackpotControls(false)[0].label;
  function target(geometry: THREE.BufferGeometry, x: number, y: number, z: number) {
    const proxy = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    proxy.position.set(x, y, z);
    const t: Target = { kind: "casino-control", game: "jackpot", control: "levier", name };
    proxy.userData.target = t;
    machine.add(proxy);
    interactables.push(proxy);
  }
  // The lever, generously: its whole sweep, from its rest to fully pulled (the ball forward and down).
  target(new THREE.BoxGeometry(0.22, 0.56, 0.46), pivot.x + 0.02, pivot.y + 0.2, pivot.z + 0.15);
  // The front of the machine: its panels, from the lower panel to the sign.
  target(new THREE.BoxGeometry(0.76, 1.0, 0.36), 0, 0.83, 0.25);

  /** The lever glows (cyan) when pointed at or focused, and only when it can be pulled. */
  function light() {
    ring.visible = !busy && !flight && (hovered === "levier" || focus === "levier");
  }

  // ---- The screen above the machine ---------------------------------------------------------------------------------
  const screenMaterial = new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false, side: THREE.DoubleSide });
  const screenPlane = new THREE.Mesh(new THREE.PlaneGeometry(JACKPOT_SCREEN_AT.w, JACKPOT_SCREEN_AT.h), screenMaterial);
  screenPlane.position.set(0, JACKPOT_SCREEN_AT.y, JACKPOT_SCREEN_AT.z);
  screenPlane.rotation.x = JACKPOT_SCREEN_AT.tilt;
  machine.add(screenPlane);
  // A card won: a gold halo round the screen, behind it.
  const cardHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture("245,210,122"), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.8, toneMapped: false }));
  cardHalo.scale.set(JACKPOT_SCREEN_AT.w * 1.73, JACKPOT_SCREEN_AT.h * 2.02, 1);
  cardHalo.position.set(0, JACKPOT_SCREEN_AT.y, JACKPOT_SCREEN_AT.z - 0.06);
  cardHalo.visible = false;
  machine.add(cardHalo);
  let shownKey = "";
  function showScreen(screen: JackpotScreen) {
    // The same screen again (the page drawing what it drew): nothing to redraw.
    const key = JSON.stringify(screen);
    if (key === shownKey) return;
    shownKey = key;
    screenMaterial.map?.dispose();
    screenMaterial.map = jackpotScreenTexture(screen, COLOUR);
    screenMaterial.needsUpdate = true;
    cardHalo.visible = screen.card !== null;
  }
  // Before the page speaks: no pull yet.
  showScreen(jackpotScreen({ cards: [], roomName: () => "", result: null }));
  placeAtRest();

  const api: JackpotTable = {
    interactables,
    onLanded: options.onLanded ?? (() => {}),
    command(c) {
      switch (c.type) {
        case "pull":
          if (!flight) pull(c.values, c.seed);
          return;
        case "rest":
          if (!flight) rest(c.values);
          return;
        case "set":
          busy = c.busy;
          focus = c.focus;
          light();
          return;
        case "screen":
          showScreen(c.screen);
          return;
      }
    },
    hover(control) {
      hovered = control;
      light();
    },
    stop,
    landed: () => flight === null,
    tick(dt) {
      if (flight) {
        flight.t += dt;
        if (pullPoseAt(flight.plan, flight.t, pose) || flight.t >= PULL_SECONDS) land(flight.to);
        else placePose();
        return;
      }
      // At rest: a model that has arrived takes the stand-in's place.
      if (model) swapIn();
    },
  };
  return api;
}
