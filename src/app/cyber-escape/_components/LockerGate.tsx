"use client";

// The archive lockers of the north wall: the short access step before the forensics challenge (it is not a
// challenge). Twenty-four numbered lockers, three rows of eight; the admin panel gave the number of the one
// hiding the USB key. The visitor opens them by hand, one at a time: the server says whether the key is
// inside, and every other locker shows one of the archives' file cards (lockers.ts). A wrong locker costs nothing.

import { useEffect, useState } from "react";
import { EVIDENCE_LABEL, type EquipmentState, type EscapeView } from "../_lib/game";
import { send } from "../_lib/client";
import { LOCKERS, LOCKER_COLUMNS, lockerCard, openLocker, openedLockers } from "../_lib/lockers";
import { play } from "../_lib/sound";
import { EquipmentShell, primaryButton } from "./EquipmentShell";
import styles from "./escape.module.css";

const NB = " ";
const NUMBERS = Array.from({ length: LOCKERS }, (_, i) => i + 1);

type Props = { view: EscapeView; state: EquipmentState; onClose: () => void; onKey: () => void; reduced: boolean };

export function LockerGate({ view, state, onClose, onKey }: Props) {
  const found = view.stage.gate;
  const named = Number(view.evidence.find((e) => e.id === "brick")?.value) || null;
  const [openedHere, setOpened] = useState<readonly number[]>(() => openedLockers());
  const [shown, setShown] = useState<number | null>(null);
  const [keyHere, setKeyAt] = useState<number | null>(null);
  // Once the key is out, its locker stands open: here, and in the 3D room (the effect below).
  const keyAt = found && named ? named : keyHere;
  const opened = keyAt !== null && !openedHere.includes(keyAt) ? [...openedHere, keyAt] : openedHere;
  const [busy, setBusy] = useState<number | null>(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (found && named) openLocker(named);
  }, [found, named]);

  async function open(n: number) {
    if (busy !== null) return;
    if (opened.includes(n) || found) {
      // Already open, or the key is already out: the locker opens at once, no need to ask the server.
      if (!opened.includes(n)) play("door");
      openLocker(n);
      setOpened(openedLockers());
      setShown(n);
      setMessage("");
      return;
    }
    setBusy(n);
    play("key");
    const reply = await send<{ empty?: boolean }>("brick", { brick: n });
    setBusy(null);
    if (reply.ok) {
      play("success");
      setKeyAt(n);
    } else if (reply.empty) {
      play("door");
    } else {
      // Refused (the portal not opened yet, too many tries) or no answer: the locker stays shut.
      play("error");
      setMessage(reply.message ?? reply.error ?? "Le casier résiste. Réessayez.");
      return;
    }
    openLocker(n);
    setOpened(openedLockers());
    setShown(n);
    setMessage("");
  }

  const card = shown !== null && shown !== keyAt ? lockerCard(shown) : null;

  return (
    <EquipmentShell
      title="Les casiers des archives"
      host={`mur nord · casiers 1 à ${LOCKERS}`}
      state={state}
      view={view}
      onClose={onClose}
      intro={
        <p className="mt-4 max-w-3xl text-[#9cc4bc]">
          Un pan du vieux mur du musée, garni de casiers d’archives bien rangés et numérotés. Le message de la conservatrice dit dans lequel elle a caché la clé de
          preuve. Ouvrez les casiers à la main&nbsp;: chacun garde une fiche des archives. Ce n’est pas un défi&nbsp;: ouvrir le mauvais casier ne coûte rien.
        </p>
      }
    >
      <div
        role="group"
        aria-label={`Casiers d’archives numérotés de 1 à ${LOCKERS}, en ${LOCKERS / LOCKER_COLUMNS} rangées de ${LOCKER_COLUMNS}`}
        className="grid max-w-3xl grid-cols-4 gap-2 rounded-xl border border-[#1c3a44] bg-[#0b0f14] p-3 sm:grid-cols-8"
      >
        {NUMBERS.map((n) => {
          const isOpen = opened.includes(n);
          const hasKey = n === keyAt;
          return (
            <button
              key={n}
              type="button"
              onClick={() => void open(n)}
              disabled={busy !== null && busy !== n}
              aria-label={`Casier n°${NB}${n}${isOpen ? (hasKey ? `, ouvert${NB}: la clé était dedans` : ", ouvert") : ""}`}
              aria-busy={busy === n}
              className={`${styles.locker} ${isOpen ? styles.lockerOpen : ""} relative h-16 rounded-md bg-[#05080b] text-left disabled:cursor-wait ${shown === n ? "ring-2 ring-[#fbbf24]" : ""}`}
            >
              {/* Inside: a file card, or the sealed key. */}
              <span aria-hidden className="absolute inset-1 flex items-end justify-center rounded-sm bg-[#120d08] pb-1">
                {hasKey ? (
                  <span className="rounded-sm bg-[#2dd4bf] px-1 font-mono text-[10px] font-bold text-[#04110f]">USB</span>
                ) : (
                  <span className="h-7 w-8 -rotate-3 rounded-[2px] bg-[#f3ecd8] shadow" />
                )}
              </span>
              {/* The door: brushed steel, a number plate, a handle. */}
              <span
                aria-hidden
                className={`${styles.lockerDoor} absolute inset-0 flex flex-col items-center justify-center gap-1 rounded-md border border-[#56606e] bg-gradient-to-b from-[#6b7584] to-[#3d4551] shadow-inner`}
              >
                <span className="rounded-sm bg-[#f6f1e3] px-1.5 font-mono text-sm font-bold leading-5 text-[#14172b]">{n}</span>
                <span className="h-1 w-5 rounded-full bg-[#c4c8d0]" />
                <span className="flex gap-0.5">
                  <span className="h-0.5 w-6 bg-[#2c323c]" />
                </span>
              </span>
            </button>
          );
        })}
      </div>

      <div role="status" aria-live="polite" className="mt-4 grid max-w-3xl gap-3">
        {(found || (keyAt !== null && shown === keyAt)) && (
          <div className="rounded-xl border border-[#3ee08f]/60 bg-[#06251a] p-5">
            <p className="font-display text-2xl font-extrabold text-[#3ee08f]">Clé récupérée&nbsp;: {EVIDENCE_LABEL}</p>
            <p className="mt-2">
              {keyAt !== null ? `Dans le casier n°${NB}${keyAt}, une` : "Une"} clé USB sous scellé, étiquetée «{NB}
              {EVIDENCE_LABEL}
              {NB}». Elle s’analyse sur la station isolée forensic-01.
            </p>
            <button type="button" className={`${primaryButton} mt-4`} onClick={onKey}>
              Aller à la station d’analyse
            </button>
          </div>
        )}
        {card && shown !== null ? (
          <article className="rounded-xl border border-[#c9a45c]/60 bg-[#f6f1e3] p-4 text-[#14172b]">
            <p className="font-mono text-xs font-bold uppercase tracking-wide text-[#6b4a1f]">
              Casier n°{NB}
              {shown} · {card.kind === "recit" ? "fiche des archives" : "fiche de sécurité"}
            </p>
            <h3 className="mt-1 font-display text-lg font-extrabold">{card.title}</h3>
            <p className="mt-1">{card.text}</p>
          </article>
        ) : (
          !found &&
          keyAt === null && <p className="text-sm text-[#9cc4bc]">Touchez ou cliquez un casier pour l’ouvrir. Tab puis Entrée au clavier.</p>
        )}
        {message && <p className="font-bold text-[#fbbf24]">{message}</p>}
      </div>
    </EquipmentShell>
  );
}
