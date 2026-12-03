// « Cyber Escape Challenge » in the 3D visit: the security room of the Archives, behind its door on
// the balcony, where the whole mission is played (docs/MUSEUM_SPEC.md §14.2). Each object hides one of
// the six locks of the Cyber Escape game (src/app/cyber-escape): the guard's PC, the drawer of its desk,
// a loose brick with a USB key, the server racks and their firewall, a laptop, and the badge reader of the
// exit door. Pressing E on an object brings the camera close to it and the page opens its puzzle beside
// it; the room then shows the mission's progress (a drawer opened, a brick pulled out, the door open).
// The puzzles themselves, their answers and their checks stay those of the Cyber Escape game.

import * as THREE from "three";
import { copies } from "./kit";
import type { QuestSubject } from "./quest-world";
import { clockTexture, masonryTexture } from "./textures";
import type { Target } from "./world";
import { CYBER_EXIT, CYBER_LOCKS, CYBER_OBJECTS, cyberStates, type CyberLock } from "../_lib/cyber";

export type CyberRoom = {
  interactables: THREE.Object3D[];
  /** Where the camera goes for each object: ids `verrou:<lock>`, and `verrou:fin` for the open door. */
  subjects: QuestSubject[];
  colliders: { x0: number; x1: number; z0: number; z1: number }[];
  /** The mission's progress, as saved by the game: the room changes to match it. */
  setProgress(solved: readonly string[]): void;
  tick(time: number, dt: number): void;
};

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
  const m = new THREE.Mesh(
    new THREE.BoxGeometry(...size),
    new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );
  m.position.set(...at);
  m.userData.target = target;
  parent.add(m);
  return m;
}

const rand = (i: number) => {
  const x = Math.sin(i * 12.9898 + 4.1) * 43758.5453;
  return x - Math.floor(x);
};

const COLOUR = { shut: 0xf97066, next: 0xa5b4fc, open: 0x9fe1cb } as const;

/**
 * The objects of the room, for a room `w` wide and `d` deep entered from z = 0, whose guard's PC is the
 * console standing at `desk` (built by gallery-rooms.ts, with its proxy given here as `pc`).
 */
export function buildCyberRoom(
  group: THREE.Group,
  w: number,
  d: number,
  desk: { x: number; z: number },
  reducedMotion: boolean,
): CyberRoom & { pcTarget: Target } {
  const metal = std(0x3a3f4b, 0.5, 0.7);
  const target = (lock: CyberLock): Target => ({
    kind: "verrou",
    lock,
    name: CYBER_OBJECTS[lock].name,
    verb: CYBER_OBJECTS[lock].verb,
  });
  const interactables: THREE.Object3D[] = [];
  const subjects: QuestSubject[] = [];
  /**
   * Facing: the direction the camera looks from (0 = from +z, -π/2 = from -x). The room stays lit around the
   * object, and on a phone, where the panel takes the bottom of the screen, the camera steps back (up to `reach`).
   */
  const subject = (id: string, centre: [number, number, number], distance: number, facing: number, elevation = 0.12, reach = 4.5) =>
    subjects.push({
      id: `verrou:${id}`,
      centre: new THREE.Vector3(...centre),
      distance,
      elevation,
      facing,
      range: { min: distance * 0.7, max: distance * 1.5, low: -0.2, high: 0.8, reach },
    });

  // Lock 1: the guard's PC is the console (its screen at 1.32 m); lock 2: the drawer on its front.
  subject("web", [desk.x, 1.3, desk.z], 2.3, 0, 0.08);
  const drawer = new THREE.Group();
  drawer.position.set(desk.x + 0.4, 0.7, desk.z + 0.31);
  group.add(drawer);
  mesh(drawer, new THREE.BoxGeometry(0.56, 0.2, 0.03), std(0x2a2e38, 0.5, 0.4));
  mesh(drawer, new THREE.BoxGeometry(0.2, 0.03, 0.03), std(0xa5b4fc, 0.3, 0.6), 0, 0, 0.025);
  // The drawer's inside and the printed message, seen once it is pulled out.
  mesh(drawer, new THREE.BoxGeometry(0.52, 0.16, 0.3), std(0x15171d, 0.8), 0, -0.01, -0.16);
  const sheet = mesh(drawer, new THREE.PlaneGeometry(0.3, 0.2), std(0xeeeae0, 0.9), 0, 0.075, -0.16);
  sheet.rotation.x = -Math.PI / 2;
  interactables.push(proxy(group, [0.7, 0.4, 0.4], [desk.x + 0.4, 0.7, desk.z + 0.45], target("crypto")));
  subject("crypto", [desk.x + 0.4, 0.72, desk.z + 0.4], 1.35, 0, 0.62);

  // Lock 3: a piece of old brick wall on the far wall, one brick loose, a USB key behind it.
  const masonry = masonryTexture();
  masonry.repeat.set(1.5, 1.8);
  const patch = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.2), std(0xb7653f, 0.9, 0, { map: masonry }));
  patch.position.set(2.35, 1.1, -d + 0.02);
  group.add(patch);
  mesh(group, new THREE.BoxGeometry(0.34, 0.14, 0.02), std(0x07080c, 1), 2.2, 1.32, -d + 0.03); // the hole behind it
  const brick = mesh(group, new THREE.BoxGeometry(0.34, 0.14, 0.12), std(0xc06a44, 0.9), 2.2, 1.32, -d + 0.08);
  const usb = mesh(group, new THREE.BoxGeometry(0.1, 0.035, 0.03), std(0x9fe1cb, 0.3, 0.4), 2.2, 1.3, -d + 0.05);
  interactables.push(proxy(group, [0.8, 0.7, 0.4], [2.2, 1.32, -d + 0.25], target("traces")));
  subject("traces", [2.2, 1.3, -d + 0.1], 1.5, 0);

  // Lock 4: two server racks on the right wall, their lights, and the firewall's band.
  const rackX = w / 2 - 0.4;
  const racks = [-2.5, -3.5];
  for (const z of racks) mesh(group, new THREE.BoxGeometry(0.62, 2.1, 0.9), std(0x0f1224, 0.4, 0.6), rackX, 1.05, z);
  const leds = racks.flatMap((z) =>
    Array.from({ length: 24 }, (_, i) => ({
      z: z - 0.3 + (i % 4) * 0.2,
      y: 0.3 + Math.floor(i / 4) * 0.3,
    })),
  );
  const ledMaterial = new THREE.MeshBasicMaterial({
    color: 0xa5b4fc,
    toneMapped: false,
  });
  copies(group, new THREE.BoxGeometry(0.02, 0.03, 0.05), ledMaterial, leds.length, (i, o) => {
    o.position.set(rackX - 0.32, leds[i].y, leds[i].z);
    if (rand(i + 90) < 0.3) o.scale.set(1, 1, 0.01); // some lights off
  });
  const bandMaterial = new THREE.MeshBasicMaterial({
    color: 0xf97066,
    toneMapped: false,
  });
  for (const z of racks) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.1, 0.8), bandMaterial);
    band.position.set(rackX - 0.32, 1.95, z);
    group.add(band);
  }
  interactables.push(proxy(group, [0.9, 2.1, 2], [rackX - 0.2, 1.05, -3], target("reseau")));
  subject("reseau", [rackX - 0.3, 1.1, -3], 3.4, -Math.PI / 2, 0.05, 5.5);

  // Lock 5: a laptop on a small table, a program on its screen.
  const tableZ = -5.4;
  mesh(group, new THREE.BoxGeometry(0.7, 0.05, 0.9), metal, rackX, 0.78, tableZ);
  mesh(group, new THREE.BoxGeometry(0.06, 0.76, 0.06), metal, rackX, 0.38, tableZ);
  mesh(group, new THREE.BoxGeometry(0.3, 0.02, 0.42), std(0x2a2e38, 0.4, 0.5), rackX, 0.815, tableZ);
  const laptop = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.26), new THREE.MeshBasicMaterial({ color: 0x262b52, toneMapped: false }));
  laptop.position.set(rackX + 0.1, 0.96, tableZ);
  laptop.rotation.set(0, -Math.PI / 2, 0.25);
  group.add(laptop);
  const codeMaterial = new THREE.MeshBasicMaterial({
    color: 0xa5b4fc,
    toneMapped: false,
  });
  for (let i = 0; i < 4; i += 1) {
    const length = 0.06 + rand(i + 30) * 0.18;
    const line = new THREE.Mesh(
      new THREE.PlaneGeometry(length, 0.018),
      i === 2 ? new THREE.MeshBasicMaterial({ color: 0xf59e0b, toneMapped: false }) : codeMaterial,
    );
    line.position.set(-0.15 + length / 2, 0.08 - i * 0.05, 0.002);
    laptop.add(line);
  }
  interactables.push(proxy(group, [0.8, 0.8, 1], [rackX - 0.1, 0.9, tableZ], target("reverse")));
  subject("reverse", [rackX, 0.95, tableZ], 1.3, -Math.PI / 2, 0.38, 2.6);

  // Lock 6: the exit door, its sign and its badge reader. The door opens once the six locks are.
  const doorX = -2.1;
  mesh(group, new THREE.BoxGeometry(1.2, 2.3, 0.08), metal, doorX, 1.15, -d + 0.04);
  // Behind the door: the light of the way out.
  const beyond = new THREE.Mesh(new THREE.PlaneGeometry(1.02, 2.16), new THREE.MeshBasicMaterial({ color: 0xfff7d6, toneMapped: false }));
  beyond.position.set(doorX, 1.08, -d + 0.085);
  group.add(beyond);
  const hinge = new THREE.Group();
  hinge.position.set(doorX - 0.51, 0, -d + 0.1);
  group.add(hinge);
  mesh(hinge, new THREE.BoxGeometry(1.02, 2.16, 0.06), std(0x262b52, 0.45, 0.5), 0.51, 1.08, 0);
  mesh(hinge, new THREE.BoxGeometry(0.05, 0.3, 0.06), std(0xb8bce0, 0.3, 0.8), 0.89, 1.05, 0.05);
  const exitSign = new THREE.Mesh(
    new THREE.PlaneGeometry(0.8, 0.26),
    new THREE.MeshBasicMaterial({
      map: clockTexture("SORTIE", "#3ee08f", "#12b76a"),
      toneMapped: false,
    }),
  );
  exitSign.position.set(doorX, 2.5, -d + 0.03);
  group.add(exitSign);
  mesh(group, new THREE.BoxGeometry(0.16, 0.26, 0.05), std(0x0f1224, 0.4, 0.5), doorX + 0.85, 1.25, -d + 0.04);
  const readerLed = new THREE.Mesh(new THREE.CircleGeometry(0.025, 12), new THREE.MeshBasicMaterial({ color: 0xf97066, toneMapped: false }));
  readerLed.position.set(doorX + 0.85, 1.33, -d + 0.07);
  group.add(readerLed);
  const doorTarget = target("pwn");
  interactables.push(proxy(group, [1.9, 2.3, 0.5], [doorX + 0.3, 1.15, -d + 0.3], doorTarget));
  subject("pwn", [doorX + 0.85, 1.25, -d + 0.1], 1.6, 0);
  subject(CYBER_EXIT, [doorX, 1.2, -d + 0.1], 2.9, 0.15, 0.05);

  // A small lamp by each object: red while shut, blue for the next one, green once open.
  const lampSpots: Record<CyberLock, [number, number, number]> = {
    web: [desk.x - 0.62, 1.02, desk.z + 0.31],
    crypto: [desk.x + 0.75, 0.78, desk.z + 0.32],
    traces: [1.7, 2.0, -d + 0.05],
    reseau: [rackX - 0.33, 2.2, -3],
    reverse: [rackX - 0.32, 0.83, tableZ - 0.4],
    pwn: [doorX + 0.85, 1.5, -d + 0.06],
  };
  const lamps = Object.fromEntries(
    CYBER_LOCKS.map((lock) => {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), new THREE.MeshBasicMaterial({ color: COLOUR.shut, toneMapped: false }));
      lamp.position.set(...lampSpots[lock]);
      group.add(lamp);
      return [lock, lamp];
    }),
  ) as Record<CyberLock, THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>>;

  // What the progress moves, eased from where it is to where it should be.
  let states = cyberStates([]);
  let doorOpen = 0;
  let doorGoal = 0;
  let drawerOut = 0;
  let brickOut = 0;
  const ease = (from: number, to: number, dt: number) => (reducedMotion ? to : from + (to - from) * (1 - Math.exp(-dt * 3)));

  return {
    interactables,
    subjects,
    pcTarget: target("web"),
    colliders: [
      { x0: rackX - 0.35, x1: w / 2, z0: racks[1] - 0.5, z1: racks[0] + 0.5 },
      { x0: rackX - 0.4, x1: w / 2, z0: tableZ - 0.5, z1: tableZ + 0.5 },
    ],
    setProgress(solved) {
      states = cyberStates(solved);
      for (const lock of CYBER_LOCKS) lamps[lock].material.color.setHex(COLOUR[states[lock]]);
      ledMaterial.color.setHex(states.reseau === "open" ? 0x9fe1cb : 0xa5b4fc);
      bandMaterial.color.setHex(states.reseau === "open" ? 0x12b76a : 0xf97066);
      codeMaterial.color.setHex(states.reverse === "open" ? 0x9fe1cb : 0xa5b4fc);
      readerLed.material.color.setHex(states.pwn === "open" ? 0x12b76a : 0xf97066);
      usb.visible = states.traces !== "open"; // taken: it is the file of lock 3
      doorGoal = states.pwn === "open" ? 1 : 0;
      // The door: the badge reader until lock 6 is open, then the way out (the report, then the end).
      Object.assign(
        doorTarget,
        states.pwn === "open"
          ? { lock: CYBER_EXIT, name: "La sortie", verb: "Sortir" }
          : {
              lock: "pwn",
              name: CYBER_OBJECTS.pwn.name,
              verb: CYBER_OBJECTS.pwn.verb,
            },
      );
    },
    tick(time, dt) {
      drawerOut = ease(drawerOut, states.crypto === "open" ? 1 : 0, dt);
      brickOut = ease(brickOut, states.traces === "open" ? 1 : 0, dt);
      doorOpen = ease(doorOpen, doorGoal, dt);
      drawer.position.z = desk.z + 0.31 + drawerOut * 0.26;
      brick.position.set(2.2 + brickOut * 0.12, 1.32 - brickOut * 1.25, -d + 0.08 + brickOut * 0.3);
      brick.rotation.set(0, brickOut * 0.5, brickOut * 0.3);
      hinge.rotation.y = -doorOpen * 1.35; // into the room
      // The next object's lamp breathes, so that the eye finds it.
      for (const lock of CYBER_LOCKS) {
        const pulse = states[lock] === "next" && !reducedMotion ? 1 + 0.45 * (0.5 + 0.5 * Math.sin(time * 4)) : states[lock] === "next" ? 1.4 : 1;
        lamps[lock].scale.setScalar(pulse);
      }
    },
  };
}
