// « Cyber Escape Challenge »: the security room of the Archives in 3D, 20 m by 14 m, built into a group from
// the plan in soc-layout.ts. The same room stands behind the balcony's door in the museum (gallery-rooms.ts)
// and on the game's page (security-room.ts). Every object can be used: the five equipments open the game's
// views, the decoration says a line (src/app/cyber-escape/_lib/decor.ts). The room follows the mission:
// status lights, the CCTV wall fading with the meter, the clock, the archive lockers opened, the door open.
// Loaded lazily with three.js; everything is drawn here, no file to download.

import * as THREE from "three";
import { EQUIPMENT, HOSTS, INCIDENT_ID, RULES, wallClock, type EquipmentId, type EquipmentState, type Stage } from "@/app/cyber-escape/_lib/game";
import { DECOR } from "@/app/cyber-escape/_lib/decor";
import { CCTV_FEEDS, RACKS, cctvPan, cctvShot, counterSign, type CounterSignLine } from "@/app/cyber-escape/_lib/room-life";
import { clientLogger } from "@/lib/logger/client";
import { LOCKERS, LOCKER_COLUMNS, LOCKER_ROWS, closeLockers, lockerCell, lockerVersion, openedLockers } from "@/app/cyber-escape/_lib/lockers";
import { escapeView } from "@/app/cyber-escape/_lib/client";
import { CYBER_ORDER, cyberStates, decorOf, lockLabel, type CyberLock } from "../_lib/cyber";
import { ball, box, cyl, mat, part } from "./kit";
import { masonryTexture } from "./textures";
import type { QuestSubject } from "./quest-world";
import type { Target } from "./world";
import { LOCKER_UNIT, SOC, SOC_COLLIDERS, SOC_SPAWN, socSpots } from "./soc-layout";
import type { Box } from "./walker";

export type SecurityRoomState = { meter: number; elapsed: number; stage: Stage; states: Record<EquipmentId, EquipmentState> };

export type SocRoom = {
  colliders: Box[];
  /** Invisible boxes the player aims at; `userData.target` is a `verrou` target whose lock is a CyberLock. */
  interactables: THREE.Object3D[];
  /** Where the camera goes for each object: ids `verrou:<lock>`. */
  subjects: QuestSubject[];
  spawn: { x: number; z: number; yaw: number };
  setState(state: SecurityRoomState): void;
  /** The museum only knows which equipment is done: the room changes to match it. */
  setProgress(solved: readonly string[]): void;
  /** The object under the player's aim, highlighted (its plate). */
  setAim(lock: CyberLock | null): void;
  /** The coffee machine on the game's page (room-life.ts): the cup fills while it brews, steams when ready. */
  setCoffee(phase: "idle" | "brewing" | "ready", filled: number): void;
  /** Where the server racks hum from, and where the coffee machine and the snacks stand (for placed sounds). */
  racks: THREE.Vector3;
  coffeeAt: THREE.Vector3;
  snacksAt: THREE.Vector3;
  tick(time: number, dt: number): void;
};

const H = SOC.h;
const N = -SOC.d; // the north wall
const STATE_COLOUR: Record<EquipmentState, number> = { locked: 0xff4b3e, open: 0xfbbf24, solved: 0x3ee08f };

function paper(width: number, height: number) {
  const element = document.createElement("canvas");
  element.width = width;
  element.height = height;
  const g = element.getContext("2d");
  if (!g) throw new Error("2D canvas unavailable");
  const texture = new THREE.CanvasTexture(element);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return { element, g, texture };
}

const lit = (color: number) => new THREE.MeshBasicMaterial({ color, toneMapped: false });

/** A plate floating above an equipment: its name and its state. */
function plate(name: string) {
  const { g, texture, element } = paper(512, 128);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false }));
  sprite.scale.set(1.2, 0.3, 1);
  sprite.renderOrder = 10;
  const draw = (state: EquipmentState, aimed: boolean) => {
    g.clearRect(0, 0, element.width, element.height);
    g.fillStyle = aimed ? "rgba(20,60,60,0.92)" : "rgba(5,10,14,0.82)";
    g.beginPath();
    g.roundRect(6, 6, 500, 116, 18);
    g.fill();
    g.lineWidth = 4;
    g.strokeStyle = aimed ? "#5eead4" : "#1c3a44";
    g.stroke();
    g.fillStyle = `#${STATE_COLOUR[state].toString(16).padStart(6, "0")}`;
    g.beginPath();
    g.arc(46, 64, 14, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#e6fffb";
    g.font = "bold 38px ui-monospace, monospace";
    g.textBaseline = "middle";
    g.fillText(name, 78, 48, 410);
    g.fillStyle = "#9cc4bc";
    g.font = "28px ui-monospace, monospace";
    g.fillText(state === "locked" ? "VERROUILLÉ" : state === "solved" ? "ACCESS GRANTED" : "à utiliser", 78, 90, 410);
    texture.needsUpdate = true;
  };
  return { sprite, draw };
}

/** The numbers of the archive lockers, 1 to 24, on cream plates: one canvas, each plate shows its own cell. */
function lockerNumbers() {
  const { g, texture } = paper(512, 256);
  for (let n = 1; n <= LOCKERS; n += 1) {
    const x = ((n - 1) % 6) * 85;
    const y = Math.floor((n - 1) / 6) * 64;
    g.fillStyle = "#f6f1e3";
    g.fillRect(x, y, 85, 64);
    g.strokeStyle = "#8a7a5c";
    g.lineWidth = 4;
    g.strokeRect(x + 3, y + 3, 79, 58);
    g.fillStyle = "#14172b";
    g.font = "bold 40px ui-monospace, monospace";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(String(n), x + 42.5, y + 34);
  }
  return (n: number) => {
    const cell = texture.clone();
    cell.repeat.set(85 / 512, 64 / 256);
    cell.offset.set((((n - 1) % 6) * 85) / 512, 1 - (Math.floor((n - 1) / 6) + 1) * (64 / 256));
    cell.needsUpdate = true;
    return cell;
  };
}

/**
 * The LED sign above the coffee counter: each line lit dot by dot, like a real LED panel. The words are drawn
 * on a hidden canvas first; every 5-pixel cell where a letter passes becomes a glowing dot of the line's colour,
 * the others stay as dim, unlit dots.
 */
function counterSignTexture(lines: CounterSignLine[]) {
  const W = 1024;
  const ROW = 200;
  const Hh = 40 + lines.length * ROW;
  const { g, texture } = paper(W, Hh);
  const ink = document.createElement("canvas");
  ink.width = W;
  ink.height = Hh;
  const k = ink.getContext("2d");
  if (!k) return { texture, aspect: W / Hh };
  k.textAlign = "center";
  k.textBaseline = "middle";
  lines.forEach((line, i) => {
    const top = 20 + i * ROW;
    k.fillStyle = line.colour;
    k.font = "900 92px ui-monospace, Consolas, monospace";
    k.fillText(`${line.what} → ${line.gives}`, W / 2, top + 72);
    k.font = "800 54px ui-monospace, Consolas, monospace";
    k.fillText(line.does.toUpperCase(), W / 2, top + 152);
  });
  const pixels = k.getImageData(0, 0, W, Hh).data;
  g.fillStyle = "#05070a";
  g.fillRect(0, 0, W, Hh);
  const CELL = 5;
  for (let y = CELL / 2; y < Hh; y += CELL) {
    for (let x = CELL / 2; x < W; x += CELL) {
      const at = (Math.floor(y) * W + Math.floor(x)) * 4;
      const on = pixels[at + 3] > 90;
      g.fillStyle = on ? `rgb(${pixels[at]},${pixels[at + 1]},${pixels[at + 2]})` : "#11151c";
      g.shadowColor = on ? g.fillStyle : "transparent";
      g.shadowBlur = on ? 6 : 0;
      g.beginPath();
      g.arc(x, y, on ? 2.2 : 1.5, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.shadowBlur = 0;
  g.strokeStyle = "#2a2f38";
  g.lineWidth = 10;
  g.strokeRect(5, 5, W - 10, Hh - 10);
  texture.needsUpdate = true;
  return { texture, aspect: W / Hh };
}

function floorTexture() {
  const { g, texture } = paper(512, 512);
  g.fillStyle = "#1b1f26";
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4; i += 1) {
    for (let j = 0; j < 4; j += 1) {
      g.fillStyle = (i + j) % 2 ? "#21262e" : "#1e232a";
      g.fillRect(i * 128 + 2, j * 128 + 2, 124, 124);
    }
  }
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(SOC.w / 2.4, SOC.d / 2.4);
  return texture;
}

/** A poster: a title in large letters and a short line, on a coloured band. */
function posterTexture(title: string, line: string, colour: string) {
  const { g, texture } = paper(384, 512);
  g.fillStyle = "#f4f1ea";
  g.fillRect(0, 0, 384, 512);
  g.fillStyle = colour;
  g.fillRect(0, 0, 384, 150);
  g.fillStyle = "#ffffff";
  g.font = "bold 40px ui-sans-serif, system-ui, sans-serif";
  g.textBaseline = "middle";
  g.fillText(title, 24, 78, 336);
  g.fillStyle = "#14172b";
  g.font = "26px ui-sans-serif, system-ui, sans-serif";
  const words = line.split(" ");
  let row = "";
  let y = 210;
  for (const word of words) {
    const next = row ? `${row} ${word}` : word;
    if (g.measureText(next).width > 336) {
      g.fillText(row, 24, y);
      row = word;
      y += 38;
    } else row = next;
  }
  g.fillText(row, 24, y);
  g.fillStyle = colour;
  g.font = "bold 22px ui-monospace, monospace";
  g.fillText("SÉCURITÉ · ARCHIVES", 24, 470);
  texture.needsUpdate = true;
  return texture;
}

export function buildSocRoom(group: THREE.Group, options: { reduced: boolean; museum: boolean }): SocRoom {
  const { reduced, museum } = options;

  // ---- The shell (the museum builds its own) and the lights ----
  if (!museum) {
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(SOC.w, SOC.d), mat(0xffffff, 0.75, 0.1, { map: floorTexture() }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.z = N / 2;
    group.add(floor);
    const wallMaterial = mat(0x1a2029, 0.85, 0.05);
    const walls: [number, number, number, number][] = [
      [SOC.w, 0, N, 0],
      [SOC.w, 0, 0, Math.PI],
      [SOC.d, -SOC.w / 2, N / 2, Math.PI / 2],
      [SOC.d, SOC.w / 2, N / 2, -Math.PI / 2],
    ];
    for (const [width, x, z, turn] of walls) {
      const wall = new THREE.Mesh(new THREE.PlaneGeometry(width, H), wallMaterial);
      wall.position.set(x, H / 2, z);
      wall.rotation.y = turn;
      group.add(wall);
    }
    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(SOC.w, SOC.d), mat(0x0d1117, 0.9));
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(0, H, N / 2);
    group.add(ceiling);
    // The way in, closed behind the player on the game's page.
    box(group, 1.3, 2.3, 0.06, mat(0x2c323c, 0.4, 0.7), 0, 1.15, -0.04);
    group.add(new THREE.HemisphereLight(0x7f9fc8, 0x1a1d24, 1.5));
  }
  const panel = lit(0x9fb8c8);
  for (const x of [-6, 0, 6]) for (const z of [-3.5, -10]) box(group, 1.2, 0.02, 0.6, panel, x, H - 0.01, z);
  for (const [x, z, colour, power] of [
    [-5, -4, 0xcfe4ff, 8],
    [5, -4, 0xcfe4ff, 8],
    [0, -10, 0xcfe4ff, 9],
    [0, -12.5, 0x2dd4bf, 6],
    [8, -7, 0x9fb8ff, 6],
    [-8, -3, 0xffd9a0, 6],
    [-8, -6.5, 0xffd9a0, 5],
    [-8, -11, 0xffd9a0, 4.5],
  ] as const) {
    const light = new THREE.PointLight(colour, power, 11, 1.6);
    light.position.set(x, H - 0.5, z);
    group.add(light);
  }
  const tray = mat(0x2b323d, 0.5, 0.6);
  box(group, SOC.w, 0.08, 0.25, tray, 0, H - 0.35, N + 0.2);
  box(group, 0.25, 0.08, SOC.d, tray, SOC.w / 2 - 0.2, H - 0.35, N / 2);

  // ---- Equipment plates and status lights ----
  const plates = new Map<EquipmentId, ReturnType<typeof plate>>();
  const leds = new Map<EquipmentId, THREE.MeshBasicMaterial>();
  const addPlate = (id: EquipmentId, at: [number, number, number]) => {
    const p = plate(EQUIPMENT[id].short);
    p.sprite.position.set(...at);
    group.add(p.sprite);
    p.draw("locked", false);
    plates.set(id, p);
  };
  const statusLed = (id: EquipmentId, parent: THREE.Object3D, x: number, y: number, z: number, size = 0.035, turn = Math.PI / 2) => {
    const material = lit(STATE_COLOUR.locked);
    leds.set(id, material);
    const led = cyl(parent, size, size, 0.02, material, x, y, z, 12);
    led.rotation.x = turn;
  };

  // The SOC-01 desk in the middle of the room, facing the CCTV wall.
  const desk = new THREE.Group();
  desk.position.set(0, 0, -9.3);
  group.add(desk);
  addPlate("web", [0, 2.15, -9.3]);
  box(desk, 2.8, 0.05, 1.0, mat(0x2a2f38, 0.4, 0.3), 0, 0.76, 0);
  for (const x of [-1.35, 1.35]) box(desk, 0.05, 0.74, 0.9, mat(0x1b1f26, 0.6, 0.4), x, 0.37, 0);
  const socScreen = paper(512, 288);
  const drawSoc = (state: EquipmentState) => {
    const g = socScreen.g;
    g.fillStyle = "#03110f";
    g.fillRect(0, 0, 512, 288);
    g.font = "bold 30px ui-monospace, monospace";
    g.fillStyle = state === "solved" ? "#3ee08f" : "#2dd4bf";
    g.fillText(state === "solved" ? "ACCESS GRANTED" : `${HOSTS.soc.name} · veille`, 24, 60);
    g.font = "20px ui-monospace, monospace";
    g.fillStyle = "#9cfbe4";
    const lines = state === "solved" ? ["portail admin : connecté", "message épinglé : lu", "→ mur de l’Oubli"] : ["[ WARN ] srv-memoire-01", "effacements en cours…", "appuyez sur ⏻"];
    lines.forEach((line, i) => g.fillText(line, 24, 120 + i * 36));
    socScreen.texture.needsUpdate = true;
  };
  drawSoc("open");
  for (const [x, turn] of [
    [-0.5, 0.12],
    [0.5, -0.12],
  ] as const) {
    const monitor = new THREE.Group();
    monitor.position.set(x, 0.79, -0.25);
    monitor.rotation.y = turn;
    desk.add(monitor);
    box(monitor, 0.08, 0.28, 0.08, mat(0x14171c, 0.5, 0.6), 0, 0.14, 0);
    box(monitor, 0.92, 0.54, 0.04, mat(0x0c0e12, 0.5, 0.4), 0, 0.55, 0);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.48), new THREE.MeshBasicMaterial({ map: socScreen.texture, toneMapped: false }));
    screen.position.set(0, 0.55, 0.021);
    monitor.add(screen);
  }
  box(desk, 0.9, 0.03, 0.28, mat(0x1d2128, 0.6, 0.3), 0, 0.795, 0.3);
  box(desk, 0.22, 0.48, 0.5, mat(0x111318, 0.4, 0.6), 1.0, 0.24, 0.15);
  statusLed("web", desk, 1.0, 0.4, 0.41, 0.03);
  const chair = mat(0x15181f, 0.7, 0.2);
  box(desk, 0.5, 0.08, 0.5, chair, 0, 0.48, 0.85);
  box(desk, 0.5, 0.6, 0.06, chair, 0, 0.82, 1.1);
  cyl(desk, 0.03, 0.03, 0.42, mat(0x7a808c, 0.3, 0.9), 0, 0.22, 0.85, 8);

  // The CCTV wall: nine cameras filming the museum's other rooms (recorded pictures, looping: not live). Each
  // screen is its own plane: its picture pans by sliding the texture, without redrawing anything, so it stays
  // smooth, and it dissolves into the next room instead of cutting (room-life.ts cctvShot). The names, the clock
  // and the scan lines are a transparent layer in front, redrawn once a second; it also washes the rooms out as
  // the meter falls.
  box(group, 5.6, 3.22, 0.08, mat(0x0b0d11, 0.5, 0.5), 0, 1.95, N + 0.03);
  const WALL_W = 5.4;
  const WALL_H = 3.04;
  const TILE_W = WALL_W / 3;
  const TILE_H = WALL_H / 3;
  const ZOOM = 1.18; // each camera frames a little less than its picture, so it has room to pan
  const TINT = 0xb9d9cf; // the monitors' green cast
  const DARK = 0x0d1418; // a screen whose picture has not arrived yet
  const pictures = new Map<string, THREE.Texture>();
  let feedsRequested = false;
  const loadFeeds = () => {
    if (feedsRequested) return;
    feedsRequested = true;
    for (const feed of CCTV_FEEDS) {
      const image = new Image();
      image.decoding = "async";
      image.onload = () => {
        const texture = new THREE.Texture(image);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = 4;
        texture.needsUpdate = true;
        pictures.set(feed.file, texture);
      };
      image.onerror = () => clientLogger.warn("Cyber Escape · salle 3D", "Image de caméra indisponible : l’écran reste noir", { image: feed.file });
      image.src = feed.file;
    }
  };
  type Screen = { back: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>; front: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>; views: Map<string, THREE.Texture> };
  const screens: Screen[] = Array.from({ length: 9 }, (_, i) => {
    const x = ((i % 3) - 1) * TILE_W;
    const y = 1.95 + (1 - Math.floor(i / 3)) * TILE_H;
    const geometry = new THREE.PlaneGeometry(TILE_W - 0.03, TILE_H - 0.03);
    const back = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: DARK, toneMapped: false }));
    back.position.set(x, y, N + 0.07);
    const front = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: TINT, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
    front.position.set(x, y, N + 0.074);
    front.visible = false;
    group.add(back, front);
    return { back, front, views: new Map() };
  });
  // A screen's own framing of a picture: a copy of its texture (the image is shared, sent to the GPU once).
  const viewOf = (screen: Screen, file: string) => {
    let view = screen.views.get(file);
    if (!view) {
      const picture = pictures.get(file);
      if (!picture) return null;
      view = picture.clone();
      view.repeat.set(1 / ZOOM, 1 / ZOOM);
      screen.views.set(file, view);
    }
    return view;
  };
  const showOn = (material: THREE.MeshBasicMaterial, view: THREE.Texture | null) => {
    if (material.map === view) return;
    material.map = view;
    material.color.setHex(view ? TINT : DARK);
    material.needsUpdate = true;
  };
  const MARGIN = (1 - 1 / ZOOM) / 2;
  const filmScreens = (time: number) => {
    screens.forEach((screen, i) => {
      const shot = cctvShot(i, time);
      const now = viewOf(screen, shot.feed.file);
      const next = shot.mix > 0 ? viewOf(screen, shot.next.file) : null;
      showOn(screen.back.material, now);
      screen.front.visible = next !== null;
      if (next) {
        showOn(screen.front.material, next);
        screen.front.material.opacity = shot.mix;
      }
      const pan = MARGIN * 0.8 * cctvPan(i, time, reduced);
      now?.offset.set(MARGIN + pan, MARGIN);
      next?.offset.set(MARGIN + pan, MARGIN);
    });
  };
  // The layer in front: names, clock, scan lines, the wash; and a REC light per screen that blinks by itself.
  const overlay = paper(1024, 576);
  const overlayPlane = new THREE.Mesh(new THREE.PlaneGeometry(WALL_W, WALL_H), new THREE.MeshBasicMaterial({ map: overlay.texture, transparent: true, depthWrite: false, toneMapped: false }));
  overlayPlane.position.set(0, 1.95, N + 0.078);
  group.add(overlayPlane);
  const CW = 1024 / 3;
  const CH = 576 / 3;
  const toWall = (px: number, py: number) => [-WALL_W / 2 + (px * WALL_W) / 1024, 1.95 + WALL_H / 2 - (py * WALL_H) / 576] as const;
  const recLights = screens.map((_, i) => {
    const dot = new THREE.Mesh(new THREE.CircleGeometry(0.016, 14), lit(0xff3b30));
    const [x, y] = toWall((i % 3) * CW + CW - 44, Math.floor(i / 3) * CH + 19);
    dot.position.set(x, y, N + 0.082);
    group.add(dot);
    return dot;
  });
  let overlayKey = "";
  const drawOverlay = (meter: number, elapsed: number, time: number) => {
    const fade = Math.min(1, Math.max(0, 1 - meter / 100));
    const alarm = meter <= RULES.glitchBelow;
    const labels = screens.map((_, i) => {
      const shot = cctvShot(i, time);
      return (shot.mix < 0.5 ? shot.feed : shot.next).label;
    });
    const key = `${Math.floor(elapsed)}|${Math.round(fade * 40)}|${alarm}|${labels.join(",")}`;
    if (key === overlayKey) return;
    overlayKey = key;
    const g = overlay.g;
    g.clearRect(0, 0, 1024, 576);
    labels.forEach((label, i) => {
      const x0 = (i % 3) * CW;
      const y0 = Math.floor(i / 3) * CH;
      g.fillStyle = `rgba(235,240,240,${Math.min(0.85, fade * 0.9)})`; // L'Effaceur washes the rooms out
      g.fillRect(x0, y0, CW, CH);
      g.fillStyle = "rgba(0,0,0,0.14)";
      for (let y = y0; y < y0 + CH; y += 4) g.fillRect(x0, y, CW, 2);
      g.fillStyle = "rgba(0,0,0,0.55)";
      g.fillRect(x0 + 6, y0 + 6, 236, 26);
      g.fillStyle = alarm && i % 4 === 0 ? "#ff6b5e" : "#d6fff6";
      g.font = "bold 16px ui-monospace, monospace";
      g.fillText(`CAM 0${i + 1} · ${label}`, x0 + 12, y0 + 24);
      g.fillStyle = "#ffd5d2";
      g.font = "bold 13px ui-monospace, monospace";
      g.fillText("REC", x0 + CW - 35, y0 + 24);
      g.fillStyle = "#d6fff6";
      g.font = "14px ui-monospace, monospace";
      g.fillText(wallClock(elapsed), x0 + CW - 84, y0 + CH - 12);
      g.strokeStyle = "#05080b";
      g.lineWidth = 6;
      g.strokeRect(x0, y0, CW, CH);
    });
    overlay.texture.needsUpdate = true;
  };

  // The wall clock above the archive lockers, synchronised with the game.
  const clock = paper(320, 96);
  const clockFace = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.3), new THREE.MeshBasicMaterial({ map: clock.texture, toneMapped: false }));
  clockFace.position.set(-6.5, 3.1, N + 0.07);
  group.add(clockFace);
  box(group, 1.08, 0.36, 0.06, mat(0x0b0d11, 0.4, 0.5), -6.5, 3.1, N + 0.03);
  const drawClock = (elapsed: number) => {
    const g = clock.g;
    g.fillStyle = "#120505";
    g.fillRect(0, 0, 320, 96);
    g.fillStyle = "#ff4b4b";
    g.shadowColor = "#ff2a2a";
    g.shadowBlur = 14;
    g.font = "bold 64px ui-monospace, monospace";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(wallClock(elapsed), 160, 50);
    g.shadowBlur = 0;
    clock.texture.needsUpdate = true;
  };

  // The archive lockers, north-west: a steel cabinet of 24 numbered lockers against a piece of the old museum's
  // wall. The visitor opens them by hand (LockerGate); their doors stay open here, the key's once it is found.
  addPlate("wall", [-6.5, 2.75, -13.3]);
  const masonry = masonryTexture();
  masonry.repeat.set(3, 2);
  const oldWall = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 2.6), mat(0x8c6a58, 0.95, 0, { map: masonry }));
  oldWall.position.set(-6.5, 1.3, N + 0.03);
  group.add(oldWall);
  const lockers = new THREE.Group();
  lockers.position.set(-6.5, LOCKER_UNIT.bottom, N + 0.04);
  group.add(lockers);
  const steelBody = mat(0x3d4551, 0.45, 0.7);
  const steelDoor = mat(0x6b7584, 0.38, 0.75);
  const hollow = mat(0x0d0f13, 0.9);
  const handleMat = mat(0xc4c8d0, 0.3, 0.9);
  const paperMat = mat(0xf3ecd8, 0.85);
  const { w: UW, h: UH, d: UD, frame: UF } = LOCKER_UNIT;
  box(lockers, UW, UH, 0.03, hollow, 0, UH / 2, 0.015);
  for (const side of [-1, 1]) box(lockers, UF, UH, UD, steelBody, side * (UW / 2 - UF / 2), UH / 2, UD / 2);
  box(lockers, UW, UF, UD, steelBody, 0, UF / 2, UD / 2);
  box(lockers, UW + 0.04, UF, UD + 0.02, steelBody, 0, UH - UF / 2, UD / 2);
  const cellW = (UW - UF * 2) / LOCKER_COLUMNS;
  const cellH = (UH - UF * 2) / LOCKER_ROWS;
  for (let c = 1; c < LOCKER_COLUMNS; c += 1) box(lockers, 0.012, UH - UF * 2, UD, steelBody, -UW / 2 + UF + c * cellW, UH / 2, UD / 2);
  for (let r = 1; r < LOCKER_ROWS; r += 1) box(lockers, UW - UF * 2, 0.012, UD, steelBody, 0, UF + r * cellH, UD / 2);
  const numberPlate = lockerNumbers();
  const doors: { n: number; hinge: THREE.Group; open: number; card: THREE.Mesh }[] = [];
  for (let n = 1; n <= LOCKERS; n += 1) {
    const { row, column } = lockerCell(n);
    const left = -UW / 2 + UF + column * cellW;
    const middle = UH - UF - (row + 0.5) * cellH;
    // Inside: a file card leaning on the back.
    const card = box(lockers, cellW * 0.55, cellH * 0.45, 0.006, paperMat, left + cellW / 2, middle - cellH * 0.18, 0.08);
    card.rotation.x = -0.15;
    // The door turns on its left hinge, towards the room.
    const hinge = new THREE.Group();
    hinge.position.set(left + 0.006, middle, UD);
    lockers.add(hinge);
    const dw = cellW - 0.014;
    box(hinge, dw, cellH - 0.014, 0.018, steelDoor, dw / 2, 0, 0.009);
    for (let v = 0; v < 3; v += 1) box(hinge, dw * 0.6, 0.008, 0.004, hollow, dw / 2, cellH * 0.3 - v * 0.025, 0.02);
    const plateMesh = new THREE.Mesh(new THREE.PlaneGeometry(dw * 0.62, dw * 0.47), new THREE.MeshBasicMaterial({ map: numberPlate(n), toneMapped: false }));
    plateMesh.position.set(dw / 2, cellH * 0.08, 0.0195);
    hinge.add(plateMesh);
    box(hinge, 0.018, 0.09, 0.02, handleMat, dw - 0.04, -cellH * 0.12, 0.028);
    doors.push({ n, hinge, open: 0, card });
  }
  let lockersSeen = "";
  let lockerTime = -1;
  const openLockers = (time: number) => {
    // Which doors stand open: those opened by hand during this game, and the key's once it is found.
    const stage = latest?.stage;
    if (stage && !stage.web) closeLockers();
    const keyAt = stage?.gate ? Number(escapeView().evidence.find((e) => e.id === "brick")?.value) || 0 : 0;
    const wanted = `${lockerVersion()}|${keyAt}`;
    const dt = lockerTime < 0 ? 1 : Math.min(time - lockerTime, 0.1);
    lockerTime = time;
    if (wanted === lockersSeen && doors.every((d) => d.open === 0 || d.open === 1)) return;
    lockersSeen = wanted;
    const open = new Set(openedLockers());
    if (keyAt) open.add(keyAt);
    const k = reduced ? 1 : 1 - Math.exp(-dt * 6);
    for (const d of doors) {
      const goal = open.has(d.n) ? 1 : 0;
      d.open += (goal - d.open) * k;
      if (Math.abs(goal - d.open) < 1e-3) d.open = goal;
      d.hinge.rotation.y = -1.9 * d.open;
      // The key's locker is empty: the key has gone to the forensic station.
      d.card.visible = d.n !== keyAt;
    }
  };
  statusLed("wall", group, -4.95, 2.15, N + 0.12);

  // The exit door, north-east, and its six-digit keypad.
  addPlate("door", [6.6, 2.8, -13.3]);
  box(group, 1.5, 2.4, 0.14, mat(0x2c323c, 0.4, 0.7), 6.5, 1.2, N + 0.07);
  const leaf = box(group, 1.26, 2.24, 0.08, mat(0x56606e, 0.35, 0.85), 6.5, 1.12, N + 0.16);
  // The handle and the two yellow bands slide open with the leaf.
  const leafParts = [box(group, 0.06, 0.5, 0.06, mat(0xc4c8d0, 0.3, 0.9), 6.95, 1.1, N + 0.23)];
  for (const y of [0.5, 1.8]) leafParts.push(box(group, 1.2, 0.05, 0.02, lit(0xfbbf24), 6.5, y, N + 0.205));
  const leafPartsX = leafParts.map((part) => part.position.x);
  const exitSign = paper(256, 80);
  exitSign.g.fillStyle = "#06251a";
  exitSign.g.fillRect(0, 0, 256, 80);
  exitSign.g.fillStyle = "#3ee08f";
  exitSign.g.font = "bold 44px ui-monospace, monospace";
  exitSign.g.textAlign = "center";
  exitSign.g.textBaseline = "middle";
  exitSign.g.fillText("SORTIE", 128, 42);
  exitSign.texture.needsUpdate = true;
  const exitPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.25), new THREE.MeshBasicMaterial({ map: exitSign.texture, toneMapped: false }));
  exitPlate.position.set(6.5, 2.6, N + 0.06);
  group.add(exitPlate);
  const keypad = new THREE.Group();
  keypad.position.set(7.55, 1.3, N + 0.08);
  group.add(keypad);
  box(keypad, 0.24, 0.34, 0.05, mat(0x15181f, 0.5, 0.5));
  for (let i = 0; i < 12; i += 1) box(keypad, 0.05, 0.04, 0.02, mat(0xb7c0cc, 0.4, 0.5), -0.065 + (i % 3) * 0.065, 0.06 - Math.floor(i / 3) * 0.055, 0.03);
  box(keypad, 0.18, 0.06, 0.02, lit(0x0d3b33), 0, 0.12, 0.03);
  statusLed("door", keypad, 0, -0.14, 0.03, 0.02);

  // The forensic station, west: an isolated laptop on its USB dock, a lamp, an evidence bag.
  addPlate("forensics", [-8.6, 1.95, -6]);
  const lab = new THREE.Group();
  lab.position.set(-8.6, 0, -6);
  group.add(lab);
  box(lab, 1.0, 0.05, 2.0, mat(0x30353f, 0.45, 0.4), 0, 0.76, 0);
  for (const [x, z] of [
    [-0.45, -0.9],
    [0.45, -0.9],
    [-0.45, 0.9],
    [0.45, 0.9],
  ])
    box(lab, 0.05, 0.74, 0.05, mat(0x1b1f26, 0.5, 0.5), x, 0.37, z);
  const laptop = new THREE.Group();
  laptop.position.set(0.05, 0.79, 0);
  laptop.rotation.y = Math.PI / 2; // the screen faces east, towards the player
  lab.add(laptop);
  box(laptop, 0.5, 0.025, 0.34, mat(0x1f232b, 0.4, 0.6), 0, 0.012, 0);
  const lid = new THREE.Group();
  lid.position.set(0, 0.025, -0.17);
  lid.rotation.x = -0.28;
  laptop.add(lid);
  box(lid, 0.5, 0.33, 0.015, mat(0x1f232b, 0.4, 0.6), 0, 0.165, 0);
  const term = paper(256, 160);
  const drawTerm = (state: EquipmentState, plugged: boolean) => {
    const g = term.g;
    g.fillStyle = "#020807";
    g.fillRect(0, 0, 256, 160);
    g.fillStyle = state === "solved" ? "#3ee08f" : "#9cfbe4";
    g.font = "15px ui-monospace, monospace";
    const lines = state === "solved" ? ["$ cat journal_effaceur.log", "session_key=SK-…", "RAPPORT VERSÉ ✔"] : plugged ? ["$ lsblk", "sdb  8:16  1  7,5G", "$ _"] : ["forensic-01", "hors réseau", "dock USB : vide"];
    lines.forEach((line, i) => g.fillText(line, 12, 32 + i * 30));
    term.texture.needsUpdate = true;
  };
  drawTerm("locked", false);
  const lcd = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.29), new THREE.MeshBasicMaterial({ map: term.texture, toneMapped: false }));
  lcd.position.set(0, 0.165, 0.009);
  lid.add(lcd);
  box(lab, 0.22, 0.05, 0.14, mat(0x111318, 0.4, 0.6), 0.25, 0.8, 0.55);
  const usbKey = box(lab, 0.025, 0.02, 0.06, lit(0x2dd4bf), 0.25, 0.835, 0.55);
  usbKey.visible = false;
  statusLed("forensics", lab, 0.37, 0.8, 0.55, 0.015, 0);
  cyl(lab, 0.08, 0.1, 0.02, mat(0x2b2f37, 0.5, 0.5), -0.3, 0.79, -0.7, 16);
  cyl(lab, 0.012, 0.012, 0.5, mat(0x2b2f37, 0.5, 0.5), -0.3, 1.04, -0.7, 8);
  box(lab, 0.3, 0.03, 0.22, mat(0xd7c9a0, 0.9), -0.1, 0.795, 0.7).rotation.y = 0.3;

  // The whiteboard with the incident ticket, on the west wall.
  const board = paper(640, 384);
  {
    const g = board.g;
    g.fillStyle = "#f2f4f3";
    g.fillRect(0, 0, 640, 384);
    g.fillStyle = "#b91c1c";
    g.font = "bold 34px 'Comic Sans MS', ui-sans-serif, sans-serif";
    g.fillText(`INCIDENT ${INCIDENT_ID}`, 24, 56);
    g.fillStyle = "#1e3a8a";
    g.font = "26px 'Comic Sans MS', ui-sans-serif, sans-serif";
    [
      "02h14 : effacements sur srv-memoire-01",
      "compte de la conservatrice utilisé la nuit",
      "1. SOC-01 → portail admin",
      "2. preuve USB → forensic-01 (lecture seule !)",
      "3. bloquer le canal au pare-feu fw-zt-01",
      "Zero Trust : ne jamais faire confiance",
    ].forEach((line, i) => g.fillText(line, 24, 110 + i * 44));
    board.texture.needsUpdate = true;
  }
  const boardMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.32), mat(0xffffff, 0.35, 0, { map: board.texture }));
  boardMesh.position.set(-SOC.w / 2 + 0.06, 1.75, -2.8);
  boardMesh.rotation.y = Math.PI / 2;
  group.add(boardMesh);
  box(group, 0.04, 1.42, 2.3, mat(0x9aa3ad, 0.3, 0.8), -SOC.w / 2 + 0.03, 1.75, -2.8);

  // The archive shelves along the west wall: the offline copy of the museum.
  const metal = mat(0x3a3f4b, 0.5, 0.7);
  const cardboard = mat(0x8c8577, 0.9);
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (const z of [-11.4, -9.6]) {
    for (let level = 0; level < 5; level += 1) box(group, 0.7, 0.04, 1.7, metal, -9.45, 0.25 + level * 0.55, z);
    for (const dz of [-0.84, 0.84]) box(group, 0.7, 2.5, 0.04, metal, -9.45, 1.25, z + dz);
    for (let level = 0; level < 4; level += 1) {
      for (let slot = 0; slot < 4; slot += 1) {
        const h = 0.3 + rnd() * 0.12;
        box(group, 0.5, h, 0.36, cardboard, -9.45 + (rnd() - 0.5) * 0.08, 0.27 + level * 0.55 + h / 2, z - 0.6 + slot * 0.4);
      }
    }
  }

  // The 19" racks and the firewall, east.
  addPlate("network", [8.6, 2.6, -8.25]);
  const rack = new THREE.Group();
  rack.position.set(2.85, 0, -6.8);
  group.add(rack);
  const rackBody = mat(0x0f1218, 0.45, 0.7);
  const ledOn: THREE.MeshBasicMaterial[] = [lit(0x3ee08f), lit(0x2dd4bf), lit(0xfbbf24)];
  const blinking: THREE.Mesh[] = [];
  let firewallBand: THREE.MeshBasicMaterial | null = null;
  for (const z of [-2.05, -0.85]) {
    box(rack, 1.0, 2.15, 0.62, rackBody, 6.35, 1.075, z);
    const face = 5.84;
    const unit = (y: number, h: number, color: number) => box(rack, 0.02, h, 0.52, mat(color, 0.4, 0.6), face, y, z);
    unit(1.92, 0.08, 0x23272f);
    for (let p = 0; p < 12; p += 1) box(rack, 0.02, 0.025, 0.025, mat(0x0a0b0e, 0.6), face - 0.012, 1.92, z - 0.2 + p * 0.037);
    unit(1.8, 0.08, 0x1c2733);
    for (let p = 0; p < 12; p += 1) blinking.push(box(rack, 0.012, 0.014, 0.014, ledOn[p % 2], face - 0.015, 1.83, z - 0.2 + p * 0.037));
    unit(1.66, 0.1, 0x2a1d10);
    const band = lit(0xfbbf24);
    if (z < -1) firewallBand = band;
    box(rack, 0.012, 0.02, 0.4, band, face - 0.015, 1.66, z);
    for (let s = 0; s < 8; s += 1) {
      unit(1.45 - s * 0.13, 0.11, 0x161b22);
      for (let l = 0; l < 3; l += 1) {
        const led = box(rack, 0.012, 0.012, 0.012, ledOn[(s + l) % 3], face - 0.015, 1.45 - s * 0.13, z + 0.15 + l * 0.03);
        if ((s + l) % 2 === 0) blinking.push(led);
      }
    }
    unit(0.18, 0.28, 0x111111);
    box(rack, 0.012, 0.05, 0.12, lit(0x2dd4bf), face - 0.015, 0.22, z);
  }
  statusLed("network", rack, 5.83, 2.0, -1.45, 0.035, 0);

  // The UPS and the wall-mounted switch, east.
  box(group, 0.7, 1.0, 0.8, mat(0x16191f, 0.5, 0.5), 9.5, 0.5, -5.6);
  box(group, 0.012, 0.08, 0.3, lit(0x3ee08f), 9.14, 0.8, -5.6);
  box(group, 0.35, 0.45, 0.9, mat(0x1c2733, 0.45, 0.6), 9.8, 2.0, -4.2);
  for (let p = 0; p < 16; p += 1) blinking.push(box(group, 0.012, 0.02, 0.02, ledOn[p % 3], 9.62, 2.05 - Math.floor(p / 8) * 0.1, -4.55 + (p % 8) * 0.1));

  // The coffee corner, south-east.
  box(group, 1.0, 0.95, 2.0, mat(0x2a2f38, 0.5, 0.3), 9.45, 0.475, -2);
  box(group, 0.4, 0.45, 0.35, mat(0x0f1115, 0.4, 0.6), 9.6, 1.18, -2.5);
  const coffeeLed = lit(0xff6b3d);
  box(group, 0.12, 0.04, 0.02, coffeeLed, 9.39, 1.3, -2.5);
  // The cup under the spout, and its coffee rising as it brews (hidden until a cup is made).
  const brewCup = new THREE.Group();
  brewCup.position.set(9.36, 0.95, -2.5);
  cyl(brewCup, 0.045, 0.04, 0.1, mat(0xf4f1ea, 0.5), 0, 0.05, 0, 12);
  const brewLiquid = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.036, 1, 12), mat(0x3b2416, 0.3));
  brewCup.add(brewLiquid);
  const steam = Array.from({ length: 3 }, () => {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), new THREE.MeshBasicMaterial({ color: 0xe8eef2, transparent: true, opacity: 0, depthWrite: false }));
    brewCup.add(puff);
    return puff;
  });
  brewCup.visible = false;
  group.add(brewCup);
  // A warm lamp over the corner, so the machine can be found in the dark room.
  const coffeeLamp = new THREE.PointLight(0xffb36b, 5, 3.6, 1.6);
  coffeeLamp.position.set(9.0, 2.2, -2.2);
  group.add(coffeeLamp);
  let coffee: { phase: "idle" | "brewing" | "ready"; filled: number } = { phase: "idle", filled: 0 };
  // Above the counter, on the east wall: an LED sign that says what the coffee and the snacks do.
  const sign = counterSignTexture(counterSign(museum));
  const signHeight = museum ? 0.82 : 0.48;
  const signMaterial = new THREE.MeshBasicMaterial({ map: sign.texture, toneMapped: false });
  const signBoard = new THREE.Mesh(new THREE.PlaneGeometry(signHeight * sign.aspect, signHeight), signMaterial);
  signBoard.position.set(SOC.w / 2 - 0.04, 1.75 + signHeight / 2, -1.95);
  signBoard.rotation.y = -Math.PI / 2;
  group.add(signBoard);
  box(group, 0.03, signHeight + 0.06, signHeight * sign.aspect + 0.06, mat(0x15181f, 0.5, 0.6), SOC.w / 2 - 0.02, 1.75 + signHeight / 2, -1.95);
  for (const dz of [-1.95, -1.8]) cyl(group, 0.045, 0.04, 0.1, mat(0xf4f1ea, 0.5), 9.3, 1.0, dz, 12);
  box(group, 0.07, 0.005, 0.07, lit(0xfde047), 9.3, 1.055, -1.8);
  // The night team's snacks, at the other end of the counter (museum only: they make the slide longer there).
  if (museum) {
    const basket = new THREE.Group();
    basket.position.set(9.35, 0.95, -1.3);
    const wicker = mat(0x8a5a2b, 0.85);
    box(basket, 0.56, 0.02, 0.46, wicker, 0, 0.01, 0);
    for (const side of [-1, 1]) {
      box(basket, 0.56, 0.09, 0.02, wicker, 0, 0.055, side * 0.22);
      box(basket, 0.02, 0.09, 0.46, wicker, side * 0.27, 0.055, 0);
    }
    // Two packets of crisps leaning on each other, cereal bars, a stack of biscuits, an apple and a banana.
    const packet = (color: number, x: number, z: number, tilt: number) => {
      const bag = box(basket, 0.14, 0.2, 0.05, mat(color, 0.35, 0.2), x, 0.12, z);
      bag.rotation.set(tilt, 0.3, tilt * 0.6);
      box(bag, 0.08, 0.05, 0.002, lit(0xfff4d6), 0, 0.02, 0.026);
    };
    packet(0xd62828, -0.15, -0.09, -0.25);
    packet(0xf4b400, -0.09, 0.02, 0.22);
    for (const [index, color] of [0x5b3a1e, 0x2f6b3a, 0x7a3e9d].entries()) {
      const bar = box(basket, 0.12, 0.025, 0.04, mat(color, 0.4, 0.15), 0.12, 0.035 + index * 0.026, -0.12);
      bar.rotation.y = 0.2 * index;
    }
    for (let i = 0; i < 4; i += 1) cyl(basket, 0.04, 0.04, 0.012, mat(0xc68642, 0.8), 0.13, 0.03 + i * 0.013, 0.07, 16);
    const apple = ball(basket, 0.045, mat(0xc0262d, 0.35), -0.02, 0.065, 0.13, 16);
    cyl(apple, 0.003, 0.003, 0.025, mat(0x4a3424, 0.9), 0, 0.05, 0, 6);
    const banana = part(basket, new THREE.TorusGeometry(0.08, 0.018, 8, 16, Math.PI * 0.7), mat(0xf2d035, 0.5), 0.05, 0.035, 0.02);
    banana.rotation.set(Math.PI / 2, 0, 0.4);
    group.add(basket);
  }

  // Cables on the floor: blue and yellow from SOC-01 to the racks, grey to the forensic station's lamp.
  const cable = (points: [number, number, number][], color: number) => {
    const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.014, 6), mat(color, 0.6)));
  };
  cable([[1.2, 0.012, -9.4], [3, 0.012, -9.1], [6, 0.012, -9.0], [8.6, 0.012, -8.9]], 0x2563eb);
  cable([[1.1, 0.012, -9.2], [3.2, 0.012, -8.6], [6, 0.012, -8.4], [8.6, 0.012, -7.9]], 0xeab308);
  cable([[-1.3, 0.012, -9.4], [-4, 0.012, -8.4], [-7, 0.012, -7.2], [-8.9, 0.012, -6.7]], 0x6b7280);

  // Three posters on the south wall, by the way in.
  const posters: [number, string, string, string][] = [
    [-7, "Mots de passe", "Une phrase longue, différente pour chaque site.", "#4f46e5"],
    [-4, "Hameçonnage", "Avant de cliquer, regardez l’adresse.", "#b91c1c"],
    [4.5, "Mises à jour", "Installer vite, c’est fermer la porte.", "#12b76a"],
  ];
  for (const [x, title, line, colour] of posters) {
    const poster = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 1.28), mat(0xffffff, 0.6, 0, { map: posterTexture(title, line, colour) }));
    poster.position.set(x, 1.7, -0.03);
    poster.rotation.y = Math.PI;
    group.add(poster);
  }
  if (museum) {
    const sign = paper(256, 128);
    sign.g.fillStyle = "#14172b";
    sign.g.fillRect(0, 0, 256, 128);
    sign.g.fillStyle = "#e6fffb";
    sign.g.font = "bold 30px ui-sans-serif, system-ui, sans-serif";
    sign.g.textAlign = "center";
    sign.g.fillText("Balcon", 128, 52);
    sign.g.font = "22px ui-sans-serif, system-ui, sans-serif";
    sign.g.fillText("Galerie haute ←", 128, 92);
    sign.texture.needsUpdate = true;
    const plaque = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.4), new THREE.MeshBasicMaterial({ map: sign.texture, toneMapped: false }));
    plaque.position.set(1.9, 1.9, -0.04);
    plaque.rotation.y = Math.PI;
    group.add(plaque);
  }

  // The red alarm light, on the ceiling by the door; it turns under 20 %.
  const beaconBody = lit(0x551111);
  cyl(group, 0.09, 0.11, 0.18, beaconBody, 5, H - 0.12, -12, 16);
  const alarm = new THREE.PointLight(0xff2a2a, 0, 16, 1.4);
  alarm.position.set(5, H - 0.3, -11.8);
  group.add(alarm);

  // ---- What can be used: an invisible box per object, and where the camera goes to look at it ----
  const interactables: THREE.Object3D[] = [];
  const subjects: QuestSubject[] = [];
  for (const spot of socSpots(museum)) {
    const label = lockLabel(spot.lock);
    const target: Target = { kind: "verrou", lock: spot.lock, name: label.name, verb: label.verb };
    const proxy = new THREE.Mesh(new THREE.BoxGeometry(...spot.size), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    proxy.position.set(...spot.centre);
    proxy.userData.target = target;
    group.add(proxy);
    interactables.push(proxy);
    subjects.push({
      id: `verrou:${spot.lock}`,
      centre: new THREE.Vector3(...spot.centre),
      distance: spot.distance,
      elevation: spot.elevation ?? 0.12,
      facing: spot.facing,
      range: { min: spot.distance * 0.7, max: spot.distance * 1.5, low: -0.2, high: 0.8, reach: Math.max(4.5, spot.distance * 1.6) },
    });
  }

  // ---- Following the mission ----
  let states: Record<EquipmentId, EquipmentState> = { web: "open", wall: "locked", forensics: "locked", network: "locked", door: "locked" };
  let latest: SecurityRoomState | null = null;
  let aimed: EquipmentId | null = null;
  let lastKey = "";
  let lastSecond = -1;

  const apply = (state: SecurityRoomState) => {
    latest = state;
    states = state.states;
    const key = JSON.stringify(state.states);
    if (key === lastKey) return;
    lastKey = key;
    for (const [id, p] of plates) p.draw(states[id], aimed === id);
    for (const [id, material] of leds) material.color.setHex(STATE_COLOUR[states[id]]);
    drawSoc(states.web);
    drawTerm(states.forensics, state.stage.gate);
    usbKey.visible = state.stage.gate;
    firewallBand?.color.setHex(state.stage.network ? 0x3ee08f : 0xfbbf24);
    leaf.position.x = state.stage.exit ? 6.5 - 1.1 : 6.5;
    leafParts.forEach((part, i) => (part.position.x = leafPartsX[i] - (state.stage.exit ? 1.1 : 0)));
  };
  drawOverlay(100, 0, 0);
  drawClock(0);

  return {
    colliders: SOC_COLLIDERS,
    interactables,
    subjects,
    spawn: SOC_SPAWN,
    setState: apply,
    racks: new THREE.Vector3(RACKS.x, 1.2, RACKS.z),
    coffeeAt: new THREE.Vector3(9.6, 1.18, -2.5),
    snacksAt: new THREE.Vector3(9.35, 1.05, -1.3),
    setProgress(solved) {
      const map = cyberStates(solved);
      const equipment = Object.fromEntries(CYBER_ORDER.map((id) => [id, map[id] === "open" ? "solved" : map[id] === "next" ? "open" : "locked"])) as Record<EquipmentId, EquipmentState>;
      const done = (id: EquipmentId) => equipment[id] === "solved";
      apply({
        meter: latest?.meter ?? 100,
        elapsed: latest?.elapsed ?? 0,
        states: equipment,
        stage: { web: done("web"), gate: done("wall"), forensics: done("forensics"), network: done("network"), exit: done("door") },
      });
    },
    setCoffee(phase, filled) {
      coffee = { phase, filled: Math.max(0, Math.min(1, filled)) };
      brewCup.visible = phase !== "idle";
      const level = 0.02 + 0.07 * coffee.filled;
      brewLiquid.scale.y = level;
      brewLiquid.position.y = 0.012 + level / 2;
      coffeeLed.color.setHex(phase === "ready" ? 0x3ee08f : 0xff6b3d);
    },
    setAim(lock) {
      const id = lock && !decorOf(lock) ? (lock as EquipmentId) : null;
      if (id === aimed) return;
      const before = aimed;
      aimed = id;
      if (before) plates.get(before)?.draw(states[before], false);
      if (id) plates.get(id)?.draw(states[id], true);
    },
    tick(time) {
      loadFeeds();
      openLockers(time);
      const s = latest;
      // The cameras: every frame, only textures slide and fade (nothing is redrawn); the layer in front changes
      // once a second, or when a screen's room changes.
      filmScreens(time);
      drawOverlay(s?.meter ?? 100, s?.elapsed ?? 0, time);
      const recOn = reduced || Math.floor(time * 1.5) % 2 === 0;
      for (const dot of recLights) dot.visible = recOn;
      if (s) {
        const second = Math.floor(s.elapsed);
        if (second !== lastSecond) {
          lastSecond = second;
          drawClock(s.elapsed);
        }
        const alarmOn = s.meter <= RULES.glitchBelow;
        alarm.intensity = alarmOn ? (reduced ? 6 : 4 + 6 * Math.max(0, Math.sin(time * 6))) : 0;
        beaconBody.color.setHex(alarmOn ? 0xff2a2a : 0x551111);
      }
      // The LED sign breathes softly, like a panel on its power supply (steady with reduced motion).
      if (!reduced) signMaterial.color.setScalar(0.88 + 0.12 * Math.sin(time * 2.2));
      // The coffee: the light blinks while it brews, steam rises from the cup once there is coffee in it.
      if (coffee.phase === "brewing") coffeeLed.color.setHex(Math.floor(time * 3) % 2 ? 0xfbbf24 : 0x5a4310);
      steam.forEach((puff, i) => {
        const on = coffee.phase !== "idle" && coffee.filled > 0.3 && !reduced;
        const t = (time * 0.5 + i / 3) % 1;
        puff.position.set(Math.sin(time * 2 + i) * 0.015, 0.12 + t * 0.28, 0);
        (puff.material as THREE.MeshBasicMaterial).opacity = on ? 0.16 * (1 - t) : 0;
        puff.scale.setScalar(0.8 + 1.6 * t);
      });
      if (!reduced) {
        const phase = Math.floor(time * 4);
        blinking.forEach((led, i) => (led.visible = (phase + i * 7) % 5 !== 0));
        // The next equipment to use blinks: it is the brightest light in the room.
        for (const [id, material] of leds) if (states[id] === "open") material.color.setHex(Math.floor(time * 2) % 2 ? STATE_COLOUR.open : 0x5a4310);
      }
    },
  };
}

/** The decoration's text, for the panels (re-exported so the pages need not import the data file twice). */
export { DECOR };
