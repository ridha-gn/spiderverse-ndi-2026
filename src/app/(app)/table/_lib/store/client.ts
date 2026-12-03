"use client";

// The casino in the browser: the sealed token and the last view the server sent, kept in localStorage (key
// `musee-casino-v2`), shared by the casino's pages and its room in the 3D visit. Every move goes to the server
// (`POST /api/casino`) one at a time; while one is on its way, the games' buttons are disabled. No account, no
// personal data: the token only holds the game. If storage is unavailable (private mode), the game lives in
// memory for the visit.

import { useSyncExternalStore } from "react";
import { clientLogger } from "@/lib/logger/client";
import type { AchievementId } from "../games/progress";
import type { Action } from "./actions";
import type { TableView } from "./view";

const KEY = "musee-casino-v2";
/** The first version of the table kept its game here, unchecked: brought over once, then removed. */
const LEGACY = "musee-table-v1";
const COMPONENT = "Musée · Casino des Souvenirs";
const NB = " ";

type Saved = { token: string; view: TableView };
type Status = { busy: boolean; error: string | null; notice: string | null; unlocked: AchievementId[] };

const listeners = new Set<() => void>();
let storageBroken = false;
let memoryRaw: string | null = null;
let status: Status = { busy: false, error: null, notice: null, unlocked: [] };
const notify = () => listeners.forEach((fn) => fn());

function storage(): Storage | null {
  if (storageBroken) return null;
  try {
    return window.localStorage;
  } catch (error) {
    storageBroken = true;
    clientLogger.exception(COMPONENT, error, { step: "accès au stockage" });
    return null;
  }
}

function readRaw(): string | null {
  const store = storage();
  if (!store) return memoryRaw;
  try {
    return store.getItem(KEY);
  } catch (error) {
    storageBroken = true;
    clientLogger.exception(COMPONENT, error, { step: "lecture du stockage" });
    return memoryRaw;
  }
}

function writeSaved(saved: Saved): void {
  const raw = JSON.stringify(saved);
  memoryRaw = raw;
  const store = storage();
  if (store) {
    try {
      store.setItem(KEY, raw);
    } catch (error) {
      storageBroken = true;
      clientLogger.exception(COMPONENT, error, { step: "écriture du stockage" });
    }
  }
  notify();
}

let cache: { raw: string | null; saved: Saved | null } = { raw: null, saved: null };

/** The saved token and view, if they look right; anything else reads as nothing (the server is asked again). */
function readSaved(): Saved | null {
  const raw = readRaw();
  if (raw === cache.raw) return cache.saved;
  let saved: Saved | null = null;
  try {
    const value = raw ? (JSON.parse(raw) as Partial<Saved>) : null;
    const view = value?.view as Partial<TableView> | undefined;
    if (value && typeof value.token === "string" && view && view.v === 2 && typeof view.chips === "number" && view.round && view.collection && view.stats && view.dice) {
      saved = { token: value.token, view: view as TableView };
    }
  } catch (error) {
    clientLogger.exception(COMPONENT, error, { step: "lecture de la partie" });
  }
  cache = { raw, saved };
  return saved;
}

function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  window.addEventListener("storage", fn);
  return () => {
    listeners.delete(fn);
    window.removeEventListener("storage", fn);
  };
}

function setStatus(change: Partial<Status>) {
  status = { ...status, ...change };
  notify();
}

type Reply = { token?: string; view?: TableView; unlocked?: AchievementId[]; notice?: string; error?: string };
export type PlayResult = { ok: boolean; view: TableView | null; unlocked: AchievementId[]; error?: string };

let queue: Promise<unknown> = Promise.resolve();

async function send(action: Action): Promise<PlayResult> {
  const saved = readSaved();
  setStatus({ busy: true, error: null });
  try {
    const response = await fetch("/api/casino", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: saved?.token ?? null, action }),
    });
    const reply = (await response.json()) as Reply;
    if (reply.token && reply.view) writeSaved({ token: reply.token, view: reply.view });
    const unlocked = reply.unlocked ?? [];
    setStatus({ busy: false, error: response.ok ? null : (reply.error ?? "Le casino n’a pas compris ce coup."), notice: reply.notice ?? status.notice, unlocked: unlocked.length > 0 ? unlocked : status.unlocked });
    return { ok: response.ok, view: reply.view ?? saved?.view ?? null, unlocked, error: response.ok ? undefined : reply.error };
  } catch (error) {
    clientLogger.exception(COMPONENT, error, { step: "envoi d’un coup", action: action.type });
    const message = `Le casino ne répond pas${NB}: vérifiez votre connexion, puis réessayez.`;
    setStatus({ busy: false, error: message });
    return { ok: false, view: saved?.view ?? null, unlocked: [], error: message };
  }
}

/** Plays one move. Moves are sent one after the other, never at the same time. */
export function play(action: Action): Promise<PlayResult> {
  const next = queue.then(() => send(action));
  queue = next.catch(() => undefined);
  return next;
}

let started = false;

/** On the first casino page of the visit: asks the server for the game (bringing over an old one, once). */
export function startCasino(): void {
  if (started) return;
  started = true;
  if (readSaved()) {
    void play({ type: "hello" });
    return;
  }
  let legacy: unknown = null;
  try {
    const raw = storage()?.getItem(LEGACY);
    legacy = raw ? JSON.parse(raw) : null;
  } catch (error) {
    clientLogger.exception(COMPONENT, error, { step: "lecture de l’ancienne partie" });
  }
  void play(legacy ? { type: "import", legacy } : { type: "hello" }).then((result) => {
    if (result.ok && legacy) {
      try {
        storage()?.removeItem(LEGACY);
      } catch (error) {
        clientLogger.exception(COMPONENT, error, { step: "effacement de l’ancienne partie" });
      }
    }
  });
}

/** The visitor's game as the server last showed it; null before the first answer (and while rendering on the server). */
export function useCasinoView(): TableView | null {
  return useSyncExternalStore(subscribe, () => readSaved()?.view ?? null, () => null);
}

const IDLE: Status = { busy: false, error: null, notice: null, unlocked: [] };

/** A move on its way, the last error, a notice from the server, achievements just earned. */
export function useCasinoStatus(): Status {
  return useSyncExternalStore(subscribe, () => status, () => IDLE);
}

/** Forgets the achievements just announced, and the last error or notice. */
export function clearAnnouncements(): void {
  setStatus({ unlocked: [], notice: null, error: null });
}

const NONE: readonly string[] = [];
let ownedCache: { key: unknown; ids: readonly string[] } = { key: null, ids: NONE };

/** The cards of a first-version game not brought over yet (the visitor has not been back to the casino). */
function legacyOwned(): { raw: string | null; ids: readonly string[] } {
  let raw: string | null = null;
  try {
    raw = storage()?.getItem(LEGACY) ?? null;
    if (raw === ownedCache.key) return { raw, ids: ownedCache.ids };
    const value = raw ? (JSON.parse(raw) as { collection?: unknown }) : null;
    const ids = Array.isArray(value?.collection) ? value.collection.filter((id): id is string => typeof id === "string") : [];
    return { raw, ids: ids.length > 0 ? ids : NONE };
  } catch (error) {
    clientLogger.exception(COMPONENT, error, { step: "lecture de l’ancienne collection" });
    return { raw, ids: NONE };
  }
}

/** Ids of the cards in the collection, for the museum's ticket. */
export function useCasinoOwned(): readonly string[] {
  return useSyncExternalStore(
    subscribe,
    () => {
      const view = readSaved()?.view ?? null;
      if (view) {
        if (view !== ownedCache.key) ownedCache = { key: view, ids: Object.keys(view.collection) };
        return ownedCache.ids;
      }
      const legacy = legacyOwned();
      if (legacy.raw !== ownedCache.key) ownedCache = { key: legacy.raw, ids: legacy.ids };
      return ownedCache.ids;
    },
    () => NONE,
  );
}
