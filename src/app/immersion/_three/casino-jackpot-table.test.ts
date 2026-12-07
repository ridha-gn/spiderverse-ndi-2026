import { describe, expect, it, vi } from "vitest";
import * as THREE from "three";

// The machine's canvases need a document, which the tests do not have: textures and screens are stubbed with empty
// three.js objects (their pure parts are kept), and the model arrives when a test says so.
let arrive: (scene: THREE.Group | null) => void = () => {};
vi.mock("./assets", () => ({ loadScene: () => new Promise<THREE.Group | null>((ok) => (arrive = ok)) }));
vi.mock("@/lib/logger/client", () => ({ clientLogger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() } }));
vi.mock("./casino-screens", async (original) => ({
  ...(await original<typeof import("./casino-screens")>()),
  jackpotScreenTexture: () => new THREE.Texture(),
  reelStripTexture: () => new THREE.Texture(),
  repaintReelEntry: vi.fn(),
  slotSignTexture: () => new THREE.Texture(),
  slotFrontTexture: () => new THREE.Texture(),
  slotLowerTexture: () => new THREE.Texture(),
}));
vi.mock("./textures", async (original) => ({
  ...(await original<typeof import("./textures")>()),
  glowTexture: () => new THREE.Texture(),
}));
vi.mock("./casino-materials", async (original) => {
  const plain = () => new THREE.MeshStandardMaterial();
  return {
    ...(await original<typeof import("./casino-materials")>()),
    casinoMaterials: () => ({ carpet: plain(), fabric: plain(), walnut: plain(), baize: plain(), brass: plain(), leather: plain(), wainscot: plain() }),
  };
});

import {
  DRUM_RADIUS,
  JACKPOT_LEVER,
  JACKPOT_MACHINE_BOX,
  JACKPOT_PLINTH,
  JACKPOT_SCALE,
  JACKPOT_REELS,
  JACKPOT_SCREEN_AT,
  JACKPOT_STANDS,
  JACKPOT_TABLE_BOX,
  PAYLINE_TILT,
  buildJackpotTable,
  drumGeometry,
} from "./casino-jackpot-table";
import { REEL_COLOURS, REEL_STRIP_FILL, REEL_WINDOW_U, SLOT_WINDOWS, reelSlotRows, repaintReelEntry } from "./casino-screens";
import { REEL_IDS, REEL_SLOTS, landingSlot, reelAngle, type ReelValues } from "../_lib/casino-jackpot";
import { CASINO_SIZE, casinoLayout } from "../_lib/casino-layout";
import { clientLogger } from "@/lib/logger/client";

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

describe("the drums", () => {
  const geometry = drumGeometry(DRUM_RADIUS, 0.15);
  const position = geometry.getAttribute("position");
  const uv = geometry.getAttribute("uv");

  it("brings slot k's middle to the payline when the drum turns by reelAngle(k), and the canvas paints it there", () => {
    const H = 2560;
    for (let k = 0; k < REEL_SLOTS; k += 1) {
      const v = (k + 0.5) / REEL_SLOTS;
      const i = Array.from({ length: uv.count }, (_, j) => j).find((j) => Math.abs(uv.getY(j) - v) < 1e-6)!;
      expect(i, `slot ${k}`).toBeDefined();
      const at = new THREE.Vector3(position.getX(i), position.getY(i), position.getZ(i)).applyAxisAngle(new THREE.Vector3(1, 0, 0), reelAngle(k));
      expect(Math.atan2(at.y, at.z)).toBeCloseTo(PAYLINE_TILT, 6);
      expect(Math.hypot(at.y, at.z)).toBeCloseTo(DRUM_RADIUS, 6);
      // CanvasTexture (flipY): v is read from the canvas's bottom; slot k's rows have v's row in their middle.
      const rows = reelSlotRows(k, H);
      expect(rows.top + rows.height / 2).toBeCloseTo((1 - v) * H, 6);
    }
  });

  it("turns slot k + 1 into view after slot k: rotation.x moves the front down", () => {
    const front = new THREE.Vector3(0, 0, DRUM_RADIUS).applyAxisAngle(new THREE.Vector3(1, 0, 0), 0.1);
    expect(front.y).toBeLessThan(0);
  });

  it("faces outwards everywhere, and reads left to right from the front", () => {
    const index = geometry.getIndex()!;
    const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    for (let t = 0; t < index.count; t += 3) {
      a.fromBufferAttribute(position, index.getX(t));
      b.fromBufferAttribute(position, index.getX(t + 1));
      c.fromBufferAttribute(position, index.getX(t + 2));
      const normal = b.clone().sub(a).cross(c.clone().sub(a));
      expect(normal.dot(a.clone().add(b).add(c).setX(0))).toBeGreaterThan(0);
    }
    for (let j = 0; j < position.count; j += 1) expect(uv.getX(j)).toBe(position.getX(j) < 0 ? 0 : 1);
  });

  it("stands inside the cabinet, behind the front panel's windows", () => {
    for (const reel of JACKPOT_REELS) {
      expect(reel.z - DRUM_RADIUS).toBeGreaterThan(JACKPOT_MACHINE_BOX.z0);
      // The front panel runs from (y 0.453, z 0.155) up to (y 0.839, z 0.087): the drum's front stays behind it.
      expect(reel.z + DRUM_RADIUS).toBeLessThan(0.087 + ((0.155 - 0.087) * (0.839 - reel.y)) / (0.839 - 0.453));
    }
  });

  it("writes every reel's entries at a contrast of 4.5:1 at least, in three different colours", () => {
    for (const id of REEL_IDS) expect(contrast(REEL_COLOURS[id], REEL_STRIP_FILL), id).toBeGreaterThanOrEqual(4.5);
    expect(new Set(REEL_IDS.map((id) => REEL_COLOURS[id])).size).toBe(3);
  });

  it("writes each reel's entries inside the part of its drum that its window shows", () => {
    // The front panel spans x -0.3284 to 0.3258 (its canvas from left to right).
    const across = (share: number) => -0.3284 + share * (0.3258 + 0.3284);
    REEL_IDS.forEach((id, i) => {
      const reel = JACKPOT_REELS[i];
      const u = (x: number) => Math.min(1, Math.max(0, (x - (reel.x - reel.w / 2)) / reel.w));
      const [x0, x1] = SLOT_WINDOWS.x[i];
      expect(REEL_WINDOW_U[id][0], id).toBeCloseTo(u(across(x0)), 2);
      expect(REEL_WINDOW_U[id][1], id).toBeCloseTo(u(across(x1)), 2);
    });
  });

  it("opens one window per drum, left to right, the payline across their middle", () => {
    expect(SLOT_WINDOWS.x).toHaveLength(3);
    expect(SLOT_WINDOWS.payline).toBeGreaterThan(SLOT_WINDOWS.y[0]);
    expect(SLOT_WINDOWS.payline).toBeLessThan(SLOT_WINDOWS.y[1]);
  });
});

describe("the machine in the room", () => {
  it("stands inside the casino layout's footprint for the jackpot, its plinth under it and its screen above it", () => {
    const L = casinoLayout(CASINO_SIZE.w, CASINO_SIZE.d);
    const footprint = L.footprints.find((f) => f.id === "jackpot")!.box;
    expect(footprint).toEqual({ x0: L.jackpot.x + JACKPOT_TABLE_BOX.x0, x1: L.jackpot.x + JACKPOT_TABLE_BOX.x1, z0: L.jackpot.z + JACKPOT_TABLE_BOX.z0, z1: L.jackpot.z + JACKPOT_TABLE_BOX.z1 });
    const { box, screen } = JACKPOT_STANDS;
    expect(JACKPOT_TABLE_BOX.x0).toBeLessThanOrEqual(Math.min(box.x0, JACKPOT_PLINTH.x0, -screen.w / 2));
    expect(JACKPOT_TABLE_BOX.x1).toBeGreaterThanOrEqual(Math.max(box.x1, JACKPOT_PLINTH.x1, screen.w / 2));
    expect(JACKPOT_TABLE_BOX.z0).toBeLessThanOrEqual(Math.min(box.z0, JACKPOT_PLINTH.z0));
    expect(JACKPOT_TABLE_BOX.z1).toBeGreaterThanOrEqual(Math.max(box.z1, JACKPOT_PLINTH.z1));
    // The plinth reaches past the cabinet's shell (0.738 m wide), back and front trim.
    expect(JACKPOT_PLINTH.x0).toBeLessThan(-0.369 * JACKPOT_SCALE);
    expect(JACKPOT_PLINTH.x1).toBeGreaterThan(0.369 * JACKPOT_SCALE);
    expect(JACKPOT_PLINTH.z0).toBeLessThan(box.z0);
    expect(JACKPOT_PLINTH.z1).toBeGreaterThan(box.z1);
  });

  it("stands at a visitor's height: the reels a little under the eyes, the lever's ball at hand height", () => {
    // The visitor's eyes are at 1.65 m (engine.ts EYE).
    expect(JACKPOT_STANDS.box.high).toBeGreaterThan(1.65 + 0.3);
    expect(JACKPOT_STANDS.reels[1].y).toBeGreaterThan(0.95);
    expect(JACKPOT_STANDS.reels[1].y).toBeLessThan(1.35);
    expect(JACKPOT_STANDS.ball.y).toBeGreaterThan(1.0);
    expect(JACKPOT_STANDS.ball.y).toBeLessThan(1.3);
    // The model's sizes, scaled and lifted onto the plinth.
    expect(JACKPOT_STANDS.box.high).toBeCloseTo(JACKPOT_PLINTH.h + JACKPOT_MACHINE_BOX.high * JACKPOT_SCALE, 9);
    expect(JACKPOT_STANDS.screen.w).toBeCloseTo(JACKPOT_SCREEN_AT.w * JACKPOT_SCALE, 9);
    // The screen stays readable: 1.2 m across at least, its artwork's shape (1.774:1).
    expect(JACKPOT_STANDS.screen.w).toBeGreaterThanOrEqual(1.2);
    expect(JACKPOT_SCREEN_AT.w / JACKPOT_SCREEN_AT.h).toBeCloseTo(1.774, 2);
  });

  it("hangs its screen above the machine, clear of its top and under its pendant lamp", () => {
    const tilted = (JACKPOT_SCREEN_AT.h / 2) * Math.cos(JACKPOT_SCREEN_AT.tilt);
    expect(JACKPOT_SCREEN_AT.y - tilted).toBeGreaterThan(JACKPOT_MACHINE_BOX.high + 0.05);
    // In the room: the title over it (0.6 m high, up to 1.12 times its size when lit, 0.05 m above the screen) stays under
    // the pendant lamp's shade (casino-room.ts: LAMP_Y 4.15, its glass 0.093 m lower).
    const { screen } = JACKPOT_STANDS;
    const top = screen.y + (screen.h / 2) * Math.cos(screen.tilt);
    expect(top + 0.05 + 2 * 0.3 * 1.12 + 0.03).toBeLessThan(4.15 - 0.1 - 0.05);
  });

  it("puts the lever's pivot on the cabinet's right side", () => {
    expect(JACKPOT_LEVER.pivot.x).toBeGreaterThan(0.369);
    expect(JACKPOT_LEVER.pivot.x).toBeLessThan(JACKPOT_MACHINE_BOX.x1);
  });
});

const VALUES: ReelValues = { room: "Salle Santé", year: "2020", impact: "Des vaccins mis au point en un temps record" };
const STRIPS = {
  room: Array.from({ length: REEL_SLOTS }, (_, k) => `salle ${k}`),
  year: Array.from({ length: REEL_SLOTS }, (_, k) => String(2006 + k)),
  impact: Array.from({ length: REEL_SLOTS }, (_, k) => `impact ${k}`),
};

function build(options: { reduced?: boolean; highQuality?: boolean } = {}) {
  const parent = new THREE.Group();
  const onLanded = vi.fn();
  const table = buildJackpotTable(parent, { x: 2, z: -3 }, 0, { reduced: options.reduced ?? false, highQuality: options.highQuality ?? true, strips: STRIPS, onLanded });
  table.onLanded = onLanded;
  const machine = parent.children[0];
  const drums = machine.children.filter((c): c is THREE.Mesh => c instanceof THREE.Mesh && c.geometry.getAttribute("uv")?.count === 162);
  return { parent, machine, table, onLanded, drums };
}

const run = (table: ReturnType<typeof build>["table"], seconds: number) => {
  for (let t = 0; t < seconds; t += 1 / 60) table.tick(1 / 60);
};

describe("the slot machine", () => {
  it("has three drums and a control on the lever and the machine's front, both « levier » of the jackpot", () => {
    const { table, drums } = build();
    expect(drums).toHaveLength(3);
    expect(table.interactables).toHaveLength(2);
    for (const proxy of table.interactables) expect(proxy.userData.target).toMatchObject({ kind: "casino-control", game: "jackpot", control: "levier" });
  });

  it("repaints each landing slot with the server's value, then tells the page once, the reels on those slots", () => {
    const { table, onLanded, drums } = build();
    vi.mocked(repaintReelEntry).mockClear();
    table.command({ type: "pull", values: VALUES, seed: 42 });
    expect(table.landed()).toBe(false);
    const landing = landingSlot(0);
    REEL_IDS.forEach((id) => expect(repaintReelEntry).toHaveBeenCalledWith(expect.anything(), id, landing, VALUES[id]));
    run(table, 1);
    expect(onLanded).not.toHaveBeenCalled();
    run(table, 2.5);
    expect(onLanded).toHaveBeenCalledTimes(1);
    expect(table.landed()).toBe(true);
    for (const drum of drums) expect(drum.rotation.x).toBe(reelAngle(landing));
    run(table, 1);
    expect(onLanded).toHaveBeenCalledTimes(1);
    // The next pull starts from there: it stops opposite, back on slot 0.
    vi.mocked(repaintReelEntry).mockClear();
    table.command({ type: "pull", values: { ...VALUES, year: "2021" }, seed: 7 });
    expect(repaintReelEntry).toHaveBeenCalledWith(expect.anything(), "year", 0, "2021");
    table.stop();
    for (const drum of drums) expect(drum.rotation.x).toBe(reelAngle(0));
  });

  it("turns the lever and blurs the reels mid-pull, and puts both back at rest", () => {
    const { table, drums, machine } = build();
    const lever = machine.children.find((c) => c instanceof THREE.Group && c.children.some((g) => g instanceof THREE.Mesh && g.geometry instanceof THREE.SphereGeometry))!;
    const sharp = drums.map((d) => (d.material as THREE.MeshStandardMaterial).map);
    table.command({ type: "pull", values: VALUES, seed: 3 });
    run(table, 0.2);
    expect(lever.rotation.x).toBeGreaterThan(0.5);
    run(table, 0.8);
    drums.forEach((d, i) => expect((d.material as THREE.MeshStandardMaterial).map, `drum ${i}`).not.toBe(sharp[i]));
    run(table, 2.5);
    expect(lever.rotation.x).toBe(0);
    drums.forEach((d, i) => expect((d.material as THREE.MeshStandardMaterial).map).toBe(sharp[i]));
  });

  it("lands at once under reduced motion, inside the command", () => {
    const { table, onLanded, drums } = build({ reduced: true });
    table.command({ type: "pull", values: VALUES, seed: 1 });
    expect(onLanded).toHaveBeenCalledTimes(1);
    expect(table.landed()).toBe(true);
    for (const drum of drums) expect(drum.rotation.x).toBe(reelAngle(landingSlot(0)));
  });

  it("stop() ends a pull and tells the page once; a second stop() tells nothing", () => {
    const { table, onLanded } = build();
    table.stop();
    expect(onLanded).not.toHaveBeenCalled();
    table.command({ type: "pull", values: VALUES, seed: 9 });
    run(table, 0.5);
    table.stop();
    table.stop();
    expect(onLanded).toHaveBeenCalledTimes(1);
  });

  it("ignores a pull or a rest mid-pull, but hears the screen and set", () => {
    const { table, onLanded } = build();
    table.command({ type: "pull", values: VALUES, seed: 9 });
    vi.mocked(repaintReelEntry).mockClear();
    table.command({ type: "pull", values: { ...VALUES, year: "2010" }, seed: 2 });
    table.command({ type: "rest", values: { ...VALUES, year: "2011" } });
    expect(repaintReelEntry).not.toHaveBeenCalled();
    expect(onLanded).not.toHaveBeenCalled();
    table.command({ type: "set", busy: true, focus: "levier" });
    table.command({ type: "screen", screen: { title: "Jackpot Souvenir", heading: "x", big: "y", lines: [], card: { title: "t", year: 2020, roomName: "r", futur: false } } });
    run(table, 3.2);
    expect(onLanded).toHaveBeenCalledTimes(1);
  });

  it("rest paints the values on the slots showing, and null brings the strips back as built", () => {
    const { table } = build();
    vi.mocked(repaintReelEntry).mockClear();
    table.command({ type: "rest", values: VALUES });
    REEL_IDS.forEach((id) => expect(repaintReelEntry).toHaveBeenCalledWith(expect.anything(), id, 0, VALUES[id]));
    vi.mocked(repaintReelEntry).mockClear();
    table.command({ type: "rest", values: null });
    REEL_IDS.forEach((id) => expect(repaintReelEntry).toHaveBeenCalledWith(expect.anything(), id, 0, STRIPS[id][0]));
    expect(repaintReelEntry).toHaveBeenCalledTimes(3);
  });

  it("lights the lever only when pointed at or focused, and never while busy or pulling", () => {
    const { table, machine } = build();
    const ring = machine.children.find((c): c is THREE.Sprite => c instanceof THREE.Sprite && c.position.x > 0.3)!;
    expect(ring.visible).toBe(false);
    table.hover("levier");
    expect(ring.visible).toBe(true);
    table.command({ type: "set", busy: true, focus: "levier" });
    expect(ring.visible).toBe(false);
    table.command({ type: "set", busy: false, focus: "levier" });
    table.hover(null);
    expect(ring.visible).toBe(true);
    table.command({ type: "pull", values: VALUES, seed: 1 });
    expect(ring.visible).toBe(false);
  });

  it("swaps the model in only once the reels rest, turning its own lever, and paints its panels", async () => {
    const { table, machine } = build();
    const scene = new THREE.Group();
    const panels = ["slot-sign", "slot-front", "slot-lower", "slot-button"].map((name) => {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshStandardMaterial({ name }));
      scene.add(mesh);
      return mesh;
    });
    const lever = new THREE.Group();
    lever.name = "slot-lever";
    scene.add(lever);
    table.command({ type: "pull", values: VALUES, seed: 5 });
    arrive(scene);
    await Promise.resolve();
    await Promise.resolve();
    expect(scene.parent).toBeNull();
    run(table, 1);
    expect(scene.parent).toBeNull();
    run(table, 2.5);
    expect(scene.parent).toBe(machine);
    const [sign, front] = panels.map((p) => p.material as THREE.MeshStandardMaterial);
    expect(sign.map).not.toBeNull();
    expect(front.transparent).toBe(true);
    table.command({ type: "pull", values: VALUES, seed: 6 });
    run(table, 0.2);
    expect(lever.rotation.x).toBeGreaterThan(0.5);
    table.stop();
    expect(lever.rotation.x).toBe(0);
  });

  it("keeps the stand-in, and says so, when the model has no lever", async () => {
    const { table, machine } = build();
    vi.mocked(clientLogger.error).mockClear();
    const scene = new THREE.Group();
    arrive(scene);
    await Promise.resolve();
    await Promise.resolve();
    table.tick(0.1);
    expect(scene.parent).toBeNull();
    expect(clientLogger.error).toHaveBeenCalledTimes(1);
    expect(machine.children.length).toBeGreaterThan(5);
  });
});
