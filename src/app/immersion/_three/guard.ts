// The guard who works in the security room of the museum (« Cyber Escape Challenge », galerie haute): a rigged
// character (Microsoft Rocketbox, MIT, see public/models/cyber/LICENSE.txt) who follows his routine of
// guard-plan.ts: seated at SOC-01, watching his monitors and the CCTV wall, then a coffee at the corner. The file
// carries the animations (seated, looking around, thinking, yawning, standing, walking, drinking) and his mug;
// the code here plays the one the plan asks for, blends them, walks him along his way, turns his head (towards
// the visitor for a moment, otherwise to his monitors or the CCTV wall), blinks his eyes, and opens his mouth
// when he yawns. Like the receptionist, he is only an extra: a visitor who saves data, or a file that does not
// arrive, leaves the room as it was, without him.

import * as THREE from "three";
import { loadModel } from "./assets";
import { PLAYER_RADIUS } from "./plan";
import { GUARD, GUARD_TIMES, guardClip, guardGaze, guardLift, guardSolid, newGuard, stepGuard, type Clip, type GuardState } from "./guard-plan";
import type { Look } from "./world";

const FILE = "cyber/guard.glb";

export type Guard = {
  group: THREE.Group;
  /**
   * What the visitor bumps into: a circle around him while he stands in the room. While he sits (the desk's
   * collider holds him) or is not there, its radius is negative, so that nothing is ever inside it.
   */
  collider: { x: number; z: number; r: number };
  /** Once per frame, with where the visitor is and what they examine (SOC-01: `verrou:web`). */
  tick(time: number, dt: number, look: Look): void;
  /** Called with where his mug is when he takes a sip (for the sound). */
  onSip(listener: (at: THREE.Vector3) => void): void;
  /** Test helper: sends him for his coffee now. */
  takeBreak(): void;
  /** Test helper. */
  probe(): {
    loaded: boolean;
    phase: GuardState["phase"];
    activity: GuardState["activity"];
    clip: string | null;
    gaze: string;
    x: number;
    z: number;
    yaw: number;
    paused: boolean;
    solid: boolean;
    mug: boolean;
    head: { yaw: number; pitch: number };
  };
};

/** The lock of the SOC-01 desk, the station he leaves free. */
const DESK_SUBJECT = "verrou:web";
/** A radius that no point is ever within. */
const NOWHERE = -1;
/** The visitor's eyes, for the head to look at (the room's floor is flat). */
const VISITOR_EYES = 1.62;
/** How far the head turns, in radians, and how the turn is shared from the chest up (as the receptionist's). */
const TURN = { yaw: 1.1, pitch: 0.4 };
const SHARE: [string, number][] = [
  ["Bip01_Spine2", 0.15],
  ["Bip01_Neck", 0.3],
  ["Bip01_Head", 0.55],
];
/** How much of the room's light his textures give back: the room is dim, his uniform dark. */
const SHADE = 0.8;
/** The two sips of the drinking animation (35 s long), in seconds from its start. */
const DRINK = { length: 35, sips: [5.0, 18.6] };
/** When his mouth opens in the yawn, in seconds of its animation. */
const YAWN = { from: 1.2, to: 5.0 };
/** How long the animations blend, in seconds (rising and sitting take the plan's own time). */
const BLEND = 0.5;
const UP = new THREE.Vector3(0, 1, 0);
const SIDE = new THREE.Vector3(1, 0, 0);

export function buildGuard(reducedMotion: boolean): Guard {
  const group = new THREE.Group();
  const collider: Guard["collider"] = { x: GUARD.seat.x, z: GUARD.seat.z, r: NOWHERE };
  let state = newGuard();
  let mixer: THREE.AnimationMixer | null = null;
  const actions = new Map<string, THREE.AnimationAction>();
  let current: THREE.AnimationAction | null = null;
  let clip: Clip | null = null;
  const faces: THREE.Mesh[] = [];
  const bones: { bone: THREE.Object3D; share: number }[] = [];
  let head: THREE.Object3D | null = null;
  let mug: THREE.Object3D | null = null;
  const sipListeners: ((at: THREE.Vector3) => void)[] = [];
  /** He became solid while the visitor stood where he is: he lets them step away before he is solid again. */
  let ghost = false;

  function play(next: Clip, seconds: number) {
    const action = actions.get(next);
    if (!action || next === clip) return;
    clip = next;
    action.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).fadeIn(seconds).play();
    current?.fadeOut(seconds);
    current = action;
  }

  void loadModel(FILE).then((model) => {
    if (!model) return;
    model.scene.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      child.castShadow = true;
      // The body moves away from the box it had in its rest pose: never let it be culled.
      child.frustumCulled = false;
      if (!(child instanceof THREE.SkinnedMesh)) return; // the mug keeps its own colours
      if (child.morphTargetDictionary) faces.push(child);
      const material = child.material as THREE.MeshStandardMaterial;
      material.color.setScalar(SHADE);
      if (material.transparent) {
        // Lashes: cut out rather than blended, so they sort correctly with the head behind them.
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
    mug = model.scene.getObjectByName("GuardMug") ?? null;
    if (mug) mug.visible = false;
    mixer = new THREE.AnimationMixer(model.scene);
    for (const animation of model.animations) actions.set(animation.name, mixer.clipAction(animation));
    play(guardClip(state, reducedMotion), 0);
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
  let blinkAt = 3;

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
  const sipAt = new THREE.Vector3();

  return {
    group,
    collider,
    onSip(listener) {
      sipListeners.push(listener);
    },
    takeBreak() {
      if (state.phase === "seated") state = { ...state, left: 0 };
    },
    tick(time, dt, look) {
      if (!mixer || !head) return;
      const visitor = { x: look.x, z: look.z };
      const before = state;
      state = stepGuard(state, { dt, visitor, using: look.inspectId === DESK_SUBJECT, reduced: reducedMotion });

      // The animation of the moment: rising and sitting blend over the whole movement.
      const next = guardClip(state, reducedMotion);
      const seconds = state.phase === "rising" ? GUARD_TIMES.rise : state.phase === "sitting" ? GUARD_TIMES.sit : BLEND;
      play(next, reducedMotion ? 0 : seconds);
      mixer.update(dt);
      if (mug) mug.visible = clip === "drink";

      group.position.set(state.x, guardLift(state), state.z);
      group.rotation.y = state.yaw;
      group.updateWorldMatrix(true, true);

      // His collider: there while he stands, unless the visitor stood just where he got up.
      const touching = Math.hypot(look.x - state.x, look.z - state.z) < GUARD.radius + PLAYER_RADIUS;
      const solid = guardSolid(state);
      if (solid && !guardSolid(before) && touching) ghost = true;
      if (!touching) ghost = false;
      collider.x = state.x;
      collider.z = state.z;
      collider.r = solid && !ghost ? GUARD.radius : NOWHERE;

      // A sip: the sound comes from his mug.
      if (clip === "drink" && mug && sipListeners.length) {
        const from = (state.t - dt) % DRINK.length;
        const to = state.t % DRINK.length;
        if (DRINK.sips.some((at) => from < at && to >= at)) {
          mug.getWorldPosition(sipAt);
          for (const listener of sipListeners) listener(sipAt.clone());
        }
      }

      // Where the head turns: the visitor seen in front of him, his monitors, the CCTV wall, or as the animation goes.
      head.getWorldPosition(eyes);
      group.worldToLocal(local.set(look.x, VISITOR_EYES, look.z));
      group.worldToLocal(eyes);
      local.sub(eyes);
      const distance = Math.hypot(local.x, local.z);
      const gaze = guardGaze(state);
      const seen = gaze === "visitor" && local.z > -0.3;
      let wantedYaw = 0;
      let wantedPitch = 0;
      if (seen) {
        wantedYaw = THREE.MathUtils.clamp(Math.atan2(local.x, local.z), -TURN.yaw, TURN.yaw);
        wantedPitch = THREE.MathUtils.clamp(Math.atan2(local.y, distance), -TURN.pitch, TURN.pitch);
      } else if (gaze === "monitors") {
        // From one screen to the other, now and then (straight ahead with reduced motion).
        wantedYaw = reducedMotion ? 0 : Math.sin(time * 0.31) > 0.2 ? 0.14 : Math.sin(time * 0.31) < -0.2 ? -0.14 : 0;
        wantedPitch = -0.05;
      } else if (gaze === "cctv") {
        // Up to the wall of screens beyond the desk, slowly along it.
        wantedYaw = reducedMotion ? 0 : 0.3 * Math.sin(time * 0.23);
        wantedPitch = 0.15;
      }
      const ease = reducedMotion ? 1 : 1 - Math.exp(-dt * 3.5);
      yaw += (wantedYaw - yaw) * ease;
      pitch += (wantedPitch - pitch) * ease;

      // The turn is added to the animated pose, in the world, a share for each bone from the chest up.
      group.getWorldQuaternion(frame);
      for (const { bone, share } of bones) {
        turn.setFromAxisAngle(UP, yaw * share);
        tilt.setFromAxisAngle(SIDE, -pitch * share);
        turn.multiply(tilt);
        // From his own axes to the world's: frame · turn · frame⁻¹.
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

      // A blink every few seconds; the mouth opens wide in the middle of a yawn.
      if (time > blinkAt + 0.16) blinkAt = time + 2.4 + ((time * 5.9) % 3.6);
      shape("AU_45_Blink", time < blinkAt ? 0 : Math.sin(((time - blinkAt) / 0.16) * Math.PI));
      const yawning = clip === "yawn" && current ? THREE.MathUtils.clamp((current.time - YAWN.from) / (YAWN.to - YAWN.from), 0, 1) : 0;
      shape("AK_25_JawOpen", Math.sin(yawning * Math.PI) * 0.8);
    },
    probe: () => ({
      loaded: Boolean(mixer),
      phase: state.phase,
      activity: state.activity,
      clip,
      gaze: guardGaze(state),
      x: Math.round(state.x * 100) / 100,
      z: Math.round(state.z * 100) / 100,
      yaw: Math.round(state.yaw * 100) / 100,
      paused: state.paused,
      solid: collider.r > 0,
      mug: mug?.visible ?? false,
      head: { yaw: Math.round(yaw * 100) / 100, pitch: Math.round(pitch * 100) / 100 },
    }),
  };
}
