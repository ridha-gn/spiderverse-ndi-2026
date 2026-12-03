"use client";

// The player's progress in the mission. Kept in the browser only (localStorage):
// no account, nothing sent to the server. If storage is unavailable (private
// mode), it lives in memory.

import { useSyncExternalStore } from "react";
import { clientLogger } from "@/lib/logger/client";
import { FRESH, juryShortcut, parseProgress, withHint, withReport, withSolved, withStart, type LockId, type Progress } from "./mission";

const KEY = "cyber-escape-v1";

let cachedRaw: string | null = null;
let cached: Progress = FRESH;
let storageBroken = false;
const listeners = new Set<() => void>();

function read(): Progress {
  if (storageBroken) return cached;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw === cachedRaw) return cached;
    cachedRaw = raw;
    cached = parseProgress(raw ? JSON.parse(raw) : null);
  } catch (error) {
    storageBroken = true;
    clientLogger.exception("Cyber Escape · Progression", error, { step: "lecture du stockage" });
  }
  return cached;
}

function write(progress: Progress): void {
  cached = progress;
  cachedRaw = JSON.stringify(progress);
  if (!storageBroken) {
    try {
      window.localStorage.setItem(KEY, cachedRaw);
    } catch (error) {
      storageBroken = true;
      clientLogger.exception("Cyber Escape · Progression", error, { step: "écriture du stockage" });
    }
  }
  listeners.forEach((notify) => notify());
}

function subscribe(notify: () => void): () => void {
  listeners.add(notify);
  window.addEventListener("storage", notify);
  return () => {
    listeners.delete(notify);
    window.removeEventListener("storage", notify);
  };
}

/** The player's progress. Fresh during server rendering. */
export function useProgress(): Progress {
  return useSyncExternalStore(subscribe, read, () => FRESH);
}

function update(change: (progress: Progress) => Progress): void {
  const current = read();
  const next = change(current);
  if (next !== current) write(next);
}

export const markSolved = (id: LockId) => update((progress) => withSolved(progress, id));
export const askHint = (id: LockId) => update((progress) => withHint(progress, id));
/** The mission page is open: the clock of the ending starts, once. */
export const markStarted = () => update((progress) => withStart(progress, Date.now()));
/** The incident report is right: the mission is over. */
export const markReported = () => update((progress) => withReport(progress, Date.now()));
/** The judges' shortcut: the six locks open at once, in this browser, and what was there before is replaced. */
export const takeJuryShortcut = () => write(juryShortcut(Date.now()));
/** Start the mission again: every lock is shut, every hint is hidden, the clock starts again. */
export const resetMission = () => write(withStart(FRESH, Date.now()));
