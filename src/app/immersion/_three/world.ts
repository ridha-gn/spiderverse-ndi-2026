// The museum's architecture: a circular rotunda and exhibition rooms, built
// from real geometry (floors, walls, columns, dome, doorways, glass cases).
// Each area also knows where the visitor may walk (colliders), which doorways
// lead somewhere (triggers) and what can be examined (interactables).
//
// Units are metres. The visitor's eyes are 1.65 m above the floor.

import * as THREE from "three";
import { makeObject, type ExhibitObject } from "./objects";
import { floorTexture, glowTexture, plaqueTexture, portalTexture, signTexture } from "./textures";

export type Exhibit3D = { id: string; kind: "reel" | "futur"; year: number; title: string; icon: string };
export type RoomInfo = { slug: string; name: string; open: boolean };

export type Target =
  | { kind: "exhibit"; id: string; title: string }
  | { kind: "door"; slug: string; name: string; open: boolean }
  | { kind: "exit"; name: string };

type Collider = { x: number; z: number; r: number } | { x0: number; x1: number; z0: number; z1: number };

export type Station = {
  id: string;
  futur: boolean;
  object: ExhibitObject;
  spin: THREE.Group;
  light: THREE.SpotLight | null;
  cone: THREE.Mesh;
  pool: THREE.Mesh;
  ring: THREE.Mesh;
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
  constrain(p: THREE.Vector3): void;
  trigger(p: THREE.Vector3): Target | null;
  spawn(from?: string): { x: number; z: number; yaw: number };
  tick(time: number, dt: number): void;
};

export const PLAYER_RADIUS = 0.42;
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

/** Pushes the visitor out of anything solid. */
export function collide(p: THREE.Vector3, colliders: Collider[]) {
  for (const c of colliders) {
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

const R = 11; // wall radius
const H = 7.5; // wall height, the dome starts here
const DOOR_W = 2.6;
const DOOR_H = 3.4;
const LANE = 3.6; // depth of the doorway passages

export function buildRotunda(rooms: RoomInfo[], highQuality: boolean): Area {
  const group = new THREE.Group();
  const colliders: Collider[] = [];
  const interactables: THREE.Object3D[] = [];
  const step = (Math.PI * 2) / rooms.length;
  const doors = rooms.map((room, index) => {
    const angle = -Math.PI / 2 + index * step; // first room straight ahead
    return { room, angle, dx: Math.cos(angle), dz: Math.sin(angle) };
  });

  // Floor: polished dark stone with inlaid lines leading to each door.
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(R + 0.2, 72),
    std(0xffffff, 0.32, 0.25, { map: floorTexture(doors.map((d) => d.angle)) }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  // Curved wall, left open at each doorway, with a lintel above.
  const wall = std(0x23253a, 0.92, 0, { side: THREE.BackSide });
  const delta = Math.asin((DOOR_W / 2 + 0.14) / R);
  for (const door of doors) {
    const arc = new THREE.Mesh(
      new THREE.CylinderGeometry(R, R, H, 20, 1, true, Math.PI / 2 - (door.angle + step - delta), step - 2 * delta),
      wall,
    );
    arc.receiveShadow = true;
    add(group, arc, 0, H / 2, 0);
    const lintel = new THREE.Mesh(
      new THREE.CylinderGeometry(R, R, H - DOOR_H, 6, 1, true, Math.PI / 2 - (door.angle + delta), 2 * delta),
      wall,
    );
    add(group, lintel, 0, DOOR_H + (H - DOOR_H) / 2, 0);
  }

  // Cornice and dome with an oculus: the one idea borrowed from bright architecture.
  const cornice = new THREE.Mesh(new THREE.TorusGeometry(R - 0.08, 0.14, 10, 96), std(0xc9c6bd, 0.7));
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
  const stone = std(0xb4b1a8, 0.8);
  const plinthStone = std(0x7d7a74, 0.85);
  for (let i = 0; i < rooms.length; i += 1) {
    for (const offset of [-0.2, 0.2]) {
      const angle = -Math.PI / 2 + (i + 0.5) * step + offset;
      const x = Math.cos(angle) * 8.6;
      const z = Math.sin(angle) * 8.6;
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
  }

  // Centrepiece under the oculus: an armillary of brass rings around a small light,
  // the "memory" the museum is trying to keep.
  add(group, new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.7, 0.5, 56), plinthStone), 0, 0.25, 0).receiveShadow = true;
  colliders.push({ x: 0, z: 0, r: 1.75 });
  const brass = std(0xc9a45c, 0.3, 1);
  const rings = [0, 1, 2].map((i) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95 - i * 0.14, 0.022, 10, 96), brass);
    ring.castShadow = true;
    add(group, ring, 0, 1.75, 0);
    return ring;
  });
  const core = new THREE.Mesh(
    new THREE.SphereGeometry(0.2, 32, 24),
    std(0x9aa6ff, 0.3, 0, { emissive: 0x6b74e8, emissiveIntensity: 1.4 }),
  );
  add(group, core, 0, 1.75, 0);
  add(group, new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 1.0, 12), brass), 0, 1.0, 0);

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
      new THREE.Mesh(new THREE.PlaneGeometry(DOOR_W, DOOR_H), new THREE.MeshBasicMaterial({ map: portalTexture(open), fog: false })),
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
      -(R - 0.55),
    );
    const target: Target = { kind: "door", slug: door.room.slug, name: door.room.name, open };
    interactables.push(add(g, proxy(new THREE.PlaneGeometry(DOOR_W, DOOR_H), target), 0, DOOR_H / 2, -(R - 0.3)));
    if (open) {
      add(g, new THREE.PointLight(0x9aa6ff, 30, 11, 2), 0, 2.3, -(R + 1.4));
    } else {
      // A rope across the doorway: this room is not open in 3D yet.
      for (const side of [-1, 1]) {
        add(g, new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 1.0, 12), frame), side * 1.05, 0.5, -(R - 0.9));
      }
      const rope = add(g, new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.1, 8), std(0x8a2433, 0.8)), 0, 0.88, -(R - 0.9));
      rope.rotation.z = Math.PI / 2;
      colliders.push({ x: door.dx * (R - 0.9), z: door.dz * (R - 0.9), r: 1.05 });
    }
    group.add(g);
  }

  // Light: a dim cool fill, and the daylight from the oculus (the only shadow caster).
  group.add(new THREE.HemisphereLight(0x9aa4d8, 0x0b0c14, 0.42));
  const sun = new THREE.SpotLight(0xfff1dc, 620, 40, 0.5, 0.75, 2);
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
    constrain(p) {
      const distance = Math.hypot(p.x, p.z);
      if (distance <= limit) return;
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
    trigger(p) {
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
      const door = doors.find((d) => d.room.slug === from);
      if (!door) return { x: 0, z: 7.4, yaw: 0 };
      // Coming back from a room: just inside its doorway, facing the centre.
      return { x: door.dx * (R - 2.6), z: door.dz * (R - 2.6), yaw: Math.atan2(door.dx, door.dz) };
    },
    tick(time) {
      rings[0].rotation.set(time * 0.21, time * 0.13, 0);
      rings[1].rotation.set(Math.PI / 2 + time * 0.17, 0, time * 0.19);
      rings[2].rotation.set(0, time * 0.25, Math.PI / 3 + time * 0.11);
      (core.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.2 + 0.5 * Math.sin(time * 1.3);
    },
  };
}

// ---------------------------------------------------------------------------
// An exhibition room
// ---------------------------------------------------------------------------

const ROOM_W = 14;
const ROOM_D = 23;
const ROOM_H = 5.6;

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
    new THREE.LineBasicMaterial({ color: 0xb8bce0, transparent: true, opacity: 0.55 }),
  );
  add(group, edges, 0, 1.51, 0);

  // The object itself, turning slowly inside the case.
  const object = makeObject(exhibit.icon);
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

  const station: Station = { id: exhibit.id, futur, object, spin, light, cone, pool, ring, restored: !futur, progress: 1, solid: new Map() };
  if (futur) {
    // A fading memory: a faint wireframe ghost in near darkness.
    object.group.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        station.solid.set(child, child.material);
        child.material = ghostMaterial;
      }
    });
    applyRestoration(station, 0);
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
  if (station.light) {
    station.light.intensity = 5 + 65 * ease;
    station.light.color.setRGB(0.56 + 0.44 * ease, 0.61 + 0.35 * ease, 1 - 0.12 * ease);
  }
  (station.cone.material as THREE.MeshBasicMaterial).opacity = 0.05 * ease;
  (station.pool.material as THREE.MeshBasicMaterial).opacity = 0.06 + 0.28 * ease;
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

export function buildRoom(room: { slug: string; name: string }, exhibits: Exhibit3D[], highQuality: boolean): Area {
  const group = new THREE.Group();
  const colliders: Collider[] = [];
  const interactables: THREE.Object3D[] = [];
  const stations: Station[] = [];
  const halfW = ROOM_W / 2;

  const floor = add(group, new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, ROOM_D), std(0x14162a, 0.36, 0.3)), 0, 0, -ROOM_D / 2);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  const ceiling = add(group, new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, ROOM_D), std(0x05060c, 1)), 0, ROOM_H, -ROOM_D / 2);
  ceiling.rotation.x = Math.PI / 2;

  const wall = std(0x1e2036, 0.94);
  add(group, new THREE.Mesh(new THREE.PlaneGeometry(ROOM_D, ROOM_H), wall), -halfW, ROOM_H / 2, -ROOM_D / 2).rotation.y = Math.PI / 2;
  add(group, new THREE.Mesh(new THREE.PlaneGeometry(ROOM_D, ROOM_H), wall), halfW, ROOM_H / 2, -ROOM_D / 2).rotation.y = -Math.PI / 2;
  add(group, new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, ROOM_H), wall), 0, ROOM_H / 2, -ROOM_D);
  add(group, new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, ROOM_H), wall), 0, ROOM_H / 2, 0).rotation.y = Math.PI;
  // A pale skirting line all around: it gives the dark room its edges.
  for (const [w, x, z, rot] of [
    [ROOM_D, -halfW + 0.03, -ROOM_D / 2, Math.PI / 2],
    [ROOM_D, halfW - 0.03, -ROOM_D / 2, Math.PI / 2],
    [ROOM_W, 0, -ROOM_D + 0.03, 0],
  ] as const) {
    add(group, new THREE.Mesh(new THREE.BoxGeometry(w, 0.12, 0.04), std(0x9a8250, 0.36, 0.9)), x, 0.06, z).rotation.y = rot;
  }

  // Salle Espace keeps the one idea from the "starry void" style: a ceiling of stars.
  const starCount = 420;
  const starPositions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i += 1) {
    starPositions[i * 3] = (Math.random() - 0.5) * ROOM_W;
    starPositions[i * 3 + 1] = ROOM_H - 0.06 - Math.random() * 0.5;
    starPositions[i * 3 + 2] = -Math.random() * ROOM_D;
  }
  const starGeometry = new THREE.BufferGeometry();
  starGeometry.setAttribute("position", new THREE.BufferAttribute(starPositions, 3));
  const stars = new THREE.Points(
    starGeometry,
    new THREE.PointsMaterial({ color: 0xdfe6ff, size: 0.055, transparent: true, opacity: 0.9, fog: false }),
  );
  group.add(stars);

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
  const reels = exhibits.filter((e) => e.kind === "reel").sort((a, b) => a.year - b.year);
  const futurs = exhibits.filter((e) => e.kind === "futur").sort((a, b) => a.year - b.year);
  const place = (exhibit: Exhibit3D, x: number, z: number, rotation: number) => {
    const { group: stationGroup, station } = buildStation(exhibit, highQuality);
    stationGroup.rotation.y = rotation;
    add(group, stationGroup, x, 0, z);
    stations.push(station);
    interactables.push(stationGroup.userData.proxy as THREE.Object3D);
    colliders.push({ x0: x - 0.5, x1: x + 0.5, z0: z - 0.5, z1: z + 0.5 });
  };
  reels.forEach((exhibit, index) => {
    const left = index % 2 === 0;
    place(exhibit, left ? -4.3 : 4.3, -5 - index * 2.9, left ? Math.PI / 2 : -Math.PI / 2);
  });
  futurs.forEach((exhibit, index) => {
    place(exhibit, (index - (futurs.length - 1) / 2) * 4.6, -ROOM_D + 2.6, 0);
  });

  group.add(new THREE.HemisphereLight(0x8f96c8, 0x0a0a12, highQuality ? 0.5 : 0.9));
  if (!highQuality) {
    // Phones: one soft light instead of a spotlight per exhibit.
    const fill = new THREE.DirectionalLight(0xfff0dd, 1.6);
    fill.position.set(2, ROOM_H, 3);
    group.add(fill);
  }

  return {
    id: room.slug,
    name: room.name,
    group,
    colliders,
    interactables,
    stations,
    constrain(p) {
      const inDoorway = Math.abs(p.x) < DOOR_W / 2 - PLAYER_RADIUS + 0.1;
      p.x = clamp(p.x, -halfW + PLAYER_RADIUS, halfW - PLAYER_RADIUS);
      p.z = clamp(p.z, -ROOM_D + PLAYER_RADIUS, inDoorway ? 0.2 : -PLAYER_RADIUS - 0.2);
    },
    trigger(p) {
      return p.z > -0.35 && Math.abs(p.x) < DOOR_W / 2 ? { kind: "exit", name: "Rotonde" } : null;
    },
    spawn() {
      return { x: 0, z: -2.6, yaw: 0 };
    },
    tick(time, dt) {
      for (const station of stations) {
        station.spin.rotation.y += dt * 0.35;
        station.object.tick?.(time);
        if (station.restored && station.progress < 1) {
          station.progress = Math.min(1, station.progress + dt / 1.8);
          applyRestoration(station, station.progress);
        }
      }
      stars.material.opacity = 0.75 + 0.15 * Math.sin(time * 0.7);
    },
  };
}
