"use client";

// What « Le Mur de l'Oubli » remembers between visits, in the browser only (localStorage, key
// `musee-mur-v1`): best score, settings, whether « Comment jouer » was closed. The souvenirs the wall
// gives back are saved with the visit's own (visit-store.ts), so they count on « Votre billet ».

import { useSyncExternalStore } from "react";
import { clientLogger } from "@/lib/logger/client";

export type MurPrefs = { v: 1; best: number; guideSeen: boolean; sound: boolean; slow: boolean };

const KEY = "musee-mur-v1";
export const COMPONENT = "Musée · Mur de l’Oubli";
const DEFAULTS: MurPrefs = { v: 1, best: 0, guideSeen: false, sound: true, slow: false };
const listeners = new Set<() => void>();
let broken = false;
let memoryRaw: string | null = null;
let cache: { raw: string | null; prefs: MurPrefs } = { raw: null, prefs: DEFAULTS };

/** Whatever is stored, a valid MurPrefs comes out (a damaged entry gives the defaults). */
export function parsePrefs(value: unknown): MurPrefs {
  if (!value || typeof value !== "object") return DEFAULTS;
  const p = value as Record<string, unknown>;
  const best = typeof p.best === "number" && Number.isFinite(p.best) && p.best >= 0 ? Math.floor(p.best) : 0;
  return { v: 1, best, guideSeen: p.guideSeen === true, sound: p.sound !== false, slow: p.slow === true };
}

function readRaw(): string | null {
  if (broken) return memoryRaw;
  try {
    return window.localStorage.getItem(KEY);
  } catch (error) {
    broken = true;
    clientLogger.exception(COMPONENT, error, { step: "lecture du stockage" });
    return memoryRaw;
  }
}

function read(): MurPrefs {
  const raw = readRaw();
  if (raw === cache.raw) return cache.prefs;
  let value: unknown = null;
  try {
    value = raw ? JSON.parse(raw) : null;
  } catch (error) {
    clientLogger.exception(COMPONENT, error, { step: "lecture des réglages" });
  }
  cache = { raw, prefs: parsePrefs(value) };
  return cache.prefs;
}

/** « Couper le son » / « Activer le son »: the wall's sound setting, the other way round. */
export const toggleSound = (prefs: MurPrefs): MurPrefs => ({ ...prefs, sound: !prefs.sound });

/** Changes the settings as stored now (read again first, so an older copy never overwrites them). */
export function updatePrefs(change: (prefs: MurPrefs) => MurPrefs): void {
  const before = read();
  const after = change(before);
  if (after === before) return;
  const raw = JSON.stringify(after);
  memoryRaw = raw;
  if (!broken) {
    try {
      window.localStorage.setItem(KEY, raw);
    } catch (error) {
      broken = true;
      clientLogger.exception(COMPONENT, error, { step: "écriture du stockage" });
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

/** The settings now, outside React (the « Casse-site » mode). */
export const currentPrefs = (): MurPrefs => read();

export function useMurPrefs(): MurPrefs {
  return useSyncExternalStore(subscribe, read, () => DEFAULTS);
}
