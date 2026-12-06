// The canvases of the casino's tables played in the room: each table's big screen, redrawn when its state changes
// (never every frame), and the labels of its controls. The words come from _lib/casino-tables.ts, so the room and
// the web pages say the same thing. Drawn with the house helpers of textures.ts.

import type * as THREE from "three";
import { canvas, finish, fontFamily, stamp, wrap } from "./textures";
import type { DiceScreen } from "../_lib/casino-tables";
import type { RouletteScreen } from "../_lib/casino-roulette";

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
