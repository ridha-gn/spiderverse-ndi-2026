// The flags of Tunisia and France in the reception hall: cloth drawn on a canvas
// (no image file), hung by rings from a brass pole on two wall brackets. The
// cloth falls in soft vertical folds that move a little, as in the draught of the
// doors; with reduced motion the folds stay still. Where they hang and how each
// flag is constructed is in flag-plan.ts.

import * as THREE from "three";
import { FLAGS, FLAG_HEIGHT, FLAG_LENGTH, FLAG_OFF_WALL, FLAG_WALL_Z, FRANCE, TUNISIA, starOutline, type FlagId } from "./flag-plan";
import { box, cyl, mat, put } from "./kit";

const TEX_W = 768;
const TEX_H = Math.round(TEX_W * (2 / 3));

/** The flag drawn flat, hoist on the left. */
function flagTexture(id: FlagId) {
  const element = document.createElement("canvas");
  element.width = TEX_W;
  element.height = TEX_H;
  const g = element.getContext("2d");
  if (!g) throw new Error("Canvas 2D indisponible");
  if (id === "france") {
    FRANCE.bands.forEach((colour, i) => {
      g.fillStyle = colour;
      g.fillRect(Math.round((i * TEX_W) / 3), 0, Math.ceil(TEX_W / 3) + 1, TEX_H);
    });
  } else {
    // Cloth units are fractions of the length: one unit is TEX_W pixels.
    const circle = (c: { u: number; v: number; d: number }, colour: string) => {
      g.fillStyle = colour;
      g.beginPath();
      g.arc(c.u * TEX_W, c.v * TEX_W, (c.d / 2) * TEX_W, 0, Math.PI * 2);
      g.fill();
    };
    g.fillStyle = TUNISIA.red;
    g.fillRect(0, 0, TEX_W, TEX_H);
    circle(TUNISIA.disc, TUNISIA.white);
    circle(TUNISIA.crescentOuter, TUNISIA.red);
    circle(TUNISIA.crescentInner, TUNISIA.white);
    g.fillStyle = TUNISIA.red;
    g.beginPath();
    starOutline(TUNISIA.star.u, TUNISIA.star.v, TUNISIA.star.d / 2).forEach(([u, v], i) =>
      i === 0 ? g.moveTo(u * TEX_W, v * TEX_W) : g.lineTo(u * TEX_W, v * TEX_W),
    );
    g.closePath();
    g.fill();
  }
  // A faint weave, so that it reads as cloth and not as a screen.
  g.globalAlpha = 0.05;
  g.fillStyle = "#000";
  for (let y = 0; y < TEX_H; y += 3) g.fillRect(0, y, TEX_W, 1);
  g.globalAlpha = 1;
  const texture = new THREE.CanvasTexture(element);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

const COLUMNS = 32;
const ROWS = 12;
const RINGS = 7;

/** One flag on its pole. Returns the group and how to move its folds. */
function buildFlag(id: FlagId, label: string) {
  const group = new THREE.Group();
  group.name = label;
  const brass = mat(0xb4975a, 0.32, 0.95);

  const geometry = new THREE.PlaneGeometry(FLAG_LENGTH, FLAG_HEIGHT, COLUMNS, ROWS);
  const rest = Float32Array.from(geometry.attributes.position.array);
  const cloth = new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({ map: flagTexture(id), roughness: 0.82, metalness: 0, side: THREE.DoubleSide }),
  );
  cloth.castShadow = false;
  cloth.receiveShadow = true;
  group.add(cloth);

  // The pole, its two finials and the brackets that hold it off the wall.
  const poleY = FLAG_HEIGHT / 2 + 0.07;
  const pole = cyl(group, 0.022, 0.022, FLAG_LENGTH + 0.2, brass, 0, poleY, 0.02, 12);
  pole.rotation.z = Math.PI / 2;
  for (const side of [-1, 1]) {
    put(group, new THREE.Mesh(new THREE.SphereGeometry(0.045, 14, 10), brass), side * (FLAG_LENGTH / 2 + 0.12), poleY, 0.02);
    box(group, 0.04, 0.04, FLAG_OFF_WALL + 0.02, brass, side * (FLAG_LENGTH / 2 - 0.02), poleY, -FLAG_OFF_WALL / 2 + 0.01).castShadow = false;
    box(group, 0.12, 0.16, 0.02, brass, side * (FLAG_LENGTH / 2 - 0.02), poleY, -FLAG_OFF_WALL + 0.01).castShadow = false;
  }
  // The rings the cloth hangs from.
  const ring = new THREE.TorusGeometry(0.034, 0.007, 6, 16);
  for (let i = 0; i < RINGS; i += 1) {
    const x = -FLAG_LENGTH / 2 + 0.03 + (i / (RINGS - 1)) * (FLAG_LENGTH - 0.06);
    put(group, new THREE.Mesh(ring, brass), x, poleY - 0.012, 0.02).rotation.y = Math.PI / 2;
  }

  /** Folds hang from the rings: deep between two rings at the top, softer and wider lower down. */
  const position = geometry.attributes.position;
  const drape = (time: number) => {
    const array = position.array as Float32Array;
    for (let i = 0; i < position.count; i += 1) {
      const x = rest[i * 3];
      const y = rest[i * 3 + 1];
      const down = 0.5 - y / FLAG_HEIGHT; // 0 at the top, 1 at the bottom
      const across = (x + FLAG_LENGTH / 2) / FLAG_LENGTH;
      const folds = Math.sin(across * (RINGS - 1) * Math.PI * 2 + 0.6 * Math.sin(time * 0.7 + across * 3));
      const swell = Math.sin(across * Math.PI * 2.2 - time * 0.9) * 0.022 * down;
      array[i * 3] = x + 0.012 * down * Math.sin(time * 0.6 + across * 2);
      // Between two rings, the top edge sags a little.
      array[i * 3 + 1] = y - (down < 0.02 ? 0.018 * Math.abs(Math.sin(across * (RINGS - 1) * Math.PI)) : 0);
      array[i * 3 + 2] = folds * (0.03 - 0.012 * down) + swell;
    }
    position.needsUpdate = true;
    geometry.computeVertexNormals();
  };
  drape(0);
  return { group, cloth, drape };
}

/**
 * Hangs the two flags on the far wall of the hall. Their folds move by themselves (each frame the
 * cloth is drawn), so the hall's code only has to call this once.
 */
export function hangFlags(hall: THREE.Group, reducedMotion: boolean): THREE.Group {
  const group = new THREE.Group();
  group.name = "Drapeaux";
  for (const spot of FLAGS) {
    const flag = buildFlag(spot.id, spot.label);
    flag.group.position.set(spot.x, spot.y, FLAG_WALL_Z + FLAG_OFF_WALL);
    group.add(flag.group);
    if (reducedMotion) continue;
    let last = -1;
    flag.cloth.onBeforeRender = () => {
      const time = performance.now() / 1000;
      if (time - last < 1 / 40) return; // once per frame is plenty (shadow passes call this too)
      last = time;
      flag.drape(time);
    };
  }
  hall.add(group);
  return group;
}
