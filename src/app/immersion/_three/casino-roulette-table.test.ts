import { describe, expect, it } from "vitest";
import { ROULETTE_TABLE_BOX, chipSpot, isLandingSlot, zoneBox } from "./casino-roulette-table";
import { HOUSE_COLOURS, LAYOUT_FELT, PERIOD_COLOURS, RING_CANVAS, ROULETTE_LAYOUT, ringCanvasAngle, ringUv, ringUvRadius } from "./textures";
import { RING, slotAngle } from "../_lib/casino-roulette";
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
