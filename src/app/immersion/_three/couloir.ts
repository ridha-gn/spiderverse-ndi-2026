// « Le couloir sombre » in 3D (couloir-plan.ts says where everything is): a bare concrete corridor behind the
// security room's exit door, in the dark. Without the night-vision glasses the visitor sees almost nothing: the
// faint light of the open door behind them and a dim red emergency light by the stairs. With the glasses on
// (the page tints the view green, Immersion.tsx), the corridor shows, the marks on the floor glow along the way,
// and the key on the left wall shines. At the end, stairs go up to a landing; a ladder on the end wall leads to
// the hatch in its ceiling (hatch.ts), which the key opens, into the room of « Le Mur de l'Oubli ».

import * as THREE from "three";
import {
  COULOIR,
  HATCH_BELOW_TARGET,
  KEY_TARGET,
  LANDING,
  STAIRS,
  TOP,
  couloirCeiling,
  couloirConstrain,
  couloirExit,
  couloirGround,
  couloirMarks,
  couloirSpawn,
  type Passage,
} from "./couloir-plan";
import { buildHatch, type Hatch } from "./hatch";
import type { Area, Target } from "./world";

export type Couloir = Area & {
  /** Shows the passage as it is: the glasses on or off, the key on its hook or taken, the hatch open. */
  show(passage: Passage, animate: boolean): void;
  hatch3d: Hatch;
  keyAt: THREE.Vector3;
};

/** How bright the room's light is, in the dark and through the glasses. */
const DARK = 0.035;
const SEEN = 1.9;

const std = (color: number, roughness: number, metalness = 0, extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });

function box(parent: THREE.Object3D, w: number, h: number, d: number, material: THREE.Material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

/** A label painted on a small board: white letters on dark green, like the exit signs. */
function labelTexture(text: string): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 96;
  const g = canvas.getContext("2d")!;
  g.fillStyle = "#0b2a1a";
  g.fillRect(0, 0, 256, 96);
  g.strokeStyle = "#7dffb0";
  g.lineWidth = 6;
  g.strokeRect(6, 6, 244, 84);
  g.fillStyle = "#e9fff1";
  g.font = "bold 46px system-ui, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(text, 128, 50);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function buildCouloir(reducedMotion: boolean): Couloir {
  const group = new THREE.Group();
  const { w, low, stairs, end } = COULOIR;
  const half = w / 2;
  const concrete = std(0x5d6066, 0.95);
  const floorMat = std(0x45484d, 0.9);
  const ceilingMat = std(0x3d4045, 1);
  const metal = std(0x6b7078, 0.45, 0.8);

  // ---- The corridor: floor, walls, ceiling, then the stairwell, taller --------------------------
  const corridorLength = -stairs.from;
  box(group, w, 0.1, corridorLength, floorMat, 0, -0.05, stairs.from / 2);
  box(group, w, 0.1, corridorLength, ceilingMat, 0, low + 0.05, stairs.from / 2);
  for (const sign of [-1, 1]) box(group, 0.1, low, corridorLength, concrete, sign * (half + 0.05), low / 2, stairs.from / 2);
  const wellLength = stairs.from - end;
  const wellMiddle = (stairs.from + end) / 2;
  for (const sign of [-1, 1]) box(group, 0.1, TOP, wellLength, concrete, sign * (half + 0.05), TOP / 2, wellMiddle);
  // The stairwell's ceiling, around the hatch's opening.
  const { hatch: opening } = COULOIR;
  const near = opening.z + opening.size / 2;
  const far = opening.z - opening.size / 2;
  box(group, w + 0.2, 0.1, stairs.from - near, ceilingMat, 0, TOP + 0.05, (stairs.from + near) / 2);
  box(group, w + 0.2, 0.1, far - end + 0.1, ceilingMat, 0, TOP + 0.05, (far + end - 0.1) / 2);
  const side = (w + 0.2) / 2 - opening.size / 2;
  for (const sign of [-1, 1]) box(group, side, 0.1, opening.size, ceilingMat, opening.x + sign * (opening.size / 2 + side / 2), TOP + 0.05, opening.z);
  // Above the corridor's ceiling, the stairwell's wall, and the end wall behind the landing.
  box(group, w, TOP - low, 0.1, concrete, 0, (TOP + low) / 2, stairs.from + 0.05);
  box(group, w + 0.2, TOP, 0.1, concrete, 0, TOP / 2, end - 0.05);
  // The wall around the door, behind the visitor who comes in.
  const door = COULOIR.door;
  box(group, half - door.w / 2, low, 0.1, concrete, -(half + door.w / 2) / 2, low / 2, 0.05);
  box(group, half - door.w / 2, low, 0.1, concrete, (half + door.w / 2) / 2, low / 2, 0.05);
  box(group, door.w, low - door.h, 0.1, concrete, 0, (low + door.h) / 2, 0.05);
  // Through the open door: the security room's dim blue light, seen even in the dark.
  const doorway = new THREE.Mesh(new THREE.PlaneGeometry(door.w, door.h), new THREE.MeshBasicMaterial({ color: 0x24344a }));
  doorway.position.set(0, door.h / 2, 0.06);
  doorway.rotation.y = Math.PI;
  group.add(doorway);
  // Pipes along the ceiling, and the lamps that do not work.
  for (const x of [-0.75, -0.55]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, corridorLength, 10), metal);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(x, low - 0.12, stairs.from / 2);
    group.add(pipe);
  }
  for (let z = -2.5; z > stairs.from; z -= 3) box(group, 0.3, 0.06, 0.9, std(0x2b2e33, 0.6, 0.3), 0.3, low - 0.04, z);

  // ---- The stairs and the landing ------------------------------------------------------------------
  for (let i = 0; i < stairs.steps; i += 1) {
    const top = (i + 1) * STAIRS.rise;
    const z0 = stairs.from - i * STAIRS.run;
    box(group, w, top, STAIRS.run, floorMat, 0, top / 2, z0 - STAIRS.run / 2);
    // A yellow edge on each step.
    box(group, w, 0.012, 0.05, std(0x7a6a24, 0.6), 0, top + 0.006, z0 - 0.025);
  }
  const landingLength = stairs.to - end;
  box(group, w, LANDING, landingLength, floorMat, 0, LANDING / 2, (stairs.to + end) / 2);
  // The handrail along the right wall.
  const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, Math.hypot(stairs.from - stairs.to, stairs.rise), 8), metal);
  rail.position.set(half - 0.08, stairs.rise / 2 + 0.95, (stairs.from + stairs.to) / 2);
  rail.rotation.x = Math.PI / 2 + Math.atan2(stairs.rise, stairs.from - stairs.to);
  group.add(rail);
  // A ladder on the end wall, up to the hatch.
  const { hatch, ladder } = COULOIR;
  for (const sign of [-1, 1]) box(group, 0.05, TOP - LANDING, 0.05, metal, hatch.x + sign * (ladder.w / 2), (TOP + LANDING) / 2, end + 0.1);
  for (let i = 0; i < ladder.rungs; i += 1) box(group, ladder.w, 0.035, 0.035, metal, hatch.x, LANDING + 0.3 + i * 0.28, end + 0.1);
  // The red emergency light above the stairs: almost nothing, but enough to know there is a way.
  const emergency = box(group, 0.3, 0.1, 0.06, new THREE.MeshBasicMaterial({ color: 0xff3020 }), 0, low - 0.25, stairs.from + 0.12);
  emergency.castShadow = false;
  const red = new THREE.PointLight(0xff2a14, 0.9, 5, 2);
  red.position.set(0, low - 0.4, stairs.from + 0.4);
  group.add(red);

  // ---- The marks on the floor, glowing with the glasses -------------------------------------------
  const markMat = new THREE.MeshBasicMaterial({ color: 0xa8ffc6, toneMapped: false });
  const marks = new THREE.Group();
  marks.visible = false;
  group.add(marks);
  for (const z of couloirMarks()) {
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.36, 3), markMat);
    arrow.rotation.x = -Math.PI / 2; // lying flat, pointing towards -z
    arrow.scale.set(1, 1, 0.12);
    arrow.position.set(0, 0.012, z);
    marks.add(arrow);
  }

  // ---- The key on its hook, on the left wall ------------------------------------------------------
  const { key } = COULOIR;
  const board = new THREE.Group();
  board.position.set(key.x, key.y, key.z);
  board.rotation.y = Math.PI / 2; // facing +x, into the corridor
  group.add(board);
  box(board, 0.42, 0.56, 0.03, std(0x3a2a1e, 0.8), 0, 0, 0);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.135), new THREE.MeshBasicMaterial({ map: labelTexture("TRAPPE"), toneMapped: false }));
  sign.position.set(0, 0.19, 0.017);
  board.add(sign);
  box(board, 0.03, 0.03, 0.08, metal, 0, 0.07, 0.05); // the hook
  const keyMat = std(0xd8b25a, 0.28, 0.95, { emissive: 0xffd36a, emissiveIntensity: 0.25 });
  const keyGroup = new THREE.Group();
  keyGroup.position.set(0, -0.02, 0.06);
  board.add(keyGroup);
  const bow = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.014, 10, 24), keyMat);
  bow.position.y = 0.04;
  keyGroup.add(bow);
  box(keyGroup, 0.022, 0.2, 0.018, keyMat, 0, -0.1, 0);
  box(keyGroup, 0.05, 0.022, 0.018, keyMat, 0.026, -0.17, 0);
  box(keyGroup, 0.036, 0.022, 0.018, keyMat, 0.019, -0.125, 0);
  // Its halo, seen through the glasses: the key is the brightest thing in the corridor.
  const halo = new THREE.Mesh(
    new THREE.CircleGeometry(0.2, 32),
    new THREE.MeshBasicMaterial({ color: 0xd9ffe6, transparent: true, opacity: 0.35, depthWrite: false, toneMapped: false }),
  );
  halo.position.set(0, -0.06, 0.02);
  halo.visible = false;
  board.add(halo);
  const keyProxy = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.7, 0.5), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
  keyProxy.userData.target = KEY_TARGET;
  keyProxy.position.set(0, 0, 0.2);
  board.add(keyProxy);

  // ---- The hatch in the landing's ceiling ---------------------------------------------------------
  const hatch3d = buildHatch({ side: "ceiling", at: { x: hatch.x, y: TOP, z: hatch.z }, size: hatch.size, target: HATCH_BELOW_TARGET, reducedMotion });
  group.add(hatch3d.group);

  const ambientBase = DARK;
  const ambient = new THREE.HemisphereLight(0xb0c4d8, 0x202428, ambientBase);
  group.add(ambient);

  const exitTarget: Target = { kind: "exit", name: "La salle de sécurité", to: "galerie-archives" };
  const interactables: THREE.Object3D[] = [keyProxy, hatch3d.proxy];
  let wearing = false;
  let time = 0;

  const area: Couloir = {
    id: COULOIR.id,
    name: COULOIR.name,
    group,
    colliders: [],
    interactables,
    stations: [],
    ambient,
    ambientBase,
    constrain: couloirConstrain,
    ground: couloirGround,
    ceiling: couloirCeiling,
    trigger: (p) => (couloirExit(p.x, p.z) ? exitTarget : null),
    spawn: couloirSpawn,
    hatch3d,
    keyAt: new THREE.Vector3(key.x + 0.1, key.y, key.z),
    show(passage, animate) {
      wearing = passage.wearing;
      // Through the glasses everything shows, in the green of the page's filter; without, the dark.
      area.ambientBase = wearing ? SEEN : DARK;
      ambient.color.setHex(wearing ? 0xe6fff0 : 0xb0c4d8);
      ambient.groundColor.setHex(wearing ? 0x4a5a50 : 0x202428);
      marks.visible = wearing;
      halo.visible = wearing && !passage.key;
      keyMat.emissiveIntensity = wearing ? 1.4 : 0.25;
      keyGroup.visible = !passage.key;
      // The key taken, nothing on the hook can be taken any more.
      keyProxy.layers.set(passage.key ? 31 : 0);
      hatch3d.setOpen(passage.hatchOpen, animate);
    },
    tick(_time, dt) {
      time += dt;
      hatch3d.tick(dt);
      // The key's halo breathes a little (still with reduced motion).
      if (halo.visible && !reducedMotion) (halo.material as THREE.MeshBasicMaterial).opacity = 0.28 + 0.12 * Math.sin(time * 2.6);
    },
  };
  return area;
}
