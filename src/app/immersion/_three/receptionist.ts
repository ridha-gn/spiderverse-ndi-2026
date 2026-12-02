// The receptionist who stands behind the desk of the hall: a rigged character
// (Microsoft Rocketbox, MIT, see public/models/accueil/LICENSE.txt) and what
// brings them to life. The file carries the animations (standing, waving,
// talking, showing the way); the code here blends them, turns the head towards
// the visitor, blinks the eyes and moves the mouth while the voice speaks.
//
// The mouth follows the rhythm of speech, not its sounds: the device's voice
// does not say which sound it is making.

import * as THREE from "three";
import { loadModel } from "./assets";

const FILE = "accueil/receptionist.glb";

/** A gesture made once, over the standing or talking pose. */
export type Gesture = "wave" | "present";

export type Receptionist = {
  /** Stands at its own origin, looking towards +z: the hall places and turns it. */
  group: THREE.Group;
  gesture(name: Gesture): void;
  /** Talking: the hands and the mouth move. */
  speaking(on: boolean): void;
  /** Once per frame. `visitor` is where the visitor's eyes are, in the world. */
  tick(time: number, dt: number, visitor: THREE.Vector3): void;
  /** Test helper. */
  probe(): { loaded: boolean; action: string | null; speaking: boolean; yaw: number; pitch: number; mouth: number };
};

/** How far the head turns to follow someone, in radians, and how the turn is shared from the chest up. */
const TURN = { yaw: 1.15, pitch: 0.4, sight: 11 };
const SHARE: [string, number][] = [
  ["Bip01_Spine2", 0.15],
  ["Bip01_Neck", 0.3],
  ["Bip01_Head", 0.55],
];
/** How much of the lamps' light the character's textures give back. */
const SHADE = 0.55;
const UP = new THREE.Vector3(0, 1, 0);
const SIDE = new THREE.Vector3(1, 0, 0);

export function buildReceptionist(reducedMotion: boolean): Receptionist {
  const group = new THREE.Group();

  let mixer: THREE.AnimationMixer | null = null;
  const actions = new Map<string, THREE.AnimationAction>();
  let current: THREE.AnimationAction | null = null;
  let gesturing = false;
  let talking = false;
  /** The meshes whose face can change shape, and the bones that turn to look. */
  const faces: THREE.Mesh[] = [];
  const bones: { bone: THREE.Object3D; share: number }[] = [];
  let head: THREE.Object3D | null = null;

  const rest = () => actions.get(talking ? "talk" : "idle") ?? null;

  function fadeTo(next: THREE.AnimationAction | null, seconds: number) {
    if (!next || next === current) return;
    next.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).fadeIn(seconds).play();
    current?.fadeOut(seconds);
    current = next;
  }

  void loadModel(FILE).then((model) => {
    if (!model) return;
    model.scene.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      child.castShadow = true;
      // The body moves away from the box it had when standing still: never let it be culled.
      child.frustumCulled = false;
      if (child.morphTargetDictionary) faces.push(child);
      const material = child.material as THREE.MeshStandardMaterial;
      // The desk is brightly lit for the counter's sake: the dark suit and the hair keep their depth.
      material.color.setScalar(SHADE);
      if (material.transparent) {
        // Hair and lashes: cut out rather than blended, so they sort correctly with the head behind them.
        material.transparent = false;
        material.alphaTest = 0.35;
        material.side = THREE.DoubleSide;
      }
    });
    for (const [name, share] of SHARE) {
      const bone = model.scene.getObjectByName(name);
      if (bone) bones.push({ bone, share });
    }
    head = model.scene.getObjectByName("Bip01_Head") ?? null;

    mixer = new THREE.AnimationMixer(model.scene);
    for (const clip of model.animations) actions.set(clip.name, mixer.clipAction(clip));
    for (const name of ["wave", "present"]) {
      const once = actions.get(name);
      if (!once) continue;
      once.setLoop(THREE.LoopOnce, 1);
      once.clampWhenFinished = true;
    }
    mixer.addEventListener("finished", () => {
      gesturing = false;
      fadeTo(rest(), 0.6);
    });
    fadeTo(rest(), 0);
    mixer.update(0);
    group.add(model.scene);
  });

  // ---- The face ---------------------------------------------------------------------------
  function shape(name: string, value: number) {
    for (const face of faces) {
      const index = face.morphTargetDictionary?.[name];
      if (index !== undefined && face.morphTargetInfluences) face.morphTargetInfluences[index] = value;
    }
  }
  let blinkAt = 2;
  let mouth = 0;

  // ---- The look ---------------------------------------------------------------------------
  let yaw = 0;
  let pitch = 0;
  const local = new THREE.Vector3();
  const eyes = new THREE.Vector3();
  const frame = new THREE.Quaternion();
  const turn = new THREE.Quaternion();
  const tilt = new THREE.Quaternion();
  const world = new THREE.Quaternion();
  const parent = new THREE.Quaternion();

  return {
    group,
    gesture(name) {
      const action = actions.get(name);
      // With reduced motion the receptionist keeps still: the words and the subtitles say it all.
      if (!action || reducedMotion) return;
      gesturing = true;
      fadeTo(action, 0.35);
    },
    speaking(on) {
      talking = on;
      if (!gesturing && !reducedMotion) fadeTo(rest(), 0.5);
    },
    tick(time, dt, visitor) {
      if (!mixer || !head) return;
      mixer.update(reducedMotion ? 0 : dt);

      // Where the visitor is, seen from the receptionist: straight ahead is +z.
      group.updateWorldMatrix(true, true);
      head.getWorldPosition(eyes);
      group.worldToLocal(local.copy(visitor));
      group.worldToLocal(eyes);
      local.sub(eyes);
      const distance = Math.hypot(local.x, local.z);
      const seen = distance < TURN.sight && local.z > -0.5;
      const wantedYaw = seen ? THREE.MathUtils.clamp(Math.atan2(local.x, local.z), -TURN.yaw, TURN.yaw) : 0;
      const wantedPitch = seen ? THREE.MathUtils.clamp(Math.atan2(local.y, distance), -TURN.pitch, TURN.pitch) : 0;
      const ease = reducedMotion ? 1 : 1 - Math.exp(-dt * 4.5);
      yaw += (wantedYaw - yaw) * ease;
      pitch += (wantedPitch - pitch) * ease;

      // The turn is added to the animated pose, in the world, a share for each bone from the chest up.
      group.getWorldQuaternion(frame);
      for (const { bone, share } of bones) {
        turn.setFromAxisAngle(UP, yaw * share);
        tilt.setFromAxisAngle(SIDE, -pitch * share);
        turn.multiply(tilt);
        // From the receptionist's own axes to the world's: frame · turn · frame⁻¹.
        world.copy(frame).multiply(turn).multiply(tilt.copy(frame).invert());
        bone.getWorldQuaternion(turn);
        world.multiply(turn);
        bone.parent?.getWorldQuaternion(parent);
        bone.quaternion.copy(parent.invert()).multiply(world);
        bone.updateWorldMatrix(false, false);
      }
      // The eyes finish what the head could not turn.
      const beyond = seen ? THREE.MathUtils.clamp((Math.atan2(local.x, local.z) - yaw) / 0.6, -1, 1) : 0;
      shape("AU_61_EyesTurnLeft", Math.max(0, beyond) * 0.8);
      shape("AU_62_EyesTurnRight", Math.max(0, -beyond) * 0.8);

      // A blink every few seconds.
      if (time > blinkAt + 0.16) blinkAt = time + 2.2 + ((time * 7.3) % 3.4);
      const blink = time < blinkAt ? 0 : Math.sin(((time - blinkAt) / 0.16) * Math.PI);
      shape("AU_45_Blink", blink);

      // The mouth opens and closes at the pace of speech while the voice is heard.
      mouth += ((talking ? 1 : 0) - mouth) * (1 - Math.exp(-dt * 12));
      const beat = Math.max(0, Math.sin(time * 14.5) * 0.6 + Math.sin(time * 6.1 + 1.3) * 0.5);
      shape("AA_VI_10_aa", mouth * Math.min(1, beat) * 0.75);
      shape("AA_VI_13_O", mouth * Math.max(0, Math.sin(time * 3.7 + 0.4)) * 0.35);
      shape("AA_VI_11_E", mouth * Math.max(0, Math.sin(time * 4.9 + 2.1)) * 0.3);
      shape("HB_07_MouthSmile", 0.3 * (1 - mouth * 0.6));
    },
    probe: () => ({
      loaded: Boolean(mixer),
      action: current?.getClip().name ?? null,
      speaking: talking,
      yaw: Math.round(yaw * 100) / 100,
      pitch: Math.round(pitch * 100) / 100,
      mouth: Math.round(mouth * 100) / 100,
    }),
  };
}
