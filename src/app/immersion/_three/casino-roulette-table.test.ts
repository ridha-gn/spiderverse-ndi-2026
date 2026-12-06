import { describe, expect, it, vi } from "vitest";
import * as THREE from "three";

// The table's canvases need a document, which the tests do not have: textures, materials and screens are stubbed with
// empty three.js objects (their pure parts are kept), and the model arrives when a test says so.
let arrive: (scene: THREE.Group | null) => void = () => {};
vi.mock("./assets", () => ({ loadScene: () => new Promise<THREE.Group | null>((ok) => (arrive = ok)) }));
vi.mock("@/lib/logger/client", () => ({ clientLogger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() } }));
vi.mock("./casino-screens", () => ({
  chipTexture: () => new THREE.Texture(),
  plateTexture: () => new THREE.Texture(),
  rouletteScreenTexture: () => new THREE.Texture(),
  zoneFrameTexture: () => new THREE.Texture(),
}));
vi.mock("./textures", async (original) => ({
  ...(await original<typeof import("./textures")>()),
  rouletteRingTexture: () => new THREE.Texture(),
  rouletteLayoutTexture: () => new THREE.Texture(),
  glowTexture: () => new THREE.Texture(),
}));
vi.mock("./casino-materials", async (original) => {
  const plain = () => new THREE.MeshStandardMaterial();
  return {
    ...(await original<typeof import("./casino-materials")>()),
    casinoMaterials: () => ({ carpet: plain(), fabric: plain(), walnut: plain(), baize: plain(), brass: plain(), leather: plain(), wainscot: plain() }),
  };
});

import { ROULETTE_TABLE_BOX, buildRouletteTable, chipSpot, isLandingSlot, zoneBox } from "./casino-roulette-table";
import { HOUSE_COLOURS, LAYOUT_FELT, PERIOD_COLOURS, RING_CANVAS, ROULETTE_LAYOUT, ringCanvasAngle, ringUv, ringUvRadius } from "./textures";
import { RING, ROULETTE_BALL_RADIUS, pocketsOf, slotAngle, wrapAngle } from "../_lib/casino-roulette";
import { PERIODS } from "../../(app)/table/_lib/games/roulette";
import { CASINO_SIZE, casinoLayout } from "../_lib/casino-layout";

const TAU = Math.PI * 2;
/** The smallest turn between two angles, in [0, π]. */
const apart = (a: number, b: number) => {
  const d = (((a - b) % TAU) + TAU) % TAU;
  return Math.min(d, TAU - d);
};

/** WCAG's contrast ratio between two #rrggbb colours. */
function contrast(a: string, b: string): number {
  const luminance = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe("the ring's canvas", () => {
  it("draws slot 0 straight down and the others clockwise, as the model's ring reads them", () => {
    expect(ringCanvasAngle(0)).toBeCloseTo(Math.PI / 2, 12); // canvas y down: straight down
    // Clockwise on the canvas (y down) is a growing canvas angle.
    const step = TAU / RING.length;
    for (let slot = 0; slot < RING.length; slot++) expect(apart(ringCanvasAngle((slot + 1) % RING.length), ringCanvasAngle(slot) + step)).toBeLessThan(1e-9);
  });

  it("puts each slot where the stand-in's ring reads it at that slot's angle on the rotor", () => {
    const [cx, cy] = RING_CANVAS.centre;
    for (let slot = 0; slot < RING.length; slot++) {
      for (const r of [0.177, 0.2]) {
        const rho = ringUvRadius(r);
        // Where the texture draws the slot (canvas shares, y down) ...
        const drawn = [cx + rho * Math.cos(ringCanvasAngle(slot)), cy + rho * Math.sin(ringCanvasAngle(slot))];
        // ... and where the ring's uv at the slot's angle samples it (flipY: canvas y = 1 − uv y).
        const [u, v] = ringUv(slotAngle(slot), r);
        expect(u).toBeCloseTo(drawn[0], 9);
        expect(1 - v).toBeCloseTo(drawn[1], 9);
      }
    }
  });

  it("maps the ring's radius as the model does: the pockets inside 0.29–0.40, the labels' band beyond", () => {
    for (const [r, uv] of RING_CANVAS.uv) expect(ringUvRadius(r)).toBeCloseTo(uv, 9);
    expect(ringUvRadius(0.177)).toBeGreaterThan(RING_CANVAS.pockets[0]);
    expect(ringUvRadius(0.177)).toBeLessThan(RING_CANVAS.pockets[1]);
    expect(ringUvRadius(0.205)).toBeGreaterThan(RING_CANVAS.labels[0]);
    expect(ringUvRadius(0.205)).toBeLessThan(RING_CANVAS.labels[1]);
    // Growing outwards, and held at its ends.
    for (let r = 0.16; r < 0.23; r += 0.001) expect(ringUvRadius(r + 0.001)).toBeGreaterThanOrEqual(ringUvRadius(r));
    expect(ringUvRadius(0.1)).toBeCloseTo(RING_CANVAS.uv[0][1], 9);
    expect(ringUvRadius(0.3)).toBeCloseTo(RING_CANVAS.uv[RING_CANVAS.uv.length - 1][1], 9);
  });
});

describe("the colours", () => {
  it("writes every label at a contrast of 4.5:1 at least", () => {
    for (const p of PERIODS) expect(contrast(PERIOD_COLOURS[p.id].fill, PERIOD_COLOURS[p.id].ink), p.id).toBeGreaterThanOrEqual(4.5);
    expect(contrast(HOUSE_COLOURS.fill, HOUSE_COLOURS.ink)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(LAYOUT_FELT, "#ffffff")).toBeGreaterThanOrEqual(4.5);
  });

  it("gives the three periods and the house four different colours", () => {
    expect(new Set([...PERIODS.map((p) => PERIOD_COLOURS[p.id].fill), HOUSE_COLOURS.fill]).size).toBe(4);
  });
});

describe("isLandingSlot", () => {
  it("accepts a period's pocket only: never « 0 », « 00 », or a slot off the ring", () => {
    expect(RING.filter((_, i) => isLandingSlot(i))).toHaveLength(36);
    expect(isLandingSlot(0)).toBe(false);
    expect(isLandingSlot(19)).toBe(false);
    for (const bad of [-1, 38, 2.5, Number.NaN, Infinity]) expect(isLandingSlot(bad)).toBe(false);
  });
});

describe("the felt", () => {
  it("lays the three zones side by side, left to right in the keys' order, inside the felt and apart", () => {
    const boxes = PERIODS.map((p) => zoneBox(p.id));
    for (let i = 1; i < boxes.length; i++) expect(boxes[i].x - boxes[i].w / 2).toBeGreaterThan(boxes[i - 1].x + boxes[i - 1].w / 2);
    expect(ROULETTE_LAYOUT.zones.map((z) => z.period)).toEqual(PERIODS.map((p) => p.id));
    for (const zone of ROULETTE_LAYOUT.zones) {
      expect(zone.x0).toBeGreaterThan(0);
      expect(zone.x1).toBeLessThan(1);
      expect(zone.y0).toBeGreaterThan(0);
      expect(zone.y1).toBeLessThan(1);
    }
    // The felt's canvas has the felt's own proportions, so the words are not stretched.
    expect(ROULETTE_LAYOUT.px[0] / ROULETTE_LAYOUT.px[1]).toBeCloseTo(ROULETTE_LAYOUT.metres[0] / ROULETTE_LAYOUT.metres[1], 2);
  });

  it("puts the chips on the zone chosen, or back on the visitor's rim", () => {
    for (const p of PERIODS) {
      const zone = zoneBox(p.id);
      const spot = chipSpot(p.id);
      expect(Math.abs(spot.x - zone.x)).toBeLessThan(1e-9);
      expect(Math.abs(spot.z - zone.z)).toBeLessThan(zone.d / 2 - 0.03);
    }
    const home = chipSpot(null);
    for (const p of PERIODS) expect(home.z).toBeGreaterThan(zoneBox(p.id).z + zoneBox(p.id).d / 2);
  });

  it("stands inside the casino layout's footprint for the roulette", () => {
    const L = casinoLayout(CASINO_SIZE.w, CASINO_SIZE.d);
    const { box } = L.footprints.find((f) => f.id === "roulette")!;
    expect(box.x0).toBeCloseTo(L.roulette.x + ROULETTE_TABLE_BOX.x0, 9);
    expect(box.x1).toBeCloseTo(L.roulette.x + ROULETTE_TABLE_BOX.x1, 9);
    expect(box.z0).toBeCloseTo(L.roulette.z + ROULETTE_TABLE_BOX.z0, 9);
    expect(box.z1).toBeCloseTo(L.roulette.z + ROULETTE_TABLE_BOX.z1, 9);
  });
});

// ─── The table's contract (three.js objects, canvases stubbed) ───────────────────────────────────────────────────

/** A model as the prepared file loads: `roulette-bowl` and `roulette-rotor`, the ring found by its material's name. */
function fakeModel() {
  const scene = new THREE.Group();
  const bowl = new THREE.Group();
  bowl.name = "roulette-bowl";
  bowl.add(new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial()));
  const rotor = new THREE.Group();
  rotor.name = "roulette-rotor";
  const ring = new THREE.MeshStandardMaterial();
  ring.name = "roulette-ring";
  rotor.add(new THREE.Mesh(new THREE.BufferGeometry(), ring));
  scene.add(bowl, rotor);
  return { scene, bowl, rotor, ring };
}

/** A table, its ball, its wheel and its rotor as it turns now (the stand-in's, then the model's). */
function setUp(reduced = false) {
  const parent = new THREE.Group();
  const onLanded = vi.fn();
  const table = buildRouletteTable(parent, { x: 0, z: 0 }, 0, { reduced, highQuality: true, onLanded });
  let ball: THREE.Mesh | undefined;
  parent.traverse((o) => {
    if (o instanceof THREE.Mesh && o.geometry instanceof THREE.SphereGeometry && o.geometry.parameters.radius === ROULETTE_BALL_RADIUS) ball = o;
  });
  const wheel = ball!.parent!;
  /** The stand-in's rotor: the second group of the wheel (the bowl, then the rotor). */
  const standInRotor = wheel.children.filter((o) => o instanceof THREE.Group)[1];
  return { table, onLanded, ball: ball!, wheel, standInRotor };
}

const run = (table: { tick(dt: number): void }, seconds: number) => {
  for (let t = 0; t < seconds; t += 1 / 60) table.tick(1 / 60);
};
/** The ball's angle about +y in the wheel's frame. */
const ballAngle = (ball: THREE.Object3D) => wrapAngle(Math.atan2(-ball.position.z, ball.position.x));

describe("the roulette table", () => {
  it("tells the page once per spin, when the ball has settled in its pocket", () => {
    const { table, onLanded, ball, standInRotor } = setUp();
    const slot = pocketsOf("2017-2026")[3];
    table.command({ type: "spin", slot });
    expect(table.landed()).toBe(false);
    run(table, 2);
    expect(onLanded).not.toHaveBeenCalled();
    run(table, 3.5);
    expect(onLanded).toHaveBeenCalledTimes(1);
    expect(table.landed()).toBe(true);
    // In its pocket, turning with the rotor.
    expect(Math.abs(wrapAngle(ballAngle(ball) - standInRotor.rotation.y) - slotAngle(slot))).toBeLessThan(1e-6);
    run(table, 2);
    expect(Math.abs(wrapAngle(ballAngle(ball) - standInRotor.rotation.y) - slotAngle(slot))).toBeLessThan(1e-6);
    expect(onLanded).toHaveBeenCalledTimes(1);
  });

  it("lights the running ball with a warm halo that travels with it, then fades to a faint glow once it rests", () => {
    const { table, ball, wheel } = setUp();
    const halo = wheel.children.find((o): o is THREE.Sprite => o instanceof THREE.Sprite)!;
    const opacity = () => (halo.material as THREE.SpriteMaterial).opacity;
    const faint = opacity();
    expect(faint).toBeLessThan(0.2);
    table.command({ type: "spin", slot: pocketsOf("2027-2046")[5] });
    run(table, 1);
    expect(opacity()).toBeGreaterThan(0.8);
    expect(halo.position.distanceTo(ball.position)).toBeLessThan(1e-9);
    run(table, 4.5); // landed
    run(table, 2); // faded
    expect(opacity()).toBeCloseTo(faint, 9);
    expect(halo.position.distanceTo(ball.position)).toBeLessThan(1e-9);
  });

  it("lands at once under reduced motion, inside the command, and never turns", () => {
    const { table, onLanded, standInRotor } = setUp(true);
    table.command({ type: "spin", slot: pocketsOf("2006-2016")[2] });
    expect(onLanded).toHaveBeenCalledTimes(1);
    expect(table.landed()).toBe(true);
    const angle = standInRotor.rotation.y;
    run(table, 3);
    expect(standInRotor.rotation.y).toBe(angle);
  });

  it("stop() puts the ball in its pocket and tells the page once; a second stop() tells nothing", () => {
    const { table, onLanded } = setUp();
    table.command({ type: "spin", slot: pocketsOf("2027-2046")[0] });
    run(table, 1);
    table.stop();
    expect(onLanded).toHaveBeenCalledTimes(1);
    expect(table.landed()).toBe(true);
    table.stop();
    expect(onLanded).toHaveBeenCalledTimes(1);
  });

  it("refuses a house pocket or a slot off the ring, and lands a running spin before the next", () => {
    const { table, onLanded } = setUp();
    for (const slot of [0, 19, -1, 38, 2.5]) table.command({ type: "spin", slot });
    expect(table.landed()).toBe(true);
    table.command({ type: "spin", slot: pocketsOf("2027-2046")[0] });
    table.command({ type: "spin", slot: pocketsOf("2027-2046")[1] });
    expect(onLanded).toHaveBeenCalledTimes(1);
    expect(table.landed()).toBe(false);
  });

  it("never lights « Lancer la bille » while no period is chosen, even with the highlight on it", () => {
    const { table, wheel } = setUp();
    // The plate's ring of light: the only plain cyan plane at 0.95 opacity on the table.
    const plateHalo = wheel.parent!.children.find(
      (o): o is THREE.Mesh => o instanceof THREE.Mesh && o.material instanceof THREE.MeshBasicMaterial && o.material.opacity === 0.95,
    )!;
    table.command({ type: "set", busy: false, focus: "lancer" });
    expect(plateHalo.visible).toBe(false);
    table.command({ type: "choose", period: "2017-2026" });
    expect(plateHalo.visible).toBe(true);
    table.command({ type: "set", busy: true, focus: "lancer" });
    expect(plateHalo.visible).toBe(false);
  });

  it("ignores a change of period while the ball runs: the chips stay on the zone played", () => {
    const { table, wheel } = setUp();
    table.command({ type: "choose", period: "2006-2016" });
    run(table, 1);
    const chipsAt = () => {
      // The chips: the two groups of the table (the wheel's parent) at the stack's height, outside the wheel.
      const chips = wheel.parent!.children.filter((o) => o instanceof THREE.Group && o !== wheel && o.children.length === 2 && o.position.y > 0.84);
      return chips.map((c) => [c.position.x, c.position.z]);
    };
    const before = chipsAt();
    expect(before).toHaveLength(2);
    expect(before[0][0]).toBeCloseTo(chipSpot("2006-2016").x, 6);
    table.command({ type: "spin", slot: pocketsOf("2006-2016")[0] });
    table.command({ type: "choose", period: "2027-2046" });
    run(table, 1);
    expect(chipsAt()).toEqual(before);
    // Once landed, it is allowed again.
    table.stop();
    table.command({ type: "choose", period: "2027-2046" });
    run(table, 1);
    expect(chipsAt()[0][0]).toBeCloseTo(chipSpot("2027-2046").x, 6);
  });

  it("stands still before any spin, and after a landing coasts to a stop", () => {
    const { table, standInRotor } = setUp();
    run(table, 3);
    expect(standInRotor.rotation.y).toBe(0);
    table.command({ type: "spin", slot: pocketsOf("2017-2026")[0] });
    run(table, 5.2);
    expect(table.landed()).toBe(true);
    const a0 = standInRotor.rotation.y;
    run(table, 0.5);
    const a1 = standInRotor.rotation.y;
    expect(Math.abs(wrapAngle(a1 - a0))).toBeGreaterThan(0.1); // still turning just after
    run(table, 6);
    const a2 = standInRotor.rotation.y;
    run(table, 2);
    expect(standInRotor.rotation.y).toBe(a2); // still within about 6 s
    // A rest without a pocket: still too.
    table.command({ type: "rest", slot: null });
    run(table, 2);
    expect(standInRotor.rotation.y).toBe(a2);
  });

  it("swaps the model in only once the ball has landed, and paints its ring", async () => {
    const { table, onLanded, ball, wheel, standInRotor } = setUp();
    const slot = pocketsOf("2006-2016")[5];
    table.command({ type: "spin", slot });
    run(table, 1);
    const model = fakeModel();
    arrive(model.scene);
    await new Promise((ok) => setTimeout(ok, 0));
    run(table, 1);
    expect(wheel.children).not.toContain(model.rotor);
    expect(wheel.children).toContain(standInRotor);
    run(table, 3.5);
    expect(onLanded).toHaveBeenCalledTimes(1);
    table.tick(1 / 60);
    expect(wheel.children).toContain(model.rotor);
    expect(wheel.children).toContain(model.bowl);
    expect(wheel.children).not.toContain(standInRotor);
    expect(model.ring.map).toBeTruthy();
    // Same angle, the ball still in its pocket on the model's rotor.
    expect(Math.abs(wrapAngle(ballAngle(ball) - model.rotor.rotation.y) - slotAngle(slot))).toBeLessThan(1e-6);
  });
});
