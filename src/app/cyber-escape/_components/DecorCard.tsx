"use client";

// What a piece of the security room's decoration says, when the player uses it: a title, a short text and
// « Fermer » (Échap closes too). Used on the game's page and in the museum (src/app/immersion/). Never an
// answer of the mission: the texts are in src/app/cyber-escape/_lib/decor.ts.

import { useEffect, useRef, type ReactNode } from "react";
import { DECOR, type DecorId } from "../_lib/decor";

type Props = {
  id: DecorId;
  onClose: () => void;
  /** Another action beside « Fermer » (the museum's « Retourner au balcon »). */
  action?: ReactNode;
};

export function DecorCard({ id, onClose, action }: Props) {
  const close = useRef<HTMLButtonElement>(null);
  const decor = DECOR[id];

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    close.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      before?.focus?.();
    };
  }, [onClose]);

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="decor-titre" className="absolute inset-0 z-20 flex items-center justify-center bg-[#03050a]/70 p-3">
      <div className="w-full max-w-md rounded-2xl border border-[#1c3a44] bg-[#0b141b] p-4 text-[#e6fffb] shadow-xl sm:p-5">
        <p className="text-xs font-bold uppercase tracking-wide text-[#2dd4bf]">{decor.name}</p>
        <h2 id="decor-titre" className="mt-1 text-lg font-bold">
          {decor.title}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[#cdeee8]">{decor.text}</p>
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          {action}
          <button
            ref={close}
            type="button"
            onClick={onClose}
            className="rounded-lg bg-[#2dd4bf] px-4 py-2 text-sm font-bold text-[#04121a] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5eead4]"
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
}
