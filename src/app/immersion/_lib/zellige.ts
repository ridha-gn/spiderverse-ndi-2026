// The zellige of the casino room: the eight-pointed star of Tunisian tilework, in Sidi Bou Said blue, white and
// copper. Plain geometry, drawn on a canvas by textures.ts (floor inlay, wall band, the back of the cards).

export const ZELLIGE = { blue: "#1d4ed8", white: "#f8fafc", copper: "#b87333" } as const;

/** The sixteen corners of an eight-pointed star centred on (cx, cy), its first point straight up (canvas y down). */
export function starPoints(cx: number, cy: number, outer: number, inner: number): [number, number][] {
  return Array.from({ length: 16 }, (_, i) => {
    const angle = -Math.PI / 2 + (i * Math.PI) / 8;
    const r = i % 2 === 0 ? outer : inner;
    return [cx + Math.cos(angle) * r, cy + Math.sin(angle) * r];
  });
}
