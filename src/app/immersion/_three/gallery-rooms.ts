// The three rooms behind the balcony's doors (docs/MUSEUM_SPEC.md §14):
// decor and light, and a console whose « Jouer » opens the game's own page.
//   - Cyber Escape Challenge: the security room of the Archives, 20 m by 14 m, the same one as on the
//     game's page (soc-room.ts): walk in it and use every object, the five equipments and the decoration;
//     a guard works there (guard.ts), and leaves the SOC-01 desk free whenever the visitor comes to use it;
//   - Casino des Souvenirs — 2046: neon, spotlights, the « Roue des Connaissances » and Nova, the AI croupier
//     (casino-room.ts), with the stations of its games: poker, dice, roulette, jackpot and the collection case;
//   - Le Mur de l'Oubli: a hall of 16 m by 20 m, 9 m high, with the brick wall and its 10 m screen at the far end,
//     along the side walls the museum's archives, one cabinet per room, whose drawers hold that room's file
//     cards (mur-archives.ts), and around the walk a moon under the stars, a path of years, the museum pieces,
//     the memories' photos and the record board (mur-hall.ts).
// Each room is entered from z = 0 and runs towards -z, like the exhibition rooms.

import * as THREE from "three";
import { copies } from "./kit";
import { GALLERY, roomSize, type GalleryRoom } from "./gallery-plan";
import { GALLERY_TINTS } from "./gallery";
import { PLAYER_RADIUS } from "./plan";
import { SCREEN, buildArcade, type Arcade, type Exhibit, type Level } from "./mur-3d";
import { buildMurArchives, type MurArchives } from "./mur-archives";
import { buildMurHall } from "./mur-hall";
import { CONSOLE, HALL } from "./mur-hall-plan";
import type { BrickSpec } from "../../(app)/mur/_lib/wall";
import { buildSocRoom, type SocRoom } from "./soc-room";
import { buildGuard, type Guard } from "./guard";
import { buildHostess, type Hostess } from "./hostess";
import { buildCasinoRoom, casinoShell, type CasinoRoom } from "./casino-room";
import { CASINO_SIZE, casinoLayout } from "../_lib/casino-layout";
import { reelStrips, type ReelId } from "../_lib/casino-jackpot";
import { metaOf } from "../../(app)/table/_lib/data/cards";
import { consoleTexture, masonryTexture, portalTexture, signTexture } from "./textures";
import { buildHatch, type Hatch } from "./hatch";
import { buildSnackArrows, type SnackArrows } from "./snack-arrows";
import { COULOIR, HATCH_ABOVE_TARGET, MUR_FROM_COULOIR, MUR_HATCH, SOC_FROM_COULOIR } from "./couloir-plan";
import type { Area, Collider, Look, Target } from "./world";

const HIGH = 3.6;
const DOOR_W = GALLERY.doorW;
const DOOR_H = 2.7;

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

function invisible(geometry: THREE.BufferGeometry, target: Target) {
  const m = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
  m.userData.target = target;
  return m;
}

type Decor = {
  /** Height of the room, when not the usual one. */
  high?: number;
  /** Where the console stands, when not in front of the far wall; null: no console (the room has its own). */
  console?: { x: number; z: number; turn: number } | null;
  /** Where the plaque « La page du jeu » hangs, when not on the left wall by the door. */
  plaque?: { x: number; z: number; turn: number };
  walls: THREE.Material;
  /** The far wall, when it is not plain wall (the brick wall is built brick by brick). */
  far?: THREE.Material;
  /** The doorway's wall, when not `walls` (the casino's fabric is repeated to each wall's own length). */
  near?: THREE.Material;
  floor: THREE.Material;
  ceiling: THREE.Material;
  ambient: [number, number, number];
  colliders: Collider[];
  /** `look` says where the visitor stands and what they examine (the casino's Nova walks around them). */
  tick?: (time: number, dt: number, look?: Look) => void;
  /** The security room of the Cyber Escape mission, played on its objects. */
  cyber?: SocRoom;
  /** Its guard, at work at SOC-01 or at the coffee corner (guard.ts). */
  guard?: Guard;
  /** The arrows to the coffee and the snacks, while the room waits for both (snack-gate.ts). */
  snackArrows?: SnackArrows;
  /** The casino, played at its wheel and with Nova. */
  casino?: CasinoRoom;
  /** The hostess who welcomes the visitor by the way in (the Mur hall, the casino). */
  hostess?: Hostess;
  /** The archive cabinets of the brick room. */
  archives?: MurArchives;
  /** The brick room's floor hatch, down to « Le couloir sombre ». */
  hatch?: Hatch;
  /** Where the visitor appears coming from another area than the balcony (the dark corridor). */
  arrivals?: Record<string, { x: number; z: number; yaw: number }>;
};

/** A pseudo-random number from an index: the same decor on every visit. */
const rand = (i: number) => {
  const x = Math.sin(i * 12.9898 + 4.1) * 43758.5453;
  return x - Math.floor(x);
};

function archives(group: THREE.Group, highQuality: boolean, reducedMotion: boolean): Decor {
  // The security room of the Archives, the same as on the game's page (soc-room.ts): the SOC-01 desk, the
  // brick wall with the USB key, the forensic station, the racks and their firewall, the exit door, and the
  // decoration around them. SOC-01 is the room's own console; the plaque hangs by the door, on the south wall.
  const cyber = buildSocRoom(group, { reduced: reducedMotion, museum: true });
  // Someone works there: the guard, seated at SOC-01 until he goes for a coffee (and whenever the visitor needs
  // the desk). Only here: the game's own page keeps its room empty.
  const guard = buildGuard(reducedMotion);
  group.add(guard.group);
  // Above the coffee corner, the arrows to the coffee and the snacks the guard tells the visitor to take first.
  const snackArrows = buildSnackArrows(reducedMotion);
  group.add(snackArrows.group);
  // Behind the exit door, once it has slid open: the dark of « Le couloir sombre ».
  const beyond = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2.2), new THREE.MeshBasicMaterial({ color: 0x010102 }));
  beyond.position.set(6.5, 1.1, -14 + 0.145);
  beyond.visible = false;
  group.add(beyond);
  const room: SocRoom = {
    ...cyber,
    setProgress(solved) {
      cyber.setProgress(solved);
      beyond.visible = solved.includes("door");
    },
  };
  return {
    walls: std(0x1d2230, 0.85),
    floor: std(0x1b1f26, 0.6, 0.15),
    ceiling: std(0x101219, 1),
    ambient: [0x7f9fc8, 0x1a1d24, highQuality ? 0.9 : 1.3],
    colliders: [...cyber.colliders, guard.collider],
    console: null,
    plaque: { x: -1.9, z: -0.04, turn: Math.PI },
    cyber: room,
    guard,
    snackArrows,
    arrivals: { [COULOIR.id]: SOC_FROM_COULOIR },
    tick: (time, dt, look) => {
      cyber.tick(time, dt);
      snackArrows.tick(time);
      if (look) guard.tick(time, dt, look);
    },
  };
}

/**
 * What the casino's slot machine carries on its reels, from the casino's own deck (src/app/(app)/table/_lib/data/deck.ts):
 * every exhibit of the open rooms, with its room's name, its year and its impact line (cards.ts), in the museum's order.
 */
function casinoStrips(content: WallContent): Record<ReelId, string[]> {
  const names = new Map(content.levels.map((l) => [l.room, l.name]));
  const cards = content.specs.map((spec) => ({
    room: spec.room,
    year: spec.year,
    impact: metaOf({ id: spec.id, kind: spec.kind, title: content.exhibits.get(spec.id)?.title ?? "" }).impact,
  }));
  return reelStrips(cards, (slug) => names.get(slug) ?? slug);
}

function casino(group: THREE.Group, w: number, d: number, highQuality: boolean, content: WallContent): Decor {
  const { reducedMotion } = content;
  // The wheel on its stage, the card, Nova, the games' stations and the lights (casino-room.ts); the console,
  // against the left wall between the poker table and the roulette, opens the casino's own pages.
  const high = CASINO_SIZE.high; // taller than the usual rooms: the sign stays in sight above the wheel
  const room = buildCasinoRoom(group, w, d, high, reducedMotion, highQuality, casinoStrips(content));
  const { console: at } = casinoLayout(w, d);
  // By the way in, the casino's hostess welcomes the visitor.
  const hostess = buildHostess("casino", reducedMotion);
  group.add(hostess.group);
  return {
    high,
    ...casinoShell(highQuality, w, d, high),
    console: at,
    colliders: [...room.colliders, hostess.collider],
    casino: room,
    hostess,
    tick: (time, dt, look) => {
      room.tick(time, dt, look);
      if (look) hostess.tick(time, dt, look);
    },
  };
}

function wall(group: THREE.Group, highQuality: boolean, arcade: Arcade, content: WallContent): Decor {
  const { levels, reducedMotion } = content;
  const { w: W, d: D, high } = HALL; // a hall: the museum screen on the far wall is 10 m by 5.6 m
  const masonry = masonryTexture();
  masonry.repeat.set(4, 2);
  const brick = std(0xd0714a, 0.85, 0, { map: masonry });
  // The far wall, brick by brick; none behind the museum screen that hangs on it.
  const BW = 0.5;
  const BH = 0.25;
  const screenHalf = SCREEN.w / 2 + 0.05;
  const bricks: { x: number; y: number }[] = [];
  for (let row = 0; row < Math.ceil(high / BH); row += 1) {
    for (let col = -1; col <= Math.ceil(W / BW); col += 1) {
      const x = -W / 2 + col * BW + (row % 2 ? BW / 2 : 0);
      const y = row * BH + BH / 2;
      const inField = Math.abs(x) + BW / 2 < screenHalf && y - BH / 2 > SCREEN.base && y + BH / 2 < SCREEN.base + SCREEN.h;
      if (!inField && x > -W / 2 - BW / 2 && x < W / 2 + BW / 2) bricks.push({ x, y });
    }
  }
  const unit = new THREE.BoxGeometry(BW - 0.02, BH - 0.02, 0.24);
  copies(group, unit, brick, bricks.length, (i, o) => {
    const b = bricks[i];
    o.position.set(b.x, b.y, -D + 0.12 + (rand(i + 7) - 0.5) * 0.02);
  });
  group.add(arcade.group);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(W, high), new THREE.MeshBasicMaterial({ color: 0x120a06 }));
  back.position.set(0, high / 2, -D - 0.1);
  group.add(back);
  const lamp = new THREE.PointLight(0xffd2a8, highQuality ? 30 : 22, 14, 1.4);
  lamp.position.set(0, 7.4, -D + 3);
  group.add(lamp);
  // Along the side walls, the archives: one cabinet per room of the game, on dark oak panelling.
  const archives = buildMurArchives(
    levels.map((l) => ({ room: l.room, name: l.name })),
    reducedMotion,
    highQuality,
  );
  group.add(archives.group);
  // Around the walk: the moon under the stars, the path of years, the museum pieces, the photos, the records.
  const hall = buildMurHall({ exhibits: content.exhibits, arcade, reducedMotion, highQuality });
  group.add(hall.group);
  // In the far-left corner, a hatch in the floor: locked, it does not open from this side (couloir-plan.ts).
  const hatch = buildHatch({ side: "floor", at: { x: MUR_HATCH.x, y: 0, z: MUR_HATCH.z }, size: MUR_HATCH.size, target: HATCH_ABOVE_TARGET, reducedMotion });
  group.add(hatch.group);
  // By the way in, beside the path of years, the hall's hostess welcomes the visitor.
  const hostess = buildHostess("mur", reducedMotion);
  group.add(hostess.group);
  return {
    high,
    walls: std(0x2e2119, 0.72),
    far: new THREE.MeshBasicMaterial({ visible: false }),
    floor: std(0x2b2422, 0.8),
    ceiling: hall.ceiling,
    ambient: [0xb08a78, 0x0c0806, highQuality ? 0.4 : 0.7],
    colliders: [...archives.colliders, ...hall.colliders, hatch.collider, hostess.collider],
    console: CONSOLE,
    archives,
    hatch,
    hostess,
    arrivals: { [COULOIR.id]: MUR_FROM_COULOIR },
    tick: (time, dt, look) => {
      archives.tick(dt);
      hall.tick(time, dt, look);
      hatch.tick(dt);
      if (look) hostess.tick(time, dt, look);
    },
  };
}

/** A room of the « Galerie haute », built the first time the visitor walks into it. */
/** What the brick room's game is built from: the museum's exhibits, one level per open room. */
export type WallContent = {
  specs: BrickSpec[];
  levels: Level[];
  exhibits: ReadonlyMap<string, Exhibit>;
  reducedMotion: boolean;
  touch: boolean;
};

export function buildGalleryRoom(room: GalleryRoom, highQuality: boolean, content: WallContent): Area {
  const group = new THREE.Group();
  const { w: RW, d: RD } = roomSize(room.slug);
  const colours = GALLERY_TINTS[room.slug];
  const arcade =
    room.slug === "galerie-mur"
      ? buildArcade(content.specs, content.levels, content.exhibits, -RD + 0.25, {
          reducedMotion: content.reducedMotion,
          touch: content.touch,
          highQuality,
        })
      : undefined;
  const decor =
    room.slug === "galerie-archives" ? archives(group, highQuality, content.reducedMotion) : room.slug === "galerie-table" ? casino(group, RW, RD, highQuality, content) : wall(group, highQuality, arcade!, content);
  const high = decor.high ?? HIGH;

  // The room itself: one box seen from inside (+x, -x, ceiling, floor, the doorway's wall, the far wall).
  const shell = new THREE.Mesh(new THREE.BoxGeometry(RW, high, RD), [
    decor.walls,
    decor.walls,
    decor.ceiling,
    decor.floor,
    decor.near ?? decor.walls,
    decor.far ?? decor.walls,
  ]);
  for (const m of [decor.walls, decor.floor, decor.ceiling, decor.near, decor.far]) if (m) m.side = THREE.BackSide;
  shell.position.set(0, high / 2, -RD / 2);
  shell.receiveShadow = true;
  group.add(shell);

  // The way back: the balcony's light through the doorway, a brass frame, « Galerie haute » above it.
  const frame = std(0x9a8250, 0.36, 0.9);
  const doorway = new THREE.Mesh(new THREE.PlaneGeometry(DOOR_W, DOOR_H), new THREE.MeshBasicMaterial({ map: portalTexture(true, "#6b74e8") }));
  doorway.rotation.y = Math.PI;
  doorway.position.set(0, DOOR_H / 2, -0.02);
  group.add(doorway);
  for (const side of [-1, 1]) mesh(group, new THREE.BoxGeometry(0.22, DOOR_H + 0.22, 0.2), frame, side * (DOOR_W / 2 + 0.11), (DOOR_H + 0.22) / 2, -0.1);
  mesh(group, new THREE.BoxGeometry(DOOR_W + 0.66, 0.22, 0.2), frame, 0, DOOR_H + 0.11, -0.1);
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(2.2, 0.69),
    new THREE.MeshBasicMaterial({ map: signTexture("Galerie haute", "Retour à la rotonde"), transparent: true, toneMapped: false }),
  );
  sign.rotation.y = Math.PI;
  sign.position.set(0, DOOR_H + 0.55, -0.04);
  group.add(sign);
  const exit: Target = { kind: "exit", name: "Galerie haute", to: "rotonde" };
  const exitProxy = invisible(new THREE.PlaneGeometry(DOOR_W, DOOR_H), exit);
  exitProxy.rotation.y = Math.PI;
  exitProxy.position.set(0, DOOR_H / 2, -0.15);
  group.add(exitProxy);

  // The console: a dark desk with a tilted screen. « Jouer » opens the game (in the brick room: on the wall, here).
  const at = decor.console === null ? null : (decor.console ?? { x: 0, z: -RD + 1.1, turn: 0 });
  const interactables: THREE.Object3D[] = [
    exitProxy,
    ...(decor.cyber?.interactables ?? []),
    ...(decor.guard?.interactables ?? []),
    ...(decor.casino?.interactables ?? []),
    ...(decor.archives?.interactables ?? []),
    ...(decor.hatch ? [decor.hatch.proxy] : []),
  ];
  const play: Target = { kind: "play", slug: room.slug, name: room.name, game: room.game, href: room.href };
  if (at) {
    const desk = new THREE.Group();
    desk.position.set(at.x, 0, at.z);
    desk.rotation.y = at.turn;
    group.add(desk);
    const body = std(0x1a1d2b, 0.45, 0.4);
    mesh(desk, new THREE.BoxGeometry(1.5, 0.95, 0.6), body, 0, 0.475, 0);
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(1.36, 0.85),
      new THREE.MeshBasicMaterial({
        map: arcade
          ? consoleTexture(room.name, room.game, colours.tint, "Jouer ici", "La partie se joue sur le grand écran")
          : decor.casino
            ? consoleTexture(room.game, "En 2D, dans sa propre page", colours.tint, "Ouvrir", "Ou jouez ici, à la Roue des Connaissances")
            : consoleTexture(room.name, room.game, colours.tint),
        toneMapped: false,
      }),
    );
    screen.position.set(0, 1.32, -0.02);
    screen.rotation.x = -0.32;
    desk.add(screen);
    const bezel = mesh(desk, new THREE.BoxGeometry(1.46, 0.95, 0.06), body, 0, 1.32, -0.06);
    bezel.rotation.x = -0.32;
    const edge = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.02, 0.02), new THREE.MeshBasicMaterial({ color: colours.accent, toneMapped: false }));
    edge.position.set(0, 0.96, 0.31);
    desk.add(edge);
    // The console starts the game: on the wall in the brick room, elsewhere on its page.
    const playProxy = invisible(new THREE.BoxGeometry(1.6, 1.9, 0.9), arcade ? { kind: "arcade", name: room.name } : play);
    playProxy.position.set(0, 0.95, 0);
    desk.add(playProxy);
    interactables.push(playProxy);
  }
  if (arcade || decor.cyber) {
    // Beside the door, a plaque for those who prefer the game's own page (the accessible version, with its rules).
    const plaque = new THREE.Group();
    const hang = decor.plaque ?? { x: -RW / 2 + 0.03, z: -1.9, turn: Math.PI / 2 };
    plaque.position.set(hang.x, 1.5, hang.z);
    plaque.rotation.y = hang.turn;
    group.add(plaque);
    const board = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.62), new THREE.MeshStandardMaterial({ color: 0x14172b, roughness: 0.6 }));
    plaque.add(board);
    const words = new THREE.Mesh(
      new THREE.PlaneGeometry(1.4, 0.44),
      new THREE.MeshBasicMaterial({ map: signTexture("La page du jeu", arcade ? "Le Mur de l’Oubli en 2D" : "La salle de sécurité complète"), transparent: true, toneMapped: false }),
    );
    words.position.z = 0.01;
    plaque.add(words);
    const pageProxy = invisible(new THREE.PlaneGeometry(1.6, 0.9), play);
    pageProxy.position.z = 0.05;
    plaque.add(pageProxy);
    interactables.push(pageProxy);
  }

  const ambientBase = decor.ambient[2];
  const ambient = new THREE.HemisphereLight(decor.ambient[0], decor.ambient[1], ambientBase);
  group.add(ambient);

  const colliders = [...decor.colliders, ...(at ? [{ x0: at.x - 0.8, x1: at.x + 0.8, z0: at.z - 0.5, z1: at.z + 0.5 }] : [])];
  const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

  return {
    id: room.slug,
    name: room.name,
    group,
    colliders,
    interactables,
    arcade,
    cyber: decor.cyber,
    guard: decor.guard,
    snackArrows: decor.snackArrows,
    hostess: decor.hostess,
    casino: decor.casino,
    archives: decor.archives,
    hatch: decor.hatch,
    stations: [],
    ambient,
    ambientBase,
    ground: () => 0,
    ceiling: (_x, z) => (z > -0.3 ? DOOR_H : high),
    constrain(p) {
      const inDoorway = Math.abs(p.x) < DOOR_W / 2 - PLAYER_RADIUS + 0.1;
      p.x = clamp(p.x, -RW / 2 + PLAYER_RADIUS, RW / 2 - PLAYER_RADIUS);
      p.z = clamp(p.z, -RD + PLAYER_RADIUS, inDoorway ? 0.2 : -PLAYER_RADIUS - 0.2);
    },
    trigger: (p) => (p.z > -0.35 && Math.abs(p.x) < DOOR_W / 2 ? exit : null),
    spawn: (from) => ({ ...((from && decor.arrivals?.[from]) || { x: 0, z: -1.4, yaw: 0 }) }),
    tick(time, dt, look) {
      decor.tick?.(time, dt, look);
      arcade?.tick(time, dt);
    },
  };
}
