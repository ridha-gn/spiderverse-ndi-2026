// « Visiter à deux »: the other visitors of a shared visit, drawn in the museum. Each is the Rocketbox character
// already used for the guard of the security room (public/models/cyber/guard.glb, MIT), without his mug, his coat
// tinted in the colour of their seat, their first name floating above their head. They glide between the
// server's updates (drawn VISIT_TIMES.delay in the past, between two known poses), walk or stand as they move,
// crouch in a slide, hold a beam when their flashlight is on, and fade out when they go quiet. Only those in the
// same area as the visitor are shown. Loaded only in a shared visit.
//
// Until the model has arrived (or if it never does: data saving, a failed download) each companion is a plain
// capsule in their colour: being seen never depends on the file.

import * as THREE from "three";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { VISIT_TIMES, addSample, closeUp, presence, sampleAt, seatColour, type Companion, type Pose, type Sample } from "../_lib/visite";
import { loadModel } from "./assets";
import type { MuseumLayer } from "./engine";

const FILE = "cyber/guard.glb";
/** Above this speed (m/s) a companion walks; the animation's pace follows their speed from there. */
const WALKING = 0.25;
const WALK_PACE = 1.15;
const LABEL = { width: 512, height: 112, scale: 0.0021, above: 2.08 };
const BLEND = 0.25;
/** A companion not heard of for this long, and no longer in the server's list, is taken away. */
const FORGET = VISIT_TIMES.fadeTo + 4000;
/** A companion who left (gone from the server's list) fades out over this long (ms). */
const LEAVING = 1500;

/** How far in the past a companion on the direct link is drawn (ms): a little more than the gap between two poses. */
const DIRECT_DELAY = 110;
/** A companion heard directly within this long is drawn from the direct link only (ms; standing still, they send a pose a second). */
const DIRECT_FRESH = 2500;

export type CompanionView = { seat: number; name: string; area: string; x: number; z: number; shown: boolean; opacity: number; clip: string; model: boolean; light: boolean };

export type Companions = MuseumLayer & {
  /** New poses from the server, received at `receivedAt` (performance.now()). */
  heard(companions: readonly Companion[], receivedAt: number): void;
  /** A pose that came straight from a companion's browser (the direct link), received at `receivedAt`. */
  direct(seat: number, pose: Pose, receivedAt: number): void;
  /** Test helper: what each companion looks like now. */
  probe(): CompanionView[];
  dispose(): void;
};

type Shared = { scene: THREE.Group; animations: THREE.AnimationClip[] };
let shared: Promise<Shared | null> | null = null;
const model = () => (shared ??= loadModel(FILE));

/** The first name on a dark rounded tag with the seat's colour, drawn on a canvas. */
function nameTag(name: string, colour: string): THREE.Sprite {
  const canvas = document.createElement("canvas");
  canvas.width = LABEL.width;
  canvas.height = LABEL.height;
  const g = canvas.getContext("2d")!;
  g.font = "700 54px Inter, system-ui, sans-serif";
  const text = name.length > 24 ? `${name.slice(0, 23)}…` : name;
  const width = Math.min(LABEL.width - 8, g.measureText(text).width + 112);
  const left = (LABEL.width - width) / 2;
  g.fillStyle = "rgba(10, 12, 24, 0.82)";
  g.beginPath();
  g.roundRect(left, 8, width, LABEL.height - 16, 40);
  g.fill();
  g.lineWidth = 5;
  g.strokeStyle = colour;
  g.stroke();
  g.fillStyle = colour;
  g.beginPath();
  g.arc(left + 46, LABEL.height / 2, 16, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#ffffff";
  g.textBaseline = "middle";
  g.fillText(text, left + 80, LABEL.height / 2 + 2, width - 100);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
  sprite.scale.set(LABEL.width * LABEL.scale, LABEL.height * LABEL.scale, 1);
  sprite.position.y = LABEL.above;
  sprite.renderOrder = 5;
  return sprite;
}

/** The beam of a companion's flashlight: a faint cone in front of their chest, no real light (it would recompile every material). */
function beam(): THREE.Group {
  const group = new THREE.Group();
  const cone = new THREE.Mesh(
    new THREE.ConeGeometry(0.42, 2.6, 20, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xfff1d0, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  );
  // The cone's tip at the hand, opening forwards (+z is where the character faces).
  cone.rotation.x = -Math.PI / 2;
  cone.position.z = 1.3;
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 8), new THREE.MeshBasicMaterial({ color: 0xfff6e0 }));
  group.add(cone, bulb);
  group.position.set(0.18, 1.18, 0.28);
  group.visible = false;
  return group;
}

type Avatar = {
  seat: number;
  name: string;
  root: THREE.Group;
  /** Turned and lowered as a whole: the character or the capsule. */
  body: THREE.Group;
  capsule: THREE.Mesh;
  tag: THREE.Sprite;
  light: THREE.Group;
  materials: THREE.Material[];
  mixer: THREE.AnimationMixer | null;
  actions: Map<string, THREE.AnimationAction>;
  clip: string;
  samples: Sample[];
  /** When their latest update was true, on the page's clock. */
  heardAt: number;
  /** When their last pose came straight from their browser (the direct link), on the page's clock. */
  directAt: number;
  /** How far in the past they are drawn (ms): short on the direct link, longer by the server. */
  delay: number;
  listed: boolean;
  /** When they dropped out of the server's list (they left), on the page's clock. */
  goneAt: number | null;
  last: { x: number; z: number } | null;
  speed: number;
  slide: number;
  fading: boolean;
  opacity: number;
  area: string;
};

function play(avatar: Avatar, clip: string, pace = 1) {
  const action = avatar.actions.get(clip);
  if (!action) return;
  action.setEffectiveTimeScale(pace);
  if (avatar.clip === clip) return;
  const previous = avatar.actions.get(avatar.clip);
  avatar.clip = clip;
  action.reset().setEffectiveWeight(1).fadeIn(BLEND).play();
  previous?.fadeOut(BLEND);
}

/** Dresses a copy of the character for this seat: own materials, the coat in the seat's colour, no mug. */
function dress(avatar: Avatar, source: Shared, colour: THREE.Color) {
  const character = cloneSkinned(source.scene) as THREE.Group;
  character.traverse((child) => {
    if (/mug|coffee/i.test(child.name)) child.visible = false;
    if (!(child instanceof THREE.Mesh)) return;
    child.castShadow = true;
    child.frustumCulled = false;
    const materials = (Array.isArray(child.material) ? child.material : [child.material]).map((m: THREE.Material) => {
      const material = m.clone() as THREE.MeshStandardMaterial;
      if (/mug|coffee/i.test(material.name)) child.visible = false;
      // The uniform's texture is dark: the colour is pushed above 1 so the seat reads at a glance.
      else if (/body/i.test(material.name)) material.color.copy(colour).multiplyScalar(1.8);
      else material.color.setScalar(0.82);
      if (material.transparent) {
        material.transparent = false;
        material.alphaTest = 0.35;
      }
      avatar.materials.push(material);
      return material;
    });
    child.material = Array.isArray(child.material) ? materials : materials[0];
  });
  avatar.mixer = new THREE.AnimationMixer(character);
  for (const clip of source.animations) avatar.actions.set(clip.name, avatar.mixer.clipAction(clip));
  avatar.clip = "";
  play(avatar, "stand");
  avatar.mixer.update(0);
  avatar.capsule.visible = false;
  avatar.body.add(character);
  if (avatar.fading) fade(avatar, true);
}

/** Lets the avatar's materials be see-through (or solid again): switched once, when the fading starts or ends. */
function fade(avatar: Avatar, on: boolean) {
  for (const material of avatar.materials) {
    material.transparent = on;
    material.depthWrite = !on;
    material.needsUpdate = true;
  }
}

export function buildCompanions(): Companions {
  const group = new THREE.Group();
  group.name = "visite-companions";
  const avatars = new Map<number, Avatar>();
  let area = "";
  let loaded: Shared | null = null;
  void model().then((source) => {
    loaded = source;
    if (source) for (const avatar of avatars.values()) dress(avatar, source, new THREE.Color(seatColour(avatar.seat).hex));
  });

  function create(companion: Companion): Avatar {
    const colour = new THREE.Color(seatColour(companion.seat).hex);
    const root = new THREE.Group();
    const body = new THREE.Group();
    const capsuleMaterial = new THREE.MeshStandardMaterial({ color: colour, roughness: 0.6 });
    const capsule = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 1.15, 6, 14), capsuleMaterial);
    capsule.position.y = 0.84;
    capsule.castShadow = true;
    body.add(capsule);
    const light = beam();
    body.add(light);
    const tag = nameTag(companion.name, seatColour(companion.seat).hex);
    root.add(body, tag);
    root.visible = false;
    group.add(root);
    const avatar: Avatar = {
      seat: companion.seat,
      name: companion.name,
      root,
      body,
      capsule,
      tag,
      light,
      materials: [capsuleMaterial],
      mixer: null,
      actions: new Map(),
      clip: "",
      samples: [],
      heardAt: 0,
      directAt: -1e9,
      delay: VISIT_TIMES.delay,
      listed: true,
      goneAt: null,
      last: null,
      speed: 0,
      slide: 0,
      fading: false,
      opacity: 1,
      area: companion.area,
    };
    if (loaded) dress(avatar, loaded, colour);
    return avatar;
  }

  function remove(avatar: Avatar) {
    group.remove(avatar.root);
    avatar.mixer?.stopAllAction();
    // Only what was made here: the character's geometries are shared by every copy.
    avatar.capsule.geometry.dispose();
    for (const part of avatar.light.children) {
      (part as THREE.Mesh).geometry.dispose();
      ((part as THREE.Mesh).material as THREE.Material).dispose();
    }
    for (const material of avatar.materials) material.dispose();
    avatar.tag.material.map?.dispose();
    avatar.tag.material.dispose();
    avatars.delete(avatar.seat);
  }

  return {
    group,
    heard(companions, receivedAt) {
      for (const avatar of avatars.values()) avatar.listed = false;
      for (const companion of companions) {
        let avatar = avatars.get(companion.seat);
        // The seat changed hands (someone left, someone else came): a new character, with the new name.
        if (avatar && avatar.name !== companion.name) {
          remove(avatar);
          avatar = undefined;
        }
        avatar ??= create(companion);
        avatars.set(companion.seat, avatar);
        avatar.listed = true;
        const at = receivedAt - companion.age;
        avatar.heardAt = Math.max(avatar.heardAt, at);
        // Followed on the direct link: the server's copy is older than what is already drawn, yet stamped later
        // (when it reached the server), and would pull the character back a step.
        if (receivedAt - avatar.directAt < DIRECT_FRESH) continue;
        const { area, x, y, z, yaw, walking, running, sliding, light } = companion;
        avatar.samples = addSample(avatar.samples, { area, x, y, z, yaw, walking, running, sliding, light, at });
      }
    },
    direct(seat, pose, receivedAt) {
      // Only someone the server has already named: the direct link adds speed, not visitors.
      const avatar = avatars.get(seat);
      if (!avatar) return;
      avatar.heardAt = Math.max(avatar.heardAt, receivedAt);
      avatar.directAt = receivedAt;
      avatar.samples = addSample(avatar.samples, { ...pose, at: receivedAt });
    },
    tick(dt, here, eyes) {
      area = here;
      const now = performance.now();
      for (const avatar of [...avatars.values()]) {
        const quiet = now - avatar.heardAt;
        avatar.goneAt = avatar.listed ? null : (avatar.goneAt ?? now);
        const leaving = avatar.goneAt === null ? 1 : Math.max(0, 1 - (now - avatar.goneAt) / LEAVING);
        if (!avatar.listed && (quiet > FORGET || leaving === 0)) {
          remove(avatar);
          continue;
        }
        // On the direct link poses come 15 times a second: the character is drawn almost live.
        const wanted = now - avatar.directAt < DIRECT_FRESH ? DIRECT_DELAY : VISIT_TIMES.delay;
        avatar.delay += (wanted - avatar.delay) * (1 - Math.exp(-dt * 3));
        const pose = sampleAt(avatar.samples, now - avatar.delay);
        // Gone quiet: they fade out after a few seconds; left: at once.
        // Right against this visitor's eyes (two people on the same spot): not drawn, rather than a face filling the view.
        const near = pose && eyes ? closeUp(Math.hypot(pose.x - eyes.x, pose.z - eyes.z)) : 1;
        avatar.opacity = Math.min(presence(quiet), leaving, near);
        const shown = Boolean(pose) && pose!.area === area && avatar.opacity > 0;
        avatar.root.visible = shown;
        if (!pose || !shown) {
          avatar.last = null;
          continue;
        }
        avatar.area = pose.area;
        avatar.root.position.set(pose.x, pose.y, pose.z);
        // The camera looks towards −z at yaw 0; the character faces +z.
        avatar.body.rotation.y = pose.yaw + Math.PI;
        // How fast they really go on screen, smoothed: it chooses between walking and standing.
        const moved = avatar.last ? Math.hypot(pose.x - avatar.last.x, pose.z - avatar.last.z) / Math.max(dt, 1e-3) : 0;
        avatar.speed += (Math.min(moved, 8) - avatar.speed) * (1 - Math.exp(-dt * 8));
        avatar.last = { x: pose.x, z: pose.z };
        const walking = avatar.speed > WALKING || (pose.walking && quiet < VISIT_TIMES.active * 3);
        if (walking) play(avatar, "walk", THREE.MathUtils.clamp(Math.max(avatar.speed, WALK_PACE * 0.6) / WALK_PACE, 0.6, 2.2));
        else play(avatar, "stand");
        // A slide: lower and leaning back, as the visitor's own view drops.
        avatar.slide += ((pose.sliding ? 1 : 0) - avatar.slide) * (1 - Math.exp(-dt * 10));
        avatar.body.position.y = -0.45 * avatar.slide;
        avatar.body.rotation.x = -0.35 * avatar.slide;
        // The flashlight: white, or violet for the ultraviolet light.
        avatar.light.visible = pose.light !== "off";
        if (avatar.light.visible) {
          const colour = pose.light === "uv" ? 0x9b6bff : 0xfff1d0;
          for (const part of avatar.light.children) ((part as THREE.Mesh).material as THREE.MeshBasicMaterial).color.setHex(colour);
        }
        avatar.mixer?.update(dt);
        // Gone quiet: they fade out, name included.
        const fading = avatar.opacity < 1;
        if (fading !== avatar.fading) {
          avatar.fading = fading;
          fade(avatar, fading);
        }
        for (const material of avatar.materials) material.opacity = avatar.opacity;
        avatar.tag.material.opacity = avatar.opacity;
      }
    },
    probe() {
      return [...avatars.values()].map((a) => ({
        seat: a.seat,
        name: a.name,
        area: a.area,
        x: Math.round(a.root.position.x * 100) / 100,
        z: Math.round(a.root.position.z * 100) / 100,
        shown: a.root.visible,
        opacity: Math.round(a.opacity * 100) / 100,
        clip: a.clip,
        model: a.mixer !== null,
        light: a.light.visible,
      }));
    },
    dispose() {
      for (const avatar of [...avatars.values()]) remove(avatar);
    },
  };
}
