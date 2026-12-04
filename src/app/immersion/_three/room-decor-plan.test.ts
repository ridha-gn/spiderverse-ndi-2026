import { describe, expect, it } from "vitest";
import { EXHIBITS, openRooms } from "@/content/museum";
import { PASSAGE } from "./passage";
import { PLAYER_RADIUS, ROOM_D, ROOM_H, ROOM_W, roomSlots } from "./plan";
import { BENCH, PAPER, VAULT } from "./quest-world";
import {
  BAYS,
  ESPACE,
  NAME_SIGN,
  NUMERIQUE,
  NUMERIQUE_KEEP_CLEAR,
  PLANETE,
  SANTE,
  SOCIETE,
  SOUVENIRS_SIGN,
  coversName,
  floorProps,
  pillarsOn,
  racks,
  type Box,
} from "./room-decor-plan";
import { THEMES } from "./themes";

const SLUGS = ["espace", "sante", "planete", "numerique", "societe"] as const;
const HALF_W = ROOM_W / 2;
const exhibitsOf = (slug: string) => EXHIBITS.filter((e) => e.room === slug);
const overlap = (a: Box, b: Box) => a.x0 < b.x1 && b.x0 < a.x1 && a.z0 < b.z1 && b.z0 < a.z1;
const grow = (b: Box, by: number): Box => ({ x0: b.x0 - by, x1: b.x1 + by, z0: b.z0 - by, z1: b.z1 + by });
const caseBox = (s: { x: number; z: number }): Box => ({ x0: s.x - 0.5, x1: s.x + 0.5, z0: s.z - 0.5, z1: s.z + 0.5 });

/** The quest's own furniture in a room (quest-world.ts colliders). */
function questBoxes(slug: string): Box[] {
  if (slug !== "numerique") return [];
  return [
    { x0: VAULT.x - 0.36, x1: VAULT.x + 0.36, z0: VAULT.z - 0.56, z1: VAULT.z + 0.56 },
    { x0: BENCH.x - 0.4, x1: BENCH.x + 0.4, z0: BENCH.z - 0.78, z1: BENCH.z + 0.78 },
  ];
}

/**
 * Where the visitor's centre can be in a room, on a 10 cm grid, and which of those places can be
 * reached on foot from where they come in. A place is free if the visitor's body (a circle) touches
 * no display case, no prop and no quest furniture, and stays inside the walls.
 */
function reachable(slug: string) {
  const step = 0.1;
  const obstacles = [...roomSlots(exhibitsOf(slug)).map(caseBox), ...floorProps(slug), ...questBoxes(slug)];
  const nx = Math.round(ROOM_W / step);
  const nz = Math.round(ROOM_D / step);
  const free = (x: number, z: number) =>
    Math.abs(x) <= HALF_W - PLAYER_RADIUS &&
    z >= -ROOM_D + PLAYER_RADIUS &&
    z <= -PLAYER_RADIUS - 0.2 &&
    obstacles.every((b) => Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1)) >= PLAYER_RADIUS);
  const at = (i: number, k: number) => ({ x: -HALF_W + i * step, z: -k * step });
  const seen = new Uint8Array((nx + 1) * (nz + 1));
  const start = { i: Math.round(HALF_W / step), k: Math.round(2.6 / step) };
  const queue = [start];
  seen[start.k * (nx + 1) + start.i] = 1;
  while (queue.length) {
    const { i, k } = queue.pop()!;
    for (const [di, dk] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ni = i + di;
      const nk = k + dk;
      if (ni < 0 || nk < 0 || ni > nx || nk > nz || seen[nk * (nx + 1) + ni]) continue;
      const p = at(ni, nk);
      if (!free(p.x, p.z)) continue;
      seen[nk * (nx + 1) + ni] = 1;
      queue.push({ i: ni, k: nk });
    }
  }
  /** Can the visitor stand within `within` metres of (x, z)? */
  return (x: number, z: number, within: number) => {
    for (let k = 0; k <= nz; k += 1) {
      for (let i = 0; i <= nx; i += 1) {
        if (!seen[k * (nx + 1) + i]) continue;
        const p = at(i, k);
        if (Math.hypot(p.x - x, p.z - z) <= within) return true;
      }
    }
    return false;
  };
}

describe("every room has its own theme", () => {
  it("covers the five rooms of the museum", () => {
    expect(openRooms().map((r) => r.slug).sort()).toEqual([...SLUGS].sort());
    for (const slug of SLUGS) expect(THEMES[slug]).toBeDefined();
  });

  it("no two rooms share their shape, walls, floor, ceiling, colour, light or props", () => {
    for (const [i, a] of SLUGS.entries()) {
      for (const b of SLUGS.slice(i + 1)) {
        const ta = THEMES[a];
        const tb = THEMES[b];
        for (const key of ["shape", "walls", "floorStyle", "ceiling", "accent", "wall"] as const) {
          expect(ta[key], `${a} / ${b}: ${key}`).not.toBe(tb[key]);
        }
        expect(ta.light.sky, `${a} / ${b}: light`).not.toBe(tb.light.sky);
        expect(ta.light.strength, `${a} / ${b}: light strength`).not.toBe(tb.light.strength);
        expect(ta.props.filter((p) => tb.props.includes(p)), `${a} / ${b}: props`).toEqual([]);
      }
    }
  });

  it("gives each room at least three props of its own", () => {
    for (const slug of SLUGS) expect(THEMES[slug].props.length).toBeGreaterThanOrEqual(3);
  });

  it("makes Santé the bright room and Numérique the dark one", () => {
    const strengths = SLUGS.map((s) => THEMES[s].light.strength);
    expect(THEMES.sante.light.strength).toBe(Math.max(...strengths));
    expect(THEMES.numerique.light.strength).toBe(Math.min(...strengths));
  });
});

describe("the display cases do not move", () => {
  it("stand where they always stood, in every room", () => {
    for (const slug of SLUGS) {
      const slots = roomSlots(exhibitsOf(slug));
      const reels = slots.filter((s) => s.exhibit.kind === "reel");
      const futurs = slots.filter((s) => s.exhibit.kind === "futur");
      reels.forEach((s, i) => {
        expect(s.x).toBe(i % 2 === 0 ? -4.3 : 4.3);
        expect(s.z).toBeCloseTo(-5 - i * 2.9);
        expect(s.rotation).toBeCloseTo(i % 2 === 0 ? Math.PI / 2 : -Math.PI / 2);
      });
      futurs.forEach((s, i) => {
        expect(s.x).toBeCloseTo((i - (futurs.length - 1) / 2) * 4.6);
        expect(s.z).toBeCloseTo(-ROOM_D + 2.6);
        expect(s.rotation).toBe(0);
      });
    }
  });
});

describe("the scenery stays out of the visitor's way", () => {
  it("puts nothing on the floor near a display case, in the aisle or in the doorway", () => {
    const aisle: Box = { x0: -3.3, x1: 3.3, z0: -ROOM_D, z1: 0 };
    const doorway: Box = { x0: -2.5, x1: 2.5, z0: -3, z1: 0 };
    for (const slug of SLUGS) {
      for (const prop of floorProps(slug)) {
        for (const slot of roomSlots(exhibitsOf(slug))) expect(overlap(prop, grow(caseBox(slot), 0.4)), `${slug}: prop near a case`).toBe(false);
        expect(overlap(prop, aisle), `${slug}: prop in the aisle`).toBe(false);
        expect(overlap(prop, doorway), `${slug}: prop in the doorway`).toBe(false);
        expect(prop.x0).toBeGreaterThanOrEqual(-HALF_W - 1e-9);
        expect(prop.x1).toBeLessThanOrEqual(HALF_W + 1e-9);
        expect(prop.z0).toBeGreaterThanOrEqual(-ROOM_D - 1e-9);
      }
    }
  });

  it("lets the visitor walk to the front of every display case", () => {
    for (const slug of SLUGS) {
      const canReach = reachable(slug);
      for (const slot of roomSlots(exhibitsOf(slug))) {
        // The front of a case faces the aisle (reels) or the entrance (souvenirs).
        const front =
          slot.exhibit.kind === "futur" ? { x: slot.x, z: slot.z + 1.1 } : { x: slot.x + (slot.x < 0 ? 1.1 : -1.1), z: slot.z };
        expect(canReach(front.x, front.z, 0.25), `${slug}: ${slot.exhibit.id}`).toBe(true);
      }
    }
  });

  it("leaves the secret quest's objects within reach: the paper, the locked case, the bench, the panel", () => {
    const numerique = reachable("numerique");
    expect(numerique(PAPER.x, PAPER.z, 1.0)).toBe(true);
    expect(numerique(VAULT.x - 0.9, VAULT.z, 0.3)).toBe(true);
    expect(numerique(BENCH.x - 0.9, BENCH.z, 0.3)).toBe(true);
    const sante = reachable("sante");
    const gapZ = (PASSAGE.gap.z0 + PASSAGE.gap.z1) / 2;
    expect(sante(PASSAGE.wall + PLAYER_RADIUS, gapZ, 0.15)).toBe(true);
  });

  it("keeps the data centre's racks away from the quest's furniture", () => {
    const all = racks();
    expect(all.length).toBeGreaterThan(30);
    for (const rack of all) for (const keep of NUMERIQUE_KEEP_CLEAR) expect(overlap(rack, keep)).toBe(false);
    for (const rack of all) {
      expect(Math.hypot(Math.max(rack.x0 - PAPER.x, 0, PAPER.x - rack.x1), Math.max(rack.z0 - PAPER.z, 0, PAPER.z - rack.z1))).toBeGreaterThan(0.6);
    }
  });

  it("hangs what is overhead above anyone's head", () => {
    const head = 2.4;
    expect(ESPACE.planet.y - ESPACE.planet.r).toBeGreaterThan(head + 1);
    expect(SANTE.helix.y0 - 0.06).toBeGreaterThan(head + 1);
    expect(SANTE.helix.y1).toBeLessThan(ROOM_H);
    expect(PLANETE.vines.lowest).toBeGreaterThan(head + 1);
    expect(NUMERIQUE.trays.y).toBeGreaterThan(head + 1);
    expect(SOCIETE.pennants.high - SOCIETE.pennants.sag - 0.3).toBeGreaterThan(head + 1);
  });

  it("covers neither the room's name nor the souvenirs' lettering", () => {
    for (const z of ESPACE.ribs) expect(coversName(z, ESPACE.rib.depth / 2)).toBe(false);
    for (const z of pillarsOn(-1)) expect(coversName(z, SOCIETE.arcade.pillar / 2)).toBe(false);
    expect(pillarsOn(1)).toEqual(BAYS);
    expect(PLANETE.living.y1).toBeLessThan(NAME_SIGN.y0);
    expect(SANTE.heartbeat.y).toBeLessThan(NAME_SIGN.y0);
    const { x, w } = NUMERIQUE.screens;
    expect(x - w / 2).toBeGreaterThan(SOUVENIRS_SIGN.x1);
    expect(x + w / 2).toBeLessThan(HALF_W);
  });

  it("gives Santé's tiles the height of the hidden panel, so that its edges fall in the joints", () => {
    expect(SANTE.tiles).toBeCloseTo(PASSAGE.gap.h);
    const width = PASSAGE.gap.z1 - PASSAGE.gap.z0;
    expect((width / SANTE.tile) % 1).toBeCloseTo(0);
  });
});
