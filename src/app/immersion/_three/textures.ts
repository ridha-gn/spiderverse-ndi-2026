// Textures drawn on a canvas at load time: no image files to download, no
// licences to track. Everything written here is real text from the museum.

import * as THREE from "three";
import { GOLD, badgeLines, type BadgeFace } from "./badge-face";
import { ZELLIGE, starPoints } from "../_lib/zellige";
import type { Surface } from "./soundscape";
import { PERIOD_SHORT, RING, slotAngle, wrapAngle } from "../_lib/casino-roulette";
import { PERIODS, ROULETTE_COST, periodOf, type PeriodId } from "../../(app)/table/_lib/games/roulette";

export const fontFamily = () => getComputedStyle(document.body).fontFamily || "system-ui, sans-serif";

export function canvas(width: number, height: number) {
  const element = document.createElement("canvas");
  element.width = width;
  element.height = height;
  const context = element.getContext("2d");
  if (!context) throw new Error("Canvas 2D indisponible");
  return { element, g: context };
}

export function finish(element: HTMLCanvasElement, colour = true) {
  const texture = new THREE.CanvasTexture(element);
  // Bump maps are data, not colours: they must not be gamma-corrected.
  texture.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function wrap(g: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    const next = line ? `${line} ${word}` : word;
    if (g.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** The small label on a pedestal: year, kind, title. */
export function plaqueTexture(year: number, title: string, kind: "reel" | "futur") {
  const { element, g } = canvas(768, 300);
  const band = kind === "reel" ? "#0f766e" : "#4338ca";
  g.fillStyle = kind === "reel" ? "#f6f7fb" : "#eef0ff";
  g.fillRect(0, 0, 768, 300);
  g.fillStyle = band;
  g.fillRect(0, 0, 16, 300);
  g.textBaseline = "top";
  g.fillStyle = "#14172b";
  g.font = `800 92px ${fontFamily()}`;
  g.fillText(String(year), 44, 16);
  g.fillStyle = band;
  g.font = `700 30px ${fontFamily()}`;
  // A drawn mark instead of an emoji-like symbol: a check for a real fact, a star for a souvenir.
  g.strokeStyle = band;
  g.lineWidth = 6;
  g.lineCap = "round";
  g.lineJoin = "round";
  g.beginPath();
  if (kind === "reel") {
    g.moveTo(48, 132);
    g.lineTo(58, 142);
    g.lineTo(76, 120);
    g.stroke();
  } else {
    g.moveTo(62, 114);
    g.quadraticCurveTo(64, 129, 79, 131);
    g.quadraticCurveTo(64, 133, 62, 148);
    g.quadraticCurveTo(60, 133, 45, 131);
    g.quadraticCurveTo(60, 129, 62, 114);
    g.fill();
  }
  g.fillText(kind === "reel" ? "Fait réel" : "Souvenir du futur — imaginé", 92, 116);
  g.fillStyle = "#14172b";
  g.font = `700 40px ${fontFamily()}`;
  wrap(g, title, 690)
    .slice(0, 2)
    .forEach((line, index) => g.fillText(line, 44, 172 + index * 50));
  return finish(element);
}

/** White lettering for door signs and wall titles (transparent background). */
export function signTexture(title: string, subtitle?: string) {
  const { element, g } = canvas(1024, 320);
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = "#ffffff";
  g.font = `800 120px ${fontFamily()}`;
  let size = 120;
  while (g.measureText(title).width > 980 && size > 50) {
    size -= 6;
    g.font = `800 ${size}px ${fontFamily()}`;
  }
  g.fillText(title, 512, subtitle ? 120 : 160);
  if (subtitle) {
    g.fillStyle = "#cecbf6";
    g.font = `600 52px ${fontFamily()}`;
    // A long subtitle shrinks to fit, like the title, instead of being cut at the edges.
    for (let small = 52; g.measureText(subtitle).width > 980 && small > 30; ) {
      small -= 4;
      g.font = `600 ${small}px ${fontFamily()}`;
    }
    g.fillText(subtitle, 512, 240);
  }
  return finish(element);
}

/**
 * The face of the visitor's badge. Without `face` (a guest): the museum's name, « VISITEUR », the years it
 * covers; a guest face adds their level. With a name (a visitor who checked in at the reception): the name
 * they chose, their visitor ID and their level, on a modern card. Once earned, the gold MVP card. Never a photo.
 */
export function badgeTexture(face?: BadgeFace) {
  if (face?.mvp) return goldBadgeTexture(face);
  if (face?.name && face.code) return personalBadgeTexture(face);
  const { element, g } = canvas(512, 768);
  g.fillStyle = "#f6f7fb";
  g.fillRect(0, 0, 512, 768);
  g.fillStyle = "#4f46e5";
  g.fillRect(0, 0, 512, 232);
  g.fillStyle = "#14172b";
  g.fillRect(196, 26, 120, 24); // the slot the clip goes through
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = "#ffffff";
  g.font = `800 46px ${fontFamily()}`;
  g.fillText("LE MUSÉE", 256, 118);
  g.fillText("QUI S’EFFACE", 256, 176);
  g.fillStyle = "#14172b";
  g.font = `800 88px ${fontFamily()}`;
  g.fillText("VISITEUR", 256, 352);
  g.fillStyle = "#4f46e5";
  g.font = `700 44px ${fontFamily()}`;
  g.fillText("2006 – 2046", 256, 446);
  if (face) {
    // The guest's level, on the same chip as the personal badge's: white on the museum's indigo (6.3:1).
    const { level } = badgeLines(face);
    g.font = `800 34px ${fontFamily()}`;
    const chip = g.measureText(level).width + 56;
    g.fillStyle = "#4f46e5";
    g.beginPath();
    g.roundRect(256 - chip / 2, 492, chip, 64, 32);
    g.fill();
    g.fillStyle = "#ffffff";
    g.fillText(level, 256, 526);
  } else {
    g.fillStyle = "#4b5068";
    g.font = `600 30px ${fontFamily()}`;
    g.fillText("Laissez-passer · toutes les salles", 256, 524);
  }
  // A row of bars, as on any pass: decoration, it encodes nothing.
  g.fillStyle = "#14172b";
  let x = 96;
  for (let i = 0; x < 416; i += 1) {
    const width = 4 + ((i * 7) % 5) * 3;
    g.fillRect(x, 610, width, 86);
    x += width + 5 + ((i * 3) % 4) * 2;
  }
  const texture = finish(element);
  texture.anisotropy = 8;
  return texture;
}

/** The badge of a visitor who checked in: their name, their visitor ID, their level. Dark text on light, ≥ 4.5:1. */
function personalBadgeTexture(face: BadgeFace) {
  const lines = badgeLines(face);
  const { element, g } = canvas(512, 768);
  g.fillStyle = "#f6f7fb";
  g.fillRect(0, 0, 512, 768);
  // The museum's band, then a thin line of the timeline's two colours: real (teal), imagined (violet).
  g.fillStyle = "#14172b";
  g.fillRect(0, 0, 512, 196);
  g.fillStyle = "#2dd4bf";
  g.fillRect(0, 196, 256, 10);
  g.fillStyle = "#8b7cf6";
  g.fillRect(256, 196, 256, 10);
  g.fillStyle = "#f6f7fb";
  g.fillRect(196, 26, 120, 24); // the slot the clip goes through
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = "#ffffff";
  g.font = `800 38px ${fontFamily()}`;
  g.fillText("LE MUSÉE QUI S’EFFACE", 256, 104);
  g.fillStyle = "#cecbf6";
  g.font = `600 28px ${fontFamily()}`;
  g.fillText("Badge visiteur · 2006 – 2046", 256, 150);
  // The name, as large as fits.
  g.fillStyle = "#14172b";
  let size = 84;
  g.font = `800 ${size}px ${fontFamily()}`;
  while (g.measureText(lines.name).width > 448 && size > 40) {
    size -= 4;
    g.font = `800 ${size}px ${fontFamily()}`;
  }
  g.fillText(lines.name, 256, 312);
  // The visitor ID, framed: the visitor copies it from here to come back on another device.
  g.fillStyle = "#4b5068";
  g.font = `600 26px ${fontFamily()}`;
  g.fillText("Numéro de visiteur", 256, 410);
  g.strokeStyle = "#14172b";
  g.lineWidth = 4;
  g.beginPath();
  g.roundRect(70, 436, 372, 76, 14);
  g.stroke();
  g.fillStyle = "#14172b";
  g.font = `800 46px ${fontFamily()}`;
  g.fillText(lines.code ?? "", 256, 476);
  // The level: white on the museum's indigo (6.3:1).
  g.font = `800 34px ${fontFamily()}`;
  const chip = g.measureText(lines.level).width + 56;
  g.fillStyle = "#4f46e5";
  g.beginPath();
  g.roundRect(256 - chip / 2, 552, chip, 64, 32);
  g.fill();
  g.fillStyle = "#ffffff";
  g.fillText(lines.level, 256, 586);
  // A row of bars, as on any pass: decoration, it encodes nothing.
  g.fillStyle = "#14172b";
  let x = 120;
  for (let i = 0; x < 392; i += 1) {
    const width = 3 + ((i * 7) % 5) * 3;
    g.fillRect(x, 662, width, 62);
    x += width + 5 + ((i * 3) % 4) * 2;
  }
  const texture = finish(element);
  texture.anisotropy = 8;
  return texture;
}

/**
 * The gold MVP card, earned in the Archives Oubliées: a gold gradient, the « CARTE MVP » band, the name (or
 * « VISITEUR »), the visitor ID when there is one, the level, and where it was earned. Dark brown ink on gold,
 * gold on dark brown: ≥ 4.5:1 everywhere (GOLD, badge-face.test.ts).
 */
export function goldBadgeTexture(face: BadgeFace) {
  const lines = badgeLines(face);
  const { element, g } = canvas(512, 768);
  const gradient = g.createLinearGradient(0, 0, 512, 768);
  gradient.addColorStop(0, GOLD.light);
  gradient.addColorStop(0.45, GOLD.mid);
  gradient.addColorStop(0.62, GOLD.light);
  gradient.addColorStop(1, GOLD.dark);
  g.fillStyle = gradient;
  g.fillRect(0, 0, 512, 768);
  // A thin inner frame, like an engraved card.
  g.strokeStyle = GOLD.ink;
  g.lineWidth = 3;
  g.beginPath();
  g.roundRect(18, 18, 476, 732, 18);
  g.stroke();
  // The band: gold letters on dark brown.
  g.fillStyle = GOLD.ink;
  g.fillRect(0, 78, 512, 132);
  g.fillRect(196, 26, 120, 24); // the slot the clip goes through
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = GOLD.light;
  g.font = `900 64px ${fontFamily()}`;
  g.fillText(lines.title ?? "CARTE MVP", 256, 132);
  g.font = `600 24px ${fontFamily()}`;
  g.fillText("Le Musée qui s’efface", 256, 182);
  // The name, as large as fits.
  g.fillStyle = GOLD.ink;
  let size = 80;
  g.font = `800 ${size}px ${fontFamily()}`;
  while (g.measureText(lines.name).width > 440 && size > 40) {
    size -= 4;
    g.font = `800 ${size}px ${fontFamily()}`;
  }
  g.fillText(lines.name, 256, 300);
  if (lines.code) {
    g.strokeStyle = GOLD.ink;
    g.lineWidth = 4;
    g.beginPath();
    g.roundRect(70, 362, 372, 72, 14);
    g.stroke();
    g.font = `800 44px ${fontFamily()}`;
    g.fillText(lines.code, 256, 400);
  }
  // The level: gold on dark brown.
  g.font = `800 34px ${fontFamily()}`;
  const chip = g.measureText(lines.level).width + 56;
  g.fillStyle = GOLD.ink;
  g.beginPath();
  g.roundRect(256 - chip / 2, 478, chip, 64, 32);
  g.fill();
  g.fillStyle = GOLD.light;
  g.fillText(lines.level, 256, 512);
  g.fillStyle = GOLD.ink;
  g.font = `700 30px ${fontFamily()}`;
  g.fillText("Archives Oubliées · 2046", 256, 600);
  // A five-pointed star, the card's seal: decoration.
  g.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const r = i % 2 === 0 ? 34 : 14;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    g.lineTo(256 + r * Math.cos(a), 680 + r * Math.sin(a));
  }
  g.closePath();
  g.fill();
  const texture = finish(element);
  texture.anisotropy = 8;
  return texture;
}

/**
 * An access badge of the reception desk (access-badges.ts), as a landscape card: a band in the
 * challenge's colour with its icon, the challenge's name, and an ID number like a real access card.
 */
export function accessBadgeTexture(badge: { name: string; colour: string; icon: "cafe" | "bouclier"; number: string }) {
  const { element, g } = canvas(768, 480);
  g.fillStyle = "#f6f7fb";
  g.fillRect(0, 0, 768, 480);
  g.fillStyle = badge.colour;
  g.fillRect(0, 0, 230, 480);
  g.fillStyle = "#14172b";
  g.fillRect(96, 22, 40, 14); // the slot of the clip
  // The icon, white on the band.
  g.strokeStyle = "#ffffff";
  g.fillStyle = "#ffffff";
  g.lineWidth = 14;
  g.lineJoin = "round";
  g.lineCap = "round";
  g.save();
  g.translate(115, 200);
  if (badge.icon === "cafe") {
    // A cup on its saucer, with steam.
    g.beginPath();
    g.moveTo(-58, -30);
    g.lineTo(-48, 40);
    g.quadraticCurveTo(-44, 58, -24, 58);
    g.lineTo(24, 58);
    g.quadraticCurveTo(44, 58, 48, 40);
    g.lineTo(58, -30);
    g.closePath();
    g.fill();
    g.beginPath();
    g.arc(66, 8, 22, -Math.PI / 2, Math.PI / 2);
    g.stroke();
    g.beginPath();
    g.moveTo(-80, 80);
    g.lineTo(80, 80);
    g.stroke();
    for (const x of [-24, 6, 36]) {
      g.beginPath();
      g.moveTo(x, -50);
      g.bezierCurveTo(x - 16, -66, x + 16, -84, x, -100);
      g.stroke();
    }
  } else {
    // A shield with a tick.
    g.beginPath();
    g.moveTo(0, -92);
    g.lineTo(72, -64);
    g.lineTo(66, 10);
    g.quadraticCurveTo(56, 62, 0, 92);
    g.quadraticCurveTo(-56, 62, -66, 10);
    g.lineTo(-72, -64);
    g.closePath();
    g.stroke();
    g.beginPath();
    g.moveTo(-30, 0);
    g.lineTo(-6, 26);
    g.lineTo(36, -26);
    g.stroke();
  }
  g.restore();
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = "#ffffff";
  g.font = `800 30px ${fontFamily()}`;
  g.fillText("ACCÈS DÉFI", 115, 372);
  g.font = `600 22px ${fontFamily()}`;
  g.fillText("Nuit de l’Info", 115, 410);
  // The challenge's name, as large as it fits.
  g.textAlign = "left";
  g.textBaseline = "alphabetic";
  g.fillStyle = "#14172b";
  let size = 60;
  let lines: string[] = [];
  for (; size >= 34; size -= 4) {
    g.font = `800 ${size}px ${fontFamily()}`;
    lines = wrap(g, badge.name, 490);
    if (lines.length * size * 1.12 <= 250) break;
  }
  lines.forEach((line, i) => g.fillText(line, 258, 90 + size + i * size * 1.12));
  g.fillStyle = "#4b5068";
  g.font = `700 32px ${fontFamily()}`;
  g.fillText(badge.number, 258, 400);
  g.fillStyle = badge.colour;
  g.fillRect(258, 424, 300, 10);
  const texture = finish(element);
  texture.anisotropy = 8;
  return texture;
}

/** Soft round glow, used for pools of light on the floor. */
export function glowTexture(color = "255,244,224") {
  const { element, g } = canvas(256, 256);
  const gradient = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  gradient.addColorStop(0, `rgba(${color},1)`);
  gradient.addColorStop(0.45, `rgba(${color},0.35)`);
  gradient.addColorStop(1, `rgba(${color},0)`);
  g.fillStyle = gradient;
  g.fillRect(0, 0, 256, 256);
  return finish(element);
}

/**
 * What a flashlight throws on a wall: a bright heart, a softer pool around it, the faint
 * rings left by the reflector, and nothing beyond the edge of the cone.
 */
export function beamTexture() {
  const { element, g } = canvas(256, 256);
  g.fillStyle = "#000";
  g.fillRect(0, 0, 256, 256);
  const pool = g.createRadialGradient(128, 128, 0, 128, 128, 126);
  pool.addColorStop(0, "rgba(255,255,255,1)");
  pool.addColorStop(0.22, "rgba(255,255,255,0.92)");
  pool.addColorStop(0.36, "rgba(255,255,255,0.5)");
  pool.addColorStop(0.7, "rgba(255,255,255,0.3)");
  pool.addColorStop(0.9, "rgba(255,255,255,0.14)");
  pool.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = pool;
  g.fillRect(0, 0, 256, 256);
  // The reflector's rings: barely there, but a perfectly smooth pool looks like a stage light.
  for (const [radius, strength] of [[52, 0.07], [84, 0.05], [108, 0.06]] as const) {
    g.strokeStyle = `rgba(255,255,255,${strength})`;
    g.lineWidth = 5;
    g.beginPath();
    g.arc(128, 128, radius, 0, Math.PI * 2);
    g.stroke();
  }
  return finish(element);
}

/** The diamond pattern cut into a flashlight's handle so that it does not slip (a relief, not a colour). */
export function knurlTexture() {
  const { element, g } = canvas(32, 32);
  g.fillStyle = "#808080";
  g.fillRect(0, 0, 32, 32);
  g.strokeStyle = "#1c1c1c";
  g.lineWidth = 5;
  g.beginPath();
  for (const [x0, y0, x1, y1] of [[-8, 16, 16, -8], [-8, 48, 48, -8], [16, 40, 40, 16], [-8, -16 + 32, 24, 40], [-8, -8, 40, 40], [8, -8, 40, 24]]) {
    g.moveTo(x0, y0);
    g.lineTo(x1, y1);
  }
  g.stroke();
  return finish(element, false);
}

/** The relief of a fabric: a fine weave (a glove, a sleeve) or, `ribbed`, the vertical ribs of a knitted cuff. */
export function weaveTexture(ribbed = false) {
  const { element, g } = canvas(16, 16);
  g.fillStyle = "#909090";
  g.fillRect(0, 0, 16, 16);
  if (ribbed) {
    g.fillStyle = "#303030";
    g.fillRect(0, 0, 6, 16);
  } else {
    g.fillStyle = "#585858";
    g.fillRect(0, 0, 8, 2);
    g.fillRect(8, 8, 8, 2);
    g.fillRect(3, 2, 2, 6);
    g.fillRect(11, 10, 2, 6);
  }
  return finish(element, false);
}

/** What you see at the end of a doorway: light coming from the room beyond. */
export function portalTexture(open: boolean, tint = "#6b74e8") {
  const { element, g } = canvas(256, 512);
  const gradient = g.createLinearGradient(0, 0, 0, 512);
  if (open) {
    gradient.addColorStop(0, "#12142e");
    gradient.addColorStop(0.55, tint);
    gradient.addColorStop(1, "#f1f3ff");
  } else {
    gradient.addColorStop(0, "#090a12");
    gradient.addColorStop(1, "#1a1c2e");
  }
  g.fillStyle = gradient;
  g.fillRect(0, 0, 256, 512);
  return finish(element);
}

/**
 * The compass rose inlaid in the floor around the podium: a brass ring with ticks,
 * and sixteen points. Drawn on a square; the middle (under the podium) stays empty.
 */
export function compassTexture() {
  const size = 1024;
  const { element, g } = canvas(size, size);
  const c = size / 2;
  g.translate(c, c);
  g.strokeStyle = "rgba(214,182,112,0.75)";
  for (const [radius, width] of [[0.98, 6], [0.9, 3], [0.62, 3]] as const) {
    g.lineWidth = width;
    g.beginPath();
    g.arc(0, 0, radius * c, 0, Math.PI * 2);
    g.stroke();
  }
  // Ticks between the two outer rings: long every 45°, short every 5°.
  for (let i = 0; i < 72; i += 1) {
    const a = (i / 72) * Math.PI * 2;
    const long = i % 9 === 0;
    g.lineWidth = long ? 5 : 2;
    g.beginPath();
    g.moveTo(Math.cos(a) * 0.9 * c, Math.sin(a) * 0.9 * c);
    g.lineTo(Math.cos(a) * (long ? 0.8 : 0.86) * c, Math.sin(a) * (long ? 0.8 : 0.86) * c);
    g.stroke();
  }
  // Sixteen points between the inner and the outer ring, the cardinal ones longest.
  for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * Math.PI * 2;
    const reach = i % 4 === 0 ? 0.98 : i % 2 === 0 ? 0.88 : 0.78;
    const half = (Math.PI * 2) / 64;
    g.beginPath();
    g.moveTo(Math.cos(a - half) * 0.62 * c, Math.sin(a - half) * 0.62 * c);
    g.lineTo(Math.cos(a) * reach * c, Math.sin(a) * reach * c);
    g.lineTo(Math.cos(a + half) * 0.62 * c, Math.sin(a + half) * 0.62 * c);
    g.closePath();
    g.fillStyle = i % 2 === 0 ? "rgba(214,182,112,0.55)" : "rgba(206,203,246,0.22)";
    g.fill();
  }
  return finish(element);
}

/** A tall banner in a room's colour: soft folds, a gold border and emblem, a swallowtail at the bottom. */
export function bannerTexture(tint: string) {
  const { element, g } = canvas(256, 640);
  const tail = 560;
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(256, 0);
  g.lineTo(256, 640);
  g.lineTo(128, tail);
  g.lineTo(0, 640);
  g.closePath();
  g.fillStyle = tint;
  g.fill();
  g.save();
  g.clip();
  // Folds: soft vertical shading, as if the cloth hung from a rod.
  for (let x = 0; x < 256; x += 2) {
    const fold = Math.sin((x / 256) * Math.PI * 4);
    g.fillStyle = fold > 0 ? `rgba(255,255,255,${fold * 0.08})` : `rgba(0,0,0,${-fold * 0.22})`;
    g.fillRect(x, 0, 2, 640);
  }
  g.strokeStyle = "rgba(232,201,128,0.9)";
  g.lineWidth = 8;
  g.strokeRect(18, 18, 220, 520);
  g.beginPath();
  g.arc(128, 250, 58, 0, Math.PI * 2);
  g.lineWidth = 6;
  g.stroke();
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    g.beginPath();
    g.moveTo(128 + Math.cos(a) * 20, 250 + Math.sin(a) * 20);
    g.lineTo(128 + Math.cos(a) * 46, 250 + Math.sin(a) * 46);
    g.stroke();
  }
  g.restore();
  return finish(element);
}

/** The rotunda's stone floor: rings, and an inlaid line pointing to each door. */
export function floorTexture(doorAngles: number[]) {
  const size = 1024;
  const { element, g } = canvas(size, size);
  g.fillStyle = "#171928";
  g.fillRect(0, 0, size, size);
  for (let i = 0; i < 2600; i += 1) {
    g.fillStyle = `rgba(255,255,255,${Math.random() * 0.035})`;
    g.fillRect(Math.random() * size, Math.random() * size, 2, 2);
  }
  const c = size / 2;
  g.strokeStyle = "rgba(206,203,246,0.16)";
  for (const radius of [0.2, 0.42, 0.66, 0.9]) {
    g.lineWidth = radius === 0.9 ? 6 : 3;
    g.beginPath();
    g.arc(c, c, radius * c, 0, Math.PI * 2);
    g.stroke();
  }
  g.strokeStyle = "rgba(201,164,92,0.5)";
  g.lineWidth = 5;
  for (const angle of doorAngles) {
    // Canvas x and y map to world x and z, so the door angles can be used as they are.
    g.beginPath();
    g.moveTo(c + Math.cos(angle) * 0.2 * c, c + Math.sin(angle) * 0.2 * c);
    g.lineTo(c + Math.cos(angle) * 0.9 * c, c + Math.sin(angle) * 0.9 * c);
    g.stroke();
  }
  return finish(element);
}

// ---------------------------------------------------------------------------
// Surfaces for the exhibit models
// ---------------------------------------------------------------------------

const rand = (min: number, max: number) => min + Math.random() * (max - min);

/** The middle grey of the floor textures, and how much brighter the floor's colour must be to make up for it. */
const FLOOR_GREY = 140;
export const FLOOR_GAIN = 1 / Math.pow(FLOOR_GREY / 255, 2.2);

/**
 * The floor of a themed room, in shades of grey that the room's own colour tints:
 * stone slabs, wooden boards or riveted metal plates. What you see is what you
 * hear: the footsteps use the same surface. One tile covers two metres.
 * The greys sit around the middle (see FLOOR_GREY), so that joints can be darker
 * and grain, mortar and rivets lighter than the floor itself.
 */
export function surfaceTexture(surface: Exclude<Surface, "marble">, width: number, depth: number) {
  const size = 256;
  const { element, g } = canvas(size, size);
  const grey = (value: number) => `rgb(${value},${value},${value})`;
  const around = (spread: number) => grey(Math.round(FLOOR_GREY + rand(-spread, spread)));
  g.fillStyle = grey(FLOOR_GREY);
  g.fillRect(0, 0, size, size);
  if (surface === "wood") {
    // Four boards across, with staggered ends and a little grain.
    for (let board = 0; board < 4; board += 1) {
      const x = board * 64;
      const cut = board % 2 === 0 ? 96 : 208;
      for (const [from, to] of [[0, cut], [cut, size]]) {
        g.fillStyle = around(26);
        g.fillRect(x, from, 64, to - from);
      }
      for (let line = 0; line < 6; line += 1) {
        g.strokeStyle = line % 2 ? "rgba(255,255,255,0.14)" : "rgba(0,0,0,0.16)";
        const lx = x + rand(6, 58);
        g.beginPath();
        g.moveTo(lx, 0);
        g.lineTo(lx + rand(-3, 3), size);
        g.stroke();
      }
      g.fillStyle = "rgba(0,0,0,0.7)";
      g.fillRect(x, 0, 2, size);
      g.fillRect(x, cut, 64, 2);
    }
  } else if (surface === "stone") {
    // Two rows of slabs laid like bricks, each a slightly different grey.
    for (let row = 0; row < 2; row += 1) {
      for (let column = -1; column < 2; column += 1) {
        const x = column * 128 + (row === 1 ? 64 : 0);
        g.fillStyle = around(30);
        g.fillRect(x, row * 128, 128, 128);
        g.strokeStyle = "rgba(255,255,255,0.4)"; // pale mortar
        g.lineWidth = 3;
        g.strokeRect(x, row * 128, 128, 128);
      }
    }
    for (let speck = 0; speck < 260; speck += 1) {
      g.fillStyle = `rgba(${speck % 2 ? "255,255,255" : "0,0,0"},0.12)`;
      g.fillRect(rand(0, size), rand(0, size), rand(1, 3), rand(1, 3));
    }
  } else {
    // Metal: four plates, a brushed sheen, a rivet in each corner.
    for (let plate = 0; plate < 4; plate += 1) {
      const x = (plate % 2) * 128;
      const y = Math.floor(plate / 2) * 128;
      g.fillStyle = around(14);
      g.fillRect(x, y, 128, 128);
      g.strokeStyle = "rgba(255,255,255,0.13)";
      g.lineWidth = 1;
      for (let line = 0; line < 14; line += 1) {
        const ly = y + rand(4, 124);
        g.beginPath();
        g.moveTo(x, ly);
        g.lineTo(x + 128, ly);
        g.stroke();
      }
      g.strokeStyle = "rgba(0,0,0,0.75)";
      g.lineWidth = 3;
      g.strokeRect(x, y, 128, 128);
      for (const [rx, ry] of [[12, 12], [116, 12], [12, 116], [116, 116]]) {
        g.fillStyle = "rgba(0,0,0,0.55)";
        g.beginPath();
        g.arc(x + rx, y + ry, 4, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = "rgba(255,255,255,0.9)";
        g.beginPath();
        g.arc(x + rx - 1, y + ry - 1, 2, 0, Math.PI * 2);
        g.fill();
      }
    }
  }
  const texture = finish(element);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(width / 2, depth / 2);
  return texture;
}

/** Rough ground seen from above: speckles and craters. Returns a colour map and a matching bump map. */
export function rockTextures(base: string, light: string, shadow: string, craters = 26) {
  const size = 512;
  const colour = canvas(size, size);
  const bump = canvas(size, size);
  colour.g.fillStyle = base;
  colour.g.fillRect(0, 0, size, size);
  bump.g.fillStyle = "#808080";
  bump.g.fillRect(0, 0, size, size);
  for (let i = 0; i < 5200; i += 1) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = rand(0.6, 3.2);
    const up = Math.random() > 0.5;
    colour.g.fillStyle = up ? light : shadow;
    colour.g.globalAlpha = rand(0.08, 0.3);
    colour.g.beginPath();
    colour.g.arc(x, y, r, 0, Math.PI * 2);
    colour.g.fill();
    bump.g.fillStyle = up ? "#ffffff" : "#000000";
    bump.g.globalAlpha = rand(0.08, 0.3);
    bump.g.beginPath();
    bump.g.arc(x, y, r * 1.4, 0, Math.PI * 2);
    bump.g.fill();
  }
  for (let i = 0; i < craters; i += 1) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = rand(6, 30);
    const pit = bump.g.createRadialGradient(x, y, 0, x, y, r);
    pit.addColorStop(0, "rgba(0,0,0,0.75)");
    pit.addColorStop(0.72, "rgba(0,0,0,0.35)");
    pit.addColorStop(0.86, "rgba(255,255,255,0.6)");
    pit.addColorStop(1, "rgba(128,128,128,0)");
    bump.g.globalAlpha = 1;
    bump.g.fillStyle = pit;
    bump.g.fillRect(x - r, y - r, r * 2, r * 2);
    const shade = colour.g.createRadialGradient(x, y, 0, x, y, r);
    shade.addColorStop(0, "rgba(0,0,0,0.3)");
    shade.addColorStop(0.8, "rgba(0,0,0,0.12)");
    shade.addColorStop(1, "rgba(0,0,0,0)");
    colour.g.globalAlpha = 1;
    colour.g.fillStyle = shade;
    colour.g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const map = finish(colour.element);
  const bumpMap = finish(bump.element, false);
  for (const texture of [map, bumpMap]) texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return { map, bumpMap };
}

/** Crinkled metal foil (spacecraft insulation): a bump map of random creases. */
export function foilBump() {
  const size = 256;
  const { element, g } = canvas(size, size);
  g.fillStyle = "#808080";
  g.fillRect(0, 0, size, size);
  for (let i = 0; i < 420; i += 1) {
    g.strokeStyle = Math.random() > 0.5 ? "rgba(255,255,255,0.35)" : "rgba(0,0,0,0.35)";
    g.lineWidth = rand(1, 4);
    g.beginPath();
    const x = Math.random() * size;
    const y = Math.random() * size;
    g.moveTo(x, y);
    g.lineTo(x + rand(-40, 40), y + rand(-40, 40));
    g.stroke();
  }
  const texture = finish(element, false);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

/** A photovoltaic surface: dark blue cells, silver busbars, pale gaps. */
export function solarTexture(columns = 6, rows = 10) {
  const w = 384;
  const h = 640;
  const { element, g } = canvas(w, h);
  g.fillStyle = "#d5dbe6";
  g.fillRect(0, 0, w, h);
  const cw = w / columns;
  const ch = h / rows;
  for (let c = 0; c < columns; c += 1) {
    for (let r = 0; r < rows; r += 1) {
      const x = c * cw + 2;
      const y = r * ch + 2;
      const cell = g.createLinearGradient(x, y, x + cw, y + ch);
      cell.addColorStop(0, "#0d2350");
      cell.addColorStop(0.5, "#16377a");
      cell.addColorStop(1, "#0b1d44");
      g.fillStyle = cell;
      g.fillRect(x, y, cw - 4, ch - 4);
      g.fillStyle = "rgba(205,215,235,0.75)";
      for (let k = 1; k <= 3; k += 1) g.fillRect(x + ((cw - 4) * k) / 4 - 1, y, 2, ch - 4);
      g.fillStyle = "rgba(205,215,235,0.16)";
      for (let k = 1; k < 12; k += 1) g.fillRect(x, y + ((ch - 4) * k) / 12, cw - 4, 1);
    }
  }
  return finish(element);
}

/** A printed circuit board: green solder mask, traces, gold pads, white markings. */
export function pcbTexture() {
  const w = 680;
  const h = 448;
  const { element, g } = canvas(w, h);
  g.fillStyle = "#0e6a3a";
  g.fillRect(0, 0, w, h);
  g.lineCap = "round";
  for (let i = 0; i < 150; i += 1) {
    g.strokeStyle = "rgba(60,170,105,0.9)";
    g.lineWidth = rand(1.5, 3.5);
    let x = Math.random() * w;
    let y = Math.random() * h;
    g.beginPath();
    g.moveTo(x, y);
    for (let k = 0; k < 4; k += 1) {
      if (k % 2 === 0) x += rand(-90, 90);
      else y += rand(-70, 70);
      g.lineTo(x, y);
    }
    g.stroke();
    g.fillStyle = "#d9b24c";
    g.beginPath();
    g.arc(x, y, 3.2, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#0a3d22";
    g.beginPath();
    g.arc(x, y, 1.3, 0, Math.PI * 2);
    g.fill();
  }
  g.strokeStyle = "rgba(255,255,255,0.8)";
  g.lineWidth = 1.5;
  for (let i = 0; i < 26; i += 1) g.strokeRect(Math.random() * (w - 40), Math.random() * (h - 20), rand(12, 38), rand(6, 16));
  g.fillStyle = "#d9b24c";
  for (const [x, y] of [[22, 22], [w - 22, 22], [22, h - 22], [w - 22, h - 22]]) {
    g.beginPath();
    g.arc(x, y, 12, 0, Math.PI * 2);
    g.fill();
  }
  return finish(element);
}

// Very simplified coastlines as [longitude, latitude] points: enough for a
// globe to read as the Earth. This is a drawing, not a map to navigate by.
const LAND: [number, number][][] = [
  [[-168, 66], [-140, 70], [-95, 72], [-80, 62], [-60, 52], [-78, 35], [-82, 25], [-97, 26], [-105, 20], [-88, 15], [-83, 9], [-95, 16], [-110, 24], [-124, 40], [-135, 58], [-165, 60]],
  [[-80, 9], [-62, 10], [-50, 0], [-35, -7], [-40, -22], [-58, -38], [-68, -54], [-74, -45], [-70, -18], [-81, -5]],
  [[-17, 21], [-6, 35], [10, 37], [32, 31], [43, 11], [51, 11], [40, -15], [33, -28], [20, -35], [13, -12], [9, 4], [-10, 5], [-17, 13]],
  [[-10, 36], [-9, 44], [-2, 48], [4, 52], [8, 57], [5, 61], [15, 70], [30, 70], [42, 66], [60, 68], [60, 50], [40, 45], [28, 40], [22, 37], [12, 44], [3, 42]],
  [[60, 68], [100, 77], [140, 73], [179, 68], [170, 60], [142, 50], [128, 38], [121, 30], [108, 20], [105, 10], [98, 8], [94, 18], [88, 22], [78, 8], [72, 20], [60, 25], [50, 28], [35, 36], [28, 40], [40, 45], [60, 50]],
  [[35, 30], [48, 30], [58, 22], [52, 13], [44, 12], [38, 22]],
  [[114, -22], [130, -12], [142, -11], [153, -26], [147, -38], [133, -32], [116, -34]],
  [[44, -16], [50, -13], [48, -25], [44, -23]],
  [[-6, 50], [1, 51], [-2, 58], [-6, 57]],
  [[131, 32], [140, 36], [142, 44], [137, 37]],
  [[96, 5], [105, -5], [118, -8], [120, 0], [110, 2]],
  [[132, -2], [148, -6], [142, -9]],
  [[167, -45], [174, -36], [178, -38], [170, -46]],
];
const ICE: [number, number][][] = [[[-55, 60], [-22, 70], [-25, 82], [-60, 82], [-70, 76]]];
const DESERTS: [number, number, number, number][] = [[10, 22, 28, 8], [46, 23, 9, 7], [133, -25, 13, 7], [64, 42, 14, 6], [-108, 34, 8, 6], [100, 42, 12, 5]];

/** The Earth as an equirectangular texture. `night` gives a dark globe with city lights. */
export function earthTexture(night = false) {
  const w = 1024;
  const h = 512;
  const px = (lon: number) => ((lon + 180) / 360) * w;
  const py = (lat: number) => ((90 - lat) / 180) * h;
  const trace = (g: CanvasRenderingContext2D, outline: [number, number][]) => {
    g.beginPath();
    outline.forEach(([lon, lat], index) => (index === 0 ? g.moveTo(px(lon), py(lat)) : g.lineTo(px(lon), py(lat))));
    g.closePath();
  };

  const land = canvas(w, h);
  land.g.lineJoin = "round";
  land.g.fillStyle = night ? "#182036" : "#4c8c48";
  land.g.strokeStyle = land.g.fillStyle;
  land.g.lineWidth = 7;
  for (const outline of LAND) {
    trace(land.g, outline);
    land.g.fill();
    land.g.stroke();
  }
  // Everything drawn from here only lands on the continents.
  land.g.globalCompositeOperation = "source-atop";
  if (night) {
    for (let i = 0; i < 1500; i += 1) {
      const cx = Math.random() * w;
      const cy = h * (0.18 + Math.random() * 0.5);
      land.g.fillStyle = `rgba(255,${200 + Math.round(Math.random() * 40)},130,${rand(0.4, 1)})`;
      for (let k = 0; k < 5; k += 1) land.g.fillRect(cx + rand(-9, 9), cy + rand(-7, 7), 1.6, 1.6);
    }
  } else {
    for (const [lon, lat, rx, ry] of DESERTS) {
      const sand = land.g.createRadialGradient(px(lon), py(lat), 0, px(lon), py(lat), (rx / 360) * w);
      sand.addColorStop(0, "rgba(214,188,128,0.95)");
      sand.addColorStop(1, "rgba(214,188,128,0)");
      land.g.fillStyle = sand;
      land.g.save();
      land.g.translate(px(lon), py(lat));
      land.g.scale(1, ry / rx);
      land.g.translate(-px(lon), -py(lat));
      land.g.fillRect(0, -h, w, h * 3);
      land.g.restore();
    }
    for (let i = 0; i < 2400; i += 1) {
      land.g.fillStyle = Math.random() > 0.5 ? "rgba(30,80,40,0.25)" : "rgba(150,170,90,0.2)";
      land.g.fillRect(Math.random() * w, Math.random() * h, rand(2, 7), rand(2, 5));
    }
  }

  const { element, g } = canvas(w, h);
  const sea = g.createLinearGradient(0, 0, 0, h);
  if (night) {
    sea.addColorStop(0, "#05070f");
    sea.addColorStop(1, "#070a16");
  } else {
    sea.addColorStop(0, "#0c3566");
    sea.addColorStop(0.5, "#1c64a6");
    sea.addColorStop(1, "#0c3566");
  }
  g.fillStyle = sea;
  g.fillRect(0, 0, w, h);
  g.drawImage(land.element, 0, 0);
  // Ice: Greenland, the Arctic rim and Antarctica.
  g.fillStyle = night ? "#2a3350" : "#eef3f8";
  g.strokeStyle = g.fillStyle;
  g.lineWidth = 6;
  g.lineJoin = "round";
  for (const outline of ICE) {
    trace(g, outline);
    g.fill();
    g.stroke();
  }
  g.beginPath();
  g.moveTo(0, h);
  for (let x = 0; x <= w; x += 16) g.lineTo(x, py(-70 + 4 * Math.sin(x * 0.03) + 2 * Math.sin(x * 0.11)));
  g.lineTo(w, h);
  g.closePath();
  g.fill();
  g.fillRect(0, 0, w, py(84));
  return finish(element);
}

/** The ozone layer as a see-through veil, thinner over the South Pole (texture alpha). */
export function ozoneTexture() {
  const w = 512;
  const h = 256;
  const { element, g } = canvas(w, h);
  const veil = g.createLinearGradient(0, 0, 0, h);
  veil.addColorStop(0, "rgba(120,150,255,0.5)");
  veil.addColorStop(0.72, "rgba(120,150,255,0.5)");
  veil.addColorStop(0.86, "rgba(190,120,255,0.22)");
  veil.addColorStop(1, "rgba(255,120,200,0.03)");
  g.fillStyle = veil;
  g.fillRect(0, 0, w, h);
  return finish(element);
}

/** Rows of short bars that read as printed text or code from a distance. */
export function linesTexture(background: string, colours: string[], rows = 14, width = 256, height = 320, indent = false) {
  const { element, g } = canvas(width, height);
  g.fillStyle = background;
  g.fillRect(0, 0, width, height);
  const step = height / (rows + 2);
  for (let row = 0; row < rows; row += 1) {
    let x = width * 0.1 + (indent ? Math.floor(Math.random() * 3) * width * 0.07 : 0);
    const y = step * (row + 1.2);
    const end = width * (indent ? rand(0.4, 0.9) : row % 5 === 4 ? rand(0.4, 0.7) : 0.9);
    while (x < end) {
      const length = Math.min(end - x, rand(width * 0.05, width * 0.22));
      g.fillStyle = colours[Math.floor(Math.random() * colours.length)];
      g.fillRect(x, y, length, step * 0.38);
      x += length + width * 0.025;
    }
  }
  return finish(element);
}

/** The famous blurry ring: a glowing circle, brighter on one side, around a dark centre. */
export function ringGlowTexture() {
  const size = 512;
  const { element, g } = canvas(size, size);
  g.fillStyle = "#000000";
  g.fillRect(0, 0, size, size);
  const c = size / 2;
  for (let i = 0; i < 360; i += 1) {
    const angle = (i / 360) * Math.PI * 2;
    // Brighter towards the bottom, as in the published image.
    const strength = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(angle - 0.25), 1.6);
    const x = c + Math.cos(angle) * size * 0.2;
    const y = c + Math.sin(angle) * size * 0.2;
    const blob = g.createRadialGradient(x, y, 0, x, y, size * 0.13);
    blob.addColorStop(0, `rgba(255,${Math.round(150 + 90 * strength)},${Math.round(40 + 120 * strength)},${0.1 * strength})`);
    blob.addColorStop(1, "rgba(255,90,0,0)");
    g.fillStyle = blob;
    g.fillRect(0, 0, size, size);
  }
  const shadow = g.createRadialGradient(c, c, 0, c, c, size * 0.14);
  shadow.addColorStop(0, "rgba(0,0,0,0.9)");
  shadow.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = shadow;
  g.fillRect(0, 0, size, size);
  return finish(element);
}

/** A top-to-bottom gradient (soot on a rocket, water depth, sky). */
export function gradientTexture(stops: [number, string][], size = 256) {
  const { element, g } = canvas(8, size);
  const gradient = g.createLinearGradient(0, 0, 0, size);
  for (const [offset, colour] of stops) gradient.addColorStop(offset, colour);
  g.fillStyle = gradient;
  g.fillRect(0, 0, 8, size);
  return finish(element);
}

/** The face of a weighing scale: ticks around a circle. */
export function dialTexture() {
  const size = 256;
  const { element, g } = canvas(size, size);
  g.fillStyle = "#f7f5ee";
  g.fillRect(0, 0, size, size);
  g.translate(size / 2, size / 2);
  for (let i = 0; i < 60; i += 1) {
    g.rotate((Math.PI * 2) / 60);
    g.fillStyle = i % 5 === 4 ? "#14172b" : "#6b7088";
    g.fillRect(-1.5, -size * 0.46, i % 5 === 4 ? 3.5 : 2, i % 5 === 4 ? 22 : 12);
  }
  return finish(element);
}

/** A small screen showing a rising chart (tablet, monitor). */
export function chartTexture() {
  const w = 320;
  const h = 220;
  const { element, g } = canvas(w, h);
  g.fillStyle = "#0e1230";
  g.fillRect(0, 0, w, h);
  g.strokeStyle = "rgba(255,255,255,0.12)";
  for (let i = 1; i < 5; i += 1) {
    g.beginPath();
    g.moveTo(20, (h * i) / 5);
    g.lineTo(w - 20, (h * i) / 5);
    g.stroke();
  }
  g.strokeStyle = "#5eead4";
  g.lineWidth = 5;
  g.lineJoin = "round";
  g.beginPath();
  for (let i = 0; i <= 8; i += 1) {
    const x = 24 + (i * (w - 48)) / 8;
    const y = h - 30 - (i / 8) * (h - 70) - 14 * Math.sin(i * 1.7);
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.stroke();
  g.fillStyle = "#9aa6ff";
  for (let i = 0; i < 6; i += 1) g.fillRect(30 + i * 46, h - 22, 30, 8);
  return finish(element);
}

/** Raised dots of a Braille page, as a bump map and a matching colour map. */
export function brailleTextures() {
  const w = 256;
  const h = 320;
  const colour = canvas(w, h);
  const bump = canvas(w, h);
  colour.g.fillStyle = "#f3efe4";
  colour.g.fillRect(0, 0, w, h);
  bump.g.fillStyle = "#000000";
  bump.g.fillRect(0, 0, w, h);
  for (let row = 0; row < 9; row += 1) {
    for (let cell = 0; cell < 9; cell += 1) {
      for (let dot = 0; dot < 6; dot += 1) {
        if (Math.random() < 0.45) continue;
        const x = 24 + cell * 24 + (dot % 2) * 9;
        const y = 26 + row * 32 + Math.floor(dot / 2) * 9;
        bump.g.fillStyle = "#ffffff";
        bump.g.beginPath();
        bump.g.arc(x, y, 3.2, 0, Math.PI * 2);
        bump.g.fill();
        colour.g.fillStyle = "rgba(120,110,90,0.35)";
        colour.g.beginPath();
        colour.g.arc(x + 1, y + 1, 3.2, 0, Math.PI * 2);
        colour.g.fill();
      }
    }
  }
  return { map: finish(colour.element), bumpMap: finish(bump.element, false) };
}

// ---------------------------------------------------------------------------
// The podium, the portal and the miniature museum
// ---------------------------------------------------------------------------

/** Pale veined marble that repeats without a seam: every vein is also drawn one tile away on each side. */
export function marbleTexture() {
  const size = 512;
  const { element, g } = canvas(size, size);
  g.fillStyle = "#e4dfd4";
  g.fillRect(0, 0, size, size);
  const everywhere = (draw: (dx: number, dy: number) => void) => {
    for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) draw(dx, dy);
  };
  // Soft clouds, then veins: a few bold ones and many faint ones.
  for (let i = 0; i < 26; i += 1) {
    const x = rand(0, size);
    const y = rand(0, size);
    const radius = rand(50, 150);
    const tone = i % 2 ? "255,252,244" : "150,146,160";
    everywhere((dx, dy) => {
      const cloud = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, radius);
      cloud.addColorStop(0, `rgba(${tone},0.16)`);
      cloud.addColorStop(1, `rgba(${tone},0)`);
      g.fillStyle = cloud;
      g.fillRect(x + dx - radius, y + dy - radius, radius * 2, radius * 2);
    });
  }
  g.lineCap = "round";
  for (let i = 0; i < 34; i += 1) {
    const bold = i < 7;
    let x = rand(0, size);
    let y = rand(0, size);
    let angle = rand(0.5, 1.1) * (i % 2 ? 1 : -1) + Math.PI / 2;
    const path: [number, number][] = [[x, y]];
    for (let k = 0; k < 9; k += 1) {
      angle += rand(-0.5, 0.5);
      x += Math.cos(angle) * rand(22, 60);
      y += Math.sin(angle) * rand(22, 60);
      path.push([x, y]);
    }
    g.strokeStyle = bold ? `rgba(96,92,110,${rand(0.22, 0.36)})` : `rgba(120,116,134,${rand(0.08, 0.18)})`;
    g.lineWidth = bold ? rand(1.4, 2.8) : rand(0.6, 1.2);
    everywhere((dx, dy) => {
      g.beginPath();
      path.forEach(([px, py], index) => (index ? g.lineTo(px + dx, py + dy) : g.moveTo(px + dx, py + dy)));
      g.stroke();
    });
  }
  const texture = finish(element);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

/** The top of the podium: pale stone with a dark border, brass rings and a brass line towards each door. */
export function podiumTexture(doorAngles: number[]) {
  const size = 1024;
  const { element, g } = canvas(size, size);
  const c = size / 2;
  g.fillStyle = "#d9d4c8";
  g.fillRect(0, 0, size, size);
  for (let i = 0; i < 5200; i += 1) {
    g.fillStyle = `rgba(${i % 2 ? "255,255,255" : "70,66,84"},${Math.random() * 0.09})`;
    g.fillRect(Math.random() * size, Math.random() * size, 2, 2);
  }
  const ring = (radius: number, width: number, style: string) => {
    g.strokeStyle = style;
    g.lineWidth = width;
    g.beginPath();
    g.arc(c, c, radius * c, 0, Math.PI * 2);
    g.stroke();
  };
  ring(0.9, 0.2 * c, "#23253a"); // dark border under the balustrade
  ring(0.8, 5, "rgba(190,150,80,0.95)");
  ring(0.56, 3, "rgba(190,150,80,0.8)");
  ring(0.4, 0.1 * c, "#2b2d47");
  ring(0.345, 4, "rgba(190,150,80,0.95)");
  ring(0.455, 4, "rgba(190,150,80,0.95)");
  // Tick marks all around, like the rim of an astrolabe.
  g.strokeStyle = "rgba(60,56,74,0.55)";
  for (let i = 0; i < 72; i += 1) {
    const angle = (i / 72) * Math.PI * 2;
    const from = i % 6 === 0 ? 0.6 : 0.64;
    g.lineWidth = i % 6 === 0 ? 4 : 2;
    g.beginPath();
    g.moveTo(c + Math.cos(angle) * from * c, c + Math.sin(angle) * from * c);
    g.lineTo(c + Math.cos(angle) * 0.68 * c, c + Math.sin(angle) * 0.68 * c);
    g.stroke();
  }
  // Canvas x and y map to world x and z, so the door angles can be used as they are.
  for (const angle of doorAngles) {
    g.strokeStyle = "rgba(190,150,80,0.95)";
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(c + Math.cos(angle) * 0.46 * c, c + Math.sin(angle) * 0.46 * c);
    g.lineTo(c + Math.cos(angle) * 0.8 * c, c + Math.sin(angle) * 0.8 * c);
    g.stroke();
    g.fillStyle = "rgba(190,150,80,0.95)";
    g.beginPath();
    g.arc(c + Math.cos(angle) * 0.8 * c, c + Math.sin(angle) * 0.8 * c, 11, 0, Math.PI * 2);
    g.fill();
  }
  return finish(element);
}

/** The light inside the portal's ring: a bright heart and spiral arms, on black (it is added to the scene). */
export function vortexTexture(arms: number, twist: number) {
  const size = 512;
  const { element, g } = canvas(size, size);
  const c = size / 2;
  g.fillStyle = "#000";
  g.fillRect(0, 0, size, size);
  const heart = g.createRadialGradient(c, c, 0, c, c, c);
  heart.addColorStop(0, "rgba(255,250,240,0.7)");
  heart.addColorStop(0.14, "rgba(190,200,255,0.34)");
  heart.addColorStop(0.55, "rgba(107,116,232,0.14)");
  heart.addColorStop(1, "rgba(107,116,232,0)");
  g.fillStyle = heart;
  g.fillRect(0, 0, size, size);
  g.lineCap = "round";
  for (let arm = 0; arm < arms; arm += 1) {
    const start = (arm / arms) * Math.PI * 2;
    // Many soft, overlapping puffs: the arm reads as one streak of light, not as a string of beads.
    for (let i = 0; i < 520; i += 1) {
      const t = i / 520;
      const radius = (0.08 + 0.86 * t) * c;
      const angle = start + t * twist;
      const fade = Math.sin(Math.PI * Math.min(1, t * 1.15)) * (1 - t * 0.5);
      const x = c + Math.cos(angle) * radius;
      const y = c + Math.sin(angle) * radius;
      const size = 5 + 16 * t;
      const puff = g.createRadialGradient(x, y, 0, x, y, size);
      puff.addColorStop(0, `rgba(${190 - 60 * t},${205 - 70 * t},255,${0.055 * fade})`);
      puff.addColorStop(1, "rgba(150,165,255,0)");
      g.fillStyle = puff;
      g.fillRect(x - size, y - size, size * 2, size * 2);
    }
  }
  // The edge is soft: the light never shows the outline of the disc it is drawn on.
  const edge = g.createRadialGradient(c, c, c * 0.72, c, c, c);
  edge.addColorStop(0, "rgba(0,0,0,0)");
  edge.addColorStop(1, "rgba(0,0,0,1)");
  g.fillStyle = edge;
  g.fillRect(0, 0, size, size);
  return finish(element);
}

/** A small name plate floating above a room of the miniature museum. */
export function labelTexture(text: string, tint: string) {
  const { element, g } = canvas(640, 160);
  g.font = `800 64px ${fontFamily()}`;
  let size = 64;
  while (g.measureText(text).width > 560 && size > 34) {
    size -= 4;
    g.font = `800 ${size}px ${fontFamily()}`;
  }
  const width = Math.min(620, g.measureText(text).width + 72);
  const x = (640 - width) / 2;
  g.beginPath();
  g.roundRect(x, 22, width, 116, 28);
  g.fillStyle = "rgba(10,12,26,0.88)";
  g.fill();
  g.lineWidth = 6;
  g.strokeStyle = tint;
  g.stroke();
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = "#ffffff";
  g.fillText(text, 320, 82);
  return finish(element);
}

// ---- The secret quest ------------------------------------------------------

/** A folded sheet of cream paper: fibres, the crease, and the ink of a few lines showing through. No real text. */
export function paperTexture() {
  const { element, g } = canvas(512, 360);
  g.fillStyle = "#ece4cf";
  g.fillRect(0, 0, 512, 360);
  for (let i = 0; i < 900; i += 1) {
    g.fillStyle = `rgba(${90 + Math.random() * 60},${80 + Math.random() * 50},${50 + Math.random() * 40},${0.03 + Math.random() * 0.05})`;
    g.fillRect(Math.random() * 512, Math.random() * 360, 1 + Math.random() * 2.5, 1);
  }
  // Handwriting seen through the paper: wavy strokes, too faint and too vague to be read.
  g.strokeStyle = "rgba(38,44,92,0.22)";
  g.lineWidth = 2.4;
  g.lineCap = "round";
  for (let row = 0; row < 7; row += 1) {
    const y = 62 + row * 36;
    const end = 440 - (row % 3) * 70 - Math.random() * 40;
    g.beginPath();
    g.moveTo(64, y);
    for (let x = 64; x < end; x += 9) g.lineTo(x + 9, y + Math.sin(x * 0.31 + row * 1.7) * 5 + Math.sin(x * 0.11) * 3);
    g.stroke();
  }
  // The crease, and the edges a little darker where fingers held it.
  const crease = g.createLinearGradient(236, 0, 276, 0);
  crease.addColorStop(0, "rgba(90,74,40,0)");
  crease.addColorStop(0.5, "rgba(90,74,40,0.28)");
  crease.addColorStop(1, "rgba(90,74,40,0)");
  g.fillStyle = crease;
  g.fillRect(236, 0, 40, 360);
  const edge = g.createRadialGradient(256, 180, 150, 256, 180, 330);
  edge.addColorStop(0, "rgba(120,96,50,0)");
  edge.addColorStop(1, "rgba(120,96,50,0.3)");
  g.fillStyle = edge;
  g.fillRect(0, 0, 512, 360);
  return finish(element);
}

/**
 * A small brass plate with an engraved inscription: the colour, and the relief of the engraving.
 * The digits are only a little darker than the brass: in the dark they cannot be read, under a light they can.
 */
export function engravingTextures(text: string) {
  const width = 640;
  const height = 208;
  const draw = (g: CanvasRenderingContext2D, ink: string) => {
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = `800 132px ${fontFamily()}`;
    g.fillStyle = ink;
    // Letter by letter, so that the digits stand apart like punched figures.
    const letters = [...text];
    const stride = 118;
    letters.forEach((letter, index) => g.fillText(letter, width / 2 + (index - (letters.length - 1) / 2) * stride, height / 2 + 6));
    g.strokeStyle = ink;
    g.lineWidth = 5;
    g.strokeRect(16, 16, width - 32, height - 32);
  };
  const colour = canvas(width, height);
  const brass = colour.g.createLinearGradient(0, 0, 0, height);
  brass.addColorStop(0, "#c9a455");
  brass.addColorStop(0.5, "#b08a3e");
  brass.addColorStop(1, "#9a7631");
  colour.g.fillStyle = brass;
  colour.g.fillRect(0, 0, width, height);
  // Brushed metal: fine horizontal scratches.
  for (let i = 0; i < 260; i += 1) {
    colour.g.fillStyle = `rgba(${Math.random() < 0.5 ? "255,240,200" : "60,40,10"},${0.04 + Math.random() * 0.06})`;
    colour.g.fillRect(Math.random() * width, Math.random() * height, 30 + Math.random() * 160, 1);
  }
  draw(colour.g, "rgba(40,26,6,0.72)");
  for (const [x, y] of [[36, 36], [width - 36, 36], [36, height - 36], [width - 36, height - 36]] as const) {
    colour.g.beginPath();
    colour.g.arc(x, y, 8, 0, Math.PI * 2);
    colour.g.fillStyle = "#6f5420";
    colour.g.fill();
  }
  const relief = canvas(width, height);
  relief.g.fillStyle = "#ffffff";
  relief.g.fillRect(0, 0, width, height);
  relief.g.filter = "blur(2px)";
  draw(relief.g, "#000000");
  return { map: finish(colour.element), bump: finish(relief.element, false) };
}

/** The face of the access card: a dark badge with a chip, a stripe of light and a contactless mark. */
export function cardTexture() {
  const { element, g } = canvas(512, 324);
  const back = g.createLinearGradient(0, 0, 512, 324);
  back.addColorStop(0, "#14172b");
  back.addColorStop(1, "#2a2f6b");
  g.fillStyle = back;
  g.fillRect(0, 0, 512, 324);
  // Fine circuit lines.
  g.strokeStyle = "rgba(124,134,255,0.28)";
  g.lineWidth = 2;
  for (let i = 0; i < 9; i += 1) {
    const y = 40 + i * 30;
    g.beginPath();
    g.moveTo(250 + i * 8, y);
    g.lineTo(380, y);
    g.lineTo(410, y + 18);
    g.lineTo(512, y + 18);
    g.stroke();
  }
  g.fillStyle = "#14b8a6";
  g.fillRect(0, 232, 512, 14);
  // The chip.
  g.fillStyle = "#d9b45a";
  g.beginPath();
  g.roundRect(44, 92, 92, 72, 12);
  g.fill();
  g.strokeStyle = "#7d6222";
  g.lineWidth = 3;
  for (const x of [74, 106]) {
    g.beginPath();
    g.moveTo(x, 92);
    g.lineTo(x, 164);
    g.stroke();
  }
  g.beginPath();
  g.moveTo(44, 128);
  g.lineTo(136, 128);
  g.stroke();
  // The contactless mark: three arcs.
  g.strokeStyle = "#ffffff";
  g.lineWidth = 6;
  g.lineCap = "round";
  for (let i = 0; i < 3; i += 1) {
    g.beginPath();
    g.arc(168, 128, 18 + i * 16, -0.75, 0.75);
    g.stroke();
  }
  g.fillStyle = "#ffffff";
  g.textBaseline = "top";
  g.font = `800 40px ${fontFamily()}`;
  g.fillText("ARCHIVES", 44, 30);
  g.fillStyle = "#cecbf6";
  g.font = `600 24px ${fontFamily()}`;
  g.fillText("CARTE D’ACCÈS · NIVEAU −1", 44, 268);
  return finish(element);
}

/** The twelve keys of the case's keypad, drawn side by side: each key shows its own part of the picture. */
export const KEYPAD_KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "C", "0", "OK"] as const;
export function keypadTexture() {
  const cell = 96;
  const { element, g } = canvas(cell * 3, cell * 4);
  g.textAlign = "center";
  g.textBaseline = "middle";
  KEYPAD_KEYS.forEach((key, index) => {
    const x = (index % 3) * cell;
    const y = Math.floor(index / 3) * cell;
    g.fillStyle = key === "OK" ? "#0f5f57" : key === "C" ? "#5a2a2a" : "#262a3d";
    g.fillRect(x, y, cell, cell);
    g.fillStyle = "#f2f3fa";
    g.font = `800 ${key.length > 1 ? 40 : 58}px ${fontFamily()}`;
    g.fillText(key, x + cell / 2, y + cell / 2 + 4);
  });
  return finish(element);
}

/**
 * Old dressed stone for the walls of the hidden stairs: courses of blocks, dark joints, a little
 * wear. It repeats; one tile covers 1.6 m, so a block is 80 cm long and 40 cm high.
 */
export function masonryTexture() {
  const size = 256;
  const { element, g } = canvas(size, size);
  g.fillStyle = "#17181c";
  g.fillRect(0, 0, size, size);
  const rows = 4;
  const high = size / rows;
  for (let row = 0; row < rows; row += 1) {
    for (let column = -1; column < 2; column += 1) {
      const x = column * 128 + (row % 2 ? 64 : 0);
      const value = Math.round(96 + rand(-16, 16));
      g.fillStyle = `rgb(${value},${value + 2},${value + 7})`;
      g.fillRect(x + 2, row * high + 2, 124, high - 4);
      // A lighter top edge and a darker bottom edge give each block a little relief.
      g.fillStyle = "rgba(255,255,255,0.07)";
      g.fillRect(x + 2, row * high + 2, 124, 3);
      g.fillStyle = "rgba(0,0,0,0.18)";
      g.fillRect(x + 2, (row + 1) * high - 6, 124, 4);
    }
  }
  for (let i = 0; i < 700; i += 1) {
    g.fillStyle = i % 3 ? "rgba(0,0,0,0.1)" : "rgba(255,255,255,0.06)";
    g.fillRect(rand(0, size), rand(0, size), rand(1, 3), rand(1, 3));
  }
  // Damp streaks running down.
  for (let i = 0; i < 5; i += 1) {
    const x = rand(0, size);
    const streak = g.createLinearGradient(0, 0, 0, size);
    streak.addColorStop(0, "rgba(0,0,0,0.16)");
    streak.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = streak;
    g.fillRect(x, 0, rand(4, 12), size);
  }
  const texture = finish(element);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

/** The small screen of the card reader, in its four states. Real words, in French. */
export function readerTextures() {
  const screen = (lines: string[], colour: string) => {
    const { element, g } = canvas(256, 128);
    g.fillStyle = "#04060a";
    g.fillRect(0, 0, 256, 128);
    g.strokeStyle = colour;
    g.globalAlpha = 0.5;
    g.lineWidth = 3;
    g.strokeRect(6, 6, 244, 116);
    g.globalAlpha = 1;
    g.fillStyle = colour;
    g.font = `800 ${lines.length > 1 ? 34 : 40}px ${fontFamily()}`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    lines.forEach((line, index) => g.fillText(line, 128, 64 + (index - (lines.length - 1) / 2) * 42));
    return finish(element);
  };
  return {
    idle: screen(["PRÉSENTEZ", "LA CARTE"], "#ff6a5c"),
    scan: screen(["LECTURE…"], "#ffc24a"),
    granted: screen(["ACCÈS", "AUTORISÉ"], "#5dffa8"),
    refused: screen(["CARTE", "REQUISE"], "#ff6a5c"),
  };
}

// ---- Les Archives Oubliées --------------------------------------------------

/** The archives' timeline: one slot per year from the first to the last, then one empty slot before it starts again. */
export const TIMELINE = { first: 2006, last: 2046, turn: 2027, slots: 42 } as const;

/**
 * The timeline unrolled, to be wrapped around a ring of light: the years of the real successes,
 * then the years of the imagined souvenirs. The last year is missing: it has its own piece
 * (lastYearTexture), which only lights up when the last memory is restored.
 */
export function timelineTexture() {
  const width = 4096;
  const { element, g } = canvas(width, 128);
  const slot = width / TIMELINE.slots;
  const colourOf = (year: number) => (year < TIMELINE.turn ? "#5eead4" : "#a5b4fc");
  g.textAlign = "center";
  g.textBaseline = "middle";
  for (let year = TIMELINE.first; year < TIMELINE.last; year += 1) {
    const x = (year - TIMELINE.first) * slot;
    g.fillStyle = colourOf(year);
    g.fillRect(x, 70, slot - 8, 3);
    g.fillRect(x, 56, 3, 17);
    g.font = `700 36px ${fontFamily()}`;
    g.fillText(String(year), x + slot / 2, 32);
  }
  // Under the line, what each half of the ring holds.
  g.font = `700 21px ${fontFamily()}`;
  const caption = (text: string, year: number) => {
    g.fillStyle = colourOf(year);
    g.fillText(text, (year - TIMELINE.first + 0.5) * slot, 100);
  };
  for (const year of [2009, 2016, 2023]) caption("RÉUSSITES RÉELLES", year);
  for (const year of [2030, 2036, 2042]) caption("SOUVENIRS IMAGINÉS", year);
  // The place of the last year: an empty frame.
  const x = (TIMELINE.last - TIMELINE.first) * slot;
  g.strokeStyle = "rgba(165,180,252,0.55)";
  g.lineWidth = 2;
  g.setLineDash([7, 7]);
  g.strokeRect(x + 6, 10, slot - 14, 108);
  return finish(element);
}

/** The missing piece of the timeline: the last year, in gold, with the star of the imagined souvenirs. */
export function lastYearTexture() {
  const { element, g } = canvas(196, 256);
  g.fillStyle = "#ffd27a";
  g.fillRect(0, 140, 180, 6);
  g.fillRect(0, 112, 6, 34);
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = `800 74px ${fontFamily()}`;
  g.fillText(String(TIMELINE.last), 98, 64);
  g.beginPath();
  g.moveTo(98, 172);
  g.quadraticCurveTo(102, 198, 128, 202);
  g.quadraticCurveTo(102, 206, 98, 232);
  g.quadraticCurveTo(94, 206, 68, 202);
  g.quadraticCurveTo(94, 198, 98, 172);
  g.fill();
  return finish(element);
}

/**
 * The marks painted in the hidden passage with an ink that only glows under ultraviolet light, four
 * drawings in one square: a shoe print, a handprint, an arrow, and the seal at the door. White on
 * nothing: the shader colours them. Edges are a little smudged, like paint pressed by a hand or a sole.
 * Cells, from the top left: foot, hand / arrow, seal.
 */
export function fluorescentAtlas() {
  const size = 256;
  const { element, g } = canvas(size * 2, size * 2);
  g.clearRect(0, 0, size * 2, size * 2);
  g.fillStyle = "#fff";
  g.strokeStyle = "#fff";
  g.lineCap = "round";
  g.lineJoin = "round";
  // Soft edges: the whole drawing is blurred a touch, then speckled where the ink did not take.
  g.filter = "blur(1.6px)";

  // The shoe print (a right foot, toes up): the sole and the heel, with gaps for the tread.
  g.save();
  g.translate(128, 128);
  g.beginPath();
  g.ellipse(4, -46, 46, 66, 0.08, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.ellipse(-4, 80, 34, 36, 0, 0, Math.PI * 2);
  g.fill();
  g.globalCompositeOperation = "destination-out";
  g.lineWidth = 7;
  for (let i = 0; i < 6; i += 1) {
    g.beginPath();
    g.moveTo(-44, -84 + i * 17);
    g.lineTo(48, -90 + i * 17);
    g.stroke();
  }
  for (let i = 0; i < 3; i += 1) {
    g.beginPath();
    g.moveTo(-36, 64 + i * 15);
    g.lineTo(30, 64 + i * 15);
    g.stroke();
  }
  g.restore();

  // The handprint (a right hand, fingers up): a palm, four fingers and a thumb.
  g.save();
  g.translate(size + 128, 140);
  g.beginPath();
  g.ellipse(0, 32, 44, 50, 0, 0, Math.PI * 2);
  g.fill();
  const finger = (x: number, y: number, length: number, width: number, turn: number) => {
    g.save();
    g.translate(x, y);
    g.rotate(turn);
    g.beginPath();
    g.roundRect(-width / 2, -length, width, length, width / 2);
    g.fill();
    g.restore();
  };
  finger(-30, 0, 62, 19, -0.14);
  finger(-10, -8, 80, 20, -0.04);
  finger(11, -6, 76, 20, 0.05);
  finger(30, 4, 60, 18, 0.15);
  finger(-40, 46, 56, 21, -1.05);
  g.restore();

  // The arrow: two brush strokes, the kind of mark drawn quickly on a floor.
  g.save();
  g.translate(128, size + 128);
  g.lineWidth = 22;
  g.beginPath();
  g.moveTo(0, 92);
  g.lineTo(0, -70);
  g.stroke();
  g.beginPath();
  g.moveTo(-58, -20);
  g.lineTo(0, -92);
  g.lineTo(58, -20);
  g.stroke();
  g.restore();

  // The seal: a ring, and in it a door with a hand raised in front of it.
  g.save();
  g.translate(size + 128, size + 128);
  g.lineWidth = 12;
  g.beginPath();
  g.arc(0, 0, 100, 0, Math.PI * 2);
  g.stroke();
  g.lineWidth = 9;
  g.strokeRect(-34, -58, 68, 118);
  g.beginPath();
  g.arc(20, 6, 6, 0, Math.PI * 2);
  g.fill();
  g.restore();

  // Ink that did not take everywhere.
  g.filter = "none";
  g.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 1400; i += 1) {
    g.fillStyle = `rgba(0,0,0,${0.2 + Math.random() * 0.6})`;
    g.beginPath();
    g.arc(Math.random() * size * 2, Math.random() * size * 2, 0.8 + Math.random() * 2.2, 0, Math.PI * 2);
    g.fill();
  }
  g.globalCompositeOperation = "source-over";
  const texture = finish(element, false);
  texture.anisotropy = 8;
  return texture;
}

/** The screen of a game's console in the « Galerie haute »: the room, its game, and a « Jouer » button. */
export function consoleTexture(title: string, game: string, tint: string, button = "Jouer", note = "Le jeu s’ouvre dans sa propre page") {
  const { element, g } = canvas(768, 480);
  const back = g.createLinearGradient(0, 0, 0, 480);
  back.addColorStop(0, "#0b0d1a");
  back.addColorStop(1, "#141833");
  g.fillStyle = back;
  g.fillRect(0, 0, 768, 480);
  g.strokeStyle = tint;
  g.lineWidth = 6;
  g.strokeRect(14, 14, 740, 452);
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = "#cecbf6";
  g.font = `600 40px ${fontFamily()}`;
  g.fillText(game, 384, 92);
  g.fillStyle = "#ffffff";
  let size = 72;
  g.font = `800 ${size}px ${fontFamily()}`;
  while (g.measureText(title).width > 700 && size > 40) {
    size -= 4;
    g.font = `800 ${size}px ${fontFamily()}`;
  }
  g.fillText(title, 384, 186);
  // The button: white text on a darker shade of the room's colour, so that it reads well.
  g.beginPath();
  g.roundRect(214, 270, 340, 110, 26);
  g.fillStyle = tint;
  g.fill();
  g.fillStyle = "rgba(0,0,0,0.3)";
  g.fill();
  g.fillStyle = "#ffffff";
  g.font = `800 ${button.length > 6 ? 54 : 64}px ${fontFamily()}`;
  g.fillText(button, 384, 327);
  g.fillStyle = "#a9a6d6";
  g.font = `500 30px ${fontFamily()}`;
  g.fillText(note, 384, 428);
  return finish(element);
}

/** Digits on a black face, red by default: the clock of the archives, stopped at the time of the alert (and the green « SORTIE » sign of its exit door). */
export function clockTexture(text: string, colour = "#ff4b4b", glow = "#ff2a2a") {
  const { element, g } = canvas(512, 192);
  g.fillStyle = "#070708";
  g.fillRect(0, 0, 512, 192);
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = `700 120px ui-monospace, "Cascadia Mono", Consolas, monospace`;
  g.shadowColor = glow;
  g.shadowBlur = 24;
  g.fillStyle = colour;
  g.fillText(text, 256, 100);
  return finish(element);
}

// ---- The casino room « Casino des Souvenirs — 2046 » ----------------------------------------------

/** A small drawn mark for a room of the museum, centred at (0, 0), about `r` wide: no emoji, no icon font. */
function roomMark(g: CanvasRenderingContext2D, symbol: string, r: number) {
  g.save();
  g.lineWidth = r * 0.16;
  g.lineCap = "round";
  g.lineJoin = "round";
  g.beginPath();
  if (symbol === "orbite") {
    g.arc(0, 0, r * 0.42, 0, Math.PI * 2);
    g.moveTo(r * 0.95, 0);
    g.ellipse(0, 0, r * 0.95, r * 0.3, -0.35, 0, Math.PI * 2);
  } else if (symbol === "croix") {
    g.moveTo(0, -r * 0.8);
    g.lineTo(0, r * 0.8);
    g.moveTo(-r * 0.8, 0);
    g.lineTo(r * 0.8, 0);
  } else if (symbol === "feuille") {
    g.moveTo(-r * 0.7, r * 0.7);
    g.quadraticCurveTo(-r * 0.75, -r * 0.75, r * 0.75, -r * 0.75);
    g.quadraticCurveTo(r * 0.75, r * 0.7, -r * 0.7, r * 0.7);
    g.moveTo(-r * 0.85, r * 0.85);
    g.lineTo(r * 0.3, -r * 0.3);
  } else if (symbol === "puce") {
    g.rect(-r * 0.5, -r * 0.5, r, r);
    for (const k of [-0.25, 0.25]) {
      g.moveTo(r * k, -r * 0.5);
      g.lineTo(r * k, -r * 0.85);
      g.moveTo(r * k, r * 0.5);
      g.lineTo(r * k, r * 0.85);
      g.moveTo(-r * 0.5, r * k);
      g.lineTo(-r * 0.85, r * k);
      g.moveTo(r * 0.5, r * k);
      g.lineTo(r * 0.85, r * k);
    }
  } else {
    for (const [x, y, s] of [
      [-0.55, 0.15, 0.7],
      [0.55, 0.15, 0.7],
      [0, -0.05, 1],
    ]) {
      g.moveTo(r * x + r * 0.22 * s, r * y - r * 0.3 * s);
      g.arc(r * x, r * y - r * 0.3 * s, r * 0.22 * s, 0, Math.PI * 2);
      g.moveTo(r * x - r * 0.38 * s, r * y + r * 0.6 * s);
      g.quadraticCurveTo(r * x, r * y - r * 0.05 * s, r * x + r * 0.38 * s, r * y + r * 0.6 * s);
    }
  }
  g.stroke();
  g.restore();
}

/**
 * The face of the « Roue des Connaissances »: one sector per room, clockwise from the top (casino.ts),
 * each with its colour, its name and its mark, and gold studs between them.
 */
export function wheelTexture(sectors: readonly { label: string; colour: string; symbol: string }[]) {
  const size = 1024;
  const { element, g } = canvas(size, size);
  const c = size / 2;
  const R = c - 8;
  const step = (Math.PI * 2) / sectors.length;
  g.fillStyle = "#14101f";
  g.beginPath();
  g.arc(c, c, R, 0, Math.PI * 2);
  g.fill();
  sectors.forEach((sector, i) => {
    const from = -Math.PI / 2 + i * step;
    const shade = g.createRadialGradient(c, c, R * 0.15, c, c, R * 0.95);
    shade.addColorStop(0, "#0d0b16");
    shade.addColorStop(0.35, sector.colour);
    shade.addColorStop(1, sector.colour);
    g.beginPath();
    g.moveTo(c, c);
    g.arc(c, c, R * 0.95, from, from + step);
    g.closePath();
    g.fillStyle = shade;
    g.fill();
    g.strokeStyle = "#f5d27a";
    g.lineWidth = 8;
    g.stroke();
    g.save();
    g.translate(c, c);
    g.rotate(from + step / 2 + Math.PI / 2);
    g.fillStyle = "#ffffff";
    g.strokeStyle = "#ffffff";
    g.textAlign = "center";
    g.textBaseline = "middle";
    let font = 64;
    g.font = `800 ${font}px ${fontFamily()}`;
    while (g.measureText(sector.label.toUpperCase()).width > R * 0.62 && font > 36) {
      font -= 4;
      g.font = `800 ${font}px ${fontFamily()}`;
    }
    g.shadowColor = "rgba(0,0,0,0.55)";
    g.shadowBlur = 10;
    g.fillText(sector.label.toUpperCase(), 0, -R * 0.78);
    g.translate(0, -R * 0.55);
    roomMark(g, sector.symbol, R * 0.1);
    g.restore();
  });
  // The rim and its studs, and the hub.
  g.lineWidth = 18;
  g.strokeStyle = "#d9a93a";
  g.beginPath();
  g.arc(c, c, R * 0.96, 0, Math.PI * 2);
  g.stroke();
  for (let i = 0; i < sectors.length * 4; i += 1) {
    const a = -Math.PI / 2 + (i * step) / 4;
    g.beginPath();
    g.arc(c + Math.cos(a) * R * 0.96, c + Math.sin(a) * R * 0.96, i % 4 === 0 ? 14 : 8, 0, Math.PI * 2);
    g.fillStyle = i % 4 === 0 ? "#fff3c4" : "#f5d27a";
    g.fill();
  }
  const hub = g.createRadialGradient(c - 20, c - 20, 4, c, c, R * 0.18);
  hub.addColorStop(0, "#fff3c4");
  hub.addColorStop(1, "#9a7424");
  g.beginPath();
  g.arc(c, c, R * 0.16, 0, Math.PI * 2);
  g.fillStyle = hub;
  g.fill();
  const texture = finish(element);
  texture.anisotropy = 8;
  return texture;
}

/** The neon sign of the casino: its name, its slogan, and that the chips are not money. */
export function casinoSignTexture(title: string, slogan: string, note: string) {
  const { element, g } = canvas(1536, 512);
  g.textAlign = "center";
  g.textBaseline = "middle";
  const neon = (text: string, y: number, size: number, colour: string, glow: string, max = 1440) => {
    g.font = `800 ${size}px ${fontFamily()}`;
    while (g.measureText(text).width > max && size > 24) {
      size -= 4;
      g.font = `800 ${size}px ${fontFamily()}`;
    }
    g.shadowColor = glow;
    g.shadowBlur = 28;
    g.fillStyle = colour;
    g.fillText(text, 768, y);
    g.shadowBlur = 8;
    g.fillText(text, 768, y);
    g.shadowBlur = 0;
  };
  neon(title, 150, 120, "#fdf4ff", "#c026d3");
  g.font = `600 52px ${fontFamily()}`;
  g.fillStyle = "#a5f3fc";
  g.fillText(slogan, 768, 310);
  g.font = `700 46px ${fontFamily()}`;
  g.fillStyle = "#fde68a";
  g.fillText(note, 768, 420);
  return finish(element);
}

/**
 * One face of the card dealt in the casino room. Face down: its room, its title, « Année cachée ».
 * Turned over: « Fait réel » or « Souvenir du futur » stamped « SCÉNARIO FICTIF », its year and its rarity.
 * Never the answer before.
 */
export function casinoCardTexture(card: { title: string; roomName: string; revealed: { kind: "reel" | "futur"; year: number; rarity?: string } | null }) {
  const { element, g } = canvas(512, 768);
  const turned = card.revealed;
  const band = !turned ? "#d9a93a" : turned.kind === "reel" ? "#0f766e" : "#4338ca";
  g.fillStyle = "#fbfaf7";
  g.fillRect(0, 0, 512, 768);
  if (!turned) {
    // Face down, a frame of zellige: blue and white diamonds, as on the casino's pages.
    g.fillStyle = ZELLIGE.white;
    g.fillRect(0, 0, 512, 768);
    g.fillStyle = ZELLIGE.blue;
    for (let y = 0; y < 768; y += 24) {
      for (let x = 0; x < 512; x += 24) {
        g.beginPath();
        g.moveTo(x + 12, y);
        g.lineTo(x + 24, y + 12);
        g.lineTo(x + 12, y + 24);
        g.lineTo(x, y + 12);
        g.closePath();
        g.fill();
      }
    }
    g.fillStyle = "#fbfaf7";
    g.fillRect(40, 40, 432, 688);
  }
  g.lineWidth = 18;
  g.strokeStyle = band;
  if (turned?.kind === "futur") g.setLineDash([36, 20]);
  g.strokeRect(16, 16, 480, 736);
  g.setLineDash([]);
  g.textAlign = "center";
  g.textBaseline = "top";
  g.fillStyle = "#4a4f6a";
  g.font = `600 34px ${fontFamily()}`;
  g.fillText(card.roomName, 256, 52);
  if (turned) {
    g.fillStyle = band;
    g.font = `800 40px ${fontFamily()}`;
    g.fillText(turned.kind === "reel" ? "Fait réel" : "Souvenir du futur", 256, 120);
    if (turned.kind === "futur") {
      // The stamp: dashed, a little tilted, as on the casino's page.
      g.save();
      g.translate(256, 186);
      g.rotate(-0.05);
      g.font = `800 30px ${fontFamily()}`;
      const width = g.measureText("SCÉNARIO FICTIF").width + 36;
      g.setLineDash([10, 6]);
      g.lineWidth = 4;
      g.strokeRect(-width / 2, -10, width, 50);
      g.setLineDash([]);
      g.fillText("SCÉNARIO FICTIF", 0, 0);
      g.restore();
    }
    g.fillStyle = "#14172b";
    g.font = `800 150px ${fontFamily()}`;
    g.fillText(String(turned.year), 256, 240);
    if (turned.rarity) {
      g.fillStyle = "#4a4f6a";
      g.font = `700 34px ${fontFamily()}`;
      g.fillText(`Rareté : ${turned.rarity}`, 256, 410);
    }
  } else {
    // The back's pattern: rings of gold, like the wheel's rim.
    g.strokeStyle = "rgba(217,169,58,0.55)";
    g.lineWidth = 6;
    for (const r of [60, 100, 140]) {
      g.beginPath();
      g.arc(256, 300, r, 0, Math.PI * 2);
      g.stroke();
    }
    g.fillStyle = "#d9a93a";
    g.font = `800 64px ${fontFamily()}`;
    g.textBaseline = "middle";
    g.fillText("?", 256, 300);
    g.textBaseline = "top";
  }
  g.fillStyle = "#14172b";
  g.font = `800 44px ${fontFamily()}`;
  const lines = wrap(g, card.title, 430).slice(0, 4);
  lines.forEach((line, i) => g.fillText(line, 256, 480 + i * 52));
  if (!turned) {
    g.fillStyle = "#4a4f6a";
    g.font = `600 32px ${fontFamily()}`;
    g.fillText("Année cachée", 256, 690);
  }
  return finish(element);
}

/**
 * A floating screen of the casino: a hologram's frame, a title, a line under it, and an optional third line.
 * Used above each station and at the entrance.
 */
export function casinoScreenTexture(title: string, line: string, note = "", colour = "#22d3ee") {
  const { element, g } = canvas(1024, 512);
  g.fillStyle = "rgba(8,12,30,0.82)";
  g.fillRect(0, 0, 1024, 512);
  g.strokeStyle = colour;
  g.lineWidth = 10;
  g.strokeRect(14, 14, 996, 484);
  g.textAlign = "center";
  g.textBaseline = "middle";
  let size = 96;
  g.font = `800 ${size}px ${fontFamily()}`;
  while (g.measureText(title).width > 940 && size > 40) {
    size -= 4;
    g.font = `800 ${size}px ${fontFamily()}`;
  }
  g.shadowColor = colour;
  g.shadowBlur = 24;
  g.fillStyle = "#ffffff";
  g.fillText(title, 512, note ? 150 : 190);
  g.shadowBlur = 0;
  g.fillStyle = "#cecbf6";
  g.font = `600 44px ${fontFamily()}`;
  wrap(g, line, 900)
    .slice(0, 3)
    .forEach((text, i) => g.fillText(text, 512, (note ? 260 : 310) + i * 56));
  if (note) {
    g.fillStyle = "#fde68a";
    g.font = `700 40px ${fontFamily()}`;
    g.fillText(note, 512, 440);
  }
  return finish(element);
}

/** Nova's speech bubble in the casino room: a rounded hologram panel with a short line, its tail pointing down. */
export function novaBubbleTexture(text: string) {
  const { element, g } = canvas(1024, 384);
  const r = 48;
  g.beginPath();
  g.moveTo(r + 12, 12);
  g.arcTo(1012, 12, 1012, 300, r);
  g.arcTo(1012, 300, 12, 300, r);
  g.lineTo(560, 300);
  g.lineTo(512, 370);
  g.lineTo(464, 300);
  g.arcTo(12, 300, 12, 12, r);
  g.arcTo(12, 12, 1012, 12, r);
  g.closePath();
  g.fillStyle = "rgba(6,24,38,0.88)";
  g.fill();
  g.strokeStyle = "#67e8f9";
  g.lineWidth = 8;
  g.stroke();
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = "#ffffff";
  g.font = `600 50px ${fontFamily()}`;
  const lines = wrap(g, text, 920).slice(0, 3);
  const top = 156 - ((lines.length - 1) * 64) / 2;
  lines.forEach((line, i) => g.fillText(line, 512, top + i * 64));
  return finish(element);
}

/** One tile of zellige (zellige.ts), to repeat: an eight-pointed blue star with copper edges on white, and small blue squares between. */
export function zelligeTexture() {
  const { element, g } = canvas(256, 256);
  g.fillStyle = ZELLIGE.white;
  g.fillRect(0, 0, 256, 256);
  const star = (cx: number, cy: number, outer: number, inner: number, fill: string) => {
    g.beginPath();
    starPoints(cx, cy, outer, inner).forEach(([x, y], i) => (i === 0 ? g.moveTo(x, y) : g.lineTo(x, y)));
    g.closePath();
    g.fillStyle = fill;
    g.fill();
    g.strokeStyle = ZELLIGE.copper;
    g.lineWidth = 5;
    g.stroke();
  };
  star(128, 128, 104, 62, ZELLIGE.blue);
  star(128, 128, 40, 24, ZELLIGE.white);
  // The corners: a quarter of a diamond on each, so tiles join into small squares.
  g.fillStyle = ZELLIGE.blue;
  for (const [x, y] of [
    [0, 0],
    [256, 0],
    [0, 256],
    [256, 256],
  ]) {
    g.beginPath();
    g.moveTo(x, y - 30);
    g.lineTo(x + 30, y);
    g.lineTo(x, y + 30);
    g.lineTo(x - 30, y);
    g.closePath();
    g.fill();
  }
  const texture = finish(element);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

/** A door of Sidi Bou Said: blue, arched, in a white frame, with black studs drawing an arch and a star. */
export function sidiBouSaidDoorTexture() {
  const { element, g } = canvas(512, 960);
  const arch = (inset: number) => {
    const r = 256 - inset;
    g.beginPath();
    g.moveTo(inset, 960);
    g.lineTo(inset, 256);
    g.arc(256, 256, r, Math.PI, 0);
    g.lineTo(512 - inset, 960);
    g.closePath();
  };
  arch(0);
  g.fillStyle = "#f8fafc";
  g.fill();
  arch(44);
  g.fillStyle = "#1e5fbf";
  g.fill();
  g.strokeStyle = "#0f3b7a";
  g.lineWidth = 6;
  g.stroke();
  // The studs: along the arch, down both sides, and a star in the middle.
  g.fillStyle = "#111827";
  const stud = (x: number, y: number) => {
    g.beginPath();
    g.arc(x, y, 7, 0, Math.PI * 2);
    g.fill();
  };
  for (let i = 0; i <= 14; i += 1) {
    const a = Math.PI + (i / 14) * Math.PI;
    stud(256 + Math.cos(a) * 170, 300 + Math.sin(a) * 170);
  }
  for (let y = 330; y <= 900; y += 38) {
    stud(86, y);
    stud(426, y);
  }
  starPoints(256, 560, 110, 62).forEach(([x, y]) => stud(x, y));
  stud(256, 560);
  // A copper knocker.
  g.strokeStyle = ZELLIGE.copper;
  g.lineWidth = 9;
  g.beginPath();
  g.arc(380, 640, 24, 0, Math.PI * 2);
  g.stroke();
  return finish(element);
}

// ---- The casino hall's materials (casino-materials.ts): each texture is one tile, drawn the same on every visit --------

/** A seeded pseudo-random generator (mulberry32): the same grain and nap on every visit. */
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Adds a fine noise to every pixel (fibres, nap, grain): `amount` is the spread of the brightness, ± in 0–255. */
function grain(g: CanvasRenderingContext2D, width: number, height: number, amount: number, seed: number) {
  const random = seeded(seed);
  const image = g.getImageData(0, 0, width, height);
  const data = image.data;
  for (let i = 0; i < data.length; i += 4) {
    const n = (random() - 0.5) * 2 * amount;
    data[i] = Math.max(0, Math.min(255, data[i] + n));
    data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + n));
    data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + n));
  }
  g.putImageData(image, 0, 0);
}

function tile(element: HTMLCanvasElement, anisotropy = 8) {
  const texture = finish(element);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = anisotropy;
  return texture;
}

/** An eight-pointed star outline on the canvas path (zellige's star), ready to fill or stroke. */
function starPath(g: CanvasRenderingContext2D, cx: number, cy: number, outer: number, inner: number) {
  g.beginPath();
  starPoints(cx, cy, outer, inner).forEach(([x, y], i) => (i === 0 ? g.moveTo(x, y) : g.lineTo(x, y)));
  g.closePath();
}

/**
 * The casino's carpet, one tile (about 1.2 m): deep navy, a lattice of thin muted-gold lines, an eight-pointed star in
 * teal ringed with gold at the middle and a quarter of one at each corner (they join into whole stars), and the fibres.
 */
export function casinoCarpetTexture() {
  const S = 1024;
  const { element, g } = canvas(S, S);
  g.fillStyle = "#0d1530";
  g.fillRect(0, 0, S, S);
  const gold = "#b8933a";
  const teal = "#1f6f78";
  // The lattice: diamonds from the middle of each side, and a fine square frame where the tiles meet.
  g.strokeStyle = gold;
  g.globalAlpha = 0.38;
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(S / 2, 0);
  g.lineTo(S, S / 2);
  g.lineTo(S / 2, S);
  g.lineTo(0, S / 2);
  g.closePath();
  g.stroke();
  g.globalAlpha = 0.35;
  g.lineWidth = 3;
  g.strokeRect(0, 0, S, S);
  g.globalAlpha = 1;
  // The stars: the middle one, and the corners' quarters.
  const star = (cx: number, cy: number, outer: number) => {
    starPath(g, cx, cy, outer, outer * 0.62);
    g.fillStyle = teal;
    g.globalAlpha = 0.55;
    g.fill();
    g.globalAlpha = 0.7;
    g.strokeStyle = gold;
    g.lineWidth = 7;
    g.stroke();
    starPath(g, cx, cy, outer * 0.42, outer * 0.26);
    g.fillStyle = "#0d1530";
    g.fill();
    g.lineWidth = 4;
    g.stroke();
    g.globalAlpha = 1;
    g.fillStyle = gold;
    g.beginPath();
    g.arc(cx, cy, outer * 0.07, 0, Math.PI * 2);
    g.fill();
  };
  star(S / 2, S / 2, 220);
  for (const [x, y] of [[0, 0], [S, 0], [0, S], [S, S]]) star(x, y, 120);
  // Small gold diamonds where the lattice crosses the sides.
  g.fillStyle = gold;
  g.globalAlpha = 0.75;
  for (const [x, y] of [[S / 2, 0], [S, S / 2], [S / 2, S], [0, S / 2]]) {
    g.beginPath();
    g.moveTo(x, y - 22);
    g.lineTo(x + 22, y);
    g.lineTo(x, y + 22);
    g.lineTo(x - 22, y);
    g.closePath();
    g.fill();
  }
  g.globalAlpha = 1;
  grain(g, S, S, 9, 11);
  return tile(element);
}

/** The fabric of the walls, one tile (about 1.5 m): deep plum, and a damask of stars a few shades lighter, woven in. */
export function damaskTexture() {
  const S = 512;
  const { element, g } = canvas(S, S);
  g.fillStyle = "#2a1233";
  g.fillRect(0, 0, S, S);
  const motif = (cx: number, cy: number, r: number) => {
    g.fillStyle = "#3b1a43";
    starPath(g, cx, cy, r, r * 0.6);
    g.fill();
    g.strokeStyle = "#4a2453";
    g.lineWidth = 3;
    starPath(g, cx, cy, r * 1.25, r * 0.75);
    g.stroke();
    g.fillStyle = "#2a1233";
    starPath(g, cx, cy, r * 0.35, r * 0.2);
    g.fill();
    // A ring of small dots around it, like a woven medallion.
    g.fillStyle = "#3d1c45";
    for (let i = 0; i < 16; i += 1) {
      const a = (i / 16) * Math.PI * 2;
      g.beginPath();
      g.arc(cx + Math.cos(a) * r * 1.55, cy + Math.sin(a) * r * 1.55, r * 0.05, 0, Math.PI * 2);
      g.fill();
    }
  };
  motif(S / 2, S / 2, 92);
  for (const [x, y] of [[0, 0], [S, 0], [0, S], [S, S]]) motif(x, y, 60);
  // The weave: fine vertical threads.
  g.globalAlpha = 0.06;
  g.fillStyle = "#000";
  for (let x = 0; x < S; x += 4) g.fillRect(x, 0, 1, S);
  g.globalAlpha = 1;
  grain(g, S, S, 4, 23);
  return tile(element);
}

/** Walnut, one tile 4 times as long as high (about 2 m by 0.5 m): warm brown with a wavy grain along its length. */
export function walnutTexture() {
  const W = 1024;
  const H = 256;
  const { element, g } = canvas(W, H);
  const random = seeded(37);
  g.fillStyle = "#5a3820";
  g.fillRect(0, 0, W, H);
  // Broad bands of lighter and darker wood, then the fine lines of the grain. Every wave has a whole number of periods
  // along the width, so the tile joins its neighbours without a seam.
  const wave = (y0: number, amplitude: number, periods: number, phase: number) => (x: number) => y0 + amplitude * Math.sin((x / W) * Math.PI * 2 * periods + phase);
  const line = (y: (x: number) => number, width: number, colour: string) => {
    g.strokeStyle = colour;
    g.lineWidth = width;
    g.beginPath();
    g.moveTo(0, y(0));
    for (let x = 8; x <= W; x += 8) g.lineTo(x, y(x));
    g.stroke();
  };
  for (let i = 0; i < 9; i += 1) {
    const dark = i % 2 === 0;
    line(wave(random() * H, 6 + random() * 14, 1 + Math.floor(random() * 2), random() * 6), 14 + random() * 26, dark ? "rgba(40,22,10,0.35)" : "rgba(130,86,50,0.25)");
  }
  for (let i = 0; i < 140; i += 1) {
    const dark = random() < 0.65;
    const alpha = 0.12 + random() * 0.3;
    line(wave(random() * H, 2 + random() * 9, 1 + Math.floor(random() * 3), random() * 6), 0.8 + random() * 2.2, dark ? `rgba(28,14,6,${alpha})` : `rgba(160,110,64,${alpha * 0.6})`);
  }
  grain(g, W, H, 6, 41);
  return tile(element);
}

/** Green baize, one tile (about 0.6 m): `#0f5a43` with a fine nap and a faint mottling. */
export function baizeTexture() {
  const S = 512;
  const { element, g } = canvas(S, S);
  const random = seeded(53);
  g.fillStyle = "#0f5a43";
  g.fillRect(0, 0, S, S);
  // Soft patches, drawn three times over so they wrap at the edges.
  for (let i = 0; i < 40; i += 1) {
    const x = random() * S;
    const y = random() * S;
    const r = 30 + random() * 70;
    const light = random() < 0.5;
    for (const dx of [-S, 0, S]) {
      for (const dy of [-S, 0, S]) {
        const patch = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
        patch.addColorStop(0, light ? "rgba(40,130,96,0.10)" : "rgba(0,30,20,0.12)");
        patch.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = patch;
        g.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
      }
    }
  }
  grain(g, S, S, 10, 59);
  return tile(element);
}

/** Padded oxblood leather, one tile (about 0.3 m): diamond pads, each lit at its middle, soft seams and stitches. */
export function leatherTexture() {
  const S = 512;
  const { element, g } = canvas(S, S);
  g.fillStyle = "#4a1414";
  g.fillRect(0, 0, S, S);
  // The seams run along both diagonals: the pads are the diamonds between them, centred on the middle of each side.
  const pads: [number, number][] = [[S / 2, 0], [0, S / 2], [S, S / 2], [S / 2, S]];
  for (const [cx, cy] of pads) {
    const shine = g.createRadialGradient(cx, cy - 30, 10, cx, cy, S / 2);
    shine.addColorStop(0, "rgba(140,52,44,0.55)");
    shine.addColorStop(0.7, "rgba(74,20,20,0)");
    g.fillStyle = shine;
    g.beginPath();
    g.moveTo(cx, cy - S / 2);
    g.lineTo(cx + S / 2, cy);
    g.lineTo(cx, cy + S / 2);
    g.lineTo(cx - S / 2, cy);
    g.closePath();
    g.fill();
  }
  // The seams between the pads, and a line of stitches beside each.
  g.strokeStyle = "rgba(20,4,4,0.75)";
  g.lineWidth = 6;
  const seams = () => {
    g.beginPath();
    for (const k of [-S, 0, S]) {
      g.moveTo(k, 0);
      g.lineTo(k + S, S);
      g.moveTo(k + S, 0);
      g.lineTo(k, S);
    }
  };
  seams();
  g.stroke();
  g.strokeStyle = "rgba(200,150,120,0.22)";
  g.lineWidth = 2;
  g.setLineDash([9, 7]);
  g.save();
  g.translate(0, 12);
  seams();
  g.stroke();
  g.restore();
  g.setLineDash([]);
  // The buttons where the seams cross.
  for (const [x, y] of [[0, 0], [S, 0], [0, S], [S, S], [S / 2, S / 2]]) {
    g.fillStyle = "rgba(18,4,4,0.9)";
    g.beginPath();
    g.arc(x, y, 10, 0, Math.PI * 2);
    g.fill();
  }
  grain(g, S, S, 7, 67);
  return tile(element);
}

// ─── The roulette table (casino-roulette-table.ts) ──────────────────────────────────────────────────────────────

/**
 * The colours of the three periods on the wheel and the felt, each with the ink of its label (contrast ≥ 4.5:1, checked
 * in casino-roulette-table.test.ts). Colour is never alone: every pocket and zone carries its period's label too.
 */
export const PERIOD_COLOURS: Readonly<Record<PeriodId, { fill: string; ink: string }>> = Object.freeze({
  "2006-2016": { fill: "#1d4ed8", ink: "#ffffff" },
  "2017-2026": { fill: "#0f766e", ink: "#ffffff" },
  "2027-2046": { fill: "#a21caf", ink: "#ffffff" },
});
/** The gold house pockets « 0 » and « 00 », where the ball never lands. */
export const HOUSE_COLOURS = Object.freeze({ fill: "#d9a93a", ink: "#2a1405" });
/** The felt of the roulette's layout, under its white labels. */
export const LAYOUT_FELT = "#0f5a43";
const STAMP = "#e9d5ff"; // the « SCÉNARIO FICTIF » stamp on the dark felt and screens

/**
 * The roulette ring's canvas, as the model's ring reads it (casino-models-report.md): a square canvas left at three's
 * default `flipY = true`, drawn the right way round and seen from above with +z at the bottom. Its centre is at
 * (0.498, 0.501) of the canvas; the coloured pockets lie between radius 0.29 and 0.40 of its width, the labels between
 * 0.40 and 0.49. `uv` is the model's own mapping from the ring's radius (metres) to the canvas radius: the stand-in
 * builds its ring with the same, so both look alike.
 */
export const RING_CANVAS = Object.freeze({
  size: 1024,
  centre: Object.freeze([0.498, 0.501] as const),
  pockets: Object.freeze([0.285, 0.4] as const),
  labels: Object.freeze([0.4, 0.495] as const),
  uv: Object.freeze([
    [0.1684, 0.2907],
    [0.1883, 0.4042],
    [0.1906, 0.4091],
    [0.1929, 0.4148],
    [0.2115, 0.4593],
    [0.2201, 0.4854],
  ] as const),
});

/**
 * Where slot `slot` is drawn on the ring's canvas: its angle as the canvas measures it (`arc`, y down), seen from above
 * with +z at the bottom. A point at rotor angle a (three's rotation.y: (cos a, −sin a) in x, z) lies on the canvas in
 * the direction (cos a, −sin a) (canvas y is the wheel's z): the canvas angle is −a. Slot 0 is straight down.
 */
export function ringCanvasAngle(slot: number): number {
  return wrapAngle(-slotAngle(slot));
}

/** The canvas radius (a share of its width) that the ring's radius `r` (metres) is mapped to: linear between the model's rings. */
export function ringUvRadius(r: number): number {
  const rings = RING_CANVAS.uv;
  if (r <= rings[0][0]) return rings[0][1];
  for (let i = 1; i < rings.length; i++) {
    const [r1, u1] = rings[i];
    if (r <= r1) {
      const [r0, u0] = rings[i - 1];
      return u0 + ((u1 - u0) * (r - r0)) / (r1 - r0);
    }
  }
  return rings[rings.length - 1][1];
}

/**
 * The uv of the point of the ring at rotor angle `a` and radius `r` (metres), for a canvas at `flipY = true` (uv y up
 * from the canvas's bottom row): the stand-in's ring reads its canvas exactly as the model's does.
 */
export function ringUv(a: number, r: number): [number, number] {
  const rho = ringUvRadius(r);
  const [cx, cy] = RING_CANVAS.centre;
  // On the canvas (y down): (cx + ρ cos a, cy − ρ sin a); uv y = 1 − canvas y.
  return [cx + rho * Math.cos(a), 1 - (cy - rho * Math.sin(a))];
}

/**
 * The roulette's ring of 38 pockets, drawn for the model's `roulette-ring` and the stand-in's ring alike: each slot of
 * RING in its period's colour with its short label (« 06–16 »), « 0 » and « 00 » in gold, brass frets between them.
 * Labels lie along the ring, their tops towards the middle, so the pockets nearest the visitor read upright.
 */
export function rouletteRingTexture(): THREE.CanvasTexture {
  const S = RING_CANVAS.size;
  const { element, g } = canvas(S, S);
  const cx = RING_CANVAS.centre[0] * S;
  const cy = RING_CANVAS.centre[1] * S;
  const [inner, middle] = RING_CANVAS.pockets.map((f) => f * S);
  const outer = RING_CANVAS.labels[1] * S;
  g.fillStyle = "#1a1208";
  g.fillRect(0, 0, S, S);
  const half = Math.PI / RING.length;
  const labelR = ((RING_CANVAS.labels[0] + RING_CANVAS.labels[1]) / 2) * S;
  const width = 2 * labelR * Math.sin(half) * 0.9; // the label's room along the ring
  RING.forEach((slot, i) => {
    const a = ringCanvasAngle(i);
    const colours = slot.kind === "house" ? HOUSE_COLOURS : PERIOD_COLOURS[slot.period];
    g.beginPath();
    g.arc(cx, cy, outer, a - half, a + half);
    g.arc(cx, cy, inner, a + half, a - half, true);
    g.closePath();
    g.fillStyle = colours.fill;
    g.fill();
    // The pocket a shade deeper than its number band.
    g.beginPath();
    g.arc(cx, cy, middle, a - half, a + half);
    g.arc(cx, cy, inner, a + half, a - half, true);
    g.closePath();
    g.fillStyle = "rgba(0,0,0,0.22)";
    g.fill();
    g.save();
    g.translate(cx + labelR * Math.cos(a), cy + labelR * Math.sin(a));
    g.rotate(a - Math.PI / 2);
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = colours.ink;
    let size = slot.kind === "house" ? 40 : 30;
    g.font = `800 ${size}px ${fontFamily()}`;
    while (g.measureText(slot.label).width > width && size > 14) {
      size -= 1;
      g.font = `800 ${size}px ${fontFamily()}`;
    }
    g.fillText(slot.label, 0, 0);
    g.restore();
  });
  // The brass: frets between the pockets, a line between the pockets and their labels, and both edges.
  g.strokeStyle = "#e3b54a";
  g.lineWidth = 4;
  for (let i = 0; i < RING.length; i++) {
    const a = ringCanvasAngle(i) + half;
    g.beginPath();
    g.moveTo(cx + inner * Math.cos(a), cy + inner * Math.sin(a));
    g.lineTo(cx + outer * Math.cos(a), cy + outer * Math.sin(a));
    g.stroke();
  }
  for (const r of [inner, middle, outer]) {
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.stroke();
  }
  const texture = finish(element);
  texture.anisotropy = 8;
  return texture;
}

/**
 * The roulette's betting layout, on the felt beside the wheel: three zones side by side, left to right 2006–2016,
 * 2017–2026 and 2027–2046 (the keys 1, 2, 3 and ← →). `metres` is the felt's size (across, from far to near); each
 * zone's box is in shares of the canvas, from its top-left (the far left corner of the felt as the visitor sees it).
 */
export const ROULETTE_LAYOUT = Object.freeze({
  metres: Object.freeze([0.72, 0.58] as const),
  px: Object.freeze([1024, 824] as const),
  zones: Object.freeze(
    PERIODS.map((p, i) => {
      const margin = 28 / 1024;
      const gap = 22 / 1024;
      const w = (1 - 2 * margin - 2 * gap) / 3;
      return Object.freeze({ period: p.id, x0: margin + i * (w + gap), x1: margin + i * (w + gap) + w, y0: 28 / 824, y1: 1 - 28 / 824 });
    }),
  ),
});

/** The roulette's felt: the three zones, each with its colour, short label, years and nature; 2027–2046 dashed and stamped. */
export function rouletteLayoutTexture(): THREE.CanvasTexture {
  const [W, H] = ROULETTE_LAYOUT.px;
  const { element, g } = canvas(W, H);
  g.fillStyle = LAYOUT_FELT;
  g.fillRect(0, 0, W, H);
  grain(g, W, H, 6, 71);
  g.textAlign = "center";
  g.textBaseline = "middle";
  for (const zone of ROULETTE_LAYOUT.zones) {
    const period = periodOf(zone.period);
    const colours = PERIOD_COLOURS[zone.period];
    const x0 = zone.x0 * W;
    const x1 = zone.x1 * W;
    const y0 = zone.y0 * H;
    const y1 = zone.y1 * H;
    const w = x1 - x0;
    const mid = (x0 + x1) / 2;
    // The colour band at the top, with the short label written on the wheel's pockets.
    g.fillStyle = colours.fill;
    g.fillRect(x0, y0, w, 132);
    g.fillStyle = colours.ink;
    g.font = `800 ${fitSize(g, PERIOD_SHORT[zone.period], 800, 84, w - 40)}px ${fontFamily()}`;
    g.fillText(PERIOD_SHORT[zone.period], mid, y0 + 70);
    // The years, then what the period gives.
    g.fillStyle = "#ffffff";
    const [from, to] = period.label.split("–");
    g.font = `800 ${fitSize(g, `${from}–`, 800, 72, w - 40)}px ${fontFamily()}`;
    g.fillText(`${from}–`, mid, y0 + 214);
    g.fillText(to, mid, y0 + 292);
    g.font = `600 32px ${fontFamily()}`;
    const nature = period.fictional ? ["Souvenirs", "du futur,", "scénarios", "fictifs"] : ["Faits", "réels,", "sourcés"];
    nature.forEach((line, k) => g.fillText(line, mid, y0 + 372 + k * 38));
    g.font = `700 28px ${fontFamily()}`;
    g.fillStyle = "#fde68a";
    g.fillText(`Mise\u00a0: ${ROULETTE_COST}\u00a0jetons`, mid, y1 - 40);
    // The frame: solid white for the real periods, dashed for the imagined one, as on /table/roulette.
    g.strokeStyle = period.fictional ? STAMP : "#ffffff";
    g.lineWidth = 6;
    g.setLineDash(period.fictional ? [22, 14] : []);
    g.strokeRect(x0 + 3, y0 + 3, w - 6, y1 - y0 - 6);
    g.setLineDash([]);
    if (period.fictional) stamp(g, mid, y1 - 120, w - 48, -0.06);
  }
  const texture = finish(element);
  texture.anisotropy = 8;
  return texture;
}

/** The largest font size, from `size` down in steps of 2 to 20, at which `text` fits in `width`. */
function fitSize(g: CanvasRenderingContext2D, text: string, weight: number, size: number, width: number): number {
  for (; size > 20; size -= 2) {
    g.font = `${weight} ${size}px ${fontFamily()}`;
    if (g.measureText(text).width <= width) break;
  }
  return size;
}

/** The « SCÉNARIO FICTIF » stamp, as on /table/roulette (FictionStamp): a dashed frame, slightly turned, centred at x, y. */
export function stamp(g: CanvasRenderingContext2D, x: number, y: number, maxWidth: number, turn: number): void {
  const text = "SCÉNARIO FICTIF";
  g.save();
  g.translate(x, y);
  g.rotate(turn);
  g.textAlign = "center";
  g.textBaseline = "middle";
  const size = fitSize(g, text, 800, 30, maxWidth - 28);
  g.font = `800 ${size}px ${fontFamily()}`;
  const w = g.measureText(text).width + 28;
  const h = size + 22;
  g.strokeStyle = STAMP;
  g.lineWidth = 4;
  g.setLineDash([10, 6]);
  g.strokeRect(-w / 2, -h / 2, w, h);
  g.setLineDash([]);
  g.fillStyle = STAMP;
  g.fillText(text, 0, 2);
  g.restore();
}
