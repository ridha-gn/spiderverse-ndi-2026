"use client";

// The exit door's keypad: six digits, the shutdown code read in the firewall's logs. The code is checked on
// the server; a wrong code costs meter. Keys or keyboard (digits, Backspace, Enter).

import { useEffect, useRef, useState } from "react";
import { type EquipmentState, type EscapeView } from "../_lib/game";
import { send } from "../_lib/client";
import { play } from "../_lib/sound";
import { EquipmentShell, button, primaryButton } from "./EquipmentShell";
import styles from "./escape.module.css";

const LENGTH = 6;
const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "⌫", "0", "OK"] as const;

export function ExitDoor({ view, state, onClose }: { view: EscapeView; state: EquipmentState; onClose: () => void }) {
  const [code, setCode] = useState("");
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const locked = state === "locked";
  const typed = useRef(code);
  useEffect(() => {
    typed.current = code;
  }, [code]);

  async function submit(value: string) {
    if (value.length !== LENGTH || locked) return;
    const reply = await send("exit", { code: value });
    if (reply.ok) {
      play("door");
      setStatus({ ok: true, text: "Code accepté. Les verrous de la porte se rétractent." });
    } else {
      play("error");
      setCode("");
      setStatus({ ok: false, text: reply.message ?? reply.error ?? "Code refusé." });
    }
  }

  function press(key: (typeof KEYS)[number]) {
    if (locked) return;
    play("key");
    if (key === "⌫") setCode((c) => c.slice(0, -1));
    else if (key === "OK") void submit(code);
    else setCode((c) => (c.length < LENGTH ? c + key : c));
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement || locked) return;
      if (/^\d$/.test(event.key)) setCode((c) => (c.length < LENGTH ? c + event.key : c));
      if (event.key === "Backspace") setCode((c) => c.slice(0, -1));
      if (event.key === "Enter") {
        event.preventDefault();
        void submit(typed.current);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // submit reads the latest code through the ref.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locked]);

  return (
    <EquipmentShell
      title="Porte de sortie"
      host="porte blindée · contrôle d’accès PA-01"
      state={state}
      view={view}
      onClose={onClose}
      intro={
        <p className="mt-4 max-w-3xl text-[#9cc4bc]">
          {locked
            ? "Le clavier est éteint. Il ne s’allumera qu’une fois le canal de L’Effaceur coupé au pare-feu."
            : "Entrez le code d’arrêt d’urgence à six chiffres. Il s’affiche dans les journaux du pare-feu une fois L’Effaceur bloqué."}
        </p>
      }
    >
      <div className="mx-auto max-w-xs rounded-2xl border-4 border-[#2a2f38] bg-[#161a21] p-4 shadow-[0_20px_60px_#000]">
        <p
          aria-live="polite"
          aria-label={`Code saisi : ${code.length} chiffre${code.length > 1 ? "s" : ""} sur ${LENGTH}`}
          className={`${styles.crt} flex h-14 items-center justify-center rounded-md font-mono text-3xl tracking-[0.4em] text-[#9cfbe4]`}
        >
          {code.padEnd(LENGTH, "·")}
        </p>
        <div className="mt-4 grid grid-cols-3 gap-2" role="group" aria-label="Clavier du code">
          {KEYS.map((key) => (
            <button
              key={key}
              type="button"
              disabled={locked}
              onClick={() => press(key)}
              aria-label={key === "⌫" ? "Effacer un chiffre" : key === "OK" ? "Valider le code" : key}
              className={key === "OK" ? `${primaryButton} text-lg` : `${button} text-lg`}
            >
              {key}
            </button>
          ))}
        </div>
        <p className="mt-3 flex items-center justify-center gap-2 text-xs text-[#9cc4bc]">
          <span aria-hidden="true" className={`${styles.led} ${locked ? "text-[#ff6b5e]" : state === "solved" ? "text-[#3ee08f]" : `text-[#fbbf24] ${styles.blink}`}`} />
          {locked ? "Verrouillé" : state === "solved" ? "Ouverte" : "En attente du code"}
        </p>
      </div>
      {status && (
        <p role="status" className={`mx-auto mt-4 max-w-md rounded-lg p-3 text-center font-bold ${status.ok ? "bg-[#06251a] text-[#3ee08f]" : "bg-[#3a0f0c] text-[#ff8a80]"}`}>
          {status.text}
        </p>
      )}
      {view.wrong > 0 && !status?.ok && <p className="mt-2 text-center text-sm text-[#9cc4bc]">Chaque code faux fait baisser la Jauge de l’Oubli.</p>}
    </EquipmentShell>
  );
}
