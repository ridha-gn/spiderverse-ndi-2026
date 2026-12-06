"use client";

// What « Le Mur de l'Oubli » remembers between visits, in the browser only (localStorage, key
// `musee-mur-v1`): best score, settings, whether « Comment jouer » was closed, and the album (the ids of
// the photos caught with the paddle). The souvenirs the wall
// gives back are saved with the visit's own (visit-store.ts), so they count on « Votre billet ».

import { useSyncExternalStore } from "react";
import { clientLogger } from "@/lib/logger/client";

export type MurPrefs = { v: 1; best: number; guideSeen: boolean; sound: boolean; slow: boolean; album: string[] };

const KEY = "musee-mur-v1";
export const COMPONENT = "Musée · Mur de l’Oubli";
const DEFAULTS: MurPrefs = { v: 1, best: 0, guideSeen: false, sound: true, slow: false, album: [] };
/** An exhibit's id (« espace-03 », « societe-f2 »), and the most photos the album keeps. */
const EXHIBIT_ID = /^[a-z]+-(0[1-9]|f[12])$/;
const ALBUM_MAX = 64;
const listeners = new Set<() => void>();
let broken = false;
let memoryRaw: string | null = null;
let cache: { raw: string | null; prefs: MurPrefs } = { raw: null, prefs: DEFAULTS };

/** Whatever is stored, a valid MurPrefs comes out (a damaged entry gives the defaults). */
export function parsePrefs(value: unknown): MurPrefs {
  if (!value || typeof value !== "object") return DEFAULTS;
  const p = value as Record<string, unknown>;
  const best = typeof p.best === "number" && Number.isFinite(p.best) && p.best >= 0 ? Math.floor(p.best) : 0;
  const ids = Array.isArray(p.album) ? p.album.filter((id): id is string => typeof id === "string" && EXHIBIT_ID.test(id)) : [];
  const album = [...new Set(ids)].slice(0, ALBUM_MAX);
  return { v: 1, best, guideSeen: p.guideSeen === true, sound: p.sound !== false, slow: p.slow === true, album };
}

/** A caught photo goes in the album, once (the same prefs come back when it is already there or the album is full). */
export function addToAlbum(prefs: MurPrefs, id: string): MurPrefs {
  if (prefs.album.includes(id) || prefs.album.length >= ALBUM_MAX || !EXHIBIT_ID.test(id)) return prefs;
  return { ...prefs, album: [...prefs.album, id] };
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
