// Each room has its own colour and its own ceiling, so that you know where you
// are. The real rooms (world.ts) and their miniatures (miniature.ts) share them.

export type Theme = {
  accent: number;
  tint: string;
  glow: string;
  wall: number;
  floor: number;
  ceiling: "stars" | "cells" | "canopy" | "circuits" | "lanterns";
};

export const THEMES: Record<string, Theme> = {
  espace: { accent: 0x9aa6ff, tint: "#6b74e8", glow: "154,166,255", wall: 0x1e2036, floor: 0x14162a, ceiling: "stars" },
  sante: { accent: 0x5eead4, tint: "#2bb6a3", glow: "94,234,212", wall: 0x1a2a33, floor: 0x121f27, ceiling: "cells" },
  planete: { accent: 0x86efac, tint: "#3fa866", glow: "134,239,172", wall: 0x1b2a24, floor: 0x121e19, ceiling: "canopy" },
  numerique: { accent: 0x67e8f9, tint: "#2a9fc0", glow: "103,232,249", wall: 0x18243a, floor: 0x0f1728, ceiling: "circuits" },
  societe: { accent: 0xfbbf6b, tint: "#d08a3a", glow: "251,191,107", wall: 0x2a2230, floor: 0x1a1622, ceiling: "lanterns" },
};

export const themeOf = (slug: string) => THEMES[slug] ?? THEMES.espace;
