"use client";

// The visitor's progress: ids of the souvenirs they saved. Kept in the
// browser only (localStorage): no account, no personal data, nothing sent to
// the server. If storage is unavailable (private mode), it lives in memory.

import { useSyncExternalStore } from "react";
import { clientLogger } from "@/lib/logger/client";
import { resetQuest } from "./quest-store";

const KEY = "musee-souvenirs-v1";
const EMPTY: readonly string[] = [];

let cachedRaw: string | null = null;
let cached: readonly string[] = EMPTY;
let storageBroken = false;
const listeners = new Set<() => void>();

function read(): readonly string[] {
  if (storageBroken) return cached;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw === cachedRaw) return cached;
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    cachedRaw = raw;
    cached = Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : EMPTY;
  } catch (error) {
    storageBroken = true;
    clientLogger.exception("Musée · Souvenirs", error, { step: "lecture du stockage" });
  }
  return cached;
}

function write(ids: readonly string[]): void {
  cached = ids;
  cachedRaw = JSON.stringify(ids);
  if (!storageBroken) {
    try {
      window.localStorage.setItem(KEY, cachedRaw);
    } catch (error) {
      storageBroken = true;
      clientLogger.exception("Musée · Souvenirs", error, { step: "écriture du stockage" });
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

/** Ids of the saved souvenirs. Empty during server rendering. */
export function useSavedSouvenirs(): readonly string[] {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

export function saveSouvenir(id: string): void {
  const current = read();
  if (!current.includes(id)) write([...current, id]);
}

/** « Rejouer »: forget everything, the secret quest included. */
export function resetVisit(): void {
  write([]);
  resetQuest();
}

/** The site's origin (https://…), empty during server rendering. */
export function useOrigin(): string {
  return useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => "",
  );
}
