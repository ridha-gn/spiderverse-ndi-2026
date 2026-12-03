"use client";

// The visitor's table, kept in the browser only (localStorage, key `musee-table-v1`): chips, collection,
// what the croupier learned. No account, nothing sent to a server. If storage is unavailable (private
// mode), the game lives in memory for the visit.

import { useSyncExternalStore } from "react";
import { clientLogger } from "@/lib/logger/client";
import type { Card } from "./croupier";
import { initialTable, parseTable, type Table } from "./game";

const KEY = "musee-table-v1";
const COMPONENT = "Musée · Table du Temps";
const listeners = new Set<() => void>();
let storageBroken = false;
let memoryRaw: string | null = null;

function readRaw(): string | null {
  if (storageBroken) return memoryRaw;
  try {
    return window.localStorage.getItem(KEY);
  } catch (error) {
    storageBroken = true;
    clientLogger.exception(COMPONENT, error, { step: "lecture du stockage" });
    return memoryRaw;
  }
}

export function saveTable(table: Table): void {
  const raw = JSON.stringify(table);
  memoryRaw = raw;
  if (!storageBroken) {
    try {
      window.localStorage.setItem(KEY, raw);
    } catch (error) {
      storageBroken = true;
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

const SERVER_TABLE = initialTable();
let cache: { raw: string | null; deck: readonly Card[]; table: Table } | null = null;

function parse(raw: string | null, deck: readonly Card[]): Table {
  if (cache && cache.raw === raw && cache.deck === deck) return cache.table;
  let value: unknown = null;
  try {
    value = raw ? JSON.parse(raw) : null;
  } catch (error) {
    clientLogger.exception(COMPONENT, error, { step: "lecture de la partie" });
  }
  const table = parseTable(value, deck);
  cache = { raw, deck, table };
  return table;
}

/**
 * Changes the table as stored now. Always read again before writing: right after the page loads, React
 * still renders the server's fresh table, and writing from that copy would erase the visitor's game.
 */
export function updateTable(deck: readonly Card[], change: (table: Table) => Table): void {
  const before = parse(readRaw(), deck);
  const after = change(before);
  if (after !== before) saveTable(after);
}

/** The table, checked against the deck. A fresh table during server rendering. */
export function useTable(deck: readonly Card[]): Table {
  return useSyncExternalStore(subscribe, () => parse(readRaw(), deck), () => SERVER_TABLE);
}

const NONE: readonly string[] = [];
let collectionCache: { raw: string | null; ids: readonly string[] } = { raw: null, ids: NONE };

/** Ids of the cards collected at the table, for the ticket (which has no deck at hand). */
export function useTableCollection(): readonly string[] {
  return useSyncExternalStore(
    subscribe,
    () => {
      const raw = readRaw();
      if (raw === collectionCache.raw) return collectionCache.ids;
      let ids: readonly string[] = NONE;
      try {
        const value = raw ? (JSON.parse(raw) as { collection?: unknown }) : null;
        if (value && Array.isArray(value.collection)) ids = value.collection.filter((x): x is string => typeof x === "string");
      } catch {
        // A broken value is reported by the table itself; the ticket just shows nothing.
      }
      collectionCache = { raw, ids };
      return ids;
    },
    () => NONE,
  );
}
