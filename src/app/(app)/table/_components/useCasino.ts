"use client";

import { useEffect, useMemo } from "react";
import type { TableCard } from "../_lib/data/deck";
import { play, startCasino, useCasinoStatus, useCasinoView } from "../_lib/store/client";
import { effectVolume, playSound, type TableSound } from "../_lib/sound";

/**
 * The casino for a page or a panel: the visitor's game as the server last showed it, the cards by id, whether a
 * move is on its way, and `play` to send the next one. Sounds play only if the visitor turned them on, at their volume;
 * in the 3D visit, `gate` also silences them while the visit is muted and scales them by its master volume.
 */
export function useCasino(cards: readonly TableCard[], gate: { allowed: boolean; master: number } = { allowed: true, master: 1 }) {
  useEffect(() => startCasino(), []);
  const view = useCasinoView();
  const status = useCasinoStatus();
  const byId = useMemo(() => new Map(cards.map((card) => [card.id, card])), [cards]);
  const sound = (name: TableSound, seconds?: number) => {
    const volume = effectVolume(view, gate);
    if (volume !== null) playSound(name, volume, seconds);
  };
  return { view, status, busy: status.busy, byId, play, sound };
}

export type CasinoHook = ReturnType<typeof useCasino>;

/** Whether the visitor asked for less motion (read when needed: it can change during the visit). */
export const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
