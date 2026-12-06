// The museum's architecture: a circular rotunda and exhibition rooms, built
// from real geometry (floors, walls, columns, dome, doorways, glass cases).
// Each area also knows where the visitor may walk (colliders), which doorways
// lead somewhere (triggers) and what can be examined (interactables).
//
// Units are metres. The visitor's eyes are 1.65 m above the floor.

import * as THREE from "three";
import { buildMiniature } from "./miniature";
import { makeObject, type ExhibitObject } from "./objects";
import {
  ARRIVAL,
  DOOR_H,
  DOOR_W,
  H,
  LANE,
  PLAYER_RADIUS,
  PODIUM,
  PORTAL,
  R,
  ROOM_D,
  ROOM_H,
  ROOM_W,
  STAIR_WALLS,
  doorAngle,
  podiumConstrain,
  roomSlots,
} from "./plan";
import { buildGallery } from "./gallery";
import { columnSpots } from "./decor-plan";
import { buildRotundaDecor } from "./rotunda-decor";
import type { Hatch } from "./hatch";
import type { CasinoRoom } from "./casino-room";
import type { SocRoom } from "./soc-room";
import type { Guard } from "./guard";
import type { Hostess } from "./hostess";
import type { Arcade } from "./mur-3d";
import type { MurArchives } from "./mur-archives";
import {
  GALLERY,
  GALLERY_ROOMS,
  alongDoor,
  balconySpawn,
  galleryRoom,
  parapetConstrain,
  rotundaCeiling,
  rotundaGround,
  upstairs,
  UPSTAIRS_FEET,
} from "./gallery-plan";
import { ARCHIVE } from "./archive-plan";
import { PASSAGE, inPassage, keepInPassage, passageCeiling, passageGloom, passageGround } from "./passage";
import { buildPodium } from "./podium";
import { buildPortal } from "./portal";
import { buildQuestProps, type QuestProps, type QuestSpot } from "./quest-world";
import { surfaceOf } from "./soundscape";
import { FLOOR_GAIN, floorTexture, glowTexture, plaqueTexture, portalTexture, signTexture, surfaceTexture } from "./textures";
import { themeOf, type Theme } from "./themes";
import { buildRoomDecor } from "./room-decor";
import { SANTE, floorProps } from "./room-decor-plan";
import { paintWall, wallTexture } from "./room-textures";
import type { CasinoObject } from "../_lib/casino";
import type { TableGame } from "../_lib/casino-tables";
import type { AccessBadgeId } from "./access-badges";

export { PLAYER_RADIUS };

export type Exhibit3D = { id: string; room: string; kind: "reel" | "futur"; year: number; title: string };

/** What the visitor is paying attention to, so that the room can react. */
export type Look = {
  /** The case being looked at (within reach), if any. */
  focusId: string | null;
  /** The case being examined up close, if any. */
  inspectId: string | null;
  /** 0 = walking around, 1 = fully into an examination. */
  k: number;
  /** Where the visitor stands. */
  x: number;
  z: number;
  /** The portal is open: the miniature museum is being looked at. */
  overview: boolean;
};
export type RoomInfo = { slug: string; name: string; open: boolean };

export type Target =
  | { kind: "exhibit"; id: string; title: string }
  | { kind: "door"; slug: string; name: string; open: boolean }
  /** A way out: to the rotunda, or to another area when `to` names it. */
  | { kind: "exit"; name: string; to?: string }
  | { kind: "portal"; name: string }
  /** At the reception desk: the badge in the visitor's pocket, then the reader on the counter. */
  | { kind: "desk"; id: "pocket" | "reader"; verb: string; label?: string }
  /** An access badge on the reception counter: scanned, it leads to its challenge (access-badges.ts). */
  | { kind: "access"; id: AccessBadgeId; name: string }
  /** An object of the secret quest: a paper to pick up, the microscope, the locked case. */
  | { kind: "quest"; id: QuestSpot; verb: string; label?: string }
  /** The console of a room of the « Galerie haute »: « Jouer » opens the game's own page (`href`). */
  | { kind: "play"; slug: string; name: string; game: string; href: string }
  /** The console of the brick room: the game is played on the room's far wall. */
  | { kind: "arcade"; name: string }
  /** An object of the Cyber Escape security room: it hides one lock of the mission (`fin`: the open exit door). */
  | { kind: "verrou"; lock: string; name: string; verb: string }
  /** The casino's wheel or Nova, its AI croupier: the camera comes close and the page opens its panel. */
  | { kind: "casino"; id: CasinoObject; name: string; verb: string }
  /** A control on a casino table played in the room (a plate, a chip): `name` is its French label. */
  | { kind: "casino-control"; game: TableGame; control: string; name: string }
  /** A cabinet of the archives in the brick room: its drawer holds the file cards of one room of the museum. */
  | { kind: "archive"; room: string; name: string }
  /** One of the answers drawn in the air during the check-in at the reception desk (dialogue.ts). */
  | { kind: "choice"; index: number; name: string };

/** What the visitor cannot walk through: a circle (a pillar, a person) or a box. */
/**
 * Something solid, seen from above: a circle or a box. `below`: it only stops feet lower than that height (the
 * rotunda's planters stand under the balcony's walkway, and must not be an invisible wall up there).
 */
export type Collider = ({ x: number; z: number; r: number } | { x0: number; x1: number; z0: number; z1: number }) & { below?: number };

export type Station = {
  id: string;
  futur: boolean;
  object: ExhibitObject;
  spin: THREE.Group;
  /** Where the object is, in the room: what the camera looks at during an examination. */
  centre: THREE.Vector3;
  light: THREE.SpotLight | null;
  cone: THREE.Mesh;
  pool: THREE.Mesh;
  ring: THREE.Mesh;
  edges: THREE.LineSegments<THREE.EdgesGeometry, THREE.LineBasicMaterial>;
  /** Brightness set by the restoration; the room modulates it every frame. */
  lightBase: number;
  coneBase: number;
  poolBase: number;
  /** 0 = ignored, 1 = looked at: eases in and out. */
  focus: number;
  phase: number;
  /** Parts that are not meshes (points, lines): hidden while a souvenir is a ghost. */
  extras: THREE.Object3D[];
  restored: boolean;
  /** Progress of the restoration animation: 1 = finished. */
  progress: number;
  solid: Map<THREE.Mesh, THREE.Material | THREE.Material[]>;
};

export type Area = {
  id: string;
  name: string;
  group: THREE.Group;
  colliders: Collider[];
  interactables: THREE.Object3D[];
  stations: Station[];
  /** The objects of the secret quest that stand in this area, if any. */
  quest?: QuestProps;
  /** « Le Mur de l'Oubli » on the far wall of its room in the « Galerie haute ». */
  arcade?: Arcade;
  /** The security room of the Cyber Escape mission, in the « Galerie haute ». */
  cyber?: SocRoom;
  /** The guard who works in that security room (museum only). */
  guard?: Guard;
  /** The hostess of a games' room (the Mur hall, the casino): she welcomes the visitor (hostess.ts). */
  hostess?: Hostess;
  /** The archive cabinets of the brick room, one per room of the museum. */
  archives?: MurArchives;
  /** « Casino des Souvenirs — 2046 », in the « Galerie haute »: the wheel and Nova. */
  casino?: CasinoRoom;
  /** The floor hatch of the brick room, down to « Le couloir sombre » (hatch.ts). */
  hatch?: Hatch;
  ambient: THREE.HemisphereLight;
  ambientBase: number;
  /** `feet` is the height of the visitor's feet: in the rotunda, it says whether they are under the balcony or on it. */
  constrain(p: THREE.Vector3, feet?: number): void;
  /** Height of the floor under a point: 0 everywhere except on the rotunda's podium, its stairs and its balcony. */
  ground(x: number, z: number, feet?: number): number;
  /** Height of the ceiling above a point: lower in the doorways. A jump cannot go through it. */
  ceiling(x: number, z: number, feet?: number): number;
  trigger(p: THREE.Vector3, feet?: number): Target | null;
  /** Where a visitor coming from `from` appears; `y` when they arrive above the floor (on the balcony). */
  spawn(from?: string): { x: number; z: number; yaw: number; y?: number };
  tick(time: number, dt: number, look: Look): void;
};

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

const std = (color: number, roughness: number, metalness = 0, extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });

function add<T extends THREE.Object3D>(parent: THREE.Object3D, child: T, x = 0, y = 0, z = 0): T {
  child.position.set(x, y, z);
  parent.add(child);
  return child;
}

/** A mesh that cannot be seen but can be pointed at (the thing a visitor "clicks"). */
function proxy(geometry: THREE.BufferGeometry, target: Target) {
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
  mesh.userData.target = target;
  return mesh;
}

/** Pushes the visitor, feet at height `feet`, out of anything solid at that height. */
export function collide(p: THREE.Vector3, colliders: Collider[], feet = 0) {
  for (const c of colliders) {
    if (c.below !== undefined && feet > c.below) continue;
    if ("r" in c) {
      const dx = p.x - c.x;
      const dz = p.z - c.z;
      const distance = Math.hypot(dx, dz) || 0.0001;
      const min = c.r + PLAYER_RADIUS;
      if (distance < min) {
        p.x = c.x + (dx / distance) * min;
        p.z = c.z + (dz / distance) * min;
      }
    } else {
      const nx = clamp(p.x, c.x0, c.x1);
      const nz = clamp(p.z, c.z0, c.z1);
      const dx = p.x - nx;
      const dz = p.z - nz;
      const distance = Math.hypot(dx, dz);
      if (distance === 0) {
        // Inside the box: leave by the nearest side.
        const exits = [p.x - c.x0, c.x1 - p.x, p.z - c.z0, c.z1 - p.z];
        const side = exits.indexOf(Math.min(...exits));
        if (side === 0) p.x = c.x0 - PLAYER_RADIUS;
        else if (side === 1) p.x = c.x1 + PLAYER_RADIUS;
        else if (side === 2) p.z = c.z0 - PLAYER_RADIUS;
        else p.z = c.z1 + PLAYER_RADIUS;
      } else if (distance < PLAYER_RADIUS) {
        p.x = nx + (dx / distance) * PLAYER_RADIUS;
        p.z = nz + (dz / distance) * PLAYER_RADIUS;
      }
    }
  }
}

const additive = (map: THREE.Texture | null, color: number, opacity: number) =>
  new THREE.MeshBasicMaterial({
    map,
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
  });

// ---------------------------------------------------------------------------
// The rotunda
// ---------------------------------------------------------------------------

/** The miniature museum in the portal, as the engine drives it. */
export type Overview = {
  /** Where the camera looks: the whole miniature (null) or one of its rooms. */
  centreOf(slug: string | null, out: THREE.Vector3): THREE.Vector3;
  viewAngle(slug: string): number;
  pickables: THREE.Object3D[];
  setHover(slug: string | null): void;
  setSelected(slug: string | null): void;
  setSaved(ids: readonly string[]): void;
  /** 0 = closed, 1 = the miniature museum is fully shown. */
  reveal(): number;
};

export type Rotunda = Area & { overview: Overview };

export function buildRotunda(rooms: RoomInfo[], exhibits: Exhibit3D[], highQuality: boolean): Rotunda {
  const group = new THREE.Group();
  const colliders: Collider[] = [];
  const interactables: THREE.Object3D[] = [];
  const doors = rooms.map((room, index) => {
    const angle = doorAngle(index, rooms.length); // first room straight ahead
    return { room, angle, dx: Math.cos(angle), dz: Math.sin(angle) };
  });

  // Floor: polished dark stone with inlaid lines leading to each door.
  const floorMap = floorTexture(doors.map((d) => d.angle));
  const floor = new THREE.Mesh(new THREE.CircleGeometry(R + 0.2, 72), std(0xffffff, 0.32, 0.25, { map: floorMap }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  // Curved wall, left open at each doorway: the rooms' doors on the floor, the games' doors on the balcony.
  const wall = std(0x23253a, 0.92, 0, { side: THREE.BackSide });
  const delta = Math.asin((DOOR_W / 2 + 0.14) / R);
  const galleryDelta = Math.asin((GALLERY.doorW / 2 + 0.14) / R);
  const openings = [
    ...doors.map((d) => ({ angle: d.angle, half: delta, y0: 0, y1: DOOR_H })),
    ...GALLERY_ROOMS.map((g) => ({ angle: g.angle, half: galleryDelta, y0: GALLERY.floor, y1: GALLERY.floor + GALLERY.doorH })),
  ];
  // Cut the circle wherever an opening starts or ends; each slice of wall is solid except where an opening crosses it.
  const TAU = Math.PI * 2;
  const norm = (a: number) => ((a % TAU) + TAU) % TAU;
  const cuts = [...new Set(openings.flatMap((o) => [norm(o.angle - o.half), norm(o.angle + o.half)]).map((a) => Math.round(a * 1e6) / 1e6))].sort((a, b) => a - b);
  cuts.forEach((from, i) => {
    const to = i + 1 < cuts.length ? cuts[i + 1] : cuts[0] + TAU;
    const middle = (from + to) / 2;
    const holes = openings
      .filter((o) => Math.abs(Math.atan2(Math.sin(middle - o.angle), Math.cos(middle - o.angle))) < o.half)
      .sort((a, b) => a.y0 - b.y0);
    let y = 0;
    const solid: [number, number][] = [];
    for (const hole of holes) {
      if (hole.y0 > y) solid.push([y, hole.y0]);
      y = Math.max(y, hole.y1);
    }
    if (y < H) solid.push([y, H]);
    for (const [y0, y1] of solid) {
      const piece = new THREE.Mesh(
        new THREE.CylinderGeometry(R, R, y1 - y0, Math.max(2, Math.ceil((to - from) * 16)), 1, true, Math.PI / 2 - to, to - from),
        wall,
      );
      piece.receiveShadow = true;
      add(group, piece, 0, (y0 + y1) / 2, 0);
    }
  });

  // Cornice and dome with an oculus: the one idea borrowed from bright architecture.
  const corniceStone = std(0xc9c6bd, 0.7, 0, { emissive: 0xaab4ff, emissiveIntensity: 0 });
  const cornice = new THREE.Mesh(new THREE.TorusGeometry(R - 0.08, 0.14, 10, 96), corniceStone);
  cornice.rotation.x = Math.PI / 2;
  add(group, cornice, 0, H, 0);
  const DOME = 5.6;
  const SWEEP = (Math.PI / 2) * 0.86;
  const profile = Array.from({ length: 18 }, (_, i) => {
    const a = (i / 17) * SWEEP;
    return new THREE.Vector2(R * Math.cos(a), H + DOME * Math.sin(a));
  });
  add(group, new THREE.Mesh(new THREE.LatheGeometry(profile, 72), std(0x1a1c2e, 1, 0, { side: THREE.BackSide })));
  const oculusRadius = R * Math.cos(SWEEP);
  const oculusY = H + DOME * Math.sin(SWEEP);
  const sky = new THREE.Mesh(new THREE.CircleGeometry(oculusRadius + 0.05, 48), new THREE.MeshBasicMaterial({ color: 0xeaf0ff, fog: false }));
  sky.rotation.x = Math.PI / 2;
  add(group, sky, 0, oculusY + 0.02, 0);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(oculusRadius, 0.1, 8, 64), std(0xc9c6bd, 0.6));
  rim.rotation.x = Math.PI / 2;
  add(group, rim, 0, oculusY, 0);

  // The shaft of daylight falling from the oculus, and its pool on the floor.
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(oculusRadius * 0.95, oculusRadius * 1.55, oculusY, 48, 1, true),
    additive(null, 0xbfd0ff, 0.055),
  );
  add(group, shaft, 0, oculusY / 2, 0);
  const pool = new THREE.Mesh(new THREE.CircleGeometry(5, 48), additive(glowTexture("214,226,255"), 0xffffff, 0.3));
  pool.rotation.x = -Math.PI / 2;
  add(group, pool, 0, 0.015, 0);

  // Ring of pale stone columns: they catch the daylight and throw long shadows.
  const stone = std(0xb4b1a8, 0.8, 0, { emissive: 0xffd9a8, emissiveIntensity: 0 });
  for (const { x, z, angle } of columnSpots(rooms.length)) {
    const column = new THREE.Group();
    const shaftMesh = add(column, new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.46, H - 0.7, 24), stone), 0, H / 2, 0);
    shaftMesh.castShadow = true;
    shaftMesh.receiveShadow = true;
    add(column, new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.35, 1.1), stone), 0, 0.175, 0).castShadow = true;
    add(column, new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.35, 1.15), stone), 0, H - 0.175, 0);
    column.rotation.y = -angle;
    add(group, column, x, 0, z);
    colliders.push({ x, z, r: 0.62 });
  }

  // Benches, planters, lamp posts, the rooms' banners and the compass rose around the podium.
  const decor = buildRotundaDecor(rooms.map((room) => themeOf(room.slug).tint));
  group.add(decor.group);
  colliders.push(...decor.colliders);

  // Around the wall, 4 m up: the balcony of the games, and the two flights of stairs that lead to it.
  const gallery = buildGallery(highQuality);
  group.add(gallery.group);
  interactables.push(...gallery.interactables);

  // Under the oculus: the podium, its stairs, and the portal that shows the whole museum in miniature.
  const podium = buildPodium(doors.map((d) => d.angle), highQuality);
  group.add(podium.group);
  colliders.push(...STAIR_WALLS);
  const portal = buildPortal(highQuality);
  add(group, portal.group, 0, PODIUM.height, 0);
  colliders.push({ x: 0, z: 0, r: PORTAL.solid });
  const miniature = buildMiniature(rooms, exhibits, floorMap);
  portal.tray.add(miniature.group);
  const trayHeight = PODIUM.height + PORTAL.pivot;
  interactables.push(
    add(group, proxy(new THREE.BoxGeometry(PORTAL.ring * 2 + 0.5, PORTAL.ring * 2 + 0.9, 1.5), { kind: "portal", name: "Explorer le musée" }), 0, trayHeight - 0.2, 0),
  );
  let reveal = 0;
  let near = 0;
  let archGlow = 0;

  // Doorways: a real opening with a short passage; brass frame and a lit sign.
  const frame = std(0x9a8250, 0.36, 0.9);
  for (const door of doors) {
    const g = new THREE.Group();
    g.rotation.y = Math.atan2(-door.dx, -door.dz); // the passage runs along local -z
    const open = door.room.open;
    const mid = -(R + LANE / 2 - 0.3);
    const passage = std(0x1c1e30, 0.9);
    const lane = add(g, new THREE.Mesh(new THREE.PlaneGeometry(DOOR_W + 0.4, LANE), std(0x171928, 0.4, 0.2)), 0, 0.006, mid);
    lane.rotation.x = -Math.PI / 2;
    const top = add(g, new THREE.Mesh(new THREE.PlaneGeometry(DOOR_W + 0.4, LANE), passage), 0, DOOR_H, mid);
    top.rotation.x = Math.PI / 2;
    for (const side of [-1, 1]) {
      add(g, new THREE.Mesh(new THREE.BoxGeometry(0.2, DOOR_H, LANE), passage), side * (DOOR_W / 2 + 0.1), DOOR_H / 2, mid);
      add(g, new THREE.Mesh(new THREE.BoxGeometry(0.3, DOOR_H + 0.3, 0.55), frame), side * (DOOR_W / 2 + 0.15), (DOOR_H + 0.3) / 2, -(R - 0.2));
    }
    add(g, new THREE.Mesh(new THREE.BoxGeometry(DOOR_W + 0.9, 0.32, 0.55), frame), 0, DOOR_H + 0.16, -(R - 0.2));
    add(
      g,
      new THREE.Mesh(new THREE.PlaneGeometry(DOOR_W, DOOR_H), new THREE.MeshBasicMaterial({ map: portalTexture(open, themeOf(door.room.slug).tint), fog: false })),
      0,
      DOOR_H / 2,
      -(R + LANE - 0.35),
    );
    add(
      g,
      new THREE.Mesh(
        new THREE.PlaneGeometry(3.4, 1.06),
        new THREE.MeshBasicMaterial({
          map: signTexture(door.room.name, open ? undefined : "Bientôt en 3D"),
          transparent: true,
          toneMapped: false,
          fog: false,
        }),
      ),
      0,
      DOOR_H + 1.05,
      // On the balcony's parapet, right above the doorway; the sign is flat and the parapet curved, so it stands
      // far enough in front for its ends not to sink into the stone.
      -(GALLERY.inner - 0.04 - (GALLERY.inner - Math.sqrt(GALLERY.inner ** 2 - 1.7 ** 2))),
    );
    const target: Target = { kind: "door", slug: door.room.slug, name: door.room.name, open };
    const doorProxy = add(g, proxy(new THREE.PlaneGeometry(DOOR_W, DOOR_H), target), 0, DOOR_H / 2, -(R - 0.3));
    doorProxy.userData.upstairs = false;
    interactables.push(doorProxy);
    if (open) {
      add(g, new THREE.PointLight(themeOf(door.room.slug).accent, 30, 11, 2), 0, 2.3, -(R + 1.4));
    } else {
      // A rope across the doorway: this room is not open in 3D yet.
      for (const side of [-1, 1]) {
        add(g, new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 1.0, 12), frame), side * 1.05, 0.5, -(R - 0.9));
      }
      const rope = add(g, new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.1, 8), std(0x8a2433, 0.8)), 0, 0.88, -(R - 0.9));
      rope.rotation.z = Math.PI / 2;
      colliders.push({ x: door.dx * (R - 0.9), z: door.dz * (R - 0.9), r: 1.05, below: UPSTAIRS_FEET });
    }
    group.add(g);
  }

  // Dust drifting in the shaft of daylight: the room is never perfectly still.
  const MOTES = 170;
  const motePositions = new Float32Array(MOTES * 3);
  const moteSpeeds = Float32Array.from({ length: MOTES }, () => 0.02 + Math.random() * 0.06);
  for (let i = 0; i < MOTES; i += 1) {
    const radius = 0.3 + Math.random() * 2.3;
    const angle = Math.random() * Math.PI * 2;
    motePositions.set([Math.cos(angle) * radius, 0.4 + Math.random() * (oculusY - 0.6), Math.sin(angle) * radius], i * 3);
  }
  const moteGeometry = new THREE.BufferGeometry();
  const moteAttribute = new THREE.BufferAttribute(motePositions, 3);
  moteAttribute.setUsage(THREE.DynamicDrawUsage);
  moteGeometry.setAttribute("position", moteAttribute);
  const motes = new THREE.Points(
    moteGeometry,
    new THREE.PointsMaterial({ color: 0xfff3dd, size: 0.028, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }),
  );
  motes.frustumCulled = false;
  group.add(motes);

  // Light: a dim cool fill, and the daylight from the oculus (the only shadow caster).
  const ambient = new THREE.HemisphereLight(0x9aa4d8, 0x0b0c14, 0.42);
  group.add(ambient);
  // As bright on the floor as before the rotunda was raised to make room for the balcony (the light fades with the square of the distance).
  // Its cone reaches the wall (0.5 rad when the rotunda was 22 m across).
  const sun = new THREE.SpotLight(0xfff1dc, 620 * ((oculusY + 3) / 15.97) ** 2, 40, Math.atan(R / (oculusY + 3)), 0.75, 2);
  sun.position.set(1.2, oculusY + 3, 0.8);
  sun.target.position.set(0, 0, 0);
  if (highQuality) {
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 3;
    sun.shadow.camera.far = 30;
    sun.shadow.bias = -0.0006;
  }
  group.add(sun, sun.target);

  const limit = R - PLAYER_RADIUS - 0.05;
  const half = DOOR_W / 2 - PLAYER_RADIUS + 0.1;

  return {
    id: "rotonde",
    name: "Rotonde",
    group,
    colliders,
    interactables,
    stations: [],
    ambient,
    ambientBase: 0.42,
    overview: {
      centreOf: (slug, out) => {
        miniature.centreOf(slug, out);
        out.y += trayHeight;
        return out;
      },
      viewAngle: miniature.viewAngle,
      pickables: miniature.pickables,
      setHover: miniature.setHover,
      setSelected: miniature.setSelected,
      setSaved: miniature.setSaved,
      reveal: () => reveal,
    },
    ground: rotundaGround,
    ceiling: rotundaCeiling,
    constrain(p, feet = 0) {
      podiumConstrain(p);
      parapetConstrain(p, feet);
      const distance = Math.hypot(p.x, p.z);
      if (distance <= limit) return;
      if (upstairs(feet)) {
        // On the balcony: the wall, except in front of the games' doors.
        for (const room of GALLERY_ROOMS) {
          const { forward, lateral, dx, dz } = alongDoor(p, room.angle);
          const side = GALLERY.doorW / 2 - PLAYER_RADIUS + 0.05;
          if (forward > 0 && Math.abs(lateral) < side + 0.25) {
            const l = clamp(lateral, -side, side);
            const f = Math.min(forward, R + GALLERY.lane - 0.9);
            p.x = dx * f - dz * l;
            p.z = dz * f + dx * l;
            return;
          }
        }
        p.x *= limit / distance;
        p.z *= limit / distance;
        return;
      }
      for (const door of doors) {
        if (!door.room.open) continue;
        const forward = p.x * door.dx + p.z * door.dz;
        const lateral = -p.x * door.dz + p.z * door.dx;
        if (forward > 0 && Math.abs(lateral) < half + 0.25) {
          const l = clamp(lateral, -half, half);
          const f = Math.min(forward, R + LANE - 1.2);
          p.x = door.dx * f - door.dz * l;
          p.z = door.dz * f + door.dx * l;
          return;
        }
      }
      p.x *= limit / distance;
      p.z *= limit / distance;
    },
    trigger(p, feet = 0) {
      if (upstairs(feet)) {
        for (const room of GALLERY_ROOMS) {
          const { forward, lateral } = alongDoor(p, room.angle);
          if (forward > R + 0.7 && Math.abs(lateral) < GALLERY.doorW / 2) return { kind: "door", slug: room.slug, name: room.name, open: true };
        }
        return null;
      }
      for (const door of doors) {
        if (!door.room.open) continue;
        const forward = p.x * door.dx + p.z * door.dz;
        const lateral = -p.x * door.dz + p.z * door.dx;
        if (forward > R + 0.9 && Math.abs(lateral) < DOOR_W / 2) {
          return { kind: "door", slug: door.room.slug, name: door.room.name, open: true };
        }
      }
      return null;
    },
    spawn(from) {
      // Back from a room of the gallery: on the balcony, in front of its door.
      const above = galleryRoom(from);
      if (above) return balconySpawn(above);
      const door = doors.find((d) => d.room.slug === from);
      // Arriving in the museum: between two columns, facing the stairs and the portal above them
      // (the gallery's stairs start just behind, against the wall).
      if (!door) return { ...ARRIVAL };
      // Coming back from a room: just inside its doorway, facing the centre.
      return { x: door.dx * (R - 2.6), z: door.dz * (R - 2.6), yaw: Math.atan2(door.dx, door.dz) };
    },
    tick(time, dt, look) {
      // The portal answers the visitor: its light grows as they climb towards it.
      const distance = Math.hypot(look.x, look.z);
      const nearGoal = THREE.MathUtils.clamp((ARRIVAL.z - 0.1 - distance) / (ARRIVAL.z - 3.1), 0, 1);
      near += (nearGoal - near) * (1 - Math.exp(-dt * 3));
      // Opening takes a little over two seconds, closing is quicker.
      reveal = THREE.MathUtils.clamp(reveal + (look.overview ? dt / 2.3 : -dt / 1.1), 0, 1);
      portal.tick(time, dt, near, reveal);
      miniature.tick(time, dt, reveal);
      // While the museum is shown, the architecture itself lights up: columns, cornice, stairs.
      archGlow += (THREE.MathUtils.smoothstep(reveal, 0.25, 0.9) - archGlow) * (1 - Math.exp(-dt * 5));
      stone.emissiveIntensity = 0.16 * archGlow;
      corniceStone.emissiveIntensity = 0.5 * archGlow;
      podium.tick(time, archGlow);
      gallery.tick(time, archGlow);
      for (let i = 0; i < MOTES; i += 1) {
        let y = motePositions[i * 3 + 1] + moteSpeeds[i] * dt;
        if (y > oculusY - 0.2) y = 0.4;
        motePositions[i * 3 + 1] = y;
      }
      moteAttribute.needsUpdate = true;
      motes.rotation.y = time * 0.02;
      (shaft.material as THREE.MeshBasicMaterial).opacity = 0.05 + 0.012 * Math.sin(time * 0.4);
    },
  };
}

// ---------------------------------------------------------------------------
// An exhibition room
// ---------------------------------------------------------------------------

const ghostMaterial = new THREE.MeshBasicMaterial({ color: 0x8f9bff, wireframe: true, transparent: true, opacity: 0.32 });

function buildStation(exhibit: Exhibit3D, highQuality: boolean): { group: THREE.Group; station: Station } {
  const group = new THREE.Group();
  const futur = exhibit.kind === "futur";

  const pedestal = add(group, new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.0, 0.9), std(0x2b2d47, 0.55, 0.1)), 0, 0.5, 0);
  pedestal.receiveShadow = true;
  add(group, new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.05, 0.96), std(0x9a8250, 0.36, 0.9)), 0, 1.025, 0);

  // Glass case with fine metal edges.
  const glassGeometry = new THREE.BoxGeometry(0.86, 0.92, 0.86);
  const glass = new THREE.Mesh(
    glassGeometry,
    std(0xffffff, 0.04, 0, { transparent: true, opacity: 0.09, depthWrite: false, envMapIntensity: 2.2 }),
  );
  add(group, glass, 0, 1.51, 0);
  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(glassGeometry),
    new THREE.LineBasicMaterial({ color: 0xb8bce0, transparent: true, opacity: 0.5 }),
  );
  add(group, edges, 0, 1.51, 0);

  // The object itself, turning slowly inside the case.
  const object = makeObject(exhibit.id);
  const spin = add(group, new THREE.Group(), 0, 1.5, 0);
  spin.add(object.group);

  // The label on the front of the pedestal (always readable: it is not lit by the scene).
  add(
    group,
    new THREE.Mesh(
      new THREE.PlaneGeometry(0.8, 0.3125),
      new THREE.MeshBasicMaterial({ map: plaqueTexture(exhibit.year, exhibit.title, exhibit.kind), toneMapped: false }),
    ),
    0,
    0.7,
    0.456,
  );

  // Spotlight from the ceiling, its visible cone and its pool on the floor.
  let light: THREE.SpotLight | null = null;
  if (highQuality) {
    light = new THREE.SpotLight(0xfff4e0, 70, 9, 0.34, 0.85, 2);
    light.position.set(0, ROOM_H - 0.15, 0.7);
    light.target.position.set(0, 1.3, 0);
    group.add(light, light.target);
  }
  const coneHeight = ROOM_H - 1.6;
  const cone = add(
    group,
    new THREE.Mesh(new THREE.CylinderGeometry(0.05, 1.0, coneHeight, 28, 1, true), additive(null, 0xfff1d8, 0.05)),
    0,
    1.6 + coneHeight / 2,
    0,
  );
  const pool = add(group, new THREE.Mesh(new THREE.CircleGeometry(1.7, 40), additive(glowTexture(), 0xffffff, 0.34)), 0, 0.014, 0);
  pool.rotation.x = -Math.PI / 2;

  // A ring of light that sweeps outwards when a souvenir is restored.
  const ring = add(group, new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.012, 8, 64), additive(null, 0xb9c4ff, 0)), 0, 1.5, 0);
  ring.rotation.x = Math.PI / 2;

  const proxyMesh = add(
    group,
    proxy(new THREE.BoxGeometry(1.0, 2.1, 1.0), { kind: "exhibit", id: exhibit.id, title: exhibit.title }),
    0,
    1.05,
    0,
  );
  group.userData.proxy = proxyMesh;

  const station: Station = {
    id: exhibit.id,
    futur,
    object,
    spin,
    centre: new THREE.Vector3(),
    light,
    cone,
    pool,
    ring,
    edges,
    lightBase: 70,
    coneBase: 0.05,
    poolBase: 0.34,
    focus: 0,
    phase: Math.random() * 6,
    extras: [],
    restored: !futur,
    progress: 1,
    solid: new Map(),
  };
  if (futur) {
    // A fading memory: a faint wireframe ghost in near darkness. A real asset may replace part
    // of the model after the room is built (assets.ts): it is then dressed like the rest.
    const dress = () => {
      object.group.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          if (!station.solid.has(child)) station.solid.set(child, child.material);
        } else if (child instanceof THREE.Points || child instanceof THREE.Line || child instanceof THREE.Sprite) {
          if (!station.extras.includes(child)) station.extras.push(child);
        }
      });
      applyRestoration(station, station.restored ? station.progress : 0);
    };
    object.group.userData.onSwap = dress;
    dress();
  }
  return { group, station };
}

/** 0 = fading ghost, 1 = fully restored. Called every frame during the transformation. */
function applyRestoration(station: Station, progress: number) {
  const ease = 1 - Math.pow(1 - progress, 3);
  const solid = progress > 0.3;
  station.object.group.traverse((child) => {
    if (child instanceof THREE.Mesh && station.solid.has(child)) {
      child.material = solid ? (station.solid.get(child) ?? ghostMaterial) : ghostMaterial;
    }
  });
  station.spin.scale.setScalar(0.8 + 0.2 * ease + (progress < 1 ? 0.12 * Math.sin(progress * Math.PI) : 0));
  for (const extra of station.extras) extra.visible = solid;
  station.lightBase = 5 + 65 * ease;
  station.light?.color.setRGB(0.56 + 0.44 * ease, 0.61 + 0.35 * ease, 1 - 0.12 * ease);
  station.coneBase = 0.05 * ease;
  station.poolBase = 0.06 + 0.28 * ease;
  const flash = station.ring.material as THREE.MeshBasicMaterial;
  flash.opacity = progress > 0 && progress < 1 ? 0.9 * (1 - progress) : 0;
  station.ring.scale.setScalar(1 + progress * 3.2);
}

/** Marks souvenirs as saved; with `animate` the visitor watches them come back. */
export function setRestored(area: Area, savedIds: readonly string[], animate: boolean) {
  for (const station of area.stations) {
    if (!station.futur || station.restored || !savedIds.includes(station.id)) continue;
    station.restored = true;
    station.progress = animate ? 0.0001 : 1;
    if (!animate) applyRestoration(station, 1);
  }
}

/** The ceiling of each room: its own light and its own slow movement. Returns the animation. */
function buildCeiling(group: THREE.Group, theme: Theme): (time: number, dt: number) => void {
  const y = ROOM_H - 0.06;
  if (theme.ceiling === "stars") {
    const count = 420;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) positions.set([(Math.random() - 0.5) * ROOM_W, y - Math.random() * 0.5, -Math.random() * ROOM_D], i * 3);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const stars = new THREE.Points(geometry, new THREE.PointsMaterial({ color: 0xdfe6ff, size: 0.055, transparent: true, opacity: 0.9, fog: false }));
    group.add(stars);
    return (time) => (stars.material.opacity = 0.75 + 0.15 * Math.sin(time * 0.7));
  }
  if (theme.ceiling === "cells") {
    // Santé: soft round lights, breathing slowly like living cells.
    const glowMap = glowTexture(theme.glow);
    const discs = Array.from({ length: 16 }, (_, i) => {
      const disc = new THREE.Mesh(new THREE.CircleGeometry(0.7 + Math.random() * 0.9, 32), additive(glowMap, 0xffffff, 0.5));
      disc.rotation.x = Math.PI / 2;
      add(group, disc, (Math.random() - 0.5) * (ROOM_W - 3), y - i * 0.002, -1.5 - (i / 16) * (ROOM_D - 3) - Math.random());
      return disc;
    });
    return (time) => discs.forEach((disc, i) => ((disc.material as THREE.MeshBasicMaterial).opacity = 0.32 + 0.2 * Math.sin(time * 0.6 + i * 1.9)));
  }
  if (theme.ceiling === "canopy") {
    // Planète: a long glass roof with daylight behind it, and pollen in the air.
    const sky = new THREE.Mesh(
      new THREE.PlaneGeometry(4.6, ROOM_D - 3),
      new THREE.MeshBasicMaterial({ color: 0xbfe9d6, fog: false, toneMapped: false }),
    );
    sky.rotation.x = Math.PI / 2;
    add(group, sky, 0, y, -ROOM_D / 2);
    const beam = std(0x15201b, 0.8, 0.3);
    for (let i = 0; i <= 8; i += 1) add(group, new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.12, 0.1), beam), 0, y - 0.06, -1.5 - (i / 8) * (ROOM_D - 3));
    for (const x of [-2.35, 0, 2.35]) add(group, new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, ROOM_D - 3), beam), x, y - 0.07, -ROOM_D / 2);
    const count = 220;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) positions.set([(Math.random() - 0.5) * 6, 0.6 + Math.random() * (ROOM_H - 1), -1 - Math.random() * (ROOM_D - 2)], i * 3);
    const geometry = new THREE.BufferGeometry();
    const attribute = new THREE.BufferAttribute(positions, 3);
    attribute.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute("position", attribute);
    const pollen = new THREE.Points(
      geometry,
      new THREE.PointsMaterial({ color: 0xeaffc8, size: 0.03, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }),
    );
    pollen.frustumCulled = false;
    group.add(pollen);
    return (time, dt) => {
      for (let i = 0; i < count; i += 1) {
        positions[i * 3] += Math.sin(time * 0.3 + i) * 0.02 * dt;
        let height = positions[i * 3 + 1] - (0.02 + (i % 7) * 0.004) * dt;
        if (height < 0.3) height = ROOM_H - 0.4;
        positions[i * 3 + 1] = height;
      }
      attribute.needsUpdate = true;
    };
  }
  if (theme.ceiling === "circuits") {
    // Numérique: copper tracks on the ceiling, with signals running along them.
    const points: number[] = [];
    const tracks: { from: THREE.Vector3; to: THREE.Vector3 }[] = [];
    for (let i = 0; i < 46; i += 1) {
      let x = (Math.random() - 0.5) * (ROOM_W - 1);
      let z = -0.5 - Math.random() * (ROOM_D - 1);
      for (let k = 0; k < 4; k += 1) {
        const nx = k % 2 === 0 ? x : clamp(x + (Math.random() - 0.5) * 5, -ROOM_W / 2 + 0.4, ROOM_W / 2 - 0.4);
        const nz = k % 2 === 0 ? clamp(z - 1 - Math.random() * 4, -ROOM_D + 0.4, -0.4) : z;
        points.push(x, y, z, nx, y, nz);
        if (k === 0) tracks.push({ from: new THREE.Vector3(x, y - 0.01, z), to: new THREE.Vector3(nx, y - 0.01, nz) });
        x = nx;
        z = nz;
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(points), 3));
    const lines = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color: theme.accent, transparent: true, opacity: 0.55, fog: false }));
    group.add(lines);
    const signal = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, toneMapped: false });
    const signals = tracks.slice(0, 18).map((track) => ({ track, mesh: add(group, new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.02, 0.07), signal)) }));
    return (time) => {
      lines.material.opacity = 0.45 + 0.12 * Math.sin(time * 0.9);
      signals.forEach(({ track, mesh }, i) => mesh.position.lerpVectors(track.from, track.to, (time * 0.25 + i * 0.173) % 1));
    };
  }
  // Société: warm lanterns hanging at different heights, as in a hall where people gather.
  const lanterns = Array.from({ length: 11 }, (_, i) => {
    const pivot = add(group, new THREE.Group(), (i % 3 === 0 ? 0 : i % 3 === 1 ? -1.7 : 1.7) + (Math.random() - 0.5) * 0.8, ROOM_H, -2 - (i / 11) * (ROOM_D - 4));
    const drop = 0.9 + Math.random() * 1.1;
    add(pivot, new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, drop, 6), std(0x15131a, 0.8)), 0, -drop / 2, 0);
    add(pivot, new THREE.Mesh(new THREE.SphereGeometry(0.16, 20, 14), new THREE.MeshBasicMaterial({ color: 0xffd9a0, fog: false, toneMapped: false })), 0, -drop - 0.14, 0);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(theme.glow), transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    halo.scale.setScalar(1.5);
    add(pivot, halo, 0, -drop - 0.14, 0);
    return pivot;
  });
  return (time) => lanterns.forEach((pivot, i) => pivot.rotation.set(0.03 * Math.sin(time * 0.7 + i), 0, 0.035 * Math.sin(time * 0.55 + i * 2.1)));
}

const EDGE_IDLE = new THREE.Color(0xb8bce0);
const EDGE_FOCUS = new THREE.Color(0xfff1c8);

export function buildRoom(room: { slug: string; name: string }, exhibits: Exhibit3D[], highQuality: boolean, reducedMotion = false): Area {
  const group = new THREE.Group();
  const colliders: Collider[] = [];
  const interactables: THREE.Object3D[] = [];
  const stations: Station[] = [];
  const halfW = ROOM_W / 2;
  const theme = themeOf(room.slug);

  // The floor shows what the footsteps sound like here: stone, wood or metal, tinted with the room's colour.
  const surface = surfaceOf(room.slug);
  const floorMaterial = std(theme.floor, 0.36, 0.3);
  if (surface !== "marble") {
    floorMaterial.map = surfaceTexture(surface, ROOM_W, ROOM_D);
    floorMaterial.color.multiplyScalar(FLOOR_GAIN); // the texture is a middle grey: keep the room as dark as before
  }
  const floor = add(group, new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, ROOM_D), floorMaterial), 0, 0, -ROOM_D / 2);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  const ceiling = add(group, new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, ROOM_D), std(0x05060c, 1)), 0, ROOM_H, -ROOM_D / 2);
  ceiling.rotation.x = Math.PI / 2;

  // The walls are dressed as the room's theme says (hull plates, tiles, slats, glass, plaster), mapped
  // in metres so that joints run on from one piece of wall to the next.
  const dress = wallTexture(theme.walls);
  const wall = std(0xffffff, theme.walls === "tiles" ? 0.5 : theme.walls === "hull-panels" ? 0.6 : 0.92, theme.walls === "hull-panels" ? 0.35 : 0);
  wall.map = dress.texture;
  const sheet = (length: number, height: number, along: number, y: number) =>
    new THREE.Mesh(paintWall(new THREE.PlaneGeometry(length, height), dress, along, length, y - height / 2, height), wall);
  // One room has an opening in its left wall, closed by a panel that looks like the wall (the secret quest).
  const gap = room.slug === PASSAGE.room ? PASSAGE.gap : null;
  // Along the left wall the texture is shifted so that the opening's edges fall in the joints of Santé's tiles.
  const leftShift = -((-PASSAGE.gap.z1) % SANTE.tile);
  const leftAlong = (zAtStart: number) => -zAtStart + leftShift;
  const leftWall = (length: number, height: number, y: number, z: number) =>
    (add(group, sheet(length, height, leftAlong(z + length / 2), y), -halfW, y, z).rotation.y = Math.PI / 2);
  if (gap) {
    leftWall(-gap.z1, ROOM_H, ROOM_H / 2, gap.z1 / 2);
    leftWall(ROOM_D + gap.z0, ROOM_H, ROOM_H / 2, (gap.z0 - ROOM_D) / 2);
    leftWall(gap.z1 - gap.z0, ROOM_H - gap.h, (ROOM_H + gap.h) / 2, (gap.z0 + gap.z1) / 2);
  } else {
    leftWall(ROOM_D, ROOM_H, ROOM_H / 2, -ROOM_D / 2);
  }
  add(group, sheet(ROOM_D, ROOM_H, 0, ROOM_H / 2), halfW, ROOM_H / 2, -ROOM_D / 2).rotation.y = -Math.PI / 2;
  add(group, sheet(ROOM_W, ROOM_H, 0, ROOM_H / 2), 0, ROOM_H / 2, -ROOM_D);
  add(group, sheet(ROOM_W, ROOM_H, 0, ROOM_H / 2), 0, ROOM_H / 2, 0).rotation.y = Math.PI;
  /** Paints a piece of the left wall made elsewhere (the hidden panel) exactly like the wall around it. */
  const paintLeftWall = (geometry: THREE.BufferGeometry, zAtStart: number, length: number, y0: number, height: number) => {
    paintWall(geometry, dress, leftAlong(zAtStart), length, y0, height);
    return wall;
  };
  // A brass skirting line gives the dark room its edges; a line of the room's colour runs under the ceiling.
  const accentLine = new THREE.MeshBasicMaterial({ color: theme.accent, fog: false });
  const skirting = (w: number, x: number, z: number, rot: number) =>
    (add(group, new THREE.Mesh(new THREE.BoxGeometry(w, 0.12, 0.04), std(0x9a8250, 0.36, 0.9)), x, 0.06, z).rotation.y = rot);
  for (const [w, x, z, rot] of [
    [ROOM_D, -halfW + 0.03, -ROOM_D / 2, Math.PI / 2],
    [ROOM_D, halfW - 0.03, -ROOM_D / 2, Math.PI / 2],
    [ROOM_W, 0, -ROOM_D + 0.03, 0],
  ] as const) {
    if (gap && x < 0) {
      // The skirting stops on each side of the opening; the panel carries its own piece.
      skirting(-gap.z1, x, gap.z1 / 2, rot);
      skirting(ROOM_D + gap.z0, x, (gap.z0 - ROOM_D) / 2, rot);
    } else {
      skirting(w, x, z, rot);
    }
    add(group, new THREE.Mesh(new THREE.BoxGeometry(w, 0.035, 0.035), accentLine), x, ROOM_H - 0.55, z).rotation.y = rot;
  }

  const tickCeiling = buildCeiling(group, theme);
  // What makes the room its own place: a ship's hull, a clinic, a greenhouse, a data centre, an agora.
  const decor = buildRoomDecor(group, theme, { highQuality, reducedMotion });
  for (const prop of floorProps(room.slug)) colliders.push(prop);

  // The way back: a doorway in the wall behind the visitor.
  const frame = std(0x9a8250, 0.36, 0.9);
  for (const side of [-1, 1]) {
    add(group, new THREE.Mesh(new THREE.BoxGeometry(0.3, DOOR_H + 0.3, 0.4), frame), side * (DOOR_W / 2 + 0.15), (DOOR_H + 0.3) / 2, -0.1);
  }
  add(group, new THREE.Mesh(new THREE.BoxGeometry(DOOR_W + 0.9, 0.32, 0.4), frame), 0, DOOR_H + 0.16, -0.1);
  add(
    group,
    new THREE.Mesh(new THREE.PlaneGeometry(DOOR_W, DOOR_H), new THREE.MeshBasicMaterial({ map: portalTexture(true), fog: false })),
    0,
    DOOR_H / 2,
    -0.02,
  ).rotation.y = Math.PI;
  const sign = (title: string, subtitle: string | undefined, width: number) =>
    new THREE.Mesh(
      new THREE.PlaneGeometry(width, width * 0.3125),
      new THREE.MeshBasicMaterial({ map: signTexture(title, subtitle), transparent: true, toneMapped: false, fog: false }),
    );
  add(group, sign("Rotonde", undefined, 2.6), 0, DOOR_H + 0.85, -0.06).rotation.y = Math.PI;
  interactables.push(add(group, proxy(new THREE.PlaneGeometry(DOOR_W, DOOR_H), { kind: "exit", name: "Rotonde" }), 0, DOOR_H / 2, -0.2));
  interactables[0].rotation.y = Math.PI;

  // Wall lettering: the room's name, and the far wall for the souvenirs.
  add(group, sign(room.name, "2006 – 2026 · les réussites", 5.2), -halfW + 0.03, 3.3, -3.6).rotation.y = Math.PI / 2;
  add(group, sign("Souvenirs du futur", "2027 – 2046 · imaginés, à sauver", 6.4), 0, 3.9, -ROOM_D + 0.03);

  // Real exhibits line both walls in date order; the souvenirs wait at the far end.
  for (const slot of roomSlots(exhibits)) {
    const { group: stationGroup, station } = buildStation(slot.exhibit, highQuality);
    stationGroup.rotation.y = slot.rotation;
    add(group, stationGroup, slot.x, 0, slot.z);
    station.centre.set(slot.x, 1.5, slot.z);
    stations.push(station);
    interactables.push(stationGroup.userData.proxy as THREE.Object3D);
    colliders.push({ x0: slot.x - 0.5, x1: slot.x + 0.5, z0: slot.z - 0.5, z1: slot.z + 0.5 });
  }

  // The secret quest's objects, in the two rooms that have some.
  const quest = buildQuestProps(room.slug, highQuality, paintLeftWall) ?? undefined;
  if (quest) {
    group.add(quest.group);
    colliders.push(...quest.colliders);
    interactables.push(...quest.interactables);
  }

  const ambientBase = (highQuality ? 0.5 : 0.9) * theme.light.strength;
  const ambient = new THREE.HemisphereLight(theme.light.sky, theme.light.ground, ambientBase);
  group.add(ambient);
  let fill: THREE.DirectionalLight | null = null;
  if (!highQuality) {
    // Phones: one soft light instead of a spotlight per exhibit.
    fill = new THREE.DirectionalLight(0xfff0dd, 1.6);
    fill.position.set(2, ROOM_H, 3);
    group.add(fill);
  }
  const way = quest?.way;
  const allowed = { x: 0, z: 0 };
  let gloom = 0; // 0 in the room, 1 at the bottom of the hidden stairs: the room's own light does not reach there

  const area: Area = {
    id: room.slug,
    name: room.name,
    group,
    colliders,
    interactables,
    stations,
    quest,
    ambient,
    ambientBase,
    ground: way ? passageGround : () => 0,
    ceiling: (x, z) => (way ? passageCeiling(x, z) : null) ?? (z > -0.3 ? DOOR_H : ROOM_H),
    constrain(p) {
      const inDoorway = Math.abs(p.x) < DOOR_W / 2 - PLAYER_RADIUS + 0.1;
      allowed.x = clamp(p.x, -halfW + PLAYER_RADIUS, halfW - PLAYER_RADIUS);
      allowed.z = clamp(p.z, -ROOM_D + PLAYER_RADIUS, inDoorway ? 0.2 : -PLAYER_RADIUS - 0.2);
      // Behind the wall, or stepping into its opening: the hidden passage decides.
      if (way && keepInPassage(p, allowed, way.panelOpen(), way.doorOpen())) return;
      p.x = allowed.x;
      p.z = allowed.z;
    },
    trigger(p) {
      // Past the open armoured door, the light at the end of the tunnel leads to the archives.
      if (way?.doorOpen() && inPassage(p.x) && p.x < PASSAGE.door.x - 0.55) return { kind: "exit", name: ARCHIVE.name, to: ARCHIVE.id };
      return p.z > -0.35 && Math.abs(p.x) < DOOR_W / 2 ? { kind: "exit", name: "Rotonde" } : null;
    },
    spawn(from) {
      // Back from the archives: in the corridor, the door behind, the maze ahead (towards +x).
      if (way && from === ARCHIVE.id) return { x: PASSAGE.door.x + 1.3, z: PASSAGE.door.z, yaw: -Math.PI / 2 };
      return { x: 0, z: -2.6, yaw: 0 };
    },
    tick(time, dt, look) {
      const ease = 1 - Math.exp(-dt * 7);
      for (const station of stations) {
        const inspected = station.id === look.inspectId;
        // The object keeps turning, but almost stops while you study it.
        station.spin.rotation.y += dt * 0.35 * (inspected ? 1 - 0.85 * look.k : 1);
        station.object.tick?.(time);
        if (station.restored && station.progress < 1) {
          station.progress = Math.min(1, station.progress + dt / 1.8);
          applyRestoration(station, station.progress);
        }
        // A case answers when you look at it; the others step back during an examination.
        station.focus += ((inspected || station.id === look.focusId ? 1 : 0) - station.focus) * ease;
        const f = station.focus;
        const dim = inspected ? 0 : look.k;
        if (station.light) {
          station.light.intensity = station.lightBase * (1 + 0.45 * f) * (1 - 0.6 * dim) * (1 + 0.03 * Math.sin(time * 1.3 + station.phase));
        }
        (station.cone.material as THREE.MeshBasicMaterial).opacity = station.coneBase * (1 + 0.8 * f) * (1 - 0.6 * dim);
        (station.pool.material as THREE.MeshBasicMaterial).opacity = station.poolBase * (1 + 0.3 * f) * (1 - 0.5 * dim);
        station.edges.material.opacity = 0.5 + 0.5 * f;
        station.edges.material.color.copy(EDGE_IDLE).lerp(EDGE_FOCUS, f);
      }
      tickCeiling(time, dt);
      decor.tick(time, dt);
      quest?.tick(time, dt);
      if (way) {
        gloom += (passageGloom(look.x, look.z) - gloom) * (1 - Math.exp(-dt * 3));
        // Very dark down there on a computer: only the flashlight shows anything. Phones, which have no
        // ultraviolet light to follow the marks, keep more of the room's light.
        area.ambientBase = ambientBase * (1 - (highQuality ? 0.9 : 0.25) * gloom);
        if (fill) fill.intensity = 1.6 * (1 - 0.4 * gloom);
      }
    },
  };
  return area;
}
