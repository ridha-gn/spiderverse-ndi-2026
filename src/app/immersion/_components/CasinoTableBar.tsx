"use client";

// Over the view while a game of the casino is played on its table in the 3D visit: no panel, the table and its
// floating screen are the game. Here are the table's moves as real buttons, « Reculer », and for screen readers the
// table in words with a live status that says each result. On a touch screen the buttons are two rows of 44 px
// buttons labelled as on the table (« 1 dé », « 2 dés », « ×1 », « ×10 », « ×100 », « Reculer »); on a phone held
// upright the bar also writes the screen's lesson (and the camera rises to the screen after each result, back to the
// tray at the next throw: DiceTableBar). On a computer they show only when tabbed to, and the keys' reminder shows
// instead; the control lit on the table has a halo.

import { useEffect, useRef } from "react";
import type { TableControl } from "../_lib/casino-tables";

type Props = {
  /** The name of the table, for the region. */
  label: string;
  /** The table's state in words (screen readers). */
  words: string;
  /** Each result and its explanation, or a refused move: said as it changes. */
  status: string;
  controls: TableControl[];
  /** The control lit on the table (the keyboard's highlight). */
  focus: string | null;
  /** The keys' reminder, shown on a computer. */
  keys: string;
  touch: boolean;
  onControl(id: string): void;
  onLeave(): void;
  /** A button of the bar received the focus (Tab): the table lights the same control. */
  onFocusControl?(id: string): void;
  /** A refused move, also shown (the status only says it). */
  alert?: string | null;
  /** The screen's lesson, also written in the bar on a phone held upright, where the screen is too small to read it. */
  lesson?: string | null;
  /** The credit of the table's model (its licence asks for it): small under the keys, and in the words for screen readers. */
  credit?: string | null;
};

const NB = " ";
/** A move the casino refused without saying why (the server's own words are shown whenever it gives them). */
export const REFUSED = "Le casino n’a pas compris ce coup.";

/** Keys typed in a field are the field's. Entrée and Espace are the table's only when nothing that takes them has
 *  the focus: the page itself, the 3D view, or the table's bar (not one of its buttons). A focused button or link,
 *  in the bar or elsewhere in the visit, keeps them. Both tables' bars read their keys through it. */
export function keyBelongsToPage(event: KeyboardEvent): boolean {
  const target = event.target as HTMLElement | null;
  if (target?.closest?.("input, textarea, select, [contenteditable]:not([contenteditable=false]), [role=dialog]")) return true;
  if (!/^(Space|Enter|NumpadEnter)$/.test(event.code) || !target) return false;
  const free = target === document.body || target === document.documentElement || target.tagName === "CANVAS" || Boolean(target.closest?.("[data-table-bar]"));
  return !free || Boolean(target.closest?.("button, a"));
}

const BUTTON =
  "min-h-11 rounded-full border-2 border-white/80 px-4 font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

export function CasinoTableBar({ label, words, status, controls, focus, keys, touch, onControl, onLeave, onFocusControl, alert = null, lesson = null, credit = null }: Props) {
  const section = useRef<HTMLElement>(null);

  // On opening, the focus comes into the table (as it came into a station's panel), not on a button: a visit
  // button clicked earlier would otherwise take Espace and Entrée away from the table.
  useEffect(() => {
    const root = section.current;
    if (root && !root.contains(document.activeElement)) root.focus({ preventScroll: true });
  }, []);

  // The arrows moved the highlight while a button of the bar had the focus: the focus follows the highlight.
  useEffect(() => {
    const root = section.current;
    const active = document.activeElement;
    if (!root || !focus || !(active instanceof HTMLElement) || !root.contains(active)) return;
    if (!active.dataset.control || active.dataset.control === focus) return;
    root.querySelector<HTMLButtonElement>(`[data-control="${focus}"]`)?.focus({ preventScroll: true });
  }, [focus]);

  return (
    <section ref={section} aria-label={label} tabIndex={-1} data-table-bar="" className="pointer-events-none absolute inset-0 text-center outline-none">
      {/* The table in words, for screen readers. */}
      <div className="sr-only">
        <p>{words}</p>
        {credit && <p>{credit}</p>}
        <p role="status">{status}</p>
      </div>

      <div className="absolute inset-x-0 bottom-2 flex flex-wrap items-center justify-center gap-2 px-3">
        {/* A refused move, above the buttons: the buttons and the table's pieces stay where they were. */}
        {alert && (
          <p aria-hidden="true" className="w-full">
            <span className="inline-block rounded-lg bg-[#3a2e14] px-3 py-1.5 text-sm font-medium text-white">{alert}</span>
          </p>
        )}
        {/* On a phone held upright: the screen's lesson, readable (the words above already say it to screen readers). */}
        {lesson && (
          <p
            aria-hidden="true"
            // Scrollable, but not a tab stop: recent Chrome makes a scroller focusable, and this one is hidden from screen readers.
            tabIndex={-1}
            data-table-lesson=""
            className="pointer-events-auto hidden max-h-[30dvh] w-full overflow-y-auto rounded-lg bg-black/75 px-3 py-2 text-left text-sm leading-snug text-white max-[639px]:portrait:block"
          >
            {lesson}
          </p>
        )}
        {controls.map((c) => (
          <button
            key={c.id}
            type="button"
            data-control={c.id}
            // aria-disabled, not disabled: a button that has the focus keeps it while the dice are in the air.
            aria-disabled={c.disabled || undefined}
            aria-pressed={c.pressed === null ? undefined : c.pressed}
            onClick={() => {
              if (!c.disabled) onControl(c.id);
            }}
            onFocus={() => onFocusControl?.(c.id)}
            data-track={`3D : casino, table, ${c.label.toLowerCase()}`}
            className={`pointer-events-auto ${BUTTON} ${c.pressed ? "bg-warning text-ink" : "bg-black/60 text-white"} ${c.disabled ? "opacity-60" : ""} ${
              touch ? "" : "sr-only focus:not-sr-only"
            }`}
          >
            {/* The piece's own label (« ×10 »), then a chip's words for screen readers: the name starts with what is seen. */}
            {c.short}
            {c.detail && <span className="sr-only">{` — ${c.detail}`}</span>}
          </button>
        ))}
        <button type="button" onClick={onLeave} data-track="3D : casino, quitter la table" className={`pointer-events-auto ${BUTTON} bg-black/60 text-white`}>
          <span aria-hidden="true">←{NB}</span>Reculer
        </button>
        {!touch && <p className="rounded-lg bg-black/60 px-3 py-1.5 text-xs text-lavender max-sm:hidden">{keys}</p>}
        {/* The model's credit, under the buttons and the keys on every screen, as its licence asks (screen readers have it in
            the words above). */}
        {credit && (
          <p aria-hidden="true" data-table-credit="" className="w-full">
            <span className="inline-block rounded-md bg-black/60 px-2 py-0.5 text-[11px] text-lavender">{credit}</span>
          </p>
        )}
      </div>
    </section>
  );
}
