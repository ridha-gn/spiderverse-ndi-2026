// The canvases of the casino's tables played in the room: each table's big screen, redrawn when its state changes
// (never every frame), and the labels of its controls. The words come from _lib/casino-tables.ts, so the room and
// the web pages say the same thing. Drawn with the house helpers of textures.ts.

import type * as THREE from "three";
import { canvas, finish, fontFamily, stamp, wrap } from "./textures";
import type { DiceScreen } from "../_lib/casino-tables";
import type { RouletteScreen } from "../_lib/casino-roulette";
import { REEL_SLOTS, jackpotScreen, type JackpotScreen, type ReelId } from "../_lib/casino-jackpot";

const NB = " ";
const GOLD = "#fbbf24"; // the dashed line of theory, as on /table/des
const MIST = "#cecbf6";

/** The largest font size, down to `min`, at which `text` fits in `width`. */
function fit(g: CanvasRenderingContext2D, text: string, weight: number, size: number, min: number, width: number): number {
  g.font = `${weight} ${size}px ${fontFamily()}`;
  while (g.measureText(text).width > width && size > min) {
    size -= 4;
    g.font = `${weight} ${size}px ${fontFamily()}`;
  }
  return size;
}

const DICE_SCREEN_PX = { w: 1024, h: 576 };

/**
 * The dice table's screen, 1024 × 576 (shown on a plane of 1.8 × 1.0 m): the title, the last result in large type,
 * the histogram (observed frequencies as bars, theory as a dashed gold line), the number of throws and the lesson.
 */
export function diceScreenTexture(screen: DiceScreen, colour: string): THREE.CanvasTexture {
  const { element, g } = canvas(DICE_SCREEN_PX.w, DICE_SCREEN_PX.h);
  paintDiceScreen(g, screen, colour);
  return finish(element);
}

/** Draws the dice table's screen over the whole canvas of `g` (1024 × 576): the histogram's fill redraws the same texture. */
export function paintDiceScreen(g: CanvasRenderingContext2D, screen: DiceScreen, colour: string): void {
  const W = DICE_SCREEN_PX.w;
  const H = DICE_SCREEN_PX.h;
  g.clearRect(0, 0, W, H); // the background is not opaque: a redraw starts from nothing
  g.fillStyle = "rgba(8,12,30,0.9)";
  g.fillRect(0, 0, W, H);
  g.strokeStyle = colour;
  g.lineWidth = 8;
  g.strokeRect(12, 12, W - 24, H - 24);

  // The title and the last result.
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = colour;
  g.font = `800 40px ${fontFamily()}`;
  g.fillText(screen.title, W / 2, 50);
  fit(g, screen.big, 800, 76, 40, 900);
  g.shadowColor = colour;
  g.shadowBlur = 20;
  g.fillStyle = "#ffffff";
  g.fillText(screen.big, W / 2, 112);
  g.shadowBlur = 0;

  // The histogram: one slot per value, the bar for what was seen, the dashed line for what theory expects.
  const left = 96;
  const right = W - 96;
  const top = 162;
  const bottom = 330;
  const n = screen.values.length;
  const slot = (right - left) / n;
  const highest = Math.max(...screen.theory, ...screen.observed, 0.01);
  const heightOf = (p: number) => (p / highest) * (bottom - top);
  g.strokeStyle = "#4b5280";
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(left, bottom + 1);
  g.lineTo(right, bottom + 1);
  g.stroke();
  screen.values.forEach((value, i) => {
    const x = left + i * slot;
    const bar = heightOf(screen.observed[i] ?? 0);
    g.fillStyle = colour;
    g.fillRect(x + slot * 0.19, bottom - bar, slot * 0.62, bar);
    const y = bottom - heightOf(screen.theory[i] ?? 0);
    g.strokeStyle = GOLD;
    g.lineWidth = 4;
    g.setLineDash([10, 7]);
    g.beginPath();
    g.moveTo(x + slot * 0.08, y);
    g.lineTo(x + slot * 0.92, y);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = MIST;
    g.font = `600 22px ${fontFamily()}`;
    g.fillText(String(value), x + slot / 2, bottom + 22);
  });

  // The number of throws on the left, the legend on the right.
  g.textAlign = "left";
  g.fillStyle = "#fde68a";
  g.font = `700 28px ${fontFamily()}`;
  g.fillText(screen.throws, 56, 384);
  g.font = `600 20px ${fontFamily()}`;
  const seen = "fréquence observée";
  const expected = "probabilité théorique";
  let x = W - 56 - g.measureText(expected).width;
  g.fillStyle = MIST;
  g.fillText(expected, x, 384);
  x -= 40;
  g.strokeStyle = GOLD;
  g.lineWidth = 4;
  g.setLineDash([8, 5]);
  g.beginPath();
  g.moveTo(x, 384);
  g.lineTo(x + 30, 384);
  g.stroke();
  g.setLineDash([]);
  x -= 30 + g.measureText(seen).width;
  g.fillText(seen, x, 384);
  g.fillStyle = colour;
  g.fillRect(x - 32, 377, 24, 14);

  // The lesson underneath, in the largest type that fits its box.
  const box = { top: 416, height: 140, width: W - 112 };
  let size = 28;
  let lines: string[] = [];
  for (; size >= 18; size -= 2) {
    g.font = `500 ${size}px ${fontFamily()}`;
    lines = wrap(g, screen.lesson, box.width);
    if (lines.length * size * 1.25 <= box.height) break;
  }
  size = Math.max(size, 18);
  g.fillStyle = "#e7e5fb";
  g.textBaseline = "top";
  lines.slice(0, Math.floor(box.height / (size * 1.25))).forEach((line, i) => g.fillText(line, 56, box.top + i * size * 1.25));
}

/**
 * A brass plate's engraving (« 1 dé », « 2 dés », « Lancer la bille »), `width` × 128 (256 by default, for a plate twice
 * as wide as it is deep), read from the visitor's side.
 */
export function plateTexture(label: string, width = 256): THREE.CanvasTexture {
  const { element, g } = canvas(width, 128);
  const brass = g.createLinearGradient(0, 0, 0, 128);
  brass.addColorStop(0, "#f0c95a");
  brass.addColorStop(1, "#c08a24");
  g.fillStyle = brass;
  g.fillRect(0, 0, width, 128);
  g.strokeStyle = "#7a4e0e";
  g.lineWidth = 8;
  g.strokeRect(6, 6, width - 12, 116);
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = "#2a1405"; // dark brown on brass: well above 4.5:1
  fit(g, label, 800, 64, 32, width - 36);
  g.fillText(label, width / 2, 68);
  return finish(element);
}

/** A chip's face (« ×1 », « ×10 », « ×100 »), 256 × 256: its colour, the white notches of a casino chip, its label. */
export function chipTexture(label: string, colour: string): THREE.CanvasTexture {
  const { element, g } = canvas(256, 256);
  g.fillStyle = colour;
  g.beginPath();
  g.arc(128, 128, 128, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = "#ffffff";
  g.lineWidth = 18;
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    g.beginPath();
    g.arc(128, 128, 112, a, a + 0.28);
    g.stroke();
  }
  g.lineWidth = 4;
  g.beginPath();
  g.arc(128, 128, 88, 0, Math.PI * 2);
  g.stroke();
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = "#ffffff";
  fit(g, label, 800, 72, 36, 150);
  g.fillText(label, 128, 132);
  return finish(element);
}

/** The French label of a chip: « ×10 ». */
export const chipLabel = (times: number) => `×${times}`;
/** The French label of a plate: « 1 dé », « 2 dés ». */
export const plateLabel = (dice: 1 | 2) => (dice === 1 ? `1${NB}dé` : `2${NB}dés`);

const ROULETTE_SCREEN_PX = { w: 1024, h: 576 };

/**
 * The roulette table's screen, 1024 × 576 (shown on a plane of 1.6 × 0.9 m): the title, the period and its nature, in
 * large type the number of cards (before) or the card won (after), then its lines (odds and stake, or year, room, rarity
 * and gain), and the « SCÉNARIO FICTIF » stamp for 2027–2046.
 */
export function rouletteScreenTexture(screen: RouletteScreen, colour: string): THREE.CanvasTexture {
  const W = ROULETTE_SCREEN_PX.w;
  const H = ROULETTE_SCREEN_PX.h;
  const { element, g } = canvas(W, H);
  g.fillStyle = "rgba(8,12,30,0.9)";
  g.fillRect(0, 0, W, H);
  g.strokeStyle = colour;
  g.lineWidth = 8;
  g.strokeRect(12, 12, W - 24, H - 24);

  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = colour;
  g.font = `800 40px ${fontFamily()}`;
  g.fillText(screen.title, W / 2, 56);
  g.fillStyle = MIST;
  fit(g, screen.heading, 600, 30, 20, 920);
  g.fillText(screen.heading, W / 2, 106);

  // The big line: wrapped on two lines at most (a card's title can be long), in the largest type that fits. Two lines
  // take 56 px type at most, so that the second ends above the lines underneath (box.top).
  let size = 72;
  let big: string[] = [];
  for (; size >= 40; size -= 4) {
    g.font = `800 ${size}px ${fontFamily()}`;
    big = wrap(g, screen.big, 900);
    if (big.length === 1 || (big.length === 2 && size <= 56)) break;
  }
  big = big.slice(0, 2);
  g.shadowColor = colour;
  g.shadowBlur = 20;
  g.fillStyle = "#ffffff";
  const bigTop = big.length === 1 ? 182 : 152;
  big.forEach((line, i) => g.fillText(line, W / 2, bigTop + i * size * 1.1));
  g.shadowBlur = 0;

  // The lines underneath, each wrapped, in the largest type that fits the box (and room for the stamp).
  const box = { top: 262, bottom: screen.fictional ? 470 : 540, width: 900 };
  let lineSize = 38;
  let rows: string[] = [];
  for (; lineSize >= 20; lineSize -= 2) {
    g.font = `500 ${lineSize}px ${fontFamily()}`;
    rows = screen.lines.flatMap((line) => wrap(g, line, box.width));
    if (rows.length * lineSize * 1.35 <= box.bottom - box.top) break;
  }
  lineSize = Math.max(lineSize, 20);
  const step = lineSize * 1.35;
  g.fillStyle = "#e7e5fb";
  rows.slice(0, Math.floor((box.bottom - box.top) / step)).forEach((row, i) => g.fillText(row, W / 2, box.top + step / 2 + i * step));
  if (screen.fictional) stamp(g, W / 2, 512, 420, -0.04);
  return finish(element);
}

/** The glow round a zone of the roulette's felt when it is pointed at, focused or chosen: a soft white frame on nothing, tinted by its material. */
export function zoneFrameTexture(): THREE.CanvasTexture {
  const { element, g } = canvas(256, 640);
  g.shadowColor = "#ffffff";
  g.shadowBlur = 18;
  g.strokeStyle = "#ffffff";
  g.lineWidth = 12;
  g.strokeRect(14, 14, 228, 612);
  g.shadowBlur = 0;
  g.fillStyle = "rgba(255,255,255,0.10)";
  g.fillRect(20, 20, 216, 600);
  return finish(element);
}

// ─── The slot machine « Jackpot Souvenir » ──────────────────────────────────────────────────────────────────────

/** Each reel's colour: its word on the front panel and its entries round the drum (on REEL_STRIP_FILL: above 4.5:1). */
export const REEL_COLOURS: Readonly<Record<ReelId, string>> = Object.freeze({ room: "#67e8f9", year: "#fcd34d", impact: "#f0abfc" });
/** The drums' ground: a deep night blue, as the casino's screens. */
export const REEL_STRIP_FILL = "#0b1026";
/** One slot of a strip, in canvas pixels: 2.5 times as wide as high, as a slot on the drums (about 0.146 × 0.058 m). */
export const REEL_SLOT_PX = { w: 320, h: 128 } as const;
/**
 * The part of each drum its window shows, across (u, 0 at the drum's left end): the windows are narrower than the
 * drums and not centred on them (casino-jackpot-table.test.ts checks these against the model's sizes). Each entry is
 * written inside it.
 */
export const REEL_WINDOW_U: Readonly<Record<ReelId, readonly [number, number]>> = Object.freeze({ room: [0.12, 1], year: [0.045, 0.975], impact: [0, 0.88] });
/** The blurred strip is drawn at half the size: blurred, it needs no detail. */
const BLUR_SCALE = 0.5;
const SLOT_GOLD = "#f5d27a";

/**
 * The canvas rows of `slot` on a strip `height` pixels tall: slot 0 at the bottom, the next ones upwards. Round the drum
 * the slots follow each other upwards from the payline (slot k is k slots above slot 0), and a CanvasTexture (flipY)
 * puts the canvas's bottom row at the strip's start: the canvas is read upright on the drum's front.
 */
export function reelSlotRows(slot: number, height: number): { top: number; height: number } {
  const step = height / REEL_SLOTS;
  return { top: height - (slot + 1) * step, height: step };
}

/** One entry of a reel, centred in its slot `top`…`top + h` of a canvas `w` wide: one line, or two for the impact reel. */
function drawReelEntry(g: CanvasRenderingContext2D, reel: ReelId, value: string, top: number, w: number, h: number): void {
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = REEL_COLOURS[reel];
  const middle = top + h / 2;
  const [u0, u1] = REEL_WINDOW_U[reel];
  const centre = ((u0 + u1) / 2) * w;
  const width = (u1 - u0) * w * 0.92;
  if (reel === "impact") {
    // The impact line: the largest type at which it takes two lines at most (never cut, at worst very small).
    let size = Math.round(h * 0.4);
    let lines: string[] = [];
    for (; size >= 10; size -= 1) {
      g.font = `600 ${size}px ${fontFamily()}`;
      lines = wrap(g, value, width);
      if (lines.length <= 2 && lines.every((line) => g.measureText(line).width <= width)) break;
    }
    const step = size * 1.12;
    lines.slice(0, 2).forEach((line, i) => g.fillText(line, centre, middle + (i - (Math.min(lines.length, 2) - 1) / 2) * step));
    return;
  }
  const start = Math.round(h * (reel === "year" ? 0.66 : 0.44));
  const size = fit(g, value, 800, start, 10, width);
  g.font = `800 ${size}px ${fontFamily()}`;
  g.fillText(value, centre, middle + size * 0.04);
}

/** A slot's ground: the night blue, a little lighter in its middle, with a thin line where it meets the next one. */
function drawReelGround(g: CanvasRenderingContext2D, top: number, w: number, h: number): void {
  const shade = g.createLinearGradient(0, top, 0, top + h);
  shade.addColorStop(0, REEL_STRIP_FILL);
  shade.addColorStop(0.5, "#151c3d");
  shade.addColorStop(1, REEL_STRIP_FILL);
  g.fillStyle = shade;
  g.fillRect(0, top, w, h);
  g.fillStyle = "rgba(245,210,122,0.35)";
  g.fillRect(0, top, w, Math.max(1, h * 0.02));
}

/**
 * The strip round one reel's drum: REEL_SLOTS entries, slot k at reelSlotRows(k), each in the reel's colour. `blur`:
 * the strip shown while the reel turns fast, smeared along its length, drawn at half the size.
 */
export function reelStripTexture(entries: readonly string[], blur: boolean, reel: ReelId): THREE.CanvasTexture {
  const scale = blur ? BLUR_SCALE : 1;
  const w = Math.round(REEL_SLOT_PX.w * scale);
  const h = Math.round(REEL_SLOT_PX.h * scale);
  const H = h * REEL_SLOTS;
  const { element, g } = canvas(w, H);
  if (!blur) {
    entries.forEach((value, slot) => repaintEntry(g, reel, slot, value, w, H));
    return finish(element);
  }
  for (let slot = 0; slot < REEL_SLOTS; slot += 1) drawReelGround(g, reelSlotRows(slot, H).top, w, h);
  // Each entry drawn many times, faint, along the strip (and across its seam): the trail of a reel turning fast.
  const copies = 9;
  g.globalAlpha = 0.2;
  entries.forEach((value, slot) => {
    const { top } = reelSlotRows(slot, H);
    for (let k = 0; k < copies; k += 1) {
      const shift = (k / (copies - 1) - 0.5) * h * 1.4;
      for (const wrapAround of [-H, 0, H]) drawReelEntry(g, reel, value, top + shift + wrapAround, w, h);
    }
  });
  g.globalAlpha = 1;
  return finish(element);
}

function repaintEntry(g: CanvasRenderingContext2D, reel: ReelId, slot: number, value: string, w: number, H: number): void {
  const { top, height } = reelSlotRows(slot, H);
  g.save();
  g.beginPath();
  g.rect(0, top, w, height);
  g.clip();
  drawReelGround(g, top, w, height);
  drawReelEntry(g, reel, value, top, w, height);
  g.restore();
}

/** Paints `value` on one slot of a sharp strip (reelStripTexture with blur false), and has it uploaded again. */
export function repaintReelEntry(texture: THREE.CanvasTexture, reel: ReelId, slot: number, value: string): void {
  const element = texture.image as HTMLCanvasElement;
  const g = element.getContext("2d");
  if (!g) throw new Error("Canvas 2D indisponible");
  repaintEntry(g, reel, slot, value, element.width, element.height);
  texture.needsUpdate = true;
}

/** An eight-pointed star of the zellige (two squares turned 45° from each other), at x, y, `r` across its points. */
function star(g: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  g.beginPath();
  for (let k = 0; k < 16; k += 1) {
    const a = (k / 16) * Math.PI * 2 - Math.PI / 2;
    const d = k % 2 === 0 ? r : r * 0.62;
    if (k === 0) g.moveTo(x + d * Math.cos(a), y + d * Math.sin(a));
    else g.lineTo(x + d * Math.cos(a), y + d * Math.sin(a));
  }
  g.closePath();
  g.fill();
}

/** The machine's night-blue ground, a little lighter in the middle, framed in gold. */
function machineGround(g: CanvasRenderingContext2D, w: number, h: number, frame: number): void {
  const ground = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) * 0.7);
  ground.addColorStop(0, "#2a1d5c");
  ground.addColorStop(1, "#0b1026");
  g.fillStyle = ground;
  g.fillRect(0, 0, w, h);
  g.strokeStyle = SLOT_GOLD;
  g.lineWidth = frame;
  g.strokeRect(frame, frame, w - 2 * frame, h - 2 * frame);
}

/**
 * The sign at the top of the machine (`slot-sign`, 0.612 × 0.470 m), 768 × 590: « Jackpot Souvenir » in gold on the
 * night blue, inside a ring of bulbs. Drawn upright: a CanvasTexture's flipY matches the model's uvs.
 */
export function slotSignTexture(): THREE.CanvasTexture {
  const W = 768;
  const H = 590;
  const { element, g } = canvas(W, H);
  machineGround(g, W, H, 10);
  // The bulbs round the edge.
  g.fillStyle = "#fff3c4";
  g.shadowColor = "#fbbf24";
  g.shadowBlur = 12;
  const inset = 34;
  for (let x = inset; x <= W - inset; x += (W - 2 * inset) / 14) {
    for (const y of [inset, H - inset]) {
      g.beginPath();
      g.arc(x, y, 8, 0, Math.PI * 2);
      g.fill();
    }
  }
  for (let y = inset + (H - 2 * inset) / 10; y < H - inset - 1; y += (H - 2 * inset) / 10) {
    for (const x of [inset, W - inset]) {
      g.beginPath();
      g.arc(x, y, 8, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.shadowBlur = 0;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.shadowColor = "#f59e0b";
  g.shadowBlur = 26;
  g.fillStyle = SLOT_GOLD;
  g.font = `900 ${fit(g, "Jackpot", 900, 168, 80, W - 160)}px ${fontFamily()}`;
  g.fillText("Jackpot", W / 2, 236);
  g.fillStyle = "#ffffff";
  g.font = `800 ${fit(g, "Souvenir", 800, 104, 60, W - 180)}px ${fontFamily()}`;
  g.fillText("Souvenir", W / 2, 380);
  g.shadowBlur = 0;
  g.fillStyle = SLOT_GOLD;
  for (const x of [150, W / 2, W - 150]) star(g, x, 478, 18);
  return finish(element);
}

/** The reel windows on the front panel, as shares of its canvas from the top left (casino-models-report.md). */
export const SLOT_WINDOWS = {
  x: [
    [0.164, 0.357],
    [0.393, 0.604],
    [0.639, 0.84],
  ],
  y: [0.158, 0.734],
  payline: 0.42,
} as const;
const FRONT_PX = { w: 1024, h: 604 };

/**
 * The front panel round the reels (`slot-front`, 0.654 × 0.386 m), 1024 × 604: the three windows cut out (fully
 * transparent: the material must be transparent), the payline between them with an arrow at each end, and each reel's
 * name under its window in its colour, reading « Salle · Année · Impact ». Under the windows, not above: the band above
 * them hides behind the sign's chrome frame from a standing visitor's eyes.
 */
export function slotFrontTexture(): THREE.CanvasTexture {
  const { w: W, h: H } = FRONT_PX;
  const { element, g } = canvas(W, H);
  machineGround(g, W, H, 8);
  const top = SLOT_WINDOWS.y[0] * H;
  const bottom = SLOT_WINDOWS.y[1] * H;
  const names: [ReelId, string][] = [
    ["room", "Salle"],
    ["year", "Année"],
    ["impact", "Impact"],
  ];
  g.textAlign = "center";
  g.textBaseline = "middle";
  SLOT_WINDOWS.x.forEach(([x0, x1], i) => {
    const [reel, name] = names[i];
    g.fillStyle = REEL_COLOURS[reel];
    g.font = `800 ${fit(g, name, 800, 52, 28, (x1 - x0) * W - 12)}px ${fontFamily()}`;
    g.fillText(name, ((x0 + x1) / 2) * W, (bottom + H) / 2 - 4);
    // The window's gold frame, just outside its edge.
    g.strokeStyle = SLOT_GOLD;
    g.lineWidth = 6;
    g.strokeRect(x0 * W - 4, top - 4, (x1 - x0) * W + 8, bottom - top + 8);
  });
  // The dots between the names.
  g.fillStyle = "#cecbf6";
  g.font = `800 52px ${fontFamily()}`;
  for (let i = 0; i < 2; i += 1) g.fillText("·", ((SLOT_WINDOWS.x[i][1] + SLOT_WINDOWS.x[i + 1][0]) / 2) * W, (bottom + H) / 2 - 4);
  // Stars along the band above the windows.
  g.fillStyle = SLOT_GOLD;
  for (let k = 0; k < 9; k += 1) star(g, W * (0.14 + k * 0.09), top / 2 + 4, 12);
  // The windows themselves: nothing, so that the drums show through.
  for (const [x0, x1] of SLOT_WINDOWS.x) g.clearRect(x0 * W, top, (x1 - x0) * W, bottom - top);
  // The payline: a red line between the windows (never across a value), arrows at both ends.
  const y = SLOT_WINDOWS.payline * H;
  g.fillStyle = "rgba(244,63,94,0.9)";
  for (let i = 0; i < 2; i += 1) g.fillRect(SLOT_WINDOWS.x[i][1] * W + 4, y - 3, (SLOT_WINDOWS.x[i + 1][0] - SLOT_WINDOWS.x[i][1]) * W - 8, 6);
  for (const side of [-1, 1]) {
    const x = side < 0 ? SLOT_WINDOWS.x[0][0] * W - 14 : SLOT_WINDOWS.x[2][1] * W + 14;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + side * 34, y - 20);
    g.lineTo(x + side * 34, y + 20);
    g.closePath();
    g.fill();
  }
  return finish(element);
}

/**
 * The panel under the buttons (`slot-lower`, 0.674 × 0.163 m, its uvs inside 0.016–0.984 × 0.012–0.988), 1024 × 248:
 * the odds (« 1 chance sur 5 ») and « Jetons virtuels : aucun argent réel », as on the machine's screen before a pull.
 */
export function slotLowerTexture(): THREE.CanvasTexture {
  const W = 1024;
  const H = 248;
  const { element, g } = canvas(W, H);
  machineGround(g, W, H, 12);
  const before = jackpotScreen({ cards: [], roomName: () => "", result: null });
  const money = before.lines.find((line) => line.startsWith("Jetons")) ?? "";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = SLOT_GOLD;
  g.shadowColor = "#f59e0b";
  g.shadowBlur = 14;
  g.font = `900 ${fit(g, before.big, 900, 84, 40, W - 120)}px ${fontFamily()}`;
  g.fillText(before.big, W / 2, 88);
  g.shadowBlur = 0;
  g.fillStyle = "#e7e5fb";
  g.font = `600 ${fit(g, money, 600, 46, 24, W - 120)}px ${fontFamily()}`;
  g.fillText(money, W / 2, 176);
  return finish(element);
}

const JACKPOT_SCREEN_PX = { w: 1024, h: 576 };

/** The legendary card on the machine's screen: gold, in a gold halo, its title, its year and room, and « imaginé » for a souvenir du futur. */
function legendaryCard(g: CanvasRenderingContext2D, card: NonNullable<JackpotScreen["card"]>, x: number, y: number, w: number, h: number): void {
  const halo = g.createRadialGradient(x, y, w * 0.3, x, y, w * 1.05);
  halo.addColorStop(0, "rgba(251,191,36,0.75)");
  halo.addColorStop(1, "rgba(251,191,36,0)");
  g.fillStyle = halo;
  g.fillRect(x - w * 1.1, y - h * 0.9, w * 2.2, h * 1.8);
  const gold = g.createLinearGradient(x - w / 2, y - h / 2, x + w / 2, y + h / 2);
  gold.addColorStop(0, "#fde68a");
  gold.addColorStop(0.5, "#f5c542");
  gold.addColorStop(1, "#d99a1e");
  g.shadowColor = "#fbbf24";
  g.shadowBlur = 30;
  g.fillStyle = gold;
  g.beginPath();
  g.roundRect(x - w / 2, y - h / 2, w, h, 18);
  g.fill();
  g.shadowBlur = 0;
  g.strokeStyle = "#7a4e0e";
  g.lineWidth = 5;
  g.beginPath();
  g.roundRect(x - w / 2 + 12, y - h / 2 + 12, w - 24, h - 24, 12);
  g.stroke();
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = "#2a1405"; // dark brown on gold: well above 4.5:1
  g.font = `800 22px ${fontFamily()}`;
  g.fillText("ÉDITION LÉGENDAIRE", x, y - h / 2 + 46);
  let size = 36;
  let lines: string[] = [];
  for (; size >= 18; size -= 2) {
    g.font = `800 ${size}px ${fontFamily()}`;
    lines = wrap(g, card.title, w - 48);
    if (lines.length * size * 1.15 <= h * 0.46) break;
  }
  const step = size * 1.15;
  const first = y - 6 - ((lines.length - 1) * step) / 2;
  lines.forEach((line, i) => g.fillText(line, x, first + i * step));
  g.font = `700 ${fit(g, `${card.year} · ${card.roomName}`, 700, 26, 16, w - 40)}px ${fontFamily()}`;
  g.fillText(`${card.year} · ${card.roomName}`, x, y + h / 2 - (card.futur ? 78 : 46));
  if (card.futur) {
    g.font = `600 ${fit(g, "Souvenir du futur — imaginé", 600, 20, 12, w - 40)}px ${fontFamily()}`;
    g.fillText("Souvenir du futur — imaginé", x, y + h / 2 - 42);
  }
}

/**
 * The slot machine's screen, 1024 × 576 (shown on a plane of 1.0 × 0.564 in the machine's frame, JACKPOT_SCREEN_AT): the title, the heading (the reels' names, or
 * what the pull did), in large type the odds or the reels' values (or the card won), then its lines (the stake, the
 * explanation, the gain). With a card won, the text takes the left and the card stands on the right, gold in its halo.
 */
export function jackpotScreenTexture(screen: JackpotScreen, colour: string): THREE.CanvasTexture {
  const W = JACKPOT_SCREEN_PX.w;
  const H = JACKPOT_SCREEN_PX.h;
  const { element, g } = canvas(W, H);
  g.fillStyle = "rgba(8,12,30,0.92)";
  g.fillRect(0, 0, W, H);
  g.strokeStyle = colour;
  g.lineWidth = 8;
  g.strokeRect(12, 12, W - 24, H - 24);
  const card = screen.card;
  // The text's column: the whole width, or the left part beside the card.
  const column = card ? { x: 330, width: 560 } : { x: W / 2, width: 900 };
  if (card) legendaryCard(g, card, 800, 300, 270, 380);

  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = colour;
  g.font = `800 ${fit(g, screen.title, 800, 40, 24, column.width)}px ${fontFamily()}`;
  g.fillText(screen.title, column.x, 56);
  g.fillStyle = MIST;
  g.font = `600 ${fit(g, screen.heading, 600, 32, 20, column.width)}px ${fontFamily()}`;
  g.fillText(screen.heading, column.x, 106);

  // The big line: two lines at most (the reels' values or a card's title can be long), in the largest type that fits.
  let size = 72;
  let big: string[] = [];
  for (; size >= 28; size -= 4) {
    g.font = `800 ${size}px ${fontFamily()}`;
    big = wrap(g, screen.big, column.width);
    if (big.length === 1 || (big.length === 2 && size <= 52)) break;
  }
  big = big.slice(0, 2);
  g.shadowColor = colour;
  g.shadowBlur = 20;
  g.fillStyle = "#ffffff";
  const bigTop = big.length === 1 ? 182 : 160;
  big.forEach((line, i) => g.fillText(line, column.x, bigTop + i * size * 1.1));
  g.shadowBlur = 0;

  // The lines underneath, each wrapped, in the largest type that fits the box.
  const box = { top: 256, bottom: 546 };
  let lineSize = 36;
  let rows: string[] = [];
  for (; lineSize >= 16; lineSize -= 2) {
    g.font = `500 ${lineSize}px ${fontFamily()}`;
    rows = screen.lines.flatMap((line) => wrap(g, line, column.width));
    if (rows.length * lineSize * 1.3 <= box.bottom - box.top) break;
  }
  lineSize = Math.max(lineSize, 16);
  const step = lineSize * 1.3;
  g.fillStyle = "#e7e5fb";
  rows.slice(0, Math.floor((box.bottom - box.top) / step)).forEach((row, i) => g.fillText(row, column.x, box.top + step / 2 + i * step));
  return finish(element);
}
