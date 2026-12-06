// « La Roulette Souvenir », played on its table in the casino room: a walnut table of about 1.6 × 0.9 m with a padded
// leather rail, the wheel (0.80 m across) at its right end, and at its left a baize layout with three zones, 2006–2016,
// 2017–2026 and 2027–2046, the last behind a dashed frame with the « SCÉNARIO FICTIF » stamp (as on /table/roulette).
// On the visitor's rim lie their two chips and a brass plate « Lancer la bille »; a big screen floats behind.
//
// The page drives it with commands (RouletteTableCommand): the chips slide onto the zone chosen, and each spin is
// planned to end in the pocket the page names (casino-roulette.ts: planSpin, spinPoseAt), any pocket of the period the
// server drew from. The wheel is code-built first (the stand-in, at the model's own sizes); the prepared model
// (/models/casino/roulette.glb, casino-models-report.md) takes its place once loaded, but only while the ball rests,
// never in the middle of a spin. The table is built in its own frame: the visitor stands at +z.

import * as THREE from "three";
import { clientLogger } from "@/lib/logger/client";
import { loadScene } from "./assets";
import { CASINO_TILE, casinoMaterials, tileUvs } from "./casino-materials";
import { chipTexture, plateTexture, rouletteScreenTexture, zoneFrameTexture } from "./casino-screens";
import { RING_CANVAS, ROULETTE_LAYOUT, glowTexture, ringUv, rouletteLayoutTexture, rouletteRingTexture } from "./textures";
import {
  RING,
  ROTOR_IDLE,
  ROULETTE_BALL_RADIUS,
  ROULETTE_SIZES,
  SPIN_SECONDS,
  planSpin,
  periodControl,
  rouletteControls,
  rouletteScreen,
  slotAngle,
  spinPoseAt,
  wrapAngle,
  type RouletteControlId,
  type RouletteScreen,
  type RouletteTableCommand,
  type SpinPlan,
  type SpinPose,
} from "../_lib/casino-roulette";
import type { PeriodId } from "../../(app)/table/_lib/games/roulette";
import type { Target } from "./world";

/**
 * The roulette table, driven by the page. While a spin runs, `choose` does nothing (the chips stay on the zone played,
 * the glow does not move), and a new `spin` first lands the one under way, then starts (as the dice table does). The
 * page refuses both while it is busy anyway. The wheel moves only when played: still before the first spin (and after
 * a `rest` without a pocket), it coasts to a stop after each landing, the ball turning with it; never under reduced motion.
 */
export type RouletteTable = {
  /** The controls' invisible targets, of kind `casino-control` (game « roulette »): the three zones, the plate, the wheel. */
  interactables: THREE.Object3D[];
  command(c: RouletteTableCommand): void;
  /** The control under the pointer, lit; null for none. */
  hover(control: RouletteControlId | null): void;
  /** Puts a spin under way at its end, the ball in its pocket, and calls `onLanded` once (nothing with no spin under way). */
  stop(): void;
  /** True when no spin is under way. */
  landed(): boolean;
  tick(dt: number): void;
  /** Told once per spin when the ball has settled in its pocket; at once (inside `command`) with reduced motion. */
  onLanded: () => void;
};

const COMPONENT = "Musée · Casino des Souvenirs";
const MODEL = "casino/roulette.glb";
/** The station's colour for the screen's frame and title (the station's ring is a deeper violet). */
const COLOUR = "#a78bfa";
/** The table's top, its walnut, in the table's frame. */
const TOP = 0.84;
/** The table's body: x across (the visitor's left to right), z from the far side to the visitor's. */
const BODY = { x0: -0.8, x1: 0.8, z0: -0.46, z1: 0.46 };
/** The wheel: its axis in the table's frame, and its base, sunk 10 cm into the table so that its bowl rises out of the top. */
export const ROULETTE_WHEEL_AT = { x: 0.38, z: 0, y: TOP - 0.1 };
/** The felt of the layout: its far left corner in the table's frame; its size is the layout texture's (ROULETTE_LAYOUT). */
const FELT = { x0: -0.76, z0: -0.4, w: ROULETTE_LAYOUT.metres[0], d: ROULETTE_LAYOUT.metres[1] };
/** The visitor's rim, in front of the felt: the chips' place when no period is chosen, and the plate « Lancer la bille ». */
const RIM_Z = 0.32;
const CHIPS_HOME = { x: -0.52, z: RIM_Z };
const PLATE = { x: -0.13, z: RIM_Z, w: 0.24, d: 0.06 };
/** The big screen behind the table: its middle in the table's frame and its size in metres. */
export const ROULETTE_SCREEN_AT = { y: 1.8, z: -0.62, w: 1.6, h: 0.9 };
/** What the table covers on the floor, in its own frame (the leather rail and the screen above included). */
export const ROULETTE_TABLE_BOX = { x0: -0.86, x1: 0.86, z0: -0.65, z1: 0.52 };
/** A chip, and how long the two take to slide to a zone. */
const CHIP = { r: 0.03, h: 0.008 };
const CHIP_SECONDS = 0.35;
/** After a landing the rotor coasts from its idle speed to a stop: its speed falls by e every this many seconds, and it
 * stops below `COAST_STOP` (rad/s), within about 6 s. */
const COAST_SECONDS = 1.5;
const COAST_STOP = 0.01;
/**
 * The warm halo round the ball, so that a 9 mm ball reads from the visitor's place: its size (metres across), its
 * opacity while the ball runs and at rest, and how long it takes to fade after the landing (seconds).
 */
const HALO = { size: 0.09, running: 1, resting: 0.12, fade: 1.2 };
/** Where the ball waits before the first spin: on the bowl's flat rim, on the visitor's side (wheel frame). */
const BALL_WAITING = { x: 0, y: 0.284 + ROULETTE_BALL_RADIUS, z: 0.328 };

/** True for a slot the ball may land in: a pocket of a period, never « 0 » or « 00 » nor a slot off the ring. */
export function isLandingSlot(slot: number): boolean {
  return Number.isInteger(slot) && slot >= 0 && slot < RING.length && RING[slot].kind === "period";
}

/** A zone of the felt, in the table's frame: its middle and its size (metres). */
export function zoneBox(period: PeriodId): { x: number; z: number; w: number; d: number } {
  const zone = ROULETTE_LAYOUT.zones.find((z) => z.period === period)!;
  const w = (zone.x1 - zone.x0) * FELT.w;
  const d = (zone.y1 - zone.y0) * FELT.d;
  return { x: FELT.x0 + ((zone.x0 + zone.x1) / 2) * FELT.w, z: FELT.z0 + ((zone.y0 + zone.y1) / 2) * FELT.d, w, d };
}

/** Where the two chips lie: on the zone of the period chosen, below its words (clear of its stamp), or on the visitor's rim. */
export function chipSpot(period: PeriodId | null): { x: number; z: number } {
  if (period === null) return { ...CHIPS_HOME };
  const zone = ROULETTE_LAYOUT.zones.find((z) => z.period === period)!;
  return { x: FELT.x0 + ((zone.x0 + zone.x1) / 2) * FELT.w, z: FELT.z0 + (zone.y0 + 0.7 * (zone.y1 - zone.y0)) * FELT.d };
}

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

/** A turned shape: `profile` is [radius, height] pairs (wheel frame, metres). */
const lathe = (profile: [number, number][], segments = 72) => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segments);

/** The ring's rings of vertices (radius, height), as the model's (casino-models-report.md): the pocket band slopes down to the flat number band. */
const RING_PROFILE: [number, number][] = RING_CANVAS.uv.map(([r], i) => [r, [0.1668, 0.1593, 0.1591, 0.1589, 0.1584, 0.1584][i]]);

/** The stand-in's number ring, facing up, its uvs those of the model's ring (ringUv): the same canvas paints both. */
function ringGeometry(): THREE.BufferGeometry {
  const around = RING.length * 4;
  const positions: number[] = [];
  const uvs: number[] = [];
  for (let k = 0; k <= around; k++) {
    const a = (k / around) * Math.PI * 2;
    for (const [r, y] of RING_PROFILE) {
      positions.push(r * Math.cos(a), y, -r * Math.sin(a));
      uvs.push(...ringUv(a, r));
    }
  }
  const rings = RING_PROFILE.length;
  const index: number[] = [];
  for (let k = 0; k < around; k++) {
    for (let j = 0; j < rings - 1; j++) {
      const i0 = k * rings + j;
      const o0 = i0 + 1;
      const i1 = i0 + rings;
      const o1 = i1 + 1;
      // Counter-clockwise seen from above: the face looks up.
      index.push(i0, o0, o1, i0, o1, i1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * The code-built wheel, at the model's sizes (wheel frame: its axis at x = z = 0, its base at y = 0): a walnut bowl with
 * a brass band, and the rotor, which turns: the cone and its brass turret with four arms, the ring of pockets, the slope
 * outside it and the gold rim the ball runs on.
 */
function standInWheel(ringMaterial: THREE.Material, walnut: THREE.Material, brass: THREE.Material) {
  const bowl = new THREE.Group();
  // The bowl's wall rises from below the rotor's rim to its flat top (r 0.2973 to 0.3588), then falls away to 0.40 m.
  mesh(bowl, lathe([[0.2975, 0.2], [0.2975, 0.288], [0.33, 0.287], [0.3588, 0.279], [0.4, 0.25], [0.4, 0.05]]), walnut);
  mesh(bowl, new THREE.TorusGeometry(0.396, 0.007, 8, 72).rotateX(Math.PI / 2).translate(0, 0.252, 0), brass).castShadow = false;
  const rotor = new THREE.Group();
  mesh(rotor, ringGeometry(), ringMaterial);
  // The cone, from the turret down to the ring's inner edge; the slope outside the ring, its wall, and the gold rim.
  mesh(rotor, lathe([[0.0604, 0.1876], [0.1684, 0.1683]]), walnut);
  mesh(rotor, lathe([[0.2201, 0.1584], [0.223, 0.164], [0.268, 0.178], [0.268, 0.2353]]), walnut);
  mesh(rotor, lathe([[0.268, 0.2353], [0.2965, 0.2353], [0.2965, 0.222]]), brass).castShadow = false;
  // The turret: a brass spindle, its knob, and a cross of four arms that shows the rotor turning.
  mesh(rotor, new THREE.CylinderGeometry(0.018, 0.03, 0.3, 16), brass, 0, 0.1876 + 0.15, 0);
  mesh(rotor, new THREE.SphereGeometry(0.026, 16, 12), brass, 0, 0.5, 0);
  for (const turn of [0, Math.PI / 2]) {
    const arm = mesh(rotor, new THREE.CylinderGeometry(0.006, 0.006, 0.2, 8), brass, 0, 0.43, 0);
    arm.rotation.set(Math.PI / 2, 0, turn);
    arm.castShadow = false;
  }
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2;
    mesh(rotor, new THREE.SphereGeometry(0.012, 10, 8), brass, 0.1 * Math.cos(a), 0.43, -0.1 * Math.sin(a)).castShadow = false;
  }
  return { bowl, rotor };
}

export function buildRouletteTable(
  parent: THREE.Group,
  at: { x: number; z: number },
  turn: number,
  options: { reduced: boolean; highQuality: boolean; onLanded?: () => void },
): RouletteTable {
  const table = new THREE.Group();
  table.position.set(at.x, 0, at.z);
  table.rotation.y = turn;
  parent.add(table);

  // ---- The table: walnut, a brass band, a leather rail on the visitor's side and the felt's end --------------
  const m = casinoMaterials(options.highQuality);
  const width = BODY.x1 - BODY.x0;
  const depth = BODY.z1 - BODY.z0;
  const box = (x: number, y: number, z: number, tile: readonly [number, number], across = x, up = y) => tileUvs(new THREE.BoxGeometry(x, y, z), across, up, tile);
  // A cabinet a little inside the top, the top itself, a brass band under its edge and a brass plinth on the floor.
  mesh(table, box(width - 0.08, TOP - 0.06, depth - 0.08, CASINO_TILE.walnut), m.walnut, 0, (TOP - 0.06) / 2, 0);
  mesh(table, box(width, 0.04, depth, CASINO_TILE.walnut, width, depth), m.walnut, 0, TOP - 0.02, 0);
  mesh(table, new THREE.BoxGeometry(width + 0.006, 0.014, depth + 0.006), m.brass, 0, TOP - 0.045, 0).castShadow = false;
  mesh(table, new THREE.BoxGeometry(width - 0.04, 0.04, depth - 0.04), m.brass, 0, 0.02, 0).castShadow = false;
  const rail = (length: number) => tileUvs(new THREE.CylinderGeometry(0.045, 0.045, length, 20), 0.28, length, CASINO_TILE.leather);
  const front = mesh(table, rail(width + 0.02), m.leather, 0, TOP - 0.04, BODY.z1 + 0.01);
  front.rotation.z = Math.PI / 2;
  const end = mesh(table, rail(depth + 0.02), m.leather, BODY.x0 - 0.01, TOP - 0.04, 0);
  end.rotation.x = Math.PI / 2;
  mesh(table, new THREE.SphereGeometry(0.045, 16, 12), m.leather, BODY.x0 - 0.01, TOP - 0.04, BODY.z1 + 0.01);

  // ---- The layout: the felt with its three zones, framed in brass ----------------------------------------
  const layoutMap = rouletteLayoutTexture();
  const felt = mesh(
    table,
    new THREE.PlaneGeometry(FELT.w, FELT.d),
    new THREE.MeshStandardMaterial({ map: layoutMap, roughness: 0.95, metalness: 0, emissive: 0xffffff, emissiveMap: layoutMap, emissiveIntensity: 0.12 }),
    FELT.x0 + FELT.w / 2,
    TOP + 0.002,
    FELT.z0 + FELT.d / 2,
  );
  felt.rotation.x = -Math.PI / 2; // lying flat, its words upright for the visitor at +z
  felt.castShadow = false;
  const bead = 0.008;
  for (const side of [-1, 1]) {
    mesh(table, new THREE.BoxGeometry(FELT.w + 2 * bead, 0.006, bead), m.brass, FELT.x0 + FELT.w / 2, TOP + 0.003, FELT.z0 + FELT.d / 2 + side * (FELT.d / 2 + bead / 2)).castShadow = false;
    mesh(table, new THREE.BoxGeometry(bead, 0.006, FELT.d), m.brass, FELT.x0 + FELT.w / 2 + side * (FELT.w / 2 + bead / 2), TOP + 0.003, FELT.z0 + FELT.d / 2).castShadow = false;
  }

  // ---- The wheel: the code-built stand-in until the model is ready, and the ball ---------------------------
  const wheel = new THREE.Group();
  wheel.position.set(ROULETTE_WHEEL_AT.x, ROULETTE_WHEEL_AT.y, ROULETTE_WHEEL_AT.z);
  table.add(wheel);
  const ringMap = rouletteRingTexture();
  // The stand-in's own materials (clones: the shared ones are never changed), seen from both sides as turned shapes are.
  const standInWalnut = m.walnut.clone();
  standInWalnut.side = THREE.DoubleSide;
  const standInBrass = m.brass.clone();
  standInBrass.side = THREE.DoubleSide;
  const ringMaterial = new THREE.MeshStandardMaterial({ map: ringMap, roughness: 0.45, metalness: 0.1, emissive: 0xffffff, emissiveMap: ringMap, emissiveIntensity: 0.12 });
  const standIn = standInWheel(ringMaterial, standInWalnut, standInBrass);
  wheel.add(standIn.bowl, standIn.rotor);
  /** The rotor turned each frame: the stand-in's, then the model's. */
  let rotor: THREE.Object3D = standIn.rotor;
  const ball = mesh(wheel, new THREE.SphereGeometry(ROULETTE_BALL_RADIUS, 16, 12), std(0xfaf7ef, 0.2, 0.05));
  ball.position.set(BALL_WAITING.x, BALL_WAITING.y, BALL_WAITING.z);
  // The ball keeps its true size; a faint warm glow travels with it while it runs, then fades once it rests.
  const haloMaterial = new THREE.SpriteMaterial({ map: glowTexture("255,214,150"), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: HALO.resting, toneMapped: false });
  const ballHalo = new THREE.Sprite(haloMaterial);
  ballHalo.scale.setScalar(HALO.size);
  ballHalo.position.copy(ball.position);
  wheel.add(ballHalo);

  // ---- The spin --------------------------------------------------------------------------------------------
  /** The rotor's angle (rotation.y), kept between spins so that a launch starts from it. */
  let rotorAngle = 0;
  /** Its speed at rest (rad/s): 0 before any spin, ROTOR_IDLE at a landing, coasting down to 0. */
  let rotorSpeed = 0;
  /** The pocket the ball rests in (null: no spin yet, it waits on the bowl's rim). */
  let restSlot: number | null = null;
  let flight: { plan: SpinPlan; t: number } | null = null;
  const pose: SpinPose = { rotor: 0, ballAngle: 0, ballRadius: 0, ballHeight: 0 };
  const placeBall = (angle: number, radius: number, height: number) => ball.position.set(radius * Math.cos(angle), height, -radius * Math.sin(angle));
  /** The wheel at rest: the rotor at its angle, the ball in its pocket (turning with it) or waiting on the rim. */
  function placeAtRest() {
    rotor.rotation.y = rotorAngle;
    if (restSlot === null) ball.position.set(BALL_WAITING.x, BALL_WAITING.y, BALL_WAITING.z);
    else placeBall(rotorAngle + slotAngle(restSlot), ROULETTE_SIZES.pockets, ROULETTE_SIZES.pocketY);
    ballHalo.position.copy(ball.position);
  }
  function placePose() {
    rotor.rotation.y = pose.rotor;
    placeBall(pose.ballAngle, pose.ballRadius, pose.ballHeight);
    ballHalo.position.copy(ball.position);
  }
  /** The ball has settled: the wheel rests from the pose reached, then the page is told, once. */
  function land(plan: SpinPlan) {
    flight = null;
    restSlot = plan.slot;
    rotorAngle = wrapAngle(pose.rotor);
    // The spin ends at the idle speed (spinPoseAt): the wheel coasts on from it, unless motion is reduced. The halo
    // fades to its faint rest (at once with reduced motion).
    rotorSpeed = options.reduced ? 0 : ROTOR_IDLE;
    if (options.reduced) haloMaterial.opacity = HALO.resting;
    placeAtRest();
    api.onLanded();
  }
  /** Ends the spin under way at once: the ball in its pocket (the visitor leaves, or the page asks). */
  function stop() {
    if (!flight) return;
    const { plan } = flight;
    spinPoseAt(plan, SPIN_SECONDS, pose);
    land(plan);
  }
  function spin(slot: number) {
    stop(); // a ball still running lands first
    // The pocket is the page's (a pocket of the period played); the seed only chooses how the spin looks. It starts
    // from the rotor's angle now, so the wheel never jumps.
    const plan = planSpin(slot, Math.floor(Math.random() * 2 ** 31), ROULETTE_SIZES, rotorAngle);
    flight = { plan, t: 0 };
    haloMaterial.opacity = HALO.running;
    spinPoseAt(plan, 0, pose);
    placePose();
    if (options.reduced) stop();
  }

  // ---- The model, swapped in while the ball rests ------------------------------------------------------------
  let model: { bowl: THREE.Object3D; rotor: THREE.Object3D } | null = null;
  void loadScene(MODEL).then((scene) => {
    if (!scene) return; // not wanted (Save-Data, no browser) or not arrived (assets.ts has said so): the stand-in stays
    try {
      const bowl = scene.getObjectByName("roulette-bowl");
      const turning = scene.getObjectByName("roulette-rotor");
      if (!bowl || !turning) throw new Error("roulette-rotor ou roulette-bowl absent du modèle");
      const meshes: THREE.Mesh[] = [];
      for (const part of [bowl, turning]) {
        part.traverse((child) => {
          if (child instanceof THREE.Mesh) meshes.push(child);
        });
      }
      const ring = meshes.find((child) => !Array.isArray(child.material) && child.material.name === "roulette-ring");
      if (!ring) throw new Error("matériau roulette-ring absent du modèle");
      for (const child of meshes) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
      // The model's own ring material (white, its uvs kept): painted with the same canvas as the stand-in's ring.
      const paint = ring.material as THREE.MeshStandardMaterial;
      paint.map = ringMap;
      paint.color.set(0xffffff);
      paint.emissive.set(0xffffff);
      paint.emissiveMap = ringMap;
      paint.emissiveIntensity = 0.12;
      paint.needsUpdate = true;
      model = { bowl, rotor: turning };
    } catch (error) {
      clientLogger.error(COMPONENT, "Roue de roulette réelle inutilisable : la roue construite par l’équipe reste", {
        file: MODEL,
        error: error instanceof Error ? error.message : String(error),
      });
    }
    if (!flight) swapIn();
  });
  /**
   * The model takes the stand-in's place, at the same spot and the same angle; called only while the ball rests. The
   * stand-in leaves only once the model is in: a failure keeps the stand-in, never an empty wheel.
   */
  function swapIn() {
    const next = model;
    if (!next) return;
    model = null;
    try {
      wheel.add(next.bowl, next.rotor);
    } catch (error) {
      wheel.remove(next.bowl, next.rotor);
      clientLogger.error(COMPONENT, "Roue de roulette réelle inutilisable : la roue construite par l’équipe reste", {
        file: MODEL,
        error: error instanceof Error ? error.message : String(error),
      });
      return;
    }
    wheel.remove(standIn.bowl, standIn.rotor);
    for (const part of [standIn.bowl, standIn.rotor]) {
      part.traverse((child) => {
        if (child instanceof THREE.Mesh) child.geometry.dispose();
      });
    }
    standInWalnut.dispose();
    standInBrass.dispose();
    ringMaterial.dispose(); // its map is the model's ring's now: kept
    rotor = next.rotor;
    placeAtRest();
  }

  // ---- The chips -----------------------------------------------------------------------------------------------
  const chipFace = new THREE.MeshStandardMaterial({ map: chipTexture("", "#b91c1c"), roughness: 0.5, metalness: 0.05 });
  const chipEdge = std(0xb91c1c, 0.45, 0.05);
  const chipBody = new THREE.CylinderGeometry(CHIP.r, CHIP.r, CHIP.h, 28);
  const chipTop = new THREE.CircleGeometry(CHIP.r, 28).rotateX(-Math.PI / 2).translate(0, CHIP.h / 2 + 0.0004, 0);
  const chips = [0, 1].map(() => {
    const chip = new THREE.Group();
    mesh(chip, chipBody, chipEdge);
    mesh(chip, chipTop, chipFace).castShadow = false;
    table.add(chip);
    return chip;
  });
  /** The chips' slide: from where they were to where they go (the two move as one stack). */
  const slide = { fromX: CHIPS_HOME.x, fromZ: CHIPS_HOME.z, toX: CHIPS_HOME.x, toZ: CHIPS_HOME.z, t: CHIP_SECONDS };
  /** The stack at x, z, lifted by `lift`: the second chip a little off the first, as stacked by hand. */
  function placeChips(x: number, z: number, lift: number) {
    for (let k = 0; k < chips.length; k++) chips[k].position.set(x + k * 0.004, TOP + 0.003 + CHIP.h / 2 + k * (CHIP.h + 0.0005) + lift, z - k * 0.003);
  }
  placeChips(CHIPS_HOME.x, CHIPS_HOME.z, 0);
  function moveChips(period: PeriodId | null) {
    const to = chipSpot(period);
    const now = chips[0].position;
    slide.fromX = now.x;
    slide.fromZ = now.z;
    slide.toX = to.x;
    slide.toZ = to.z;
    slide.t = options.reduced ? CHIP_SECONDS : 0;
    if (options.reduced) placeChips(to.x, to.z, 0);
  }

  // ---- The controls: the zones of the felt, the plate on the rim, and the wheel ----------------------------------
  let period: PeriodId | null = null;
  let busy = false;
  let focus: RouletteControlId | null = null;
  let hovered: RouletteControlId | null = null;
  const interactables: THREE.Object3D[] = [];
  const names = new Map(rouletteControls(null, false).map((c) => [c.id, c.detail ?? c.label]));
  const invisible = () => new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
  function target(id: RouletteControlId, geometry: THREE.BufferGeometry, x: number, y: number, z: number) {
    const proxy = new THREE.Mesh(geometry, invisible());
    proxy.position.set(x, y, z);
    const t: Target = { kind: "casino-control", game: "roulette", control: id, name: names.get(id) ?? id };
    proxy.userData.target = t;
    table.add(proxy);
    interactables.push(proxy);
  }
  // Each zone: its glow (hidden until pointed at, focused or chosen) and its target, the whole zone.
  const frameMap = zoneFrameTexture();
  const zones = ROULETTE_LAYOUT.zones.map((zone) => {
    const id = periodControl(zone.period);
    const at = zoneBox(zone.period);
    const glow = new THREE.MeshBasicMaterial({ map: frameMap, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending });
    const frame = new THREE.Mesh(new THREE.PlaneGeometry(at.w + 0.02, at.d + 0.02), glow);
    frame.rotation.x = -Math.PI / 2;
    frame.position.set(at.x, TOP + 0.004, at.z);
    frame.visible = false;
    table.add(frame);
    target(id, new THREE.BoxGeometry(at.w, 0.06, at.d), at.x, TOP + 0.03, at.z);
    return { id, period: zone.period, frame, glow };
  });
  // The plate « Lancer la bille »: brass, engraved, lifted a little with a ring of light under it when it has the highlight.
  const plateMap = plateTexture("Lancer la bille", 512);
  const plateFace = new THREE.MeshStandardMaterial({ map: plateMap, emissive: 0xffffff, emissiveMap: plateMap, roughness: 0.45, metalness: 0.5 });
  const plateEdge = std(0xd9a93a, 0.35, 0.85, { emissive: new THREE.Color("#d9a93a") });
  const plate = new THREE.Group();
  plate.position.set(PLATE.x, 0, PLATE.z);
  table.add(plate);
  const thick = 0.015;
  mesh(plate, new THREE.BoxGeometry(PLATE.w, thick, PLATE.d), plateEdge, 0, TOP + thick / 2, 0).castShadow = false;
  const plateTop = mesh(plate, new THREE.PlaneGeometry(PLATE.w, PLATE.d), plateFace, 0, TOP + thick + 0.0006, 0);
  plateTop.rotation.x = -Math.PI / 2;
  plateTop.castShadow = false;
  const halo = new THREE.Mesh(
    new THREE.PlaneGeometry(PLATE.w + 0.05, PLATE.d + 0.05),
    new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.95, toneMapped: false, depthWrite: false }),
  );
  halo.rotation.x = -Math.PI / 2;
  halo.position.set(PLATE.x, TOP + 0.002, PLATE.z);
  halo.visible = false;
  table.add(halo);
  target("lancer", new THREE.BoxGeometry(PLATE.w + 0.02, 0.08, 0.12), PLATE.x, TOP + 0.03, PLATE.z);
  // The wheel launches too: its whole bowl, up to the turret's arms.
  target("lancer", new THREE.BoxGeometry(0.82, 0.32, 0.82), ROULETTE_WHEEL_AT.x, TOP + 0.16, ROULETTE_WHEEL_AT.z);

  /** The pointed or focused control glows (cyan); the zone chosen keeps a gold glow; « Lancer la bille » is dim while it cannot be used. */
  function light() {
    for (const zone of zones) {
      const lit = !busy && (zone.id === hovered || zone.id === focus);
      const chosen = zone.period === period;
      zone.frame.visible = lit || chosen;
      zone.glow.color.setHex(lit ? 0x67e8f9 : 0xfbbf24);
      zone.glow.opacity = lit ? 1 : 0.7;
    }
    // « Lancer la bille » lights up only when it can be used: never with no period chosen.
    const off = busy || period === null;
    const lit = !off && (hovered === "lancer" || focus === "lancer");
    const level = lit ? 1 : off ? 0.04 : 0.35;
    plateFace.emissiveIntensity = level;
    plateEdge.emissiveIntensity = level * 0.5;
    halo.visible = lit;
    plate.position.y = lit ? 0.015 : 0;
  }
  light();

  // ---- The screen behind the table, at eye height ------------------------------------------------------------
  const screenMaterial = new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false, side: THREE.DoubleSide });
  const screenPlane = new THREE.Mesh(new THREE.PlaneGeometry(ROULETTE_SCREEN_AT.w, ROULETTE_SCREEN_AT.h), screenMaterial);
  screenPlane.position.set(0, ROULETTE_SCREEN_AT.y, ROULETTE_SCREEN_AT.z);
  table.add(screenPlane);
  let shownKey = "";
  function showScreen(screen: RouletteScreen) {
    // The same screen again (the page drawing what it drew): nothing to redraw.
    const key = JSON.stringify(screen);
    if (key === shownKey) return;
    shownKey = key;
    screenMaterial.map?.dispose();
    screenMaterial.map = rouletteScreenTexture(screen, COLOUR);
    screenMaterial.needsUpdate = true;
  }
  // Before the page speaks: no period chosen yet.
  showScreen(rouletteScreen({ cards: [], rooms: [], owned: [], period: null, result: null }));

  const api: RouletteTable = {
    interactables,
    onLanded: options.onLanded ?? (() => {}),
    command(c) {
      switch (c.type) {
        case "choose":
          if (flight) return; // not while the ball runs: the chips stay where they were played
          period = c.period;
          moveChips(c.period);
          light();
          return;
        case "spin":
          if (isLandingSlot(c.slot)) spin(c.slot);
          return;
        case "rest":
          if (c.slot !== null && !isLandingSlot(c.slot)) return;
          stop();
          restSlot = c.slot;
          // Placed at once: the wheel stands still (it moves only when played), the halo faint.
          rotorSpeed = 0;
          haloMaterial.opacity = HALO.resting;
          placeAtRest();
          return;
        case "set":
          busy = c.busy;
          focus = c.focus;
          light();
          return;
        case "screen":
          showScreen(c.screen);
          return;
      }
    },
    hover(control) {
      hovered = control;
      light();
    },
    stop,
    landed: () => flight === null,
    tick(dt) {
      if (slide.t < CHIP_SECONDS) {
        slide.t = Math.min(CHIP_SECONDS, slide.t + dt);
        const u = slide.t / CHIP_SECONDS;
        const s = u * u * (3 - 2 * u);
        placeChips(slide.fromX + (slide.toX - slide.fromX) * s, slide.fromZ + (slide.toZ - slide.fromZ) * s, Math.sin(u * Math.PI) * 0.025);
      }
      if (flight) {
        flight.t += dt;
        if (spinPoseAt(flight.plan, flight.t, pose)) land(flight.plan);
        else placePose();
        return;
      }
      // At rest: a model that has arrived takes the stand-in's place, and after a landing the wheel coasts to a stop,
      // the ball turning with it, its halo fading.
      if (model) swapIn();
      if (haloMaterial.opacity > HALO.resting) haloMaterial.opacity = Math.max(HALO.resting, haloMaterial.opacity - ((HALO.running - HALO.resting) * dt) / HALO.fade);
      if (rotorSpeed === 0) return;
      rotorAngle = wrapAngle(rotorAngle + rotorSpeed * dt);
      rotorSpeed *= Math.exp(-dt / COAST_SECONDS);
      if (rotorSpeed < COAST_STOP) rotorSpeed = 0;
      placeAtRest();
    },
  };
  return api;
}
