"use client";

// The interface of the secret quest « Les Archives Oubliées »: the paper the
// visitor reads, the keypad of the locked case, the journal that keeps what
// has been found, and the words of the core at the end. The objects themselves are in the 3D scene
// (_three/quest-world.ts); the rules are in (app)/_lib/quest.ts.

import { useEffect, useRef, useState } from "react";
import { CORE_LINES, NOTES, QUEST, STEP_LABELS, checkPin, notesOf, objective, type QuestNote, type QuestSteps } from "../../(app)/_lib/quest";

const kbd = "rounded bg-black/10 px-1.5 py-0.5 font-sans text-xs not-italic";

/** A paper picked up in the museum, unfolded in front of the visitor. */
export function Feuillet({ id, touch, onClose }: { id: QuestNote["id"]; touch: boolean; onClose: () => void }) {
  const note = NOTES[id];
  const close = useRef<HTMLButtonElement>(null);

  useEffect(() => close.current?.focus(), []);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat) return;
      if (event.key === "Escape" || event.key === "Enter" || event.code === "KeyE") {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  });

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="feuillet-titre" className="absolute inset-0 flex items-center justify-center bg-[#03040a]/75 p-4">
      <div className="panel-in relative w-full max-w-lg -rotate-1 bg-[#f3ecd9] px-7 py-8 text-[#26242e] shadow-2xl sm:px-10 sm:py-10">
        {/* The fold of the paper. */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-1/2 w-10 -translate-x-1/2 bg-gradient-to-r from-transparent via-[#8a7446]/20 to-transparent" />
        <p id="feuillet-titre" className="text-xs font-semibold uppercase tracking-[0.2em] text-[#6b5a35]">
          {note.title}
        </p>
        <div className="mt-5 space-y-4 font-serif text-xl italic leading-relaxed sm:text-2xl">
          {note.lines.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
        <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-2">
          <button
            ref={close}
            type="button"
            onClick={onClose}
            data-track="3D : refermer le feuillet"
            className="min-h-11 rounded-xl border-2 border-[#26242e] px-4 font-semibold hover:bg-[#26242e]/10"
          >
            Replier le feuillet
          </button>
          {!touch && (
            <span className="text-sm text-[#6b5a35]">
              <kbd className={kbd}>E</kbd> ou <kbd className={kbd}>Échap</kbd> · il reste dans votre carnet (<kbd className={kbd}>J</kbd>)
            </span>
          )}
          {touch && <span className="text-sm text-[#6b5a35]">Il reste dans votre carnet.</span>}
        </div>
      </div>
    </div>
  );
}

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"] as const;

/**
 * The keypad of the locked case, seen from close up while the camera looks at the real one.
 * Four digits, as many tries as the visitor wants, no timer.
 */
export function Digicode({ onUnlock, onSound }: { onUnlock: () => void; onSound: (name: "key" | "deny") => void }) {
  const [code, setCode] = useState("");
  const [result, setResult] = useState<"idle" | "short" | "wrong" | "right">("idle");
  // What has been typed, readable at once: several keys can arrive before the next drawing of the page.
  const typed = useRef("");
  const unlocked = useRef(false);
  const done = result === "right";

  function type(next: string) {
    typed.current = next;
    setCode(next);
  }
  function press(digit: string) {
    if (unlocked.current) return;
    setResult("idle");
    if (typed.current.length >= QUEST.pin.length) return;
    type(typed.current + digit);
    onSound("key");
  }
  function erase() {
    if (unlocked.current) return;
    setResult("idle");
    type(typed.current.slice(0, -1));
    onSound("key");
  }
  function confirm() {
    if (unlocked.current) return;
    if (typed.current.length < QUEST.pin.length) {
      setResult("short");
      return;
    }
    if (checkPin(typed.current)) {
      unlocked.current = true;
      setResult("right");
      onUnlock();
    } else {
      setResult("wrong");
      type("");
      onSound("deny");
    }
  }

  // The keyboard works too. Keys are read by their position, so the digits of the top row
  // answer without Shift on an AZERTY keyboard, like the number pad.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      const digit = /^(?:Digit|Numpad)(\d)$/.exec(event.code)?.[1];
      if (digit) press(digit);
      else if (event.key === "Backspace" || event.key === "Delete") erase();
      else if (event.key === "Enter") confirm();
      else return;
      event.preventDefault();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  });

  // On a phone the whole keypad must fit above the fold of the panel: smaller keys, no side text.
  const key = "min-h-11 sm:min-h-14 rounded-lg bg-[#262a3d] text-xl font-semibold text-white hover:bg-[#343a55] active:bg-[#454c6e] disabled:opacity-50";
  return (
    <div>
      <p className="text-sm font-semibold text-primary">Salle Numérique · réserve</p>
      <h2 className="mt-1 font-display text-3xl font-extrabold">Vitrine verrouillée</h2>
      <p className="mt-3 leading-relaxed max-sm:hidden">
        Un clavier à quatre chiffres commande la serrure. À l’intérieur, derrière la vitre, une carte et un papier plié.
      </p>
      <div className="mt-3 rounded-2xl bg-[#14172b] p-3 sm:mt-5 sm:p-4">
        <div
          aria-label={`Code saisi : ${code.length} chiffre${code.length > 1 ? "s" : ""} sur ${QUEST.pin.length}`}
          className={`flex justify-center gap-2 rounded-lg border-2 bg-[#0a0c18] px-3 py-2 sm:py-3 ${
            result === "wrong" ? "border-[#ff6b5e]" : done ? "border-[#3dff9a]" : "border-[#3a4066]"
          }`}
        >
          {Array.from({ length: QUEST.pin.length }, (_, index) => (
            <span key={index} aria-hidden="true" className="flex h-10 w-10 items-center justify-center rounded bg-[#151930] font-mono text-3xl font-bold text-[#9dffd0] sm:h-12">
              {code[index] ?? "–"}
            </span>
          ))}
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {KEYS.map((digit) => (
            <button key={digit} type="button" onClick={() => press(digit)} disabled={done} className={key}>
              {digit}
            </button>
          ))}
          <button type="button" onClick={erase} disabled={done} className={`${key} !bg-[#5a2a2a] text-base hover:!bg-[#733636]`}>
            Effacer
          </button>
          <button type="button" onClick={() => press("0")} disabled={done} className={key}>
            0
          </button>
          <button type="button" onClick={confirm} disabled={done} data-track="3D : valider le code" className={`${key} !bg-[#0f5f57] text-base hover:!bg-[#147a70]`}>
            Valider
          </button>
        </div>
      </div>
      <p role="status" className="mt-3 min-h-6 font-semibold">
        {result === "wrong" && <span className="text-[#b42318]">Code incorrect. Vous pouvez réessayer autant de fois que vous voulez.</span>}
        {result === "short" && <span className="text-[#b42318]">Il faut quatre chiffres.</span>}
        {done && <span className="text-[#067647]">Code accepté. La vitrine s’ouvre.</span>}
      </p>
      <p className="mt-1 text-sm text-ink/75 max-sm:hidden">Les chiffres du clavier, Retour arrière et Entrée fonctionnent aussi.</p>
    </div>
  );
}

/** The journal: the papers found, the clues noticed, what has been done. Nothing the visitor has not found themselves. */
export function Carnet({
  steps,
  touch,
  onRead,
  onClose,
  onReset,
}: {
  steps: QuestSteps;
  touch: boolean;
  onRead: (id: QuestNote["id"]) => void;
  onClose: () => void;
  onReset: () => void;
}) {
  const close = useRef<HTMLButtonElement>(null);
  const [confirming, setConfirming] = useState(false);
  const notes = notesOf(steps);
  const next = objective(steps);

  useEffect(() => close.current?.focus(), []);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat) return;
      if (event.key === "Escape" || event.key.toLowerCase() === "j") {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  });

  const heading = "mt-6 font-display text-lg font-extrabold";
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="carnet-titre" className="absolute inset-0 flex items-center justify-center bg-[#03040a]/75 p-3 sm:p-4">
      <div className="panel-in max-h-full w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-5 text-ink shadow-2xl sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-primary">Hors des vitrines</p>
            <h2 id="carnet-titre" className="font-display text-3xl font-extrabold">
              Votre carnet
            </h2>
          </div>
          <button
            ref={close}
            type="button"
            onClick={onClose}
            data-track="3D : fermer le carnet"
            className="min-h-11 shrink-0 rounded-xl border-2 border-ink px-4 font-semibold hover:bg-surface"
          >
            Fermer{!touch && <kbd className={`${kbd} ml-2`}>J</kbd>}
          </button>
        </div>

        {next && (
          <p className="mt-4 rounded-xl bg-surface px-4 py-3">
            <span className="block text-sm font-semibold text-primary">À suivre</span>
            {next}
          </p>
        )}

        {notes.length > 0 && (
          <>
            <h3 className={heading}>Documents</h3>
            <ul className="mt-2 space-y-2">
              {notes.map((note) => (
                <li key={note.id}>
                  <button
                    type="button"
                    onClick={() => onRead(note.id)}
                    data-track={`3D : relire · ${note.title}`}
                    className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border-2 border-ink/15 px-4 text-left font-semibold hover:border-ink hover:bg-surface"
                  >
                    {note.title}
                    <span className="text-sm font-normal text-ink/75">Relire</span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}

        {(steps.includes("pin") || steps.includes("card")) && (
          <>
            <h3 className={heading}>Indices et objets</h3>
            <ul className="mt-2 space-y-2">
              {steps.includes("pin") && (
                <li className="rounded-xl bg-surface px-4 py-3">
                  Gravé sur le socle du microscope de l’atelier&nbsp;:{" "}
                  <strong className="font-mono text-xl tracking-[0.3em]">{QUEST.pin}</strong>
                </li>
              )}
              {steps.includes("card") && <li className="rounded-xl bg-surface px-4 py-3">Une carte d’accès marquée «&nbsp;Archives · niveau −1&nbsp;».</li>}
            </ul>
          </>
        )}

        <h3 className={heading}>Ce que vous avez fait</h3>
        <ol className="mt-2 list-decimal space-y-1 pl-6">
          {steps.map((step) => (
            <li key={step}>{STEP_LABELS[step]}</li>
          ))}
        </ol>

        <div className="mt-7 border-t border-ink/15 pt-4">
          {confirming ? (
            <>
              <p className="font-semibold">Tout remettre en place&nbsp;?</p>
              <p className="mt-1 text-sm text-ink/75">
                Les feuillets retourneront là où ils étaient cachés et tout ce qui a été ouvert se refermera. Vos souvenirs sauvés ne changent pas.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" onClick={onReset} data-track="3D : recommencer la quête" className="min-h-11 rounded-xl bg-ink px-4 font-semibold text-white hover:bg-ink/85">
                  Oui, recommencer
                </button>
                <button type="button" onClick={() => setConfirming(false)} className="min-h-11 rounded-xl border-2 border-ink px-4 font-semibold hover:bg-surface">
                  Annuler
                </button>
              </div>
            </>
          ) : (
            <button type="button" onClick={() => setConfirming(true)} className="min-h-11 font-semibold text-ink/75 underline underline-offset-4 hover:text-ink">
              Recommencer cette quête depuis le début
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * What the core of the archives says, one line at a time, under the view of the core itself.
 * The visitor sets the pace (E or the button); after the last line, the same key wakes the core.
 * While the memory is being restored nothing is written over the scene.
 */
export function Noyau({
  ref,
  touch,
  restoring,
  onRestore,
  onLeave,
}: {
  ref?: React.Ref<HTMLElement>;
  touch: boolean;
  restoring: boolean;
  onRestore: () => void;
  onLeave: () => void;
}) {
  const [line, setLine] = useState(0);
  const next = useRef<HTMLButtonElement>(null);
  const last = line === CORE_LINES.length - 1;

  function advance() {
    if (restoring) return;
    if (last) onRestore();
    else setLine(line + 1);
  }

  useEffect(() => next.current?.focus(), []);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat) return;
      if (event.key === "Escape") {
        event.preventDefault();
        if (!restoring) onLeave();
      } else if (event.key === "Enter" || event.code === "KeyE") {
        event.preventDefault();
        advance();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  });

  const key = "ml-2 rounded bg-black/15 px-1.5 py-0.5 font-sans text-xs";
  return (
    <section
      ref={ref}
      aria-label="Le Noyau de Mémoire"
      className={`pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center px-5 pb-7 pt-28 text-center ${
        restoring ? "" : "bg-gradient-to-t from-[#03040a]/95 via-[#03040a]/75 to-transparent"
      }`}
    >
      {!restoring && <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[#9fe6ff]">Le Noyau de Mémoire</p>}
      <div role="status" className="mt-3 flex min-h-[5.5rem] max-w-2xl items-center sm:min-h-24">
        {restoring ? (
          <p className="sr-only">Le Noyau se réveille. Le dernier souvenir revient et la salle s’illumine.</p>
        ) : (
          <p key={line} className="font-display text-2xl font-extrabold leading-snug transition duration-700 starting:translate-y-2 starting:opacity-0 sm:text-4xl">
            {CORE_LINES[line]}
          </p>
        )}
      </div>
      {!restoring && (
        <>
          <div className="pointer-events-auto mt-4 flex flex-wrap items-center justify-center gap-3">
            <button
              ref={next}
              type="button"
              onClick={advance}
              data-track={`3D : Noyau, ${last ? "réveiller" : "continuer"}`}
              className="min-h-12 rounded-xl bg-white px-5 font-semibold text-ink hover:bg-white/85"
            >
              {last ? "Réveiller le Noyau" : "Continuer"}
              {!touch && <kbd className={key}>E</kbd>}
            </button>
            <button
              type="button"
              onClick={onLeave}
              data-track="3D : Noyau, reculer"
              className="min-h-12 rounded-xl border-2 border-white/60 px-5 font-semibold hover:bg-white/10"
            >
              Reculer
              {!touch && <kbd className="ml-2 rounded bg-white/15 px-1.5 py-0.5 font-sans text-xs">Échap</kbd>}
            </button>
          </div>
          <p className="mt-3 text-sm text-lavender">
            <span className="sr-only">Phrase </span>
            {line + 1} sur {CORE_LINES.length}
          </p>
        </>
      )}
    </section>
  );
}
