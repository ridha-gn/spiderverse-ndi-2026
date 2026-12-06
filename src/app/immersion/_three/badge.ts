// The visitor's badge and its lanyard: in the hand when it is taken from the
// pocket and presented to the reader, then around the neck for the rest of the
// visit. A guest's badge says « VISITEUR »; once the visitor has checked in at
// the reception (check-in.ts), it is reprinted with the name they chose, their
// visitor ID and their level (printBadges). Every counted room raises the
// level, and the Archives Oubliées turn the card gold: the MVP card.
//
// Two shapes of the same card: the one the hand holds (it lives in the hand's
// rig, viewmodel.ts) and the one worn on the chest. The worn one lives in the
// hand's scene too, where the eye is at the origin and looks along -z: it is
// tied to the body, so it comes into view when the visitor looks down.

import * as THREE from "three";
import { V, box, cyl, mat, put, rod, tube } from "./kit";
import type { BadgeFace } from "./badge-face";
import { badgeTexture } from "./textures";

export const BADGE = {
  width: 0.062,
  height: 0.094,
  /** The lanyard's colour: the museum's indigo. */
  ribbon: 0x4f46e5,
  /** Seconds for the lanyard to pass over the head. */
  putOn: 1.1,
  /** On the chest, seen from the eyes: below them and a little ahead. */
  chest: [0, -0.31, -0.15] as [number, number, number],
  /** How far the card leans away from the chest, so that its face can be seen from above (radians). */
  lean: 1.08,
};

const rad = THREE.MathUtils.degToRad;

/** The printed side of a card: `turned` prints it the other way up. */
function print(face: BadgeFace | null, turned: boolean): THREE.Texture {
  const texture = badgeTexture(face ?? undefined);
  if (turned) {
    texture.center.set(0.5, 0.5);
    texture.rotation = Math.PI;
  }
  return texture;
}

/**
 * The card, hanging from its clip: the clip is at the origin, the card below it, its face towards +z.
 * `turned` prints the face the other way up: on the chest, the wearer reads it from above.
 */
export function buildBadgeCard(turned = false, badge: BadgeFace | null = null): THREE.Group {
  const group = new THREE.Group();
  const edge = mat(0xe4e6f0, 0.5);
  const face = new THREE.MeshStandardMaterial({ map: print(badge, turned), roughness: 0.42 });
  face.userData.badgeTurned = turned;
  const card = new THREE.Mesh(new THREE.BoxGeometry(BADGE.width, BADGE.height, 0.0016), [edge, edge, edge, edge, face, mat(0xf6f7fb, 0.5)]);
  card.position.y = -(BADGE.height / 2 + 0.01);
  group.add(card);
  box(group, 0.017, 0.016, 0.0042, mat(0xc4c8d0, 0.3, 0.9), 0, -0.006, 0);
  return group;
}

/**
 * The badge as the hand holds it, in the rig's axes (the fist closes around the z axis): the
 * lanyard still rolled as it was in the pocket, the card standing out of the fist with its face
 * towards the visitor's eyes.
 */
export function buildHeldBadge(): THREE.Group {
  const group = new THREE.Group();
  const ribbon = mat(BADGE.ribbon, 0.85);
  cyl(group, 0.0148, 0.0148, 0.078, ribbon, 0, 0, 0.012, 20).rotation.x = Math.PI / 2;
  const tilt = rad(58);
  const along = V(0, Math.sin(tilt), -Math.cos(tilt));
  const foot = V(0, 0.004, -0.024);
  const card = buildBadgeCard();
  card.position.copy(foot).addScaledVector(along, BADGE.height + 0.01);
  card.rotation.x = -(Math.PI / 2 - tilt);
  group.add(card);
  // A length of ribbon from the clip, over the back of the hand, to the roll.
  tube(group, [card.position.clone(), card.position.clone().add(V(0.03, 0.012, 0.02)), V(0.042, 0.02, -0.01), V(0.02, 0.008, 0.04), V(0.004, 0, 0.05)], 0.0028, ribbon);
  return group;
}

export type WornBadge = {
  /** To add to the hand's scene. */
  group: THREE.Group;
  /** Passes the lanyard over the head; `instant` skips the gesture. */
  putOn(instant: boolean): void;
  /** Around the neck, the gesture over. */
  worn(): boolean;
  /** 0 before the gesture, 1 once it is over: the hand lifts the badge meanwhile. */
  progress(): number;
  /** Something to draw this frame? */
  visible(): boolean;
  tick(time: number, dt: number, look: { pitch: number; speed: number; stride: number }): void;
};

export function createWornBadge(steady: boolean): WornBadge {
  const group = new THREE.Group();
  const ribbon = mat(BADGE.ribbon, 0.85);

  // The body: it keeps its own "down" while the eyes look up and down.
  const body = put(group, new THREE.Group());
  const hang = put(body, new THREE.Group(), ...BADGE.chest);
  const card = buildBadgeCard(true);
  // Its face away from the chest, its lower edge swung forwards: the visitor reads it from above.
  card.rotation.set(BADGE.lean, Math.PI, 0);
  hang.add(card);
  // The two sides of the lanyard, up to the neck: thin, they pass close to the eyes.
  for (const side of [-1, 1]) rod(hang, V(0, 0, 0), V(side * 0.07, 0.19, 0.11), 0.0013, ribbon);
  body.visible = false;

  // The loop that passes over the head: seen from inside, a ring that grows until it leaves the view.
  const loop = put(group, new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.0036, 6, 44), ribbon));
  loop.scale.set(1, 1.25, 1);
  loop.visible = false;

  /** Seconds since the gesture started; negative before it. */
  let since = -1;
  let done = false;
  let swing = 0;

  return {
    group,
    putOn(instant) {
      if (done || since >= 0) return;
      if (instant || steady) done = true;
      else since = 0;
    },
    worn: () => done,
    progress: () => (done ? 1 : since < 0 ? 0 : Math.min(1, since / BADGE.putOn)),
    visible: () => done || since >= 0,
    tick(time, dt, look) {
      if (since >= 0 && !done) {
        since += dt;
        const k = Math.min(1, since / BADGE.putOn);
        // It comes up in front of the eyes during the first half, passes over the head in the second.
        const over = THREE.MathUtils.smoothstep(k, 0.35, 1);
        loop.visible = k > 0.12;
        loop.position.set(0.05 * (1 - over), -0.05 - 0.12 * over, -0.34 + 0.42 * over);
        loop.rotation.x = -0.5 * (1 - over);
        const size = 0.5 + 1.25 * over;
        loop.scale.set(size, size * 1.25, size);
        if (k >= 1) {
          done = true;
          loop.visible = false;
        }
      }
      body.visible = done;
      if (!done) return;
      body.rotation.x = -look.pitch;
      // The card swings a little at each step.
      const walk = steady ? 0 : Math.min(1, look.speed / 2.4);
      swing += (Math.sin(look.stride * Math.PI) * 0.09 * walk - swing) * (1 - Math.exp(-dt * 10));
      hang.rotation.z = swing + (steady ? 0 : Math.sin(time * 1.3) * 0.006);
    },
  };
}

/** The card's finish: the gold MVP card is slightly metallic, every other card plain plastic. */
export function finishCard(material: THREE.MeshStandardMaterial, mvp: boolean): void {
  material.metalness = mvp ? 0.5 : 0;
  material.roughness = mvp ? 0.3 : 0.42;
}

/**
 * Reprints every visitor's badge card found under `root` (held, worn, on the counter): a guest's without a
 * face, otherwise `face` (a guest's level, a visitor's badge, or the gold MVP card).
 */
export function printBadges(root: THREE.Object3D, face: BadgeFace | null): void {
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh) || !Array.isArray(object.material)) return;
    for (const material of object.material) {
      if (!(material instanceof THREE.MeshStandardMaterial) || material.userData.badgeTurned === undefined) continue;
      material.map?.dispose();
      material.map = print(face, material.userData.badgeTurned as boolean);
      finishCard(material, face?.mvp === true);
      material.needsUpdate = true;
    }
  });
}

/** The card under `root` printed this way up (`turned`: the worn one; otherwise the one the hand holds). */
export function findCard(root: THREE.Object3D, turned: boolean): THREE.Mesh | null {
  let found: THREE.Mesh | null = null;
  root.traverse((object) => {
    if (found || !(object instanceof THREE.Mesh) || !Array.isArray(object.material)) return;
    if (object.material.some((m: THREE.Material) => m.userData.badgeTurned === turned)) found = object;
  });
  return found;
}

export type GoldOverlay = {
  /** `gold`: how much of the card is gold (0 to 1); `sweep`: where the band of light is (null: none); `sparkle`: 0 to 1. */
  set(gold: number, sweep: number | null, sparkle: number, time: number): void;
  dispose(): void;
};

/** Where the sparkles shine around the card, in card units (−0.5 to 0.5 across, −0.5 to 0.5 up). */
const SPARKLES: [number, number][] = [
  [-0.56, 0.38],
  [0.58, 0.44],
  [0.6, -0.12],
  [-0.6, -0.3],
  [0.2, 0.56],
  [-0.24, -0.56],
  [0.5, -0.5],
];

/**
 * The gold card laid over the printed face of `card`, for the MVP cutscene (mvp-cutscene.ts). `reveal`: the
 * gold uncovers the card from left to right behind a band of light, with sparkles around it; otherwise
 * (reduced motion) the gold face only fades in over the old one.
 */
export function goldOverlay(card: THREE.Mesh, face: BadgeFace, reveal: boolean): GoldOverlay {
  const turned = (card.material as THREE.Material[]).some((m) => m.userData.badgeTurned === true);
  const group = new THREE.Group();
  group.position.z = 0.00085; // just over the card's face (it is 1.6 mm thick)
  card.add(group);

  const texture = print({ ...face, mvp: true }, turned);
  const gold = new THREE.MeshStandardMaterial({ map: texture, transparent: !reveal, opacity: reveal ? 1 : 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 });
  finishCard(gold, true);
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(BADGE.width, BADGE.height), gold);
  sheet.visible = false;
  group.add(sheet);

  const glow = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 };
  const bandMaterial = new THREE.MeshBasicMaterial({ color: 0xfff1c4, opacity: 0, ...glow });
  const band = new THREE.Mesh(new THREE.PlaneGeometry(BADGE.width * 0.16, BADGE.height * 1.02), bandMaterial);
  band.visible = false;
  group.add(band);

  const sparkMaterial = new THREE.MeshBasicMaterial({ color: 0xfff6d8, opacity: 0.95, ...glow });
  const sparkGeometry = new THREE.PlaneGeometry(0.0035, 0.0035);
  const sparks = SPARKLES.map(([x, y]) => {
    const spark = new THREE.Mesh(sparkGeometry, sparkMaterial);
    spark.position.set(x * BADGE.width, y * BADGE.height, 0.002);
    spark.visible = false;
    group.add(spark);
    return spark;
  });

  return {
    set(amount, sweep, sparkle, time) {
      sheet.visible = amount > 0;
      if (reveal) {
        // Only the left part of the gold face, as far as the band has gone.
        const k = Math.max(amount, 0.0001);
        sheet.scale.x = k;
        sheet.position.x = -BADGE.width / 2 + (k * BADGE.width) / 2;
        texture.repeat.x = k;
      } else {
        gold.opacity = amount;
      }
      band.visible = sweep !== null;
      if (sweep !== null) {
        band.position.x = -BADGE.width / 2 + sweep * BADGE.width;
        // Brightest over the card, fading out beyond its edges.
        const outside = Math.max(0, -sweep, sweep - 1);
        bandMaterial.opacity = 0.85 * Math.max(0, 1 - outside / 0.2);
      }
      sparks.forEach((spark, index) => {
        spark.visible = sparkle > 0;
        const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(time * 9 + index * 1.7));
        spark.scale.setScalar(Math.max(0.0001, sparkle * twinkle));
        spark.rotation.z = Math.PI / 4 + time * 2 + index;
      });
    },
    dispose() {
      card.remove(group);
      texture.dispose();
      gold.dispose();
      sheet.geometry.dispose();
      bandMaterial.dispose();
      band.geometry.dispose();
      sparkMaterial.dispose();
      sparkGeometry.dispose();
    },
  };
}
