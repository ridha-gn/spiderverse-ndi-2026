// The textures of the five exhibition rooms' own scenery (room-decor.ts), drawn on a
// canvas at load time like every texture of the museum: no image file, no licence
// to track, no text (only shapes, so nothing here needs a source).

import * as THREE from "three";
import { ROOM_H } from "./plan";
import { SANTE } from "./room-decor-plan";
import type { Theme } from "./themes";

/** Pixels per metre on the walls. */
const PX = 128;

function canvas(width: number, height: number) {
  const element = document.createElement("canvas");
  element.width = width;
  element.height = height;
  const g = element.getContext("2d");
  if (!g) throw new Error("Canvas 2D indisponible");
  return { element, g };
}

function finish(element: HTMLCanvasElement) {
  const texture = new THREE.CanvasTexture(element);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** The same pseudo-random numbers every time, so that a room looks the same at every visit. */
function seeded(seed: number) {
  let s = seed;
  return (min = 0, max = 1) => {
    s = (s * 16807) % 2147483647;
    return min + ((s - 1) / 2147483646) * (max - min);
  };
}

export type WallDress = {
  texture: THREE.CanvasTexture;
  /** The texture repeats every `period` metres along a wall; it covers the wall's whole height once. */
  period: number;
};

/**
 * The walls of a room, from the floor to the ceiling. Wall pieces map it in metres (see `paintWall`),
 * so that the joints of panels or tiles run on from one piece of wall to the next.
 */
export function wallTexture(style: Theme["walls"]): WallDress {
  const period = { "hull-panels": 2.4, tiles: 0.9, slats: 1.2, "grid-glass": 1.2, plaster: 2.9 }[style];
  const width = Math.round(period * PX);
  const height = Math.round(ROOM_H * PX);
  const { element, g } = canvas(width, height);
  const rand = seeded(7);
  const yOf = (metres: number) => height - metres * PX; // canvas y runs down from the ceiling
  if (style === "hull-panels") {
    // Espace: riveted plates of a ship's hull, darker near the floor, a lit handrail line.
    g.fillStyle = "#23263f";
    g.fillRect(0, 0, width, height);
    const rows = [0, 1.1, 2.4, 3.7, ROOM_H];
    for (let r = 0; r < rows.length - 1; r += 1) {
      for (let c = 0; c < 2; c += 1) {
        const x = c * (width / 2);
        const top = yOf(rows[r + 1]);
        const h = (rows[r + 1] - rows[r]) * PX;
        const shade = r === 0 ? 26 : 34 + Math.round(rand(-4, 4));
        g.fillStyle = `rgb(${shade},${shade + 3},${shade + 22})`;
        g.fillRect(x + 2, top + 2, width / 2 - 4, h - 4);
        // Brushed lines.
        g.strokeStyle = "rgba(255,255,255,0.035)";
        for (let i = 0; i < 18; i += 1) {
          const ly = top + rand(4, h - 4);
          g.beginPath();
          g.moveTo(x + 4, ly);
          g.lineTo(x + width / 2 - 4, ly);
          g.stroke();
        }
        // Rivets along the edges.
        g.fillStyle = "rgba(190,200,255,0.28)";
        for (let i = 8; i < width / 2 - 4; i += 18) {
          for (const ry of [top + 7, top + h - 7]) {
            g.beginPath();
            g.arc(x + i, ry, 1.6, 0, Math.PI * 2);
            g.fill();
          }
        }
      }
    }
    g.fillStyle = "rgba(10,10,20,0.9)";
    for (const m of rows) g.fillRect(0, yOf(m) - 2, width, 4);
    g.fillRect(0, 0, 3, height);
    g.fillRect(width / 2 - 2, 0, 4, height);
    // A thin line of light at waist height, like the guide strip of a corridor.
    g.fillStyle = "rgba(150,160,255,0.55)";
    g.fillRect(0, yOf(1.1) - 1, width, 2);
  } else if (style === "tiles") {
    // Santé: white glazed tiles up to the panel's height, a teal band, then a soft painted teal.
    const tileTop = yOf(SANTE.tiles);
    const paint = g.createLinearGradient(0, 0, 0, tileTop);
    paint.addColorStop(0, "#2c5f60");
    paint.addColorStop(1, "#3d7372");
    g.fillStyle = paint;
    g.fillRect(0, 0, width, tileTop);
    g.fillStyle = "#b9cdca"; // grout
    g.fillRect(0, tileTop, width, height - tileTop);
    const tile = SANTE.tile * PX;
    for (let y = tileTop; y < height - 1; y += tile) {
      for (let x = 0; x < width - 1; x += tile) {
        const v = 236 + Math.round(rand(-5, 4));
        g.fillStyle = `rgb(${v - 6},${v},${v - 2})`;
        g.fillRect(x + 1.5, y + 1.5, tile - 3, tile - 3);
        g.fillStyle = "rgba(255,255,255,0.55)"; // glaze
        g.fillRect(x + 4, y + 4, tile * 0.5, 2);
      }
    }
    g.fillStyle = "#1f8f86";
    g.fillRect(0, tileTop - 0.07 * PX, width, 0.07 * PX);
    g.fillStyle = "#e9f6f4";
    g.fillRect(0, tileTop - 0.085 * PX, width, 2);
  } else if (style === "slats") {
    // Planète: warm wooden slats, a dark gap between each.
    g.fillStyle = "#1a120b";
    g.fillRect(0, 0, width, height);
    const slat = 0.12 * PX;
    for (let x = 0; x < width; x += slat) {
      const r = 92 + Math.round(rand(-14, 14));
      g.fillStyle = `rgb(${r},${Math.round(r * 0.68)},${Math.round(r * 0.44)})`;
      g.fillRect(x + 2, 0, slat - 4, height);
      g.strokeStyle = "rgba(0,0,0,0.18)";
      for (let i = 0; i < 4; i += 1) {
        const lx = x + rand(4, slat - 4);
        g.beginPath();
        g.moveTo(lx, 0);
        g.lineTo(lx + rand(-2, 2), height);
        g.stroke();
      }
    }
    // Darker under the glass roof's shadow line.
    const shade = g.createLinearGradient(0, 0, 0, height);
    shade.addColorStop(0, "rgba(0,0,0,0.45)");
    shade.addColorStop(0.3, "rgba(0,0,0,0)");
    g.fillStyle = shade;
    g.fillRect(0, 0, width, height);
  } else if (style === "grid-glass") {
    // Numérique: dark smoked glass with a fine cyan grid.
    const glassShade = g.createLinearGradient(0, 0, 0, height);
    glassShade.addColorStop(0, "#0c1424");
    glassShade.addColorStop(1, "#101a2e");
    g.fillStyle = glassShade;
    g.fillRect(0, 0, width, height);
    g.strokeStyle = "rgba(103,232,249,0.16)";
    g.lineWidth = 1;
    for (let x = 0; x <= width; x += 0.3 * PX) {
      g.beginPath();
      g.moveTo(x + 0.5, 0);
      g.lineTo(x + 0.5, height);
      g.stroke();
    }
    for (let y = height; y >= 0; y -= 0.3 * PX) {
      g.beginPath();
      g.moveTo(0, y + 0.5);
      g.lineTo(width, y + 0.5);
      g.stroke();
    }
    g.fillStyle = "rgba(103,232,249,0.45)";
    g.fillRect(0, yOf(2.6), width, 2);
  } else {
    // Société: warm lime plaster, mottled, with a darker band at the foot of the wall.
    g.fillStyle = "#6a4334";
    g.fillRect(0, 0, width, height);
    for (let i = 0; i < 900; i += 1) {
      g.fillStyle = `rgba(${rand() > 0.5 ? "255,220,180" : "40,20,10"},${rand(0.02, 0.06)})`;
      const r = rand(6, 26);
      g.beginPath();
      g.arc(rand(0, width), rand(0, height), r, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = "#3a2219";
    g.fillRect(0, yOf(1.0), width, 1.0 * PX);
    g.fillStyle = "rgba(255,210,150,0.35)";
    g.fillRect(0, yOf(1.0) - 3, width, 3);
  }
  const texture = finish(element);
  texture.wrapS = THREE.RepeatWrapping;
  return { texture, period };
}

/**
 * Maps a wall piece's texture in metres: `along` is where the piece starts along its wall (its u = 0),
 * `y0` the height of its bottom edge. Works for planes and for boxes (every face is mapped alike).
 */
export function paintWall(geometry: THREE.BufferGeometry, dress: WallDress, along: number, length: number, y0: number, height: number) {
  const uv = geometry.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i += 1) {
    uv.setXY(i, (along + uv.getX(i) * length) / dress.period, (y0 + uv.getY(i) * height) / ROOM_H);
  }
  uv.needsUpdate = true;
  return geometry;
}

/** What a porthole looks out on: deep space, and the Earth's edge or a nebula. */
export function portholeTexture(view: "earth" | "nebula") {
  const size = 256;
  const { element, g } = canvas(size, size);
  const rand = seeded(view === "earth" ? 3 : 11);
  g.fillStyle = "#02030a";
  g.fillRect(0, 0, size, size);
  for (let i = 0; i < 140; i += 1) {
    g.fillStyle = `rgba(255,255,255,${rand(0.3, 1)})`;
    g.fillRect(rand(0, size), rand(0, size), rand(0.6, 1.8), rand(0.6, 1.8));
  }
  if (view === "earth") {
    const cx = size * 0.72;
    const cy = size * 1.15;
    const r = size * 0.75;
    const sea = g.createRadialGradient(cx - r * 0.3, cy - r * 0.5, r * 0.2, cx, cy, r);
    sea.addColorStop(0, "#3d7bd8");
    sea.addColorStop(1, "#0b2a66");
    g.fillStyle = sea;
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "rgba(90,140,80,0.8)";
    for (let i = 0; i < 9; i += 1) {
      g.beginPath();
      g.ellipse(rand(40, 240), rand(150, 250), rand(10, 34), rand(6, 16), rand(0, 3), 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = "rgba(255,255,255,0.5)";
    for (let i = 0; i < 12; i += 1) {
      g.beginPath();
      g.ellipse(rand(20, 250), rand(140, 250), rand(12, 40), rand(3, 7), rand(-0.4, 0.4), 0, Math.PI * 2);
      g.fill();
    }
    // The thin blue line of the atmosphere.
    g.strokeStyle = "rgba(140,200,255,0.8)";
    g.lineWidth = 4;
    g.beginPath();
    g.arc(cx, cy, r + 2, 0, Math.PI * 2);
    g.stroke();
  } else {
    for (let i = 0; i < 10; i += 1) {
      const x = rand(40, 216);
      const y = rand(40, 216);
      const r = rand(30, 90);
      const cloud = g.createRadialGradient(x, y, 0, x, y, r);
      const hue = i % 3 === 0 ? "200,110,255" : i % 3 === 1 ? "90,160,255" : "255,120,170";
      cloud.addColorStop(0, `rgba(${hue},0.35)`);
      cloud.addColorStop(1, `rgba(${hue},0)`);
      g.fillStyle = cloud;
      g.fillRect(0, 0, size, size);
    }
  }
  return finish(element);
}

/** Leaves for the living walls and the vines: transparent around them. */
export function leavesTexture() {
  const size = 256;
  const { element, g } = canvas(size, size);
  const rand = seeded(5);
  for (let i = 0; i < 260; i += 1) {
    const x = rand(0, size);
    const y = rand(0, size);
    const l = rand(10, 22);
    const green = Math.round(rand(90, 190));
    g.fillStyle = `rgb(${Math.round(green * 0.35)},${green},${Math.round(green * 0.45)})`;
    g.save();
    g.translate(x, y);
    g.rotate(rand(0, Math.PI * 2));
    g.beginPath();
    g.ellipse(0, 0, l, l * 0.45, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "rgba(0,0,0,0.25)";
    g.beginPath();
    g.moveTo(-l, 0);
    g.lineTo(l, 0);
    g.stroke();
    g.restore();
  }
  const texture = finish(element);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

/** A screen of scrolling code: lines of digits and brackets, no words. Repeats vertically. */
export function codeTexture() {
  const width = 512;
  const height = 512;
  const { element, g } = canvas(width, height);
  const rand = seeded(13);
  g.fillStyle = "#04121a";
  g.fillRect(0, 0, width, height);
  g.font = "600 18px ui-monospace, monospace";
  const glyphs = "01{}[]<>=+-*/;:()#$&|0110";
  for (let line = 0; line < 22; line += 1) {
    const indent = Math.round(rand(0, 4)) * 22;
    let text = "";
    const length = Math.round(rand(6, 28));
    for (let i = 0; i < length; i += 1) text += rand() > 0.2 ? glyphs[Math.floor(rand(0, glyphs.length))] : " ";
    g.fillStyle = rand() > 0.8 ? "#fbbf6b" : rand() > 0.5 ? "#67e8f9" : "#9fe7c0";
    g.fillText(text, 16 + indent, 22 + line * 23);
  }
  const texture = finish(element);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

/** The round mosaic of the agora: rings of small warm tiles around a sun. */
export function mosaicTexture() {
  const size = 512;
  const { element, g } = canvas(size, size);
  const rand = seeded(17);
  const c = size / 2;
  g.fillStyle = "#2a1a12";
  g.fillRect(0, 0, size, size);
  const colours = ["#c2703d", "#e2a85a", "#f1dfbf", "#8c3b2a", "#d48b48", "#5d7a6a"];
  for (let ring = 0; ring < 14; ring += 1) {
    const r = 18 + ring * 17;
    const count = Math.round((2 * Math.PI * r) / 15);
    const colour = colours[ring % colours.length];
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2 + (ring % 2) * 0.1;
      g.save();
      g.translate(c + Math.cos(angle) * r, c + Math.sin(angle) * r);
      g.rotate(angle);
      g.fillStyle = ring % 4 === 3 && i % 2 ? "#f1dfbf" : colour;
      g.globalAlpha = rand(0.8, 1);
      g.fillRect(-6, -6, 12, 12);
      g.restore();
    }
  }
  g.globalAlpha = 1;
  // A sun in the middle, its rays reaching out: everyone gathered around it.
  g.fillStyle = "#f2b45a";
  g.beginPath();
  for (let i = 0; i < 24; i += 1) {
    const angle = (i / 24) * Math.PI * 2;
    const r = i % 2 === 0 ? 46 : 26;
    g[i === 0 ? "moveTo" : "lineTo"](c + Math.cos(angle) * r, c + Math.sin(angle) * r);
  }
  g.closePath();
  g.fill();
  g.strokeStyle = "#f1dfbf";
  g.lineWidth = 4;
  g.beginPath();
  g.arc(c, c, size / 2 - 6, 0, Math.PI * 2);
  g.stroke();
  return finish(element);
}

/** A soft vertical beam of sunlight: bright at the top, fading towards the floor. */
export function sunbeamTexture() {
  const { element, g } = canvas(64, 256);
  const fade = g.createLinearGradient(0, 0, 0, 256);
  fade.addColorStop(0, "rgba(255,214,150,0.9)");
  fade.addColorStop(1, "rgba(255,214,150,0)");
  g.fillStyle = fade;
  g.fillRect(0, 0, 64, 256);
  const edges = g.createLinearGradient(0, 0, 64, 0);
  edges.addColorStop(0, "rgba(0,0,0,1)");
  edges.addColorStop(0.25, "rgba(0,0,0,0)");
  edges.addColorStop(0.75, "rgba(0,0,0,0)");
  edges.addColorStop(1, "rgba(0,0,0,1)");
  g.globalCompositeOperation = "destination-out";
  g.fillStyle = edges;
  g.fillRect(0, 0, 64, 256);
  return finish(element);
}
