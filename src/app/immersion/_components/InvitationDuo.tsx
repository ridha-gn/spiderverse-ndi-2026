"use client";

// « Le Mur à deux »: a companion of the shared visit invites this visitor to play with them on the screen of the
// Mur room. One question; « Accepter » has the focus, Esc declines. Accepting walks the visitor to the screen.

import { useEffect, useRef } from "react";

export function InvitationDuo({ name, onAccept, onRefuse }: { name: string; onAccept: () => void; onRefuse: () => void }) {
  const accept = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    if (document.pointerLockElement) document.exitPointerLock();
    accept.current?.focus();
    return () => {
      if (before?.isConnected) before.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onRefuse();
        return;
      }
      // The focus stays in the question: Tab goes from one answer to the other.
      if (event.key === "Tab" && box.current) {
        const buttons = [...box.current.querySelectorAll<HTMLButtonElement>("button")];
        const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
        const next = (at + (event.shiftKey ? -1 : 1) + buttons.length) % buttons.length;
        event.preventDefault();
        buttons[next]?.focus();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onRefuse]);

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="duo-titre"
      aria-describedby="duo-texte"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#03040a]/75 p-3 sm:p-4"
    >
      <div ref={box} className="panel-in max-h-full w-full max-w-md overflow-y-auto rounded-2xl bg-white p-5 text-ink shadow-2xl sm:p-7">
        <h2 id="duo-titre" className="font-display text-2xl font-extrabold">
          {name} vous invite à jouer au Mur à deux
        </h2>
        <p id="duo-texte" className="mt-3 text-ink/80">
          Une raquette chacun, deux balles, un mur plus solide&nbsp;: vous libérez les salles ensemble, et chacun garde les
          souvenirs sauvés. En acceptant, vous rejoignez le grand écran de la salle du Mur.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <button
            ref={accept}
            type="button"
            onClick={onAccept}
            data-track="3D : mur à deux, accepter"
            className="min-h-11 rounded-xl bg-ink px-4 font-semibold text-white hover:bg-ink/85"
          >
            Accepter
          </button>
          <button
            type="button"
            onClick={onRefuse}
            data-track="3D : mur à deux, refuser"
            className="min-h-11 rounded-xl border-2 border-ink px-4 font-semibold hover:bg-surface"
          >
            Refuser
          </button>
        </div>
      </div>
    </div>
  );
}
