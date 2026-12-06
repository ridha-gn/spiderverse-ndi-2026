// « Dés du Futur », played on its table in the casino room: a walnut table with a padded leather edge and brass trim,
// a deep tray with walnut walls over green baize (casino-materials.ts), two dice
// with rounded edges and all six faces, a copper cup on the rim where the second die waits when one die is played,
// the controls on the visitor's rim (two brass plates « 1 dé » / « 2 dés », three chips « ×1 », « ×10 », « ×100 »)
// and a big screen behind the tray. The page drives it with commands (DiceTableCommand): the faces come from the
// server, and each throw is planned to land on them (dice-throw.ts). The table is built in its own frame: the
// visitor stands at +z, and the group is turned by `turn` to face them.

import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { FACE_NORMALS, THROW_SECONDS, planThrow, poseAt, restingQuaternion, type DieFace, type DieThrow, type Tray } from "./dice-throw";
import { chipLabel, chipTexture, diceScreenTexture, paintDiceScreen, plateLabel, plateTexture } from "./casino-screens";
import { DICE_IDLE_FACES, canFill, diceControls, diceScreen, fillScreen, type DiceControlId, type DiceTableCommand, type DiceScreen } from "../_lib/casino-tables";
import { emptyDice, type DiceCount } from "../../(app)/table/_lib/games/dice";
import { CASINO_TILE, casinoMaterials, tileUvs } from "./casino-materials";
import type { Target } from "./world";

export type DiceTable = {
  /** The controls' invisible targets, of kind `casino-control`. */
  interactables: THREE.Object3D[];
  command(c: DiceTableCommand): void;
  /** The control under the pointer, lit; null for none. */
  hover(control: DiceControlId | null): void;
  /** Puts a throw in flight at its final pose and calls `onLanded` once (nothing with no throw in flight), and shows a
   *  histogram still filling as it ends. */
  stop(): void;
  /** True when no throw is in flight. */
  landed(): boolean;
  tick(dt: number): void;
};

/** The station's colour (its ring in casino-room.ts), for the screen's frame and bars. */
const COLOUR = "#22d3ee";
/** A die's side, in metres. */
const SIZE = 0.09;
/** The inside of the tray, in the table's frame: 0.8 × 0.5 m, its felt floor 0.86 m high. */
const TRAY: Tray = { x0: -0.4, x1: 0.4, z0: -0.37, z1: 0.13, floor: 0.86 };
/** The tray given to the throw: 0.3 die narrower on each side, so that a turning cube's corners never cross the walls. */
const THROW_TRAY: Tray = { x0: TRAY.x0 + 0.3 * SIZE, x1: TRAY.x1 - 0.3 * SIZE, z0: TRAY.z0 + 0.3 * SIZE, z1: TRAY.z1 - 0.3 * SIZE, floor: TRAY.floor };
const WALL = { thick: 0.05, pad: 0.012, top: 0.98 };
/** The back of the table's body, in the table's frame. */
const BACK = TRAY.z0 - WALL.pad - WALL.thick - 0.02;
/** The big screen behind the tray: its middle in the table's frame (z towards the visitor), and its size in metres. */
export const DICE_SCREEN_AT = { y: 1.75, z: BACK - 0.15, w: 1.8, h: 1.0 };
/** The table's top, around the tray. */
const TOP = 0.84;
/** Where each die lies at rest in the tray, and the turn it lies at. */
const REST = [
  { x: -0.17, z: -0.08, yaw: 0.3 },
  { x: 0.17, z: -0.16, yaw: -0.5 },
];
/** The copper cup on the left rim, where the second die waits with « un dé ». */
const CUP = { x: -0.54, z: -0.12, bottom: TOP + 0.005 };
/** The faces shown before any throw. */
const IDLE_FACES: DieFace[] = [...DICE_IDLE_FACES];
/** After a landing, the screen's histogram fills from the old counts to the new ones: in this time, in this many redraws. */
const FILL_SECONDS = 0.8;
const FILL_STEPS = 12;

/** The controls on the visitor's rim, left to right: the plates choose the number of dice, the chips throw. */
const CONTROLS: { id: DiceControlId; x: number; kind: "plate" | "chip"; label: string; colour: string }[] = [
  { id: "un-de", x: -0.42, kind: "plate", label: plateLabel(1), colour: "#d9a93a" },
  { id: "deux-des", x: -0.23, kind: "plate", label: plateLabel(2), colour: "#d9a93a" },
  { id: "x1", x: 0.02, kind: "chip", label: chipLabel(1), colour: "#b91c1c" },
  { id: "x10", x: 0.2, kind: "chip", label: chipLabel(10), colour: "#6d28d9" },
  { id: "x100", x: 0.38, kind: "chip", label: chipLabel(100), colour: "#1e3a8a" },
];
const CONTROLS_Z = 0.33;

/** The French names of the controls, as the page and the screen readers say them (« Lancer 10 fois »). */
const CONTROL_NAMES = new Map(diceControls(2, false).map((c) => [c.id, c.label]));

/** The faces of a command, if they make a throw: one or two whole numbers from 1 to 6. */
export function toFaces(raw: readonly number[]): DieFace[] | null {
  if (raw.length !== 1 && raw.length !== 2) return null;
  return raw.every((f) => Number.isInteger(f) && f >= 1 && f <= 6) ? (raw as DieFace[]) : null;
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

/** Where the pips sit on a face, in steps of a third of the face: the usual patterns of a die. */
const PIPS: Record<DieFace, [number, number][]> = {
  1: [[0, 0]],
  2: [[-1, -1], [1, 1]],
  3: [[-1, -1], [0, 0], [1, 1]],
  4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
  6: [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]],
};

/** All the pips of a die as one geometry: dark discs set in each face, which way each face points (FACE_NORMALS). */
function pipsGeometry(): THREE.BufferGeometry {
  const step = SIZE * 0.25;
  const disc = new THREE.CircleGeometry(SIZE * 0.095, 14);
  const fromFront = new THREE.Vector3(0, 0, 1);
  const parts = ([1, 2, 3, 4, 5, 6] as const).flatMap((face) => {
    const turn = new THREE.Quaternion().setFromUnitVectors(fromFront, new THREE.Vector3(...FACE_NORMALS[face]));
    return PIPS[face].map(([u, v]) => disc.clone().translate(u * step, v * step, SIZE / 2 + 0.0004).applyQuaternion(turn));
  });
  disc.dispose();
  return mergeGeometries(parts);
}

export function buildDiceTable(parent: THREE.Group, at: { x: number; z: number }, turn: number, options: { reduced: boolean; highQuality: boolean; onLanded: () => void }): DiceTable {
  const table = new THREE.Group();
  table.position.set(at.x, 0, at.z);
  table.rotation.y = turn;
  parent.add(table);

  // ---- The table and its tray: walnut, baize, leather and brass, the casino's own materials -------------
  const m = casinoMaterials(options.highQuality);
  const felt = m.baize;
  const copper = std(0xb8693a, 0.3, 0.85);
  const wood = m.walnut;
  // The body, from the back of the tray to the visitor's rim, with a walnut top.
  const depth = { back: BACK, front: 0.47 };
  const width = 1.24;
  const long = depth.front - depth.back;
  const middle = (depth.front + depth.back) / 2;
  const box = (x: number, y: number, z: number, tile: readonly [number, number], across = x, up = y) => tileUvs(new THREE.BoxGeometry(x, y, z), across, up, tile);
  mesh(table, box(width, TOP - 0.02, long, CASINO_TILE.walnut), wood, 0, (TOP - 0.02) / 2, middle);
  mesh(table, box(width, 0.02, long, CASINO_TILE.walnut, width, long), wood, 0, TOP - 0.01, middle);
  // A brass band just under the top, all round, and a padded leather edge along the visitor's side, flush with the
  // top so the chips stay in sight.
  mesh(table, new THREE.BoxGeometry(width + 0.006, 0.018, long + 0.006), m.brass, 0, TOP - 0.012, middle).castShadow = false;
  const pad = mesh(table, tileUvs(new THREE.CylinderGeometry(0.045, 0.045, width + 0.02, 20), 0.28, width + 0.02, CASINO_TILE.leather), m.leather, 0, TOP - 0.04, depth.front);
  pad.rotation.z = Math.PI / 2;
  // The baize floor of the tray.
  const inside = { w: TRAY.x1 - TRAY.x0, d: TRAY.z1 - TRAY.z0, x: (TRAY.x0 + TRAY.x1) / 2, z: (TRAY.z0 + TRAY.z1) / 2 };
  mesh(table, box(inside.w, TRAY.floor - TOP, inside.d, CASINO_TILE.baize, inside.w, inside.d), felt, inside.x, (TOP + TRAY.floor) / 2, inside.z);
  // Four walls of walnut, padded with baize on the inside.
  const high = WALL.top - TOP;
  const y = (WALL.top + TOP) / 2;
  const out = WALL.pad + WALL.thick / 2;
  const across = inside.w + 2 * (WALL.pad + WALL.thick);
  for (const side of [-1, 1]) {
    // Back and front.
    const z = side < 0 ? TRAY.z0 - out : TRAY.z1 + out;
    mesh(table, new THREE.BoxGeometry(across, high, WALL.thick), wood, inside.x, y, z);
    mesh(table, new THREE.BoxGeometry(inside.w, high, WALL.pad), felt, inside.x, y, side < 0 ? TRAY.z0 - WALL.pad / 2 : TRAY.z1 + WALL.pad / 2);
    // Left and right.
    const x = side < 0 ? TRAY.x0 - out : TRAY.x1 + out;
    mesh(table, new THREE.BoxGeometry(WALL.thick, high, inside.d + 2 * WALL.pad), wood, x, y, inside.z);
    mesh(table, new THREE.BoxGeometry(WALL.pad, high, inside.d), felt, side < 0 ? TRAY.x0 - WALL.pad / 2 : TRAY.x1 + WALL.pad / 2, y, inside.z);
  }

  // ---- The cup on the left rim ---------------------------------------------------------------------------
  const cupHigh = 0.06;
  const cup = mesh(table, new THREE.CylinderGeometry(0.075, 0.068, cupHigh, 28, 1, true), std(0xb8693a, 0.3, 0.85, { side: THREE.DoubleSide }), CUP.x, CUP.bottom + cupHigh / 2, CUP.z);
  cup.castShadow = false;
  const cupFloor = mesh(table, new THREE.CircleGeometry(0.068, 28), copper, CUP.x, CUP.bottom, CUP.z);
  cupFloor.rotation.x = -Math.PI / 2;

  // ---- The dice ------------------------------------------------------------------------------------------
  const bodyGeometry = new RoundedBoxGeometry(SIZE, SIZE, SIZE, 3, SIZE * 0.14);
  const pipGeometry = pipsGeometry();
  const ivory = std(0xfaf7ef, 0.35, 0.05);
  const ink = std(0x14172b, 0.6);
  const dice = [0, 1].map(() => {
    const die = new THREE.Group();
    mesh(die, bodyGeometry, ivory);
    mesh(die, pipGeometry, ink).castShadow = false;
    table.add(die);
    return die;
  });
  /** How many dice are played; with one, the second waits in the cup. */
  let count: DiceCount = 2;
  let inCup = false;
  const restY = TRAY.floor + SIZE / 2;
  /** Lays die `i` flat with `face` up, at its rest spot (the second one in the cup if it waits there). */
  function lay(i: number, face: DieFace) {
    const spot = REST[i];
    const die = dice[i];
    if (i === 1 && inCup) die.position.set(CUP.x, CUP.bottom + SIZE / 2, CUP.z);
    else die.position.set(spot.x, restY, spot.z);
    die.quaternion.copy(restingQuaternion(face, spot.yaw));
  }
  IDLE_FACES.forEach((face, i) => lay(i, face));

  // ---- The throw -----------------------------------------------------------------------------------------
  let flight: { plans: DieThrow[]; t: number } | null = null;
  /** Ends the throw in flight: every die at its final pose, then the page is told, once. A filling histogram ends too. */
  function stop() {
    endFill();
    if (!flight) return;
    flight.plans.forEach((plan, i) => poseAt(plan, THROW_SECONDS, dice[i]));
    flight = null;
    options.onLanded();
  }
  function throwDice(faces: DieFace[]) {
    stop(); // a throw still in the air lands first
    if (faces.length === 2) inCup = false; // the second die is thrown from the cup too
    // The faces are the server's; the seed only chooses how the throw looks.
    const plans = planThrow(faces, THROW_TRAY, SIZE, Math.floor(Math.random() * 2 ** 31));
    flight = { plans, t: 0 };
    plans.forEach((plan, i) => poseAt(plan, 0, dice[i]));
    if (options.reduced) stop();
  }
  /** One die or two: with one, the second goes to its cup (leaving any throw it was in); with two, back to the tray. */
  function setCount(n: DiceCount) {
    count = n;
    const second = dice[1];
    if (n === 1) {
      if (flight) flight.plans = flight.plans.slice(0, 1);
      inCup = true;
      second.position.set(CUP.x, CUP.bottom + SIZE / 2, CUP.z);
    } else if (inCup) {
      inCup = false;
      second.position.set(REST[1].x, restY, REST[1].z);
    }
  }

  // ---- The controls on the visitor's rim -----------------------------------------------------------------
  let busy = false;
  let focus: DiceControlId | null = null;
  let hovered: DiceControlId | null = null;
  const interactables: THREE.Object3D[] = [];
  /** The highlight's halo: bright, not lit by the room, so that it shows whatever the light. */
  const haloMaterial = new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.95, toneMapped: false, depthWrite: false });
  const controls = CONTROLS.map((c) => {
    const plate = c.kind === "plate";
    const map = plate ? plateTexture(c.label) : chipTexture(c.label, c.colour);
    // The face carries the label and glows with it; the edge (brass, or the chip's colour) glows a little too.
    const face = new THREE.MeshStandardMaterial({ map, emissive: 0xffffff, emissiveMap: map, roughness: 0.45, metalness: plate ? 0.5 : 0.1 });
    const edge = std(new THREE.Color(c.colour).getHex(), 0.35, plate ? 0.85 : 0.1, { emissive: new THREE.Color(c.colour) });
    const thick = plate ? 0.015 : 0.02;
    // The piece itself (lifted a little when it has the highlight), and the halo of light under it that shows the highlight.
    const piece = new THREE.Group();
    piece.position.set(c.x, 0, CONTROLS_Z);
    table.add(piece);
    const body = plate
      ? mesh(piece, new THREE.BoxGeometry(0.16, thick, 0.08), edge, 0, TOP + thick / 2, 0)
      : mesh(piece, new THREE.CylinderGeometry(0.055, 0.055, thick, 28), edge, 0, TOP + thick / 2, 0);
    body.castShadow = false;
    const top = mesh(piece, plate ? new THREE.PlaneGeometry(0.16, 0.08) : new THREE.CircleGeometry(0.055, 28), face, 0, TOP + thick + 0.0006, 0);
    top.rotation.x = -Math.PI / 2; // lying flat, its text upright for the visitor at +z
    top.castShadow = false;
    const halo = new THREE.Mesh(plate ? new THREE.PlaneGeometry(0.21, 0.13) : new THREE.CircleGeometry(0.082, 36), haloMaterial);
    halo.rotation.x = -Math.PI / 2;
    halo.position.set(c.x, TOP + 0.002, CONTROLS_Z);
    halo.visible = false;
    table.add(halo);
    // The invisible target, a little bigger than the piece (at least 8 cm across).
    const proxy = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.08, 0.12), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    proxy.position.set(c.x, TOP + 0.03, CONTROLS_Z);
    const target: Target = { kind: "casino-control", game: "des", control: c.id, name: CONTROL_NAMES.get(c.id) ?? c.label };
    proxy.userData.target = target;
    table.add(proxy);
    interactables.push(proxy);
    return { id: c.id, face, edge, piece, halo };
  });
  /** The pointed or focused control glows; the plate of the number of dice played stays lit; all dim while busy. */
  function light() {
    const pressed: DiceControlId = count === 1 ? "un-de" : "deux-des";
    for (const c of controls) {
      const lit = c.id === hovered || c.id === focus;
      const level = lit ? 1 : c.id === pressed ? 0.6 : busy ? 0.04 : 0.15;
      c.face.emissiveIntensity = level;
      c.edge.emissiveIntensity = level * 0.5;
      // The highlight must be seen at a glance (keyboard focus): a ring of light under the piece, which rises 1.5 cm.
      c.halo.visible = lit && !busy;
      c.piece.position.y = lit && !busy ? 0.015 : 0;
    }
  }
  light();

  // ---- The screen behind the tray, at eye height ---------------------------------------------------------
  const screenMaterial = new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false, side: THREE.DoubleSide });
  const screenPlane = new THREE.Mesh(new THREE.PlaneGeometry(DICE_SCREEN_AT.w, DICE_SCREEN_AT.h), screenMaterial);
  screenPlane.position.set(0, DICE_SCREEN_AT.y, DICE_SCREEN_AT.z);
  table.add(screenPlane);
  /** The screen shown, or being filled up to; and the histogram's fill under way (canFill / fillScreen). */
  let shown: DiceScreen;
  let fill: { from: DiceScreen; to: DiceScreen; t: number; step: number } | null = null;
  let screenCanvas: HTMLCanvasElement;
  function draw(screen: DiceScreen) {
    fill = null;
    shown = screen;
    screenMaterial.map?.dispose();
    const texture = diceScreenTexture(screen, COLOUR);
    screenCanvas = texture.image as HTMLCanvasElement;
    screenMaterial.map = texture;
    screenMaterial.needsUpdate = true;
  }
  /** A step of the fill: the same canvas and texture, drawn again. */
  function repaint(screen: DiceScreen) {
    const g = screenCanvas.getContext("2d");
    if (!g || !screenMaterial.map) return;
    paintDiceScreen(g, screen, COLOUR);
    screenMaterial.map.needsUpdate = true;
  }
  /** A fill under way jumps to its end (the visitor leaves, or throws again). */
  function endFill() {
    if (!fill) return;
    const { to } = fill;
    fill = null;
    repaint(to);
  }
  /** Shows a screen. With `filling` (a result has just landed), its histogram fills from the one shown, in the
   *  room's time (tick), never before the landing; with reduced motion, or another histogram, it shows at once. */
  function showScreen(screen: DiceScreen, filling: boolean) {
    // The same screen again (the page drawing what it drew): a fill under way goes on.
    if (JSON.stringify(screen) === JSON.stringify(shown)) return;
    const from = shown;
    if (!filling || options.reduced || !canFill(from, screen)) {
      draw(screen);
      return;
    }
    draw(fillScreen(from, screen, 0));
    shown = screen;
    fill = { from, to: screen, t: 0, step: 0 };
  }
  // Before the page speaks: no throw yet, two dice.
  draw(diceScreen(emptyDice(), 2, null));

  return {
    interactables,
    command(c) {
      switch (c.type) {
        case "set":
          setCount(c.dice);
          busy = c.busy;
          focus = c.focus;
          light();
          return;
        case "throw": {
          const faces = toFaces(c.faces);
          if (faces) throwDice(faces);
          return;
        }
        case "rest": {
          const faces = c.faces === null ? IDLE_FACES : toFaces(c.faces);
          if (!faces) return;
          stop();
          faces.forEach((face, i) => lay(i, face));
          return;
        }
        case "screen":
          showScreen(c.screen, c.fill === true);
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
      if (fill) {
        fill.t += dt;
        const t = Math.min(1, fill.t / FILL_SECONDS);
        const step = Math.floor(t * FILL_STEPS);
        if (step !== fill.step) {
          fill.step = step;
          repaint(fillScreen(fill.from, fill.to, step / FILL_STEPS));
        }
        if (t >= 1) fill = null;
      }
      if (!flight) return;
      flight.t += dt;
      const t = flight.t;
      let settled = true;
      flight.plans.forEach((plan, i) => {
        if (!poseAt(plan, t, dice[i])) settled = false;
      });
      if (settled) {
        flight = null;
        options.onLanded();
      }
    },
  };
}
