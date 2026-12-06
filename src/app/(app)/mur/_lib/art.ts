// How « Le Mur de l'Oubli » looks, drawn with the canvas 2D API in field units (800 × 600). Shared by the
// /mur page and by the museum screen of the 3D visit (mur-screen.ts), so both show the same moon, the same
// years and the same museum pieces. Our own drawings: no image file here.

import type { IconName } from "@/content/museum";
import type { Rect } from "./physics";
import { FIELD, MEMORY, TIME, yearY, type Effaceur, type Kind, type Memory, type MurBrick } from "./wall";

// ---- The year that follows the ball -------------------------------------------------------------

/** The museum's span: 2006 at the foot of the wall of years (the past), 2046 at its top (the future). */
export const YEARS = { from: 2006, to: 2046 } as const;

/** The year at a height of the field, on the wall of years' own scale (wall.ts yearY): rounded, never outside. */
export function yearAt(y: number): number {
  const k = Math.min(1, Math.max(0, (TIME.bottom - y) / (TIME.bottom - TIME.top)));
  return Math.round(YEARS.from + k * (YEARS.to - YEARS.from));
}

/** The light behind a ball: its last positions, and the years it leaves on its way, spaced to be read. */
export const TRAIL = { points: 12, spacing: 40, life: 0.6 } as const;
export type YearMark = { x: number; y: number; year: number; life: number };
export type Trail = { points: { x: number; y: number }[]; marks: YearMark[]; travelled: number };

export const createTrail = (): Trail => ({ points: [], marks: [], travelled: 0 });

/**
 * One frame of a ball's trail (field units). A year is left behind every `spacing` units travelled (more on a
 * small screen, where the years are written larger).
 */
export function followBall(trail: Trail, x: number, y: number, dt: number, spacing: number = TRAIL.spacing): void {
  const last = trail.points[trail.points.length - 1];
  if (last) trail.travelled += Math.hypot(x - last.x, y - last.y);
  trail.points.push({ x, y });
  if (trail.points.length > TRAIL.points) trail.points.shift();
  for (const mark of trail.marks) mark.life -= dt;
  trail.marks = trail.marks.filter((mark) => mark.life > 0);
  if (!last || trail.travelled >= spacing) {
    trail.marks.push({ x, y, year: yearAt(y), life: TRAIL.life });
    trail.travelled = 0;
  }
}

/** The years' size in field units on a large screen; the page asks for more on a phone, where the field is small. */
export const YEAR_SIZE = 15;

/** A year (or a short text) written so it reads on any background: light letters on a dark outline. */
function yearText(
  ctx: CanvasRenderingContext2D,
  year: number | string,
  x: number,
  y: number,
  alpha: number,
  size: number,
  align: CanvasTextAlign = "center",
) {
  ctx.globalAlpha = alpha;
  ctx.font = `700 ${Math.round(size)}px Inter, "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.lineWidth = size / 4;
  ctx.lineJoin = "round";
  ctx.strokeStyle = "rgba(8, 10, 28, 0.9)";
  ctx.strokeText(String(year), x, y);
  ctx.fillStyle = "#ffe9c2";
  ctx.fillText(String(year), x, y);
  ctx.globalAlpha = 1;
}

/** The years every ten written on the wall's left margin, centred on `x`. */
const SCALE_YEARS = [2006, 2016, 2026, 2036, 2046] as const;

/**
 * The scale of the wall of years: 2006 to 2046 down the left margin (centred on `x`), and the dashed line of
 * today across the field, between the real successes (below) and the imagined souvenirs (above).
 */
export function drawTimeScale(ctx: CanvasRenderingContext2D, options: { x: number; size: number }): void {
  const { x, size } = options;
  ctx.save();
  ctx.strokeStyle = "rgba(255, 233, 194, 0.45)";
  ctx.lineWidth = 1;
  for (const year of SCALE_YEARS) {
    const y = yearY(year);
    ctx.beginPath();
    ctx.moveTo(x + size * 1.55, y);
    ctx.lineTo(x + size * 2, y);
    ctx.stroke();
    yearText(ctx, year, x, y, 0.9, size);
  }
  const today = yearY(2026.5);
  ctx.setLineDash([6, 5]);
  ctx.strokeStyle = "rgba(255, 233, 194, 0.5)";
  ctx.beginPath();
  ctx.moveTo(x + size * 2, today);
  ctx.lineTo(FIELD.w - 4, today);
  ctx.stroke();
  ctx.setLineDash([]);
  yearText(ctx, "aujourd’hui", x + size * 2.4, today - size * 0.8, 0.95, size * 0.9, "left");
  yearText(ctx, "↑ imaginé · réel ↓", FIELD.w - 8, today - size * 0.8, 0.95, size * 0.9, "right");
  ctx.restore();
}

/** The light following the ball, and the years along it, fading. */
export function drawTrail(ctx: CanvasRenderingContext2D, trail: Trail, r: number, size: number = YEAR_SIZE): void {
  trail.points.forEach((pt, k) => {
    const t = k / trail.points.length;
    ctx.fillStyle = `rgba(255, 236, 200, ${t * 0.35})`;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, r * (0.4 + t * 0.5), 0, Math.PI * 2);
    ctx.fill();
  });
  for (const mark of trail.marks) yearText(ctx, mark.year, mark.x, mark.y, Math.min(1, (mark.life / TRAIL.life) * 1.4), size);
}

/** One year beside the ball, without movement: for reduced motion, and while the ball waits on the paddle. */
export function drawYearLabel(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, size: number = YEAR_SIZE): void {
  const side = x > FIELD.w - size * 4 ? -1 : 1;
  yearText(ctx, yearAt(y), x + side * (r + size * 1.5), y, 1, size);
}

// ---- The moon ---------------------------------------------------------------------------------

/** The ball as a small moon: a lit crescent with craters, the dark side faintly lit. Within the circle of radius r. */
export function drawMoon(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.save();
  // The dark side, lit by the Earth: still a full disc, so the ball reads as a ball.
  ctx.fillStyle = "#4a5280";
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  // The lit crescent: the left half of the disc, closed by the curve of the shadow's edge.
  ctx.fillStyle = "#fbf6e4";
  ctx.beginPath();
  ctx.arc(x, y, r, Math.PI / 2, (Math.PI * 3) / 2);
  ctx.ellipse(x, y, r * 0.3, r, 0, (Math.PI * 3) / 2, Math.PI / 2, true);
  ctx.closePath();
  ctx.fill();
  // Craters on the lit side.
  ctx.fillStyle = "rgba(176, 164, 128, 0.75)";
  for (const [dx, dy, s] of [
    [-0.55, -0.35, 0.2],
    [-0.35, 0.4, 0.16],
    [-0.75, 0.15, 0.12],
  ]) {
    ctx.beginPath();
    ctx.arc(x + dx * r, y + dy * r, s * r, 0, Math.PI * 2);
    ctx.fill();
  }
  // A thin rim of light all around.
  ctx.strokeStyle = "rgba(255, 250, 230, 0.7)";
  ctx.lineWidth = Math.max(1, r * 0.14);
  ctx.beginPath();
  ctx.arc(x, y, r - ctx.lineWidth / 2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

// ---- The bricks as museum pieces ----------------------------------------------------------------

export const PIECES = ["fusee", "satellite", "globe", "vase", "tableau", "buste", "parchemin", "cristal"] as const;
export type Piece = (typeof PIECES)[number];

/** Each exhibit's drawing (ExhibitIcon) gives the kind of museum piece its brick is shaped like. */
const PIECE_OF: Record<IconName, Piece> = {
  fusee: "fusee",
  telescope: "satellite",
  antenne: "satellite",
  onde: "satellite",
  comete: "globe",
  terre: "globe",
  reseau: "globe",
  telephone: "satellite",
  feuille: "globe",
  pousse: "vase",
  goutte: "vase",
  vague: "vase",
  outil: "vase",
  "trou-noir": "tableau",
  soleil: "tableau",
  patte: "tableau",
  loupe: "tableau",
  eolienne: "tableau",
  coeur: "buste",
  ecole: "buste",
  personnes: "buste",
  accord: "parchemin",
  livre: "parchemin",
  cadenas: "parchemin",
  bouclier: "parchemin",
  adn: "cristal",
  molecule: "cristal",
  vaccin: "cristal",
  puce: "cristal",
  ampoule: "cristal",
};
export const pieceFor = (icon: IconName): Piece => PIECE_OF[icon];

/** Canvas colours: the accent for a real success, lavender for an imagined souvenir (as on the rest of the wall). */
export const PIECE_COLOURS: Record<Kind, { object: string; light: string; dark: string; base: string; edge: string }> = {
  reel: { object: "#2dd4bf", light: "#ccfbf1", dark: "#0f5f58", base: "#0c3d39", edge: "rgba(94, 234, 212, 0.35)" },
  futur: { object: "#8b84f5", light: "#ede9fe", dark: "#3b3680", base: "#262b52", edge: "#cecbf6" },
};

export type PieceBrick = { id: string; kind: Kind; x: number; y: number; w: number; h: number; left: number; max: number };

/** A fixed pseudo-random number in [0, 1) from a string and an index: a piece cracks the same way every time. */
export function seeded(id: string, i: number): number {
  let h = 2166136261 ^ i;
  for (let k = 0; k < id.length; k += 1) h = Math.imul(h ^ id.charCodeAt(k), 16777619);
  return ((h >>> 0) % 10000) / 10000;
}

/**
 * One brick as a museum piece on its plinth. The plinth spans the whole brick and a faint outline marks
 * its edges, so the hit box reads as clearly as a plain brick. Everything stays inside the brick.
 * `flash` (0..1) lights the piece just after a hit; `year`, when given, is engraved on the plinth.
 */
export function drawPiece(
  ctx: CanvasRenderingContext2D,
  piece: Piece,
  b: PieceBrick,
  options: { time: number; flash: number; year?: number },
): void {
  const c = PIECE_COLOURS[b.kind];
  const { x, y, w, h } = b;
  const baseH = Math.max(5, h * 0.2);
  const by = y + h - baseH;
  const top = y + 2;
  const H = by - top;
  const W = w * 0.8;
  const cx = x + w / 2;
  const mid = top + H / 2;
  const damage = b.max > 0 ? (b.max - b.left) / b.max : 0;

  ctx.save();
  // The hit box: a dark showcase behind the piece, with its edge.
  ctx.fillStyle = "rgba(255, 255, 255, 0.04)";
  ctx.fillRect(x, y, w, h);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = c.edge;
  if (b.kind === "futur") ctx.setLineDash([6, 4]);
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  ctx.setLineDash([]);
  // The plinth.
  ctx.fillStyle = c.base;
  ctx.beginPath();
  ctx.roundRect(x, by, w, baseH, 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255, 255, 255, 0.12)";
  ctx.fillRect(x, by, w, 1);
  if (options.year !== undefined) {
    ctx.font = `600 ${Math.round(baseH * 0.8)}px Inter, system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(230, 232, 255, 0.85)";
    ctx.fillText(String(options.year), cx, by + baseH / 2 + 0.5);
  }

  // The piece: a little dimmer as it cracks, brighter just after a hit.
  ctx.globalAlpha = 1 - damage * 0.2;
  ctx.fillStyle = c.object;
  ctx.strokeStyle = c.light;
  ctx.lineWidth = 1.2;
  const shapes: Record<Piece, () => void> = {
    fusee: () => {
      // A rocket lying on two cradles, nose to the right.
      const bh = H * 0.42;
      const tail = cx - W * 0.36;
      const shoulder = cx + W * 0.24;
      ctx.beginPath();
      ctx.moveTo(tail, mid - bh / 2);
      ctx.lineTo(shoulder, mid - bh / 2);
      ctx.quadraticCurveTo(cx + W * 0.42, mid - bh / 2, cx + W * 0.47, mid);
      ctx.quadraticCurveTo(cx + W * 0.42, mid + bh / 2, shoulder, mid + bh / 2);
      ctx.lineTo(tail, mid + bh / 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = c.dark;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(tail + W * 0.14, mid + (s * bh) / 2);
        ctx.lineTo(tail - W * 0.06, mid + s * H * 0.48);
        ctx.lineTo(tail, mid + (s * bh) / 2);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = c.light;
      ctx.beginPath();
      ctx.arc(cx + W * 0.08, mid, bh * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = c.dark;
      for (const px of [cx - W * 0.18, cx + W * 0.16]) ctx.fillRect(px - 2, mid + bh / 2, 4, by - (mid + bh / 2));
    },
    satellite: () => {
      // A satellite: its body, two solar wings with their cells, and a dish.
      const bw = W * 0.2;
      const bh = H * 0.62;
      ctx.fillRect(cx - bw / 2, mid - bh / 2 + H * 0.1, bw, bh);
      ctx.strokeRect(cx - bw / 2, mid - bh / 2 + H * 0.1, bw, bh);
      ctx.strokeStyle = c.light;
      ctx.beginPath();
      ctx.moveTo(cx - W * 0.16, mid + H * 0.1);
      ctx.lineTo(cx + W * 0.16, mid + H * 0.1);
      ctx.stroke();
      for (const s of [-1, 1]) {
        const x0 = s < 0 ? cx - W * 0.48 : cx + W * 0.16;
        ctx.fillStyle = c.dark;
        ctx.fillRect(x0, mid - H * 0.1, W * 0.32, H * 0.4);
        ctx.strokeRect(x0, mid - H * 0.1, W * 0.32, H * 0.4);
        ctx.beginPath();
        for (let k = 1; k < 4; k += 1) {
          ctx.moveTo(x0 + (W * 0.32 * k) / 4, mid - H * 0.1);
          ctx.lineTo(x0 + (W * 0.32 * k) / 4, mid + H * 0.3);
        }
        ctx.stroke();
      }
      ctx.fillStyle = c.light;
      ctx.beginPath();
      ctx.ellipse(cx, top + H * 0.16, bw * 0.5, H * 0.14, 0, 0, Math.PI);
      ctx.fill();
      ctx.fillStyle = c.dark;
      ctx.fillRect(cx - 1.5, mid + bh / 2 + H * 0.1, 3, Math.max(0, by - (mid + bh / 2 + H * 0.1)));
    },
    globe: () => {
      // A globe on its stand, with a ring around it.
      const r = H * 0.38;
      const gy = top + r + 1;
      ctx.fillStyle = c.dark;
      ctx.fillRect(cx - 1.5, gy + r, 3, by - (gy + r));
      ctx.fillRect(cx - W * 0.12, by - 3, W * 0.24, 3);
      ctx.fillStyle = c.object;
      ctx.beginPath();
      ctx.arc(cx, gy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(cx, gy, r * 0.45, r, 0, 0, Math.PI * 2);
      ctx.moveTo(cx - r, gy);
      ctx.lineTo(cx + r, gy);
      ctx.stroke();
      ctx.strokeStyle = c.light;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(cx, gy, W * 0.46, r * 0.3, 0, 0, Math.PI * 2);
      ctx.stroke();
    },
    vase: () => {
      // An antique amphora: narrow neck, round belly, two handles, a small foot.
      const rim = W * 0.075;
      const neck = W * 0.05;
      const belly = W * 0.17;
      const foot = W * 0.06;
      ctx.beginPath();
      ctx.moveTo(cx - rim, top);
      ctx.lineTo(cx + rim, top);
      ctx.lineTo(cx + neck, top + H * 0.22);
      ctx.quadraticCurveTo(cx + belly * 1.15, top + H * 0.3, cx + belly, top + H * 0.62);
      ctx.quadraticCurveTo(cx + belly * 0.8, top + H * 0.9, cx + foot, by);
      ctx.lineTo(cx - foot, by);
      ctx.quadraticCurveTo(cx - belly * 0.8, top + H * 0.9, cx - belly, top + H * 0.62);
      ctx.quadraticCurveTo(cx - belly * 1.15, top + H * 0.3, cx - neck, top + H * 0.22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = c.object;
      ctx.lineWidth = 2.5;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx + side * neck, top + H * 0.12);
        ctx.quadraticCurveTo(cx + side * W * 0.24, top + H * 0.08, cx + side * belly * 0.95, top + H * 0.42);
        ctx.stroke();
      }
      ctx.strokeStyle = c.dark;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx - belly * 0.9, top + H * 0.55);
      ctx.lineTo(cx + belly * 0.9, top + H * 0.55);
      ctx.moveTo(cx - belly * 0.85, top + H * 0.72);
      ctx.lineTo(cx + belly * 0.85, top + H * 0.72);
      ctx.stroke();
    },
    tableau: () => {
      // A framed painting: a landscape with a sun.
      const fw = W * 0.8;
      const fx = cx - fw / 2;
      ctx.fillStyle = c.object;
      ctx.fillRect(fx, top, fw, H - 1);
      ctx.fillStyle = c.dark;
      const ix = fx + 3;
      const iy = top + 3;
      const iw = fw - 6;
      const ih = H - 7;
      ctx.fillRect(ix, iy, iw, ih);
      ctx.fillStyle = c.light;
      ctx.beginPath();
      ctx.arc(ix + iw * 0.72, iy + ih * 0.35, ih * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = c.object;
      ctx.beginPath();
      ctx.moveTo(ix, iy + ih);
      ctx.lineTo(ix, iy + ih * 0.75);
      ctx.quadraticCurveTo(ix + iw * 0.3, iy + ih * 0.3, ix + iw * 0.55, iy + ih * 0.75);
      ctx.quadraticCurveTo(ix + iw * 0.8, iy + ih * 0.55, ix + iw, iy + ih * 0.7);
      ctx.lineTo(ix + iw, iy + ih);
      ctx.closePath();
      ctx.fill();
    },
    buste: () => {
      // A statue bust on its small pedestal: shoulders, neck and head.
      const sw = W * 0.2;
      const hr = H * 0.27;
      const hy = top + hr + 0.5;
      ctx.beginPath();
      ctx.moveTo(cx - sw, by - 3);
      ctx.quadraticCurveTo(cx - sw, top + H * 0.6, cx - hr * 0.45, top + H * 0.56);
      ctx.lineTo(cx - hr * 0.4, hy + hr * 0.7);
      ctx.lineTo(cx + hr * 0.4, hy + hr * 0.7);
      ctx.lineTo(cx + hr * 0.45, top + H * 0.56);
      ctx.quadraticCurveTo(cx + sw, top + H * 0.6, cx + sw, by - 3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(cx, hy, hr * 0.82, hr, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = c.dark;
      ctx.fillRect(cx - sw * 0.55, by - 3, sw * 1.1, 3);
    },
    parchemin: () => {
      // An unrolled scroll held by its two rolls, with lines of writing.
      const sw = W * 0.34;
      ctx.fillStyle = c.light;
      ctx.fillRect(cx - sw, top + H * 0.14, sw * 2, H * 0.72);
      ctx.strokeStyle = c.dark;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let k = 0; k < 3; k += 1) {
        const ly = top + H * (0.32 + k * 0.18);
        ctx.moveTo(cx - sw * 0.75, ly);
        ctx.lineTo(cx + sw * (k === 2 ? 0.2 : 0.75), ly);
      }
      ctx.stroke();
      ctx.fillStyle = c.object;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.roundRect(cx + s * sw - W * 0.05, top, W * 0.1, H - 1, 3);
        ctx.fill();
        ctx.strokeStyle = c.light;
        ctx.stroke();
      }
    },
    cristal: () => {
      // A cluster of crystals, the tallest in the middle.
      const gems: [number, number, number][] = [
        [-0.2, 0.62, 0.09],
        [0, 1, 0.11],
        [0.2, 0.72, 0.09],
      ];
      for (const [dx, tall, half] of gems) {
        const gx = cx + dx * W;
        const gw = half * W;
        const gt = by - H * tall;
        ctx.fillStyle = c.object;
        ctx.beginPath();
        ctx.moveTo(gx - gw, by);
        ctx.lineTo(gx - gw, gt + H * 0.25 * tall);
        ctx.lineTo(gx, gt);
        ctx.lineTo(gx + gw, gt + H * 0.25 * tall);
        ctx.lineTo(gx + gw, by);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
        ctx.beginPath();
        ctx.moveTo(gx, gt);
        ctx.lineTo(gx + gw * 0.5, gt + H * 0.25 * tall);
        ctx.lineTo(gx, by);
        ctx.closePath();
        ctx.fill();
      }
    },
  };
  shapes[piece]();
  ctx.globalAlpha = 1;

  if (options.flash > 0) {
    ctx.fillStyle = `rgba(255, 255, 255, ${options.flash * 0.35})`;
    ctx.fillRect(x, y, w, h);
  }

  // Cracks: more of them after each hit, always in the same places for the same piece, kept in the brick.
  if (damage > 0) {
    const clampX = (v: number) => Math.min(x + w, Math.max(x, v));
    const clampY = (v: number) => Math.min(y + h, Math.max(y, v));
    ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
    ctx.lineWidth = 1.3;
    const ox = x + w * (0.3 + seeded(b.id, 2) * 0.4);
    const oy = y + h * (0.3 + seeded(b.id, 3) * 0.3);
    const lines = Math.round(3 + damage * 5);
    ctx.beginPath();
    for (let i = 0; i < lines; i += 1) {
      const a = seeded(b.id, 10 + i) * Math.PI * 2;
      const len = (0.4 + seeded(b.id, 30 + i) * 0.6) * h * (0.5 + damage * 0.6);
      const bend = (seeded(b.id, 50 + i) - 0.5) * 0.8;
      ctx.moveTo(ox, oy);
      ctx.lineTo(clampX(ox + Math.cos(a + bend) * len * 0.5), clampY(oy + Math.sin(a + bend) * len * 0.5));
      ctx.lineTo(clampX(ox + Math.cos(a) * len), clampY(oy + Math.sin(a) * len));
    }
    ctx.stroke();
  }
  ctx.restore();
}

// ---- The photo of the memory ------------------------------------------------------------------------

/** How long a photo stays when its brick breaks, in seconds. */
export const PHOTO_SECONDS = 1.8;

/**
 * A memory's photo in its frame, as a print: the picture, and under it only the year (an imagined souvenir
 * also says so). `at.x` is the photo's centre, `at.y` its top; `alpha` fades it in and out.
 */
export function drawPhoto(
  ctx: CanvasRenderingContext2D,
  picture: HTMLImageElement | null,
  at: { x: number; y: number; size: number },
  info: { year: number; futur: boolean; forgotten?: boolean },
  alpha: number,
): void {
  const { size } = at;
  const pad = size * 0.06;
  const strip = info.futur ? size * 0.3 : size * 0.2;
  const left = at.x - size / 2;
  const height = size + strip;
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  // A photo nobody caught fades to grey: forgotten.
  if (info.forgotten) ctx.filter = "grayscale(1) brightness(0.75)";
  ctx.shadowColor = "rgba(0, 0, 0, 0.5)";
  ctx.shadowBlur = size * 0.08;
  ctx.fillStyle = info.futur ? "#efedff" : "#fbfaf5";
  ctx.beginPath();
  ctx.roundRect(left, at.y, size, height, size * 0.03);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowColor = "transparent";
  if (info.futur) {
    ctx.setLineDash([8, 5]);
    ctx.strokeStyle = "#8b84f5";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.setLineDash([]);
  }

  const inner = size - pad * 2;
  const px = left + pad;
  const py = at.y + pad;
  if (picture && picture.complete && picture.naturalWidth > 0) {
    // Fill the square, cropping the longer side.
    const side = Math.min(picture.naturalWidth, picture.naturalHeight);
    const sx = (picture.naturalWidth - side) / 2;
    const sy = (picture.naturalHeight - side) / 2;
    ctx.drawImage(picture, sx, sy, side, side, px, py, inner, inner);
  } else {
    const g = ctx.createLinearGradient(px, py, px, py + inner);
    g.addColorStop(0, "#232a5c");
    g.addColorStop(1, "#0f1224");
    ctx.fillStyle = g;
    ctx.fillRect(px, py, inner, inner);
  }

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#14172b";
  ctx.font = `800 ${Math.round(size * 0.13)}px Inter, "Segoe UI", system-ui, sans-serif`;
  const yearY = at.y + size + (info.futur ? strip * 0.28 : strip * 0.4);
  ctx.fillText(info.forgotten ? "oublié" : String(info.year), at.x, yearY);
  if (info.futur) {
    ctx.fillStyle = "#3b3680";
    const label = "Souvenir du futur — imaginé";
    let font = size * 0.075;
    ctx.font = `700 ${Math.round(font)}px Inter, "Segoe UI", system-ui, sans-serif`;
    // Narrowed if needed, so the label always fits inside the frame.
    const wide = ctx.measureText(label).width;
    if (wide > size * 0.9) {
      font *= (size * 0.9) / wide;
      ctx.font = `700 ${Math.floor(font)}px Inter, "Segoe UI", system-ui, sans-serif`;
    }
    ctx.fillText(label, at.x, at.y + size + strip * 0.68);
  }
  ctx.filter = "none";
  ctx.restore();
}

/**
 * A broken brick's photo as it falls (wall.ts Memory): the print, centred on the memory, tilting as it sways
 * (still with reduced motion), over a faint glow so it reads as something to catch.
 */
export function drawFallingPhoto(
  ctx: CanvasRenderingContext2D,
  picture: HTMLImageElement | null,
  memory: Memory,
  info: { year: number; futur: boolean },
  options: { time: number; reduced: boolean },
): void {
  const size = MEMORY.size;
  const height = size * (info.futur ? 1.3 : 1.2);
  const cx = memory.x + memory.w / 2;
  const cy = memory.y + memory.h / 2;
  ctx.save();
  const glow = options.reduced ? 0.22 : 0.18 + Math.sin(options.time * 4) * 0.06;
  ctx.fillStyle = `rgba(255, 233, 194, ${glow})`;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.78, 0, Math.PI * 2);
  ctx.fill();
  ctx.translate(cx, cy);
  if (!options.reduced) ctx.rotate(Math.sin(memory.age * 2.2) * 0.25);
  drawPhoto(ctx, picture, { x: 0, y: -height / 2, size }, info, 1);
  ctx.restore();
}

// ---- L'Effaceur, the final fight ----------------------------------------------------------------

/**
 * L'Effaceur: a blot of ink with a wobbling edge, two white eyes and a pink eraser in hand; it pales for an
 * instant when hit. Everything stays within its box (and 10 % around it).
 */
export function drawEffaceur(ctx: CanvasRenderingContext2D, e: Effaceur, options: { time: number; reduced: boolean }): void {
  const cx = e.x + e.w / 2;
  const cy = e.y + e.h / 2;
  const rx = (e.w / 2) * 0.88;
  const ry = (e.h / 2) * 0.88;
  const t = options.reduced ? 0 : options.time;
  const hurt = e.hurt > 0;
  ctx.save();
  // The blot: a wobbling outline, with three drips at its foot.
  ctx.fillStyle = hurt ? "#4a4f86" : "#14172b";
  ctx.strokeStyle = hurt ? "#ffffff" : "#8b84f5";
  ctx.lineWidth = 2;
  ctx.beginPath();
  const N = 28;
  for (let i = 0; i <= N; i += 1) {
    const a = (i / N) * Math.PI * 2;
    const k = 1 + 0.07 * Math.sin(a * 5 + t * 3) + 0.04 * Math.sin(a * 3 - t * 2);
    const px = cx + Math.cos(a) * rx * k;
    const py = cy + Math.sin(a) * ry * k;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  for (const [dx, len] of [
    [-0.45, 0.16],
    [-0.1, 0.22],
    [0.3, 0.12],
  ] as const) {
    const dy = len + (options.reduced ? 0 : Math.sin(t * 2 + dx * 9) * 0.04);
    ctx.beginPath();
    ctx.ellipse(cx + dx * rx, cy + ry * 0.9, rx * 0.07, ry * dy, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // The eyes, looking down at the paddle.
  for (const side of [-1, 1]) {
    const ex = cx + side * e.w * 0.15;
    const ey = cy - e.h * 0.1;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.ellipse(ex, ey, e.w * 0.075, e.h * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#14172b";
    ctx.beginPath();
    ctx.arc(ex, ey + e.h * 0.05, e.w * 0.03, 0, Math.PI * 2);
    ctx.fill();
  }
  // The eraser in its hand.
  const gx = cx + e.w * 0.2;
  const gy = cy + e.h * 0.1;
  ctx.fillStyle = "#f9a8d4";
  ctx.beginPath();
  ctx.roundRect(gx, gy, e.w * 0.2, e.h * 0.22, 3);
  ctx.fill();
  ctx.fillStyle = "#4f46e5";
  ctx.fillRect(gx, gy, e.w * 0.06, e.h * 0.22);
  ctx.restore();
}

/** A brick brought back by L'Effaceur: a grey slab of fog. */
export function drawFog(ctx: CanvasRenderingContext2D, b: MurBrick): void {
  ctx.save();
  ctx.fillStyle = "rgba(148, 163, 184, 0.55)";
  ctx.beginPath();
  ctx.roundRect(b.x, b.y, b.w, b.h, 4);
  ctx.fill();
  ctx.font = `700 ${Math.round(b.h * 0.7)}px Inter, system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "rgba(226, 232, 240, 0.8)";
  ctx.fillText("░".repeat(Math.max(1, Math.floor(b.w / (b.h * 0.6)))), b.x + b.w / 2, b.y + b.h / 2);
  ctx.restore();
}

/** An eraser dropped by L'Effaceur: pink, with its blue sleeve. */
export function drawEraser(ctx: CanvasRenderingContext2D, r: Rect): void {
  ctx.save();
  ctx.fillStyle = "#f9a8d4";
  ctx.beginPath();
  ctx.roundRect(r.x, r.y, r.w, r.h, 3);
  ctx.fill();
  ctx.fillStyle = "#4f46e5";
  ctx.fillRect(r.x, r.y, r.w * 0.35, r.h);
  ctx.restore();
}

/** « L’EFFACEUR » and its strength: one pip per blow it can take, the lost ones dark. */
export function drawHealth(ctx: CanvasRenderingContext2D, e: Effaceur, options: { x: number; y: number }): void {
  const { x, y } = options;
  ctx.save();
  yearText(ctx, "L’EFFACEUR", x, y, 1, 13, "left");
  for (let i = 0; i < e.max; i += 1) {
    const lit = i < e.hp;
    ctx.fillStyle = lit ? "#f9a8d4" : "rgba(20, 23, 43, 0.85)";
    ctx.strokeStyle = lit ? "#ffffff" : "rgba(255, 255, 255, 0.35)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x + 6 + i * 15, y + 18, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

/** Where a photo pops: under its brick, kept inside the field. */
export function photoPlace(brick: { x: number; y: number; w: number; h: number }, size: number, futur: boolean): { x: number; y: number; size: number } {
  const height = size * (futur ? 1.3 : 1.2);
  const x = Math.min(FIELD.w - size / 2 - 8, Math.max(size / 2 + 8, brick.x + brick.w / 2));
  const y = Math.min(FIELD.h - height - 70, brick.y + brick.h + 10);
  return { x, y, size };
}
