// The hidden way down from Salle Santé, as scenery: a sheet pinned to the
// room's wall, a panel of the wall that can be pushed and slides away, a
// landing, eighteen stone steps under dead lamps, a small dark maze, and at
// the end of the right way one armoured door with a card reader. The marks
// that show the way glow only under ultraviolet light (fluorescence.ts).
// Where things are (and where the visitor may walk) is in passage.ts.
//
// Everything here is fiction made for the game.

import * as THREE from "three";
import { buildFluorescentMarks } from "./fluorescence";
import { ball, box, copies, mat, part, put, rod, steel, V } from "./kit";
import { CLUES, MAZE_RECTS, PASSAGE, PASSAGE_DEPTH, STAIRS_FOOT, mazeWalls, passageGround } from "./passage";
import { cardTexture, glowTexture, labelTexture, masonryTexture, paperTexture, portalTexture, readerTextures } from "./textures";
import type { Target } from "./world";

export type Passage = {
  group: THREE.Group;
  interactables: THREE.Object3D[];
  /** The middle of the wall panel and of the armoured door: where their sounds come from, what the camera looks at. */
  panelCentre: THREE.Vector3;
  doorCentre: THREE.Vector3;
  /** Has the panel slid far enough to walk through? Have the door's leaves? */
  panelOpen(): boolean;
  doorOpen(): boolean;
  setSteps(steps: readonly string[], animate: boolean): void;
  /**
   * The visitor shows the card: it leaves their hand, touches the reader and is read.
   * Returns how long the reading takes (0 when nothing happens); `done` runs when the reader accepts it.
   */
  swipe(camera: THREE.Camera, done: () => void): number;
  /** The visitor tries the door without a card: the reader says no. */
  refuse(): void;
  tick(time: number, dt: number): void;
};

const { gap, well, step, door: DOOR } = PASSAGE;
const WALL = PASSAGE.wall;
const BACK = WALL - PASSAGE.thick; // the passage's side of the room's wall
const WIDE = well.x1 - well.x0;
const AXIS = (well.x0 + well.x1) / 2;
const GAP_W = gap.z1 - gap.z0;
const GAP_Z = (gap.z0 + gap.z1) / 2;
const FLOOR = -PASSAGE_DEPTH;
const TOP = PASSAGE.height;
/** The sheet pinned to the room's wall, beside the panel (on the side of the room's entrance). */
const NOTE = { y: 1.45, z: gap.z1 + 0.55 };

/** The card's journey: to the reader, held against it, then back to the hand. */
const FLY = 0.45;
const READ = 1.25;
const BACK_TO_HAND = 0.35;

const RED = new THREE.Color(0xff3b30);
const AMBER = new THREE.Color(0xffb020);
const GREEN = new THREE.Color(0x4dff9a);
const CYAN = new THREE.Color(0x7fe8ff);

function spot(geometry: THREE.BufferGeometry, target: Target) {
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
  mesh.userData.target = target;
  return mesh;
}
const enable = (mesh: THREE.Object3D, on: boolean) => mesh.layers.set(on ? 0 : 1);

/** A flat four-sided surface, drawn on the side from which `from` sees it. The texture runs from a to b, then up to d. */
function face(parent: THREE.Object3D, corners: [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3], material: THREE.Material, from: THREE.Vector3) {
  const [a, b, c, d] = corners;
  const normal = b.clone().sub(a).cross(d.clone().sub(a));
  const flip = normal.dot(from.clone().sub(a)) < 0;
  const order = flip ? [a, d, c, b] : [a, b, c, d];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(order.flatMap((p) => [p.x, p.y, p.z]), 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(flip ? [0, 0, 0, 1, 1, 1, 1, 0] : [0, 0, 1, 0, 1, 1, 0, 1], 2));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  parent.add(mesh);
  return mesh;
}

const approach = (value: number, goal: number, amount: number) => (goal > value ? Math.min(goal, value + amount) : Math.max(goal, value - amount));

/**
 * Paints a piece of the room's left wall like the wall itself: `zAtStart` is the z of the piece's
 * u = 0 edge, `y0` the height of its bottom edge. Returns the wall's material.
 */
export type PaintWall = (geometry: THREE.BufferGeometry, zAtStart: number, length: number, y0: number, height: number) => THREE.Material;

export function buildPassage(wallColour: number, highQuality: boolean, paintWall?: PaintWall): Passage {
  const g = new THREE.Group();
  const masonry = masonryTexture();
  /** Stone that keeps its blocks the same size on every wall. */
  const stone = (u: number, v: number, colour = 0x8a8e99) => {
    const map = masonry.clone();
    map.repeat.set(u / 1.6, v / 1.6);
    map.needsUpdate = true;
    return mat(colour, 0.95, 0, { map });
  };
  const brass = mat(0x8a744a, 0.45, 0.85);
  const iron = mat(0x23252c, 0.55, 0.7);
  const ceilingMaterial = mat(0x0c0d11, 1);

  const inLanding = V(AXIS, 1.2, GAP_Z);
  const inWell = V(AXIS, -1, -15);
  const wall = (x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, from: THREE.Vector3, colour?: number) =>
    face(g, [V(x0, y0, z0), V(x1, y0, z1), V(x1, y1, z1), V(x0, y1, z0)], stone(Math.hypot(x1 - x0, z1 - z0), y1 - y0, colour), from);
  const flat = (x0: number, z0: number, x1: number, z1: number, y: number, material: THREE.Material, up: boolean) =>
    face(g, [V(x0, y, z0), V(x1, y, z0), V(x1, y, z1), V(x0, y, z1)], material, V(x0, y + (up ? 1 : -1), z0));

  // ---- The shell: the opening in the wall, the landing, the stairwell ----
  wall(well.x0, gap.z0, well.x0, STAIRS_FOOT, FLOOR, TOP, inWell);
  wall(well.x1, gap.z1, well.x1, STAIRS_FOOT, FLOOR, TOP, inWell);
  wall(well.x1, gap.z1, BACK, gap.z1, 0, TOP, inLanding);
  wall(well.x0, gap.z0, BACK, gap.z0, 0, TOP, inLanding);
  wall(BACK, gap.z0, BACK, gap.z1, gap.h, TOP, inLanding);
  const inGap = V(WALL - 0.1, 1, GAP_Z);
  wall(BACK, gap.z0, WALL, gap.z0, 0, gap.h, inGap, 0x74777f);
  wall(BACK, gap.z1, WALL, gap.z1, 0, gap.h, inGap, 0x74777f);
  flat(BACK, gap.z0, WALL, gap.z1, gap.h, stone(PASSAGE.thick, GAP_W, 0x74777f), false);
  flat(well.x0, gap.z0, WALL, gap.z1, 0, stone(well.x0 - WALL, GAP_W, 0x6d7079), true);
  flat(well.x0, gap.z0, BACK, gap.z1, TOP, ceilingMaterial, false);
  face(
    g,
    [V(well.x0, TOP, gap.z1), V(well.x1, TOP, gap.z1), V(well.x1, FLOOR + TOP, STAIRS_FOOT), V(well.x0, FLOOR + TOP, STAIRS_FOOT)],
    ceilingMaterial,
    V(AXIS, -1.5, (gap.z1 + STAIRS_FOOT) / 2),
  );

  // ---- The maze: its walls, and one floor and one ceiling over all of it (outside the corridors they are behind the walls) ----
  for (const piece of mazeWalls()) {
    const from = V((piece.x0 + piece.x1) / 2 + piece.nx * 0.5, FLOOR + 1, (piece.z0 + piece.z1) / 2 + piece.nz * 0.5);
    wall(piece.x0, piece.z0, piece.x1, piece.z1, FLOOR, FLOOR + TOP, from);
  }
  const west = Math.min(...MAZE_RECTS.map((r) => r.x0));
  const south = Math.min(...MAZE_RECTS.map((r) => r.z0));
  const north = Math.max(...MAZE_RECTS.map((r) => r.z1));
  // Two pieces, so that neither passes under or over the stairs.
  for (const [x0, z0, x1, z1] of [
    [west, south, well.x0, north],
    [well.x0, STAIRS_FOOT, well.x1, north],
  ]) {
    flat(x0, z0, x1, z1, FLOOR, stone(x1 - x0, z1 - z0, 0x6d7079), true);
    flat(x0, z0, x1, z1, FLOOR + TOP, ceilingMaterial, false);
  }

  // The steps: one block each, the first one being the edge of the landing. A worn brass strip marks every edge.
  const tread = stone(WIDE, step.run, 0x7b7e88);
  copies(g, new THREE.BoxGeometry(WIDE, step.rise, step.run), tread, step.count + 1, (index, o) => {
    o.position.set(AXIS, -step.rise * index - step.rise / 2, gap.z1 + (index - 0.5) * step.run);
  });
  copies(g, new THREE.BoxGeometry(WIDE - 0.06, 0.008, 0.035), brass, step.count, (index, o) => {
    o.position.set(AXIS, -step.rise * index + 0.004, gap.z1 + index * step.run - 0.02);
  });

  // A handrail on the left going down, and two old cables that run under the ceiling to the door.
  const railTop = V(well.x0 + 0.08, 0.95, gap.z1 - 0.2);
  const railFoot = V(well.x0 + 0.08, FLOOR + 0.95, STAIRS_FOOT + 0.2);
  rod(g, railTop, railFoot, 0.018, brass, 10);
  for (let i = 0; i <= 4; i += 1) {
    const at = railTop.clone().lerp(railFoot, i / 4);
    rod(g, at, V(well.x0, at.y - 0.06, at.z), 0.008, iron, 6);
  }
  // They come down the stairs and go into the wall at the bottom: they do not show the way.
  for (const [offset, radius] of [[0, 0.012], [0.035, 0.008]] as const) {
    const x = well.x1 - 0.05 - offset;
    const drop = 0.12 + offset;
    rod(g, V(x, TOP - drop, gap.z1), V(x, FLOOR + TOP - drop, STAIRS_FOOT), radius, iron, 6);
    rod(g, V(x, FLOOR + TOP - drop, STAIRS_FOOT), V(well.x1, FLOOR + TOP - drop, STAIRS_FOOT + 0.25), radius, iron, 6);
  }

  // Old caged lamps, dead for a long time: dark bulbs, no light. Only the flashlight shows the way down.
  const deadBulb = mat(0x3a3328, 0.35, 0.1, { transparent: true, opacity: 0.85 });
  const lamp = (x: number, y: number, z: number, side: 1 | -1) => {
    box(g, 0.04, 0.16, 0.11, iron, x + side * 0.02, y, z);
    ball(g, 0.04, deadBulb, x + side * 0.1, y, z, 14).castShadow = false;
    for (const turn of [0, Math.PI / 2]) {
      const cage = part(g, new THREE.TorusGeometry(0.058, 0.004, 6, 20), iron, x + side * 0.1, y, z);
      cage.rotation.y = turn;
    }
  };
  lamp(well.x0, 2.05, GAP_Z, 1);
  const midway = gap.z1 + (STAIRS_FOOT - gap.z1) * 0.5;
  lamp(well.x0, passageGround(AXIS, midway) + 2.1, midway, 1);
  lamp(well.x1, FLOOR + 2.05, STAIRS_FOOT + 2.1, -1);

  // The marks in fluorescent ink: invisible until the ultraviolet beam falls on them.
  g.add(buildFluorescentMarks(CLUES));

  // ---- The panel of the wall -------------------------------------------------
  // Flush with the wall and painted like it: only a hairline all around, a short piece of skirting
  // that is not quite the wall's, and a little cold light on the floor give it away.
  const panel = put(g, new THREE.Group(), WALL - 0.03, 0, GAP_Z);
  // Its face (towards +x, u = 0 at its +z edge) carries the wall's own paint or tiles when the room has some.
  const panelFace = new THREE.BoxGeometry(0.06, gap.h - 0.012, GAP_W - 0.016);
  const paint = paintWall?.(panelFace, GAP_Z + (GAP_W - 0.016) / 2, GAP_W - 0.016, 0.004, gap.h - 0.012) ?? mat(wallColour, 0.94);
  put(panel, new THREE.Mesh(panelFace, paint), 0, (gap.h - 0.012) / 2 + 0.004, 0).castShadow = false;
  box(panel, 0.04, 0.12, GAP_W - 0.016, mat(0x9a8250, 0.36, 0.9), 0.06, 0.064, 0);
  const timber = mat(0x3a2c1e, 0.8);
  for (const side of [-1, 1]) box(panel, 0.03, gap.h - 0.12, 0.08, timber, -0.045, gap.h / 2, side * (GAP_W / 2 - 0.1));
  for (const y of [0.45, 1.75]) box(panel, 0.03, 0.08, GAP_W - 0.2, timber, -0.045, y, 0);
  const leak = part(
    g,
    new THREE.PlaneGeometry(0.5, GAP_W * 0.92),
    new THREE.MeshBasicMaterial({ map: glowTexture("190,220,255"), transparent: true, opacity: 0.13, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }),
    WALL,
    0.006,
    GAP_Z,
  );
  leak.rotation.x = -Math.PI / 2;
  leak.castShadow = false;
  const panelProxy = put(g, spot(new THREE.BoxGeometry(0.5, gap.h, GAP_W), { kind: "quest", id: "panel", verb: "Pousser", label: "Panneau du mur" }), WALL - 0.1, gap.h / 2, GAP_Z);

  // ---- The sheet pinned beside the panel ------------------------------------
  // A real sheet of paper on the room's side of the wall, held by a brass pin, its lower corner curling a little.
  const note = put(g, new THREE.Group(), WALL + 0.006, NOTE.y, NOTE.z);
  note.rotation.y = Math.PI / 2; // its face looks into the room (+x)
  const sheetGeometry = new THREE.PlaneGeometry(0.21, 0.297, 4, 6);
  const corners = sheetGeometry.attributes.position;
  for (let i = 0; i < corners.count; i += 1) {
    const x = corners.getX(i);
    const y = corners.getY(i);
    // The bottom right corner lifts off the wall.
    corners.setZ(i, Math.max(0, (x + 0.02) * 0.3) * Math.max(0, -y - 0.05) * 1.6);
  }
  sheetGeometry.computeVertexNormals();
  const sheetFace = paperTexture();
  part(note, sheetGeometry, mat(0xf1ead6, 0.85, 0, { map: sheetFace, side: THREE.DoubleSide }), 0, 0, 0).castShadow = false;
  ball(note, 0.008, brass, 0, 0.125, 0.006, 10);
  const noteProxy = put(g, spot(new THREE.BoxGeometry(0.3, 0.55, 0.5), { kind: "quest", id: "uvnote", verb: "Lire", label: "Feuille épinglée" }), WALL + 0.15, NOTE.y, NOTE.z);

  // ---- The armoured door -----------------------------------------------------
  // Built with its front towards +z, then turned to face the way the visitor comes (+x). In its own
  // frame the visitor's right is +x.
  const d = put(g, new THREE.Group(), DOOR.x, FLOOR, DOOR.z);
  d.rotation.y = Math.PI / 2;
  d.updateMatrix();
  /** A point given in the door's own frame, in the room's space. */
  const fromDoor = (x: number, y: number, z: number) => V(x, y, z).applyMatrix4(d.matrix);
  const OW = DOOR.width;
  const OH = DOOR.height;
  const FD = DOOR.frame;
  const PIER = (WIDE - OW) / 2;
  const frame = mat(0x1b1e25, 0.5, 0.75);
  const armour = mat(0x454b58, 0.4, 0.88);
  const plate = mat(0x2c313b, 0.5, 0.8);
  for (const side of [-1, 1]) box(d, PIER, TOP, FD, frame, side * (OW / 2 + PIER / 2), TOP / 2, 0);
  box(d, OW, TOP - OH, FD, frame, 0, (TOP + OH) / 2, 0);
  box(d, OW, 0.02, FD + 0.12, steel(), 0, 0.01, 0);
  // A thin line of light runs around the opening: red while locked.
  const strip = mat(0x120504, 0.4, 0, { emissive: RED, emissiveIntensity: 1 });
  for (const side of [-1, 1]) box(d, 0.018, OH, 0.018, strip, side * (OW / 2 + 0.03), OH / 2, FD / 2 + 0.004).castShadow = false;
  box(d, OW + 0.078, 0.018, 0.018, strip, 0, OH + 0.03, FD / 2 + 0.004).castShadow = false;
  const sign = part(
    d,
    new THREE.PlaneGeometry(0.84, 0.21),
    new THREE.MeshBasicMaterial({ map: labelTexture("Archives · niveau −1", "#59606c"), transparent: true, opacity: 0.72, toneMapped: false }),
    0,
    OH + 0.25,
    FD / 2 + 0.003,
  );
  sign.castShadow = false;

  // Two leaves that slide into the walls, each with two raised plates and a row of rivets.
  const leaves = [-1, 1].map((side) => {
    const leaf = put(d, new THREE.Group(), (side * OW) / 4, 0, 0);
    box(leaf, OW / 2, OH, 0.08, armour, 0, OH / 2, 0);
    for (const y of [0.52, 1.63]) box(leaf, OW / 2 - 0.13, 0.72, 0.02, plate, 0, y, 0.05);
    copies(leaf, new THREE.SphereGeometry(0.012, 8, 6), steel(), 8, (index, o) => o.position.set(side * (OW / 4 - 0.035), 0.15 + index * 0.265, 0.042));
    for (const y of [0.34, 1.86]) box(leaf, 0.07, 0.13, 0.03, frame, 0, y, 0.06);
    return { leaf, side };
  });
  // Two bars lock the leaves together; each is drawn back into its own side of the frame.
  const bars = [0.34, 1.86].map((y, index) => ({ bar: box(d, OW - 0.06, 0.07, 0.04, steel(), 0, y, 0.085), side: index === 0 ? -1 : 1 }));
  // The hub over the seam: a disc in two halves, with rings of light. It turns half a turn, then each half leaves with a leaf.
  const hubGlow = mat(0x06141a, 0.4, 0.2, { emissive: CYAN, emissiveIntensity: 0.3 });
  const halves = [0, Math.PI].map((turn) => {
    const half = put(d, new THREE.Group(), 0, 1.1, 0.06);
    const outline = new THREE.Shape();
    outline.absarc(0, 0, 0.2, Math.PI / 2, Math.PI * 1.5, false);
    outline.closePath();
    const disc = new THREE.Mesh(new THREE.ExtrudeGeometry(outline, { depth: 0.05, bevelEnabled: false, curveSegments: 24 }), armour);
    disc.castShadow = true;
    half.add(disc);
    for (const [radius, thickness] of [[0.15, 0.008], [0.085, 0.006]] as const) {
      const arc = part(half, new THREE.TorusGeometry(radius, thickness, 8, 28, Math.PI), hubGlow, 0, 0, 0.052);
      arc.rotation.z = Math.PI / 2;
      arc.castShadow = false;
    }
    for (let i = 0; i < 5; i += 1) {
      const angle = Math.PI / 2 + ((i + 0.5) * Math.PI) / 5;
      const tick = box(half, 0.035, 0.008, 0.006, hubGlow, Math.cos(angle) * 0.118, Math.sin(angle) * 0.118, 0.052);
      tick.rotation.z = angle;
      tick.castShadow = false;
    }
    return { half, turn };
  });

  // The card reader, on the frame at the visitor's right: a small screen, a slot, a bar of light.
  const reader = put(d, new THREE.Group(), OW / 2 + PIER / 2, 1.22, FD / 2);
  box(reader, 0.15, 0.25, 0.04, mat(0x0f1115, 0.5, 0.6), 0, 0, 0.02);
  const screens = readerTextures();
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.115, 0.0575), new THREE.MeshBasicMaterial({ map: screens.idle, toneMapped: false, fog: false }));
  put(reader, screen, 0, 0.065, 0.0405);
  box(reader, 0.1, 0.008, 0.012, mat(0x000000, 0.9), 0, -0.012, 0.036);
  const led = mat(0x120504, 0.4, 0, { emissive: RED, emissiveIntensity: 2 });
  box(reader, 0.1, 0.012, 0.006, led, 0, -0.078, 0.041).castShadow = false;

  let doorLight: THREE.PointLight | null = null;
  let beyondLight: THREE.PointLight | null = null;
  if (highQuality) {
    doorLight = new THREE.PointLight(RED, 2.4, 5.5, 1.7);
    put(d, doorLight, 0.25, 1.75, 0.85);
    beyondLight = new THREE.PointLight(0x9fe6ff, 0, 8, 1.6);
    put(d, beyondLight, 0, 1.4, -0.9);
  }
  // Behind the door, a few steps and then light, as in every doorway of the museum: what is there
  // belongs to the next part of the story. The wall is solid, so nothing of the room above shows through.
  const beyond = new THREE.Mesh(new THREE.PlaneGeometry(WIDE, TOP), new THREE.MeshBasicMaterial({ map: portalTexture(true, "#3fb8d8"), color: 0x000000, fog: false }));
  put(d, beyond, 0, TOP / 2, -PASSAGE.end + 0.01);

  const doorTarget: Target = { kind: "quest", id: "reader", verb: "Ouvrir", label: "Porte blindée" };
  const doorProxy = put(d, spot(new THREE.BoxGeometry(WIDE, 2.4, 0.5), doorTarget), 0, 1.2, 0.2);

  // The card the visitor shows: it only exists during the gesture.
  const card = new THREE.Group();
  const cardFace = cardTexture();
  box(card, 0.112, 0.071, 0.0018, mat(0x14172b, 0.4, 0.3));
  part(card, new THREE.PlaneGeometry(0.11, 0.0696), mat(0xffffff, 0.35, 0.1, { map: cardFace, emissive: 0xffffff, emissiveMap: cardFace, emissiveIntensity: 0.5 }), 0, 0, 0.0011);
  card.visible = false;
  g.add(card);
  const slot = fromDoor(OW / 2 + PIER / 2, 1.21, FD / 2 + 0.075);
  const atReader = d.quaternion.clone();
  const away = slot.clone().add(V(-0.12, -0.3, 0.35).applyQuaternion(d.quaternion));

  let panelGoal = 0;
  let panelOpen = 0;
  let doorGoal = 0;
  let doorOpen = 0;
  let refused = 0;
  let scan: { t: number; done: (() => void) | null; from: THREE.Vector3; turn: THREE.Quaternion } | null = null;
  const forward = new THREE.Vector3();
  const colour = new THREE.Color();

  return {
    group: g,
    interactables: [noteProxy, panelProxy, doorProxy],
    panelCentre: V(WALL, gap.h / 2, GAP_Z),
    doorCentre: fromDoor(0, 1.25, 0),
    panelOpen: () => panelOpen > 0.85,
    doorOpen: () => doorOpen > 0.9,
    setSteps(steps, animate) {
      panelGoal = steps.includes("stairs") ? 1 : 0;
      doorGoal = steps.includes("door") ? 1 : 0;
      if (!animate) {
        panelOpen = panelGoal;
        doorOpen = doorGoal;
      }
      doorTarget.verb = steps.includes("card") ? "Utiliser la carte" : "Ouvrir";
      // The panel gives way only to someone who has read the sheet beside it (or opened it before).
      enable(panelProxy, panelGoal === 0 && steps.includes("uvnote"));
      enable(doorProxy, doorGoal === 0);
    },
    swipe(camera, done) {
      if (scan || doorGoal === 1) return 0;
      // From the visitor's free hand: a little below the eyes, on the left.
      camera.getWorldDirection(forward);
      const from = camera.position.clone().addScaledVector(forward, 0.42);
      from.y -= 0.22;
      from.addScaledVector(V(forward.z, 0, -forward.x).normalize(), 0.1);
      scan = { t: 0, done, from, turn: camera.quaternion.clone() };
      refused = 0;
      card.visible = true;
      card.scale.setScalar(1);
      return READ;
    },
    refuse() {
      if (!scan) refused = 0.9;
    },
    tick(time, dt) {
      // The panel: pushed in, then slid aside into the wall, in a little under three seconds.
      panelOpen = approach(panelOpen, panelGoal, dt / 2.6);
      const push = THREE.MathUtils.smoothstep(panelOpen, 0, 0.3);
      const aside = THREE.MathUtils.smootherstep(panelOpen, 0.28, 1);
      panel.position.x = WALL - 0.03 - 0.12 * push;
      panel.position.z = GAP_Z - (GAP_W + 0.02) * aside;
      leak.material.opacity = 0.12 + 0.025 * Math.sin(time * 1.7) + 0.2 * aside;

      // The card's gesture.
      let state: "idle" | "scan" | "granted" | "refused" = refused > 0 ? "refused" : "idle";
      refused = Math.max(0, refused - dt);
      if (scan) {
        scan.t += dt;
        if (scan.t < FLY) {
          const t = scan.t / FLY;
          const ease = t * t * (3 - 2 * t);
          card.position.lerpVectors(scan.from, slot, ease);
          card.position.y += 0.05 * Math.sin(Math.PI * t);
          card.quaternion.slerpQuaternions(scan.turn, atReader, ease);
          state = "idle";
        } else if (scan.t < READ) {
          card.position.copy(slot);
          card.quaternion.copy(atReader);
          state = "scan";
        } else {
          state = "granted";
          const done = scan.done;
          scan.done = null;
          done?.();
          const t = Math.min(1, (scan.t - READ) / BACK_TO_HAND);
          card.position.lerpVectors(slot, away, t * t);
          card.scale.setScalar(1 - 0.7 * t);
          if (t === 1) {
            card.visible = false;
            scan = null;
          }
        }
      }

      // The door: the bars and the hub first, then the leaves, in about three and a half seconds.
      doorOpen = approach(doorOpen, doorGoal, dt / 3.4);
      const unlock = THREE.MathUtils.smoothstep(doorOpen, 0, 0.3);
      const apart = THREE.MathUtils.smootherstep(doorOpen, 0.32, 1);
      const travel = OW / 2 + 0.02;
      for (const { leaf, side } of leaves) leaf.position.x = side * (OW / 4 + travel * apart);
      for (const { bar, side } of bars) bar.position.x = side * (OW + 0.1) * unlock;
      for (const { half, turn } of halves) {
        half.rotation.z = turn + Math.PI * unlock;
        half.position.x = (turn === 0 ? 1 : -1) * travel * apart;
      }

      const open = doorGoal === 1;
      if (open) state = "granted";
      let glow = 0.75 + 0.35 * Math.sin(time * 1.6);
      if (open) {
        colour.copy(GREEN).lerp(CYAN, apart);
        glow = 2.4;
      } else if (state === "granted") {
        colour.copy(GREEN);
        glow = 2.6;
      } else if (state === "scan") {
        colour.copy(AMBER);
        glow = 1.7 + Math.sin(time * 18);
      } else {
        colour.copy(RED);
        if (state === "refused") glow = Math.sin(time * 26) > 0 ? 3.2 : 0.5;
      }
      strip.emissive.copy(colour);
      strip.emissiveIntensity = glow;
      led.emissive.copy(colour);
      led.emissiveIntensity = glow * 1.6;
      const shown = screens[state];
      if (screen.material.map !== shown) screen.material.map = shown;
      hubGlow.emissiveIntensity = open ? 0.6 + 2.2 * unlock : state === "scan" ? 0.9 : 0.25 + 0.08 * Math.sin(time * 0.8);
      if (doorLight) {
        doorLight.color.copy(colour);
        doorLight.intensity = open ? 2.4 - 1.2 * apart : 2.4 * Math.min(1.6, glow);
      }
      if (beyondLight) beyondLight.intensity = 5 * apart;
      beyond.material.color.setScalar(apart * (0.95 + 0.05 * Math.sin(time * 0.7)));
    },
  };
}
