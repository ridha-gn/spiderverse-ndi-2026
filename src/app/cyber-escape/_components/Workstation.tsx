"use client";

// Web Security, on the supervision workstation SOC-01: a monitor, a power button, a boot sequence, then a
// desktop with a web browser open on the Archives' internal portal. The flow: a comment in the page's
// source → /escape/robots.txt → the curator's backup folder → notes.txt → the admin login → the panel's
// pinned message, which gives the brick number. The login is judged on the server.

import { useCallback, useEffect, useState } from "react";
import { HOSTS, NIGHT, type EquipmentState, type EscapeView } from "../_lib/game";
import { refresh } from "../_lib/client";
import { play } from "../_lib/sound";
import { EquipmentShell, primaryButton } from "./EquipmentShell";
import { FakeBrowser } from "./FakeBrowser";
import styles from "./escape.module.css";

const BOOT = [
  "MUSEE-BIOS v46.12  (C) 2046  Archives du Musée",
  "CPU\u00a0: 16 cœurs @ 4,2 GHz ........................ OK",
  "Mémoire\u00a0: 32768 Mo .............................. OK",
  "Démarrage sécurisé (Secure Boot) ................ ACTIVÉ",
  "Disque nvme0n1\u00a0: chiffré (LUKS2) ................ déverrouillé par TPM",
  "",
  "archiviste-os 46.04 LTS — noyau 9.2.0-soc",
  "[  OK  ] Started Journal de sécurité (auditd).",
  "[  OK  ] Started Agent Zero Trust (vérification continue).",
  "[  OK  ] Reached target Network (10.20.46.10/24 via fw-zt-01).",
  "[ WARN ] srv-memoire-01\u00a0: charge anormale, effacements en cours.",
  "[  OK  ] Started Session graphique de archiviste.",
];

type Phase = "off" | "boot" | "desktop";

export function Workstation({ view, state, onClose, reduced }: { view: EscapeView; state: EquipmentState; onClose: () => void; reduced: boolean }) {
  const [phase, setPhase] = useState<Phase>(view.stage.web ? "desktop" : "off");
  const [lines, setLines] = useState(0);

  useEffect(() => {
    if (phase !== "boot") return;
    if (lines >= BOOT.length) {
      const done = window.setTimeout(() => setPhase("desktop"), reduced ? 0 : 500);
      return () => window.clearTimeout(done);
    }
    const next = window.setTimeout(() => {
      setLines((n) => n + 1);
      if (lines % 3 === 0) play("key");
    }, reduced ? 0 : 160);
    return () => window.clearTimeout(next);
  }, [phase, lines, reduced]);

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
                  setLines(0);
                  setPhase("boot");
                }}
                autoFocus
              >
                <span aria-hidden="true">⏻</span> Allumer SOC-01
              </button>
            </div>
          )}
          {phase === "boot" && (
            <pre aria-live="polite" className="min-h-[24rem] whitespace-pre-wrap p-4 text-sm leading-6 text-[#9cfbe4]">
              {BOOT.slice(0, lines).join("\n")}
              <span className={styles.caret} aria-hidden="true">
                ▌
              </span>
            </pre>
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
