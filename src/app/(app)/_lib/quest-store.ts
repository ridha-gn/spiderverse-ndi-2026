"use client";

// The visitor's progress in the secret quest. Kept in the browser only
// (localStorage), like the saved souvenirs: no account, nothing sent to the
// server. If storage is unavailable (private mode), it lives in memory.

import { useSyncExternalStore } from "react";
import { clientLogger } from "@/lib/logger/client";
import { parseSteps, withStep, type QuestStep, type QuestSteps } from "./quest";

const KEY = "musee-quete-v1";
const EMPTY: QuestSteps = [];

let cachedRaw: string | null = null;
let cached: QuestSteps = EMPTY;
let storageBroken = false;
const listeners = new Set<() => void>();

function read(): QuestSteps {
  if (storageBroken) return cached;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw === cachedRaw) return cached;
    cachedRaw = raw;
    const steps = parseSteps(raw ? JSON.parse(raw) : []);
    cached = steps.length > 0 ? steps : EMPTY;
  } catch (error) {
    storageBroken = true;
    clientLogger.exception("Musée · Quête", error, { step: "lecture du stockage" });
  }
  return cached;
}

function write(steps: QuestSteps): void {
  cached = steps.length > 0 ? steps : EMPTY;
  cachedRaw = JSON.stringify(steps);
  if (!storageBroken) {
    try {
      window.localStorage.setItem(KEY, cachedRaw);
    } catch (error) {
      storageBroken = true;
      clientLogger.exception("Musée · Quête", error, { step: "écriture du stockage" });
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

/** The steps of the quest the visitor has done. Empty during server rendering. */
export function useQuestSteps(): QuestSteps {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

/** Has this step been done already? Read from storage, for code that runs outside the page's rendering. */
export function hasQuestStep(step: QuestStep): boolean {
  return read().includes(step);
}

export function addQuestStep(step: QuestStep): void {
  const current = read();
  const next = withStep(current, step);
  if (next !== current) write(next);
}

/** Forget the quest: every paper is back where it was hidden, every lock is closed again. */
export function resetQuest(): void {
  write([]);
}
