"use client";

import { useRef } from "react";
import { Icon } from "@/components/ui/Icon";
import type { VoiceState } from "../_lib/narrator";

type Props = {
  /** What the narrator is doing with this exhibit's description ("idle" while it says something else). */
  status: VoiceState["status"];
  /** The sentence being said, shown as it is heard. */
  sentence: string | null;
  /** Why nothing is heard, when the description only rolls as text. */
  silent: "muted" | "no-voice" | null;
  onPlay: () => void;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
};

const small = "min-h-11 rounded-xl border-2 border-ink/25 px-3 text-sm font-semibold hover:border-ink hover:bg-surface";

/**
 * « Écouter la description »: the audioguide of an exhibit. One main button that becomes
 * « Pause » then « Reprendre » (it stays the same button, so the keyboard focus stays on it),
 * with « Réécouter » and « Arrêter » beside it while a description is under way.
 */
export function Ecoute({ status, sentence, silent, onPlay, onPause, onResume, onStop }: Props) {
  const main = useRef<HTMLButtonElement>(null);
  const idle = status === "idle";

  return (
    <section aria-label="Audioguide" className="mb-4 rounded-xl bg-surface p-3">
      <div className="flex flex-wrap items-center gap-2">
        <button
          ref={main}
          type="button"
          onClick={idle ? onPlay : status === "speaking" ? onPause : onResume}
          data-track={`3D : audioguide, ${idle ? "écouter" : status === "speaking" ? "pause" : "reprendre"}`}
          className="flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 font-semibold text-white hover:bg-primary-700"
        >
          {status !== "speaking" && <Icon name="lecture" size={18} />}
          {idle ? "Écouter la description" : status === "speaking" ? "Pause" : "Reprendre"}
        </button>
        {!idle && (
          <>
            <button type="button" onClick={onPlay} data-track="3D : audioguide, réécouter" className={small}>
              Réécouter
            </button>
            <button
              type="button"
              onClick={() => {
                onStop();
                // « Arrêter » disappears with the narration: the focus goes back to the main button.
                main.current?.focus({ preventScroll: true });
              }}
              data-track="3D : audioguide, arrêter"
              className={small}
            >
              Arrêter
            </button>
          </>
        )}
      </div>
      {!idle && sentence && (
        // Announced to screen readers only when no voice says it: otherwise it would be heard twice.
        <p aria-live={silent ? "polite" : "off"} className="mt-3 border-l-4 border-primary pl-3 text-sm leading-relaxed">
          {status === "paused" && <span className="font-semibold">En pause · </span>}
          {sentence}
        </p>
      )}
      {!idle && silent && (
        <p className="mt-2 text-xs text-ink/75">
          {silent === "muted"
            ? "Le son de la voix est coupé : la description défile ici, phrase par phrase."
            : "Aucune voix française n’est disponible sur cet appareil : la description défile ici, phrase par phrase."}
        </p>
      )}
    </section>
  );
}
