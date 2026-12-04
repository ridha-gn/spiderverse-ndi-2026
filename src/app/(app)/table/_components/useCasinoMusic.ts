"use client";

import { useEffect } from "react";
import { holdMusic, setMusicVolume } from "../_lib/music";
import type { TableView } from "../_lib/store/view";

/**
 * Plays the casino's music while the visitor wants it (their saved setting) and `gate` allows it: in the 3D visit,
 * only in the casino room and never while the visit is muted; its volume is then scaled by the visit's master
 * volume (0 to 1). On by default and quiet (store/state.ts); it waits for the visitor's first click or key, as
 * browsers require (music.ts), and the visitor can turn it off.
 */
export function useCasinoMusic(view: TableView | null, gate: { allowed: boolean; master: number } = { allowed: true, master: 1 }) {
  const wanted = Boolean(view?.music) && gate.allowed;
  const volume = (view?.musicVolume ?? 0) * gate.master;
  useEffect(() => {
    if (!wanted) return;
    return holdMusic(volume);
    // The volume follows below without restarting the music.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wanted]);
  useEffect(() => {
    if (wanted) setMusicVolume(volume);
  }, [wanted, volume]);
}
