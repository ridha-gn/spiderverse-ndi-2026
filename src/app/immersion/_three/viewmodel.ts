// The visitor's own hand, holding the flashlight: what you see at the bottom
// right of the view when the light is out. It is drawn after the museum, in a
// small scene of its own, so it never sinks into a wall and keeps its shape
// when the lens widens for a run.
//
// The hand is a real rigged model (the WebXR "generic hand", MIT licence, see
// CREDITS.md). Its 25 joints are closed around the flashlight by a small rule:
// each phalanx bends until it touches the handle. The flashlight, the glove's
// cuff and the sleeve are modelled here.
//
// The hold is the one used with a tail-switch flashlight: the forearm comes up
// from below, the fist closes around the handle, the lens leaves the fist on
// the little finger's side and the thumb rests on the switch at the tail.
//
// This file only shows and moves the hand. Walking, jumping and sliding stay in
// engine.ts, which tells the hand what the visitor is doing; the light itself
// stays in flashlight.ts, which is told where the lens is.

import * as THREE from "three";
import { loadScene } from "./assets";
import { buildHeldBadge } from "./badge";
import type { LightMode } from "./flashlight";
import { knurlTexture, weaveTexture } from "./textures";

/** How the hand holds the flashlight. Lengths in metres, angles in degrees, in the hand model's own axes. */
export const GRIP = {
  /** Radius of the handle. */
  radius: 0.0155,
  /** A point of the flashlight's axis, in front of the palm. */
  point: [0.001, -0.045, 0.006] as [number, number, number],
  /**
   * Direction of the beam, turned from the fingers' direction: +90 leaves on the thumb's side,
   * -90 on the little finger's side (across the palm, as a fist holds a handle). `lean` tips it towards the palm.
   */
  tilt: -90,
  lean: 0,
  /** Which way the hand is turned around the flashlight: at 68 the back of the hand faces right and the forearm comes from below. */
  roll: 68,
  /** How far the palm sits behind the middle of the handle (negative: ahead of it, so the thumb reaches the tail). */
  back: -0.018,
  /** Half the thickness of a finger at each phalanx: the bone stops this far from the handle. */
  pad: [0.0098, 0.0086, 0.0074] as [number, number, number],
  /** The most each joint may bend, and what it does when it meets nothing. */
  most: [88, 100, 70] as [number, number, number],
  /**
   * The thumb: extra turn of its three joints (x bends, y spreads, z twists). These values were
   * found by trying many: they put the pad of the thumb on the middle of the tail cap.
   */
  thumb: [
    [-5, -7, 11],
    [-6, -7, 1],
    [-40, 0, 0],
  ] as [number, number, number][],
  /** Where the sleeve leaves the wrist, and towards where (the elbow): the wrist is bent about 25 degrees. */
  wrist: [0.03, 0.062, 0.006] as [number, number, number],
  elbow: [-0.04, 0.91, -0.42] as [number, number, number],
};

/** Where the hand is in the view. The eye is at the origin and looks along -z. */
export const VIEW = {
  fov: 50,
  /** The middle of the handle, at rest: right of the eye, below it, ahead of it. */
  rest: new THREE.Vector3(0.132, -0.118, -0.36),
  /** No further right than this share of the half-width of the picture (a phone held upright is narrow). */
  across: 0.58,
  /** Put away: lower, closer, pointing at the floor. */
  away: { x: 0.07, y: -0.3, z: 0.1, pitch: -1.0, roll: 0.55 },
  /** Seconds between the thumb's push and the click, and for the whole push. */
  click: 0.07,
  push: 0.2,
  /**
   * From white light to ultraviolet or back: the thumb holds the button down longer while the wrist
   * turns the head a little, like a selector ring. Seconds to the click, for the whole gesture, and how
   * far the wrist turns (radians).
   */
  twistClick: 0.18,
  twist: 0.38,
  twistTurn: 0.22,
  /** The badge held out to the reader, then lifted to pass its lanyard over the head: how far the hand moves. */
  offer: { x: -0.085, y: 0.04, z: -0.1 },
  lift: { x: -0.1, y: 0.12, z: 0.1 },
};

/** What the hand holds: the flashlight, or the visitor's badge at the reception desk. */
export type Carried = "torch" | "badge";

/** What the engine tells the hand each frame. */
export type HandInput = {
  /** 1 while walking, 0 while an object is examined: the hand is then put away. */
  allowed: number;
  yaw: number;
  pitch: number;
  /** Metres per second on the floor, and where the visitor is in the walking cycle (one unit per footstep). */
  speed: number;
  stride: number;
  /** 0 walking to 1 running; 0 standing to 1 sliding. */
  effort: number;
  crouch: number;
  /** Vertical speed (jump, fall) and the knee bend of a landing, in metres. */
  rise: number;
  dip: number;
  /** How bright the place is, from 0.5 (a dim room) to 1 (the rotunda): the hand is lit like its surroundings. */
  daylight: number;
  /** 0 to 1: the badge is held out to the reader; lifted towards the head. */
  offer: number;
  lift: number;
};

export type Viewmodel = {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  /** True once the hand model has arrived. Until then (or if it never does) the light works without a hand. */
  ready(): boolean;
  /** The visitor wants white light, ultraviolet light, or none: the hand comes up, the thumb pushes the switch. */
  want(mode: LightMode): void;
  wanted(): LightMode;
  /** What the hand should hold. To change, it goes down, swaps, and comes back up; the light is switched off first. */
  carry(item: Carried): void;
  /** What it holds now. */
  carried(): Carried;
  /** A coloured glow on what the hand holds: the reader's light on the badge. */
  flash(color: number, intensity: number): void;
  /** Something to draw this frame? */
  visible(): boolean;
  /** 0 = put away, 1 = held up. */
  raised(): number;
  /** Where the lens is and where it points, seen from the eye. */
  lens: THREE.Vector3;
  axis: THREE.Vector3;
  resize(aspect: number): void;
  tick(time: number, dt: number, input: HandInput): void;
  /** How bright the lens looks (0 to 1), in white and in ultraviolet. */
  glow(white: number, uv?: number): void;
  /** Test helper: the grip's settings and the parts, to adjust the pose by eye. */
  debug(): { grip: typeof GRIP; view: typeof VIEW; pose(): void; rig: THREE.Group; camera: THREE.PerspectiveCamera; parts: Record<string, THREE.Object3D> };
};

const FINGERS = ["index-finger", "middle-finger", "ring-finger", "pinky-finger"] as const;
const LENS_Z = -0.094;
const TAIL_Z = 0.064;
const rad = THREE.MathUtils.degToRad;

/** Distance between the segment a-b and the endless line through `point` along `along` (a unit vector). */
export function reach(a: THREE.Vector3, b: THREE.Vector3, point: THREE.Vector3, along: THREE.Vector3): number {
  const u = b.clone().sub(a);
  const w = a.clone().sub(point);
  const uu = u.dot(u);
  const ud = u.dot(along);
  const denominator = uu - ud * ud;
  const t = denominator > 1e-9 ? THREE.MathUtils.clamp((ud * along.dot(w) - u.dot(w)) / denominator, 0, 1) : 0;
  const q = a.clone().addScaledVector(u, t).sub(point);
  return q.addScaledVector(along, -q.dot(along)).length();
}

/** The flashlight, built along -z (the lens looks forward), the middle of its handle at the origin. */
function buildTorch() {
  const group = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0x1c1e26, metalness: 0.85, roughness: 0.36 });
  const steel = new THREE.MeshStandardMaterial({ color: 0xa4a9b6, metalness: 0.95, roughness: 0.25 });
  const accent = new THREE.MeshStandardMaterial({ color: 0x4f46e5, metalness: 0.7, roughness: 0.35 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x0c0d11, metalness: 0, roughness: 0.9 });
  const R = GRIP.radius;
  // Revolved around y, then laid down: +y becomes -z, the direction of the beam.
  const lathe = (profile: [number, number][], material: THREE.Material, segments = 40) => {
    const geometry = new THREE.LatheGeometry(
      profile.map(([radius, y]) => new THREE.Vector2(radius, y)),
      segments,
    );
    geometry.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geometry, material);
    group.add(mesh);
    return mesh;
  };
  // Tail cap, with the lanyard ring's groove.
  lathe(
    [
      [0, -0.064],
      [0.011, -0.064],
      [0.0135, -0.0615],
      [0.0148, -0.058],
      [0.0148, -0.05],
      [0.0136, -0.049],
      [0.0136, -0.047],
      [R, -0.046],
    ],
    metal,
  );
  // Handle: a knurled sleeve between two smooth ends.
  lathe(
    [
      [R, -0.046],
      [R, -0.04],
      [R - 0.0006, -0.0395],
    ],
    metal,
  );
  const knurl = knurlTexture();
  knurl.wrapS = knurl.wrapT = THREE.RepeatWrapping;
  knurl.repeat.set(22, 16);
  const grip = new THREE.Mesh(
    new THREE.CylinderGeometry(R, R, 0.0745, 40, 1, true).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x1c1e26, metalness: 0.8, roughness: 0.5, bumpMap: knurl, bumpScale: 1.6 }),
  );
  grip.position.z = 0.00225;
  group.add(grip);
  lathe(
    [
      [R - 0.0006, 0.035],
      [R, 0.0355],
      [R, 0.041],
      [0.0146, 0.042],
    ],
    metal,
  );
  // A ring in the museum's colour, then the head opens out to the bezel.
  lathe(
    [
      [0.0146, 0.042],
      [0.0158, 0.0425],
      [0.0158, 0.0455],
      [0.0146, 0.046],
    ],
    accent,
  );
  lathe(
    [
      [0.0146, 0.046],
      [0.0162, 0.05],
      [0.0172, 0.058],
      [0.0222, 0.071],
      [0.0232, 0.073],
      [0.0232, 0.0885],
    ],
    metal,
  );
  lathe(
    [
      [0.0232, 0.0885],
      [0.0236, 0.089],
      [0.0236, 0.0925],
      [0.0226, 0.0945],
      [0.0205, 0.0945],
      [0.0198, 0.092],
    ],
    steel,
  );
  // Cooling fins around the head.
  for (const y of [0.0765, 0.0805, 0.0845]) {
    const fin = new THREE.Mesh(new THREE.TorusGeometry(0.0234, 0.0009, 6, 40), metal);
    fin.position.z = -y;
    group.add(fin);
  }
  // Inside the head: the mirror, the diode at its bottom, the glass in front.
  const mirror = lathe(
    [
      [0.0045, 0.0725],
      [0.011, 0.079],
      [0.0165, 0.0865],
      [0.0198, 0.092],
    ],
    new THREE.MeshStandardMaterial({ color: 0xdfe3ea, metalness: 1, roughness: 0.12, side: THREE.DoubleSide, emissive: 0xfff1d8, emissiveIntensity: 0 }),
  );
  const diode = new THREE.Mesh(
    new THREE.CircleGeometry(0.0045, 20),
    new THREE.MeshStandardMaterial({ color: 0xe9d98a, roughness: 0.4, emissive: 0xfff4de, emissiveIntensity: 0 }),
  );
  diode.position.z = -0.0726;
  diode.rotation.y = Math.PI;
  group.add(diode);
  const glass = new THREE.Mesh(
    new THREE.CircleGeometry(0.0199, 32),
    new THREE.MeshStandardMaterial({ color: 0xcfe0ff, metalness: 0, roughness: 0.05, transparent: true, opacity: 0.16, emissive: 0xfff4de, emissiveIntensity: 0 }),
  );
  glass.position.z = -0.0922;
  glass.rotation.y = Math.PI;
  group.add(glass);

  // The switch, in the middle of the tail cap, under the thumb: a rubber button in a steel collar.
  const button = new THREE.Group();
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.0072, 0.0012, 8, 24), steel);
  collar.rotation.x = Math.PI / 2;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.0058, 0.0066, 0.0042, 20), rubber);
  cap.position.y = 0.0016;
  button.add(collar, cap);
  button.position.z = TAIL_Z;
  button.rotation.x = Math.PI / 2; // the button's own "up" is the tail's direction
  group.add(button);

  const lit = [mirror.material, diode.material, glass.material] as THREE.MeshStandardMaterial[];
  return {
    group,
    button,
    cap,
    glow(white: number, uv = 0) {
      // The ultraviolet diode looks violet and much dimmer than the white one.
      const level = white + 0.45 * uv;
      const tint = level > 0 ? (0.45 * uv) / level : 0;
      for (const material of lit) material.emissive.copy(WARM).lerp(VIOLET, tint);
      lit[0].emissiveIntensity = 1.4 * level;
      lit[1].emissiveIntensity = 9 * level;
      lit[2].emissiveIntensity = 2.2 * level;
      lit[2].opacity = 0.16 + 0.5 * level;
    },
  };
}

const WARM = new THREE.Color(0xfff4de);
const VIOLET = new THREE.Color(0x8a5cff);

/** `onSwitch` runs at the click of the switch: that is when the light really changes, from `from` to `mode`. */
export function createViewmodel(environment: THREE.Texture, steady: boolean, onSwitch: (mode: LightMode, from: LightMode) => void): Viewmodel {
  const scene = new THREE.Scene();
  scene.environment = environment;
  scene.environmentIntensity = 0.55;
  const camera = new THREE.PerspectiveCamera(VIEW.fov, 1, 0.01, 4);
  const sky = new THREE.HemisphereLight(0xdde4ff, 0x23242c, 1);
  scene.add(sky);
  const key = new THREE.DirectionalLight(0xfff1de, 1.6);
  key.position.set(-0.5, 0.9, 0.6);
  scene.add(key);
  // What the lit lens throws back on the thumb and the bezel.
  const spill = new THREE.PointLight(0xfff1d8, 0, 0.3, 2);
  spill.position.set(0, 0.012, LENS_Z - 0.03);

  const rig = new THREE.Group();
  rig.visible = false;
  scene.add(rig);
  const torch = buildTorch();
  rig.add(torch.group, spill);
  // The badge takes the flashlight's place in the fist when the receptionist asks for it.
  const badge = buildHeldBadge();
  badge.visible = false;
  const flash = new THREE.PointLight(0x6fc6ff, 0, 0.6, 2);
  flash.position.set(0, 0.09, -0.11);
  rig.add(badge, flash);
  let item: Carried = "torch";
  let wantItem: Carried = "torch";

  const parts: Record<string, THREE.Object3D> = { torch: torch.group, badge };
  const lens = new THREE.Vector3(0.2, -0.2, -0.3);
  const axis = new THREE.Vector3(0, 0, -1);
  let ready = false;
  let wish: LightMode = "off"; // what the visitor asked for
  let lit: LightMode = "off"; // what the switch says
  let twisting = false; // the push under way goes from one light to the other
  let raise = 0;
  let raiseSpeed = 0;
  let push = -1; // seconds since the thumb started pushing; negative = not pushing
  let clicked = false;
  let aspect = 1;
  let swayX = 0;
  let swayY = 0;
  let lastYaw: number | null = null;
  let lastPitch = 0;
  let run = 0;
  let float = 0;
  /** Poses the fingers again (after the model arrives, or after a setting is changed in test mode). */
  let pose = () => {};
  let thumbBones: THREE.Object3D[] = [];
  let thumbHeld: THREE.Quaternion[] = [];

  loadScene("hand/right.glb").then((model) => {
    if (!model) return;
    const hand = new THREE.Group();
    hand.add(model);
    const bone = (name: string) => model.getObjectByName(name) ?? null;
    const wrist = bone("wrist");
    const chains = [
      ["thumb-metacarpal", "thumb-phalanx-proximal", "thumb-phalanx-distal", "thumb-tip"],
      ...FINGERS.map((finger) => ["metacarpal", "phalanx-proximal", "phalanx-intermediate", "phalanx-distal", "tip"].map((part) => `${finger}-${part}`)),
    ].map((names) => names.map(bone));
    if (!wrist || chains.some((chain) => chain.some((joint) => !joint))) return;
    const joints = chains as THREE.Object3D[][];
    // The file lists the 25 joints side by side. A finger only curls as one if each joint carries the next.
    model.updateWorldMatrix(true, true);
    for (const chain of joints) {
      wrist.attach(chain[0]);
      for (let i = 1; i < chain.length; i += 1) chain[i - 1].attach(chain[i]);
    }
    const rest = new Map<THREE.Object3D, THREE.Quaternion>();
    for (const chain of joints) for (const joint of chain) rest.set(joint, joint.quaternion.clone());

    // A cotton glove, like the ones used to handle the collections.
    const weave = weaveTexture();
    weave.wrapS = weave.wrapT = THREE.RepeatWrapping;
    weave.repeat.set(26, 26);
    const cotton = new THREE.MeshStandardMaterial({ color: 0xdcd6c8, roughness: 0.94, metalness: 0, bumpMap: weave, bumpScale: 0.7 });
    model.traverse((child) => {
      const mesh = child as THREE.SkinnedMesh;
      if (!mesh.isMesh) return;
      mesh.material = cotton;
      mesh.frustumCulled = false; // its box is the open hand's, not the closed fist's
    });

    // The glove's ribbed cuff, then the jacket's sleeve, towards the elbow.
    const arm = new THREE.Group();
    const ribs = weaveTexture(true);
    ribs.wrapS = ribs.wrapT = THREE.RepeatWrapping;
    ribs.repeat.set(30, 1);
    const cuff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0325, 0.031, 0.046, 28, 1, true),
      new THREE.MeshStandardMaterial({ color: 0xd3cdbe, roughness: 0.96, bumpMap: ribs, bumpScale: 1.4, side: THREE.DoubleSide }),
    );
    cuff.position.y = 0.012;
    cuff.scale.z = 0.8;
    const cloth = new THREE.MeshStandardMaterial({ color: 0x1b2140, roughness: 0.92, bumpMap: weave, bumpScale: 0.5, side: THREE.DoubleSide });
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.0385, 0.36, 28, 1, true), cloth);
    sleeve.position.y = 0.2;
    sleeve.scale.z = 0.86;
    const hem = new THREE.Mesh(new THREE.TorusGeometry(0.0388, 0.0026, 8, 28), new THREE.MeshStandardMaterial({ color: 0x4f46e5, roughness: 0.6 }));
    hem.rotation.x = Math.PI / 2;
    hem.position.y = 0.021;
    hem.scale.y = 0.86;
    arm.add(cuff, sleeve, hem);
    hand.add(arm);
    rig.add(hand);
    Object.assign(parts, { hand, model, arm, wrist });

    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const local = (joint: THREE.Object3D, out: THREE.Vector3) => hand.worldToLocal(joint.getWorldPosition(out));
    const bend = new THREE.Quaternion();
    const X = new THREE.Vector3(1, 0, 0);

    pose = () => {
      for (const [joint, quaternion] of rest) joint.quaternion.copy(quaternion);
      hand.position.set(0, 0, 0);
      hand.quaternion.identity();
      rig.updateWorldMatrix(true, true);

      // The flashlight's axis in the hand's own space.
      const along = new THREE.Vector3(Math.sin(rad(GRIP.lean)) * -1, -Math.cos(rad(GRIP.tilt)), -Math.sin(rad(GRIP.tilt))).normalize();
      const point = new THREE.Vector3(...GRIP.point);

      // Fingers: each phalanx bends until it rests on the handle.
      joints.slice(1).forEach((chain) => {
        for (let k = 0; k < 3; k += 1) {
          const joint = chain[k + 1];
          const start = rest.get(joint)!;
          let angle = 0;
          for (; angle < GRIP.most[k]; angle += 1) {
            joint.quaternion.copy(start).multiply(bend.setFromAxisAngle(X, -rad(angle)));
            joint.updateWorldMatrix(false, true);
            if (reach(local(joint, a), local(chain[k + 2], b), point, along) <= GRIP.radius + GRIP.pad[k]) break;
          }
        }
      });
      // Thumb: it bends over the end of the handle, its pad on the switch.
      const thumb = joints[0];
      thumbBones = thumb.slice(0, 3);
      thumbBones.forEach((joint, index) => {
        const [x, y, z] = GRIP.thumb[index];
        joint.quaternion.copy(rest.get(joint)!).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(rad(x), rad(y), rad(z))));
      });
      thumbHeld = thumbBones.map((joint) => joint.quaternion.clone());
      rig.updateWorldMatrix(true, true);

      // The flashlight's own axes, seen from the hand: forward, up (the side shown to the visitor), right.
      const palm = new THREE.Vector3(1, 0, 0).addScaledVector(along, -along.x).normalize();
      const side = new THREE.Vector3().crossVectors(along, palm);
      const up = palm.multiplyScalar(Math.cos(rad(GRIP.roll))).addScaledVector(side, -Math.sin(rad(GRIP.roll))).normalize();
      const back = along.clone().negate();
      const right = new THREE.Vector3().crossVectors(up, back);
      const frame = new THREE.Matrix4().makeBasis(right, up, back).setPosition(point.addScaledVector(along, -GRIP.back));
      // Seen from the flashlight, the hand is the other way round.
      frame.invert().decompose(hand.position, hand.quaternion, hand.scale);

      // The sleeve leaves the wrist towards the elbow.
      arm.position.set(...GRIP.wrist);
      arm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...GRIP.elbow).normalize());
      rig.updateWorldMatrix(true, true);
    };
    pose();
    ready = true;
  });

  const offset = new THREE.Euler();
  const turn = new THREE.Quaternion();
  const look = new THREE.Matrix4();
  const home = new THREE.Vector3();
  const far = new THREE.Vector3(0, 0, -7);
  const UP = new THREE.Vector3(0, 1, 0);
  const pushed = new THREE.Quaternion();
  const X = new THREE.Vector3(1, 0, 0);

  return {
    scene,
    camera,
    ready: () => ready,
    want(mode) {
      // No light while the badge is in the hand.
      wish = wantItem === "torch" ? mode : "off";
    },
    carry(next) {
      wantItem = next;
      if (next !== "torch") wish = "off";
    },
    carried: () => item,
    flash(color, intensity) {
      flash.color.set(color);
      flash.intensity = intensity;
    },
    wanted: () => wish,
    visible: () => ready && raise > 0.012,
    raised: () => raise,
    lens,
    axis,
    resize(value) {
      aspect = value;
      camera.aspect = value;
      camera.updateProjectionMatrix();
    },
    glow(white, uv = 0) {
      torch.glow(white, uv);
      spill.intensity = 0.12 * white + 0.03 * uv;
      spill.color.copy(WARM).lerp(VIOLET, white + uv > 0 ? uv / (white + uv) : 0);
    },
    debug: () => ({ grip: GRIP, view: VIEW, pose, rig, camera, parts }),
    tick(time, dt, input) {
      if (!ready) return;
      const up = input.allowed > 0.5;

      // The switch: the hand must be up before the thumb pushes; the light changes at the click.
      if (push < 0 && up && wish !== lit && (lit !== "off" || raise > 0.9)) {
        push = 0;
        clicked = false;
        twisting = wish !== "off" && lit !== "off";
      }
      const length = twisting ? VIEW.twist : VIEW.push;
      if (push >= 0) {
        push += dt;
        if (!clicked && push >= (twisting ? VIEW.twistClick : VIEW.click)) {
          clicked = true;
          const from = lit;
          lit = wish;
          onSwitch(lit, from);
        }
        if (push >= length) push = -1;
      }
      const pressing = push >= 0 ? Math.sin((Math.PI * push) / length) : 0;
      const twist = twisting && push >= 0 ? pressing * VIEW.twistTurn * (steady ? 0.3 : 1) : 0;

      // A change of object happens out of sight: down, swap, up again.
      const swapping = wantItem !== item;
      if (swapping && lit === "off" && push < 0 && raise < 0.03) {
        item = wantItem;
        torch.group.visible = item === "torch";
        badge.visible = item === "badge";
        raiseSpeed = 0;
      }
      // Up while the light is on, wanted, or being switched, and while the badge is held;
      // put away otherwise, and during an examination.
      const goal = up && !swapping && (item === "badge" || wish !== "off" || lit !== "off" || push >= 0) ? 1 : 0;
      if (steady) {
        raise += (goal - raise) * (1 - Math.exp(-dt * 16));
      } else {
        // A light spring: the hand arrives a touch too high and settles.
        raiseSpeed += ((goal - raise) * (goal ? 120 : 105) - raiseSpeed * (goal ? 17.5 : 20)) * dt;
        raise = THREE.MathUtils.clamp(raise + raiseSpeed * dt, 0, 1.08);
      }
      sky.intensity = 0.95 * input.daylight;
      key.intensity = 1.5 * input.daylight;
      rig.visible = raise > 0.012;
      if (!rig.visible) {
        lastYaw = null;
        return;
      }

      // The hand trails behind the gaze, and catches up.
      if (lastYaw !== null && !steady) {
        const turned = input.yaw - lastYaw;
        const tipped = input.pitch - lastPitch;
        if (Math.abs(turned) < 0.6) swayX = THREE.MathUtils.clamp(swayX + turned, -0.16, 0.16);
        swayY = THREE.MathUtils.clamp(swayY + tipped, -0.12, 0.12);
      }
      lastYaw = input.yaw;
      lastPitch = input.pitch;
      const settle = Math.exp(-dt * 9);
      swayX *= settle;
      swayY *= settle;
      run += (input.effort - run) * (1 - Math.exp(-dt * 6));
      float += (THREE.MathUtils.clamp(-input.rise * 0.007, -0.035, 0.03) - float) * (1 - Math.exp(-dt * 12));

      const walk = steady ? 0 : Math.min(1, input.speed / 2.4) * (1 - input.crouch);
      const swing = Math.sin(input.stride * Math.PI);
      const tread = Math.cos(input.stride * Math.PI * 2);
      const breath = steady ? 0 : 1;
      const away = 1 - raise;

      home.copy(VIEW.rest);
      // A phone held upright is narrow, and its buttons fill the bottom right corner:
      // the hand comes a little towards the middle and a little higher, to stay in sight.
      const narrow = THREE.MathUtils.clamp(1 - aspect, 0, 0.55);
      home.x = Math.min(home.x, (VIEW.across - 0.3 * narrow) * Math.tan(rad(VIEW.fov) / 2) * -home.z * aspect);
      home.y += 0.075 * narrow;
      rig.position.set(
        home.x + away * VIEW.away.x + swayX * 0.05 + swing * 0.007 * walk * (1 + run) - 0.018 * run + 0.02 * input.crouch,
        home.y +
          away * VIEW.away.y +
          swayY * 0.04 +
          tread * 0.0045 * walk * (1 + 1.2 * run) -
          0.024 * run +
          0.035 * input.crouch +
          float -
          input.dip * 0.5 +
          Math.sin(time * 1.7) * 0.0022 * breath,
        home.z + away * VIEW.away.z + 0.03 * run + 0.03 * input.crouch,
      );
      // The badge held out to the reader, then lifted towards the head.
      if (item === "badge") {
        rig.position.x += VIEW.offer.x * input.offer + VIEW.lift.x * input.lift;
        rig.position.y += VIEW.offer.y * input.offer + VIEW.lift.y * input.lift;
        rig.position.z += VIEW.offer.z * input.offer + VIEW.lift.z * input.lift;
      }
      // At rest the beam meets the middle of the view seven metres ahead.
      rig.quaternion.setFromRotationMatrix(look.lookAt(rig.position, far, UP));
      offset.set(
        away * VIEW.away.pitch - swayY * 0.55 - 0.1 * run + tread * 0.012 * walk * (1 + run) + pressing * 0.014 + Math.sin(time * 1.7 + 1) * 0.004 * breath,
        -swayX * 0.6 + swing * 0.014 * walk * (1 + run),
        away * VIEW.away.roll + swayX * 0.35 + 0.16 * run - 0.34 * input.crouch + Math.sin(time * 1.1) * 0.006 * breath + twist,
      );
      rig.quaternion.multiply(turn.setFromEuler(offset));

      // The thumb comes down on the switch, and the button sinks with it.
      thumbBones.forEach((joint, index) => {
        joint.quaternion.copy(thumbHeld[index]);
        if (index > 0) joint.quaternion.multiply(pushed.setFromAxisAngle(X, -rad(index === 1 ? 5 : 9) * pressing));
      });
      torch.cap.position.y = 0.0016 - 0.0018 * pressing;

      rig.updateWorldMatrix(true, false);
      lens.set(0, 0, LENS_Z).applyMatrix4(rig.matrixWorld);
      axis.set(0, 0, -1).transformDirection(rig.matrixWorld);
    },
  };
}
