"use client";

// The page's side of the game. The truth is on the server (the signed cookie): this store only keeps the
// last view the server sent, sends the player's moves one at a time, and lets the Oblivion Meter run down
// between two answers. Preferences (sound, text-only mode, the notebook) are kept in localStorage for
// comfort only: nothing there decides anything.

import { useSyncExternalStore } from "react";
import { clientLogger } from "@/lib/logger/client";
import { EMPTY_VIEW, type ChallengeId, type EscapeView } from "./game";

type Snapshot = { view: EscapeView; at: number; loaded: boolean; busy: boolean; error: string | null };

let snapshot: Snapshot = { view: EMPTY_VIEW, at: 0, loaded: false, busy: false, error: null };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((notify) => notify());
const set = (change: Partial<Snapshot>) => {
  snapshot = { ...snapshot, ...change };
  emit();
};

function subscribe(notify: () => void) {
  listeners.add(notify);
  return () => listeners.delete(notify);
}

const SERVER: Snapshot = snapshot;

export function useEscape(): Snapshot {
  return useSyncExternalStore(subscribe, () => snapshot, () => SERVER);
}

/** The last view the server sent, outside React (the 3D room reads which locker held the key). */
export const escapeView = (): EscapeView => snapshot.view;

/** The meter now, from the last view: it drains at the rate the server gave. */
export function liveMeter(view: EscapeView, at: number, now: number): number {
  if (!view.started || view.drain === 0) return view.meter;
  return Math.max(0, view.meter - ((now - at) / 1000) * view.drain);
}

export function liveElapsed(view: EscapeView, at: number, now: number): number {
  if (!view.started || view.drain === 0) return view.elapsed;
  return view.elapsed + (now - at) / 1000;
}

export type Reply<T = object> = { ok: boolean; message?: string; error?: string; view?: EscapeView } & T;

/** One move: POST to the game's API, the new view kept. Errors are logged and shown, never thrown. */
export async function send<T = object>(path: string, body: object): Promise<Reply<T>> {
  set({ busy: true, error: null });
  try {
    const response = await fetch(`/api/cyber-escape/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
    });
    const data = (await response.json().catch(() => ({}))) as Reply<T>;
    if (data.view) set({ view: data.view, at: Date.now(), loaded: true });
    if (!response.ok && !data.view) {
      const error = data.error ?? `Le serveur a répondu ${response.status}.`;
      set({ error });
      return { ...data, ok: false, error } as Reply<T>;
    }
    return data;
  } catch (error) {
    clientLogger.exception("Cyber Escape · Réseau", error, { path });
    const message = "Le serveur du musée ne répond pas. Vérifiez la connexion, puis réessayez.";
    set({ error: message });
    return { ok: false, error: message } as Reply<T>;
  } finally {
    set({ busy: false });
  }
}

export async function refresh(): Promise<void> {
  try {
    const response = await fetch("/api/cyber-escape/session", { cache: "no-store" });
    const data = (await response.json()) as { view?: EscapeView; error?: string };
    if (data.view) set({ view: data.view, at: Date.now(), loaded: true, error: null });
    else set({ loaded: true, error: data.error ?? "Impossible de lire la partie." });
  } catch (error) {
    clientLogger.exception("Cyber Escape · Réseau", error, { path: "session" });
    set({ loaded: true, error: "Le serveur du musée ne répond pas." });
  }
}

export const startGame = (noTimer: boolean) => send("session", { action: "start", noTimer });
export const restartGame = (noTimer: boolean) => send("session", { action: "reset", noTimer });
export const stopTimer = () => send("session", { action: "no-timer" });
export const juryShortcut = () => send("session", { action: "jury" });
export const askHint = (challenge: ChallengeId) => send("hint", { challenge });

// ---- Preferences, for comfort only ----------------------------------------------------------

const PREFS_KEY = "cyber-escape-ui-v2";
export type Prefs = { muted: boolean; textMode: boolean; noTimer: boolean; notebook: string };
const DEFAULT_PREFS: Prefs = { muted: false, textMode: false, noTimer: false, notebook: "" };
let prefs: Prefs = DEFAULT_PREFS;
let prefsRead = false;
const prefListeners = new Set<() => void>();

function readPrefs(): Prefs {
  if (prefsRead) return prefs;
  prefsRead = true;
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    const parsed = raw ? (JSON.parse(raw) as Partial<Prefs>) : {};
    prefs = {
      muted: typeof parsed.muted === "boolean" ? parsed.muted : DEFAULT_PREFS.muted,
      textMode: parsed.textMode === true,
      noTimer: parsed.noTimer === true,
      notebook: typeof parsed.notebook === "string" ? parsed.notebook.slice(0, 4000) : "",
    };
  } catch (error) {
    clientLogger.exception("Cyber Escape · Préférences", error, { step: "lecture" });
  }
  return prefs;
}

export function setPrefs(change: Partial<Prefs>): void {
  prefs = { ...readPrefs(), ...change };
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch (error) {
    clientLogger.exception("Cyber Escape · Préférences", error, { step: "écriture" });
  }
  prefListeners.forEach((notify) => notify());
}

export function usePrefs(): Prefs {
  return useSyncExternalStore(
    (notify) => {
      prefListeners.add(notify);
      return () => prefListeners.delete(notify);
    },
    readPrefs,
    () => DEFAULT_PREFS,
  );
}
