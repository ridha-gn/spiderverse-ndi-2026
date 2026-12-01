// Textures drawn on a canvas at load time: no image files to download, no
// licences to track. Everything written here is real text from the museum.

import * as THREE from "three";

const fontFamily = () => getComputedStyle(document.body).fontFamily || "system-ui, sans-serif";

function canvas(width: number, height: number) {
  const element = document.createElement("canvas");
  element.width = width;
  element.height = height;
  const context = element.getContext("2d");
  if (!context) throw new Error("Canvas 2D indisponible");
  return { element, g: context };
}

function finish(element: HTMLCanvasElement) {
  const texture = new THREE.CanvasTexture(element);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function wrap(g: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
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
  g.font = `800 100px ${fontFamily()}`;
  g.fillText(String(year), 44, 22);
  g.fillStyle = band;
  g.font = `700 30px ${fontFamily()}`;
  g.fillText(kind === "reel" ? "✓ Fait réel" : "✦ Souvenir du futur — imaginé", 300, 58);
  g.fillStyle = "#14172b";
  g.font = `700 42px ${fontFamily()}`;
  wrap(g, title, 690)
    .slice(0, 3)
    .forEach((line, index) => g.fillText(line, 44, 140 + index * 50));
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
    g.fillText(subtitle, 512, 240);
  }
  return finish(element);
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

/** What you see at the end of a doorway: light coming from the room beyond. */
export function portalTexture(open: boolean) {
  const { element, g } = canvas(256, 512);
  const gradient = g.createLinearGradient(0, 0, 0, 512);
  if (open) {
    gradient.addColorStop(0, "#1b1e4a");
    gradient.addColorStop(0.55, "#6b74e8");
    gradient.addColorStop(1, "#e8ecff");
  } else {
    gradient.addColorStop(0, "#090a12");
    gradient.addColorStop(1, "#1a1c2e");
  }
  g.fillStyle = gradient;
  g.fillRect(0, 0, 256, 512);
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
