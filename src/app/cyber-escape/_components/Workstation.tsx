"use client";

// Web Security, on the supervision workstation SOC-01: a monitor, a power button, a boot sequence and a
// login that types itself (any key skips them), then a desktop with a web browser open on the Archives' internal portal. The flow: a comment in the page's
// source → /escape/robots.txt → the curator's backup folder → notes.txt → the admin login → the panel's
// pinned message, which gives the brick number. The login is judged on the server.

import { useCallback, useEffect, useState } from "react";
import { HOSTS, NIGHT, type EquipmentState, type EscapeView } from "../_lib/game";
import { refresh } from "../_lib/client";
import { play } from "../_lib/sound";
import { EquipmentShell, primaryButton } from "./EquipmentShell";
import { FakeBrowser } from "./FakeBrowser";
import { useReducedMotion } from "./useReducedMotion";
import styles from "./escape.module.css";

/** The boot, then the login, as the screen shows them: `typed` comes a character at a time after `text`. */
const BOOT: { text: string; typed?: string; pause?: number }[] = [
  { text: "MUSEE-BIOS v46.12  (C) 2046  Archives du Musée" },
  { text: "CPU : 16 cœurs @ 4,2 GHz ........................ OK" },
  { text: "Mémoire : 32768 Mo .............................. OK" },
  { text: "Démarrage sécurisé (Secure Boot) ................ ACTIVÉ" },
  { text: "Disque nvme0n1 : chiffré (LUKS2) ................ déverrouillé par TPM" },
  { text: "" },
  { text: "archiviste-os 46.04 LTS — noyau 9.2.0-soc" },
  { text: "[  OK  ] Started Journal de sécurité (auditd)." },
  { text: "[  OK  ] Started Agent Zero Trust (vérification continue)." },
  { text: "[  OK  ] Reached target Network (10.20.46.10/24 via fw-zt-01)." },
  { text: "[ WARN ] srv-memoire-01 : charge anormale, effacements en cours." },
  { text: "" },
  { text: `${HOSTS.soc.name} login: `, typed: "archiviste" },
  { text: "Password: ", typed: "", pause: 450 },
  { text: "Dernière connexion : lun. déc.  3 01:12:40 2046 sur tty1" },
  { text: "[  OK  ] Started Session graphique de archiviste." },
];

/** Once SOC-01 has booted in this tab, it stays on: coming back finds the desktop. */
let bootedThisTab = false;

/** A boot line, its status in colour as systemd prints it. */
function BootLine({ text, caret }: { text: string; caret?: boolean }) {
  const status = /^\[( {2}OK {2}| WARN )\]/.exec(text);
  return (
    <span className="block min-h-6">
      {status ? (
        <>
          [<span className={status[1].includes("OK") ? "text-[#3ee08f]" : "text-[#fbbf24]"}>{status[1]}</span>]{text.slice(status[0].length)}
        </>
      ) : (
        text
      )}
      {caret && (
        <span className={styles.caret} aria-hidden="true">
          ▌
        </span>
      )}
    </span>
  );
}

type Phase = "off" | "boot" | "desktop";

export function Workstation({ view, state, onClose, reduced }: { view: EscapeView; state: EquipmentState; onClose: () => void; reduced: boolean }) {
  const [phase, setPhase] = useState<Phase>(view.stage.web || bootedThisTab ? "desktop" : "off");
  const [step, setStep] = useState({ line: 0, chars: 0 });
  const instant = useReducedMotion() || reduced;

  useEffect(() => {
    if (phase !== "boot") return;
    if (instant || step.line >= BOOT.length) {
      const done = window.setTimeout(
        () => {
          bootedThisTab = true;
          setPhase("desktop");
        },
        instant ? 0 : 500,
      );
      return () => window.clearTimeout(done);
    }
    const line = BOOT[step.line];
    const typing = line.typed !== undefined && step.chars < line.typed.length;
    const next = window.setTimeout(
      () => {
        if (typing || step.line % 3 === 0) play("key");
        setStep(typing ? { line: step.line, chars: step.chars + 1 } : { line: step.line + 1, chars: 0 });
      },
      typing ? 75 : (line.pause ?? 160),
    );
    return () => window.clearTimeout(next);
  }, [phase, step, instant]);

  // Any key skips the boot (Escape still leaves, Tab still moves the focus).
  useEffect(() => {
    if (phase !== "boot") return;
    const skip = (event: KeyboardEvent) => {
      if (["Shift", "Control", "Alt", "Meta", "Escape", "Tab"].includes(event.key)) return;
      setStep({ line: BOOT.length, chars: 0 });
    };
    window.addEventListener("keydown", skip);
    return () => window.removeEventListener("keydown", skip);
  }, [phase]);

  const onPage = useCallback(
    (path: string) => {
      if (path === "/escape/admin" && !view.stage.web) {
        play("success");
        void refresh();
      }
    },
    [view.stage.web],
  );

  return (
    <EquipmentShell title="Poste de supervision SOC-01" host={`${HOSTS.soc.name} · ${HOSTS.soc.ip}`} state={state} challenge="web" view={view} onClose={onClose}>
      <div className="rounded-2xl border-4 border-[#20262f] bg-[#11161d] p-2 shadow-[0_20px_60px_#000] sm:p-3">
        <div className={`${styles.crt} relative min-h-[24rem] overflow-hidden rounded-lg`}>
          {phase === "off" && (
            <div className="flex min-h-[24rem] flex-col items-center justify-center gap-4 p-6 text-center">
              <p className="text-[#9cc4bc]">L’écran est noir. Le voyant de veille clignote.</p>
              <button
                type="button"
                className={primaryButton}
                onClick={() => {
                  play("boot");
                  setStep({ line: 0, chars: 0 });
                  setPhase("boot");
                }}
                autoFocus
              >
                <span aria-hidden="true">⏻</span> Allumer SOC-01
              </button>
            </div>
          )}
          {phase === "boot" && (
            <div className="relative min-h-[24rem]">
              <pre aria-live="polite" aria-busy="true" className="min-h-[24rem] whitespace-pre-wrap p-4 text-sm leading-6 text-[#9cfbe4]">
                {BOOT.slice(0, step.line).map((line, i) => (
                  <BootLine key={i} text={line.text + (line.typed ?? "")} />
                ))}
                <BootLine text={step.line < BOOT.length ? BOOT[step.line].text + (BOOT[step.line].typed ?? "").slice(0, step.chars) : ""} caret />
              </pre>
              <button
                type="button"
                className="absolute right-3 top-3 min-h-11 rounded-md border border-[#3ee08f] bg-[#04080b]/90 px-3 text-sm font-bold text-[#3ee08f] hover:bg-[#3ee08f]/15"
                onClick={() => setStep({ line: BOOT.length, chars: 0 })}
                autoFocus
              >
                Passer <span className="font-normal text-[#9cc4bc]">(une touche)</span>
              </button>
            </div>
          )}
          {phase === "desktop" && (
            <div className="flex min-h-[24rem] flex-col">
              <div className="flex items-center justify-between bg-[#0a1016] px-3 py-1 text-xs text-[#9cc4bc]">
                <span>archiviste@{HOSTS.soc.name} · archiviste-os 46.04</span>
                <span>
                  {NIGHT.date} · réseau via fw-zt-01 · <span className="text-[#3ee08f]">Zero Trust : session vérifiée</span>
                </span>
              </div>
              <div className="flex-1 p-2 sm:p-4">
                <FakeBrowser onPage={onPage} />
              </div>
            </div>
          )}
        </div>
      </div>
      <p className="mt-3 text-sm text-[#9cc4bc]">
        Ce portail existe vraiment sur ce site, dans un coin réservé au jeu&nbsp;: ses pages sont aussi lisibles dans un vrai onglet ou avec <code>curl</code>. Il
        est isolé des données du musée.
      </p>
    </EquipmentShell>
  );
}
