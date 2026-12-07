// « Casino des Souvenirs — 2046 » in the 3D visit, behind its door on the balcony (docs/CASINO_CHALLENGE_SPEC.md,
// docs/MUSEUM_SPEC.md §14.3). Neon circuits on the ceiling, violet, cyan and gold spotlights on a glossy dark floor,
// columns ringed with light, the casino's sign on the far wall and a welcome screen over the entrance. On a
// central stage, the « Roue des Connaissances »: one sector per room of the museum; beside it floats the card
// dealt, flown in from Nova's hand, and Nova, the AI guide, stands as a hologram (nova.ts). Around them, one
// station per game, each under its floating screen: the Poker des Souvenirs, the Dés du Futur, the Roulette
// Souvenir, the Jackpot Souvenir and the collection case, whose cards light up as the visitor wins them. A golden
// die waits at the foot of a column. Coming near a station lights its ring and its screen; E brings the camera
// close and the page opens its panel (CasinoPanel.tsx). The page tells the room what to show (`show`).

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { copies } from "./kit";
import { signTexture } from "./textures";
import type { QuestSubject } from "./quest-world";
import { buildNova } from "./nova";
import { buildCasinoDecor } from "./casino-decor";
import { CASINO_TILE, casinoMaterials, repeated } from "./casino-materials";
import { casinoCardTexture, casinoScreenTexture, casinoSignTexture, glowTexture, novaBubbleTexture, wheelTexture } from "./textures";
import type { Look } from "./world";
import { newWalker, shortLine, stepNova } from "../_lib/nova-walk";
import type { Target } from "./world";
import { casinoLayout } from "../_lib/casino-layout";
import { DICE_SCREEN_AT, buildDiceTable, type DiceTable } from "./casino-dice-table";
import { ROULETTE_SCREEN_AT, ROULETTE_TABLE_BOX, ROULETTE_WHEEL_AT, buildRouletteTable, type RouletteTable } from "./casino-roulette-table";
import { JACKPOT_SCALE, JACKPOT_STANDS, buildJackpotTable, type JackpotTable } from "./casino-jackpot-table";
import { buildPokerTable, type PokerTable } from "./casino-poker-table";
import { POKER_TABLE } from "../_lib/casino-poker";
import type { TableGame } from "../_lib/casino-tables";
import type { ReelId } from "../_lib/casino-jackpot";
import { CASINO_OBJECTS, WHEEL, sectorOf, spinDuration, spinEase, spinTarget, stopAngle, type CasinoObject, type CasinoView } from "../_lib/casino";

export type CasinoRoom = {
  interactables: THREE.Object3D[];
  /** Where the camera goes: `casino:roue` (the wheel and the card beside it), `casino:nova`, `casino:poker`… */
  subjects: QuestSubject[];
  colliders: { x0: number; x1: number; z0: number; z1: number }[];
  /** What the page says the room shows: the wheel's stop, the card dealt, the collection, the golden die. */
  show(view: CasinoView): void;
  /** The station the visitor stands near, lit up; null for none. */
  highlight(id: CasinoObject | null): void;
  /** `look`: where the visitor stands and what they examine; Nova walks around them. */
  tick(time: number, dt: number, look?: Look): void;
  /** The dice table, played in the room (casino-dice-table.ts). */
  dice: DiceTable;
  /**
   * How the camera frames the dice table besides its own subject (`casino:des`, the view on a wide screen): `upright`,
   * the tray alone on a phone held upright (the bar takes the bottom of the view); `screen`, its big screen (`size` in
   * metres) seen almost straight on, after a result on such a phone.
   */
  diceViews: {
    upright: { centre: THREE.Vector3; distance: number; elevation: number };
    screen: { centre: THREE.Vector3; elevation: number; size: { w: number; h: number } };
  };
  /** The roulette table, played in the room (casino-roulette-table.ts). */
  roulette: RouletteTable;
  /**
   * The same two framings as `diceViews`, for the roulette table (the table alone on a phone held upright, and its
   * screen), and `spin`: the wheel up close while the ball runs (`size`, in metres, is what the view takes in).
   */
  rouletteViews: {
    upright: { centre: THREE.Vector3; distance: number; elevation: number };
    screen: { centre: THREE.Vector3; elevation: number; size: { w: number; h: number } };
    spin: { centre: THREE.Vector3; elevation: number; size: { w: number; h: number } };
  };
  /** The slot machine, in the room (casino-jackpot-table.ts). */
  jackpot: JackpotTable;
  /**
   * The same framings for the slot machine: the machine alone on a phone held upright, its screen, and `pull`: the three
   * reels and the lever up close while they turn.
   */
  jackpotViews: {
    upright: { centre: THREE.Vector3; distance: number; elevation: number };
    screen: { centre: THREE.Vector3; elevation: number; size: { w: number; h: number } };
    pull: { centre: THREE.Vector3; elevation: number; size: { w: number; h: number } };
  };
  /** The poker table, in the room (casino-poker-table.ts); played on a computer only. */
  poker: PokerTable;
  /**
   * How the camera frames the poker table besides its own subject (`casino:poker`): its screen alone, and the felt from
   * above the visitor's rail (`size`, in metres, is what the view takes in).
   */
  pokerViews: {
    /**
     * Played at the table (a computer): the whole felt from above the visitor's rail with the whole screen behind it
     * (Nova's statement, then the verdict), so that the card and the chips can be moved while the screen reads.
     */
    play: { centre: THREE.Vector3; elevation: number; distance: number };
    screen: { centre: THREE.Vector3; elevation: number; size: { w: number; h: number } };
    felt: { centre: THREE.Vector3; elevation: number; size: { w: number; h: number } };
  };
  /** Told when a throw or a spin on a table has landed; the engine sets it. */
  onTableLanded: (game: TableGame) => void;
};

const NB = " ";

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

function proxy(parent: THREE.Object3D, size: [number, number, number], at: [number, number, number], target: Target) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
  m.position.set(...at);
  m.userData.target = target;
  parent.add(m);
  return m;
}

const rand = (i: number) => {
  const x = Math.sin(i * 12.9898 + 4.1) * 43758.5453;
  return x - Math.floor(x);
};

const glow = (color: number, opacity = 1) =>
  new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, toneMapped: false, depthWrite: opacity === 1, blending: opacity < 1 ? THREE.AdditiveBlending : THREE.NormalBlending });

/**
 * The floor, the walls and the ceiling the room builder (gallery-rooms.ts) puts around the casino, `w` by `d`, `high`
 * high: the star carpet on the floor, the plum damask on the walls. Each face of the room's box has its own copy of the
 * material, repeated to its own size, so the pattern keeps the same size on the long walls and the end walls (about
 * 1.5 m) and on the floor (about 1.2 m, a whole number of tiles across so a star lies under the aisle).
 */
export function casinoShell(highQuality: boolean, w: number, d: number, high: number) {
  const m = casinoMaterials(highQuality);
  const tiles = (metres: number, tile: number) => Math.max(1, Math.round(metres / tile));
  const [fabricW, fabricH] = CASINO_TILE.fabric;
  const [carpetW, carpetD] = CASINO_TILE.carpet;
  const up = tiles(high, fabricH);
  const ends = repeated(m.fabric, tiles(w, fabricW), up);
  return {
    walls: repeated(m.fabric, tiles(d, fabricW), up),
    far: ends,
    near: ends,
    // Odd across: the middle of a tile, with its star, lies on the aisle (x = 0).
    floor: repeated(m.carpet, tiles(w, carpetW) | 1, tiles(d, carpetD)),
    // A deep night blue between the coffers (casino-decor.ts).
    ceiling: std(0x0c1024, 1),
    ambient: [0x7a6aa8, 0x07050c, highQuality ? 0.3 : 0.55] as [number, number, number],
  };
}

/**
 * The objects of the casino, for a room `w` wide, `d` deep and `high` high, entered from z = 0. `strips`: what the slot
 * machine's reels carry (reelStrips, from the casino's deck: the museum's cards).
 */
export function buildCasinoRoom(
  group: THREE.Group,
  w: number,
  d: number,
  high: number,
  reducedMotion: boolean,
  highQuality: boolean,
  strips: Readonly<Record<ReelId, readonly string[]>>,
): CasinoRoom {
  const interactables: THREE.Object3D[] = [];
  const subjects: QuestSubject[] = [];
  // Every object's place, as shares of the room's size (casino-layout.ts): a bigger room spreads them out.
  const L = casinoLayout(w, d);
  const target = (id: CasinoObject): Target => ({ kind: "casino", id, ...CASINO_OBJECTS[id] });
  const subject = (id: CasinoObject, centre: [number, number, number], distance: number, facing: number, elevation: number, reach: number) =>
    subjects.push({
      id: `casino:${id}`,
      centre: new THREE.Vector3(...centre),
      distance,
      elevation,
      facing,
      range: { min: distance * 0.7, max: distance * 1.4, low: -0.15, high: 0.7, reach },
    });

  // ---- The ceiling's neon circuits and the strips along the walls --------------------------------------
  const circuit: number[] = [];
  const gold: number[] = [];
  for (let i = 0; i < 26; i += 1) {
    // A trace: straight, then a 45° bend, then straight again, like on a circuit board.
    let x = (rand(i) - 0.5) * (w - 0.6);
    let z = -0.6 - rand(i + 40) * (d - 1.2);
    const out = i % 5 === 0 ? gold : circuit;
    const along = rand(i + 80) < 0.5;
    const len = 0.6 + rand(i + 120) * 1.6;
    const sign = rand(i + 160) < 0.5 ? -1 : 1;
    const points: [number, number][] = [[x, z]];
    if (along) x += sign * len;
    else z += sign * len;
    points.push([x, z]);
    x += 0.4 * sign;
    z += 0.4 * (along ? 1 : sign);
    points.push([x, z]);
    if (along) x += sign * len * 0.6;
    else z += sign * len * 0.6;
    points.push([x, z]);
    for (let k = 0; k < points.length - 1; k += 1) {
      const clampX = (v: number) => Math.max(-w / 2 + 0.2, Math.min(w / 2 - 0.2, v));
      const clampZ = (v: number) => Math.max(-d + 0.2, Math.min(-0.3, v));
      out.push(clampX(points[k][0]), high - 0.02, clampZ(points[k][1]), clampX(points[k + 1][0]), high - 0.02, clampZ(points[k + 1][1]));
    }
  }
  const lines = (positions: number[], color: number) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    const segments = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color, toneMapped: false }));
    group.add(segments);
    return segments;
  };
  const traces = lines(circuit, 0x8b5cf6);
  lines(gold, 0xf5d27a);
  // Pads at the ends of some traces.
  copies(group, new THREE.CircleGeometry(0.04, 10), glow(0x22d3ee), 22, (i, o) => {
    o.position.set(circuit[i * 6] ?? 0, high - 0.025, circuit[i * 6 + 2] ?? -2);
    o.rotation.x = Math.PI / 2;
  });
  const strip = glow(0x22d3ee);
  for (const side of [-1, 1]) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.03, d - 0.6), strip);
    band.position.set(side * (w / 2 - 0.02), 2.95, -d / 2);
    group.add(band);
    const low = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, d - 0.6), glow(0x8b5cf6));
    low.position.set(side * (w / 2 - 0.02), 0.12, -d / 2);
    group.add(low);
  }

  // ---- The sign on the far wall --------------------------------------------------------------------------
  // Sized for the hall: in the 20 m room it is twice as big, so it still reads from the door.
  const signScale = Math.min(2, w / 9.7);
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(4.5 * signScale, 1.5 * signScale),
    new THREE.MeshBasicMaterial({
      map: casinoSignTexture("LE CASINO DES SOUVENIRS — 2046", "Jouez, découvrez et explorez les souvenirs de demain.", `Jetons virtuels${NB}: aucun argent réel.`),
      transparent: true,
      toneMapped: false,
    }),
  );
  // High on the far wall, above the wheel as seen from the door.
  sign.position.set(0.4, Math.min(high - 0.8, 6.2), -d + 0.03);
  group.add(sign);

  // ---- The stage and the « Roue des Connaissances » ------------------------------------------------------
  const stage = L.stage;
  mesh(group, new THREE.CylinderGeometry(stage.r, stage.r + 0.08, 0.22, 64), std(0x15101f, 0.3, 0.5), stage.x, 0.11, stage.z);
  const stageRing = new THREE.Mesh(new THREE.TorusGeometry(stage.r + 0.02, 0.018, 8, 96), glow(0xf5d27a));
  stageRing.rotation.x = Math.PI / 2;
  stageRing.position.set(stage.x, 0.22, stage.z);
  group.add(stageRing);

  const hub = new THREE.Vector3(0, 1.75, stage.z - 0.15);
  const R = 1.1;
  const frame = std(0x2a1f10, 0.35, 0.8);
  const brass = std(0xd9a93a, 0.3, 0.9);
  mesh(group, new THREE.BoxGeometry(0.22, hub.y - 0.22, 0.22), frame, hub.x, (hub.y + 0.22) / 2, hub.z - 0.12);
  mesh(group, new THREE.CylinderGeometry(R + 0.12, R + 0.12, 0.12, 72), frame, hub.x, hub.y, hub.z - 0.08).rotation.x = Math.PI / 2;
  const rim = mesh(group, new THREE.TorusGeometry(R + 0.06, 0.05, 12, 96), brass, hub.x, hub.y, hub.z);
  rim.castShadow = false;
  const wheel = new THREE.Mesh(
    new THREE.CircleGeometry(R, 96),
    new THREE.MeshStandardMaterial({ map: wheelTexture(WHEEL), roughness: 0.35, metalness: 0.1, emissive: 0xffffff, emissiveIntensity: 0.35 }),
  );
  wheel.material.emissiveMap = wheel.material.map;
  wheel.position.copy(hub).setZ(hub.z + 0.005);
  group.add(wheel);
  // The pointer at the top: a gold tooth pointing down at the sector chosen.
  const pointer = mesh(group, new THREE.ConeGeometry(0.09, 0.26, 4), brass, hub.x, hub.y + R + 0.1, hub.z + 0.06);
  pointer.rotation.z = Math.PI;
  // Bulbs around the frame: they chase while the wheel turns, and glow still otherwise.
  const BULBS = 30;
  const bulbOn = glow(0xfff3c4);
  const bulbOff = glow(0x8a6a2a);
  const bulbs = Array.from({ length: BULBS }, (_, i) => {
    const a = (i / BULBS) * Math.PI * 2;
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), bulbOn);
    b.position.set(hub.x + Math.sin(a) * (R + 0.17), hub.y + Math.cos(a) * (R + 0.17), hub.z - 0.01);
    group.add(b);
    return b;
  });
  interactables.push(proxy(group, [2.6, 2.7, 0.9], [hub.x, 1.45, hub.z + 0.2], target("roue")));
  const wheelRing = new THREE.Mesh(new THREE.RingGeometry(stage.r + 0.12, stage.r + 0.2, 96), glow(0xf5d27a, 0.25));
  wheelRing.rotation.x = -Math.PI / 2;
  wheelRing.position.set(stage.x, 0.012, stage.z);
  group.add(wheelRing);
  // The camera takes in the wheel and the card floating at its left.
  subject("roue", [-0.7, 1.6, hub.z], 4.8, 0, 0.06, 5.4);

  // ---- The card dealt, floating beside the wheel ----------------------------------------------------------
  const cardHome = new THREE.Vector3(-1.62, 1.5, stage.z + 0.3);
  const cardGroup = new THREE.Group();
  cardGroup.position.copy(cardHome);
  cardGroup.rotation.y = 0.35;
  cardGroup.visible = false;
  group.add(cardGroup);
  const flip = new THREE.Group();
  cardGroup.add(flip);
  const cardSize = [0.5, 0.75] as const;
  const back = new THREE.Mesh(new THREE.PlaneGeometry(...cardSize), new THREE.MeshBasicMaterial({ toneMapped: false }));
  back.position.z = 0.007;
  flip.add(back);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(...cardSize), new THREE.MeshBasicMaterial({ toneMapped: false }));
  face.rotation.y = Math.PI;
  face.position.z = -0.007;
  flip.add(face);
  // The card's thickness: a gold edge between its two faces.
  mesh(flip, new THREE.BoxGeometry(cardSize[0] + 0.03, cardSize[1] + 0.03, 0.012), std(0xd9a93a, 0.3, 0.8));
  const cardHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture("245,210,122"), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.5 }));
  cardHalo.scale.set(1.3, 1.5, 1);
  cardHalo.position.z = -0.05;
  cardGroup.add(cardHalo);

  // ---- Nova, the AI croupier: a hologram in a three-piece suit, on a ring of light (nova.ts) -------------
  const novaAt = new THREE.Vector3(L.posts[0].x, 0, L.posts[0].z);
  const novaFigure = buildNova(reducedMotion, highQuality);
  const nova = novaFigure.group;
  nova.position.copy(novaAt);
  nova.rotation.y = -0.6;
  group.add(nova);
  interactables.push(proxy(nova, [0.9, 2.1, 0.9], [0, 1.05, 0], target("nova")));
  subject("nova", [novaAt.x, 1.2, novaAt.z], 3, -0.6, 0.08, 4.2);
  /** Nova's camera subject: it follows Nova around the room (nova-walk.ts). */
  const novaSubject = subjects[subjects.length - 1];
  /** Where a card dealt starts from: Nova's open hand, wherever Nova stands. */
  const novaHand = new THREE.Vector3();
  let walker = newWalker(L.posts);
  // Its bubble: a short form of what it says now (the same line as in its panel).
  const bubble = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, toneMapped: false }));
  bubble.scale.set(1.9, 0.71, 1);
  bubble.visible = false;
  group.add(bubble);
  let bubbleText = "";
  // The beacon over the station Nova recommends: a soft column of light on its ring.
  const beacon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.7, 3.2, 32, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.14, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false }),
  );
  beacon.visible = false;
  group.add(beacon);
  const STATION_AT: Partial<Record<CasinoObject, { x: number; z: number }>> = {
    roue: stage,
    poker: L.poker,
    des: L.dice,
    roulette: L.roulette,
    jackpot: L.jackpot,
    collection: { x: L.caseAt.x - 0.55, z: L.caseAt.z },
    progression: { x: L.board.x + 0.65, z: L.board.z },
  };
  let recommended: { x: number; z: number } | null = null;

  // ---- The stations: one per game, each on a ring of light under its floating screen ---------------------
  type Station = { id: CasinoObject; ring: THREE.Mesh; screen: THREE.Mesh | null; base: number };
  const stations: Station[] = [];
  const centreOfRoom = { x: 0, z: -0.32 * d };
  /** The angle (0 = from +z) from which the camera looks at something at x, z: from the middle of the room. */
  const towardCentre = (x: number, z: number) => Math.atan2(centreOfRoom.x - x, centreOfRoom.z - z);
  const hall = casinoMaterials(highQuality);
  function station(id: CasinoObject, x: number, z: number, radius: number, colour: number, screen: { title: string; line: string; y: number; turn: number; offset?: [number, number] } | null) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(radius, radius + 0.06, 64), glow(colour, 0.35));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.012, z);
    group.add(ring);
    let plane: THREE.Mesh | null = null;
    if (screen) {
      plane = new THREE.Mesh(
        new THREE.PlaneGeometry(1.2, 0.6),
        new THREE.MeshBasicMaterial({
          map: casinoScreenTexture(screen.title, screen.line, `E${NB}: ${CASINO_OBJECTS[id].verb.toLowerCase()}`, `#${colour.toString(16).padStart(6, "0")}`),
          transparent: true,
          opacity: 0.8,
          toneMapped: false,
          side: THREE.DoubleSide,
        }),
      );
      plane.position.set(x + (screen.offset?.[0] ?? 0), screen.y, z + (screen.offset?.[1] ?? 0));
      plane.rotation.y = screen.turn;
      group.add(plane);
    }
    stations.push({ id, ring, screen: plane, base: screen?.y ?? 0 });
  }

  // The Poker des Souvenirs: a big oval table, turned to the middle of the room, its shoe, card and chips moved by hand
  // (casino-poker-table.ts). Where the round table stood; its footprint and its pool grew with it (casino-layout.ts).
  const poker = L.poker;
  const pokerTurn = L.pokerTurn;
  /** A point of the poker table's own frame (the visitor at +z), in the room. */
  const onPokerTable = (x: number, z: number) => ({ x: poker.x + x * Math.cos(pokerTurn) + z * Math.sin(pokerTurn), z: poker.z - x * Math.sin(pokerTurn) + z * Math.cos(pokerTurn) });
  const pokerTable = buildPokerTable(group, poker, pokerTurn, { reduced: reducedMotion, highQuality, onLanded: () => room.onTableLanded("poker") });
  interactables.push(...pokerTable.interactables);
  // The station's own targets: the table under its felt (the pieces and the zones lie on it, so at the table they are
  // pointed at first), and its screen.
  const pokerBody = proxy(group, [2 * POKER_TABLE.rx, POKER_TABLE.top - 0.04, 2 * POKER_TABLE.rz], [poker.x, (POKER_TABLE.top - 0.04) / 2, poker.z], target("poker"));
  pokerBody.rotation.y = pokerTurn;
  interactables.push(pokerBody);
  const pokerScreenAt = onPokerTable(0, POKER_TABLE.screen.z);
  const pokerScreenProxy = proxy(group, [POKER_TABLE.screen.w, POKER_TABLE.screen.h, 0.1], [pokerScreenAt.x, POKER_TABLE.screen.y, pokerScreenAt.z], target("poker"));
  pokerScreenProxy.rotation.y = pokerTurn;
  interactables.push(pokerScreenProxy);
  // The camera takes in the whole felt and the screen behind it, from the visitor's side.
  const pokerView = onPokerTable(0, -0.3);
  subject("poker", [pokerView.x, 1.25, pokerView.z], 3.0, pokerTurn, 0.42, 4.5);
  const pokerFelt = onPokerTable(0, 0.08);
  const pokerPlay = onPokerTable(0, -0.25);
  const pokerViews = {
    // At the table: the felt and the screen together, the screen's title clear of the page's header and the near rail
    // above the keys' reminder (checked at 1280 × 800) ...
    play: { centre: new THREE.Vector3(pokerPlay.x, 1.35, pokerPlay.z), elevation: 0.5, distance: 3.05 },
    // The screen alone, seen almost straight on ...
    screen: { centre: new THREE.Vector3(pokerScreenAt.x, POKER_TABLE.screen.y, pokerScreenAt.z), elevation: 0.05, size: { w: POKER_TABLE.screen.w, h: POKER_TABLE.screen.h } },
    // ... and the felt from above the visitor's rail, to read the card and move the pieces.
    felt: { centre: new THREE.Vector3(pokerFelt.x, POKER_TABLE.top, pokerFelt.z), elevation: 0.85, size: { w: 2.2, h: 1.25 } },
  };
  const pokerTitle = onPokerTable(0, POKER_TABLE.screen.z - 0.05);
  station("poker", poker.x, poker.z, 1.3, 0xf43f5e, {
    title: "Poker des Souvenirs",
    line: "Nova dit vrai, ou bluffe ?".replace(" ?", `${NB}?`),
    y: 2.75,
    turn: pokerTurn,
    offset: [pokerTitle.x - poker.x, pokerTitle.z - poker.z],
  });

  // The Dés du Futur: a real table, turned to the middle of the room, played where it stands (casino-dice-table.ts).
  const dice = L.dice;
  const diceTurn = towardCentre(dice.x, dice.z);
  /** A point of the dice table's own frame (the visitor at +z), in the room. */
  const onDiceTable = (x: number, z: number) => ({ x: dice.x + x * Math.cos(diceTurn) + z * Math.sin(diceTurn), z: dice.z - x * Math.sin(diceTurn) + z * Math.cos(diceTurn) });
  const diceTable = buildDiceTable(group, dice, diceTurn, { reduced: reducedMotion, highQuality, onLanded: () => room.onTableLanded("des") });
  interactables.push(...diceTable.interactables);
  // The station's own target covers the table behind its controls, so that at the table the controls are pointed at first.
  const diceBody = onDiceTable(0, -0.14);
  const diceProxy = proxy(group, [1.3, 1.3, 0.66], [diceBody.x, 0.65, diceBody.z], target("des"));
  diceProxy.rotation.y = diceTurn;
  interactables.push(diceProxy);
  // The camera takes in the tray and the whole big screen behind it, below the page's header (checked at 1280 × 800
  // and 1024 × 768); it may step back far enough to frame the whole screen on a phone (reach 4.5 m: the room is open).
  const diceView = onDiceTable(0, -0.2);
  subject("des", [diceView.x, 1.45, diceView.z], 2.7, diceTurn, 0.25, 4.5);
  // On a phone held upright: the tray alone, high in the view, above the bar's lesson and buttons ...
  const diceTray = onDiceTable(0, -0.12);
  // ... and after a result, its screen alone, seen almost straight on.
  const diceScreenAt = onDiceTable(0, DICE_SCREEN_AT.z);
  const diceViews = {
    upright: { centre: new THREE.Vector3(diceTray.x, 0.75, diceTray.z), distance: 2.3, elevation: 0.45 },
    screen: { centre: new THREE.Vector3(diceScreenAt.x, DICE_SCREEN_AT.y, diceScreenAt.z), elevation: 0.05, size: { w: DICE_SCREEN_AT.w, h: DICE_SCREEN_AT.h } },
  };
  // The station's small title screen floats above the big one.
  const diceTitle = onDiceTable(0, -0.6);
  station("des", dice.x, dice.z, 0.9, 0x22d3ee, {
    title: "Dés du Futur",
    line: "La théorie face au hasard observé",
    y: 2.65,
    turn: diceTurn,
    offset: [diceTitle.x - dice.x, diceTitle.z - dice.z],
  });

  // The Roulette Souvenir: a real table, played where it stands (casino-roulette-table.ts). It faces the entrance (turn
  // 0, the visitor at +z): turned to the middle of the room like the dice, its corner would come within 1.2 m of the
  // column behind it.
  const roulette = L.roulette;
  const rouletteTable = buildRouletteTable(group, roulette, 0, { reduced: reducedMotion, highQuality, onLanded: () => room.onTableLanded("roulette") });
  interactables.push(...rouletteTable.interactables);
  // The station's own targets: the table's body under its top (the controls lie on the top, so at the table they are
  // pointed at first), and its big screen.
  const rouletteBody = { w: ROULETTE_TABLE_BOX.x1 - ROULETTE_TABLE_BOX.x0, d: 0.98 };
  interactables.push(proxy(group, [rouletteBody.w, 0.84, rouletteBody.d], [roulette.x, 0.42, roulette.z], target("roulette")));
  interactables.push(proxy(group, [ROULETTE_SCREEN_AT.w, ROULETTE_SCREEN_AT.h, 0.1], [roulette.x, ROULETTE_SCREEN_AT.y, roulette.z + ROULETTE_SCREEN_AT.z], target("roulette")));
  // The camera takes in the wheel, the felt and the whole big screen behind them, between the page's header and the
  // table's bar (checked at 1280 × 800 and 1024 × 768).
  subject("roulette", [roulette.x, 1.4, roulette.z - 0.2], 3.0, 0, 0.28, 4.5);
  const rouletteViews = {
    // On a phone held upright: the whole table across the view (its felt and its wheel), high above the bar's words
    // and buttons (checked at 360 × 740) ...
    upright: { centre: new THREE.Vector3(roulette.x, 0.45, roulette.z), distance: 4.0, elevation: 0.75 },
    // ... and after a result, its screen alone, seen almost straight on.
    screen: {
      centre: new THREE.Vector3(roulette.x, ROULETTE_SCREEN_AT.y, roulette.z + ROULETTE_SCREEN_AT.z),
      elevation: 0.05,
      size: { w: ROULETTE_SCREEN_AT.w, h: ROULETTE_SCREEN_AT.h },
    },
    // While the ball runs: the wheel alone, seen from above its near rim so that the track and the pockets show
    // (about 560 px across at 1280 × 800, 290 px at 360 × 740); back to the table and its screen at the landing.
    spin: { centre: new THREE.Vector3(roulette.x + ROULETTE_WHEEL_AT.x, 0.95, roulette.z + ROULETTE_WHEEL_AT.z), elevation: 0.62, size: { w: 1.0, h: 1.15 } },
  };
  station("roulette", roulette.x, roulette.z, 1.05, 0x8b5cf6, { title: "Roulette Souvenir", line: "Choisissez une période", y: 2.65, turn: 0, offset: [0, ROULETTE_SCREEN_AT.z] });

  // The Jackpot Souvenir: a real slot machine where the decorative cabinet stood, facing the room (turn 0, the visitor at
  // +z), its screen floating above it, played where it stands (casino-jackpot-table.ts). It stands bigger than its model,
  // on a plinth: every place round it below is JACKPOT_STANDS's (room metres), never the model's own sizes.
  const jackpot = L.jackpot;
  const jackpotTable = buildJackpotTable(group, jackpot, 0, { reduced: reducedMotion, highQuality, strips, onLanded: () => room.onTableLanded("jackpot") });
  interactables.push(...jackpotTable.interactables);
  // The station's own targets: the cabinet behind its front (the lever and the front are the table's control, pointed at
  // first while it is played), across the machine's whole width so that the lever's ball answers a tap too, and the
  // screen above.
  const J = JACKPOT_STANDS;
  const cabinetDepth = 0.06 * JACKPOT_SCALE - J.box.z0;
  const machineWide = J.box.x1 - J.box.x0;
  interactables.push(proxy(group, [machineWide, J.box.high, cabinetDepth], [jackpot.x + (J.box.x0 + J.box.x1) / 2, J.box.high / 2, jackpot.z + J.box.z0 + cabinetDepth / 2], target("jackpot")));
  interactables.push(proxy(group, [J.screen.w, J.screen.h, 0.1], [jackpot.x, J.screen.y, jackpot.z + J.screen.z], target("jackpot")));
  /** The top edge of the screen, tilted. */
  const screenTop = J.screen.y + (J.screen.h / 2) * Math.cos(J.screen.tilt);
  // The camera comes close enough for the machine to read big (from its light to the plinth's foot about 500 px of 800,
  // at the inspect lens's 46°), the whole screen above it between the page's header and the machine's bar; the plinth's
  // foot goes under the bar (checked at 1280 × 800).
  subject("jackpot", [jackpot.x, screenTop / 2 + 0.16, jackpot.z], 4.6, 0, 0.12, 6);
  /** The middle of the reels, in the room. */
  const reelsAt = { x: jackpot.x + (J.reels[0].x + J.reels[2].x) / 2, y: J.reels[1].y, z: jackpot.z + J.at(0, 0, 0.1).z };
  const jackpotViews = {
    // On a phone held upright: the machine and its screen above it, seen almost straight on, between the page's header and
    // the bar's words and buttons (at 360 × 740: the machine where it was at the model's size, by projection) ...
    upright: { centre: new THREE.Vector3(jackpot.x, J.at(0, 0.96, 0).y, jackpot.z), distance: 4.1 * JACKPOT_SCALE, elevation: 0.15 },
    // ... and after a result, its screen alone, seen almost straight on.
    screen: {
      centre: new THREE.Vector3(jackpot.x, J.screen.y, jackpot.z + J.screen.z),
      elevation: 0.05,
      size: { w: J.screen.w, h: J.screen.h },
    },
    // While the reels turn: the three reels and the lever up close, seen a little from above, so that the impact reel's
    // two small lines read (from the reels' left edge to the lever's ball; checked at 1280 × 800 and 360 × 740).
    pull: { centre: new THREE.Vector3(reelsAt.x + 0.12 * JACKPOT_SCALE, reelsAt.y, reelsAt.z), elevation: 0.2, size: { w: 1.0 * JACKPOT_SCALE, h: 0.6 * JACKPOT_SCALE } },
  };
  // The station's title floats above the machine's own screen (0.6 m high, up to 1.12 times its size when lit), its ring
  // on the floor round the plinth.
  const ringRadius = Math.hypot(Math.max(-J.box.x0, J.box.x1), J.box.z1) + 0.05;
  station("jackpot", jackpot.x, jackpot.z, ringRadius, 0xf5b400, { title: "Jackpot Souvenir", line: "1 chance sur 5 : l’édition légendaire".replace(" :", `${NB}:`), y: screenTop + 0.05 + 0.3 * 1.12, turn: 0 });

  // The collection case, against the right wall: one small card per card of the casino, lit once won.
  const caseAt = L.caseAt;
  const vitrine = new THREE.Group();
  vitrine.position.set(caseAt.x, 0, caseAt.z);
  vitrine.rotation.y = -Math.PI / 2;
  group.add(vitrine);
  mesh(vitrine, new THREE.BoxGeometry(1.8, 0.9, 0.5), std(0x15101f, 0.4, 0.5), 0, 0.45, 0);
  mesh(vitrine, new THREE.BoxGeometry(1.8, 1.0, 0.06), std(0x15101f, 0.4, 0.5), 0, 1.4, -0.22);
  const pane = new THREE.Mesh(
    new THREE.BoxGeometry(1.8, 1.0, 0.02),
    new THREE.MeshStandardMaterial({ color: 0xbfe9ff, transparent: true, opacity: 0.12, roughness: 0.05, metalness: 0.1, depthWrite: false }),
  );
  pane.position.set(0, 1.4, 0.2);
  vitrine.add(pane);
  const SLOTS = 35;
  const slotGeometry = new THREE.PlaneGeometry(0.11, 0.16);
  const slotOff = new THREE.MeshBasicMaterial({ color: 0x2e335c, toneMapped: false });
  const slotOn = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, toneMapped: false });
  const slotGold = new THREE.MeshBasicMaterial({ color: 0xf5d27a, toneMapped: false });
  const slots = Array.from({ length: SLOTS }, (_, i) => {
    const col = i % 9;
    const row = Math.floor(i / 9);
    const slot = new THREE.Mesh(slotGeometry, slotOff);
    slot.position.set(-0.72 + col * 0.18, 1.72 - row * 0.21, -0.18);
    vitrine.add(slot);
    return slot;
  });
  const caseSign = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 0.3),
    new THREE.MeshBasicMaterial({ map: signTexture("Vitrine de collection", "Vos cartes du casino"), transparent: true, toneMapped: false }),
  );
  caseSign.position.set(0, 0.62, 0.252);
  vitrine.add(caseSign);
  interactables.push(proxy(group, [0.7, 2.0, 2.0], [caseAt.x - 0.05, 1.0, caseAt.z], target("collection")));
  subject("collection", [caseAt.x, 1.35, caseAt.z], 1.9, -Math.PI / 2, 0.05, 2.6);
  station("collection", caseAt.x - 0.55, caseAt.z, 0.4, 0xa5b4fc, null);

  // The progress board, a hologram on the left wall near the entrance (the dashboard, Dashboard.tsx).
  const board = L.board;
  interactables.push(proxy(group, [0.5, 1.3, 1.6], [board.x + 0.25, 1.9, board.z], target("progression")));
  subject("progression", [board.x, 1.9, board.z], 2.2, Math.PI / 2, 0.02, 3);
  station("progression", board.x + 0.65, board.z, 0.4, 0x67e8f9, {
    title: "Tableau de progression",
    line: "Votre niveau, vos cartes, vos succès",
    y: 1.9,
    turn: board.turn,
    offset: [-0.6, 0],
  });

  // Columns ringed with gold and a strip of light, two at the entrance and two halfway down the room.
  const columnMat = std(0x241a38, 0.4, 0.4);
  const columns: [number, number][] = L.columns.map((c) => [c.x, c.z]);
  for (const [cx, cz] of columns) {
    mesh(group, new THREE.CylinderGeometry(0.18, 0.18, high, 24), columnMat, cx, high / 2, cz);
    mesh(group, new THREE.CylinderGeometry(0.28, 0.3, 0.26, 24), columnMat, cx, 0.13, cz);
    for (const y of [0.32, high - 0.3]) mesh(group, new THREE.TorusGeometry(0.2, 0.025, 8, 32), brass, cx, y, cz).rotation.x = Math.PI / 2;
    const neon = new THREE.Mesh(new THREE.BoxGeometry(0.03, high - 0.9, 0.03), glow(0x22d3ee));
    neon.position.set(cx - Math.sign(cx) * 0.18, high / 2, cz);
    group.add(neon);
  }

  // The golden die, forgotten at the foot of the column on the left, halfway down: seven chips, once.
  const goldenDie = new THREE.Group();
  goldenDie.position.set(L.goldenDie.x, 0.3, L.goldenDie.z);
  goldenDie.rotation.set(0.2, 0.7, 0.1);
  group.add(goldenDie);
  mesh(goldenDie, new THREE.BoxGeometry(0.09, 0.09, 0.09), std(0xf5d27a, 0.2, 1, { emissive: 0x7a5200, emissiveIntensity: 0.5 }));
  const dieGlint = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture("245,210,122"), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.4 }));
  dieGlint.scale.set(0.35, 0.35, 1);
  goldenDie.add(dieGlint);
  const dieProxy = proxy(group, [0.5, 0.5, 0.5], [goldenDie.position.x, 0.3, goldenDie.position.z], target("de-dore"));
  interactables.push(dieProxy);
  subject("de-dore", [goldenDie.position.x, 0.3, goldenDie.position.z], 1.2, Math.PI / 2, 0.5, 2);

  // The entrance's welcome screen, floating over the way in.
  const welcome = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 1.2),
    new THREE.MeshBasicMaterial({
      map: casinoScreenTexture(
        "Bienvenue au Casino des Souvenirs",
        `Six jeux, une seule partie${NB}: la Roue, le Poker, les Dés, la Roulette, le Jackpot et la vitrine.`,
        `Jetons virtuels${NB}: aucun argent réel`,
        "#c026d3",
      ),
      transparent: true,
      opacity: 0.9,
      toneMapped: false,
    }),
  );
  welcome.position.set(0, 3.2, L.welcomeZ);
  group.add(welcome);

  // ---- A warm pool of light over each game table ---------------------------------------------------------
  // Each hangs from a brass pendant lamp, 3.2 m above the table, with a soft warm glow on the carpet round it (the Roue's
  // pool is the stage, lit by its own spotlights). On a computer with a standard screen, one warm spotlight per table,
  // aimed straight down, without shadows: four lights cost a laptop's integrated GPU about 4 ms a frame there. On a
  // high-density screen they cost twice the pixels (about 10 ms, measured), and a phone has no light to spare: there,
  // no light but a glow laid on the table's top too.
  const LAMP_Y = 4.15;
  const pools = L.tablePools.filter((p) => p.id !== "roue");
  /** Where each table's playing surface is, how high, and how wide its glow (the jackpot's is the floor round its plinth). */
  // The heights are each table's as built today (the dice's glow stays inside its 0.8 × 0.5 m tray, the roulette's inside
  // its 0.92 m deep top, centred under its lamp): a PR that rebuilds a table moves its entry here too. The pendants over
  // the roulette and the jackpot hang 2 cm from a ceiling beam.
  const surface = (p: (typeof pools)[number]) =>
    p.id === "des" ? { x: diceTray.x, z: diceTray.z, y: 0.862, r: 0.3 } : p.id === "poker" ? { x: p.x, z: p.z, y: POKER_TABLE.top + 0.003, r: 0.62 } : p.id === "roulette" ? { x: p.x, z: p.z, y: 0.845, r: 0.45 } : { x: p.x, z: p.z, y: 0.016, r: p.r };
  // The pendant lamps: a brass rod and shade, and the warm glass under it (two draw calls for all four).
  const rod = high - LAMP_Y - 0.11;
  const lampGeometry = mergeGeometries([
    new THREE.CylinderGeometry(0.012, 0.012, rod, 8).translate(0, 0.11 + rod / 2, 0),
    new THREE.CylinderGeometry(0.07, 0.3, 0.2, 28).translate(0, 0.01, 0),
  ]);
  const lampGlass = new THREE.CircleGeometry(0.27, 28).rotateX(Math.PI / 2).translate(0, -0.093, 0);
  const placeLamp = (i: number, o: THREE.Object3D) => {
    const at = surface(pools[i]);
    o.position.set(at.x, LAMP_Y, at.z);
  };
  copies(group, lampGeometry, hall.brass, pools.length, placeLamp);
  copies(group, lampGlass, new THREE.MeshBasicMaterial({ color: 0xffd9a0, toneMapped: false }), pools.length, placeLamp);
  const spotlit = highQuality && (typeof window === "undefined" ? 1 : window.devicePixelRatio || 1) <= 1.25;
  if (spotlit) {
    for (const p of pools) {
      const at = surface(p);
      const drop = LAMP_Y - Math.max(at.y, 0.8);
      const light = new THREE.SpotLight(0xffd9a0, 45, 8, Math.atan(p.r / drop) + 0.08, 0.5, 1.5);
      light.position.set(at.x, LAMP_Y - 0.1, at.z);
      light.target.position.set(at.x, 0, at.z);
      group.add(light, light.target);
    }
  }
  // The pool itself, soft and warm on the carpet round each table (everywhere: the dark carpet shows a light poorly);
  // without the spotlights, a glow on the table's top too (the jackpot's top is its floor already).
  const glows = pools.flatMap((p) => {
    const at = surface(p);
    const floor = { x: p.x, z: p.z, y: 0.016, r: p.r + 0.3 };
    return spotlit || at.y < 0.1 ? [floor] : [floor, at];
  });
  copies(
    group,
    new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: glowTexture("255,214,160"), transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
    glows.length,
    (i, o) => {
      const at = glows[i];
      o.position.set(at.x, at.y, at.z);
      o.scale.set(at.r, 1, at.r);
    },
  );

  // ---- The spotlights: violet, cyan and gold, on the stage ----------------------------------------------
  const beams: THREE.Mesh[] = [];
  const spots: [number, number, number, number][] = [
    [0x8b5cf6, -2.4, high - 0.05, stage.z + 1.6],
    [0x22d3ee, 2.6, high - 0.05, stage.z + 1.4],
    [0xf5b400, 0, high - 0.05, stage.z + 2.2],
  ];
  for (const [color, x, y, z] of spots) {
    // Hung from the ceiling, however high: the light reaches the stage with the same strength (decay 1.4).
    const reach = (high / 5.6) ** 1.4;
    const light = new THREE.SpotLight(color, (highQuality ? 38 : 30) * reach, high + 4, 0.42, 0.6, 1.4);
    light.position.set(x, y, z);
    light.target.position.set(0, 0.8, stage.z);
    if (highQuality && color === 0xf5b400) {
      light.castShadow = true;
      light.shadow.mapSize.set(512, 512);
    }
    group.add(light, light.target);
    mesh(group, new THREE.CylinderGeometry(0.08, 0.11, 0.2, 16), std(0x111111, 0.4, 0.8), x, y - 0.1, z).castShadow = false;
    // The beam in the air: a faint cone from the lamp to the stage.
    const from = new THREE.Vector3(x, y - 0.2, z);
    const to = new THREE.Vector3(0, 0.6, stage.z);
    const length = from.distanceTo(to);
    const beam = new THREE.Mesh(
      new THREE.ConeGeometry(0.75, length, 32, 1, true),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.07, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false }),
    );
    beam.position.copy(from).add(to).multiplyScalar(0.5);
    beam.lookAt(to);
    beam.rotateX(-Math.PI / 2);
    group.add(beam);
    beams.push(beam);
  }

  // The Tunisian touches: zellige, the door of Sidi Bou Said, copper lanterns, holographic dust (casino-decor.ts).
  const decor = buildCasinoDecor(group, L, { w, d, high, reduced: reducedMotion, hq: highQuality });

  // ---- What the page shows, and the motion ----------------------------------------------------------------
  let turn = 0;
  let spin: { from: number; to: number; start: number; ms: number } | null = null;
  let lastStop = "";
  let cardKey = "";
  let flipGoal = 0;
  let flipNow = 0;
  /** The flight of a card just dealt, from Nova's hand to its place beside the wheel: 0 to 1. */
  let flight = 1;
  let lit: CasinoObject | null = null;
  const stationRings: { ring: THREE.Mesh; goal: () => number; base: number }[] = [
    { ring: wheelRing, goal: () => (lit === "roue" ? 0.9 : 0.25), base: 0.25 },
    ...stations.map((st) => ({ ring: st.ring, goal: () => (lit === st.id ? 0.95 : 0.35), base: 0.35 })),
  ];
  const textures: THREE.Texture[] = [];
  const setTurn = (value: number) => {
    turn = value;
    wheel.rotation.z = -turn; // the wheel turns clockwise, as seen by the visitor
  };
  const ease = (from: number, to: number, dt: number) => (reducedMotion ? to : from + (to - from) * (1 - Math.exp(-dt * 4)));

  const room: CasinoRoom = {
    interactables,
    subjects,
    dice: diceTable,
    diceViews,
    roulette: rouletteTable,
    rouletteViews,
    jackpot: jackpotTable,
    jackpotViews,
    poker: pokerTable,
    pokerViews,
    onTableLanded: () => {},
    // The console is the room builder's (gallery-rooms.ts), with its own collider. Nova has none: it walks, and stops for the visitor.
    colliders: L.footprints.filter((f) => f.id !== "console").map((f) => f.box),
    highlight(id) {
      lit = id;
    },
    show(view) {
      // The case: as many cards lit as the visitor owns, the legendary ones in gold.
      const owned = Math.min(view.owned, SLOTS);
      const gold = Math.min(view.legendary, owned);
      slots.forEach((slot, i) => (slot.material = i < gold ? slotGold : i < owned ? slotOn : slotOff));
      // Nova's bubble and the station it recommends.
      const said = shortLine(view.nova.text);
      if (said !== bubbleText) {
        bubbleText = said;
        bubble.material.map?.dispose();
        bubble.material.map = said ? novaBubbleTexture(said) : null;
        bubble.material.needsUpdate = true;
      }
      bubble.visible = said !== "";
      recommended = view.nova.game ? (STATION_AT[view.nova.game] ?? null) : null;
      beacon.visible = recommended !== null;
      if (recommended) beacon.position.set(recommended.x, 1.6, recommended.z);
      // Found: the die is gone, and its target too (the targets are raycast even when hidden: it is moved away).
      goldenDie.visible = !view.dieFound;
      dieProxy.position.y = view.dieFound ? -50 : 0.3;
      if (view.stop) {
        const index = sectorOf(view.stop.room);
        const key = `${view.stop.room}:${view.stop.spin}`;
        if (index >= 0 && key !== lastStop) {
          const ms = spinDuration(reducedMotion);
          if (view.stop.spin === 0 || ms === 0) {
            spin = null;
            setTurn(stopAngle(index));
          } else {
            spin = { from: turn, to: spinTarget(turn, index), start: performance.now(), ms };
          }
          lastStop = key;
        }
      }
      const card = view.card;
      cardGroup.visible = card !== null;
      if (!card) {
        cardKey = "";
        flipGoal = flipNow = 0;
        flip.rotation.y = 0;
        return;
      }
      const key = `${card.title}|${card.revealed ? "1" : "0"}`;
      if (key === cardKey) return;
      const fresh = !cardKey.startsWith(`${card.title}|`);
      cardKey = key;
      for (const t of textures.splice(0)) t.dispose();
      // The face down shows the title and the room; the face up is drawn only once the card is turned over.
      const down = casinoCardTexture({ title: card.title, roomName: card.roomName, revealed: null });
      textures.push(down);
      back.material.map = down;
      back.material.needsUpdate = true;
      if (card.revealed) {
        const up = casinoCardTexture(card);
        textures.push(up);
        face.material.map = up;
        face.material.needsUpdate = true;
      }
      face.visible = card.revealed !== null;
      flipGoal = card.revealed ? Math.PI : 0;
      if (fresh) {
        flipNow = card.revealed ? Math.PI : 0;
        flip.rotation.y = flipNow;
        // Dealt now (face down): it flies in from Nova's hand.
        flight = card.revealed || reducedMotion ? 1 : 0;
      }
    },
    tick(time, dt, look) {
      // Nova walks its round, stops for the visitor, stays while they talk to it (nova-walk.ts).
      const before = { x: walker.x, z: walker.z };
      walker = stepNova(walker, {
        dt,
        posts: L.posts,
        corridor: L.corridor,
        visitor: look ? { x: look.x, z: look.z } : null,
        talking: look?.inspectId === "casino:nova",
        reduced: reducedMotion,
        face: recommended,
      });
      nova.position.set(walker.x, 0, walker.z);
      nova.rotation.y = walker.yaw;
      novaSubject.centre.set(walker.x, 1.2, walker.z);
      novaSubject.facing = walker.yaw;
      novaHand.set(walker.x + Math.cos(walker.yaw) * -0.45 + Math.sin(walker.yaw) * 0.3, 1.35, walker.z - Math.sin(walker.yaw) * -0.45 + Math.cos(walker.yaw) * 0.3);
      bubble.position.set(walker.x, 2.55, walker.z);
      const moving = dt > 0 ? Math.min(1, Math.hypot(walker.x - before.x, walker.z - before.z) / (dt * 0.6)) : 0;
      if (spin) {
        const t = (performance.now() - spin.start) / spin.ms;
        setTurn(spin.from + (spin.to - spin.from) * spinEase(t));
        if (t >= 1) spin = null;
      }
      // The bulbs chase while the wheel turns; still, every other one is lit.
      const chase = spin && !reducedMotion ? Math.floor(time * 18) : -1;
      bulbs.forEach((b, i) => (b.material = chase >= 0 ? ((i + chase) % 3 === 0 ? bulbOn : bulbOff) : i % 2 === 0 ? bulbOn : bulbOff));
      flipNow = ease(flipNow, flipGoal, dt);
      novaFigure.tick(time, dt, moving);
      decor.tick(time, dt);
      diceTable.tick(dt);
      rouletteTable.tick(dt);
      jackpotTable.tick(dt);
      pokerTable.tick(dt);
      flip.rotation.y = flipNow;
      // The station near the visitor: its ring and its screen light up.
      for (const s of stationRings) {
        const m = s.ring.material as THREE.MeshBasicMaterial;
        m.opacity = ease(m.opacity, s.goal(), dt * 2);
      }
      for (const st of stations) {
        if (!st.screen) continue;
        const m = st.screen.material as THREE.MeshBasicMaterial;
        m.opacity = ease(m.opacity, lit === st.id ? 1 : 0.8, dt * 2);
        const scale = ease(st.screen.scale.x, lit === st.id ? 1.12 : 1, dt * 2);
        st.screen.scale.setScalar(scale);
      }
      if (flight < 1) {
        flight = Math.min(1, flight + dt / 0.7);
        const t = spinEase(flight);
        cardGroup.position.lerpVectors(novaHand, cardHome, t);
        cardGroup.position.y += Math.sin(t * Math.PI) * 0.35;
        cardGroup.rotation.y = 0.35 + (1 - t) * Math.PI * 2;
      } else if (cardGroup.rotation.y !== 0.35) {
        cardGroup.position.copy(cardHome);
        cardGroup.rotation.y = 0.35;
      }
      if (reducedMotion) return;
      if (flight >= 1) cardGroup.position.y = cardHome.y + Math.sin(time * 1.3) * 0.03;
      (dieGlint.material as THREE.SpriteMaterial).opacity = 0.25 + 0.2 * Math.sin(time * 1.7);
      for (const st of stations) if (st.screen) st.screen.position.y = st.base + Math.sin(time * 0.8 + st.base * 7) * 0.03;
      (traces.material as THREE.LineBasicMaterial).color.setHSL(0.73 + 0.03 * Math.sin(time * 0.6), 0.9, 0.62);
      (beacon.material as THREE.MeshBasicMaterial).opacity = 0.1 + 0.07 * Math.sin(time * 2.2);
      for (const beam of beams) (beam.material as THREE.MeshBasicMaterial).opacity = 0.06 + 0.02 * Math.sin(time * 0.9 + beam.position.x);
    },
  };
  return room;
}
