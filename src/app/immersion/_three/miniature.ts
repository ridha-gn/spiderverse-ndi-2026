// The miniature museum shown by the portal: the rotunda and every room, built
// from the same plan as the real building (plan.ts) and 34 times smaller.
// Each room keeps its colour, shows its display cases where they really stand
// (a souvenir lights up once it is saved), carries a symbol of its theme and a
// name plate. A room can be pointed at and selected.

import * as THREE from "three";
import { ball, box, copies, cyl, dna, glow, gold, hoop, lathe, mat, rod, slab, V, white } from "./kit";
import { GALLERY, GALLERY_ROOMS, RISE, stepArc } from "./gallery-plan";
import { GALLERY_TINTS } from "./gallery";
import { band } from "./podium";
import { COLUMN_RING, DOOR_W, LANE, MINI_SCALE, PODIUM, PORTAL, R, ROOM_D, ROOM_H, ROOM_W, doorAngle, roomCentre, roomSlots } from "./plan";
import { earthTexture, glowTexture, labelTexture } from "./textures";
import { themeOf } from "./themes";

export type MiniRoom = { slug: string; name: string; open: boolean };
export type MiniExhibit = { id: string; room: string; kind: "reel" | "futur"; year: number };

export type Miniature = {
  group: THREE.Group;
  /** Invisible boxes around the rooms, for pointing; each carries `userData.slug`. */
  pickables: THREE.Object3D[];
  /** Centre of a room, or of the whole museum with `null`, measured from the centre of the tray. */
  centreOf(slug: string | null, out: THREE.Vector3): THREE.Vector3;
  /** The side from which a room is best seen: from the rotunda's side and a little to one side, facing its far wall. */
  viewAngle(slug: string): number;
  setHover(slug: string | null): void;
  setSelected(slug: string | null): void;
  setSaved(ids: readonly string[]): void;
  /** `reveal` goes from 0 (hidden) to 1 (fully shown): the tray grows, then the rooms rise one after the other. */
  tick(time: number, dt: number, reveal: number): void;
};

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const easeOut = (value: number) => 1 - Math.pow(1 - clamp01(value), 3);
/** Overshoots a little before settling: the rooms "pop" out of the tray. */
const easeOutBack = (value: number) => {
  const t = clamp01(value) - 1;
  return 1 + 2.2 * t * t * t + 1.2 * t * t;
};

// ---- A symbol for each room, about one unit tall ---------------------------

function rocket() {
  const g = new THREE.Group();
  lathe(g, [[0, 0.5], [0.07, 0.4], [0.13, 0.2], [0.14, -0.15], [0.11, -0.36], [0, -0.36]], white(), 0, 0, 0, 24);
  cyl(g, 0.142, 0.142, 0.06, mat(0xd8473d, 0.4), 0, 0.1, 0, 24);
  ball(g, 0.045, glow(0x9ad8ff, 1.2), 0, 0.24, 0.115, 12);
  for (let i = 0; i < 3; i += 1) {
    const fin = slab(g, [[0.1, -0.1], [0.3, -0.42], [0.1, -0.34]], 0.025, mat(0xd8473d, 0.4));
    fin.rotation.y = (i / 3) * Math.PI * 2;
  }
  const flame = cyl(g, 0.07, 0.0, 0.26, glow(0xffb347, 2.4), 0, -0.49, 0, 16);
  const orbit = hoop(g, 0.46, 0.008, gold());
  orbit.rotation.set(Math.PI / 2 - 0.5, 0.3, 0);
  const moon = ball(g, 0.05, mat(0xcfd3e6, 0.7), 0.4, 0.12, 0.2, 12);
  return { group: g, tick: (time: number) => {
    flame.scale.y = 0.85 + 0.2 * Math.sin(time * 9);
    moon.position.set(Math.cos(time * 0.9) * 0.44, Math.sin(time * 0.9) * 0.22, Math.sin(time * 0.9) * 0.4);
  } };
}

function helixSymbol() {
  const g = new THREE.Group();
  dna(g, 0.19, 0.95, 1.5, [0x5eead4, 0xff8f9b]);
  return { group: g };
}

function globe() {
  const g = new THREE.Group();
  const tilt = new THREE.Group();
  tilt.rotation.z = 0.4;
  g.add(tilt);
  const earth = ball(tilt, 0.34, new THREE.MeshStandardMaterial({ map: earthTexture(), roughness: 0.6 }), 0, 0, 0, 32);
  rod(tilt, V(0, -0.46, 0), V(0, 0.46, 0), 0.012, gold());
  const meridian = hoop(tilt, 0.4, 0.012, gold(), 0, 0, 0, Math.PI);
  meridian.rotation.set(0, 0, -Math.PI / 2);
  cyl(g, 0.16, 0.2, 0.05, gold(), 0, -0.5, 0, 24);
  return { group: g, tick: (time: number) => (earth.rotation.y = time * 0.5) };
}

function chip() {
  const g = new THREE.Group();
  const tilted = new THREE.Group();
  tilted.rotation.x = 1.05;
  g.add(tilted);
  box(tilted, 0.62, 0.08, 0.62, mat(0x16202c, 0.5, 0.3));
  const core = box(tilted, 0.3, 0.03, 0.3, glow(0x67e8f9, 1.6), 0, 0.055, 0);
  copies(tilted, new THREE.BoxGeometry(0.035, 0.03, 0.12), gold(), 24, (index, o) => {
    const side = Math.floor(index / 6);
    const along = ((index % 6) - 2.5) * 0.095;
    const out = 0.35;
    if (side === 0) o.position.set(along, -0.02, out);
    else if (side === 1) o.position.set(along, -0.02, -out);
    else {
      o.position.set(side === 2 ? out : -out, -0.02, along);
      o.rotation.y = Math.PI / 2;
    }
  });
  for (const [x, z] of [[-0.2, 0.2], [0.2, 0.2], [-0.2, -0.2], [0.2, -0.2]]) rod(tilted, V(x, 0.045, z), V(x * 0.75, 0.045, z * 0.75), 0.008, gold(), 6);
  return { group: g, tick: (time: number) => ((core.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.3 + 0.7 * Math.sin(time * 3)) };
}

function gathering() {
  const g = new THREE.Group();
  cyl(g, 0.4, 0.42, 0.04, gold(), 0, -0.46, 0, 32);
  [0xfbbf6b, 0xf28f6b, 0xfde3a7, 0x9aa6ff, 0x5eead4].forEach((colour, index, all) => {
    const angle = (index / all.length) * Math.PI * 2;
    const x = Math.cos(angle) * 0.25;
    const z = Math.sin(angle) * 0.25;
    const tall = 0.62 + (index % 2) * 0.1;
    lathe(g, [[0.085, 0], [0.095, 0.05], [0.045, tall * 0.74], [0.06, tall * 0.82], [0, tall * 0.86]], mat(colour, 0.5), x, -0.44, z, 16);
    ball(g, 0.07, mat(colour, 0.5), x, -0.44 + tall, z, 14);
  });
  // They hold one ring between them.
  hoop(g, 0.25, 0.012, gold(), 0, -0.06, 0);
  return { group: g };
}

/** A room we have no symbol for yet: a small display case. */
function showcase() {
  const g = new THREE.Group();
  box(g, 0.4, 0.5, 0.4, mat(0x2b2d47, 0.55, 0.1), 0, -0.25, 0);
  box(g, 0.36, 0.42, 0.36, mat(0xffffff, 0.05, 0, { transparent: true, opacity: 0.18, depthWrite: false }), 0, 0.22, 0);
  ball(g, 0.1, glow(0xfff1d0, 1.6), 0, 0.2, 0, 16);
  return { group: g };
}

const SYMBOLS: Record<string, () => { group: THREE.Group; tick?: (time: number) => void }> = {
  espace: rocket,
  sante: helixSymbol,
  planete: globe,
  numerique: chip,
  societe: gathering,
};

// ---- The model -------------------------------------------------------------

/** Width of a room's name plate, as a share of the height of the view (about a seventh). */
const LABEL_WIDTH = 0.125;

type Room = {
  slug: string;
  angle: number;
  rise: THREE.Group;
  lift: THREE.Group;
  floor: THREE.MeshStandardMaterial;
  glow: THREE.MeshBasicMaterial;
  outline: THREE.LineBasicMaterial;
  trim: THREE.MeshBasicMaterial;
  label: THREE.Sprite;
  symbol: THREE.Group;
  symbolTick?: (time: number) => void;
  heat: number;
};

export function buildMiniature(rooms: MiniRoom[], exhibits: MiniExhibit[], floorMap: THREE.Texture): Miniature {
  const group = new THREE.Group();
  group.visible = false;
  const pickables: THREE.Object3D[] = [];
  let hover: string | null = null;
  let selected: string | null = null;

  // The tray: a dark disc with a brass rim, level with the portal's ring once it lies flat.
  const trayRadius = PORTAL.ring - 0.07;
  const tray = new THREE.Mesh(new THREE.CylinderGeometry(trayRadius, trayRadius - 0.02, 0.024, 72), mat(0x10121f, 0.3, 0.45));
  tray.position.y = -0.012;
  tray.receiveShadow = true;
  group.add(tray);
  hoop(group, trayRadius - 0.01, 0.006, gold(), 0, 0.002, 0);
  hoop(group, (R + 1.2) * MINI_SCALE, 0.003, gold(), 0, 0.002, 0);

  // Everything below is built in real metres, then shrunk.
  const model = new THREE.Group();
  model.scale.setScalar(MINI_SCALE);
  model.position.y = 0.002;
  group.add(model);

  // ---- The rotunda -----------------------------------------------------------
  const rotunda = new THREE.Group();
  model.add(rotunda);
  const stone = mat(0xbdb9af, 0.7);
  const wall = mat(0x3d4064, 0.85, 0, { side: THREE.DoubleSide });
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(R + 0.3, 48),
    new THREE.MeshStandardMaterial({ map: floorMap, roughness: 0.4, metalness: 0.2, emissive: 0x2c2f5a, emissiveIntensity: 0.9 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0.3;
  rotunda.add(ground);
  const step = (Math.PI * 2) / rooms.length;
  const delta = Math.asin((DOOR_W / 2 + 0.14) / R);
  const WALL = 3.2; // the walls are cut low, so that one can look inside
  rooms.forEach((_, index) => {
    const angle = doorAngle(index, rooms.length);
    const arc = new THREE.Mesh(new THREE.CylinderGeometry(R, R, WALL, 12, 1, true, Math.PI / 2 - (angle + step - delta), step - 2 * delta), wall);
    arc.position.y = 0.3 + WALL / 2;
    rotunda.add(arc);
  });
  hoop(rotunda, R, 0.22, stone, 0, 0.3 + WALL, 0);
  copies(rotunda, new THREE.CylinderGeometry(0.42, 0.46, WALL + 1.6, 10), stone, rooms.length * 2, (index, o) => {
    const angle = doorAngle(Math.floor(index / 2) + 0.5, rooms.length) + (index % 2 ? 0.2 : -0.2);
    o.position.set(Math.cos(angle) * COLUMN_RING, 0.3 + (WALL + 1.6) / 2, Math.sin(angle) * COLUMN_RING);
  });
  // The ribs of the dome, left open to the sky.
  const rib = mat(0xc9a45c, 0.3, 1, { transparent: true, opacity: 0.7 });
  for (let i = 0; i < rooms.length; i += 1) {
    const mesh = new THREE.Mesh(new THREE.TorusGeometry(R, 0.13, 6, 40, Math.PI), rib);
    mesh.rotation.y = -doorAngle(i + 0.5, rooms.length);
    mesh.position.y = 0.3 + WALL;
    rotunda.add(mesh);
  }
  // The podium, its stairs, and the portal itself: "you are here".
  const pale = mat(0xe4dfd4, 0.3);
  cyl(rotunda, PODIUM.radius, PODIUM.radius + 0.15, PODIUM.height, pale, 0, 0.3 + PODIUM.height / 2, 0, 40);
  for (let i = 0; i < 4; i += 1) {
    const height = PODIUM.height * (1 - (i + 0.5) / 4);
    box(rotunda, PODIUM.stairHalf * 2, height, 0.6, pale, 0, 0.3 + height / 2, PODIUM.radius + 0.3 + i * 0.6);
  }
  hoop(rotunda, PODIUM.rail, 0.1, stone, 0, 0.3 + PODIUM.height + 0.9, 0);
  const here = new THREE.Mesh(new THREE.TorusGeometry(PORTAL.ring, 0.16, 8, 32), glow(0xaab4ff, 2.6));
  here.position.y = 0.3 + PODIUM.height + PORTAL.pivot;
  rotunda.add(here);
  // The « Galerie haute »: the balcony floats above the low walls, its two flights of stairs climb to it,
  // and a light marks each of the games' doors.
  const balcony = new THREE.Mesh(band(GALLERY.inner, R, 0.3 + GALLERY.floor - 0.3, 0.3 + GALLERY.floor, GALLERY.span), mat(0xc9a45c, 0.35, 0.6));
  rotunda.add(balcony);
  const flights = ([-1, 1] as const).flatMap((side) => Array.from({ length: GALLERY.steps }, (_, i) => ({ side, index: i + 1 })));
  copies(rotunda, new THREE.BoxGeometry(1, 1, 1), stone, flights.length, (i, o) => {
    const { side, index } = flights[i];
    const [from, to] = stepArc(index, side);
    const angle = (from + to) / 2;
    const middle = (GALLERY.stairsInner + R) / 2;
    const height = index * RISE;
    o.position.set(Math.cos(angle) * middle, 0.3 + height / 2, Math.sin(angle) * middle);
    o.rotation.y = -angle;
    o.scale.set(R - GALLERY.stairsInner, height, Math.max(0.3, (to - from) * middle));
  });
  for (const room of GALLERY_ROOMS) {
    const mark = box(rotunda, 0.5, 2.4, DOOR_W, glow(GALLERY_TINTS[room.slug].accent, 2.4), Math.cos(room.angle) * (R - 0.2), 0.3 + GALLERY.floor + 1.2, Math.sin(room.angle) * (R - 0.2));
    mark.rotation.y = -room.angle;
  }
  const pin = new THREE.Mesh(new THREE.ConeGeometry(0.75, 1.9, 16), glow(0xffe2a8, 2.2));
  pin.rotation.x = Math.PI;
  rotunda.add(pin);

  // ---- The rooms -------------------------------------------------------------
  const pedestal = mat(0x565a86, 0.6, 0.1);
  const realBead = new THREE.MeshBasicMaterial({ color: 0xfff1d0, toneMapped: false });
  const beads = new Map<string, THREE.MeshBasicMaterial>();
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const beadGeometry = new THREE.SphereGeometry(0.5, 10, 8);
  const near = -(R + LANE); // the room's entrance, in the room's own frame (it runs towards -z)

  const built: Room[] = rooms.map((room, index) => {
    const theme = themeOf(room.slug);
    const angle = doorAngle(index, rooms.length);
    const turned = new THREE.Group();
    turned.rotation.y = Math.atan2(-Math.cos(angle), -Math.sin(angle));
    model.add(turned);
    const rise = new THREE.Group(); // grows from the tray when the museum is revealed
    turned.add(rise);
    const lift = new THREE.Group(); // floats up a little when the room is selected
    rise.add(lift);

    // The passage from the rotunda.
    const passage = mat(0x2c2f4c, 0.8);
    box(lift, DOOR_W + 0.9, 0.3, LANE + 0.4, passage, 0, 0.15, -(R + LANE / 2));
    for (const side of [-1, 1]) box(lift, 0.3, 2.4, LANE, passage, side * (DOOR_W / 2 + 0.3), 1.5, -(R + LANE / 2));

    // Floor and walls in the room's colours. The side walls are cut low; the far wall keeps its height.
    const floorColour = new THREE.Color(theme.floor).lerp(new THREE.Color(theme.accent), 0.22);
    const floor = new THREE.MeshStandardMaterial({ color: floorColour, roughness: 0.4, metalness: 0.25, emissive: theme.accent, emissiveIntensity: 0.1 });
    box(lift, ROOM_W, 0.5, ROOM_D, floor, 0, 0.25, near - ROOM_D / 2);
    const wallMaterial = mat(new THREE.Color(theme.wall).lerp(new THREE.Color(0xffffff), 0.16).getHex(), 0.85);
    const LOW = 2.6;
    const trim = new THREE.MeshBasicMaterial({ color: theme.accent, toneMapped: false });
    for (const side of [-1, 1]) {
      box(lift, 0.4, LOW, ROOM_D, wallMaterial, side * (ROOM_W / 2), 0.5 + LOW / 2, near - ROOM_D / 2);
      box(lift, 0.5, 0.18, ROOM_D, trim, side * (ROOM_W / 2), 0.5 + LOW + 0.09, near - ROOM_D / 2);
      const piece = (ROOM_W - DOOR_W) / 2 - 0.3;
      box(lift, piece, LOW, 0.4, wallMaterial, side * (DOOR_W / 2 + 0.3 + piece / 2), 0.5 + LOW / 2, near);
    }
    box(lift, ROOM_W + 0.4, ROOM_H, 0.4, wallMaterial, 0, 0.5 + ROOM_H / 2, near - ROOM_D);
    box(lift, ROOM_W + 0.5, 0.18, 0.5, trim, 0, 0.5 + ROOM_H + 0.09, near - ROOM_D);
    // The far wall glows: this is where the souvenirs of the future wait.
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(ROOM_W - 1.2, ROOM_H - 1),
      new THREE.MeshBasicMaterial({ map: glowTexture(theme.glow), transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    screen.position.set(0, 0.5 + ROOM_H / 2, near - ROOM_D + 0.24);
    lift.add(screen);

    // The display cases, where they really stand.
    const slots = roomSlots(exhibits.filter((e) => e.room === room.slug));
    if (slots.length > 0) {
      copies(lift, unit, pedestal, slots.length, (i, o) => {
        o.position.set(slots[i].x, 0.5 + 0.6, near + slots[i].z);
        o.scale.set(1.2, 1.2, 1.2);
      });
    }
    for (const slot of slots) {
      const futur = slot.exhibit.kind === "futur";
      const material = futur ? new THREE.MeshBasicMaterial({ color: 0x8f9bff, transparent: true, opacity: 0.4, toneMapped: false }) : realBead;
      if (futur) beads.set(slot.exhibit.id, material);
      const bead = new THREE.Mesh(beadGeometry, material);
      bead.position.set(slot.x, 0.5 + 1.2 + 0.55, near + slot.z);
      lift.add(bead);
    }

    // The symbol of the room, turning slowly above its middle.
    const made = (SYMBOLS[room.slug] ?? showcase)();
    const symbol = new THREE.Group();
    symbol.add(made.group);
    symbol.scale.setScalar(6.4);
    symbol.position.set(0, 0.5 + 6.2, near - ROOM_D * 0.46);
    lift.add(symbol);

    // Name plate, always facing the visitor.
    const label = new THREE.Sprite(
      // The plate keeps the same size on screen however close the camera comes.
      new THREE.SpriteMaterial({ map: labelTexture(room.name, theme.tint), transparent: true, opacity: 0, depthTest: false, toneMapped: false, fog: false, sizeAttenuation: false }),
    );
    label.renderOrder = 5;
    label.position.set(0, 0.5 + 13.2, near - ROOM_D * 0.46);
    lift.add(label);

    // The highlight: a line around the room and a pool of its colour under it.
    const outline = new THREE.LineBasicMaterial({ color: theme.accent, transparent: true, opacity: 0.35 });
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(ROOM_W + 1.6, 0.3, ROOM_D + 1.6)), outline);
    edges.position.set(0, 0.2, near - ROOM_D / 2);
    lift.add(edges);
    const glowMaterial = new THREE.MeshBasicMaterial({ map: glowTexture(theme.glow), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W + 12, ROOM_D + 12), glowMaterial);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(0, 0.08, near - ROOM_D / 2);
    turned.add(pool);

    const target = new THREE.Mesh(new THREE.BoxGeometry(ROOM_W + 1, 10, ROOM_D + LANE), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    target.position.set(0, 5, near - ROOM_D / 2 + LANE / 2);
    target.userData.slug = room.slug;
    turned.add(target);
    pickables.push(target);

    return { slug: room.slug, angle, rise, lift, floor, glow: glowMaterial, outline, trim, label, symbol, symbolTick: made.tick, heat: 0 };
  });

  // Shadows of such small things only cost time.
  group.traverse((child) => {
    if (child !== tray) child.castShadow = false;
  });

  const find = (slug: string | null) => built.find((room) => room.slug === slug);

  return {
    group,
    pickables,
    centreOf(slug, out) {
      const room = find(slug);
      if (!room) return out.set(0, 0.1, 0);
      const centre = roomCentre(room.angle);
      return out.set(centre.x * MINI_SCALE, 0.08, centre.z * MINI_SCALE);
    },
    viewAngle(slug) {
      const room = find(slug);
      return room ? Math.atan2(-Math.cos(room.angle), -Math.sin(room.angle)) + 0.75 : 0;
    },
    setHover(slug) {
      hover = slug;
    },
    setSelected(slug) {
      selected = slug;
    },
    setSaved(ids) {
      for (const [id, material] of beads) {
        const saved = ids.includes(id);
        material.color.setHex(saved ? 0xffd27a : 0x8f9bff);
        material.opacity = saved ? 1 : 0.4;
      }
    },
    tick(time, dt, reveal) {
      group.visible = reveal > 0.02;
      if (!group.visible) return;
      group.scale.setScalar(Math.max(0.001, easeOut((reveal - 0.28) / 0.3)));
      rotunda.scale.y = Math.max(0.001, easeOutBack((reveal - 0.42) / 0.26));
      here.rotation.y = time * 0.8;
      pin.position.y = 0.3 + PODIUM.height + PORTAL.pivot + 6.75 + 0.5 * Math.sin(time * 2.2);
      const ease = 1 - Math.exp(-dt * 9);
      const labels = clamp01((reveal - 0.82) / 0.18);
      built.forEach((room, index) => {
        room.rise.scale.y = Math.max(0.001, easeOutBack((reveal - 0.5 - index * 0.045) / 0.26));
        const goal = room.slug === selected ? 1 : room.slug === hover ? 0.6 : 0;
        room.heat += (goal - room.heat) * ease;
        const heat = room.heat;
        room.lift.position.y = 1.4 * Math.max(0, heat - 0.6) * 2.5;
        room.floor.emissiveIntensity = 0.1 + 0.5 * heat;
        room.glow.opacity = 0.7 * heat;
        room.outline.opacity = 0.35 + 0.65 * heat;
        // The other rooms step back a little while one is selected.
        const dim = selected && room.slug !== selected ? 0.55 : 1;
        room.label.material.opacity = labels * dim;
        const plate = (LABEL_WIDTH / MINI_SCALE) * (1 + 0.14 * heat);
        room.label.scale.set(plate, plate / 4, 1);
        room.symbol.rotation.y = time * 0.5 + index;
        room.symbol.position.y = 0.5 + 6.2 + 0.35 * Math.sin(time * 1.1 + index * 1.7) + 1.2 * heat;
        room.symbolTick?.(time);
      });
    },
  };
}
