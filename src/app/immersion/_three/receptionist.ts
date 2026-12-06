// The receptionist who stands behind the desk of the hall: a rigged character
// (Microsoft Rocketbox, MIT, see public/models/accueil/LICENSE.txt) and what
// brings her to life. The file carries the animations (standing, waving,
// talking three ways, nodding, small everyday gestures, working at her screen);
// the code here chooses and blends them, turns the head towards the visitor,
// moves the eyes, blinks, smiles, and shapes the mouth while she speaks.
//
// With her recorded voice (_lib/recorded-voice.ts) the lips follow the letters
// being said; with the device's voice, which does not say which sound it is
// making, they follow the rhythm of speech.

import * as THREE from "three";
import type { MouthShape } from "../_lib/recorded-voice";
import { loadModel } from "./assets";

const FILE = "accueil/receptionist.glb";

/** A gesture made once, over the standing or talking pose: a wave, showing the way, a nod. */
export type Gesture = "wave" | "present" | "nod";

export type Receptionist = {
  /** Stands at its own origin, looking towards +z: the hall places and turns it. */
  group: THREE.Group;
  gesture(name: Gesture): void;
  /** Talking: the hands and the mouth move. */
  speaking(on: boolean): void;
  /** Where to read the shape of the mouth while her recorded voice is heard. */
  lips(source: () => MouthShape | null): void;
  /** Once per frame. `visitor` is where the visitor's eyes are, in the world. */
  tick(time: number, dt: number, visitor: THREE.Vector3): void;
  /** Test helper. */
  probe(): { loaded: boolean; action: string | null; speaking: boolean; yaw: number; pitch: number; mouth: number; working: boolean; lipSync: boolean };
};

/** How far the head turns to follow someone, in radians, and how the turn is shared from the chest up. */
const TURN = { yaw: 1.15, pitch: 0.4, sight: 11 };
const SHARE: [string, number][] = [
  ["Bip01_Spine2", 0.15],
  ["Bip01_Neck", 0.3],
  ["Bip01_Head", 0.55],
];
/** Closer than this, the visitor has her attention; farther, she gets back to her screen after a moment. */
const NEAR = 7;
const BACK_TO_WORK = 4;
/** How much of the lamps' light the character's textures give back. */
const SHADE = 0.68;
const UP = new THREE.Vector3(0, 1, 0);
const SIDE = new THREE.Vector3(1, 0, 0);

/** Played once, then back to the resting pose. */
const ONCE = ["wave", "present", "nod", "hair", "look", "breathe"];
const TALKS = ["talk", "talk2", "talk3"];
/** Small things she does while waiting with the visitor in front of her. */
const FIDGETS = ["hair", "breathe"];

/** The face shapes for each mouth shape: [lips closed, open, spread, round, small round, jaw]. */
const VISEMES: Record<MouthShape, [number, number, number, number, number, number]> = {
  P: [1, 0, 0, 0, 0, 0],
  A: [0, 0.8, 0, 0, 0, 0.25],
  E: [0, 0.2, 0.7, 0, 0, 0.05],
  O: [0, 0.15, 0, 0.8, 0, 0.15],
  U: [0, 0, 0, 0.2, 0.8, 0.05],
  _: [0, 0.3, 0.15, 0, 0, 0.05],
  ".": [0, 0, 0, 0, 0, 0],
};
const MOUTH = ["AA_VI_01_PP", "AA_VI_10_aa", "AA_VI_11_E", "AA_VI_13_O", "AA_VI_14_U", "AK_25_JawOpen"];

/**
 * Who is built: the receptionist by default. The hostesses of the games' rooms (hostess.ts) are other avatars of
 * the same library, with the same animations: their own `file`, no screen to work at, and their room's light.
 */
export type CharacterOptions = { file?: string; works?: boolean; shade?: number };

export function buildReceptionist(reducedMotion: boolean, { file = FILE, works = true, shade = SHADE }: CharacterOptions = {}): Receptionist {
  const group = new THREE.Group();

  let mixer: THREE.AnimationMixer | null = null;
  const actions = new Map<string, THREE.AnimationAction>();
  let current: THREE.AnimationAction | null = null;
  let gesturing = false;
  let talking = false;
  /** Which of the three ways of talking: a new one each time she starts a line. */
  let talk = "talk";
  /** Working at her screen: nobody near for a while. */
  let working = works;
  let awayFor = BACK_TO_WORK;
  let fidgetAt = 8;
  let lipSource: (() => MouthShape | null) | null = null;
  let lipSync = false;
  /** The meshes whose face can change shape, and the bones that turn to look. */
  const faces: THREE.Mesh[] = [];
  const bones: { bone: THREE.Object3D; share: number }[] = [];
  let head: THREE.Object3D | null = null;

  const rest = () => actions.get(talking ? talk : working ? "work" : "idle") ?? actions.get("idle") ?? null;
  const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];

  function fadeTo(next: THREE.AnimationAction | null, seconds: number) {
    if (!next || next === current) return;
    next.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).fadeIn(seconds).play();
    current?.fadeOut(seconds);
    current = next;
  }

  /** Plays a clip once over everything else; false if the file does not have it. */
  function once(name: string, fade: number) {
    const action = actions.get(name);
    if (!action) return false;
    gesturing = true;
    fadeTo(action, fade);
    return true;
  }

  void loadModel(file).then((model) => {
    if (!model) return;
    model.scene.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      child.castShadow = true;
      // The body moves away from the box it had when standing still: never let it be culled.
      child.frustumCulled = false;
      if (child.morphTargetDictionary) faces.push(child);
      const material = child.material as THREE.MeshStandardMaterial;
      // The desk is brightly lit for the counter's sake: the dark suit and the hair keep their depth.
      material.color.setScalar(shade);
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
    for (const name of ONCE) {
      const action = actions.get(name);
      if (!action) continue;
      action.setLoop(THREE.LoopOnce, 1);
      action.clampWhenFinished = true;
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
  const lipValues = [0, 0, 0, 0, 0, 0];
  let smile = 0.3;
  let brow = 0;
  /** Where the eyes wander, a little, between two looks: they never stay perfectly still. */
  let glanceAt = 1;
  const glance = { x: 0, y: 0 };
  const eyesNow = { x: 0, y: 0 };

  // ---- The look ---------------------------------------------------------------------------
  let yaw = 0;
  let pitch = 0;
  let attention = 0;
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
      // With reduced motion the receptionist keeps still: the words and the subtitles say it all.
      if (reducedMotion) return;
      working = false;
      awayFor = 0;
      if (once(name, name === "nod" ? 0.25 : 0.35)) brow = name === "nod" ? 0 : 0.5;
    },
    speaking(on) {
      if (on && !talking) {
        talk = pick(TALKS.filter((name) => actions.has(name))) ?? "talk";
        brow = 0.45;
        working = false;
        awayFor = 0;
      }
      talking = on;
      if (!gesturing && !reducedMotion) fadeTo(rest(), 0.5);
    },
    lips(source) {
      lipSource = source;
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
      const near = seen && distance < NEAR;

      // Nobody near for a few seconds: back to her screen. Someone comes close: she looks up from it.
      awayFor = near || talking ? 0 : awayFor + dt;
      const shouldWork = works && !reducedMotion && awayFor >= BACK_TO_WORK && actions.has("work");
      if (shouldWork !== working) {
        working = shouldWork;
        if (!gesturing) fadeTo(rest(), 0.8);
      }
      // Waiting with the visitor in front of her, now and then a small gesture of her own.
      if (!reducedMotion && near && !talking && !gesturing && !working && time > fidgetAt) {
        fidgetAt = time + 9 + Math.random() * 9;
        once(pick(FIDGETS), 0.6);
      } else if (talking || !near) fidgetAt = Math.max(fidgetAt, time + 6);

      // While she works, her eyes are on her screen; otherwise on the visitor.
      const ease = reducedMotion ? 1 : 1 - Math.exp(-dt * 4.5);
      attention += ((working ? 0 : 1) - attention) * (reducedMotion ? 1 : 1 - Math.exp(-dt * 2.5));
      const wantedYaw = seen ? THREE.MathUtils.clamp(Math.atan2(local.x, local.z), -TURN.yaw, TURN.yaw) * attention : 0;
      const wantedPitch = seen ? THREE.MathUtils.clamp(Math.atan2(local.y, distance), -TURN.pitch, TURN.pitch) * attention : 0;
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

      // The eyes finish what the head could not turn, and wander a little around it.
      if (!reducedMotion && time > glanceAt) {
        glanceAt = time + 0.6 + Math.random() * 1.8;
        glance.x = (Math.random() - 0.5) * (working ? 0.5 : 0.25);
        glance.y = (Math.random() - 0.5) * 0.2 - (working ? 0.25 : 0);
      }
      const beyond = seen ? THREE.MathUtils.clamp((Math.atan2(local.x, local.z) - yaw) / 0.6, -1, 1) * attention : 0;
      const quick = reducedMotion ? 1 : 1 - Math.exp(-dt * 30);
      eyesNow.x += (beyond * 0.8 + glance.x - eyesNow.x) * quick;
      eyesNow.y += (glance.y - eyesNow.y) * quick;
      shape("AU_61_EyesTurnLeft", Math.max(0, eyesNow.x));
      shape("AU_62_EyesTurnRight", Math.max(0, -eyesNow.x));
      shape("AU_63_EyesUp", Math.max(0, eyesNow.y));
      shape("AU_64_EyesDown", Math.max(0, -eyesNow.y));

      // A blink every few seconds, sometimes two in a row.
      if (time > blinkAt + 0.16) blinkAt = time + (Math.random() < 0.15 ? 0.25 : 2 + Math.random() * 3.5);
      const blink = time < blinkAt ? 0 : Math.sin(((time - blinkAt) / 0.16) * Math.PI);
      shape("AU_45_Blink", blink);

      // The mouth: the letters of her recorded voice when it is heard, the pace of speech otherwise.
      mouth += ((talking ? 1 : 0) - mouth) * (1 - Math.exp(-dt * 12));
      const said = talking ? (lipSource?.() ?? null) : null;
      lipSync = said !== null;
      let targets: readonly number[];
      if (said) targets = VISEMES[said];
      else {
        const beat = Math.max(0, Math.sin(time * 14.5) * 0.6 + Math.sin(time * 6.1 + 1.3) * 0.5);
        targets = [
          0,
          mouth * Math.min(1, beat) * 0.75,
          mouth * Math.max(0, Math.sin(time * 4.9 + 2.1)) * 0.3,
          mouth * Math.max(0, Math.sin(time * 3.7 + 0.4)) * 0.35,
          0,
          0,
        ];
      }
      const lipEase = 1 - Math.exp(-dt * 24);
      MOUTH.forEach((name, index) => {
        lipValues[index] += (targets[index] - lipValues[index]) * lipEase;
        shape(name, lipValues[index]);
      });

      // A warm smile for the visitor in front of her, a lighter one while she talks or works; the brows lift
      // as she starts to speak or waves, and settle.
      const wantedSmile = talking ? 0.22 : near ? 0.5 : 0.25;
      smile += (wantedSmile - smile) * (1 - Math.exp(-dt * 3));
      brow *= Math.exp(-dt * 1.4);
      shape("HB_07_MouthSmile", smile * (1 - lipValues[1] * 0.5));
      shape("AU_01_InnerBrowRaiser", brow);
    },
    probe: () => ({
      loaded: Boolean(mixer),
      action: current?.getClip().name ?? null,
      speaking: talking,
      yaw: Math.round(yaw * 100) / 100,
      pitch: Math.round(pitch * 100) / 100,
      mouth: Math.round(mouth * 100) / 100,
      working,
      lipSync,
    }),
  };
}
