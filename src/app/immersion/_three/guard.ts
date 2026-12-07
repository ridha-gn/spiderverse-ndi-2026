// The guard who works in the security room of the museum (« Cyber Escape Challenge », galerie haute): a rigged
// character (Microsoft Rocketbox, MIT, see public/models/cyber/LICENSE.txt) who follows his routine of
// guard-plan.ts: seated at SOC-01, watching his monitors and the CCTV wall, then a coffee at the corner. He also
// speaks to the visitor (guard-lines.ts): a greeting when they come in, a cheer after their first and second
// challenge, and after the third a coffee he brings them and holds out until they take it.
//
// The file carries the animations (seated, looking around, thinking, yawning, standing, walking, drinking,
// waving, talking, clapping, holding a cup) and his mug; the code here plays the one the plan asks for, blends
// them, walks him along his way, reaches his right arm out with the cup (a two-bone reach on top of the
// animation, so the cup ends where the visitor takes it), turns his head (to the visitor, his monitors, the CCTV
// wall or the coffee corner), blinks his eyes, and moves his jaw with his voice (the recorded one follows the
// letters of each sentence) or when he yawns. Like the receptionist, he is only an extra: a visitor who saves
// data, or a file that does not arrive, leaves the room as it was, without him.

import * as THREE from "three";
import type { MouthShape } from "../_lib/recorded-voice";
import { challengesSolved, guardReaction, type GuardLine } from "../_lib/guard-lines";
import { loadModel } from "./assets";
import { PLAYER_RADIUS } from "./plan";
import {
  GUARD,
  GUARD_TIMES,
  MACHINE,
  assignTask,
  carriedItem,
  cupOffered,
  guardClip,
  guardGaze,
  guardLift,
  guardReach,
  guardSolid,
  newGuard,
  stepGuard,
  takeCup,
  type Clip,
  type GuardState,
  type Item,
  type Request,
} from "./guard-plan";
import type { Look, Target } from "./world";

const FILE = "cyber/guard.glb";

export type Guard = {
  group: THREE.Group;
  /**
   * What the visitor bumps into: a circle around him while he stands in the room. While he sits (the desk's
   * collider holds him) or is not there, its radius is negative, so that nothing is ever inside it.
   */
  collider: { x: number; z: number; r: number };
  /** The invisible box the visitor points at to take the cup he holds out (only pointable while he does). */
  interactables: THREE.Object3D[];
  /** Once per frame, with where the visitor is and what they examine (SOC-01: `verrou:web`). */
  tick(time: number, dt: number, look: Look): void;
  /** Called with where his mug is when he takes a sip (for the sound). */
  onSip(listener: (at: THREE.Vector3) => void): void;
  /** Called when he fills the cup at the machine (for the sound). */
  onPour(listener: () => void): void;
  /** Called when he starts one of his lines (the page has it said by the narrator). */
  onLine(listener: (line: GuardLine) => void): void;
  /** The locks of the mission done, each time the page hears of it: he cheers a challenge newly solved. */
  progress(solved: readonly string[]): void;
  /** His voice is heard (or not): he talks while it lasts, and his jaw follows it. */
  speaking(on: boolean): void;
  /** The shape of the mouth of his recorded voice, while it is heard. */
  lips(source: () => MouthShape | null): void;
  /** The visitor takes what he holds out: the cup or the night-vision glasses (null when he holds nothing out). */
  take(): Item | null;
  /** They had their coffee and snack: once he is free of his greeting, he sends them off to the challenges. */
  unlocked(): void;
  /** Test helpers: sends him for his coffee now; asks him to greet, cheer or serve now. */
  takeBreak(): void;
  request(what: Request): void;
  /** Test helper. */
  probe(): {
    loaded: boolean;
    phase: GuardState["phase"];
    activity: GuardState["activity"];
    task: string | null;
    clip: string | null;
    gaze: string;
    x: number;
    z: number;
    yaw: number;
    paused: boolean;
    turning: boolean;
    solid: boolean;
    mug: boolean;
    carrying: boolean;
    item: Item | null;
    glasses: "waiting" | "given" | null;
    offered: boolean;
    reach: number;
    speaking: boolean;
    jaw: number;
    greeted: boolean;
    head: { yaw: number; pitch: number };
  };
};

/** The lock of the SOC-01 desk, the station he leaves free. */
const DESK_SUBJECT = "verrou:web";
/** What the visitor reads when pointing at the cup he holds out. */
export const CUP_TARGET: Target = { kind: "verrou", lock: "guard-cup", name: "Le café de l’agent de sécurité", verb: "Prendre" };
/** And at the night-vision glasses he hands over once the exit door is open. */
export const GLASSES_TARGET: Target = { kind: "verrou", lock: "guard-glasses", name: "Les lunettes de vision nocturne", verb: "Prendre" };
/** The lock of the exit door, in the mission's list of locks done. */
const EXIT_LOCK = "door";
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
/** His right arm, for the reach with the cup. */
const ARM = { upper: "Bip01_R_UpperArm", fore: "Bip01_R_Forearm", hand: "Bip01_R_Hand" } as const;
/** Where the cup goes when he holds it out, from where the "hold" animation holds it (his own axes, metres). */
const OFFER_SHIFT = { inward: 0.3, up: 0.14, forward: 0.3 };
/** How fast the arm goes out and back (per second). */
const REACH_RATE = 2.2;
/** How much of the room's light his textures give back: the room is dim, his uniform dark. */
const SHADE = 0.8;
/** The two sips of the drinking animation (35 s long), in seconds from its start. */
const DRINK = { length: 35, sips: [5.0, 18.6] };
/** When his mouth opens in the yawn, in seconds of its animation. */
const YAWN = { from: 1.2, to: 5.0 };
/** How much his jaw opens for each mouth shape of his recorded voice. */
const JAW: Record<MouthShape, number> = { A: 0.5, O: 0.4, E: 0.28, U: 0.2, _: 0.14, P: 0.02, ".": 0 };
/** Gestures played once (then held on their last pose until the next blend), and those played back and forth. */
const ONCE = new Set<Clip>(["wave", "clap", "applaud"]);
const BACK_AND_FORTH = new Set<Clip>(["talk", "hold"]);
/** How long the animations blend, in seconds (rising and sitting take the plan's own time). */
const BLEND = 0.5;
/** After this long without a frame in the room (s), the visitor has come in again. */
const AWAY = 0.5;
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
  let arm: { upper: THREE.Object3D; fore: THREE.Object3D; hand: THREE.Object3D } | null = null;
  /** Where the "hold" animation holds the cup, in his own space: the hand's place and turn. */
  const held = { at: new THREE.Vector3(), turn: new THREE.Quaternion(), known: false };
  const sipListeners: ((at: THREE.Vector3) => void)[] = [];
  const pourListeners: (() => void)[] = [];
  const lineListeners: ((line: GuardLine) => void)[] = [];
  /** He became solid while the visitor stood where he is: he lets them step away before he is solid again. */
  let ghost = false;
  let voiceOn = false;
  let mouth: () => MouthShape | null = () => null;
  let jaw = 0;
  let reach = 0;
  /** What the arm reaches for: kept while it goes back, so it goes back the way it came. */
  let reachKind: "carry" | "offer" = "carry";
  /** The greeting is said once per visit of the museum; what the visitor solved before it is not cheered. */
  let greeted = false;
  let solvedBefore: number | null = null;
  /** Asked while he could not act yet (not loaded, or the visitor away): done at the next frame in the room. */
  let pending: Request | null = null;
  /** The exit door is open: he hands the visitor the night-vision glasses, once (`given` once they took them). */
  let exitOpen = false;
  let glassesGiven = false;
  /** « Place au piratage », waiting for the end of what he is saying. */
  let hackWanted = false;
  let lastFrame = -Infinity;
  let lastFrameAt = -Infinity;
  let lastLook: Look | null = null;

  // The cup to take: an invisible box around his hands and chest, pointable only while he holds the cup out.
  const cupProxy = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.0, 0.9), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
  cupProxy.position.set(0, 1.15, 0.25);
  cupProxy.userData.target = CUP_TARGET;
  cupProxy.layers.set(31); // out of the pointer's reach until he offers the cup
  group.add(cupProxy);

  // The night-vision glasses in his hand: drawn here (two green lenses, a bridge, the arms folded), held where the mug is held.
  const glasses = buildGlasses();
  glasses.visible = false;

  function play(next: Clip, seconds: number) {
    const action = actions.get(next);
    if (!action || next === clip) return;
    clip = next;
    if (ONCE.has(next)) action.setLoop(THREE.LoopOnce, 1).clampWhenFinished = true;
    else if (BACK_AND_FORTH.has(next)) action.setLoop(THREE.LoopPingPong, Infinity);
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
    // The glasses go in the same hand, where the mug's handle is.
    if (mug?.parent) {
      glasses.position.copy(mug.position);
      glasses.quaternion.copy(mug.quaternion);
      glasses.scale.copy(mug.scale);
      mug.parent.add(glasses);
    }
    const upper = model.scene.getObjectByName(ARM.upper);
    const fore = model.scene.getObjectByName(ARM.fore);
    const hand = model.scene.getObjectByName(ARM.hand);
    if (upper && fore && hand) arm = { upper, fore, hand };
    mixer = new THREE.AnimationMixer(model.scene);
    for (const animation of model.animations) actions.set(animation.name, mixer.clipAction(animation));
    // Where the "hold" animation holds the cup (the model has no parent yet: its world is his own space).
    const hold = actions.get("hold");
    if (hold && arm) {
      hold.play();
      mixer.update(0);
      model.scene.updateMatrixWorld(true);
      arm.hand.getWorldPosition(held.at);
      arm.hand.getWorldQuaternion(held.turn);
      held.known = true;
      hold.stop();
    }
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

  // ---- The reach --------------------------------------------------------------------------
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const goal = new THREE.Vector3();
  const axis = new THREE.Vector3();
  const v1 = new THREE.Vector3();
  const v2 = new THREE.Vector3();
  const delta = new THREE.Quaternion();
  const animated = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()];
  const solved = new THREE.Quaternion();

  /** Turns `bone` by `rotation`, given in the world, keeping its place in its parent. */
  function rotateInWorld(bone: THREE.Object3D, rotation: THREE.Quaternion) {
    bone.getWorldQuaternion(world);
    world.premultiply(rotation);
    bone.parent?.getWorldQuaternion(parent);
    bone.quaternion.copy(parent.invert()).multiply(world);
    bone.updateMatrixWorld(true);
  }

  /**
   * The right hand to `target` (in his own space), the cup upright as the "hold" animation holds it, by
   * `weight` (0 = the animation alone). Two bones: the elbow bends to the right distance, then the upper arm
   * points the hand at the target. The bend keeps the plane of the animation's own elbow.
   */
  function reachArm(target: THREE.Vector3, weight: number) {
    if (!arm || weight <= 0) return;
    const { upper, fore, hand } = arm;
    const bonesOfArm = [upper, fore, hand];
    bonesOfArm.forEach((bone, i) => animated[i].copy(bone.quaternion));
    group.localToWorld(goal.copy(target));
    upper.getWorldPosition(a);
    fore.getWorldPosition(b);
    hand.getWorldPosition(c);
    const l1 = a.distanceTo(b);
    const l2 = b.distanceTo(c);
    const d = THREE.MathUtils.clamp(a.distanceTo(goal), Math.abs(l1 - l2) + 0.01, l1 + l2 - 0.01);
    // 1. The elbow: from its present angle to the one that puts the hand `d` from the shoulder.
    v1.subVectors(a, b).normalize();
    v2.subVectors(c, b).normalize();
    const now = Math.acos(THREE.MathUtils.clamp(v1.dot(v2), -1, 1));
    const wanted = Math.acos(THREE.MathUtils.clamp((l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2), -1, 1));
    axis.crossVectors(v1, v2);
    if (axis.lengthSq() < 1e-8) axis.set(1, 0, 0).applyQuaternion(group.getWorldQuaternion(frame));
    axis.normalize();
    rotateInWorld(fore, delta.setFromAxisAngle(axis, wanted - now));
    // 2. The shoulder: the hand turned towards the target.
    hand.getWorldPosition(c);
    v1.subVectors(c, a).normalize();
    v2.subVectors(goal, a).normalize();
    rotateInWorld(upper, delta.setFromUnitVectors(v1, v2));
    // 3. The hand: as the "hold" animation holds the cup, so it stays upright.
    group.getWorldQuaternion(frame);
    world.copy(frame).multiply(held.turn);
    hand.parent?.getWorldQuaternion(parent);
    hand.quaternion.copy(parent.invert()).multiply(world);
    // The animation's pose and the reach, mixed by `weight`.
    if (weight < 1) {
      bonesOfArm.forEach((bone, i) => {
        solved.copy(bone.quaternion);
        bone.quaternion.copy(animated[i]).slerp(solved, weight);
      });
    }
    upper.updateMatrixWorld(true);
  }

  function emit(line: GuardLine | null) {
    if (line) for (const listener of lineListeners) listener(line);
  }

  function ask(what: Request, look: Look) {
    const before = state;
    state = assignTask(state, what, { dt: 0, visitor: { x: look.x, z: look.z }, using: look.inspectId === DESK_SUBJECT, reduced: reducedMotion, speaking: voiceOn });
    if (state !== before) emit(state.cue);
    state = { ...state, cue: null };
  }

  return {
    group,
    collider,
    interactables: [cupProxy],
    onSip(listener) {
      sipListeners.push(listener);
    },
    onPour(listener) {
      pourListeners.push(listener);
    },
    onLine(listener) {
      lineListeners.push(listener);
    },
    progress(solved) {
      if (solved.includes(EXIT_LOCK)) exitOpen = true;
      const count = challengesSolved(solved);
      const reaction = guardReaction(solvedBefore, count);
      solvedBefore = count;
      if (!reaction) return;
      // A cheer is for the visitor in the room now; the coffee waits for them.
      const here = performance.now() - lastFrameAt < AWAY * 1000 * 3;
      if (reaction === "serve") pending = "serve";
      else if (here && pending !== "serve") pending = reaction;
    },
    speaking(on) {
      voiceOn = on;
    },
    lips(source) {
      mouth = source;
    },
    take() {
      const item = carriedItem(state);
      const taken = takeCup(state);
      if (!taken || !item) return null;
      state = taken;
      if (item === "glasses") glassesGiven = true;
      emit(state.cue);
      state = { ...state, cue: null };
      return item;
    },
    unlocked() {
      hackWanted = true;
    },
    takeBreak() {
      if (state.phase === "seated" && !state.task) state = { ...state, left: 0 };
    },
    request(what) {
      if (lastLook && mixer) ask(what, lastLook);
      else pending = what;
    },
    tick(time, dt, look) {
      if (!mixer || !head) return;
      lastLook = look;
      lastFrameAt = performance.now();
      // The visitor comes in: hello, once per visit.
      const entered = time - lastFrame > AWAY;
      lastFrame = time;
      if (entered && !greeted) {
        greeted = true;
        if (!pending) pending = "greet";
      }
      // The exit door open (now, or before the page was opened): once he is free of a greeting or a cheer, he
      // brings the glasses, in place of a coffee not taken yet.
      const task = state.task;
      const handing = task?.kind === "serve" && task.item === "glasses";
      if (exitOpen && !glassesGiven && !handing && !pending && task?.kind !== "greet" && task?.kind !== "praise") pending = "glasses";
      // The coffee and the snack taken: once his greeting (or a hand-over) is over and his voice quiet, the word to start.
      if (hackWanted && !pending && !voiceOn && (!task || task.kind === "home")) {
        hackWanted = false;
        pending = "hack";
      }
      if (pending) {
        const what = pending;
        pending = null;
        ask(what, look);
      }

      const visitor = { x: look.x, z: look.z };
      const before = state;
      state = stepGuard(state, { dt, visitor, using: look.inspectId === DESK_SUBJECT, reduced: reducedMotion, speaking: voiceOn });
      emit(state.cue);
      const pouring = (s: GuardState) => s.task?.kind === "serve" && s.task.step === "pour";
      if (pouring(state) && !pouring(before)) for (const listener of pourListeners) listener();

      // The animation of the moment: rising and sitting blend over the whole movement.
      const next = guardClip(state, reducedMotion);
      const seconds = state.phase === "rising" ? GUARD_TIMES.rise : state.phase === "sitting" && next === "sit" ? GUARD_TIMES.sit : BLEND;
      play(next, reducedMotion ? 0 : seconds);
      mixer.update(dt);
      const item = carriedItem(state);
      if (mug) mug.visible = clip === "drink" || item === "cup";
      glasses.visible = item === "glasses";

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
      // The cup can be pointed at only while he holds it out.
      cupProxy.layers.set(cupOffered(state) ? 0 : 31);
      cupProxy.userData.target = item === "glasses" ? GLASSES_TARGET : CUP_TARGET;

      // A sip: the sound comes from his mug.
      if (clip === "drink" && mug && sipListeners.length) {
        const from = (state.t - dt) % DRINK.length;
        const to = state.t % DRINK.length;
        if (DRINK.sips.some((at) => from < at && to >= at)) {
          mug.getWorldPosition(sipAt);
          for (const listener of sipListeners) listener(sipAt.clone());
        }
      }

      // Where the head turns: the visitor seen in front of him, his monitors, the CCTV wall, the coffee corner, or as the animation goes.
      head.getWorldPosition(eyes);
      const gaze = guardGaze(state);
      const towards = gaze === "coffee" ? local.set(MACHINE.x, 1.1, MACHINE.z) : local.set(look.x, VISITOR_EYES, look.z);
      group.worldToLocal(towards);
      group.worldToLocal(eyes);
      local.sub(eyes);
      const distance = Math.hypot(local.x, local.z);
      const seen = (gaze === "visitor" || gaze === "coffee") && local.z > -0.3;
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
      // His arm with the cup (after the chest's turn, which carries the shoulder): carried in front of him as he
      // walks, held out to the visitor when he stands before them; it goes out and back smoothly.
      const reachAs = held.known ? guardReach(state) : null;
      if (reachAs) reachKind = reachAs;
      const reachGoal = reachAs ? 1 : 0;
      reach = reducedMotion ? reachGoal : reach + Math.sign(reachGoal - reach) * Math.min(Math.abs(reachGoal - reach), REACH_RATE * dt);
      if (reach > 0 && held.known) {
        if (reachKind === "offer") goal.set(held.at.x * (1 - OFFER_SHIFT.inward), held.at.y + OFFER_SHIFT.up, held.at.z + OFFER_SHIFT.forward);
        else goal.copy(held.at);
        reachArm(goal, THREE.MathUtils.smootherstep(reach, 0, 1));
      }

      // The eyes finish what the head could not turn.
      const beyond = seen ? THREE.MathUtils.clamp((Math.atan2(local.x, local.z) - yaw) / 0.6, -1, 1) : 0;
      shape("AU_61_EyesTurnLeft", Math.max(0, beyond) * 0.8);
      shape("AU_62_EyesTurnRight", Math.max(0, -beyond) * 0.8);

      // A blink every few seconds; the jaw with his voice (the letters of the recording, or the rhythm of
      // speech for the device's voice), and wide in the middle of a yawn.
      if (time > blinkAt + 0.16) blinkAt = time + 2.4 + ((time * 5.9) % 3.6);
      shape("AU_45_Blink", time < blinkAt ? 0 : Math.sin(((time - blinkAt) / 0.16) * Math.PI));
      const said = voiceOn ? mouth() : null;
      const talking = said ? JAW[said] : voiceOn ? 0.12 + 0.12 * Math.max(0, Math.sin(time * 13)) * Math.abs(Math.sin(time * 3.1)) : 0;
      jaw += (talking - jaw) * (1 - Math.exp(-dt * 20));
      const yawning = clip === "yawn" && current ? THREE.MathUtils.clamp((current.time - YAWN.from) / (YAWN.to - YAWN.from), 0, 1) : 0;
      shape("AK_25_JawOpen", Math.max(jaw, Math.sin(yawning * Math.PI) * 0.8));
    },
    probe: () => ({
      loaded: Boolean(mixer),
      phase: state.phase,
      activity: state.activity,
      task: state.task ? `${state.task.kind}${"step" in state.task ? `:${state.task.step}` : ""}` : null,
      clip,
      gaze: guardGaze(state),
      x: Math.round(state.x * 100) / 100,
      z: Math.round(state.z * 100) / 100,
      yaw: Math.round(state.yaw * 100) / 100,
      paused: state.paused,
      turning: state.turning,
      solid: collider.r > 0,
      mug: mug?.visible ?? false,
      carrying: state.carrying,
      item: carriedItem(state),
      glasses: glassesGiven ? "given" : exitOpen ? "waiting" : null,
      offered: cupOffered(state),
      reach: Math.round(reach * 100) / 100,
      speaking: voiceOn,
      jaw: Math.round(jaw * 100) / 100,
      greeted,
      head: { yaw: Math.round(yaw * 100) / 100, pitch: Math.round(pitch * 100) / 100 },
    }),
  };
}

/**
 * The night-vision glasses, about 15 cm wide, in the mug's own axes (metres, upright as the mug): two round lenses
 * of a soft green glow in short black tubes, a bridge, and the arms folded behind.
 */
function buildGlasses(): THREE.Group {
  const group = new THREE.Group();
  group.name = "GuardGlasses";
  const frame = new THREE.MeshStandardMaterial({ color: 0x1c1f26, roughness: 0.5, metalness: 0.4 });
  const lens = new THREE.MeshStandardMaterial({ color: 0x1b4d2a, emissive: 0x3dff7a, emissiveIntensity: 0.55, roughness: 0.2, metalness: 0.1 });
  for (const side of [-1, 1]) {
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.026, 0.032, 20), frame);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(side * 0.036, 0, 0);
    const glass = new THREE.Mesh(new THREE.CircleGeometry(0.021, 20), lens);
    glass.position.set(side * 0.036, 0, 0.0165);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.006, 0.09), frame);
    arm.position.set(side * 0.06, 0.006, -0.04);
    group.add(tube, glass, arm);
  }
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.01, 0.014), frame);
  bridge.position.set(0, 0.012, 0);
  group.add(bridge);
  group.traverse((child) => {
    if (child instanceof THREE.Mesh) child.castShadow = true;
  });
  return group;
}
