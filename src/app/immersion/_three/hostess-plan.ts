// Where the hostesses of the games' rooms stand, and when they speak, as plain numbers and rules (no 3D here:
// hostess.ts builds them, the tests read the same plan). Each room's way in is at z = 0, the room runs towards -z.

import type { HostessLineKey, HostessRoom } from "../_lib/hostess-lines";

export type { HostessRoom } from "../_lib/hostess-lines";
export const HOSTESS_ROOMS: readonly HostessRoom[] = ["mur", "casino"];

/** Their gallery room (gallery-plan.ts). */
export const HOSTESS_IN: Record<HostessRoom, string> = { mur: "galerie-mur", casino: "galerie-table" };

/**
 * Just inside the door, on the visitor's left, turned towards the way in and the middle of the room: beside the
 * path of years in the Mur hall, before the poker table in the casino.
 */
export const HOSTESS_AT: Record<HostessRoom, { x: number; z: number; turn: number }> = {
  mur: { x: -2.2, z: -1.9, turn: 0.5 },
  casino: { x: -2.4, z: -2.4, turn: 0.5 },
};

export const HOSTESS = {
  /** Nobody walks through her. */
  radius: 0.35,
  /** Closer than this, the visitor has come up to her: she says her next line. */
  near: 2.4,
  /** Seconds between two of her lines. */
  pause: 12,
} as const;

/** After her greeting, the lines she says to the visitor who comes up to her, in this order, once each. */
const NEXT: readonly HostessLineKey[] = ["howto", "tip"];

export type HostessState = { greeted: boolean; said: number; lastAt: number; wasNear: boolean };

export const firstHostess = (): HostessState => ({ greeted: false, said: 0, lastAt: -Infinity, wasNear: false });

/**
 * What she says now, if anything (called while the visitor is in her room): her greeting first, once per visit of
 * the museum and as soon as she is not already talking, then her next line each time the visitor comes up to
 * her, never over her own voice nor too soon after a line.
 */
export function hostessCue(
  state: HostessState,
  now: { time: number; distance: number; speaking: boolean },
): { state: HostessState; line: HostessLineKey | null } {
  const near = now.distance < HOSTESS.near;
  const arriving = near && !state.wasNear;
  const next = { ...state, wasNear: near };
  const rested = now.time - state.lastAt >= HOSTESS.pause;
  if (now.speaking) return { state: next, line: null };
  if (!state.greeted) return { state: { ...next, greeted: true, lastAt: now.time }, line: "greet" };
  if (state.greeted && arriving && rested && state.said < NEXT.length) {
    return { state: { ...next, said: state.said + 1, lastAt: now.time }, line: NEXT[state.said] };
  }
  return { state: next, line: null };
}
