// « Les archives du Mur », drawn in code: an oak cabinet for each room of the museum along the side walls of
// the brick-breaker's room, four drawers with brass pulls and card holders, the room's name on a board above.
// The visitor pulls the second drawer out by hand; its file cards stand inside, and the page shows them
// (archive-drawer.ts). Where everything stands comes from mur-archives-plan.ts.

import * as THREE from "three";
import { box, cyl, mat } from "./kit";
import { roomSize } from "./gallery-plan";
import { CABINET, PLAQUE_SPAN, cabinetCollider, cabinetSpots, drawerY, facingOf, openDrawerCentre } from "./mur-archives-plan";
import type { QuestSubject } from "./quest-world";
import { signTexture } from "./textures";
import type { Target } from "./world";

export type MurArchives = {
  group: THREE.Group;
  colliders: { x0: number; x1: number; z0: number; z1: number }[];
  interactables: THREE.Object3D[];
  /** Where the camera looks while a drawer's cards are read: one per cabinet, `archive:<room>`. */
  subjects: QuestSubject[];
  /** Pulls a room's drawer out, or pushes every drawer back (null). */
  open(room: string | null): void;
  tick(dt: number): void;
  /** Test hook: how far each drawer is out (0 = closed, 1 = fully out). */
  drawers(): Record<string, number>;
};

export function buildMurArchives(rooms: readonly { room: string; name: string }[], reducedMotion: boolean, highQuality: boolean): MurArchives {
  const group = new THREE.Group();
  const spots = cabinetSpots(rooms);
  const oak = mat(0x5a3a26, 0.62);
  const front = mat(0x8a5f3c, 0.5);
  const inside = mat(0x3a2618, 0.9);
  const brass = mat(0xc9a45c, 0.3, 1);
  const card = mat(0xf3ecd8, 0.85);
  const holder = mat(0xf6f1e3, 0.7);
  const board = mat(0x1d1712, 0.7);
  const drawerH = (CABINET.height - CABINET.trim * 2) / CABINET.drawers;
  const W = CABINET.width;
  const Dp = CABINET.depth;

  const drawers = new Map<string, { slide: THREE.Group; out: number; goal: number }>();
  const interactables: THREE.Object3D[] = [];
  const subjects: QuestSubject[] = [];

  for (const spot of spots) {
    // The cabinet's own frame: its drawers face local +z, turned towards the room.
    const cabinet = new THREE.Group();
    cabinet.position.set(spot.x, 0, spot.z);
    cabinet.rotation.y = facingOf(spot);
    group.add(cabinet);
    // The case is open at the front (the drawers close it) and in the opening drawer's place.
    const back = CABINET.depth - 0.04;
    box(cabinet, W, CABINET.height, 0.04, oak, 0, CABINET.height / 2, -Dp / 2 + 0.02);
    for (const side of [-1, 1]) box(cabinet, 0.04, CABINET.height, back, oak, side * (W / 2 - 0.02), CABINET.height / 2, 0.02);
    box(cabinet, W + 0.06, CABINET.trim, Dp + 0.05, inside, 0, CABINET.trim / 2, 0.01);
    box(cabinet, W + 0.08, CABINET.trim, Dp + 0.07, oak, 0, CABINET.height - CABINET.trim / 2, 0.02);
    box(cabinet, W - 0.08, 0.02, back, inside, 0, drawerY(CABINET.opens) - drawerH / 2, 0.02);

    for (let i = 0; i < CABINET.drawers; i += 1) {
      const y = drawerY(i);
      const slide = new THREE.Group();
      slide.position.y = y;
      cabinet.add(slide);
      // The front, its card holder (a cream label under brass) and its pull.
      box(slide, W - 0.08, drawerH - 0.035, 0.03, front, 0, 0, Dp / 2 - 0.015);
      box(slide, 0.24, 0.075, 0.006, holder, 0, 0.085, Dp / 2 + 0.003);
      box(slide, 0.27, 0.012, 0.012, brass, 0, 0.13, Dp / 2 + 0.006);
      const pull = cyl(slide, 0.012, 0.012, 0.22, brass, 0, -0.04, Dp / 2 + 0.035, 10);
      pull.rotation.z = Math.PI / 2;
      for (const side of [-1, 1]) box(slide, 0.02, 0.02, 0.035, brass, side * 0.1, -0.04, Dp / 2 + 0.017);
      if (i !== CABINET.opens) continue;
      // The drawer that opens: a tray behind its front, and the room's file cards standing in it.
      const tray = drawerH - 0.08;
      box(slide, W - 0.14, 0.015, back - 0.06, inside, 0, -tray / 2, -0.02);
      for (const side of [-1, 1]) box(slide, 0.015, tray, back - 0.06, inside, side * (W / 2 - 0.08), 0, -0.02);
      for (let c = 0; c < 9; c += 1) {
        const sheet = box(slide, W - 0.2, tray - 0.03, 0.004, card, 0, -0.01 - (c % 3) * 0.006, Dp / 2 - 0.07 - c * 0.045);
        sheet.rotation.x = -0.12;
      }
      drawers.set(spot.room, { slide, out: 0, goal: 0 });
      const at = openDrawerCentre(spot);
      subjects.push({
        id: `archive:${spot.room}`,
        centre: new THREE.Vector3(at.x, at.y, at.z),
        distance: 1.45,
        elevation: 0.62,
        facing: facingOf(spot),
        range: { min: 1, max: 1.9, low: 0.25, high: 0.95, reach: 1.9 },
      });
    }

    // The room's name above the cabinet, white on a dark board.
    const sign = new THREE.Group();
    sign.position.set(0, CABINET.height + 0.3, -Dp / 2 + 0.02);
    cabinet.add(sign);
    box(sign, W, 0.34, 0.03, board);
    const words = new THREE.Mesh(
      new THREE.PlaneGeometry(W - 0.04, (W - 0.04) / 3.2),
      new THREE.MeshBasicMaterial({ map: signTexture(spot.name, "Archives"), transparent: true, toneMapped: false }),
    );
    words.position.z = 0.017;
    sign.add(words);

    const target: Target = { kind: "archive", room: spot.room, name: spot.name };
    const proxy = new THREE.Mesh(new THREE.BoxGeometry(W + 0.1, CABINET.height, Dp + 0.3), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    proxy.userData.target = target;
    proxy.position.set(0, CABINET.height / 2, 0.15);
    cabinet.add(proxy);
    interactables.push(proxy);
  }

  // The side walls become the archives' panelling: oak battens, a chair rail and a top rail (none over the plaque by the door).
  const room = roomSize("galerie-mur");
  const panel = mat(0x4a3022, 0.7);
  const length = room.d - 0.3;
  for (const side of [1, -1] as const) {
    const x = side * -(room.w / 2 - 0.02);
    box(group, 0.04, 0.07, length, panel, x, 1.0, -room.d / 2 - 0.1);
    box(group, 0.04, 0.1, length, panel, x, 3.5, -room.d / 2 - 0.1);
    box(group, 0.04, 0.12, length, panel, x, 0.06, -room.d / 2 - 0.1);
    for (let z = -0.55; z > -room.d + 0.2; z -= 0.9) {
      if (side === 1 && z < PLAQUE_SPAN.near && z > PLAQUE_SPAN.far) continue;
      box(group, 0.03, 3.45, 0.08, panel, x, 1.75, z);
    }
  }

  // A warm light over each row of cabinets, so the wood and the names read in the dim room.
  for (const side of [1, -1] as const) {
    const row = spots.filter((s) => s.side === side);
    if (!row.length) continue;
    const lamp = new THREE.PointLight(0xffd9a8, highQuality ? 7 : 5, 4.2, 1.6);
    lamp.position.set(row[0].x + side * 1.3, 3.1, row.reduce((sum, s) => sum + s.z, 0) / row.length);
    group.add(lamp);
  }

  group.traverse((o) => {
    if (o instanceof THREE.Mesh && o.material !== board) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });

  return {
    group,
    colliders: spots.map(cabinetCollider),
    interactables,
    subjects,
    open(room) {
      for (const [slug, d] of drawers) d.goal = slug === room ? 1 : 0;
    },
    tick(dt) {
      const k = reducedMotion ? 1 : 1 - Math.exp(-dt * 7);
      for (const d of drawers.values()) {
        d.out += (d.goal - d.out) * k;
        if (Math.abs(d.goal - d.out) < 1e-3) d.out = d.goal;
        d.slide.position.z = d.out * CABINET.pull;
      }
    },
    drawers: () => Object.fromEntries([...drawers].map(([slug, d]) => [slug, Math.round(d.out * 1000) / 1000])),
  };
}
