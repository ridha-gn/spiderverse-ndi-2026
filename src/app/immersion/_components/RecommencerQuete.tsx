"use client";

// « Recommencer la quête », asked from the top bar of the 3D visit: one question before the secret quest is
// started again (quest-restart.ts does it). The safe answer, « Annuler », has the focus; Esc answers it too.

import { useEffect, useRef } from "react";

export function RecommencerQuete({ onConfirm, onCancel }: { onConfirm: () => void; onCancel: () => void }) {
  const cancel = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Back to what had the focus (the top bar's button) once the question is gone, if it is still there.
    const before = document.activeElement as HTMLElement | null;
    cancel.current?.focus();
    return () => {
      if (before?.isConnected) before.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onCancel();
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
  }, [onCancel]);

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="recommencer-titre"
      aria-describedby="recommencer-texte"
      className="absolute inset-0 z-30 flex items-center justify-center bg-[#03040a]/75 p-3 sm:p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <div ref={box} className="panel-in w-full max-w-md rounded-2xl bg-white p-5 text-ink shadow-2xl sm:p-7">
        <h2 id="recommencer-titre" className="font-display text-2xl font-extrabold">
          Recommencer la quête&nbsp;?
        </h2>
        <p id="recommencer-texte" className="mt-3 text-ink/80">
          Les feuillets retourneront là où ils étaient cachés, le passage sous la Salle Santé et la porte des archives se
          refermeront. Si vous êtes en bas, vous remontez dans la Salle Santé. Votre badge, vos réglages et vos souvenirs
          sauvés ne changent pas.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onConfirm}
            data-track="3D : recommencer la quête (barre)"
            className="min-h-11 rounded-xl bg-ink px-4 font-semibold text-white hover:bg-ink/85"
          >
            Oui, recommencer
          </button>
          <button
            ref={cancel}
            type="button"
            onClick={onCancel}
            data-track="3D : garder la quête"
            className="min-h-11 rounded-xl border-2 border-ink px-4 font-semibold hover:bg-surface"
          >
            Annuler
          </button>
        </div>
      </div>
    </div>
  );
}
