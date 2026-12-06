// The reception hall: where every immersive visit starts. A marble floor with a
// carpet edged with light from the street doors to the rotunda's, deep navy walls
// lined with light, a lacquered desk with its glass badge totem on the visitor's
// right and, on the wall behind the receptionist, the museum's timeline: an arc of
// light from 2006 to 2046. A bench and the list of the rooms on their left, and at
// the far end two glass doors that slide open on the rotunda.
//
// The hall is built in code, like the rest of the museum; only the receptionist
// behind the desk is a loaded character (receptionist.ts).
// The plan (sizes, furniture, where one may walk) is in reception-plan.ts.

import * as THREE from "three";
import { hangFlags } from "./flags";
import { TAU, V, ball, box, cyl, glass, hoop, lathe, mat, put, tube } from "./kit";
import {
  RECEPTION,
  RECEPTION_COLLIDERS,
  RECEPTION_FURNITURE,
  RECEPTION_SPAWN,
  TIMELINE,
  TIMELINE_TODAY_T,
  TOTEM,
  nearReceptionDoors,
  receptionCeiling,
  receptionConstrain,
  receptionExit,
  timelineNodes,
  timelinePoint,
} from "./reception-plan";
import { buildReceptionist, type Receptionist } from "./receptionist";
import { buildAccessDesk } from "./access-desk";
import { buildBadgeCard, printBadges } from "./badge";
import type { BadgeFace } from "./badge-face";
import { accessReader, type AccessBadgeId, type AccessState } from "./access-badges";
import { gradientTexture, marbleTexture, portalTexture, signTexture } from "./textures";
import { themeOf } from "./themes";
import type { Area, RoomInfo, Target } from "./world";
import { buildDialogue, type DialogueView } from "./dialogue";

export type Reception = Area & {
  /** Locked, the doors to the rotunda stay shut; unlocked, they slide open when the visitor comes close. */
  setLocked(locked: boolean): void;
  /** How far the doors are open: 0 = shut, 1 = wide open. */
  doorsOpen(): number;
  /** The badge reader on the counter. */
  scannerCentre: THREE.Vector3;
  /** The reader can be pointed at while the visitor holds their badge. */
  setReader(on: boolean): void;
  /** The reader reads the badge held out to it: its light sweeps until `confirm`. */
  scan(): void;
  /** The badge is recognised: the reader turns green and stays so. */
  confirm(): void;
  /** Who stands behind the desk. */
  host: Receptionist;
  /** The access badges beside the reader can be pointed at (not while the visitor's own badge is in hand). */
  setBadges(on: boolean): void;
  /** Each frame: where the access sequence is, which badge is pointed at, and its colour (the reader and the screen take it). */
  access(state: AccessState, hover: AccessBadgeId | null, colour: string | null): void;
  /** The receptionist's screen, which the camera flies to: the middle of its glass, the way it faces, its size. */
  screen: { centre: THREE.Vector3; normal: THREE.Vector3; width: number; height: number };
  /** The wide shot of the hall, on the way to the screen: where the camera stands and what it looks at. */
  wide: { from: THREE.Vector3; at: THREE.Vector3 };
  /** How much the screen is lit in the access badge's colour (0 to 1): it starts up as the camera arrives. */
  setScreen(level: number): void;
  /** The visitor's new badge slides out of the printer onto the counter, printed with `face`. */
  printOut(face: BadgeFace | null): void;
  /** The visitor takes the printed badge: it leaves the counter. */
  takePrinted(): void;
  /** The check-in's choices between the visitor and the desk (null: none). While shown, only they can be pointed at. */
  dialogue(view: DialogueView | null): void;
};

const W = RECEPTION.width;
const D = RECEPTION.depth;
const H = RECEPTION.height;
const HALF_W = W / 2;
const HALF_D = D / 2;
const DOOR = RECEPTION.door;
const DESK = RECEPTION.desk;

/** A flat piece of wall, floor or ceiling: it throws no shadow. */
function sheet(parent: THREE.Object3D, width: number, height: number, material: THREE.Material, x: number, y: number, z: number, turn = 0) {
  const mesh = put(parent, new THREE.Mesh(new THREE.PlaneGeometry(width, height), material), x, y, z);
  mesh.rotation.y = turn;
  return mesh;
}

/** White lettering on a wall. */
const lettering = (title: string, subtitle: string | undefined, width: number) =>
  new THREE.Mesh(
    new THREE.PlaneGeometry(width, width * 0.3125),
    new THREE.MeshBasicMaterial({ map: signTexture(title, subtitle), transparent: true, toneMapped: false, fog: false }),
  );

/** A surface that gives light: ceiling panels, the strip under the counter, a lamp. */
const lit = (color: number) => new THREE.MeshBasicMaterial({ color, fog: false });

export function buildReception(rooms: RoomInfo[], highQuality: boolean, reducedMotion: boolean): Reception {
  const group = new THREE.Group();
  // Brushed steel, navy lacquer and two colours of light: teal for what is real, violet for what is imagined.
  const trim = mat(0xbcc4d0, 0.28, 0.9);
  const lacquer = mat(0x161a36, 0.35, 0.1);
  const stone = mat(0xc9c6bd, 0.7);
  const fin = mat(0x20244a, 0.4, 0.2);
  const wall = mat(0x1b1e3a, 0.92);
  const darkMetal = mat(0x1b1d2a, 0.45, 0.7);
  const real = lit(0x2dd4bf);
  const imagined = lit(0x8b7cf6);

  // ---- Floor, carpet, ceiling ---------------------------------------------------
  const marble = marbleTexture();
  marble.repeat.set(W / 3.5, D / 3.5);
  const floor = sheet(group, W, D, mat(0xa39f97, 0.2, 0.12, { map: marble }), 0, 0, 0);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  // A dark band along the walls frames the marble.
  const band = mat(0x24263a, 0.35, 0.2);
  for (const [w, d, x, z] of [
    [W, 0.55, 0, HALF_D - 0.275],
    [W, 0.55, 0, -HALF_D + 0.275],
    [0.55, D, -HALF_W + 0.275, 0],
    [0.55, D, HALF_W - 0.275, 0],
  ]) {
    const strip = sheet(group, w, d, band, x, 0.003, z);
    strip.rotation.x = -Math.PI / 2;
    strip.receiveShadow = true;
  }
  const runnerLength = D - 1.3;
  const carpet = sheet(group, RECEPTION.runner, runnerLength, mat(0x1c1f45, 1), 0, 0.007, 0);
  carpet.rotation.x = -Math.PI / 2;
  carpet.receiveShadow = true;
  // Its edges are two lines of light that lead to the rotunda.
  for (const side of [-1, 1]) box(group, 0.035, 0.01, runnerLength, real, side * (RECEPTION.runner / 2), 0.008, 0).castShadow = false;

  const ceiling = sheet(group, W, D, mat(0x0d0f1c, 1), 0, H, 0);
  ceiling.rotation.x = Math.PI / 2;
  const beam = mat(0x241a14, 0.7);
  for (const z of [-6, -3, 0, 3, 6]) box(group, W, 0.3, 0.32, beam, 0, H - 0.15, z).castShadow = false;
  // Panels of cool light between the beams.
  const panelLight = lit(0xe4eaff);
  for (const z of [-4.5, -1.5, 1.5, 4.5, 7.5, -7.5]) {
    for (const x of [-3.4, 3.4]) {
      const light = sheet(group, 2.6, 1.3, panelLight, x, H - 0.02, z);
      light.rotation.x = Math.PI / 2;
    }
  }

  // ---- Walls ----------------------------------------------------------------------
  sheet(group, D, H, wall, -HALF_W, H / 2, 0, Math.PI / 2);
  sheet(group, D, H, wall, HALF_W, H / 2, 0, -Math.PI / 2);
  sheet(group, W, H, wall, 0, H / 2, HALF_D, Math.PI);
  // The far wall is open in its middle: the doors of the rotunda.
  const side = (W - DOOR.width) / 2;
  for (const sign of [-1, 1]) sheet(group, side, H, wall, sign * (DOOR.width / 2 + side / 2), H / 2, -HALF_D);
  sheet(group, DOOR.width, H - DOOR.height, wall, 0, DOOR.height + (H - DOOR.height) / 2, -HALF_D);

  // Lacquered panelling up to the hip, a line of teal light on top of it, and a violet one under the ceiling.
  const PANEL = 1.1;
  const along = (length: number, x: number, z: number, turn: number) => {
    const wood = box(group, length, PANEL, 0.05, lacquer, x, PANEL / 2, z);
    wood.rotation.y = turn;
    wood.castShadow = false;
    const rail = box(group, length, 0.02, 0.07, real, x, PANEL + 0.01, z);
    rail.rotation.y = turn;
    rail.castShadow = false;
    const line = box(group, length, 0.02, 0.03, imagined, x, H - 0.5, z);
    line.rotation.y = turn;
    line.castShadow = false;
  };
  along(D, -HALF_W + 0.025, 0, Math.PI / 2);
  along(D, HALF_W - 0.025, 0, Math.PI / 2);
  const streetSide = (W - RECEPTION.street.width) / 2 - 0.2;
  for (const sign of [-1, 1]) {
    along(side - 0.25, sign * (DOOR.width / 2 + 0.25 + (side - 0.25) / 2), -HALF_D + 0.025, 0);
    along(streetSide, sign * (HALF_W - streetSide / 2), HALF_D - 0.025, 0);
  }
  // Dark fins give the long walls a rhythm; a slim line of light runs up the face of each.
  const lamp = lit(0xf1f0ff);
  for (const z of [-7.2, -3.4, 3.4, 7.2]) {
    for (const sign of [-1, 1]) {
      box(group, 0.22, H, 0.5, fin, sign * (HALF_W - 0.11), H / 2, z).castShadow = false;
      box(group, 0.012, H - 1.4, 0.04, real, sign * (HALF_W - 0.226), H / 2 + 0.2, z).castShadow = false;
    }
  }

  // ---- The timeline, on the wall behind the receptionist ---------------------------------
  // An arc of light from 2006, on the visitor's left, over its top and down to 2046: teal up to the yellow
  // point (today, at 2046), violet after it. A point every five years, its year beside it.
  const onWall = HALF_W - 0.06;
  const arc = (from: number, to: number) => Array.from({ length: 17 }, (_, i) => {
    const p = timelinePoint(from + ((to - from) * i) / 16);
    return V(onWall, p.y, p.z);
  });
  tube(group, arc(0, TIMELINE_TODAY_T), 0.022, real).castShadow = false;
  if (TIMELINE_TODAY_T < 1) tube(group, arc(TIMELINE_TODAY_T, 1), 0.022, imagined).castShadow = false;
  const todayLight = lit(0xf2b84b);
  for (const node of timelineNodes()) {
    ball(group, node.today ? 0.085 : 0.055, node.today ? todayLight : node.imagined ? imagined : real, onWall - 0.01, node.y, node.z, 16).castShadow = false;
    // The year, towards the inside of the arc.
    const towards = new THREE.Vector2(-node.z, TIMELINE.base + 0.2 - node.y).normalize();
    const label = put(
      group,
      lettering(String(node.year), node.today ? "aujourd’hui" : undefined, node.today ? TIMELINE.label * 2.6 : TIMELINE.label * 2),
      onWall - 0.012,
      node.y + towards.y * TIMELINE.inset,
      node.z + towards.x * TIMELINE.inset,
    );
    label.rotation.y = -Math.PI / 2;
  }

  // ---- The street doors, behind the visitor: glass, and the evening outside --------
  const STREET = RECEPTION.street;
  const street = put(group, new THREE.Group(), 0, 0, HALF_D - 0.04);
  street.rotation.y = Math.PI;
  const evening = gradientTexture([
    [0, "#070a1c"],
    [0.55, "#1a2350"],
    [0.82, "#4a4a78"],
    [1, "#c58a52"],
  ]);
  put(street, new THREE.Mesh(new THREE.PlaneGeometry(STREET.width, STREET.height), new THREE.MeshBasicMaterial({ map: evening, fog: false })), 0, STREET.height / 2, 0.01);
  const pane = glass(0xbfd0ff, 0.14);
  put(street, new THREE.Mesh(new THREE.PlaneGeometry(STREET.width, STREET.height), pane), 0, STREET.height / 2, 0.05);
  for (const x of [-STREET.width / 2, -STREET.width / 4, 0, STREET.width / 4, STREET.width / 2]) {
    box(street, x === 0 ? 0.1 : 0.07, STREET.height, 0.1, darkMetal, x, STREET.height / 2, 0.06).castShadow = false;
  }
  box(street, STREET.width + 0.14, 0.14, 0.12, darkMetal, 0, STREET.height + 0.07, 0.06).castShadow = false;
  box(street, STREET.width, 0.07, 0.1, darkMetal, 0, 2.2, 0.06).castShadow = false;
  for (const sign of [-1, 1]) cyl(street, 0.022, 0.022, 0.7, trim, sign * 0.16, 1.15, 0.14, 10).castShadow = false;
  // A doormat, where the visitor has just come in.
  const doormat = sheet(group, 2.8, 1.1, mat(0x17181f, 1), 0, 0.009, HALF_D - 0.85);
  doormat.rotation.x = -Math.PI / 2;

  // ---- The doors of the rotunda ---------------------------------------------------
  const passage = put(group, new THREE.Group(), 0, 0, -HALF_D);
  const laneFloor = sheet(passage, DOOR.width, DOOR.lane, mat(0x24263a, 0.35, 0.2), 0, 0.001, -DOOR.lane / 2);
  laneFloor.rotation.x = -Math.PI / 2;
  const laneCeiling = sheet(passage, DOOR.width, DOOR.lane, mat(0x0d0f1c, 1), 0, DOOR.height, -DOOR.lane / 2);
  laneCeiling.rotation.x = Math.PI / 2;
  for (const sign of [-1, 1]) sheet(passage, DOOR.lane, DOOR.height, stone, sign * (DOOR.width / 2), DOOR.height / 2, -DOOR.lane / 2, -sign * (Math.PI / 2));
  // The light of the rotunda at the end of the passage.
  sheet(passage, DOOR.width, DOOR.height, new THREE.MeshBasicMaterial({ map: portalTexture(true), fog: false }), 0, DOOR.height / 2, -DOOR.lane);
  for (const sign of [-1, 1]) box(passage, 0.2, DOOR.height + 0.2, 0.3, trim, sign * (DOOR.width / 2 + 0.1), (DOOR.height + 0.2) / 2, 0.02).castShadow = false;
  box(passage, DOOR.width + 0.4, 0.2, 0.3, trim, 0, DOOR.height + 0.1, 0.02).castShadow = false;
  put(passage, lettering("Rotonde", "entrée des collections", 3.4), 0, DOOR.height + 0.95, 0.03);
  // A small lamp over the doors says whether they will open: amber and still while locked, pale and bright once free.
  const signal = lit(0xffb347);
  box(passage, 0.5, 0.05, 0.04, signal, 0, DOOR.height + 0.33, 0.18).castShadow = false;

  // Two leaves of glass in steel: they slide apart, behind the wall.
  const LEAF = DOOR.width / 2;
  const leafGlass = glass(0xcfe0ff, 0.26);
  const leaves = [-1, 1].map((sign) => {
    const leaf = put(passage, new THREE.Group(), sign * (LEAF / 2), 0, -0.07);
    const sheetOfGlass = put(leaf, new THREE.Mesh(new THREE.BoxGeometry(LEAF, DOOR.height, 0.03), leafGlass), 0, DOOR.height / 2, 0);
    sheetOfGlass.renderOrder = 2;
    for (const edge of [-1, 1]) box(leaf, 0.05, DOOR.height, 0.05, trim, edge * (LEAF / 2 - 0.025), DOOR.height / 2, 0).castShadow = false;
    box(leaf, LEAF, 0.07, 0.05, trim, 0, DOOR.height - 0.035, 0).castShadow = false;
    box(leaf, LEAF, 0.12, 0.05, trim, 0, 0.06, 0).castShadow = false;
    // A long handle near the middle of the doorway, on the hall's side.
    cyl(leaf, 0.018, 0.018, 0.9, trim, -sign * (LEAF / 2 - 0.17), 1.2, 0.06, 10).castShadow = false;
    return { leaf, sign };
  });

  const exitTarget: Target = { kind: "exit", name: "Rotonde", to: "rotonde" };
  const exitProxy = put(
    passage,
    new THREE.Mesh(new THREE.PlaneGeometry(DOOR.width, DOOR.height), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })),
    0,
    DOOR.height / 2,
    0.12,
  );
  exitProxy.userData.target = exitTarget;

  // The list of the rooms, to the left of the doors: what waits behind them.
  const board = put(group, new THREE.Group(), -4.25, 2.35, -HALF_D + 0.04);
  box(board, 2.9, 3.0, 0.05, darkMetal, 0, 0, 0).castShadow = false;
  for (const [w, h, x, y] of [
    [3.0, 0.05, 0, 1.52],
    [3.0, 0.05, 0, -1.52],
    [0.05, 3.09, -1.5, 0],
    [0.05, 3.09, 1.5, 0],
  ]) {
    box(board, w, h, 0.07, trim, x, y, 0).castShadow = false;
  }
  put(board, lettering("Les salles", undefined, 1.9), 0, 1.12, 0.03);
  const open = rooms.filter((room) => room.open);
  open.forEach((room, index) => {
    const y = 0.56 - index * (2.0 / Math.max(1, open.length));
    box(board, 0.09, 0.26, 0.02, lit(themeOf(room.slug).accent), -1.12, y, 0.035).castShadow = false;
    put(board, lettering(room.name, undefined, 1.75), 0.05, y, 0.03);
  });
  // To the right of the doors, a steel plate for the dates the museum covers.
  put(group, lettering("2006 – 2046", "réussites réelles · souvenirs du futur imaginés", 3.6), 4.25, 2.5, -HALF_D + 0.04);
  // Above the list of the rooms and the plate of the dates: the flags of Tunisia and France (flags.ts).
  hangFlags(group, reducedMotion);

  // ---- The desk ---------------------------------------------------------------------
  const desk = put(group, new THREE.Group());
  const top = mat(0xe6e0d4, 0.18, 0.1, { map: marble });
  const counter = (b: { x0: number; x1: number; z0: number; z1: number }, overhang: number) => {
    const w = b.x1 - b.x0;
    const d = b.z1 - b.z0;
    const x = (b.x0 + b.x1) / 2;
    const z = (b.z0 + b.z1) / 2;
    box(desk, w, DESK.height - 0.06, d, lacquer, x, (DESK.height - 0.06) / 2, z).receiveShadow = true;
    box(desk, w + overhang, 0.06, d + overhang, top, x, DESK.height - 0.03, z).receiveShadow = true;
    box(desk, w + 0.02, 0.1, d + 0.02, darkMetal, x, 0.05, z).castShadow = false;
  };
  counter(RECEPTION_FURNITURE.counter, 0.1);
  for (const wing of RECEPTION_FURNITURE.wings) counter(wing, 0.06);
  // On the visitor's side: steel fillets, a line of light under the top, and the word « Accueil ».
  const front = DESK.x0 - 0.012;
  for (let z = DESK.z0 + 0.3; z < DESK.z1 - 0.2; z += 0.35) {
    // ... the fillets leave the middle of the counter free for the lettering.
    if (Math.abs(z) > 0.95) box(desk, 0.012, DESK.height - 0.3, 0.02, trim, front, (DESK.height - 0.3) / 2 + 0.1, z).castShadow = false;
  }
  box(desk, 0.02, 0.025, DESK.z1 - DESK.z0 - 0.1, real, front - 0.03, DESK.height - 0.085, 0).castShadow = false;
  put(desk, lettering("Accueil", undefined, 1.5), front - 0.02, 0.56, 0).rotation.y = -Math.PI / 2;
  // On the counter: the receptionist's screen, a few leaflets, a steel bell.
  const screenAt = V(DESK.x1 - 0.3, DESK.height, -0.95);
  cyl(desk, 0.09, 0.11, 0.015, darkMetal, screenAt.x, screenAt.y + 0.008, screenAt.z, 20);
  cyl(desk, 0.015, 0.015, 0.2, darkMetal, screenAt.x, screenAt.y + 0.11, screenAt.z, 8);
  const screen = box(desk, 0.03, 0.32, 0.52, darkMetal, screenAt.x, screenAt.y + 0.34, screenAt.z);
  screen.rotation.y = 0.18;
  const glowOfScreen = sheet(desk, 0.48, 0.28, lit(0x2a3f7a), screenAt.x + 0.017, screenAt.y + 0.34, screenAt.z, Math.PI / 2 + 0.18);
  glowOfScreen.position.x += 0.002;
  const screenColour = (glowOfScreen.material as THREE.MeshBasicMaterial).color;
  const screenBase = screenColour.clone();
  const screenInfo = {
    centre: glowOfScreen.position.clone(),
    normal: V(Math.sin(glowOfScreen.rotation.y), 0, Math.cos(glowOfScreen.rotation.y)),
    width: 0.48,
    height: 0.28,
  };
  for (let i = 0; i < 3; i += 1) box(desk, 0.15, 0.012 + i * 0.004, 0.21, mat([0xe9e4d8, 0xcfd6f0, 0xe2cfa0][i], 0.8), DESK.x0 + 0.32 + i * 0.012, DESK.height + 0.008 + i * 0.012, -1.55 + i * 0.03).rotation.y = 0.2 - i * 0.14;
  lathe(desk, [[0.05, 0], [0.05, 0.012], [0.042, 0.03], [0.02, 0.045], [0, 0.048]], trim, DESK.x0 + 0.3, DESK.height, 1.6, 20);
  ball(desk, 0.008, trim, DESK.x0 + 0.3, DESK.height + 0.054, 1.6, 10);

  // The badge reader: a slim glass totem on the counter. Its window, turned towards the visitor, reads the
  // badge held out to it; a ring of light climbs the totem while it reads, and it all turns green once the
  // badge is recognised.
  const totem = put(desk, new THREE.Group(), RECEPTION.scanner.x, DESK.height, RECEPTION.scanner.z);
  const foot = 0.018;
  box(totem, TOTEM.depth + 0.04, foot, TOTEM.width + 0.04, darkMetal, 0, foot / 2, 0);
  box(totem, TOTEM.depth * 0.55, TOTEM.height - 0.03, TOTEM.width * 0.7, darkMetal, 0, foot + TOTEM.height / 2, 0);
  const shell = box(totem, TOTEM.depth, TOTEM.height, TOTEM.width, glass(0xbfefff, 0.3), 0, foot + TOTEM.height / 2, 0);
  shell.castShadow = false;
  shell.renderOrder = 2;
  box(totem, TOTEM.depth, 0.012, TOTEM.width, real, 0, foot + TOTEM.height + 0.006, 0).castShadow = false;
  // The window: its face (the group's +y) looks towards the visitor and a little up.
  const head = put(totem, new THREE.Group(), -TOTEM.depth / 2 - 0.004, foot + TOTEM.window.y, 0);
  head.rotation.z = Math.PI / 2 - TOTEM.window.tilt;
  box(head, TOTEM.window.h + 0.02, 0.008, TOTEM.window.w + 0.02, darkMetal, 0, -0.004, 0);
  const padGlow = mat(0x9fdcff, 0.25, 0, { emissive: 0x6fc6ff, emissiveIntensity: 0.55 });
  box(head, TOTEM.window.h, 0.004, TOTEM.window.w, padGlow, 0, 0.002, 0).castShadow = false;
  // While it reads, a bar of light sweeps the window; once the badge is recognised, a green ring crowns the totem.
  const sweep = box(head, 0.012, 0.004, TOTEM.window.w * 0.9, lit(0xe8f7ff), 0, 0.006, 0);
  sweep.castShadow = false;
  sweep.visible = false;
  const okRing = hoop(totem, Math.hypot(TOTEM.depth, TOTEM.width) / 2 + 0.012, 0.006, lit(0x4dff9a), 0, foot + TOTEM.height + 0.02, 0);
  okRing.castShadow = false;
  okRing.visible = false;
  // The ring that climbs the totem: it waits at its foot, breathing, and runs up it while it reads.
  const ringColour = new THREE.MeshBasicMaterial({ color: 0x6fe8ff, fog: false });
  const ring = hoop(totem, Math.hypot(TOTEM.depth, TOTEM.width) / 2 + 0.008, 0.005, ringColour, 0, foot + 0.03, 0);
  ring.castShadow = false;
  const scannerCentre = V(RECEPTION.scanner.x - TOTEM.depth / 2, DESK.height + foot + TOTEM.window.y, RECEPTION.scanner.z);
  const readerLight = put(group, new THREE.PointLight(0x6fc6ff, 0, 2.6, 2), scannerCentre.x - 0.15, scannerCentre.y + 0.1, scannerCentre.z);

  // Beside the reader, the access badges of two challenges (access-desk.ts).
  head.updateWorldMatrix(true, false);
  const padNormal = V(0, 1, 0).applyQuaternion(head.getWorldQuaternion(new THREE.Quaternion()));
  const accessDesk = buildAccessDesk(head.localToWorld(V(0, 0.017, 0)), padNormal, reducedMotion);
  group.add(accessDesk.group);

  // Three pendant lamps over the counter: dark shades, cool light.
  const shade = mat(0x1b1d2a, 0.5, 0.6, { side: THREE.DoubleSide });
  for (const z of [-1.3, 0, 1.3]) {
    const x = (DESK.x0 + DESK.x1) / 2;
    cyl(group, 0.008, 0.008, H - 2.75, darkMetal, x, (H + 2.75) / 2, z, 6).castShadow = false;
    lathe(group, [[0.04, 0.2], [0.07, 0.17], [0.2, 0]], shade, x, 2.55, z, 24).castShadow = false;
    ball(group, 0.055, lamp, x, 2.6, z, 14).castShadow = false;
  }

  // ---- The bench, the rope barriers, the plants ---------------------------------------
  const bench = RECEPTION_FURNITURE.bench;
  const benchX = (bench.x0 + bench.x1) / 2;
  const benchLength = bench.z1 - bench.z0;
  box(group, bench.x1 - bench.x0, 0.12, benchLength, mat(0x2a2c3e, 0.75), benchX, 0.46, 0).receiveShadow = true;
  box(group, bench.x1 - bench.x0 - 0.06, 0.05, benchLength - 0.06, lacquer, benchX, 0.375, 0);
  for (const z of [bench.z0 + 0.25, 0, bench.z1 - 0.25]) {
    for (const x of [bench.x0 + 0.08, bench.x1 - 0.08]) cyl(group, 0.025, 0.025, 0.35, trim, x, 0.175, z, 10);
  }
  put(group, lettering("Le Musée qui s’efface", "Bienvenue", 5.4), -HALF_W + 0.04, 3.2, 0).rotation.y = Math.PI / 2;

  const rope = mat(0x3b2f7a, 0.9);
  for (const barrier of RECEPTION_FURNITURE.ropes) {
    const z = (barrier.z0 + barrier.z1) / 2;
    for (const x of [barrier.x0 + 0.1, barrier.x1 - 0.1]) {
      cyl(group, 0.16, 0.17, 0.03, trim, x, 0.015, z, 24);
      cyl(group, 0.028, 0.028, 0.95, trim, x, 0.49, z, 12);
      ball(group, 0.05, trim, x, 0.99, z, 14);
    }
    const a = barrier.x0 + 0.1;
    const b = barrier.x1 - 0.1;
    tube(group, [V(a, 0.9, z), V(a + (b - a) * 0.25, 0.8, z), V((a + b) / 2, 0.76, z), V(a + (b - a) * 0.75, 0.8, z), V(b, 0.9, z)], 0.022, rope);
  }

  const leaf = mat(0x2f6b40, 0.7);
  const leafDark = mat(0x234f31, 0.75);
  for (const plant of RECEPTION_FURNITURE.plants) {
    const pot = put(group, new THREE.Group(), plant.x, 0, plant.z);
    lathe(pot, [[0.2, 0], [0.26, 0.05], [0.33, 0.6], [0.36, 0.64], [0.3, 0.64], [0, 0.6]], stone, 0, 0, 0, 28);
    cyl(pot, 0.3, 0.3, 0.02, mat(0x241a14, 1), 0, 0.6, 0, 20).castShadow = false;
    const blade = new THREE.SphereGeometry(1, 10, 8);
    for (let i = 0; i < 11; i += 1) {
      const angle = (i / 11) * TAU + (i % 2) * 0.3;
      const lean = 0.25 + (i % 3) * 0.22;
      const length = 0.34 + ((i * 7) % 5) * 0.06;
      const blade3d = put(pot, new THREE.Mesh(blade, i % 2 ? leaf : leafDark));
      blade3d.castShadow = true;
      blade3d.scale.set(0.1, length, 0.035);
      blade3d.rotation.set(0, -angle, 0);
      blade3d.rotateZ(-lean);
      blade3d.position.set(Math.cos(angle) * Math.sin(lean) * length, 0.62 + Math.cos(lean) * length, Math.sin(angle) * Math.sin(lean) * length);
    }
  }

  // ---- Light ----------------------------------------------------------------------------
  const ambientBase = highQuality ? 0.85 : 1.25;
  const ambient = new THREE.HemisphereLight(0xdde4ff, 0x1c1c2e, ambientBase);
  group.add(ambient);
  if (highQuality) {
    for (const z of [5.5, 0, -5.5]) put(group, new THREE.PointLight(0xe9ecff, 46, 15, 2), -0.6, H - 0.7, z);
    put(group, new THREE.PointLight(0xf0ecff, 9, 6, 2), (DESK.x0 + DESK.x1) / 2, 2.45, 0);
    // The timeline's own glow on the wall behind the receptionist.
    put(group, new THREE.PointLight(0x8b7cf6, 5, 4.5, 2), HALF_W - 0.9, TIMELINE.base + TIMELINE.rise * 0.6, 0);
    // One light throws shadows: it falls on the desk and on whoever stands there.
    const key = new THREE.SpotLight(0xf6f5ff, 150, 13, 0.62, 0.7, 2);
    key.position.set(1.4, H - 0.3, 2.4);
    key.target.position.set(DESK.x1 + 0.4, 0.9, 0);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 14;
    key.shadow.bias = -0.0006;
    group.add(key, key.target);
  } else {
    // Phones: one soft light instead of several lamps.
    const fill = new THREE.DirectionalLight(0xfff0dd, 1.7);
    fill.position.set(-3, H, 5);
    group.add(fill);
  }

  // ---- The badge printer, on the counter between the access badges and the reader ------------------------
  // The visitor's new badge slides out of it towards them, face up, the right way round for whoever stands
  // in front of the counter.
  const PRINTER = { x: DESK.x1 - 0.24, z: 0.47, out: DESK.x0 + 0.24, seconds: 0.8 };
  box(group, 0.2, 0.07, 0.2, darkMetal, PRINTER.x, DESK.height + 0.035, PRINTER.z);
  box(group, 0.012, 0.008, 0.15, real, PRINTER.x - 0.1, DESK.height + 0.052, PRINTER.z).castShadow = false;
  const printed = put(group, new THREE.Group(), PRINTER.x, DESK.height + 0.004, PRINTER.z);
  printed.rotation.y = -Math.PI / 2;
  const printedCard = buildBadgeCard();
  printedCard.rotation.x = -Math.PI / 2;
  printedCard.scale.setScalar(1.8);
  printed.add(printedCard);
  printed.visible = false;
  /** Seconds since the badge started coming out; negative when there is none. */
  let printing = -1;

  // ---- The receptionist, behind the counter, facing the visitor ------------------------------
  const host = buildReceptionist(reducedMotion);
  put(group, host.group, RECEPTION.host.x, 0, RECEPTION.host.z).rotation.y = -Math.PI / 2;
  const visitor = V(0, 0, 0);

  // Easy to point at: the reader, and the stretch of counter around it.
  const readerTarget: Target = { kind: "desk", id: "reader", verb: "Présenter le badge", label: "au lecteur" };
  const readerProxy = put(
    group,
    new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.6, 0.9), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })),
    RECEPTION.scanner.x,
    DESK.height + TOTEM.height / 2,
    RECEPTION.scanner.z,
  );
  readerProxy.userData.target = readerTarget;

  // The doors stay shut until the badge has been read (the engine unlocks them).
  let locked = true;
  let reader = false;
  let opening = 0;
  /** Seconds since the reader started reading; negative when it is not. */
  let scanning = -1;
  let recognised = false;
  let badges = true;
  let access: { state: AccessState; hover: AccessBadgeId | null; colour: THREE.Color | null } | null = null;

  /** The ring on the totem: at its foot, breathing (stronger once the badge is asked for); running up it; or at its top. */
  const climb = (how: "wait" | "climb" | "top", colour: THREE.ColorRepresentation, t: number) => {
    const low = foot + 0.03;
    const high = foot + TOTEM.height - 0.015;
    ringColour.color.set(colour);
    if (how === "top") ring.position.y = high;
    else if (how === "climb") ring.position.y = reducedMotion ? (low + high) / 2 : low + ((t * 1.4) % 1) * (high - low);
    else {
      ring.position.y = low;
      if (!reducedMotion) ringColour.color.multiplyScalar(reader ? 0.75 + 0.25 * Math.sin(t * 4.4) : 0.45 + 0.15 * Math.sin(t * 2.2));
    }
  };

  const dialogue = buildDialogue(reducedMotion);
  group.add(dialogue.group);
  let talking = false;

  const area: Reception = {
    id: RECEPTION.id,
    name: RECEPTION.name,
    group,
    colliders: RECEPTION_COLLIDERS,
    interactables: [exitProxy],
    host,
    setBadges(on) {
      badges = on;
    },
    access(state, hover, colour) {
      access = { state, hover, colour: colour ? new THREE.Color(colour) : null };
    },
    screen: screenInfo,
    // From behind the visitor's usual place, higher than their eyes: the counter, the receptionist and the screen.
    wide: { from: V(-0.6, 3.2, 3.5), at: V(3.1, 1.15, -0.25) },
    setScreen(level) {
      screenColour.copy(screenBase);
      if (access?.colour && level > 0) screenColour.lerp(access.colour, Math.min(1, level));
    },
    setReader(on) {
      reader = on;
    },
    printOut(face) {
      printBadges(printed, face);
      printed.visible = true;
      printing = reducedMotion ? PRINTER.seconds : 0;
    },
    takePrinted() {
      printed.visible = false;
      printing = -1;
    },
    dialogue(view) {
      talking = view !== null;
      // Put away at once, not at the next frame: nothing must point at a panel that is gone, whichever
      // panels were shown last (a step can change twice between two frames).
      if (!talking) {
        const kept = area.interactables.filter((object) => object.parent !== dialogue.group);
        area.interactables.splice(0, area.interactables.length, ...kept);
      }
      dialogue.show(view);
    },
    scan() {
      if (!recognised) scanning = 0;
    },
    confirm() {
      scanning = -1;
      recognised = true;
    },
    stations: [],
    ambient,
    ambientBase,
    scannerCentre,
    setLocked(next) {
      locked = next;
    },
    doorsOpen: () => opening,
    constrain: (p) => receptionConstrain(p, opening > 0.85),
    ground: () => 0,
    ceiling: (_x, z) => receptionCeiling(z),
    trigger: (p) => (!locked && receptionExit(p.x, p.z) ? exitTarget : null),
    spawn: () => ({ ...RECEPTION_SPAWN }),
    tick(time, dt, look) {
      const wanted = !locked && nearReceptionDoors(look.x, look.z) ? 1 : 0;
      opening = reducedMotion ? wanted : THREE.MathUtils.clamp(opening + (wanted ? dt / 0.9 : -dt / 1.2), 0, 1);
      const slide = THREE.MathUtils.smootherstep(opening, 0, 1) * (LEAF - 0.04);
      for (const { leaf: panel, sign } of leaves) panel.position.x = sign * (LEAF / 2 + slide);
      // Locked doors cannot be pointed at: there is nothing to do with them yet. Nor can the
      // badge reader, until the badge is asked for.
      area.interactables.length = 0;
      if (!locked) area.interactables.push(exitProxy);
      if (reader) area.interactables.push(readerProxy);
      if (badges) area.interactables.push(...accessDesk.proxies);
      if (talking) area.interactables.splice(0, area.interactables.length, ...dialogue.proxies);
      dialogue.tick(dt);
      host.tick(time, dt, visitor.set(look.x, 1.62, look.z));
      if (printing >= 0) {
        printing = Math.min(PRINTER.seconds, printing + dt);
        const k = THREE.MathUtils.smootherstep(printing / PRINTER.seconds, 0, 1);
        printed.position.x = THREE.MathUtils.lerp(PRINTER.x - 0.02, PRINTER.out, k);
      }
      signal.color.set(locked ? 0xffb347 : 0x7dffb4);
      // The reader: a slow breath while it waits (stronger once the badge is in the visitor's hand),
      // a sweeping bar while it reads, steady green once the badge is recognised.
      if (scanning >= 0) scanning += dt;
      const reading = scanning >= 0;
      padGlow.emissive.set(recognised ? 0x4dff9a : 0x6fc6ff);
      padGlow.color.set(recognised ? 0xa8ffcf : 0x9fdcff);
      padGlow.emissiveIntensity = recognised
        ? 1.3
        : reading
          ? 1.5 + (reducedMotion ? 0 : 0.6 * Math.sin(scanning * 24))
          : reducedMotion
            ? 0.55
            : (reader ? 0.85 : 0.5) + (reader ? 0.4 : 0.18) * Math.sin(time * (reader ? 4.4 : 2.2));
      sweep.visible = reading && !reducedMotion;
      sweep.position.x = Math.sin(scanning * 7) * 0.062;
      okRing.visible = recognised;
      readerLight.color.set(recognised ? 0x4dff9a : 0x6fc6ff);
      readerLight.intensity = recognised ? 1.1 : reading ? 2.2 : 0;
      climb(reading ? "climb" : recognised ? "top" : "wait", recognised ? 0x4dff9a : 0x6fe8ff, reading ? scanning : time);
      // An access badge on the reader: the same sweep, then a steady light, in the badge's colour.
      if (access) {
        accessDesk.tick(dt, access.state, access.hover);
        const shows = accessReader(access.state);
        if (shows && access.colour) {
          padGlow.emissive.copy(access.colour);
          padGlow.color.copy(access.colour);
          padGlow.emissiveIntensity = shows === "sweep" ? 1.5 + (reducedMotion ? 0 : 0.6 * Math.sin(time * 24)) : 1.4;
          sweep.visible = shows === "sweep" && !reducedMotion;
          sweep.position.x = Math.sin(time * 7) * 0.062;
          readerLight.color.copy(access.colour);
          readerLight.intensity = shows === "sweep" ? 2.2 : 1.3;
          climb(shows === "sweep" ? "climb" : "top", access.colour, time);
        }
      }
    },
  };
  return area;
}
