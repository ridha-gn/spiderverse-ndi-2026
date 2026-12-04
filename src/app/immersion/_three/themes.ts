// Each room has its own colour, its own ceiling and its own architecture, so that
// you know where you are. The real rooms (world.ts, room-decor.ts) and their
// miniatures (miniature.ts) share them.
//
// The five rooms are built from the same box (the display cases stand at the
// same places in every room: plan.ts), but each one is dressed as a different
// place that fits its subject:
// - Espace: inside a spaceship. Riveted hull panels, arched ribs, portholes on
//   the Earth and a nebula, runway lights along the aisle, a ringed planet.
// - Santé: a bright clinic. White tiles up to 2.2 m, rounded coves under the
//   ceiling, a heartbeat line along the walls, a double helix turning overhead.
// - Planète: a greenhouse. Wooden slats, living walls of leaves, planters,
//   vines from the glass roof, two trees, warm green daylight.
// - Numérique: a data centre. Server racks with their lights, a grid on a
//   raised floor, cable trays, screens of scrolling code, cold cyan light.
// - Société: an agora, a town hall. Warm plaster, an arcade of arches with
//   sunlit windows, wooden beams, pennants, a round mosaic in the middle.

export type Theme = {
  accent: number;
  tint: string;
  glow: string;
  wall: number;
  floor: number;
  ceiling: "stars" | "cells" | "canopy" | "circuits" | "lanterns";
  /** The shape the room is given: what stands against its walls and under its ceiling. */
  shape: "hull" | "clinic" | "greenhouse" | "datacentre" | "agora";
  /** How its walls are dressed (drawn by textures.ts, see `wallTexture`). */
  walls: "hull-panels" | "tiles" | "slats" | "grid-glass" | "plaster";
  /** What lies on its floor, besides the boards, slabs or plates the footsteps sound on. */
  floorStyle: "runway" | "terrazzo" | "planks" | "raised-grid" | "mosaic";
  /** The light of the room: sky and ground colours of its soft light, and how strong it is (×). */
  light: { sky: number; ground: number; strength: number };
  /** Its props, drawn in code (room-decor.ts). No two rooms share one. */
  props: readonly string[];
};

export const THEMES: Record<string, Theme> = {
  espace: {
    accent: 0x9aa6ff,
    tint: "#6b74e8",
    glow: "154,166,255",
    wall: 0x1e2036,
    floor: 0x14162a,
    ceiling: "stars",
    shape: "hull",
    walls: "hull-panels",
    floorStyle: "runway",
    light: { sky: 0x7880d8, ground: 0x05050c, strength: 0.8 },
    props: ["ribs", "portholes", "runway-lights", "ringed-planet"],
  },
  sante: {
    accent: 0x5eead4,
    tint: "#2bb6a3",
    glow: "94,234,212",
    wall: 0x1a2a33,
    floor: 0x6f8584,
    ceiling: "cells",
    shape: "clinic",
    walls: "tiles",
    floorStyle: "terrazzo",
    light: { sky: 0xe4fbff, ground: 0x41545a, strength: 1.45 },
    props: ["coves", "heartbeat-line", "double-helix"],
  },
  planete: {
    accent: 0x86efac,
    tint: "#3fa866",
    glow: "134,239,172",
    wall: 0x1b2a24,
    floor: 0x2a2116,
    ceiling: "canopy",
    shape: "greenhouse",
    walls: "slats",
    floorStyle: "planks",
    light: { sky: 0xd8ffc0, ground: 0x23331a, strength: 1.15 },
    props: ["living-walls", "planters", "vines", "trees"],
  },
  numerique: {
    accent: 0x67e8f9,
    tint: "#2a9fc0",
    glow: "103,232,249",
    wall: 0x18243a,
    floor: 0x0f1728,
    ceiling: "circuits",
    shape: "datacentre",
    walls: "grid-glass",
    floorStyle: "raised-grid",
    light: { sky: 0x6fd8f0, ground: 0x02060c, strength: 0.75 },
    props: ["server-racks", "cable-trays", "code-screens"],
  },
  societe: {
    accent: 0xfbbf6b,
    tint: "#d08a3a",
    glow: "251,191,107",
    wall: 0x2a2230,
    floor: 0x2b1d15,
    ceiling: "lanterns",
    shape: "agora",
    walls: "plaster",
    floorStyle: "mosaic",
    light: { sky: 0xffcf96, ground: 0x2a140c, strength: 1.05 },
    props: ["arcade", "sunlit-windows", "beams", "pennants", "round-mosaic"],
  },
};

export const themeOf = (slug: string) => THEMES[slug] ?? THEMES.espace;
