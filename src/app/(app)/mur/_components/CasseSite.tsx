"use client";

import { useEffect } from "react";
import { clientLogger } from "@/lib/logger/client";
import { CASSE_EVENT, SECRET } from "../_lib/casse-event";
import { currentPrefs } from "../_lib/prefs";

/**
 * Listens, on every page of the museum, for the hidden « Casse-site » mode: typing « casse » (outside a
 * text field), or the button offered once the wall has fallen. Renders nothing; the game itself is
 * downloaded only when the mode starts.
 */
export function CasseSite() {
  useEffect(() => {
    let typed = "";
    let busy = false;

    const start = async () => {
      if (busy) return;
      busy = true;
      try {
        const { startPageSmash } = await import("../_lib/page-smash");
        const prefs = currentPrefs();
        await startPageSmash({
          sound: prefs.sound,
          slow: prefs.slow,
          reduced: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
        });
      } catch (error) {
        clientLogger.exception("Musée · Casse-site", error, { step: "mode Casse-site" });
      } finally {
        busy = false;
      }
    };

    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.key.length !== 1) return;
      const target = event.target;
      if (target instanceof Element && target.closest("input, textarea, select, [contenteditable=''], [contenteditable='true']")) return;
      typed = (typed + event.key.toLowerCase()).slice(-SECRET.length);
      if (typed === SECRET) {
        typed = "";
        void start();
      }
    };
    const onEvent = () => void start();

    window.addEventListener("keydown", onKey);
    window.addEventListener(CASSE_EVENT, onEvent);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(CASSE_EVENT, onEvent);
    };
  }, []);
  return null;
}
