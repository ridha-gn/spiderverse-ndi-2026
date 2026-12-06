// The « Galerie haute » in the rotunda (docs/MUSEUM_SPEC.md §14): the balcony
// and its parapet, the two curved flights of stairs with lit steps, and the
// three doors on the balcony that lead to the games' rooms, each through a
// hallway. It is meant to feel lived in: a carpet runner up the stairs and round
// the balcony, wood panelling and wall lamps that breathe softly, benches and
// plants, and dust drifting in the light of the hallways.
// The numbers (sizes, where one can walk) live in gallery-plan.ts.

import * as THREE from "three";
import { copies, tube, V } from "./kit";
import { GALLERY, GALLERY_ROOMS, RISE, STAIRS_ANGLE, UPSTAIRS_FEET, angleGap, stepArc } from "./gallery-plan";
import { R } from "./plan";
import { band } from "./podium";
import { marbleTexture, portalTexture, signTexture } from "./textures";
import type { Collider, Target } from "./world";

export type Gallery = {
  group: THREE.Group;
  /** The doors on the balcony, as things the visitor can point at (only from upstairs). */
  interactables: THREE.Object3D[];
  /** The benches and plants of the balcony and its hallways: they only stop feet upstairs. */
  colliders: Collider[];
  /** `glow` is 0 normally and 1 when the portal lights up the architecture. */
  tick(time: number, glow: number): void;
};

/** Accent colour of each room, for the light at the end of its passage. */
export const GALLERY_TINTS: Record<string, { tint: string; accent: number }> = {
  "galerie-archives": { tint: "#c2414b", accent: 0xff5a5f },
  "galerie-table": { tint: "#7c3aed", accent: 0xf5d27a },
  "galerie-mur": { tint: "#c0703a", accent: 0xffb27a },
};

const {
  floor: FLOOR,
  slab: SLAB,
  inner: INNER,
  stairsInner: STAIRS_INNER,
  parapet: PARAPET,
  parapetHeight: PARAPET_H,
  doorW: DOOR_W,
  doorH: DOOR_H,
  hall: LANE,
  hallW: HALL_W,
  hallH: HALL_H,
} = GALLERY;

/** How far each game's door opening reaches on either side of its direction, on the wall. */
const DOOR_HALF = Math.asin((DOOR_W / 2 + 0.14) / R);
/** The wall is this thick at a doorway; the hallway widens behind it. */
const DOORWAY = 0.4;

/** Directions round the balcony (not the stairs) where something can stand against the wall, clear of the doors. */
const nearDoor = (angle: number, margin: number) => GALLERY_ROOMS.some((room) => Math.abs(angleGap(angle, room.angle)) < DOOR_HALF + margin);
const besideStairs = (angle: number, margin = 0) => Math.abs(angleGap(angle, STAIRS_ANGLE)) <= GALLERY.span + margin;

/** The benches against the balcony's wall, between the doors, and the plants that flank each door and the landings. */
const BENCHES = [-54, -126, 40, 140].map((deg) => (deg * Math.PI) / 180);
const PLANTS = [
  ...GALLERY_ROOMS.flatMap((room) => [room.angle - 0.17, room.angle + 0.17]),
  STAIRS_ANGLE - GALLERY.span - 0.1,
  STAIRS_ANGLE + GALLERY.span + 0.1,
];

export function buildGallery(highQuality: boolean): Gallery {
  const group = new THREE.Group();
  const interactables: THREE.Object3D[] = [];
  const colliders: Collider[] = [];
  const shadow = <T extends THREE.Mesh>(mesh: T) => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };
  const stone = new THREE.MeshStandardMaterial({ color: 0xc9c6bd, roughness: 0.7, emissive: 0xaab4ff, emissiveIntensity: 0 });
  // A warm terrazzo underfoot, rather than dark grey.
  const paving = new THREE.MeshStandardMaterial({ color: 0x8a7a66, roughness: 0.5, metalness: 0.05 });
  const steps = new THREE.MeshStandardMaterial({ color: 0xb9b5ab, roughness: 0.62 });
  const marble = marbleTexture();
  marble.wrapS = marble.wrapT = THREE.RepeatWrapping;
  const treadStone = new THREE.MeshStandardMaterial({ color: 0xffffff, map: marble, roughness: 0.25, metalness: 0.04 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xc9a45c, roughness: 0.28, metalness: 1 });
  const strip = new THREE.MeshBasicMaterial({ color: 0xffd9a0, toneMapped: false, fog: false });
  // The carpet: a deep wine red, soft (no shine), edged with brass.
  const carpet = new THREE.MeshStandardMaterial({ color: 0x6e1f2b, roughness: 0.95 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x6b4a32, roughness: 0.55, metalness: 0.05 });
  // The wall lamps' frosted glass: it breathes slowly in `tick`.
  const lampGlass = new THREE.MeshBasicMaterial({ color: 0xffd9a0, toneMapped: false, fog: false });
  const leaf = new THREE.MeshStandardMaterial({ color: 0x3f7a4a, roughness: 0.8 });
  const pot = new THREE.MeshStandardMaterial({ color: 0xd9cbb3, roughness: 0.6 });
  const gap = GALLERY.span; // the balcony stops where the stairs arrive, on both sides of +z

  // ---- The balcony: its floor, the parapet along its edge, a brass handrail ----------
  const slab = shadow(new THREE.Mesh(band(INNER, R - 0.03, FLOOR - SLAB, FLOOR, gap), paving));
  const parapet = shadow(new THREE.Mesh(band(INNER, INNER + PARAPET, FLOOR - SLAB - 0.08, FLOOR + PARAPET_H, gap), stone));
  const rail = new THREE.Mesh(band(INNER - 0.035, INNER + PARAPET + 0.035, FLOOR + PARAPET_H, FLOOR + PARAPET_H + 0.06, gap), brass);
  // A warm line of light under the edge of the balcony, as under the podium's steps.
  const underline = new THREE.Mesh(band(INNER - 0.012, INNER + 0.01, FLOOR - SLAB - 0.11, FLOOR - SLAB - 0.09, gap), strip);
  // The carpet runner round the balcony, nearer the wall than the columns, between two brass edges.
  const runnerIn = R - 2.15;
  const runnerOut = R - 0.85;
  const runner = new THREE.Mesh(band(runnerIn, runnerOut, FLOOR, FLOOR + 0.012, gap), carpet);
  runner.receiveShadow = true;
  const edges = [runnerIn, runnerOut].map((r) => new THREE.Mesh(band(r - 0.025, r + 0.025, FLOOR, FLOOR + 0.016, gap), brass));
  group.add(slab, parapet, rail, underline, runner, ...edges);

  // Where the stairs arrive, the balcony is wider than the stairs: a short piece of parapet joins the two.
  for (const side of [-1, 1] as const) {
    const angle = STAIRS_ANGLE + side * gap;
    const length = STAIRS_INNER + PARAPET - INNER;
    const middle = (INNER + STAIRS_INNER + PARAPET) / 2;
    const piece = shadow(new THREE.Mesh(new THREE.BoxGeometry(length, PARAPET_H + SLAB + 0.08, PARAPET), stone));
    piece.position.set(Math.cos(angle) * middle, FLOOR + (PARAPET_H - SLAB - 0.08) / 2, Math.sin(angle) * middle);
    piece.rotation.y = -angle;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(length + 0.07, 0.06, PARAPET + 0.07), brass);
    cap.position.set(piece.position.x, FLOOR + PARAPET_H + 0.03, piece.position.z);
    cap.rotation.y = -angle;
    group.add(piece, cap);
  }

  // ---- The two flights of stairs -----------------------------------------------------
  // One step = a slice of ring between the parapet and the wall; every step is a copy of the same shape.
  const ring = (inner: number, outer: number, angle: number) => {
    const profile = [
      [inner, 0],
      [outer, 0],
      [outer, 1],
      [inner, 1],
      [inner, 0],
    ].map(([r, y]) => new THREE.Vector2(r, y));
    return new THREE.LatheGeometry(profile, Math.max(2, Math.ceil(angle / 0.02)), 0, angle);
  };
  const list: { index: number; from: number; to: number; side: -1 | 1 }[] = [];
  for (const side of [-1, 1] as const) {
    for (let index = side < 0 ? 1 : 2; index <= GALLERY.steps; index += 1) {
      const [from, to] = stepArc(index, side);
      // The bottom step is shared by both flights: listed once, across the whole foot.
      if (index === 1) list.push({ index, from: STAIRS_ANGLE - GALLERY.foot, to: STAIRS_ANGLE + GALLERY.foot, side });
      else list.push({ index, from, to, side });
    }
  }
  // A lathe slice covers the directions [π/2 - angle, π/2] when not turned; turning it by ψ moves it by -ψ.
  const turn = (to: number) => Math.PI / 2 - to;
  const geometries = new Map<string, THREE.LatheGeometry>();
  const shapeOf = (inner: number, outer: number, angle: number) => {
    const key = `${inner}:${outer}:${Math.round(angle * 1e5)}`;
    if (!geometries.has(key)) geometries.set(key, ring(inner, outer, angle));
    return geometries.get(key)!;
  };
  // The middle of the stairs' walking width, and the carpet up its middle (1.3 m wide).
  const middle = (STAIRS_INNER + PARAPET + R) / 2;
  // The shared bottom step is twice as wide as the others: it gets its own shapes.
  for (const wide of [true, false]) {
    const picked = list.filter((s) => (s.index === 1) === wide);
    const angle = picked[0].to - picked[0].from;
    const shape = shapeOf(STAIRS_INNER, R - 0.03, angle);
    shadow(
      copies(group, shape, steps, picked.length, (i, o) => {
        const s = picked[i];
        o.rotation.y = turn(s.to);
        o.scale.set(1, s.index * RISE - 0.04, 1);
      }),
    );
    shadow(
      copies(group, shape, treadStone, picked.length, (i, o) => {
        const s = picked[i];
        o.rotation.y = turn(s.to);
        o.position.y = s.index * RISE - 0.04;
        o.scale.set(1, 0.04, 1);
      }),
    );
    copies(group, shapeOf(middle - 0.65, middle + 0.65, angle), carpet, picked.length, (i, o) => {
      const s = picked[i];
      o.rotation.y = turn(s.to);
      o.position.y = s.index * RISE;
      o.scale.set(1, 0.012, 1);
    }).receiveShadow = true;
  }
  // The parapet climbs with the stairs from the second step, its top following each step.
  const climbing = list.filter((s) => s.index >= 2);
  shadow(
    copies(group, shapeOf(STAIRS_INNER, STAIRS_INNER + PARAPET, climbing[0].to - climbing[0].from), stone, climbing.length, (i, o) => {
      const s = climbing[i];
      o.rotation.y = turn(s.to);
      o.scale.set(1, s.index * RISE + PARAPET_H, 1);
    }),
  );
  // A line of light under every nosing: at the low edge of each step; and a brass rod holding the carpet there.
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const edgeOf = (s: (typeof climbing)[number]) => (s.side > 0 ? s.from : s.to);
  copies(group, unit, strip, climbing.length, (i, o) => {
    const s = climbing[i];
    const edge = edgeOf(s);
    o.position.set(Math.cos(edge) * middle, s.index * RISE - 0.055, Math.sin(edge) * middle);
    o.rotation.y = -edge;
    o.scale.set(R - STAIRS_INNER - PARAPET - 0.2, 0.016, 0.03);
  });
  copies(group, new THREE.CylinderGeometry(0.012, 0.012, 1.42, 8), brass, climbing.length, (i, o) => {
    const s = climbing[i];
    const edge = edgeOf(s);
    // Just above the tread of the step below, where the carpet folds over the nosing.
    o.position.set(Math.cos(edge) * middle, (s.index - 1) * RISE + 0.02, Math.sin(edge) * middle);
    o.rotation.set(0, -edge, Math.PI / 2);
  });
  // The risers: a slice of ring has no faces at its ends, so each step's front is closed here, from the floor
  // up to its tread (the shared bottom step has a front on both sides).
  const risers = [
    ...climbing.map((s) => ({ edge: edgeOf(s), height: s.index * RISE })),
    ...[-1, 1].map((side) => ({ edge: STAIRS_ANGLE + side * GALLERY.foot, height: RISE })),
  ];
  const riserMiddle = (STAIRS_INNER + R - 0.03) / 2;
  shadow(
    copies(group, unit, steps, risers.length, (i, o) => {
      const { edge, height } = risers[i];
      o.position.set(Math.cos(edge) * riserMiddle, height / 2, Math.sin(edge) * riserMiddle);
      o.rotation.y = -edge;
      o.scale.set(R - 0.03 - STAIRS_INNER, height, 0.02);
    }),
  );
  // The handrail on the parapet, a smooth slope from the second step to the balcony, then along the joining piece.
  const railRadius = STAIRS_INNER + PARAPET / 2;
  for (const side of [-1, 1] as const) {
    const points: THREE.Vector3[] = [];
    for (let index = 2; index <= GALLERY.steps; index += 1) {
      const [from, to] = stepArc(index, side);
      const angle = (from + to) / 2;
      points.push(V(Math.cos(angle) * railRadius, index * RISE + PARAPET_H + 0.04, Math.sin(angle) * railRadius));
    }
    const end = STAIRS_ANGLE + side * (GALLERY.span + 0.02);
    points.push(V(Math.cos(end) * railRadius, FLOOR + PARAPET_H + 0.04, Math.sin(end) * railRadius));
    tube(group, points, 0.035, brass, false, 8);
  }

  // ---- Wall lamps, panelling, benches and plants -------------------------------------
  // Wall lamps: a brass bracket and a frosted glass shade, all along the balcony and up the stairs' wall.
  const lamps: { angle: number; y: number }[] = [];
  for (let deg = 0; deg < 360; deg += 12) {
    const angle = (deg * Math.PI) / 180;
    if (nearDoor(angle, 0.08)) continue;
    if (besideStairs(angle)) {
      // Up the stairs, each lamp follows the step under it.
      const away = Math.abs(angleGap(angle, STAIRS_ANGLE));
      const height = Math.min(GALLERY.steps, Math.max(1, Math.round((away / GALLERY.span) * GALLERY.steps))) * RISE;
      lamps.push({ angle, y: height + 2.1 });
    } else {
      lamps.push({ angle, y: FLOOR + 2.1 });
    }
  }
  const placeOnWall = (o: THREE.Object3D, angle: number, radius: number, y: number) => {
    o.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    o.rotation.y = -angle;
  };
  copies(group, new THREE.BoxGeometry(0.22, 0.05, 0.08), brass, lamps.length, (i, o) => placeOnWall(o, lamps[i].angle, R - 0.12, lamps[i].y - 0.1));
  copies(group, new THREE.CylinderGeometry(0.09, 0.12, 0.26, 12), lampGlass, lamps.length, (i, o) => placeOnWall(o, lamps[i].angle, R - 0.25, lamps[i].y));

  // Wood panelling along the balcony's wall, up to the hand, with a brass rail on top; open at each door.
  const cuts = GALLERY_ROOMS.map((room) => room.angle).sort((a, b) => a - b);
  const stretches: [number, number][] = [];
  const stairsFrom = STAIRS_ANGLE + gap;
  const stairsTo = STAIRS_ANGLE - gap + Math.PI * 2;
  // From the end of one flight, round the balcony to the other, cut at each door.
  let from = stairsFrom;
  for (const angle of [...cuts.map((a) => (a < stairsFrom ? a + Math.PI * 2 : a)).sort((a, b) => a - b), stairsTo + DOOR_HALF]) {
    const to = angle - DOOR_HALF;
    if (to > from) stretches.push([from, Math.min(to, stairsTo)]);
    from = angle + DOOR_HALF;
  }
  for (const [a, b] of stretches) {
    // A cylinder's θ is measured from +z towards +x: θ = π/2 - direction.
    const panel = new THREE.Mesh(new THREE.CylinderGeometry(R - 0.04, R - 0.04, 1.1, Math.max(4, Math.ceil((b - a) / 0.05)), 1, true, Math.PI / 2 - b, b - a), wood);
    panel.material.side = THREE.BackSide;
    panel.position.y = FLOOR + 0.55;
    const cap = [
      [R - 0.09, FLOOR + 1.1],
      [R - 0.02, FLOOR + 1.1],
      [R - 0.02, FLOOR + 1.14],
      [R - 0.09, FLOOR + 1.14],
      [R - 0.09, FLOOR + 1.1],
    ].map(([r, y]) => new THREE.Vector2(r, y));
    const top = new THREE.Mesh(new THREE.LatheGeometry(cap, Math.max(4, Math.ceil((b - a) / 0.05)), Math.PI / 2 - b, b - a), brass);
    group.add(panel, top);
  }

  // Benches against the wall: a wooden seat on two brass legs. They stop feet upstairs only.
  for (const angle of BENCHES) {
    const bench = new THREE.Group();
    placeOnWall(bench, angle, R - 0.55, FLOOR);
    const seat = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 2), wood));
    seat.position.y = 0.45;
    const back = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.5, 2), wood));
    back.position.set(0.24, 0.78, 0);
    bench.add(seat, back);
    for (const end of [-0.85, 0.85]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.06), brass);
      leg.position.set(0, 0.21, end);
      bench.add(leg);
    }
    group.add(bench);
    for (const along of [-0.6, 0.6]) {
      const a = angle + along / (R - 0.55);
      colliders.push({ x: Math.cos(a) * (R - 0.55), z: Math.sin(a) * (R - 0.55), r: 0.45, above: UPSTAIRS_FEET });
    }
  }
  // Plants in pale pots: by each door and on both landings.
  const plant = (parent: THREE.Object3D, x: number, y: number, z: number, size = 1) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.scale.setScalar(size);
    const vase = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.2, 0.5, 16), pot));
    vase.position.y = 0.25;
    g.add(vase);
    const foliage: [number, number, number, number][] = [
      [0, 0.95, 0, 0.36],
      [0.16, 0.78, 0.08, 0.26],
      [-0.14, 0.82, -0.1, 0.28],
      [0.02, 1.22, -0.04, 0.22],
    ];
    for (const [fx, fy, fz, fr] of foliage) {
      const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(fr, 1), leaf);
      ball.position.set(fx, fy, fz);
      ball.castShadow = true;
      g.add(ball);
    }
    parent.add(g);
    return g;
  };
  const swaying: THREE.Object3D[] = [];
  for (const angle of PLANTS) {
    const at = { x: Math.cos(angle) * (R - 0.5), z: Math.sin(angle) * (R - 0.5) };
    swaying.push(plant(group, at.x, FLOOR, at.z));
    colliders.push({ ...at, r: 0.35, above: UPSTAIRS_FEET });
  }

  // ---- The three doors on the balcony, and their hallways -------------------------------
  const frame = new THREE.MeshStandardMaterial({ color: 0x9a8250, roughness: 0.36, metalness: 0.9 });
  const ceiling = new THREE.MeshStandardMaterial({ color: 0xe9e2d6, roughness: 0.9 });
  const dusts: { points: THREE.Points; base: Float32Array }[] = [];
  for (const room of GALLERY_ROOMS) {
    const dx = Math.cos(room.angle);
    const dz = Math.sin(room.angle);
    const colours = GALLERY_TINTS[room.slug];
    const g = new THREE.Group();
    g.rotation.y = Math.atan2(-dx, -dz); // the hallway runs along local -z, and local +x is on the visitor's right
    g.position.y = FLOOR;
    /** A point of the hallway in the rotunda's frame, for the colliders: `lateral` is local x, `forward` is -z. */
    const world = (lateral: number, forward: number) => ({ x: dx * forward - dz * lateral, z: dz * forward + dx * lateral });
    const start = R + DOORWAY; // where the hallway begins, behind the doorway
    const length = LANE - DOORWAY;
    const mid = -(start + length / 2);

    // The doorway through the wall, as wide as the door.
    for (const side of [-1, 1]) {
      const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.2, DOOR_H, DOORWAY + 0.2), wood);
      cheek.position.set(side * (DOOR_W / 2 + 0.1), DOOR_H / 2, -(R + DOORWAY / 2 - 0.1));
      g.add(cheek);
    }
    const doorwayFloor = new THREE.Mesh(new THREE.PlaneGeometry(DOOR_W, DOORWAY + 0.2), carpet);
    doorwayFloor.rotation.x = -Math.PI / 2;
    doorwayFloor.position.set(0, 0.012, -(R + DOORWAY / 2 - 0.1));
    g.add(doorwayFloor);

    // The hallway: a terrazzo floor and a carpet runner, panelled walls in the room's colour, a pale ceiling.
    const floorPlane = new THREE.Mesh(new THREE.PlaneGeometry(HALL_W, length), paving);
    floorPlane.rotation.x = -Math.PI / 2;
    floorPlane.position.set(0, 0.006, mid);
    floorPlane.receiveShadow = true;
    const hallRunner = new THREE.Mesh(new THREE.PlaneGeometry(1.5, length - 0.4), carpet);
    hallRunner.rotation.x = -Math.PI / 2;
    hallRunner.position.set(0, 0.014, mid);
    const roof = new THREE.Mesh(new THREE.PlaneGeometry(HALL_W, length), ceiling);
    roof.rotation.x = Math.PI / 2;
    roof.position.set(0, HALL_H, mid);
    // A long soft light down the middle of the ceiling.
    const skylight = new THREE.Mesh(new THREE.PlaneGeometry(0.5, length - 1.2), lampGlass);
    skylight.rotation.x = Math.PI / 2;
    skylight.position.set(0, HALL_H - 0.01, mid);
    g.add(floorPlane, hallRunner, roof, skylight);
    for (const edge of [-0.76, 0.76]) {
      const line = new THREE.Mesh(new THREE.PlaneGeometry(0.05, length - 0.4), brass);
      line.rotation.x = -Math.PI / 2;
      line.position.set(edge, 0.016, mid);
      g.add(line);
    }
    const painted = new THREE.MeshStandardMaterial({ color: new THREE.Color(colours.tint).lerp(new THREE.Color(0x1b1d2e), 0.55), roughness: 0.85 });
    for (const side of [-1, 1]) {
      const x = side * (HALL_W / 2 + 0.1);
      const upper = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.2, HALL_H, length), painted));
      upper.position.set(x, HALL_H / 2, mid);
      const wainscot = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.1, length), wood);
      wainscot.position.set(x - side * 0.12, 0.55, mid);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, length), brass);
      cap.position.set(x - side * 0.13, 1.12, mid);
      // Shoulders: from the doorway's edge to the hallway's wall, behind the rotunda's wall.
      const shoulder = new THREE.Mesh(new THREE.BoxGeometry((HALL_W - DOOR_W) / 2 + 0.2, HALL_H, 0.2), painted);
      shoulder.position.set(side * (DOOR_W / 2 + (HALL_W - DOOR_W) / 4 + 0.1), HALL_H / 2, -(start - 0.1));
      g.add(upper, wainscot, cap, shoulder);
      // Three wall lamps along each side.
      for (const along of [0.22, 0.5, 0.78]) {
        const z = -(start + length * along);
        const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.22), brass);
        bracket.position.set(x - side * 0.14, 2.2, z);
        const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.26, 12), lampGlass);
        shade.position.set(x - side * 0.26, 2.3, z);
        g.add(bracket, shade);
      }
    }
    // Two framed posters of the game, facing each other halfway down.
    for (const side of [-1, 1]) {
      const poster = new THREE.Mesh(
        new THREE.PlaneGeometry(1.8, 0.56),
        new THREE.MeshBasicMaterial({ map: signTexture(room.name, room.game), transparent: true, toneMapped: false, fog: false }),
      );
      poster.position.set(side * (HALL_W / 2 - 0.02), 1.75, -(start + length * 0.36));
      poster.rotation.y = -side * (Math.PI / 2);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.72, 1.96), frame);
      back.position.set(side * (HALL_W / 2 - 0.0), 1.75, -(start + length * 0.36));
      g.add(back, poster);
    }
    // A bench on the left, a plant on the right, a little way in.
    const benchZ = -(start + length * 0.62);
    const seat = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.08, 1.6), wood));
    seat.position.set(-(HALL_W / 2 - 0.3), 0.45, benchZ);
    const seatBack = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.45, 1.6), wood));
    seatBack.position.set(-(HALL_W / 2 - 0.1), 0.75, benchZ);
    g.add(seat, seatBack);
    for (const end of [-0.65, 0.65]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.42, 0.05), brass);
      leg.position.set(-(HALL_W / 2 - 0.3), 0.21, benchZ + end);
      g.add(leg);
    }
    for (const end of [-0.5, 0.5]) colliders.push({ ...world(-(HALL_W / 2 - 0.3), -(benchZ + end)), r: 0.32, above: UPSTAIRS_FEET });
    const plantZ = -(start + length * 0.3);
    swaying.push(plant(g, HALL_W / 2 - 0.4, 0, plantZ, 0.9));
    colliders.push({ ...world(HALL_W / 2 - 0.4, -plantZ), r: 0.3, above: UPSTAIRS_FEET });

    // The door's brass frame on the balcony, its sign, and the room's light at the end of the hallway.
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, DOOR_H + 0.28, 0.5), frame);
      post.position.set(side * (DOOR_W / 2 + 0.14), (DOOR_H + 0.28) / 2, -(R - 0.2));
      g.add(post);
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(DOOR_W + 0.84, 0.28, 0.5), frame);
    lintel.position.set(0, DOOR_H + 0.14, -(R - 0.2));
    const glowing = new THREE.Mesh(new THREE.PlaneGeometry(HALL_W, HALL_H), new THREE.MeshBasicMaterial({ map: portalTexture(true, colours.tint), fog: false }));
    glowing.position.set(0, HALL_H / 2, -(R + LANE - 0.05));
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 1),
      new THREE.MeshBasicMaterial({ map: signTexture(room.name, room.game), transparent: true, toneMapped: false, fog: false }),
    );
    sign.position.set(0, DOOR_H + 0.95, -(R - 0.08));
    g.add(lintel, glowing, sign);
    const target: Target = { kind: "door", slug: room.slug, name: room.name, open: true };
    const proxy = new THREE.Mesh(new THREE.PlaneGeometry(DOOR_W, DOOR_H), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    proxy.userData.target = target;
    proxy.userData.upstairs = true;
    proxy.position.set(0, DOOR_H / 2, -(R - 0.3));
    g.add(proxy);
    interactables.push(proxy);
    if (highQuality) {
      // The room's colour from the far end, and a warm light halfway down.
      const light = new THREE.PointLight(colours.accent, 16, 8, 2);
      light.position.set(0, 2.2, -(R + LANE - 1.2));
      const warm = new THREE.PointLight(0xffd9a0, 10, 7, 2);
      warm.position.set(0, HALL_H - 0.4, mid);
      g.add(light, warm);
    }

    // Dust drifting slowly in the light of the hallway.
    const count = 60;
    const base = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      base[i * 3] = (Math.random() - 0.5) * (HALL_W - 0.4);
      base[i * 3 + 1] = 0.4 + Math.random() * (HALL_H - 0.8);
      base[i * 3 + 2] = -(start + 0.3 + Math.random() * (length - 0.6));
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(base.slice(), 3));
    const points = new THREE.Points(
      geometry,
      new THREE.PointsMaterial({ color: 0xfff1d6, size: 0.025, transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false }),
    );
    g.add(points);
    dusts.push({ points, base });

    group.add(g);
  }

  return {
    group,
    interactables,
    colliders,
    tick(time, glow) {
      // The steps' lines of light breathe slowly, like the podium's; brighter while the portal is open.
      strip.color.setHex(0xffd9a0).multiplyScalar(0.8 + 0.12 * Math.sin(time * 0.9) + 0.3 * glow);
      stone.emissiveIntensity = 0.3 * glow;
      // The wall lamps breathe too, a little out of step with the stairs.
      lampGlass.color.setHex(0xffd9a0).multiplyScalar(0.92 + 0.08 * Math.sin(time * 0.6 + 1.3));
      // The plants stir, as if a door had just opened somewhere.
      swaying.forEach((p, i) => (p.rotation.z = 0.025 * Math.sin(time * 0.7 + i * 1.9)));
      for (const { points, base } of dusts) {
        const position = points.geometry.getAttribute("position") as THREE.BufferAttribute;
        const array = position.array as Float32Array;
        for (let i = 0; i < array.length; i += 3) {
          array[i] = base[i] + 0.12 * Math.sin(time * 0.21 + i);
          array[i + 1] = base[i + 1] + 0.18 * Math.sin(time * 0.13 + i * 0.7);
          array[i + 2] = base[i + 2] + 0.12 * Math.cos(time * 0.17 + i * 1.3);
        }
        position.needsUpdate = true;
      }
    },
  };
}
