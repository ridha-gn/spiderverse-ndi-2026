// The three small rooms behind the balcony's doors (docs/MUSEUM_SPEC.md §14):
// decor and light only, and a console whose « Jouer » opens the game's own page.
//   - Cyber Escape Challenge: the security room of the Archives, dim, a red alarm turning, the clock stopped
//     at 02 h 14, and the objects that hide the six locks of the mission (PC, drawer, loose brick, servers,
//     laptop, exit door with its badge reader), as on the mission page;
//   - La Table du Temps: green felt under a low lamp, piles of chips (the casino table);
//   - Le Mur de l'Oubli: brick walls, one of them cracked open (the brick-breaker).
// Each room is entered from z = 0 and runs towards -z, like the exhibition rooms.

import * as THREE from "three";
import { copies } from "./kit";
import { GALLERY, type GalleryRoom } from "./gallery-plan";
import { GALLERY_TINTS } from "./gallery";
import { PLAYER_RADIUS } from "./plan";
import { SCREEN, buildArcade, type Arcade, type Exhibit, type Level } from "./mur-3d";
import type { BrickSpec } from "../../(app)/mur/_lib/wall";
import { clockTexture, consoleTexture, glowTexture, masonryTexture, portalTexture, signTexture } from "./textures";
import type { Area, Target } from "./world";

const W = 7.2;
const D = 8;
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
  /** Where the console stands, when not in front of the far wall. */
  console?: { x: number; z: number; turn: number };
  walls: THREE.Material;
  /** The far wall, when it is not plain wall (the brick wall is built brick by brick). */
  far?: THREE.Material;
  floor: THREE.Material;
  ceiling: THREE.Material;
  ambient: [number, number, number];
  colliders: { x0: number; x1: number; z0: number; z1: number }[];
  tick?: (time: number) => void;
};

/** A pseudo-random number from an index: the same decor on every visit. */
const rand = (i: number) => {
  const x = Math.sin(i * 12.9898 + 4.1) * 43758.5453;
  return x - Math.floor(x);
};

function archives(group: THREE.Group, highQuality: boolean): Decor {
  // The security room of the Archives, with the objects of the mission page (cyber-escape/_lib/room.ts):
  // the console is the guard's PC, its drawer, a loose brick with a USB key, the server rack and its
  // firewall, a laptop, and the exit door with its badge reader. Archive shelving along the left wall.
  const metal = std(0x3a3f4b, 0.5, 0.7);
  const boxes = std(0x8c8577, 0.9);
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const shelves = [-2.2, -4.1, -6].map((z) => ({ x: -(W / 2 - 0.35), z }));
  copies(group, unit, metal, shelves.length * 5, (i, o) => {
    const shelf = shelves[Math.floor(i / 5)];
    o.position.set(shelf.x, 0.25 + (i % 5) * 0.62, shelf.z);
    o.scale.set(0.6, 0.04, 1.7);
  });
  copies(group, unit, boxes, shelves.length * 4 * 4, (i, o) => {
    const shelf = shelves[Math.floor(i / 16)];
    const level = Math.floor((i % 16) / 4);
    const slot = i % 4;
    const h = 0.32 + rand(i) * 0.12;
    o.position.set(shelf.x + (rand(i + 50) - 0.5) * 0.08, 0.27 + level * 0.62 + h / 2, shelf.z - 0.62 + slot * 0.41);
    o.scale.set(0.42, h, 0.36);
  });

  // Lock 4: two server racks on the right wall, their lights, and the firewall's red band.
  const rackX = W / 2 - 0.4;
  const racks = [-2.5, -3.5];
  for (const z of racks) mesh(group, new THREE.BoxGeometry(0.62, 2.1, 0.9), std(0x0f1224, 0.4, 0.6), rackX, 1.05, z);
  const leds = racks.flatMap((z) => Array.from({ length: 24 }, (_, i) => ({ z: z - 0.3 + (i % 4) * 0.2, y: 0.3 + Math.floor(i / 4) * 0.3, i })));
  copies(group, new THREE.BoxGeometry(0.02, 0.03, 0.05), new THREE.MeshBasicMaterial({ color: 0xa5b4fc, toneMapped: false }), leds.length, (i, o) => {
    o.position.set(rackX - 0.32, leds[i].y, leds[i].z);
    if (rand(i + 90) < 0.3) o.scale.set(1, 1, 0.01); // some lights off
  });
  for (const z of racks) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.1, 0.8), new THREE.MeshBasicMaterial({ color: 0xf97066, toneMapped: false }));
    band.position.set(rackX - 0.32, 1.95, z);
    group.add(band);
  }

  // Lock 5: a laptop on a small table, a program on its screen.
  const tableZ = -5.4;
  mesh(group, new THREE.BoxGeometry(0.7, 0.05, 0.9), metal, rackX, 0.78, tableZ);
  mesh(group, new THREE.BoxGeometry(0.06, 0.76, 0.06), metal, rackX, 0.38, tableZ);
  mesh(group, new THREE.BoxGeometry(0.3, 0.02, 0.42), std(0x2a2e38, 0.4, 0.5), rackX, 0.815, tableZ);
  const laptop = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.26), new THREE.MeshBasicMaterial({ color: 0x262b52, toneMapped: false }));
  laptop.position.set(rackX + 0.1, 0.96, tableZ);
  laptop.rotation.set(0, -Math.PI / 2, 0.25);
  group.add(laptop);
  for (let i = 0; i < 4; i += 1) {
    const line = new THREE.Mesh(new THREE.PlaneGeometry(0.06 + rand(i + 30) * 0.18, 0.018), new THREE.MeshBasicMaterial({ color: i === 2 ? 0xf59e0b : 0xa5b4fc, toneMapped: false }));
    line.position.set(-0.07 + (rand(i + 30) * 0.18) / 2 - 0.08, 0.08 - i * 0.05, 0.002);
    laptop.add(line);
  }

  // Lock 3: a piece of old brick wall on the far wall, one brick loose, a USB key behind it.
  const masonry = masonryTexture();
  masonry.repeat.set(1.5, 1.8);
  const bricks = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.2), std(0xb7653f, 0.9, 0, { map: masonry }));
  bricks.position.set(2.35, 1.1, -D + 0.02);
  group.add(bricks);
  mesh(group, new THREE.BoxGeometry(0.34, 0.14, 0.12), std(0xc06a44, 0.9), 2.2, 1.32, -D + 0.08);
  mesh(group, new THREE.BoxGeometry(0.1, 0.04, 0.03), std(0x9fe1cb, 0.3, 0.4), 2.45, 1.3, -D + 0.04);

  // Lock 6: the exit door, its green sign and its badge reader.
  const doorX = -2.1;
  mesh(group, new THREE.BoxGeometry(1.2, 2.3, 0.08), std(0x3a3f4b, 0.5, 0.6), doorX, 1.15, -D + 0.04);
  mesh(group, new THREE.BoxGeometry(1.02, 2.16, 0.06), std(0x262b52, 0.45, 0.5), doorX, 1.08, -D + 0.08);
  mesh(group, new THREE.BoxGeometry(0.05, 0.3, 0.06), std(0xb8bce0, 0.3, 0.8), doorX + 0.38, 1.05, -D + 0.13);
  const exitSign = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.26), new THREE.MeshBasicMaterial({ map: clockTexture("SORTIE", "#3ee08f", "#12b76a"), toneMapped: false }));
  exitSign.position.set(doorX, 2.5, -D + 0.03);
  group.add(exitSign);
  mesh(group, new THREE.BoxGeometry(0.16, 0.26, 0.05), std(0x0f1224, 0.4, 0.5), doorX + 0.85, 1.25, -D + 0.04);
  const readerLed = new THREE.Mesh(new THREE.CircleGeometry(0.025, 12), new THREE.MeshBasicMaterial({ color: 0xf97066, toneMapped: false }));
  readerLed.position.set(doorX + 0.85, 1.33, -D + 0.07);
  group.add(readerLed);

  // Lock 2: the drawer of the guard's desk (the console, lock 1, stands at z = -D + 1.1).
  mesh(group, new THREE.BoxGeometry(0.56, 0.2, 0.03), std(0x2a2e38, 0.5, 0.4), 0.4, 0.7, -D + 1.1 + 0.31);
  mesh(group, new THREE.BoxGeometry(0.2, 0.03, 0.03), std(0xa5b4fc, 0.3, 0.6), 0.4, 0.7, -D + 1.1 + 0.335);

  // The clock, stopped at the time of the alert, and the red alarm turning above the console.
  const clock = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.56), new THREE.MeshBasicMaterial({ map: clockTexture("02 h 14"), toneMapped: false }));
  clock.position.set(0, 2.75, -D + 0.03);
  group.add(clock);
  const beacon = mesh(group, new THREE.CylinderGeometry(0.16, 0.2, 0.26, 20), new THREE.MeshBasicMaterial({ color: 0xff2a2a, toneMapped: false }), 1.6, HIGH - 0.13, -D + 0.6);
  beacon.castShadow = false;
  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: glowTexture("255,60,60"), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  halo.scale.setScalar(1.6);
  halo.position.copy(beacon.position);
  group.add(halo);
  const alarm = new THREE.PointLight(0xff3030, 0, 11, 1.6);
  alarm.position.set(1.6, HIGH - 0.4, -D + 1);
  group.add(alarm);
  return {
    walls: std(0x1d2230, 0.85),
    floor: std(0x15171d, 0.55, 0.2),
    ceiling: std(0x101219, 1),
    ambient: [0x5a6488, 0x07080c, highQuality ? 0.28 : 0.5],
    colliders: [
      ...shelves.map((s) => ({ x0: s.x - 0.35, x1: s.x + 0.35, z0: s.z - 0.9, z1: s.z + 0.9 })),
      { x0: rackX - 0.35, x1: W / 2, z0: racks[1] - 0.5, z1: racks[0] + 0.5 },
      { x0: rackX - 0.4, x1: W / 2, z0: tableZ - 0.5, z1: tableZ + 0.5 },
    ],
    tick(time) {
      // A slow pulse, like an alarm that nobody has switched off yet.
      const pulse = 0.5 + 0.5 * Math.sin(time * 3.2);
      alarm.intensity = 4 + 14 * pulse;
      halo.material.opacity = 0.35 + 0.6 * pulse;
    },
  };
}

function table(group: THREE.Group, highQuality: boolean): Decor {
  const z = -3.9;
  // An oval table: green felt in a dark wooden rim, on a heavy foot.
  const felt = std(0x1d6a45, 0.95);
  const wood = std(0x4a2a18, 0.45, 0.1);
  const top = mesh(group, new THREE.CylinderGeometry(1, 1, 0.1, 56), felt, 0, 0.86, z);
  top.scale.set(1.75, 1, 1);
  const rim = mesh(group, new THREE.TorusGeometry(1, 0.07, 10, 64), wood, 0, 0.91, z);
  rim.rotation.x = Math.PI / 2;
  rim.scale.set(1.75, 1, 1);
  mesh(group, new THREE.CylinderGeometry(0.28, 0.5, 0.82, 24), wood, 0, 0.41, z);
  // Piles of chips in five colours, deterministic.
  const colours = [0xb3263a, 0x2a4fb3, 0x15161c, 0xeeeae0, 0xd9a93a];
  const piles = Array.from({ length: 9 }, (_, i) => ({
    x: (rand(i) - 0.5) * 2.4,
    z: z + (rand(i + 9) - 0.5) * 1.1,
    count: 3 + Math.floor(rand(i + 18) * 9),
    colour: colours[i % colours.length],
  }));
  const chip = new THREE.CylinderGeometry(0.075, 0.075, 0.018, 20);
  for (const colour of colours) {
    const own = piles.filter((p) => p.colour === colour);
    const total = own.reduce((n, p) => n + p.count, 0);
    const flat = own.flatMap((p) => Array.from({ length: p.count }, (_, level) => ({ p, level })));
    copies(group, chip, std(colour, 0.4), total, (i, o) => {
      const { p, level } = flat[i];
      o.position.set(p.x, 0.92 + level * 0.019, p.z);
    });
  }
  // A low lamp above the felt.
  const shade = mesh(group, new THREE.ConeGeometry(0.55, 0.42, 32, 1, true), std(0x1f3b2c, 0.5, 0.3, { side: THREE.DoubleSide }), 0, 2.55, z);
  shade.castShadow = false;
  mesh(group, new THREE.CylinderGeometry(0.012, 0.012, HIGH - 2.76, 6), std(0x222222, 0.5, 0.6), 0, (HIGH + 2.76) / 2, z);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffe2a8, toneMapped: false }));
  bulb.position.set(0, 2.42, z);
  group.add(bulb);
  const lamp = new THREE.SpotLight(0xffdcae, 60, 9, 0.75, 0.55, 1.6);
  lamp.position.set(0, 2.4, z);
  lamp.target.position.set(0, 0, z);
  if (highQuality) {
    lamp.castShadow = true;
    lamp.shadow.mapSize.set(512, 512);
  }
  group.add(lamp, lamp.target);
  return {
    walls: std(0x3a1622, 0.8),
    floor: std(0x2a0f16, 0.95),
    ceiling: std(0x140a0e, 1),
    ambient: [0x8a6a78, 0x0c0608, highQuality ? 0.32 : 0.6],
    colliders: [{ x0: -1.85, x1: 1.85, z0: z - 1.05, z1: z + 1.05 }],
  };
}

function wall(group: THREE.Group, highQuality: boolean, arcade: Arcade): Decor {
  const high = 4.6; // taller than the other rooms: the museum screen on the far wall is 6 m by 3.4 m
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
  const lamp = new THREE.PointLight(0xffd2a8, highQuality ? 18 : 12, 10, 1.6);
  lamp.position.set(0, 3.6, -D + 2.2);
  group.add(lamp);
  const wallMap = masonryTexture();
  wallMap.repeat.set(5, 2);
  return {
    high,
    walls: std(0xc56a45, 0.88, 0, { map: wallMap }),
    far: new THREE.MeshBasicMaterial({ visible: false }),
    floor: std(0x2b2422, 0.8),
    ceiling: std(0x17120f, 1),
    ambient: [0xb08a78, 0x0c0806, highQuality ? 0.34 : 0.62],
    colliders: [],
    console: { x: W / 2 - 1.1, z: -2.4, turn: -0.5 },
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
  const colours = GALLERY_TINTS[room.slug];
  const arcade =
    room.slug === "galerie-mur"
      ? buildArcade(content.specs, content.levels, content.exhibits, -D + 0.25, {
          reducedMotion: content.reducedMotion,
          touch: content.touch,
          highQuality,
        })
      : undefined;
  const decor =
    room.slug === "galerie-archives" ? archives(group, highQuality) : room.slug === "galerie-table" ? table(group, highQuality) : wall(group, highQuality, arcade!);
  const high = decor.high ?? HIGH;

  // The room itself: one box seen from inside (+x, -x, ceiling, floor, the doorway's wall, the far wall).
  const shell = new THREE.Mesh(new THREE.BoxGeometry(W, high, D), [
    decor.walls,
    decor.walls,
    decor.ceiling,
    decor.floor,
    decor.walls,
    decor.far ?? decor.walls,
  ]);
  for (const m of [decor.walls, decor.floor, decor.ceiling]) m.side = THREE.BackSide;
  shell.position.set(0, high / 2, -D / 2);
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
  const at = decor.console ?? { x: 0, z: -D + 1.1, turn: 0 };
  const desk = new THREE.Group();
  desk.position.set(at.x, 0, at.z);
  desk.rotation.y = at.turn;
  group.add(desk);
  const body = std(0x1a1d2b, 0.45, 0.4);
  mesh(desk, new THREE.BoxGeometry(1.5, 0.95, 0.6), body, 0, 0.475, 0);
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(1.36, 0.85),
    new THREE.MeshBasicMaterial({
      map: arcade ? consoleTexture(room.name, room.game, colours.tint, "Jouer ici", "La partie se joue sur le grand écran") : consoleTexture(room.name, room.game, colours.tint),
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
  const play: Target = { kind: "play", slug: room.slug, name: room.name, game: room.game, href: room.href };
  const playProxy = invisible(new THREE.BoxGeometry(1.6, 1.9, 0.9), arcade ? { kind: "arcade", name: room.name } : play);
  playProxy.position.set(0, 0.95, 0);
  desk.add(playProxy);
  const interactables: THREE.Object3D[] = [exitProxy, playProxy];
  if (arcade) {
    // Beside the door, a plaque for those who prefer the game's own page (the accessible version, with its rules).
    const plaque = new THREE.Group();
    plaque.position.set(-W / 2 + 0.03, 1.5, -1.9);
    plaque.rotation.y = Math.PI / 2;
    group.add(plaque);
    const board = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.62), new THREE.MeshStandardMaterial({ color: 0x14172b, roughness: 0.6 }));
    plaque.add(board);
    const words = new THREE.Mesh(
      new THREE.PlaneGeometry(1.4, 0.44),
      new THREE.MeshBasicMaterial({ map: signTexture("La page du jeu", "Le Mur de l’Oubli en 2D"), transparent: true, toneMapped: false }),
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

  const colliders = [...decor.colliders, { x0: at.x - 0.8, x1: at.x + 0.8, z0: at.z - 0.5, z1: at.z + 0.5 }];
  const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

  return {
    id: room.slug,
    name: room.name,
    group,
    colliders,
    interactables,
    arcade,
    stations: [],
    ambient,
    ambientBase,
    ground: () => 0,
    ceiling: (_x, z) => (z > -0.3 ? DOOR_H : high),
    constrain(p) {
      const inDoorway = Math.abs(p.x) < DOOR_W / 2 - PLAYER_RADIUS + 0.1;
      p.x = clamp(p.x, -W / 2 + PLAYER_RADIUS, W / 2 - PLAYER_RADIUS);
      p.z = clamp(p.z, -D + PLAYER_RADIUS, inDoorway ? 0.2 : -PLAYER_RADIUS - 0.2);
    },
    trigger: (p) => (p.z > -0.35 && Math.abs(p.x) < DOOR_W / 2 ? exit : null),
    spawn: () => ({ x: 0, z: -1.4, yaw: 0 }),
    tick(time, dt) {
      decor.tick?.(time);
      arcade?.tick(time, dt);
    },
  };
}
