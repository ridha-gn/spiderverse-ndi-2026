// The hostess of a games' room (« Le Mur de l’Oubli », the « Casino des Souvenirs »): another avatar of the
// Microsoft Rocketbox library (MIT, see public/models/hotesses/LICENSE.txt), brought to life by the same code as
// the receptionist (receptionist.ts). She stands by the way in, follows the visitor with her eyes, waves hello
// and speaks her lines (hostess-plan.ts says when; the page has the narrator say them, in her recorded voice).

import * as THREE from "three";
import type { MouthShape } from "../_lib/recorded-voice";
import type { HostessLineKey } from "../_lib/hostess-lines";
import { HOSTESS, HOSTESS_AT, firstHostess, hostessCue, type HostessRoom } from "./hostess-plan";
import { buildReceptionist } from "./receptionist";
import type { Collider, Look } from "./world";

export type Hostess = {
  room: HostessRoom;
  group: THREE.Group;
  collider: Collider;
  /** She starts one of her lines: the page has the narrator say it. */
  onLine(listener: (line: HostessLineKey) => void): void;
  /** She is the one talking: her hands and her mouth move. */
  speaking(on: boolean): void;
  lips(source: () => MouthShape | null): void;
  tick(time: number, dt: number, look: Look): void;
  /** Test helper. */
  probe(): ReturnType<ReturnType<typeof buildReceptionist>["probe"]> & { greeted: boolean; said: number };
};

/** Her avatar, and how much of the room's light it gives back (the casino is brighter than the Mur hall). */
const LOOKS: Record<HostessRoom, { file: string; shade: number }> = {
  mur: { file: "hotesses/mur.glb", shade: 0.95 },
  casino: { file: "hotesses/casino.glb", shade: 0.8 },
};

export function buildHostess(room: HostessRoom, reducedMotion: boolean): Hostess {
  const at = HOSTESS_AT[room];
  const body = buildReceptionist(reducedMotion, { ...LOOKS[room], works: false });
  body.group.position.set(at.x, 0, at.z);
  body.group.rotation.y = at.turn;
  let state = firstHostess();
  let talking = false;
  let listener: ((line: HostessLineKey) => void) | null = null;
  const visitor = new THREE.Vector3();

  return {
    room,
    group: body.group,
    collider: { x: at.x, z: at.z, r: HOSTESS.radius },
    onLine(next) {
      listener = next;
    },
    speaking(on) {
      talking = on;
      body.speaking(on);
    },
    lips: body.lips,
    tick(time, dt, look) {
      body.tick(time, dt, visitor.set(look.x, 1.62, look.z));
      // Not while the miniature museum is open or a case is examined: the visitor is busy elsewhere.
      if (look.overview || look.k > 0.5) return;
      const cue = hostessCue(state, { time, distance: Math.hypot(look.x - at.x, look.z - at.z), speaking: talking });
      state = cue.state;
      if (!cue.line) return;
      body.gesture(cue.line === "greet" ? "wave" : cue.line === "howto" ? "present" : "nod");
      listener?.(cue.line);
    },
    probe: () => ({ ...body.probe(), greeted: state.greeted, said: state.said }),
  };
}
