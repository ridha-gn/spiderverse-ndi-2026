// The hall of « Le Mur de l'Oubli », drawn in code (where everything stands: mur-hall-plan.ts):
// a giant crescent moon under a ceiling of stars, a path of years on the floor that lights up under the
// visitor's feet, the eight museum pieces the bricks are shaped like, the memories' photos along the side
// walls, and the record board by the door. All made by the team; the photos are the ones the wall shows
// when a brick breaks (public/mur-photos, credited in CREDITS.md).

import * as THREE from "three";
import { clientLogger } from "@/lib/logger/client";
import { PIECE_COLOURS, type Piece } from "../../(app)/mur/_lib/art";
import { currentPrefs } from "../../(app)/mur/_lib/prefs";
import { pictureUrl } from "../../(app)/mur/_lib/pictures";
import { ball, box, cyl, mat } from "./kit";
import { glowTexture, signTexture } from "./textures";
import type { Arcade, Exhibit } from "./mur-3d";
import {
  BOARD,
  FRAMES,
  HALL,
  MOON,
  PIECE_NAMES,
  PLINTH,
  TIMELINE,
  boardLines,
  frameSpots,
  plinthCollider,
  plinthSpots,
  stoneGlow,
  yearStones,
} from "./mur-hall-plan";
import type { Look } from "./world";

const COMPONENT = "Musée 3D · Salle du Mur";
const FONT = 'Inter, "Segoe UI", system-ui, sans-serif';
const FUTUR_LABEL = "Souvenir du futur — imaginé";

export type MurHall = {
  group: THREE.Group;
  /** The ceiling of stars, for the room's shell. */
  ceiling: THREE.Material;
  colliders: { x0: number; x1: number; z0: number; z1: number }[];
  tick(time: number, dt: number, look?: Look): void;
};

export type HallOptions = {
  exhibits: ReadonlyMap<string, Exhibit>;
  arcade: Arcade;
  reducedMotion: boolean;
  highQuality: boolean;
};

function canvas(width: number, height: number) {
  const element = document.createElement("canvas");
  element.width = width;
  element.height = height;
  const g = element.getContext("2d");
  if (!g) throw new Error("Canvas 2D indisponible");
  return { element, g };
}

function texture(element: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(element);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** A fixed pseudo-random number from an index: the same sky and the same moon on every visit. */
const rand = (i: number) => {
  const x = Math.sin(i * 91.345 + 7.7) * 43758.5453;
  return x - Math.floor(x);
};

/** Writes `text` as large as it fits in `width`, from `size` down. */
function fit(g: CanvasRenderingContext2D, text: string, weight: number, size: number, width: number) {
  let s = size;
  g.font = `${weight} ${s}px ${FONT}`;
  while (s > 10 && g.measureText(text).width > width) {
    s -= 2;
    g.font = `${weight} ${s}px ${FONT}`;
  }
}

/** The night sky of the ceiling, one picture for the whole of it (no tiles, so no seams): stars of every size and a faint milky band. */
function skyTexture(stars: number, highQuality: boolean) {
  // The ceiling is 16 m (x, the picture's width) by 20 m (z, its height).
  const k = highQuality ? 100 : 56;
  const W = Math.round(HALL.w * k);
  const H = Math.round(HALL.d * k);
  const { element, g } = canvas(W, H);
  g.fillStyle = "#080b1e";
  g.fillRect(0, 0, W, H);
  const band = g.createLinearGradient(0, H, W, 0);
  band.addColorStop(0.3, "rgba(120,130,220,0)");
  band.addColorStop(0.5, "rgba(150,160,240,0.14)");
  band.addColorStop(0.7, "rgba(120,130,220,0)");
  g.fillStyle = band;
  g.fillRect(0, 0, W, H);
  const unit = k / 100;
  for (let i = 0; i < stars; i += 1) {
    const x = rand(i) * W;
    const y = rand(i + 5000) * H;
    const big = rand(i + 9000);
    const r = (big > 0.97 ? 2.6 : big > 0.85 ? 1.6 : 0.9) * Math.max(1, unit * 1.4);
    g.fillStyle = big > 0.93 ? "rgba(255,236,200,0.95)" : big > 0.6 ? "rgba(220,228,255,0.85)" : "rgba(200,210,255,0.55)";
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
    if (big > 0.97) {
      g.fillStyle = "rgba(255,240,210,0.16)";
      g.beginPath();
      g.arc(x, y, r * 3.5, 0, Math.PI * 2);
      g.fill();
    }
  }
  return texture(element);
}

/** The moon's surface: pale grey, darker seas and craters with a light rim. */
function moonTexture() {
  const { element, g } = canvas(512, 256);
  g.fillStyle = "#cfd2d8";
  g.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 9; i += 1) {
    g.fillStyle = "rgba(120,126,140,0.35)";
    g.beginPath();
    g.ellipse(rand(i + 300) * 512, 40 + rand(i + 400) * 176, 30 + rand(i + 500) * 50, 20 + rand(i + 600) * 30, rand(i) * 3, 0, Math.PI * 2);
    g.fill();
  }
  for (let i = 0; i < 70; i += 1) {
    const x = rand(i + 700) * 512;
    const y = 12 + rand(i + 800) * 232;
    const r = 2 + rand(i + 900) ** 2 * 16;
    g.fillStyle = "rgba(90,96,110,0.45)";
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "rgba(245,246,250,0.5)";
    g.lineWidth = Math.max(1, r * 0.18);
    g.beginPath();
    g.arc(x + r * 0.15, y + r * 0.15, r, Math.PI * 0.9, Math.PI * 1.9);
    g.stroke();
  }
  return texture(element);
}

/** A stone of the path of years: the year large, its edge teal for the real years, dashed violet for the imagined ones. */
function stoneTexture(year: number, futur: boolean) {
  const { element, g } = canvas(512, 212);
  const c = PIECE_COLOURS[futur ? "futur" : "reel"];
  g.fillStyle = "#141626";
  g.fillRect(0, 0, 512, 212);
  g.strokeStyle = c.object;
  g.lineWidth = 8;
  if (futur) g.setLineDash([22, 14]);
  g.strokeRect(10, 10, 492, 192);
  g.setLineDash([]);
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = c.light;
  g.font = `800 112px ${FONT}`;
  g.fillText(String(year), 256, futur ? 92 : 106);
  if (futur) {
    g.fillStyle = c.edge;
    fit(g, FUTUR_LABEL, 600, 28, 440);
    g.fillText(FUTUR_LABEL, 256, 168);
  }
  return texture(element);
}

/** The caption under a photo: the memory's title and its year, and « Souvenir du futur — imaginé » when it is. */
function captionTexture(exhibit: Exhibit) {
  const { element, g } = canvas(512, 150);
  g.fillStyle = "#14172b";
  g.fillRect(0, 0, 512, 150);
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = "#f8fafc";
  fit(g, exhibit.title, 700, 40, 480);
  g.fillText(exhibit.title, 256, 42);
  g.fillStyle = exhibit.kind === "futur" ? PIECE_COLOURS.futur.edge : PIECE_COLOURS.reel.light;
  const line = exhibit.kind === "futur" ? `${exhibit.year} · ${FUTUR_LABEL}` : String(exhibit.year);
  fit(g, line, 600, 32, 480);
  g.fillText(line, 256, 106);
  return texture(element);
}

/** The record board: its title and two lines, light on dark blue. */
function drawBoard(g: CanvasRenderingContext2D, lines: string[]) {
  g.fillStyle = "#0f1226";
  g.fillRect(0, 0, 640, 384);
  g.strokeStyle = "#c0703a";
  g.lineWidth = 10;
  g.strokeRect(5, 5, 630, 374);
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = "#ffb27a";
  g.font = `800 60px ${FONT}`;
  g.fillText("Records du Mur", 320, 78);
  g.fillStyle = "#f8fafc";
  lines.forEach((line, i) => {
    fit(g, line, 600, 44, 580);
    g.fillText(line, 320, 196 + i * 86);
  });
}

/** The eight pieces, about 70 cm high, standing on the plinth's top (y = 0 here). */
function buildPiece(piece: Piece, materials: { body: THREE.Material; accent: THREE.Material; metal: THREE.Material; paper: THREE.Material }) {
  const g = new THREE.Group();
  const { body, accent, metal, paper } = materials;
  switch (piece) {
    case "fusee": {
      cyl(g, 0.12, 0.12, 0.46, body, 0, 0.33, 0, 20);
      cyl(g, 0, 0.12, 0.24, accent, 0, 0.68, 0, 20);
      for (let i = 0; i < 3; i += 1) {
        const fin = box(g, 0.02, 0.18, 0.14, accent, 0, 0.17, 0);
        fin.rotation.y = (i * Math.PI * 2) / 3;
        fin.translateZ(0.15);
      }
      ball(g, 0.045, metal, 0, 0.44, 0.115, 12);
      cyl(g, 0.08, 0.1, 0.1, metal, 0, 0.05, 0, 16);
      break;
    }
    case "satellite": {
      box(g, 0.24, 0.24, 0.24, body, 0, 0.42, 0);
      for (const side of [-1, 1]) {
        box(g, 0.3, 0.01, 0.2, accent, side * 0.3, 0.42, 0);
        cyl(g, 0.012, 0.012, 0.1, metal, side * 0.15, 0.42, 0, 8).rotation.z = Math.PI / 2;
      }
      const dish = cyl(g, 0.12, 0.02, 0.06, metal, 0, 0.6, 0, 20);
      dish.rotation.x = 0.4;
      cyl(g, 0.01, 0.01, 0.3, metal, 0, 0.15, 0, 8);
      cyl(g, 0.1, 0.12, 0.03, metal, 0, 0.015, 0, 16);
      break;
    }
    case "globe": {
      ball(g, 0.24, body, 0, 0.42, 0, 32);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.012, 8, 48, Math.PI * 1.2), metal);
      ring.position.set(0, 0.42, 0);
      ring.rotation.set(0, Math.PI / 2, -0.4 + Math.PI / 2);
      g.add(ring);
      cyl(g, 0.02, 0.02, 0.14, metal, 0, 0.1, 0, 8);
      cyl(g, 0.1, 0.13, 0.04, metal, 0, 0.02, 0, 20);
      break;
    }
    case "vase": {
      const profile = [
        [0.0, 0],
        [0.1, 0],
        [0.16, 0.12],
        [0.2, 0.3],
        [0.13, 0.5],
        [0.08, 0.6],
        [0.12, 0.68],
        [0.11, 0.7],
      ].map(([x, y]) => new THREE.Vector2(x, y));
      const vase = new THREE.Mesh(new THREE.LatheGeometry(profile, 32), body);
      vase.material.side = THREE.DoubleSide;
      g.add(vase);
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.195, 0.012, 8, 40), accent);
      band.rotation.x = Math.PI / 2;
      band.position.y = 0.3;
      g.add(band);
      break;
    }
    case "tableau": {
      for (const side of [-1, 1]) {
        const leg = cyl(g, 0.012, 0.012, 0.8, metal, side * 0.18, 0.38, 0.05, 8);
        leg.rotation.z = side * -0.12;
      }
      cyl(g, 0.012, 0.012, 0.7, metal, 0, 0.33, -0.15, 8).rotation.x = 0.35;
      const frame = new THREE.Group();
      frame.position.set(0, 0.5, 0.08);
      frame.rotation.x = -0.12;
      g.add(frame);
      box(frame, 0.56, 0.42, 0.04, accent);
      const { element, g: p } = canvas(256, 192);
      const sky = p.createLinearGradient(0, 0, 0, 192);
      sky.addColorStop(0, "#1e2a6e");
      sky.addColorStop(1, "#f59e0b");
      p.fillStyle = sky;
      p.fillRect(0, 0, 256, 192);
      p.fillStyle = "#fde68a";
      p.beginPath();
      p.arc(170, 96, 26, 0, Math.PI * 2);
      p.fill();
      p.fillStyle = "#0f5f58";
      p.beginPath();
      p.moveTo(0, 192);
      p.quadraticCurveTo(80, 90, 150, 150);
      p.quadraticCurveTo(210, 110, 256, 140);
      p.lineTo(256, 192);
      p.fill();
      const canvasMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.34), new THREE.MeshStandardMaterial({ map: texture(element), roughness: 0.8 }));
      canvasMesh.position.z = 0.021;
      frame.add(canvasMesh);
      box(g, 0.44, 0.03, 0.06, metal, 0, 0.27, 0.07);
      break;
    }
    case "buste": {
      cyl(g, 0.12, 0.15, 0.1, metal, 0, 0.05, 0, 20);
      const chest = ball(g, 0.2, body, 0, 0.28, 0, 24);
      chest.scale.set(1.15, 0.7, 0.62);
      cyl(g, 0.06, 0.07, 0.12, body, 0, 0.44, 0, 16);
      const head = ball(g, 0.13, body, 0, 0.6, 0, 24);
      head.scale.set(0.9, 1.1, 1);
      ball(g, 0.03, body, 0, 0.6, 0.12, 8);
      break;
    }
    case "parchemin": {
      const stand = box(g, 0.5, 0.04, 0.34, metal, 0, 0.36, 0);
      stand.rotation.x = -0.45;
      cyl(g, 0.02, 0.03, 0.34, metal, 0, 0.17, 0, 10);
      const sheet = new THREE.Group();
      sheet.position.set(0, 0.42, 0.02);
      sheet.rotation.x = -0.45;
      g.add(sheet);
      box(sheet, 0.42, 0.006, 0.3, paper);
      for (const end of [-1, 1]) {
        const roll = cyl(sheet, 0.035, 0.035, 0.48, accent, 0, 0.02, end * 0.16, 14);
        roll.rotation.z = Math.PI / 2;
      }
      for (let i = 0; i < 4; i += 1) box(sheet, 0.3 - (i % 2) * 0.08, 0.002, 0.012, accent, -((i % 2) * 0.04), 0.004, -0.09 + i * 0.06);
      break;
    }
    case "cristal": {
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), accent);
      gem.scale.set(1, 1.6, 1);
      gem.position.y = 0.42;
      g.add(gem);
      for (let i = 0; i < 3; i += 1) {
        const small = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), accent);
        small.scale.set(1, 1.7, 1);
        small.position.set(Math.cos(i * 2.1) * 0.17, 0.12, Math.sin(i * 2.1) * 0.17);
        small.rotation.z = Math.cos(i * 2.1) * 0.4;
        g.add(small);
      }
      cyl(g, 0.16, 0.2, 0.05, metal, 0, 0.025, 0, 6);
      break;
    }
  }
  return g;
}

export function buildMurHall(options: HallOptions): MurHall {
  const { exhibits, arcade, reducedMotion, highQuality } = options;
  const group = new THREE.Group();
  const colliders: MurHall["colliders"] = [];
  const spinning: THREE.Object3D[] = [];

  // The ceiling: a night sky; it is lit by nothing but itself.
  const ceiling = new THREE.MeshBasicMaterial({ map: skyTexture(highQuality ? 1400 : 800, highQuality), toneMapped: false });

  // The moon, hanging from the sky on a thin cable: a sphere lit from one side, so the walk sees a crescent.
  const moon = new THREE.Group();
  moon.position.set(MOON.x, MOON.y, MOON.z);
  group.add(moon);
  const surface = new THREE.Mesh(
    new THREE.SphereGeometry(MOON.r, highQuality ? 48 : 28, highQuality ? 32 : 18),
    new THREE.ShaderMaterial({
      uniforms: {
        map: { value: moonTexture() },
        // Where its sun is: to the left and behind it, seen from the door; the dark side keeps a faint earthshine.
        sun: { value: new THREE.Vector3(-0.82, 0.22, -0.52).normalize() },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormal;
        void main() {
          vUv = uv;
          vNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform sampler2D map;
        uniform vec3 sun;
        varying vec2 vUv;
        varying vec3 vNormal;
        void main() {
          vec3 surface = texture2D(map, vUv).rgb;
          float day = smoothstep(-0.08, 0.35, dot(normalize(vNormal), sun));
          vec3 earthshine = vec3(0.05, 0.07, 0.13);
          gl_FragColor = vec4(surface * (earthshine + day * vec3(1.05, 1.0, 0.94)), 1.0);
          #include <colorspace_fragment>
        }`,
    }),
  );
  moon.add(surface);
  const halo = new THREE.Mesh(
    new THREE.PlaneGeometry(MOON.r * 5, MOON.r * 5),
    new THREE.MeshBasicMaterial({ map: glowTexture("180,200,255"), transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
  );
  halo.position.z = -MOON.r - 0.2;
  moon.add(halo);
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, HALL.high - MOON.y - MOON.r), mat(0x9aa0aa, 0.4, 0.8));
  cable.position.set(MOON.x, (HALL.high + MOON.y + MOON.r) / 2, MOON.z);
  group.add(cable);

  // Now and then a shooting star crosses the sky (never with reduced motion).
  const streakCanvas = canvas(256, 16);
  const streakGradient = streakCanvas.g.createLinearGradient(0, 0, 256, 0);
  streakGradient.addColorStop(0, "rgba(255,255,255,0)");
  streakGradient.addColorStop(1, "rgba(255,255,255,1)");
  streakCanvas.g.fillStyle = streakGradient;
  streakCanvas.g.fillRect(0, 6, 256, 4);
  const streak = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 0.06),
    new THREE.MeshBasicMaterial({ map: texture(streakCanvas.element), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
  );
  streak.rotation.x = Math.PI / 2;
  streak.visible = false;
  group.add(streak);
  let shootingIn = 6;
  let shooting = -1;
  const shot = { x: 0, z: 0, dx: 0, dz: 0 };

  // The path of years down the middle of the room, and the glow under each stone.
  const stones = yearStones().map((stone, i) => {
    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(TIMELINE.w, TIMELINE.d),
      new THREE.MeshBasicMaterial({ map: stoneTexture(stone.year, stone.futur), toneMapped: false, color: 0x8a8a8a }),
    );
    plate.rotation.x = -Math.PI / 2;
    plate.position.set(0, 0.012 + i * 0.0005, stone.z);
    group.add(plate);
    const light = new THREE.Mesh(
      new THREE.PlaneGeometry(TIMELINE.w * 1.6, TIMELINE.d * 2.2),
      new THREE.MeshBasicMaterial({
        map: glowTexture(stone.futur ? "139,132,245" : "45,212,191"),
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    light.rotation.x = -Math.PI / 2;
    light.position.set(0, 0.02 + i * 0.0005, stone.z);
    group.add(light);
    return { stone, plate, light, lit: 0 };
  });

  // The eight museum pieces on their plinths, their names facing the walk.
  const stoneMat = mat(0x2a2733, 0.7);
  const capMat = mat(0x3b3746, 0.45, 0.2);
  const reel = PIECE_COLOURS.reel;
  const futur = PIECE_COLOURS.futur;
  const pieceMaterials = {
    body: mat(new THREE.Color(reel.object).getHex(), 0.35, 0.35, { emissive: new THREE.Color(reel.dark).getHex(), emissiveIntensity: 0.5 }),
    accent: mat(new THREE.Color(futur.object).getHex(), 0.3, 0.4, { emissive: new THREE.Color(futur.dark).getHex(), emissiveIntensity: 0.6 }),
    metal: mat(0xd6c08a, 0.3, 0.9),
    paper: mat(0xf3ecd8, 0.85),
  };
  for (const spot of plinthSpots()) {
    box(group, PLINTH.size, PLINTH.height, PLINTH.size, stoneMat, spot.x, PLINTH.height / 2, spot.z);
    box(group, PLINTH.size + 0.08, 0.06, PLINTH.size + 0.08, capMat, spot.x, PLINTH.height + 0.03, spot.z);
    const piece = buildPiece(spot.piece, pieceMaterials);
    piece.position.set(spot.x, PLINTH.height + 0.06, spot.z);
    piece.rotation.y = rand(spot.z * 10 + spot.side) * Math.PI * 2;
    group.add(piece);
    spinning.push(piece);
    const pool = new THREE.Mesh(
      new THREE.PlaneGeometry(1.1, 1.1),
      new THREE.MeshBasicMaterial({ map: glowTexture("94,234,212"), transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
    );
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(spot.x, PLINTH.height + 0.065, spot.z);
    group.add(pool);
    const label = new THREE.Mesh(
      new THREE.PlaneGeometry(0.7, 0.22),
      new THREE.MeshBasicMaterial({ map: signTexture(PIECE_NAMES[spot.piece], "Pièce du Mur"), transparent: true, toneMapped: false }),
    );
    // The face towards the walk: +x for the left row, -x for the right one.
    label.rotation.y = (-spot.side * Math.PI) / 2;
    label.position.set(spot.x - spot.side * (PLINTH.size / 2 + 0.006), 0.72, spot.z);
    group.add(label);
    colliders.push(plinthCollider(spot));
  }

  // The memories' photos along the side walls, oldest by the door, in gilded frames with their captions.
  const loader = new THREE.TextureLoader();
  const frameMat = mat(0xb08d4a, 0.35, 0.85);
  const items = [...exhibits].map(([id, exhibit]) => ({ id, ...exhibit }));
  for (const spot of frameSpots(items)) {
    const frame = new THREE.Group();
    frame.position.set(spot.x, FRAMES.y, spot.z);
    frame.rotation.y = (spot.side * Math.PI) / 2;
    group.add(frame);
    box(frame, FRAMES.w + 0.14, FRAMES.h + 0.14, 0.05, frameMat);
    const picture = new THREE.MeshBasicMaterial({ color: 0x1b1e33, toneMapped: false });
    const photo = new THREE.Mesh(new THREE.PlaneGeometry(FRAMES.w, FRAMES.h), picture);
    photo.position.z = 0.03;
    frame.add(photo);
    const url = pictureUrl(spot.item.id);
    loader.load(
      url,
      (t) => {
        t.colorSpace = THREE.SRGBColorSpace;
        picture.map = t;
        picture.color.set(0xe8e8e8);
        picture.needsUpdate = true;
      },
      undefined,
      (error) => clientLogger.warn(COMPONENT, "Photo du souvenir indisponible : le cadre reste sombre", { url, error: String(error) }),
    );
    const caption = new THREE.Mesh(new THREE.PlaneGeometry(FRAMES.w + 0.14, (FRAMES.w + 0.14) * (150 / 512)), new THREE.MeshBasicMaterial({ map: captionTexture(spot.item), toneMapped: false }));
    caption.position.set(0, -FRAMES.h / 2 - 0.3, 0.02);
    frame.add(caption);
  }

  // The record board by the door: the best score kept in this browser, and the game on the screen.
  const boardCanvas = canvas(640, 384);
  const boardTexture = texture(boardCanvas.element);
  const board = new THREE.Group();
  board.position.set(BOARD.x, BOARD.y, BOARD.z);
  board.rotation.y = -Math.PI / 2;
  group.add(board);
  box(board, BOARD.w + 0.12, BOARD.h + 0.12, 0.05, frameMat);
  const boardFace = new THREE.Mesh(new THREE.PlaneGeometry(BOARD.w, BOARD.h), new THREE.MeshBasicMaterial({ map: boardTexture, toneMapped: false }));
  boardFace.position.z = 0.03;
  board.add(boardFace);
  let shown = "";
  let boardClock = 1;
  const refreshBoard = () => {
    const game = arcade.game();
    const lines = boardLines(currentPrefs().best, game.opened, game.total);
    const key = lines.join("|");
    if (key === shown) return;
    shown = key;
    drawBoard(boardCanvas.g, lines);
    boardTexture.needsUpdate = true;
  };
  refreshBoard();

  // The hall's own lights: a warm one over the walk, the archives and the screen have theirs.
  const lamp = new THREE.PointLight(0xffd9b0, highQuality ? 26 : 18, 14, 1.4);
  lamp.position.set(0, 7.2, -4.5);
  group.add(lamp);

  group.traverse((o) => {
    if (o instanceof THREE.Mesh) o.receiveShadow = true;
  });

  return {
    group,
    ceiling,
    colliders,
    tick(time, dt, look) {
      // The stones light up under the visitor's feet, and fade behind them.
      const z = look ? look.z : 1;
      const onPath = look ? Math.abs(look.x) < 2.5 : false;
      const k = reducedMotion ? 1 : 1 - Math.exp(-dt * 6);
      for (const s of stones) {
        const goal = onPath ? stoneGlow(s.stone, z) : 0;
        s.lit += (goal - s.lit) * k;
        (s.light.material as THREE.MeshBasicMaterial).opacity = 0.12 + s.lit * 0.75;
        (s.plate.material as THREE.MeshBasicMaterial).color.setScalar(0.55 + s.lit * 0.45);
      }
      boardClock += dt;
      if (boardClock > 0.5) {
        boardClock = 0;
        refreshBoard();
      }
      if (reducedMotion) return;
      surface.rotation.y += dt * 0.05;
      moon.position.y = MOON.y + Math.sin(time * 0.4) * 0.06;
      for (const p of spinning) p.rotation.y += dt * 0.3;
      // The shooting star: a few seconds apart, from one side of the sky to the other.
      if (shooting < 0) {
        shootingIn -= dt;
        if (shootingIn <= 0) {
          shooting = 0;
          const angle = rand(time) * Math.PI * 2;
          shot.dx = Math.cos(angle);
          shot.dz = Math.sin(angle);
          shot.x = -shot.dx * 4 + (rand(time + 1) - 0.5) * 6;
          shot.z = -HALL.d / 2 - shot.dz * 4 + (rand(time + 2) - 0.5) * 8;
          streak.rotation.set(Math.PI / 2, 0, angle);
          streak.visible = true;
        }
      } else {
        shooting += dt;
        const t = shooting / 1.1;
        streak.position.set(shot.x + shot.dx * t * 9, HALL.high - 0.05, shot.z + shot.dz * t * 9);
        (streak.material as THREE.MeshBasicMaterial).opacity = Math.sin(Math.min(1, t) * Math.PI) * 0.9;
        if (t >= 1) {
          shooting = -1;
          shootingIn = 7 + rand(time + 3) * 9;
          streak.visible = false;
        }
      }
    },
  };
}
