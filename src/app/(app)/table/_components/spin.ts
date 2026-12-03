"use client";

// The wheel's spin, shared by whoever shows it: the casino's page (Wheel.tsx) and its room in the 3D visit.
// The server deals the card; then the wheel turns to that card's room for SPIN_MS (at once with reduced motion),
// and only then is the card shown.

import { useSyncExternalStore } from "react";
import { spinDuration } from "../_lib/games/wheel";

type Spin = { count: number; card: string | null; spinning: boolean };

let spin: Spin = { count: 0, card: null, spinning: false };
const listeners = new Set<() => void>();
let timer: number | undefined;

function set(next: Spin) {
  spin = next;
  listeners.forEach((fn) => fn());
}

/** The wheel starts turning towards the room of `card`. */
export function startSpin(card: string, reducedMotion: boolean): number {
  const ms = spinDuration(reducedMotion);
  window.clearTimeout(timer);
  set({ count: spin.count + 1, card, spinning: ms > 0 });
  if (ms > 0) timer = window.setTimeout(() => set({ ...spin, spinning: false }), ms);
  return ms;
}

const IDLE: Spin = { count: 0, card: null, spinning: false };

export function useSpin(): Spin {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => spin,
    () => IDLE,
  );
}
