"use client";

// Digital Forensics, on the isolated laptop forensic-01 and its USB dock. The key « Evidence #0417 » goes
// into the dock, and a SIMULATED terminal opens: every line is sent to the server, which answers from a
// whitelist of commands (lsblk, mount, ls, cat, file, exiftool, binwalk, unzip) computed on the real
// evidence file. Never a shell, never eval. The challenge is solved when The Eraser's session key, read in
// its own log, is reported.

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { EVIDENCE_LABEL, HOSTS, type EquipmentState, type EscapeView } from "../_lib/game";
import { send } from "../_lib/client";
import { play } from "../_lib/sound";
import { EquipmentShell, button, field, primaryButton } from "./EquipmentShell";
import styles from "./escape.module.css";

const NB = " ";
const PROMPT = `archiviste@${HOSTS.forensic.name}:~/cas-0417$`;
const HISTORY_KEY = "cyber-escape-terminal-v2";
const WELCOME = `forensic-01 — station d'analyse isolée (aucune interface réseau)
Tapez help pour la liste des commandes autorisées.`;

type Line = { kind: "in" | "out" | "err"; text: string };
type Pending = { command: string; file: string } | null;

type TerminalReply = { output?: string; prompt?: { kind: "password"; command: string; file: string }; wrong?: boolean };

function savedLines(): Line[] {
  try {
    const raw = window.sessionStorage.getItem(HISTORY_KEY);
    const parsed = raw ? (JSON.parse(raw) as Line[]) : null;
    return Array.isArray(parsed) ? parsed.slice(-300) : [];
  } catch {
    return [];
  }
}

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
  const [lines, setLines] = useState<Line[]>(() => (typeof window === "undefined" ? [] : savedLines()));
  const [input, setInput] = useState("");
  const [pending, setPending] = useState<Pending>(null);
  const [busy, setBusy] = useState(false);
  const [past, setPast] = useState<string[]>([]);
  const [cursor, setCursor] = useState(-1);
  const [key, setKey] = useState("");
  const [verdict, setVerdict] = useState("");
  const screen = useRef<HTMLDivElement>(null);
  const field_ = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(HISTORY_KEY, JSON.stringify(lines.slice(-300)));
    } catch {
      // History is a comfort: without storage it lives in memory.
    }
    screen.current?.scrollTo({ top: screen.current.scrollHeight });
  }, [lines]);

  const print = (...more: Line[]) => setLines((all) => [...all, ...more]);

  async function plugIn() {
    play("plug");
    const reply = await send<TerminalReply>("terminal", { action: "plug" });
    if (reply.ok) print({ kind: "out", text: WELCOME }, ...(reply.output ? [{ kind: "out" as const, text: reply.output }] : []));
    window.setTimeout(() => field_.current?.focus(), 50);
  }

  async function run(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const typed = input;
    setInput("");
    setCursor(-1);
    if (pending) {
      print({ kind: "in", text: `[${pending.file}] journal_effaceur.log password: ${"•".repeat(Math.min(typed.length, 12))}` });
      setBusy(true);
      const reply = await send<TerminalReply>("terminal", { command: pending.command, password: typed });
      setBusy(false);
      setPending(null);
      print({ kind: reply.wrong ? "err" : "out", text: reply.output ?? reply.error ?? "" });
      play(reply.wrong ? "error" : "success");
      return;
    }
    if (!typed.trim()) {
      print({ kind: "in", text: "" });
      return;
    }
    setPast((p) => [...p.slice(-50), typed]);
    if (typed.trim() === "clear") {
      setLines([]);
      return;
    }
    print({ kind: "in", text: typed });
    play("key");
    setBusy(true);
    const reply = await send<TerminalReply>("terminal", { command: typed });
    setBusy(false);
    if (reply.output) print({ kind: reply.wrong ? "err" : "out", text: reply.output });
    else if (reply.error || reply.message) print({ kind: "err", text: reply.error ?? reply.message ?? "" });
    if (reply.prompt) setPending({ command: reply.prompt.command, file: reply.prompt.file });
  }

  function onKeys(event: KeyboardEvent<HTMLInputElement>) {
    if (pending) return;
    if (event.key === "ArrowUp" && past.length) {
      event.preventDefault();
      const next = cursor < 0 ? past.length - 1 : Math.max(0, cursor - 1);
      setCursor(next);
      setInput(past[next]);
    }
    if (event.key === "ArrowDown" && cursor >= 0) {
      event.preventDefault();
      const next = cursor + 1;
      if (next >= past.length) {
        setCursor(-1);
        setInput("");
      } else {
        setCursor(next);
        setInput(past[next]);
      }
    }
    if (event.key === "l" && event.ctrlKey) {
      event.preventDefault();
      setLines([]);
    }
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
        <div className="rounded-2xl border-4 border-[#2a2f38] bg-[#161a21] p-2 shadow-[0_20px_60px_#000]">
          <div className={`${styles.crt} rounded-lg`}>
            {!dock.plugged ? (
              <div className="flex min-h-[22rem] flex-col items-center justify-center gap-4 p-6 text-center">
                <p className="text-[#9cc4bc]">forensic-01 attend une preuve. Le dock USB est vide.</p>
                {view.stage.gate ? (
                  <button type="button" className={primaryButton} onClick={() => void plugIn()} autoFocus>
                    Brancher la clé {EVIDENCE_LABEL} dans le dock
                  </button>
                ) : (
                  <>
                    <p>La clé de preuve est encore derrière une brique du mur de l’Oubli.</p>
                    <button type="button" className={button} onClick={onWall}>
                      Aller au mur de briques
                    </button>
                  </>
                )}
              </div>
            ) : (
              <div className="flex h-[26rem] flex-col sm:h-[30rem]" onClick={() => field_.current?.focus()}>
                <div ref={screen} className="flex-1 overflow-y-auto p-3 text-[13px] leading-5" role="log" aria-live="polite" aria-label="Sortie du terminal">
                  {lines.map((line, i) => (
                    <pre key={i} className={`whitespace-pre-wrap break-words ${line.kind === "err" ? "text-[#ff8a80]" : line.kind === "in" ? "text-[#e6fffb]" : "text-[#9cfbe4]"}`}>
                      {line.kind === "in" ? (
                        <>
                          <span className="text-[#3ee08f]">{PROMPT}</span> {line.text}
                        </>
                      ) : (
                        line.text
                      )}
                    </pre>
                  ))}
                </div>
                <form onSubmit={(e) => void run(e)} className="flex items-center gap-2 border-t border-[#1c3a44] p-2">
                  <label htmlFor="terminal" className="shrink-0 text-[13px] text-[#3ee08f]">
                    {pending ? `[${pending.file}] password:` : PROMPT}
                  </label>
                  <input
                    id="terminal"
                    ref={field_}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={onKeys}
                    type={pending ? "password" : "text"}
                    autoComplete="off"
                    autoCapitalize="off"
                    spellCheck={false}
                    maxLength={200}
                    readOnly={busy}
                    aria-busy={busy}
                    autoFocus
                    className="min-h-11 min-w-0 flex-1 bg-transparent font-mono text-[13px] text-[#e6fffb] outline-none"
                  />
                </form>
              </div>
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
              <p className="mt-1 text-[#9cc4bc]">Un clic écrit la commande dans le terminal{NB}; complétez-la si besoin, puis Entrée.</p>
              <ul className="mt-2 space-y-1">
                {USEFUL.map((command) => (
                  <li key={command}>
                    <button
                      type="button"
                      className="w-full rounded-md px-2 py-1 text-left font-mono text-[12px] text-[#9cfbe4] hover:bg-[#132030] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#5eead4]"
                      onClick={() => {
                        setInput(command);
                        field_.current?.focus();
                      }}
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
