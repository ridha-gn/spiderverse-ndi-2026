"use client";

// Digital Forensics, on the isolated laptop forensic-01 and its USB dock. Once the key « Evidence #0417 » is
// in hand, the station's SIMULATED terminal opens (_components/Terminal.tsx): every line is sent to the
// server, which answers from a whitelist of commands computed on the real evidence file. Never a shell,
// never eval. The key goes into the dock with the button above the screen. The challenge is solved when The
// Eraser's session key, read in its own log, is reported.

import { useRef, useState, type FormEvent } from "react";
import { EVIDENCE_LABEL, HOSTS, type EquipmentState, type EscapeView } from "../_lib/game";
import { send } from "../_lib/client";
import { play } from "../_lib/sound";
import { EquipmentShell, button, field, primaryButton } from "./EquipmentShell";
import { Terminal, type TerminalHandle } from "./Terminal";
import styles from "./escape.module.css";

const NB = "\u00a0";

/** The commands of an analysis, in order: a click writes one into the terminal, never runs it. */
const USEFUL = [
  "lsblk",
  "mount -o ro /dev/sdb1 /mnt/usb",
  "ls /mnt/usb",
  "exiftool /mnt/usb/photo.png",
  "binwalk -e /mnt/usb/photo.png",
  "ls _photo.png.extracted",
  "unzip -P ",
  "cat journal_effaceur.log",
] as const;

export function ForensicStation({ view, state, onClose, onWall }: { view: EscapeView; state: EquipmentState; onClose: () => void; onWall: () => void }) {
  const [key, setKey] = useState("");
  const [verdict, setVerdict] = useState("");
  const terminal = useRef<TerminalHandle>(null);

  async function plugIn() {
    play("plug");
    const reply = await send<{ output?: string }>("terminal", { action: "plug" });
    if (reply.ok) {
      const kernel = (reply.output ?? "").split("\n").filter(Boolean);
      terminal.current?.print(...kernel.map((text) => ({ kind: "sys" as const, text })), { kind: "out", text: `Clé de preuve détectée sur /dev/sdb. Première commande${NB}: lsblk` });
    }
    terminal.current?.focus();
  }

  async function report(event: FormEvent) {
    event.preventDefault();
    const reply = await send("evidence", { sessionKey: key });
    if (reply.ok) {
      play("success");
      setVerdict("");
    } else {
      play("error");
      setVerdict(reply.message ?? reply.error ?? "Refusé.");
    }
  }

  const dock = view.dock;

  return (
    <EquipmentShell title="Station d’analyse forensic-01" host={`${HOSTS.forensic.name} · hors réseau`} state={state} challenge="forensics" view={view} onClose={onClose}>
      <div className="grid gap-4 lg:grid-cols-[1fr_17rem]">
        <div className="min-w-0 self-start rounded-2xl border-4 border-[#2a2f38] bg-[#161a21] p-2 shadow-[0_20px_60px_#000]">
          <div className={`${styles.crt} overflow-clip rounded-lg`}>
            {!view.stage.gate ? (
              <div className="flex min-h-[22rem] flex-col items-center justify-center gap-4 p-6 text-center">
                <p className="text-[#9cc4bc]">forensic-01 attend une preuve. Le dock USB est vide.</p>
                <p>La clé de preuve est encore dans un casier des archives.</p>
                <button type="button" className={button} onClick={onWall}>
                  Aller aux casiers des archives
                </button>
              </div>
            ) : (
              <>
                {!dock.plugged && (
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1c3a44] bg-[#0b141b] p-2 text-sm">
                    <p className="text-[#9cc4bc]">Dock USB vide.</p>
                    <button type="button" className={primaryButton} onClick={() => void plugIn()}>
                      Brancher la clé {EVIDENCE_LABEL}
                    </button>
                  </div>
                )}
                <Terminal ref={terminal} view={view} plugged={dock.plugged} onExit={onClose} />
              </>
            )}
          </div>
        </div>

        <aside className="space-y-4">
          <section className="rounded-xl border border-[#1c3a44] bg-[#0b141b] p-3 text-sm">
            <h3 className="font-bold text-[#2dd4bf]">Dock USB</h3>
            <ul className="mt-2 space-y-1 text-[#cdeee8]">
              <li>Clé{NB}: {dock.plugged ? "branchée (sdb)" : view.stage.gate ? "en main" : "absente"}</li>
              <li>
                Montage{NB}:{" "}
                {dock.mounted === "ro" ? <span className="text-[#3ee08f]">lecture seule</span> : dock.mounted === "rw" ? <span className="text-[#fbbf24]">lecture-écriture ⚠</span> : "non montée"}
              </li>
            </ul>
            {view.stage.gate && (
              <a href="/api/cyber-escape/evidence/photo.png" download className="mt-3 inline-block text-[#5eead4] underline underline-offset-2">
                Télécharger photo.png pour vos propres outils
              </a>
            )}
          </section>
          {dock.plugged && (
            <section className="rounded-xl border border-[#1c3a44] bg-[#0b141b] p-3 text-sm" aria-labelledby="commandes-utiles">
              <h3 id="commandes-utiles" className="font-bold text-[#2dd4bf]">
                Commandes utiles
              </h3>
              <p className="mt-1 text-[#9cc4bc]">Un clic écrit la commande dans le terminal{NB}; complétez-la si besoin (Tab aide), puis Entrée.</p>
              <ul className="mt-2 space-y-1">
                {USEFUL.map((command) => (
                  <li key={command}>
                    <button
                      type="button"
                      className="w-full rounded-md px-2 py-1 text-left font-mono text-[12px] text-[#9cfbe4] hover:bg-[#132030] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#5eead4]"
                      onClick={() => terminal.current?.fill(command)}
                    >
                      {command}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <form onSubmit={(e) => void report(e)} className="rounded-xl border border-[#1c3a44] bg-[#0b141b] p-3">
            <h3 className="font-bold text-[#2dd4bf]">Rapport de preuve</h3>
            <label htmlFor="cle-session" className="mt-2 block text-sm">
              Clé de session de L’Effaceur
            </label>
            <input id="cle-session" value={key} onChange={(e) => setKey(e.target.value.slice(0, 40))} placeholder="SK-…" className={`${field} mt-1`} disabled={view.stage.forensics} spellCheck={false} />
            <button type="submit" className={`${primaryButton} mt-2 w-full`} disabled={view.stage.forensics || !key.trim()}>
              Verser au dossier
            </button>
            <p role="status" className="mt-2 min-h-5 text-sm font-bold text-[#ff8a80]">
              {verdict}
            </p>
          </form>
        </aside>
      </div>
    </EquipmentShell>
  );
}
