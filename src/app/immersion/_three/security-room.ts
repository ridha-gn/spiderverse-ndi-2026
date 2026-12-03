// « Cyber Escape Challenge »: the security room of the Archives in 3D, 14 m by 10 m, for the page
// /salles/cyber-escape. The player stands near the south wall and looks around (drag, or the arrow keys);
// clicking an equipment opens it in the page. On the north wall: the brick wall of the old museum, the
// CCTV wall showing the rotunda (its artworks fade as the Oblivion Meter drops), the wall clock and the
// exit door with its keypad. In the middle, the SOC-01 desk; to the west, the isolated forensic station
// and the whiteboard with the incident ticket; to the east, the 19" racks and the firewall. Cables on the
// floor, status lights on every equipment, and a red alarm light under 20 %.
// Loaded lazily (three.js stays in src/app/immersion/); everything is drawn here, no file to download.

import * as THREE from "three";
import { EQUIPMENT, HOSTS, INCIDENT_ID, RULES, wallClock, type EquipmentId, type EquipmentState, type Stage } from "@/app/cyber-escape/_lib/game";
import { box, cyl, mat } from "./kit";
import { masonryTexture } from "./textures";

export type SecurityRoomState = { meter: number; elapsed: number; stage: Stage; states: Record<EquipmentId, EquipmentState> };

export type SecurityRoom = {
  update(state: SecurityRoomState): void;
  setPaused(paused: boolean): void;
  resize(): void;
  dispose(): void;
};

type Options = { reduced: boolean; onPick: (id: EquipmentId) => void; onHover: (id: EquipmentId | null) => void };

const W = 14;
const D = 10;
const H = 3.4;
const X = W / 2;
const Z = D / 2;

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

/** A plate floating above an equipment: its name and its state, always facing the camera. */
function plate(name: string) {
  const { g, texture, element } = paper(512, 128);
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(1.2, 0.3, 1);
  sprite.renderOrder = 10;
  const draw = (state: EquipmentState, hovered: boolean) => {
    g.clearRect(0, 0, element.width, element.height);
    g.fillStyle = hovered ? "rgba(20,60,60,0.92)" : "rgba(5,10,14,0.82)";
    g.beginPath();
    g.roundRect(6, 6, 500, 116, 18);
    g.fill();
    g.lineWidth = 4;
    g.strokeStyle = hovered ? "#5eead4" : "#1c3a44";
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
    g.fillText(state === "locked" ? "VERROUILLÉ" : state === "solved" ? "ACCESS GRANTED" : "cliquer pour ouvrir", 78, 90, 410);
    texture.needsUpdate = true;
  };
  return { sprite, draw };
}

/** The numbered brick wall: bricks 1 to 24 in three rows, inside a wider piece of old masonry. */
function brickTexture() {
  const { g, texture } = paper(1024, 768);
  g.fillStyle = "#3b2418";
  g.fillRect(0, 0, 1024, 768);
  const rows = 9;
  const high = 768 / rows;
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let row = 0; row < rows; row += 1) {
    const offset = row % 2 ? 64 : 0;
    for (let col = -1; col < 9; col += 1) {
      const x = col * 128 + offset;
      const shade = 120 + Math.round(rnd() * 40);
      g.fillStyle = `rgb(${shade + 40},${Math.round(shade * 0.55)},${Math.round(shade * 0.35)})`;
      g.fillRect(x + 4, row * high + 4, 120, high - 8);
      g.fillStyle = "rgba(0,0,0,0.18)";
      g.fillRect(x + 4, (row + 1) * high - 12, 120, 8);
    }
  }
  // The numbered rows 3 to 5: eight bricks each, painted numbers like an inventory.
  for (let r = 0; r < 3; r += 1) {
    for (let c = 0; c < 8; c += 1) {
      const n = r * 8 + c + 1;
      const row = r + 3;
      const x = c * 128 + (row % 2 ? 64 : 0);
      g.fillStyle = "rgba(255,244,230,0.9)";
      g.font = "bold 40px ui-monospace, monospace";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(String(n), Math.min(x + 64, 1024 - 40), row * high + high / 2);
    }
  }
  return texture;
}

function floorTexture() {
  const { g, texture } = paper(512, 512);
  g.fillStyle = "#1b1f26";
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4; i += 1) {
    for (let j = 0; j < 4; j += 1) {
      g.fillStyle = (i + j) % 2 ? "#21262e" : "#1e232a";
      g.fillRect(i * 128 + 2, j * 128 + 2, 124, 124);
      g.fillStyle = "#2b313b";
      for (const [a, b] of [
        [14, 14],
        [114, 14],
        [14, 114],
        [114, 114],
      ])
        g.fillRect(i * 128 + a - 2, j * 128 + b - 2, 4, 4);
    }
  }
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(W / 2.4, D / 2.4);
  return texture;
}

export function createSecurityRoom(canvas: HTMLCanvasElement, options: Options): SecurityRoom {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x04070b);
  scene.fog = new THREE.Fog(0x04070b, 9, 20);
  const camera = new THREE.PerspectiveCamera(62, 1, 0.05, 40);
  const eye = new THREE.Vector3(0, 1.65, 3.9);
  camera.position.copy(eye);
  const look = { yaw: 0, pitch: -0.08 };

  // ---- The shell: raised floor, walls, ceiling and its light panels ----
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), mat(0xffffff, 0.75, 0.1, { map: floorTexture() }));
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
  const wallMaterial = mat(0x1a2029, 0.85, 0.05);
  const walls: [number, number, number, number, number][] = [
    [W, 0, H / 2, -Z, 0],
    [W, 0, H / 2, Z, Math.PI],
    [D, -X, H / 2, 0, Math.PI / 2],
    [D, X, H / 2, 0, -Math.PI / 2],
  ];
  for (const [width, x, y, z, turn] of walls) {
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(width, H), wallMaterial);
    wall.position.set(x, y, z);
    wall.rotation.y = turn;
    scene.add(wall);
  }
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(W, D), mat(0x0d1117, 0.9));
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = H;
  scene.add(ceiling);
  const panel = lit(0x9fb8c8);
  for (const x of [-4, 0, 4]) for (const z of [-2.5, 1.5]) box(scene, 1.2, 0.02, 0.6, panel, x, H - 0.01, z);
  // A skirting of cable trays along the walls.
  const tray = mat(0x2b323d, 0.5, 0.6);
  box(scene, W, 0.08, 0.25, tray, 0, H - 0.35, -Z + 0.2);
  box(scene, 0.25, 0.08, D, tray, X - 0.2, H - 0.35, 0);

  scene.add(new THREE.HemisphereLight(0x5f7fa8, 0x0b0d12, 0.55));
  const overhead = new THREE.PointLight(0xcfe4ff, 7, 12, 1.6);
  overhead.position.set(0, H - 0.3, 0);
  scene.add(overhead);
  const screenGlow = new THREE.PointLight(0x2dd4bf, 5, 8, 1.8);
  screenGlow.position.set(0, 2, -3.6);
  scene.add(screenGlow);
  const eastLight = new THREE.PointLight(0x9fb8ff, 3, 7, 1.6);
  eastLight.position.set(5, 2.6, -1.5);
  scene.add(eastLight);
  const westLight = new THREE.PointLight(0xffd9a0, 2.5, 6, 1.6);
  westLight.position.set(-5.4, 2.3, 0);
  scene.add(westLight);

  // ---- Equipment: each is a group the pointer can pick, with a plate and a status light ----
  const pickable: THREE.Object3D[] = [];
  const plates = new Map<EquipmentId, ReturnType<typeof plate>>();
  const leds = new Map<EquipmentId, THREE.MeshBasicMaterial>();
  const equipment = (id: EquipmentId, plateAt: [number, number, number]) => {
    const group = new THREE.Group();
    group.userData.equipment = id;
    scene.add(group);
    pickable.push(group);
    const p = plate(EQUIPMENT[id].short);
    p.sprite.position.set(...plateAt);
    scene.add(p.sprite);
    p.draw("locked", false);
    plates.set(id, p);
    return group;
  };
  const statusLed = (id: EquipmentId, parent: THREE.Object3D, x: number, y: number, z: number, size = 0.035) => {
    const material = lit(STATE_COLOUR.locked);
    leds.set(id, material);
    cyl(parent, size, size, 0.02, material, x, y, z, 12).rotation.x = Math.PI / 2;
  };

  // The SOC-01 desk, in the middle of the room, facing the CCTV wall.
  const desk = equipment("web", [0, 2.05, -1.6]);
  const deskTop = mat(0x2a2f38, 0.4, 0.3);
  box(desk, 2.8, 0.05, 1.0, deskTop, 0, 0.76, -1.6);
  box(desk, 0.05, 0.74, 0.9, mat(0x1b1f26, 0.6, 0.4), -1.35, 0.37, -1.6);
  box(desk, 0.05, 0.74, 0.9, mat(0x1b1f26, 0.6, 0.4), 1.35, 0.37, -1.6);
  const screenCanvas = paper(512, 288);
  const drawSoc = (state: EquipmentState) => {
    const g = screenCanvas.g;
    g.fillStyle = "#03110f";
    g.fillRect(0, 0, 512, 288);
    g.font = "bold 30px ui-monospace, monospace";
    g.fillStyle = state === "solved" ? "#3ee08f" : "#2dd4bf";
    g.fillText(state === "solved" ? "ACCESS GRANTED" : `${HOSTS.soc.name} · veille`, 24, 60);
    g.font = "20px ui-monospace, monospace";
    g.fillStyle = "#9cfbe4";
    const lines =
      state === "solved"
        ? ["portail admin : connecté", "message épinglé : lu", "→ mur de l’Oubli"]
        : ["[ WARN ] srv-memoire-01", "effacements en cours…", "appuyez sur ⏻"];
    lines.forEach((line, i) => g.fillText(line, 24, 120 + i * 36));
    screenCanvas.texture.needsUpdate = true;
  };
  drawSoc("open");
  for (const [x, turn] of [
    [-0.5, 0.12],
    [0.5, -0.12],
  ] as const) {
    const monitor = new THREE.Group();
    monitor.position.set(x, 0.79, -1.85);
    monitor.rotation.y = turn;
    desk.add(monitor);
    box(monitor, 0.08, 0.28, 0.08, mat(0x14171c, 0.5, 0.6), 0, 0.14, 0);
    box(monitor, 0.92, 0.54, 0.04, mat(0x0c0e12, 0.5, 0.4), 0, 0.55, 0);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.48), new THREE.MeshBasicMaterial({ map: screenCanvas.texture, toneMapped: false }));
    screen.position.set(0, 0.55, 0.021);
    monitor.add(screen);
  }
  box(desk, 0.9, 0.03, 0.28, mat(0x1d2128, 0.6, 0.3), 0, 0.795, -1.3);
  box(desk, 0.12, 0.03, 0.18, mat(0x1d2128, 0.6, 0.3), 0.65, 0.795, -1.3);
  // The tower under the desk, and its power button.
  box(desk, 0.22, 0.48, 0.5, mat(0x111318, 0.4, 0.6), 1.0, 0.24, -1.45);
  statusLed("web", desk, 1.0, 0.4, -1.19, 0.03);
  // The chair.
  const chair = mat(0x15181f, 0.7, 0.2);
  box(desk, 0.5, 0.08, 0.5, chair, 0, 0.48, -0.75);
  box(desk, 0.5, 0.6, 0.06, chair, 0, 0.82, -0.5);
  cyl(desk, 0.03, 0.03, 0.42, mat(0x7a808c, 0.3, 0.9), 0, 0.22, -0.75, 8);

  // The CCTV wall on the north wall: nine feeds of the rotunda, fading with the meter.
  const cctv = paper(1024, 576);
  const cctvScreen = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2.48), new THREE.MeshBasicMaterial({ map: cctv.texture, toneMapped: false }));
  cctvScreen.position.set(0, 2.0, -Z + 0.06);
  scene.add(cctvScreen);
  box(scene, 4.6, 2.66, 0.08, mat(0x0b0d11, 0.5, 0.5), 0, 2.0, -Z + 0.02);
  const ARTWORKS = ["#e85d4a", "#4f46e5", "#14b8a6", "#f59e0b", "#a855f7", "#22c55e", "#ec4899", "#38bdf8", "#eab308"];
  const drawCctv = (meter: number, elapsed: number) => {
    const g = cctv.g;
    const fade = Math.min(1, Math.max(0, 1 - meter / 100));
    const cw = 1024 / 3;
    const ch = 576 / 3;
    for (let i = 0; i < 9; i += 1) {
      const x0 = (i % 3) * cw;
      const y0 = Math.floor(i / 3) * ch;
      g.fillStyle = "#0d1418";
      g.fillRect(x0, y0, cw, ch);
      // The rotunda: a floor, an arch, three frames on the wall.
      g.fillStyle = "#1c252b";
      g.fillRect(x0, y0 + ch * 0.68, cw, ch * 0.32);
      g.strokeStyle = "#2a3640";
      g.lineWidth = 3;
      g.beginPath();
      g.arc(x0 + cw / 2, y0 + ch * 0.68, cw * 0.42, Math.PI, 0);
      g.stroke();
      for (let k = 0; k < 3; k += 1) {
        const fx = x0 + cw * (0.2 + k * 0.24);
        const fy = y0 + ch * 0.3;
        // Each artwork pales towards white as the meter drops, the later ones first.
        const local = Math.min(1, Math.max(0, fade * 1.4 - ((i * 3 + k) % 9) * 0.05));
        g.fillStyle = "#3a2d1c";
        g.fillRect(fx - 4, fy - 4, cw * 0.16 + 8, ch * 0.28 + 8);
        g.fillStyle = ARTWORKS[(i + k) % ARTWORKS.length];
        g.fillRect(fx, fy, cw * 0.16, ch * 0.28);
        g.fillStyle = `rgba(235,240,240,${local})`;
        g.fillRect(fx, fy, cw * 0.16, ch * 0.28);
      }
      // Grain and the feed's label.
      for (let n = 0; n < 60; n += 1) {
        g.fillStyle = `rgba(255,255,255,${Math.random() * 0.06})`;
        g.fillRect(x0 + Math.random() * cw, y0 + Math.random() * ch, 2, 2);
      }
      g.fillStyle = "rgba(0,0,0,0.55)";
      g.fillRect(x0 + 6, y0 + 6, 196, 26);
      g.fillStyle = meter <= RULES.glitchBelow && i % 4 === 0 ? "#ff6b5e" : "#d6fff6";
      g.font = "bold 16px ui-monospace, monospace";
      g.fillText(`CAM 0${i + 1} · ROTONDE`, x0 + 12, y0 + 24);
      g.font = "14px ui-monospace, monospace";
      g.fillText(wallClock(elapsed), x0 + cw - 84, y0 + ch - 12);
      g.strokeStyle = "#05080b";
      g.lineWidth = 6;
      g.strokeRect(x0, y0, cw, ch);
    }
    if (meter <= RULES.glitchBelow) {
      g.fillStyle = "rgba(255,40,40,0.12)";
      g.fillRect(0, Math.random() * 576, 1024, 18);
    }
    cctv.texture.needsUpdate = true;
  };

  // The wall clock above the brick wall, synchronised with the game.
  const clock = paper(320, 96);
  const clockFace = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.3), new THREE.MeshBasicMaterial({ map: clock.texture, toneMapped: false }));
  clockFace.position.set(-2.95, 2.95, -Z + 0.06);
  scene.add(clockFace);
  box(scene, 1.08, 0.36, 0.06, mat(0x0b0d11, 0.4, 0.5), -2.95, 2.95, -Z + 0.03);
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

  // The brick wall, north-west: a piece of the old museum kept in the room, one brick hides the key.
  const wall = equipment("wall", [-4.7, 2.75, -Z + 0.5]);
  const masonry = masonryTexture();
  masonry.repeat.set(3, 2);
  const oldWall = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.5), mat(0x8c6a58, 0.95, 0, { map: masonry }));
  oldWall.position.set(-4.7, 1.25, -Z + 0.03);
  wall.add(oldWall);
  const bricks = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.1, 0.12), [
    mat(0x5a3020, 0.9),
    mat(0x5a3020, 0.9),
    mat(0x5a3020, 0.9),
    mat(0x5a3020, 0.9),
    mat(0xffffff, 0.92, 0, { map: brickTexture() }),
    mat(0x5a3020, 0.9),
  ]);
  bricks.position.set(-4.7, 1.2, -Z + 0.1);
  wall.add(bricks);
  statusLed("wall", wall, -3.2, 2.15, -Z + 0.12);

  // The exit door, north-east, and its six-digit keypad.
  const door = equipment("door", [4.9, 2.75, -Z + 0.5]);
  box(door, 1.5, 2.4, 0.14, mat(0x2c323c, 0.4, 0.7), 4.9, 1.2, -Z + 0.07);
  const leaf = box(door, 1.26, 2.24, 0.08, mat(0x56606e, 0.35, 0.85), 4.9, 1.12, -Z + 0.16);
  box(door, 0.06, 0.5, 0.06, mat(0xc4c8d0, 0.3, 0.9), 5.35, 1.1, -Z + 0.23);
  for (const y of [0.5, 1.8]) box(door, 1.2, 0.05, 0.02, lit(0xfbbf24), 4.9, y, -Z + 0.205);
  const keypad = new THREE.Group();
  keypad.position.set(5.95, 1.3, -Z + 0.08);
  door.add(keypad);
  box(keypad, 0.24, 0.34, 0.05, mat(0x15181f, 0.5, 0.5));
  for (let i = 0; i < 12; i += 1) box(keypad, 0.05, 0.04, 0.02, mat(0xb7c0cc, 0.4, 0.5), -0.065 + (i % 3) * 0.065, 0.06 - Math.floor(i / 3) * 0.055, 0.03);
  box(keypad, 0.18, 0.06, 0.02, lit(0x0d3b33), 0, 0.12, 0.03);
  statusLed("door", keypad, 0, -0.14, 0.03, 0.02);

  // The forensic station, west: an isolated laptop on its USB dock, a lamp, an evidence bag.
  const lab = equipment("forensics", [-5.6, 1.9, 0.2]);
  box(lab, 1.0, 0.05, 2.0, mat(0x30353f, 0.45, 0.4), -6.1, 0.76, 0.2);
  for (const [x, z] of [
    [-6.55, -0.7],
    [-5.65, -0.7],
    [-6.55, 1.1],
    [-5.65, 1.1],
  ])
    box(lab, 0.05, 0.74, 0.05, mat(0x1b1f26, 0.5, 0.5), x, 0.37, z);
  const laptop = new THREE.Group();
  laptop.position.set(-6.05, 0.79, 0.2);
  laptop.rotation.y = Math.PI / 2;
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
  box(lab, 0.14, 0.05, 0.22, mat(0x111318, 0.4, 0.6), -5.85, 0.8, 0.75);
  const usbKey = box(lab, 0.06, 0.02, 0.025, lit(0x2dd4bf), -5.85, 0.835, 0.75);
  usbKey.visible = false;
  statusLed("forensics", lab, -5.77, 0.8, 0.75, 0.015);
  cyl(lab, 0.08, 0.1, 0.02, mat(0x2b2f37, 0.5, 0.5), -6.4, 0.79, -0.5, 16);
  cyl(lab, 0.012, 0.012, 0.5, mat(0x2b2f37, 0.5, 0.5), -6.4, 1.04, -0.5, 8);
  box(lab, 0.22, 0.03, 0.3, mat(0xd7c9a0, 0.9), -6.2, 0.795, 0.85).rotation.y = 0.3;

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
      "02h14\u00a0: effacements sur srv-memoire-01",
      "compte de la conservatrice utilisé la nuit",
      "1. SOC-01 → portail admin",
      "2. preuve USB → forensic-01 (lecture seule !)",
      "3. bloquer le canal au pare-feu fw-zt-01",
      "Zero Trust\u00a0: ne jamais faire confiance",
    ].forEach((line, i) => g.fillText(line, 24, 110 + i * 44));
    board.texture.needsUpdate = true;
  }
  const boardMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.32), mat(0xffffff, 0.35, 0, { map: board.texture }));
  boardMesh.position.set(-X + 0.06, 1.75, 2.6);
  boardMesh.rotation.y = Math.PI / 2;
  scene.add(boardMesh);
  box(scene, 0.04, 1.42, 2.3, mat(0x9aa3ad, 0.3, 0.8), -X + 0.03, 1.75, 2.6);

  // The 19" racks and the firewall, east.
  const rack = equipment("network", [5.9, 2.55, -1.45]);
  const rackBody = mat(0x0f1218, 0.45, 0.7);
  const ledOn: THREE.MeshBasicMaterial[] = [lit(0x3ee08f), lit(0x2dd4bf), lit(0xfbbf24)];
  const blinking: THREE.Mesh[] = [];
  let firewallBand: THREE.MeshBasicMaterial | null = null;
  for (const z of [-2.05, -0.85]) {
    box(rack, 1.0, 2.15, 0.62, rackBody, 6.35, 1.075, z);
    const face = 5.84;
    // Units: patch panel, switch, firewall, servers, UPS.
    const unit = (y: number, h: number, color: number) => box(rack, 0.02, h, 0.52, mat(color, 0.4, 0.6), face, y, z);
    unit(1.92, 0.08, 0x23272f);
    for (let p = 0; p < 12; p += 1) box(rack, 0.02, 0.025, 0.025, mat(0x0a0b0e, 0.6), face - 0.012, 1.92, z - 0.2 + p * 0.037);
    unit(1.8, 0.08, 0x1c2733);
    for (let p = 0; p < 12; p += 1) {
      const led = box(rack, 0.012, 0.014, 0.014, ledOn[p % 2], face - 0.015, 1.83, z - 0.2 + p * 0.037);
      blinking.push(led);
    }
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
  statusLed("network", rack, 5.83, 2.0, -1.45);

  // Cables on the floor from the desk to the racks, and from the racks to the forensic station's lamp.
  const cable = (points: [number, number, number][], color: number) => {
    const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.012, 6), mat(color, 0.6)));
  };
  cable([[1.2, 0.01, -1.5], [2.5, 0.01, -1.2], [4.5, 0.01, -1.6], [5.8, 0.01, -1.7]], 0x2563eb);
  cable([[1.1, 0.01, -1.4], [2.8, 0.01, -0.9], [4.8, 0.01, -1.0], [5.8, 0.01, -0.9]], 0xeab308);
  cable([[-1.3, 0.01, -1.6], [-3.5, 0.01, -1.0], [-5.6, 0.01, -0.4]], 0x6b7280);

  // The red alarm light, on the ceiling by the door; it turns under 20 %.
  const beaconBody = lit(0x551111);
  cyl(scene, 0.09, 0.11, 0.18, beaconBody, 3.6, H - 0.12, -4.2, 16);
  const alarm = new THREE.PointLight(0xff2a2a, 0, 14, 1.4);
  alarm.position.set(3.6, H - 0.3, -4.0);
  scene.add(alarm);

  // ---- Looking around and picking ----
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let hovered: EquipmentId | null = null;
  let states: Record<EquipmentId, EquipmentState> = { web: "open", wall: "locked", forensics: "locked", network: "locked", door: "locked" };
  const pick = (event: PointerEvent): EquipmentId | null => {
    const rect = canvas.getBoundingClientRect();
    pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    for (const hit of raycaster.intersectObjects(pickable, true)) {
      let o: THREE.Object3D | null = hit.object;
      while (o && !o.userData.equipment) o = o.parent;
      if (o) return o.userData.equipment as EquipmentId;
    }
    return null;
  };
  const setHover = (id: EquipmentId | null) => {
    if (id === hovered) return;
    if (hovered) plates.get(hovered)?.draw(states[hovered], false);
    hovered = id;
    if (id) plates.get(id)?.draw(states[id], true);
    canvas.style.cursor = id ? "pointer" : "grab";
    options.onHover(id);
    dirty = true;
  };
  let drag: { x: number; y: number; yaw: number; pitch: number; moved: boolean } | null = null;
  const onDown = (event: PointerEvent) => {
    drag = { x: event.clientX, y: event.clientY, yaw: look.yaw, pitch: look.pitch, moved: false };
    canvas.setPointerCapture(event.pointerId);
  };
  const onMove = (event: PointerEvent) => {
    if (drag) {
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
      look.yaw = Math.max(-1.35, Math.min(1.35, drag.yaw + dx * 0.004));
      look.pitch = Math.max(-0.45, Math.min(0.35, drag.pitch + dy * 0.003));
      dirty = true;
      if (drag.moved) return;
    }
    if (event.pointerType === "mouse") setHover(pick(event));
  };
  const onUp = (event: PointerEvent) => {
    const wasDrag = drag?.moved;
    drag = null;
    if (wasDrag) return;
    const id = pick(event);
    if (id) options.onPick(id);
  };
  const onKey = (event: KeyboardEvent) => {
    const step = 0.12;
    if (event.key === "ArrowLeft") look.yaw = Math.min(1.35, look.yaw + step);
    else if (event.key === "ArrowRight") look.yaw = Math.max(-1.35, look.yaw - step);
    else if (event.key === "ArrowUp") look.pitch = Math.min(0.35, look.pitch + step / 2);
    else if (event.key === "ArrowDown") look.pitch = Math.max(-0.45, look.pitch - step / 2);
    else return;
    event.preventDefault();
    dirty = true;
  };
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("keydown", onKey);
  canvas.style.cursor = "grab";
  canvas.style.touchAction = "pan-y";

  // ---- The loop ----
  let latest: SecurityRoomState | null = null;
  let paused = false;
  let dirty = true;
  let frame = 0;
  let lastSecond = -1;
  const target = new THREE.Vector3();

  const render = (now: number) => {
    frame = requestAnimationFrame(render);
    if (paused) return;
    const t = now / 1000;
    const s = latest;
    if (s) {
      const second = Math.floor(s.elapsed);
      if (second !== lastSecond) {
        lastSecond = second;
        drawClock(s.elapsed);
        drawCctv(s.meter, s.elapsed);
        dirty = true;
      }
      const alarmOn = s.meter <= RULES.glitchBelow;
      alarm.intensity = alarmOn ? (options.reduced ? 6 : 4 + 6 * Math.max(0, Math.sin(t * 6))) : 0;
      beaconBody.color.setHex(alarmOn ? 0xff2a2a : 0x551111);
      if (alarmOn) dirty = true;
    }
    if (!options.reduced) {
      const phase = Math.floor(t * 4);
      blinking.forEach((led, i) => (led.visible = (phase + i * 7) % 5 !== 0));
      for (const [id, material] of leds) {
        if (states[id] === "open") material.color.setHex(Math.floor(t * 2) % 2 ? STATE_COLOUR.open : 0x5a4310);
      }
      dirty = true;
    }
    if (!dirty) return;
    dirty = false;
    target.set(eye.x - Math.sin(look.yaw) * Math.cos(look.pitch), eye.y + Math.sin(look.pitch), eye.z - Math.cos(look.yaw) * Math.cos(look.pitch));
    camera.lookAt(target);
    renderer.render(scene, camera);
  };

  const resize = () => {
    const width = canvas.clientWidth || 1;
    const height = canvas.clientHeight || 1;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // On a narrow screen, a wider view so the room still reads.
    camera.fov = width < height ? 80 : 62;
    camera.updateProjectionMatrix();
    dirty = true;
  };
  resize();
  drawCctv(100, 0);
  drawClock(0);
  frame = requestAnimationFrame(render);

  let lastStage = "";
  return {
    update(state) {
      latest = state;
      states = state.states;
      const key = JSON.stringify(state.states);
      if (key !== lastStage) {
        lastStage = key;
        for (const [id, p] of plates) p.draw(states[id], hovered === id);
        for (const [id, material] of leds) material.color.setHex(STATE_COLOUR[states[id]]);
        drawSoc(states.web);
        drawTerm(states.forensics, state.stage.gate);
        usbKey.visible = state.stage.gate;
        firewallBand?.color.setHex(state.stage.network ? 0x3ee08f : 0xfbbf24);
        leaf.position.x = state.stage.exit ? 4.9 - 1.1 : 4.9;
      }
      dirty = true;
    },
    setPaused(value) {
      paused = value;
      dirty = true;
    },
    resize,
    dispose() {
      cancelAnimationFrame(frame);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("keydown", onKey);
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        const materials = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
        for (const material of materials) {
          for (const value of Object.values(material)) if (value instanceof THREE.Texture) value.dispose();
          material.dispose();
        }
      });
      renderer.dispose();
    },
  };
}
