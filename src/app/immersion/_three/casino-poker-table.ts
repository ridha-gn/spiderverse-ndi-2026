// « Poker des Souvenirs », played at its big oval table in the casino room (computer only): an oval of 2.3 × 1.35 m over
// its padded leather rail, the felt at 0.86 m, on a walnut apron edged in brass and two turned walnut pedestals on brass
// feet. On the felt, all drawn in code (casino-screens.ts): a fine woven baize, the museum's medallion « Casino des
// Souvenirs — 2046 », the dealing spot, the two answer zones « Je te crois » and « Je détecte un bluff », and the bet's
// spot. Nova's card shoe (walnut and brass) and the house's rack stand on Nova's side, across from the visitor; the
// visitor's chips on their right. A screen floats behind the table. Everything is code-built: no model.
//
// The page drives it with commands (PokerTableCommand): a card dealt slides out of the shoe; a bet slides chips from the
// stack; an answer turns the card over on its zone and sends the chips to the house or back with the gain, then tells
// the page (onLanded). The engine moves the card and the chips with the mouse through the drag API (grab, dragTo,
// release, feltPlane). The table is built in its own frame: the visitor stands at +z.

import * as THREE from "three";
import { casinoMaterials } from "./casino-materials";
import { chipTexture, pokerCardBackTexture, pokerCardTexture, pokerChipEdgeTexture, pokerFeltTexture, pokerRailTexture, pokerScreenTexture, pokerWoodTexture } from "./casino-screens";
import {
  FELT,
  POKER_BET_SPOT,
  POKER_CARD,
  POKER_CHIP,
  POKER_DEAL_SPOT,
  POKER_HOUSE,
  POKER_SHOE,
  POKER_STACK,
  POKER_TABLE,
  POKER_ZONES,
  clampToFelt,
  pokerCardMove,
  pokerChipSpot,
  pokerIdleScreen,
  zoneAt,
  type PokerCardFace,
  type PokerControlId,
  type PokerPhase,
  type PokerPiece,
  type PokerScreen,
  type PokerTableCommand,
  type PokerTargetId,
} from "../_lib/casino-poker";
import type { PokerCall } from "../../(app)/table/_lib/games/poker";
import type { Target } from "./world";

/**
 * The poker table, driven by the page and by the mouse. While an answer's motion runs (the card turning, the chips
 * moving), only `set` and `screen` are heard: a `deal`, a `bet`, another `answer` or a `rest` is ignored (the page calls
 * `stop` first). A command that moves the pieces drops the piece held.
 */
export type PokerTable = {
  /**
   * The targets, of kind `casino-control` (game « poker »): the shoe (« donner »), the visitor's stack (« mise »: a click
   * cycles the bet), the two zones (« crois », « bluff »), the card (« carte ») and the bet chips (« jetons »), the last
   * two draggable (`userData.piece`: « card », « chips »). A piece's target follows it, and leaves the table (y −50)
   * while the piece is not on the felt.
   */
  interactables: THREE.Object3D[];
  command(c: PokerTableCommand): void;
  /** The target under the pointer, lit; null for none. */
  hover(target: PokerTargetId | null): void;
  /** Puts every motion under way at its end (an answer's included, calling `onLanded` once) and drops the piece held. */
  stop(): void;
  /** True when no answer's motion is under way. */
  landed(): boolean;
  tick(dt: number): void;
  /** Told once per answer when the card has turned and the chips have moved; at once (inside `command`) with reduced motion. */
  onLanded: () => void;
  /**
   * Takes a piece in hand, the pointer on the felt's plane at `at` (world space): true if it may move now. The card and
   * the bet chips move only during an announcement (a card dealt, not answered yet), with no motion under way, while the
   * page is not busy; the chips only when some are bet. After the answer nothing moves until the next deal.
   */
  grab(piece: PokerPiece, at: THREE.Vector3): boolean;
  /** The piece held follows the pointer on the felt's plane (world space), inside the oval; nothing when none is held. */
  dragTo(at: THREE.Vector3): void;
  /**
   * Puts the piece held down: the card on a zone comes to rest on its middle, elsewhere where it was dropped; the chips on
   * a zone stack in its corner, elsewhere they go back in front of the visitor. Returns the piece and the zone it was
   * dropped on (null for none), or null when nothing was held.
   */
  release(): { piece: PokerPiece; zone: PokerCall | null } | null;
  /**
   * Puts the piece held back where it was taken, without telling anyone (a drag that did not end with the button let
   * go: the pointer taken back, the window left, a short click; or the table left). True when a piece was held.
   */
  cancel(): boolean;
  /** The felt's plane in world space, to cast the pointer on (the same object each call: do not change it). */
  feltPlane(): THREE.Plane;
  /** The piece in hand, or null. */
  held(): PokerPiece | null;
};

const TOP = POKER_TABLE.top;
/** The screen's colour: the station's rose. */
const COLOUR = "#fb7185";
/** The visitor's stack: chips at its base that never move, and the three movable ones on top (the bet). */
const STACK_BASE = 7;
const MOVABLE = 3;
/** How high a chip at level k of a stack sits (its middle), on the felt. */
const chipY = (level: number) => TOP + 0.002 + POKER_CHIP.h / 2 + level * (POKER_CHIP.h + 0.0006);
/** The card lying on the felt: its middle's height. */
const CARD_Y = TOP + 0.003 + POKER_CARD.t / 2;
/** Where the card comes out of the shoe: at its mouth, in the table's frame (the shoe faces the dealing spot). */
const SHOE_YAW = Math.atan2(POKER_DEAL_SPOT.x - POKER_SHOE.x, POKER_DEAL_SPOT.z - POKER_SHOE.z);
const SHOE_MOUTH = { x: POKER_SHOE.x + Math.sin(SHOE_YAW) * 0.13, z: POKER_SHOE.z + Math.cos(SHOE_YAW) * 0.13 };

/** Timings (seconds). */
export const POKER_TIMES = { deal: 0.5, chips: 0.35, toZone: 0.3, flip: 0.4, pay: 0.5, settle: 0.15, lift: 0.12 } as const;
/**
 * The card held: how high it lifts, how far it tilts its face to the visitor and how much it grows (brought up to the
 * eyes: its title and its room read from the playing view at 1280 × 800); the chips held lift less.
 */
export const POKER_HOLD = { cardLift: 0.22, cardTilt: 1.0, cardGrow: 2.2, chipsLift: 0.03 } as const;
/** How far the bet chips' middle keeps from the felt's edge (the card's: POKER_CARD_MARGIN, with its keep-out spots). */
const CHIPS_MARGIN = 0.05;

const smooth = (u: number) => u * u * (3 - 2 * u);

function mesh(parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

/**
 * A tube following an ellipse round the y axis (centre line `rx` × `rz`), its cross-section an ellipse `across` wide and
 * `up` high: the rail, the brass beads. u runs along it, `repeat` tiles over its length (by arc length, so the tiles keep
 * their size), v round it from its bottom (v ¼ outside, ½ on top, ¾ inside). Faces outwards.
 */
export function ellipseTube(rx: number, rz: number, across: number, up: number, repeat: number, around = 160, round = 20): THREE.BufferGeometry {
  // The arc length along the centre line, to spread u evenly.
  const lengths = [0];
  for (let i = 1; i <= around; i += 1) {
    const a0 = ((i - 1) / around) * Math.PI * 2;
    const a1 = (i / around) * Math.PI * 2;
    lengths.push(lengths[i - 1] + Math.hypot(rx * (Math.cos(a1) - Math.cos(a0)), rz * (Math.sin(a1) - Math.sin(a0))));
  }
  const total = lengths[around];
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  for (let i = 0; i <= around; i += 1) {
    const a = (i / around) * Math.PI * 2;
    const cx = rx * Math.cos(a);
    const cz = rz * Math.sin(a);
    // The outward normal of the ellipse in the floor's plane.
    let nx = Math.cos(a) / rx;
    let nz = Math.sin(a) / rz;
    const n = Math.hypot(nx, nz);
    nx /= n;
    nz /= n;
    for (let j = 0; j <= round; j += 1) {
      const p = (j / round) * Math.PI * 2 - Math.PI / 2;
      const c = Math.cos(p);
      const s = Math.sin(p);
      positions.push(cx + nx * across * c, up * s, cz + nz * across * c);
      // The normal of an ellipse's point (a cos p, b sin p) is along (b cos p, a sin p).
      const hx = up * c;
      const hy = across * s;
      const h = Math.hypot(hx, hy);
      normals.push((nx * hx) / h, hy / h, (nz * hx) / h);
      uvs.push((lengths[i] / total) * repeat, j / round);
    }
  }
  const index: number[] = [];
  const row = round + 1;
  for (let i = 0; i < around; i += 1) {
    for (let j = 0; j < round; j += 1) {
      const a = i * row + j;
      const b = (i + 1) * row + j;
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  // Wound so that its faces look along its normals (checked once on the first quad; turned over if not).
  const v = (k: number) => new THREE.Vector3(positions[3 * k], positions[3 * k + 1], positions[3 * k + 2]);
  const [p0, p1, p2] = [v(index[0]), v(index[1]), v(index[2])];
  const face = p1.sub(p0).cross(p2.sub(p0));
  if (face.dot(new THREE.Vector3(normals[0], normals[1], normals[2])) < 0) {
    for (let k = 0; k < index.length; k += 3) [index[k + 1], index[k + 2]] = [index[k + 2], index[k + 1]];
    geometry.setIndex(index);
  }
  return geometry;
}

/** A flat outline of a rounded rectangle `w` × `d`, `width` wide, lying on the floor's plane (y 0): a zone's glow. */
function outline(w: number, d: number, width: number, r = 0.03): THREE.ShapeGeometry {
  const path = (x0: number, z0: number, x1: number, z1: number, rr: number) => {
    const p = new THREE.Path();
    p.moveTo(x0 + rr, z0);
    p.lineTo(x1 - rr, z0);
    p.quadraticCurveTo(x1, z0, x1, z0 + rr);
    p.lineTo(x1, z1 - rr);
    p.quadraticCurveTo(x1, z1, x1 - rr, z1);
    p.lineTo(x0 + rr, z1);
    p.quadraticCurveTo(x0, z1, x0, z1 - rr);
    p.lineTo(x0, z0 + rr);
    p.quadraticCurveTo(x0, z0, x0 + rr, z0);
    return p;
  };
  const shape = new THREE.Shape(path(-w / 2 - width, -d / 2 - width, w / 2 + width, d / 2 + width, r + width).getPoints());
  shape.holes.push(path(-w / 2, -d / 2, w / 2, d / 2, r));
  return new THREE.ShapeGeometry(shape).rotateX(Math.PI / 2);
}

/** A glow on the felt: cyan when pointed at, focused or under a piece dragged. */
const glowMaterial = () => new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.95, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });

/** One movable chip's way: from where it was to where it goes, over `duration` seconds, in an arc; `hide`: gone at the end. */
type Slide = { fx: number; fy: number; fz: number; tx: number; ty: number; tz: number; t: number; duration: number; arc: number; hide: boolean };
const newSlide = (): Slide => ({ fx: 0, fy: 0, fz: 0, tx: 0, ty: 0, tz: 0, t: 1, duration: 1, arc: 0, hide: false });

export function buildPokerTable(parent: THREE.Group, at: { x: number; z: number }, turn: number, options: { reduced: boolean; highQuality: boolean; onLanded?: () => void }): PokerTable {
  const table = new THREE.Group();
  table.position.set(at.x, 0, at.z);
  table.rotation.y = turn;
  parent.add(table);
  const hq = options.highQuality;
  const m = casinoMaterials(hq);
  const brass = m.brass; // shared: never changed

  // ---- The materials, drawn in code (casino-screens.ts) -------------------------------------------------------
  const woodMap = pokerWoodTexture(hq ? 1024 : 512);
  woodMap.anisotropy = hq ? 8 : 2;
  const wood = new THREE.MeshStandardMaterial({ map: woodMap, roughness: 0.36, metalness: 0.05 });
  const turned = wood.clone();
  turned.side = THREE.DoubleSide;
  const railMap = pokerRailTexture(hq ? 1024 : 512);
  railMap.anisotropy = hq ? 8 : 2;
  const leather = new THREE.MeshStandardMaterial({ map: railMap, roughness: 0.55, metalness: 0 });
  const feltMap = pokerFeltTexture(hq ? 1024 : 512);
  feltMap.anisotropy = hq ? 8 : 2;
  const felt = new THREE.MeshStandardMaterial({ map: feltMap, roughness: 0.95, metalness: 0, emissive: 0xffffff, emissiveMap: feltMap, emissiveIntensity: 0.1 });
  /** Wood tiles of about 1 m along and 0.25 m across: a box's or a cylinder's uvs scaled to its size. */
  const woodUvs = <T extends THREE.BufferGeometry>(geometry: T, along: number, across: number): T => {
    const uv = geometry.getAttribute("uv") as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) * along, uv.getY(i) * across * 4);
    uv.needsUpdate = true;
    return geometry;
  };
  const perimeter = (rx: number, rz: number) => Math.PI * (3 * (rx + rz) - Math.sqrt((3 * rx + rz) * (rx + 3 * rz)));

  // ---- The table: the felt, the walnut top, the rail, the apron and its brass, the pedestals ---------------------
  const feltMesh = mesh(table, new THREE.CircleGeometry(1, 128).scale(FELT.rx, FELT.rz, 1), felt, 0, TOP + 0.001, 0);
  feltMesh.rotation.x = -Math.PI / 2; // lying flat, the canvas's top on the far side: its words upright for the visitor
  feltMesh.castShadow = false;
  const slab = { rx: 1.1, rz: 0.63 };
  mesh(table, woodUvs(new THREE.CylinderGeometry(1, 1, 0.04, 128).scale(slab.rx, 1, slab.rz), perimeter(slab.rx, slab.rz), 0.04), wood, 0, TOP - 0.02, 0);
  const rail = mesh(table, ellipseTube(1.075, 0.6, 0.075, 0.055, Math.round(perimeter(1.075, 0.6) / 0.45)), leather, 0, TOP + 0.035, 0);
  rail.castShadow = true;
  mesh(table, ellipseTube(slab.rx, slab.rz, 0.012, 0.012, 1, 160, 8), brass, 0, TOP - 0.038, 0).castShadow = false;
  const apron = { rx: 1.04, rz: 0.58, h: 0.15 };
  mesh(table, woodUvs(new THREE.CylinderGeometry(1, 1, apron.h, 128, 1, true).scale(apron.rx, 1, apron.rz), perimeter(apron.rx, apron.rz), apron.h), wood, 0, TOP - 0.04 - apron.h / 2, 0);
  mesh(table, ellipseTube(apron.rx, apron.rz, 0.011, 0.011, 1, 160, 8), brass, 0, TOP - 0.04 - apron.h, 0).castShadow = false;
  const underside = mesh(table, new THREE.CircleGeometry(1, 64).scale(apron.rx, apron.rz, 1), wood, 0, TOP - 0.04 - apron.h, 0);
  underside.rotation.x = Math.PI / 2;
  // Two turned walnut pedestals on brass feet, joined by a stretcher.
  const legTop = TOP - 0.04 - apron.h;
  const profile: [number, number][] = [
    [0.0, 0.1],
    [0.2, 0.1],
    [0.2, 0.135],
    [0.15, 0.16],
    [0.085, 0.2],
    [0.07, 0.27],
    [0.105, 0.38],
    [0.07, 0.5],
    [0.058, 0.58],
    [0.075, legTop - 0.05],
    [0.12, legTop - 0.01],
    [0.12, legTop],
  ];
  const lathe = new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    40,
  );
  woodUvs(lathe, 0.6, 1);
  for (const x of [-0.55, 0.55]) {
    mesh(table, lathe, turned, x, 0, 0);
    // Brass: a collar under the apron, a ring at the waist, a band round the plinth, and four ball feet.
    mesh(table, new THREE.CylinderGeometry(0.125, 0.125, 0.02, 32), brass, x, legTop - 0.03, 0).castShadow = false;
    mesh(table, new THREE.TorusGeometry(0.066, 0.009, 8, 32).rotateX(Math.PI / 2), brass, x, 0.5, 0).castShadow = false;
    mesh(table, new THREE.CylinderGeometry(0.205, 0.205, 0.012, 40), brass, x, 0.106, 0).castShadow = false;
    for (let k = 0; k < 4; k += 1) {
      const a = Math.PI / 4 + (k * Math.PI) / 2;
      mesh(table, new THREE.SphereGeometry(0.035, 16, 12), brass, x + 0.15 * Math.cos(a), 0.05, 0.15 * Math.sin(a)).castShadow = false;
    }
  }
  mesh(table, woodUvs(new THREE.BoxGeometry(1.1, 0.05, 0.07), 1.1, 0.05), wood, 0, 0.2, 0);

  // ---- The card shoe, on Nova's side: walnut, brass, the cards' backs on its slope -------------------------------
  const backMap = pokerCardBackTexture(hq ? 1 : 0.5);
  const shoe = new THREE.Group();
  shoe.position.set(POKER_SHOE.x, TOP, POKER_SHOE.z);
  shoe.rotation.y = SHOE_YAW;
  table.add(shoe);
  const side = new THREE.Shape([new THREE.Vector2(-0.11, 0), new THREE.Vector2(0.11, 0), new THREE.Vector2(0.11, 0.06), new THREE.Vector2(-0.11, 0.115)]);
  const body = new THREE.ExtrudeGeometry(side, { depth: 0.14, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(0.07, 0, 0);
  woodUvs(body, 0.25, 0.1);
  mesh(shoe, body, wood);
  const slope = Math.atan2(0.055, 0.22);
  const backs = mesh(shoe, new THREE.PlaneGeometry(0.11, 0.2), new THREE.MeshStandardMaterial({ map: backMap, roughness: 0.5 }), 0, 0.0885, -0.005);
  backs.rotation.set(-Math.PI / 2 + slope, 0, 0);
  backs.castShadow = false;
  // The brass: the mouth's frame and roller, the rails along the slope, a band round the foot.
  mesh(shoe, new THREE.BoxGeometry(0.15, 0.012, 0.012), brass, 0, 0.062, 0.112).castShadow = false;
  mesh(shoe, new THREE.CylinderGeometry(0.008, 0.008, 0.12, 12).rotateZ(Math.PI / 2), brass, 0, 0.012, 0.118).castShadow = false;
  for (const sx of [-1, 1]) {
    const bar = mesh(shoe, new THREE.BoxGeometry(0.01, 0.008, 0.225), brass, sx * 0.068, 0.092, 0);
    bar.rotation.x = slope;
    bar.castShadow = false;
  }
  mesh(shoe, new THREE.BoxGeometry(0.145, 0.012, 0.228), brass, 0, 0.006, 0).castShadow = false;

  // ---- The house's rack, on Nova's side: four columns of chips in a walnut tray -------------------------------------
  const HOUSE_COLOURS = ["#b91c1c", "#1d4ed8", "#15803d", "#1f2937"] as const;
  const faceMaps = new Map<string, THREE.Texture>();
  const edgeMaps = new Map<string, THREE.Texture>();
  const chipFace = (colour: string) => {
    let map = faceMaps.get(colour);
    if (!map) faceMaps.set(colour, (map = chipTexture("", colour)));
    return new THREE.MeshStandardMaterial({ map, roughness: 0.45, metalness: 0.05 });
  };
  const chipEdge = (colour: string) => {
    let map = edgeMaps.get(colour);
    if (!map) edgeMaps.set(colour, (map = pokerChipEdgeTexture(colour)));
    return new THREE.MeshStandardMaterial({ map, roughness: 0.45, metalness: 0.05 });
  };
  /** A column of `n` chips as one piece: its side shows each chip (the edge's tile repeated n times up). */
  function column(parentObject: THREE.Object3D, colour: string, n: number, x: number, z: number, base = TOP + 0.002) {
    const h = n * (POKER_CHIP.h + 0.0006);
    const geometry = new THREE.CylinderGeometry(POKER_CHIP.r, POKER_CHIP.r, h, 32);
    const uv = geometry.getAttribute("uv") as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i += 1) uv.setY(i, uv.getY(i) * n);
    mesh(parentObject, geometry, chipEdge(colour), x, base + h / 2, z);
    const top = mesh(parentObject, new THREE.CircleGeometry(POKER_CHIP.r, 32), chipFace(colour), x, base + h + 0.0005, z);
    top.rotation.x = -Math.PI / 2;
    top.castShadow = false;
  }
  const rack = new THREE.Group();
  rack.position.set(POKER_HOUSE.x, 0, POKER_HOUSE.z);
  table.add(rack);
  mesh(rack, woodUvs(new THREE.BoxGeometry(0.31, 0.018, 0.1), 0.31, 0.1), wood, 0, TOP + 0.009, 0);
  mesh(rack, new THREE.BoxGeometry(0.32, 0.006, 0.11), brass, 0, TOP + 0.003, 0).castShadow = false;
  // The columns stand in the tray.
  HOUSE_COLOURS.forEach((colour, k) => column(rack, colour, 8 + ((k * 3) % 5), -0.105 + k * 0.07, 0, TOP + 0.018));

  // ---- The visitor's chips: a second column for show, and the main stack whose top three are the bet ---------------
  const OWN = "#b91c1c";
  column(table, "#d97706", 6, POKER_STACK.x - 0.01, POKER_STACK.z + 0.085);
  column(table, OWN, STACK_BASE, POKER_STACK.x, POKER_STACK.z);
  const chipBody = new THREE.CylinderGeometry(POKER_CHIP.r, POKER_CHIP.r, POKER_CHIP.h, 32);
  const chipTop = new THREE.CircleGeometry(POKER_CHIP.r, 32).rotateX(-Math.PI / 2).translate(0, POKER_CHIP.h / 2 + 0.0004, 0);
  const ownEdge = chipEdge(OWN);
  const ownFace = chipFace(OWN);
  const newChip = () => {
    const chip = new THREE.Group();
    mesh(chip, chipBody, ownEdge);
    mesh(chip, chipTop, ownFace).castShadow = false;
    table.add(chip);
    return chip;
  };
  /** The three chips that can be bet (on top of the stack at rest), and three that a win brings from the house. */
  const bets = Array.from({ length: MOVABLE }, newChip);
  const gains = Array.from({ length: MOVABLE }, newChip);
  const betSlides = bets.map(newSlide);
  const gainSlides = gains.map(newSlide);
  /** Chip i of the bet at rest on the stack: on its base, the first one highest (so that a bet of 1 takes the top one). */
  const stackLevel = (i: number) => STACK_BASE + MOVABLE - 1 - i;
  for (let i = 0; i < MOVABLE; i += 1) {
    bets[i].position.set(POKER_STACK.x, chipY(stackLevel(i)), POKER_STACK.z);
    gains[i].visible = false;
  }

  // ---- The card: a thin box, its two faces drawn in code ----------------------------------------------------------
  const cardRoot = new THREE.Group(); // its place on the felt and its turn about y
  const cardLift = new THREE.Group(); // lifted and tilted to the visitor while held
  const cardFlip = new THREE.Group(); // turned over (about its long side) at the answer
  cardRoot.add(cardLift);
  cardLift.add(cardFlip);
  table.add(cardRoot);
  const faceUp = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0, emissive: 0xffffff, emissiveIntensity: 0.06 });
  const faceDown = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0, emissive: 0xffffff, emissiveIntensity: 0.06 });
  const facePlane = new THREE.PlaneGeometry(POKER_CARD.w, POKER_CARD.d);
  // Face A on top at rest; face B underneath, drawn so that once the card has turned (π about z) it reads upright too.
  const faceA = mesh(cardFlip, facePlane, faceUp, 0, POKER_CARD.t / 2 + 0.0003, 0);
  faceA.rotation.x = -Math.PI / 2;
  const faceB = mesh(cardFlip, facePlane, faceDown, 0, -POKER_CARD.t / 2 - 0.0003, 0);
  faceB.quaternion.setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2));
  faceA.castShadow = faceB.castShadow = false;
  mesh(cardFlip, new THREE.BoxGeometry(POKER_CARD.w - 0.002, POKER_CARD.t, POKER_CARD.d - 0.002), new THREE.MeshStandardMaterial({ color: 0xf4efe2, roughness: 0.7 }));
  /** The glow round the card when it can be taken and is pointed at, or is held. */
  const cardGlow = new THREE.Mesh(outline(POKER_CARD.w, POKER_CARD.d, 0.008, 0.01), glowMaterial());
  cardGlow.position.y = -POKER_CARD.t / 2 - 0.001;
  cardGlow.visible = false;
  cardLift.add(cardGlow);
  /** What each face shows (a key per face, so that the same face is not drawn again), and the back's own map. */
  const drawn = { a: "", b: "" };
  function paint(which: "a" | "b", face: PokerCardFace | "back") {
    const key = face === "back" ? "back" : JSON.stringify(face);
    if (drawn[which] === key) return;
    drawn[which] = key;
    const material = which === "a" ? faceUp : faceDown;
    if (material.map && material.map !== backMap) material.map.dispose();
    material.map = face === "back" ? backMap : pokerCardTexture(face, hq ? 1 : 0.5);
    material.emissiveMap = material.map;
    material.needsUpdate = true;
  }
  paint("a", "back");
  paint("b", "back");
  /** The card's place: where it lies (x, z), its turn about y, how high it is lifted, its tilt and how far it has turned over. */
  const card = { x: SHOE_MOUTH.x, z: SHOE_MOUTH.z, yaw: SHOE_YAW, lift: 0, tilt: 0, flip: 0, onFelt: false };
  /** The card's slide on the felt (dealt, settling on a zone): from, to, time. */
  const cardSlide = { fx: 0, fz: 0, fyaw: 0, tx: 0, tz: 0, tyaw: 0, t: 1, duration: 1 };

  // ---- The targets ---------------------------------------------------------------------------------------------
  const interactables: THREE.Object3D[] = [];
  const NAMES: Record<PokerTargetId, string> = {
    donner: "Nouvelle main",
    "mise-1": "Miser 1 jeton",
    "mise-2": "Miser 2 jetons",
    "mise-3": "Miser 3 jetons",
    crois: "Je te crois",
    bluff: "Je détecte un bluff",
    indice: "Demander un indice à Nova",
    mise: "Changer la mise",
    carte: "Déplacer la carte",
    jetons: "Déplacer les jetons",
  };
  const invisible = () => new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
  function target(id: PokerTargetId, geometry: THREE.BufferGeometry, holder: THREE.Object3D, x: number, y: number, z: number, piece?: PokerPiece) {
    const proxy = new THREE.Mesh(geometry, invisible());
    proxy.position.set(x, y, z);
    const t: Target = { kind: "casino-control", game: "poker", control: id, name: NAMES[id] };
    proxy.userData.target = t;
    if (piece) proxy.userData.piece = piece;
    holder.add(proxy);
    interactables.push(proxy);
    return proxy;
  }
  target("donner", new THREE.BoxGeometry(0.2, 0.16, 0.28), shoe, 0, 0.07, 0);
  target("mise", new THREE.BoxGeometry(0.12, 0.14, 0.22), table, POKER_STACK.x, TOP + 0.07, POKER_STACK.z + 0.04);
  for (const call of ["crois", "bluff"] as const) {
    const zone = POKER_ZONES[call];
    target(call, new THREE.BoxGeometry(zone.w, 0.03, zone.d), table, zone.x, TOP + 0.015, zone.z);
  }
  // The card's target stands higher than the zones' (it reaches 4.5 cm over the card, the zones 3 cm over the felt): a
  // card lying over a zone is taken wherever it is pressed, never answered.
  const cardProxy = target("carte", new THREE.BoxGeometry(POKER_CARD.w + 0.03, 0.05, POKER_CARD.d + 0.03).translate(0, 0.02, 0), cardLift, 0, 0, 0, "card");
  // The bet chips' target is as high as their pile (three chips at most), lower than the card's: where the card lies over
  // them, the card is taken.
  const chipsProxy = target("jetons", new THREE.BoxGeometry(0.1, 0.03, 0.1), table, 0, -50, 0, "chips");

  // ---- The glows: the zones, the shoe, the stack, the chips bet ---------------------------------------------------
  const zoneGlows = (["crois", "bluff"] as const).map((call) => {
    const zone = POKER_ZONES[call];
    const glow = new THREE.Mesh(outline(zone.w, zone.d, 0.012, 0.035), glowMaterial());
    glow.position.set(zone.x, TOP + 0.004, zone.z);
    glow.visible = false;
    table.add(glow);
    return { call, glow };
  });
  const ring = (r: number, x: number, z: number) => {
    const glow = new THREE.Mesh(new THREE.RingGeometry(r, r + 0.012, 48).rotateX(-Math.PI / 2), glowMaterial());
    glow.position.set(x, TOP + 0.004, z);
    glow.visible = false;
    table.add(glow);
    return glow;
  };
  const shoeGlow = ring(0.16, POKER_SHOE.x, POKER_SHOE.z);
  const stackGlow = ring(0.12, POKER_STACK.x, POKER_STACK.z + 0.04);
  const chipsGlow = ring(0.055, 0, 0);

  // ---- The screen behind the table ----------------------------------------------------------------------------------
  const screenMaterial = new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false, side: THREE.DoubleSide });
  const { screen } = POKER_TABLE;
  const screenPlane = new THREE.Mesh(new THREE.PlaneGeometry(screen.w, screen.h), screenMaterial);
  screenPlane.position.set(0, screen.y, screen.z);
  table.add(screenPlane);
  let shownKey = "";
  function showScreen(s: PokerScreen) {
    const key = JSON.stringify(s);
    if (key === shownKey) return;
    shownKey = key;
    screenMaterial.map?.dispose();
    screenMaterial.map = pokerScreenTexture(s, COLOUR);
    screenMaterial.needsUpdate = true;
  }
  // Neutral: a phone never plays the poker at this table, and a computer has not sat down yet (the bar says the keys).
  showScreen(pokerIdleScreen());

  // ---- The state ----------------------------------------------------------------------------------------------------
  let phase: PokerPhase = "aucune";
  let busy = false;
  let focus: PokerControlId | null = null;
  let hovered: PokerTargetId | null = null;
  /** How many chips are bet (they lie where `pile` stands: a zone's corner, or the bet's spot). */
  let bet = 1;
  /** The chips bet: where their pile stands (it follows the hand while held). */
  const pile: { x: number; z: number } = { x: POKER_BET_SPOT.x, z: POKER_BET_SPOT.z };
  /** The piece in hand: which, the offset from the pointer to its middle, and how far it is lifted (0 to 1). */
  let holding: PokerPiece | null = null;
  const offset = { x: 0, z: 0 };
  /** Where the piece in hand was taken (its middle): a cancelled drag puts it back there. */
  const origin = { x: 0, z: 0 };
  /** A bet asked while the chips are in hand: applied once they are put down. */
  let wantBet: number | null = null;
  let liftNow = 0;
  /** The zone under the piece held, lit. */
  let under: PokerCall | null = null;
  /** An answer's motion: the card's way to its zone, its turn, then the chips; `t` in seconds. */
  type Flight = { t: number; toZone: number; flipAt: number; payAt: number; end: number; won: boolean; incoming: number };
  let flight: Flight | null = null;
  /** Scratch objects for the pointer's conversions and the felt's plane: nothing is allocated while dragging. */
  const scratch = new THREE.Vector3();
  const plane = new THREE.Plane();
  const up = new THREE.Vector3();

  // ---- Placing ------------------------------------------------------------------------------------------------------
  function placeCard() {
    cardRoot.visible = card.onFelt || cardSlide.t < cardSlide.duration;
    cardRoot.position.set(card.x, CARD_Y, card.z);
    cardRoot.rotation.y = card.yaw;
    cardLift.position.y = card.lift;
    cardLift.rotation.x = card.tilt;
    // Held, it grows with its tilt (brought up to the eyes); at rest it is its own size.
    cardLift.scale.setScalar(1 + (POKER_HOLD.cardGrow - 1) * (card.tilt / POKER_HOLD.cardTilt));
    cardFlip.rotation.z = card.flip;
    // Its target is on the table only while the card lies on the felt.
    cardProxy.position.y = card.onFelt ? 0 : -50;
  }
  function placeChip(chip: THREE.Object3D, s: Slide) {
    const u = s.duration > 0 ? Math.min(1, s.t / s.duration) : 1;
    const e = smooth(u);
    chip.position.set(s.fx + (s.tx - s.fx) * e, s.fy + (s.ty - s.fy) * e + Math.sin(u * Math.PI) * s.arc, s.fz + (s.tz - s.fz) * e);
    if (u >= 1 && s.hide) chip.visible = false;
  }
  function slideChip(chip: THREE.Object3D, s: Slide, x: number, y: number, z: number, duration: number, arc: number, hide = false) {
    s.fx = chip.position.x;
    s.fy = chip.position.y;
    s.fz = chip.position.z;
    s.tx = x;
    s.ty = y;
    s.tz = z;
    s.t = 0;
    s.duration = options.reduced ? 0 : duration;
    s.arc = arc;
    s.hide = hide;
    chip.visible = true;
    placeChip(chip, s);
  }
  /** The pile's target and its glow, where the pile stands (off the table when nothing is bet). */
  function placePileTarget() {
    const has = bet > 0 && phase === "annonce";
    chipsProxy.position.set(pile.x, has ? TOP + 0.015 : -50, pile.z);
    chipsGlow.position.set(pile.x, TOP + 0.004, pile.z);
  }
  /** Each bet chip to its place: the first `bet` on the pile, the others back on the stack. */
  function arrangeBet(duration: number) {
    for (let i = 0; i < MOVABLE; i += 1) {
      // A chip lost to the house comes back from the stack, not from the house.
      if (!bets[i].visible) bets[i].position.set(POKER_STACK.x, chipY(stackLevel(i)), POKER_STACK.z);
      if (i < bet && phase === "annonce") slideChip(bets[i], betSlides[i], pile.x + i * 0.002, chipY(i), pile.z - i * 0.0015, duration, 0.03);
      else slideChip(bets[i], betSlides[i], POKER_STACK.x, chipY(stackLevel(i)), POKER_STACK.z, duration, 0.03);
    }
    placePileTarget();
  }
  /** The pile, all at once at (x, z), lifted by `lift` (while held). */
  function setPile(x: number, z: number, lift: number) {
    pile.x = x;
    pile.z = z;
    for (let i = 0; i < Math.min(bet, MOVABLE); i += 1) {
      const s = betSlides[i];
      s.t = s.duration = 0;
      bets[i].position.set(x + i * 0.002, chipY(i) + lift, z - i * 0.0015);
    }
    placePileTarget();
  }
  function resetGains() {
    for (let i = 0; i < MOVABLE; i += 1) {
      gains[i].visible = false;
      gainSlides[i].t = gainSlides[i].duration = 1;
      gains[i].position.set(POKER_HOUSE.x, chipY(0), POKER_HOUSE.z);
    }
  }
  resetGains();

  /** The glows: what is pointed at or focused, when it can be used, and the zone under a piece dragged. */
  function light() {
    const open = !busy && !flight;
    const announce = open && phase === "annonce";
    const is = (id: PokerTargetId) => hovered === id || focus === id;
    for (const { call, glow } of zoneGlows) glow.visible = under === call || (holding === null && announce && is(call));
    shoeGlow.visible = open && phase !== "annonce" && is("donner");
    stackGlow.visible = announce && (is("mise") || is("mise-1") || is("mise-2") || is("mise-3"));
    cardGlow.visible = holding === "card" || (announce && holding === null && hovered === "carte");
    chipsGlow.visible = holding === "chips" || (announce && holding === null && hovered === "jetons" && bet > 0);
  }

  // ---- The card's moves ----------------------------------------------------------------------------------------
  function slideCard(x: number, z: number, yaw: number, duration: number) {
    cardSlide.fx = card.x;
    cardSlide.fz = card.z;
    cardSlide.fyaw = card.yaw;
    cardSlide.tx = x;
    cardSlide.tz = z;
    cardSlide.tyaw = yaw;
    cardSlide.t = 0;
    cardSlide.duration = options.reduced ? 0 : duration;
    stepCard(0);
  }
  /** Moves the card's slide on by `dt` (0: places it where its slide stands). */
  function stepCard(dt: number) {
    cardSlide.t = Math.min(cardSlide.duration, cardSlide.t + dt);
    const e = cardSlide.duration > 0 ? smooth(cardSlide.t / cardSlide.duration) : 1;
    card.x = cardSlide.fx + (cardSlide.tx - cardSlide.fx) * e;
    card.z = cardSlide.fz + (cardSlide.tz - cardSlide.fz) * e;
    card.yaw = cardSlide.fyaw + (cardSlide.tyaw - cardSlide.fyaw) * e;
  }
  /** The middle of a zone: where the card answering it lies. */
  const zoneMiddle = (call: PokerCall | null) => (call ? { x: POKER_ZONES[call].x, z: POKER_ZONES[call].z } : { x: POKER_DEAL_SPOT.x, z: POKER_DEAL_SPOT.z });

  /** A bet asked while the chips were in hand, now that they are down: the chips slide to it. */
  function applyWantedBet() {
    if (wantBet === null) return;
    bet = wantBet;
    wantBet = null;
    arrangeBet(POKER_TIMES.chips);
  }
  /** Puts the piece held down where it is, flat, without telling anyone (a command took the table). */
  function drop() {
    if (!holding) return;
    holding = null;
    under = null;
    liftNow = 0;
    card.lift = 0;
    card.tilt = 0;
    placeCard();
    setPile(pile.x, pile.z, 0);
    applyWantedBet();
    light();
  }
  /** Puts the piece held back where it was taken, without telling anyone. */
  function cancel() {
    const piece = holding;
    if (!piece) return false;
    holding = null;
    under = null;
    liftNow = 0;
    if (piece === "card") {
      card.lift = 0;
      card.tilt = 0;
      slideCard(origin.x, origin.z, 0, POKER_TIMES.settle);
      placeCard();
    } else {
      setPile(pile.x, pile.z, 0);
      pile.x = origin.x;
      pile.z = origin.z;
      arrangeBet(POKER_TIMES.settle);
    }
    applyWantedBet();
    light();
    return true;
  }

  // ---- The answer ----------------------------------------------------------------------------------------------
  function flightPose(f: Flight) {
    const t = f.t;
    // The card's turn over, lifting a little as it turns.
    const u = f.flipAt >= f.payAt ? 1 : Math.min(1, Math.max(0, (t - f.flipAt) / (f.payAt - f.flipAt)));
    card.flip = Math.PI * smooth(u);
    card.lift = Math.sin(u * Math.PI) * 0.05;
  }
  function land() {
    const f = flight;
    if (!f) return;
    f.t = f.end;
    for (let i = 0; i < MOVABLE; i += 1) {
      betSlides[i].t = betSlides[i].duration;
      placeChip(bets[i], betSlides[i]);
      gainSlides[i].t = gainSlides[i].duration;
      placeChip(gains[i], gainSlides[i]);
    }
    cardSlide.t = cardSlide.duration;
    stepCard(0);
    flightPose(f);
    card.lift = 0;
    flight = null;
    placeCard();
    placePileTarget();
    light();
    api.onLanded();
  }
  /** The chips' part of the answer, started at `payAt`: lost to the house, or back to the stack with the gain. */
  function pay(f: Flight) {
    const duration = POKER_TIMES.pay;
    for (let i = 0; i < MOVABLE; i += 1) {
      if (!bets[i].visible || i >= bet) continue;
      if (f.won) slideChip(bets[i], betSlides[i], POKER_STACK.x, chipY(stackLevel(i)), POKER_STACK.z, duration, 0.05);
      else slideChip(bets[i], betSlides[i], POKER_HOUSE.x + (i - 1) * 0.07, chipY(12), POKER_HOUSE.z, duration, 0.08, true);
    }
    for (let i = 0; i < f.incoming; i += 1) {
      gains[i].position.set(POKER_HOUSE.x + (i - 1) * 0.07, chipY(10), POKER_HOUSE.z);
      slideChip(gains[i], gainSlides[i], POKER_STACK.x, chipY(STACK_BASE + MOVABLE + i), POKER_STACK.z, duration, 0.1);
    }
  }
  function answer(call: PokerCall, face: PokerCardFace, right: boolean, gain: number) {
    drop();
    paint("b", face);
    phase = "revele";
    const goal = zoneMiddle(call);
    const away = Math.hypot(card.x - goal.x, card.z - goal.z) > 0.005 || Math.abs(card.yaw) > 0.001;
    const toZone = away ? POKER_TIMES.toZone : 0;
    const f: Flight = { t: 0, toZone, flipAt: toZone, payAt: toZone + POKER_TIMES.flip, end: toZone + POKER_TIMES.flip + POKER_TIMES.pay, won: right, incoming: Math.max(0, Math.min(MOVABLE, Math.round(gain))) };
    flight = f;
    if (away) slideCard(goal.x, goal.z, 0, toZone);
    // The bet goes with the answer: its chips slide onto the zone chosen (in its corner) while the card goes there and
    // turns; they are paid from there.
    const spot = pokerChipSpot(call);
    pile.x = spot.x;
    pile.z = spot.z;
    for (let i = 0; i < Math.min(bet, MOVABLE); i += 1) {
      if (bets[i].visible) slideChip(bets[i], betSlides[i], spot.x + i * 0.002, chipY(i), spot.z - i * 0.0015, POKER_TIMES.toZone, 0.03);
    }
    placePileTarget();
    light();
    if (options.reduced) {
      pay(f);
      land();
    }
  }

  // ---- The commands --------------------------------------------------------------------------------------------
  function deal(face: PokerCardFace) {
    drop();
    phase = "annonce";
    paint("a", face);
    paint("b", "back");
    card.flip = 0;
    card.lift = 0;
    card.tilt = 0;
    card.onFelt = true;
    // From the shoe's mouth to the dealing spot, turning to face the visitor.
    card.x = SHOE_MOUTH.x;
    card.z = SHOE_MOUTH.z;
    card.yaw = SHOE_YAW;
    slideCard(POKER_DEAL_SPOT.x, POKER_DEAL_SPOT.z, 0, POKER_TIMES.deal);
    resetGains();
    pile.x = POKER_BET_SPOT.x;
    pile.z = POKER_BET_SPOT.z;
    arrangeBet(POKER_TIMES.chips);
    placeCard();
    light();
  }
  function rest(face: PokerCardFace | null, chips: number, call: PokerCall | null) {
    drop();
    resetGains();
    bet = Math.max(0, Math.min(MOVABLE, Math.round(chips)));
    pile.x = POKER_BET_SPOT.x;
    pile.z = POKER_BET_SPOT.z;
    cardSlide.t = cardSlide.duration = 0;
    card.lift = card.tilt = 0;
    if (!face) {
      phase = "aucune";
      card.onFelt = false;
      card.x = SHOE_MOUTH.x;
      card.z = SHOE_MOUTH.z;
      card.yaw = SHOE_YAW;
      card.flip = 0;
    } else if (face.year === null || face.kind === null) {
      phase = "annonce";
      paint("a", face);
      paint("b", "back");
      card.onFelt = true;
      card.x = POKER_DEAL_SPOT.x;
      card.z = POKER_DEAL_SPOT.z;
      card.yaw = 0;
      card.flip = 0;
    } else {
      phase = "revele";
      paint("a", { ...face, year: null, kind: null });
      paint("b", face);
      const goal = zoneMiddle(call);
      card.onFelt = true;
      card.x = goal.x;
      card.z = goal.z;
      card.yaw = 0;
      card.flip = Math.PI;
    }
    cardSlide.fx = cardSlide.tx = card.x;
    cardSlide.fz = cardSlide.tz = card.z;
    cardSlide.fyaw = cardSlide.tyaw = card.yaw;
    arrangeBet(0); // at once
    placeCard();
    light();
  }

  function stop() {
    drop();
    if (flight) {
      if (flight.t < flight.payAt) pay(flight);
      land();
      return;
    }
    cardSlide.t = cardSlide.duration;
    stepCard(0);
    placeCard();
    for (let i = 0; i < MOVABLE; i += 1) {
      betSlides[i].t = betSlides[i].duration;
      placeChip(bets[i], betSlides[i]);
    }
  }

  /** The point `at` (world) in the table's frame, written into `scratch`. */
  function local(at: THREE.Vector3) {
    table.updateWorldMatrix(true, false);
    return table.worldToLocal(scratch.copy(at));
  }

  placeCard();
  arrangeBet(0);
  light();

  const api: PokerTable = {
    interactables,
    onLanded: options.onLanded ?? (() => {}),
    command(c) {
      switch (c.type) {
        case "deal":
          if (!flight) deal(c.face);
          return;
        case "bet":
          if (flight) return;
          // The chips in hand: the bet is applied once they are put down.
          if (holding === "chips") {
            wantBet = Math.max(0, Math.min(MOVABLE, Math.round(c.bet)));
            return;
          }
          bet = Math.max(0, Math.min(MOVABLE, Math.round(c.bet)));
          arrangeBet(POKER_TIMES.chips);
          light();
          return;
        case "answer":
          if (!flight && phase === "annonce" && card.onFelt) answer(c.call, c.face, c.right, c.gain);
          return;
        case "rest":
          if (!flight) rest(c.face, c.bet, c.call);
          return;
        case "set":
          busy = c.busy;
          focus = c.focus;
          if (busy) drop();
          light();
          return;
        case "screen":
          showScreen(c.screen);
          return;
      }
    },
    hover(id) {
      hovered = id;
      light();
    },
    stop,
    landed: () => flight === null,
    grab(piece, at) {
      if (holding || flight || busy || phase !== "annonce") return false;
      const p = local(at);
      if (piece === "card") {
        if (!card.onFelt || cardSlide.t < cardSlide.duration) return false;
        offset.x = card.x - p.x;
        offset.z = card.z - p.z;
        origin.x = card.x;
        origin.z = card.z;
      } else {
        if (bet <= 0 || betSlides.some((s, i) => i < bet && s.t < s.duration)) return false;
        offset.x = pile.x - p.x;
        offset.z = pile.z - p.z;
        origin.x = pile.x;
        origin.z = pile.z;
      }
      holding = piece;
      liftNow = options.reduced ? 1 : 0;
      under = null;
      light();
      return true;
    },
    dragTo(at) {
      if (!holding) return;
      const p = local(at);
      const want = { x: p.x + offset.x, z: p.z + offset.z };
      // The card keeps clear of the shoe, the rack and the stack; the chips only keep to the felt.
      const to = holding === "card" ? pokerCardMove(card, want) : clampToFelt(want.x, want.z, CHIPS_MARGIN);
      const zone = zoneAt(to.x, to.z);
      if (holding === "card") {
        card.x = to.x;
        card.z = to.z;
        cardSlide.fx = cardSlide.tx = to.x;
        cardSlide.fz = cardSlide.tz = to.z;
        placeCard();
      } else {
        setPile(to.x, to.z, POKER_HOLD.chipsLift * smooth(liftNow));
      }
      if (zone !== under) {
        under = zone;
        light();
      }
    },
    release() {
      const piece = holding;
      if (!piece) return null;
      const zone = piece === "card" ? zoneAt(card.x, card.z) : zoneAt(pile.x, pile.z);
      holding = null;
      under = null;
      liftNow = 0;
      if (piece === "card") {
        card.lift = 0;
        card.tilt = 0;
        // On a zone, it comes to rest on its middle; elsewhere, where it was dropped.
        const goal = zone ? zoneMiddle(zone) : { x: card.x, z: card.z };
        slideCard(goal.x, goal.z, 0, POKER_TIMES.settle);
        placeCard();
      } else {
        const spot = pokerChipSpot(zone);
        setPile(pile.x, pile.z, 0);
        pile.x = spot.x;
        pile.z = spot.z;
        if (wantBet !== null) {
          bet = wantBet;
          wantBet = null;
        }
        arrangeBet(POKER_TIMES.settle);
      }
      light();
      return { piece, zone };
    },
    cancel,
    feltPlane() {
      table.updateWorldMatrix(true, false);
      up.set(0, 1, 0).transformDirection(table.matrixWorld);
      return plane.setFromNormalAndCoplanarPoint(up, table.localToWorld(scratch.set(0, TOP, 0)));
    },
    held: () => holding,
    tick(dt) {
      // The piece held lifts (the card tilting its face to the visitor); then it settles.
      if (holding && liftNow < 1) {
        liftNow = options.reduced ? 1 : Math.min(1, liftNow + dt / POKER_TIMES.lift);
        if (holding === "card") {
          card.lift = POKER_HOLD.cardLift * smooth(liftNow);
          card.tilt = POKER_HOLD.cardTilt * smooth(liftNow);
          placeCard();
        } else {
          setPile(pile.x, pile.z, POKER_HOLD.chipsLift * smooth(liftNow));
        }
      }
      if (cardSlide.t < cardSlide.duration) {
        stepCard(dt);
        placeCard();
      }
      for (let i = 0; i < MOVABLE; i += 1) {
        const s = betSlides[i];
        if (s.t < s.duration) {
          s.t = Math.min(s.duration, s.t + dt);
          placeChip(bets[i], s);
        }
        const g = gainSlides[i];
        if (g.t < g.duration) {
          g.t = Math.min(g.duration, g.t + dt);
          placeChip(gains[i], g);
        }
      }
      const f = flight;
      if (!f) return;
      const before = f.t;
      f.t += dt;
      if (before < f.payAt && f.t >= f.payAt) pay(f);
      if (f.t >= f.end) {
        land();
        return;
      }
      flightPose(f);
      placeCard();
    },
  };
  return api;
}
