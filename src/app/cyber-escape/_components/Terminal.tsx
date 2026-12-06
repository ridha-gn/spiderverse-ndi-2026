"use client";

// forensic-01's screen: a shell that feels like a pentester's Linux box (the two-line prompt, a block cursor,
// a tmux status bar, output that types itself, Tab, the history and the usual Ctrl keys) over the SIMULATED
// terminal of the server. Every line and every Tab is answered by /api/cyber-escape/terminal; nothing runs
// here. Only clear, history, exit and « cd - » are the page's own. The first time in a tab, sitting down
// powers the screen on and the login types itself; any key skips it.

import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent, type Ref } from "react";
import { DOMAIN, HOSTS, wallClock, type EscapeView } from "../_lib/game";
import { liveElapsed, liveMeter, send, useEscape } from "../_lib/client";
import { play } from "../_lib/sound";
import { CASE, KEEP, TERMINAL_KEY, applyCompletion, columns, deleteWordBefore, numbered, readSaved, searchHistory, tilde, type Line, type Saved } from "../_lib/shell";
import { useReducedMotion } from "./useReducedMotion";
import styles from "./escape.module.css";

const NB = " ";
const HOST = HOSTS.forensic.name;
const USER = "archiviste";
/** Roughly a character of the screen's 13 px monospace, to lay Tab's choices out in columns. */
const CHAR_PX = 7.9;

export type TerminalHandle = {
  /** Writes a command into the line, without running it. */
  fill: (text: string) => void;
  /** Prints lines on the screen (the dock's kernel messages). */
  print: (...lines: Line[]) => void;
  focus: () => void;
};

type Reply = {
  output?: string;
  prompt?: { kind: "password"; command: string; file: string };
  wrong?: boolean;
  cwd?: string;
  candidates?: string[];
};

/** A box around a few rows, for the login banner. */
function box(rows: string[]): string[] {
  const width = Math.max(...rows.map((r) => r.length)) + 4;
  return [`╔${"═".repeat(width)}╗`, ...rows.map((r) => `║  ${r.padEnd(width - 2)}║`), `╚${"═".repeat(width)}╝`];
}

/** The login, as the screen types it: `typed` comes a character at a time after `text`. */
const INTRO: { text: string; typed?: string; kind: Line["kind"]; pause?: number }[] = [
  { text: `archiviste-os 46.04 LTS ${HOST} tty1`, kind: "sys" },
  { text: "", kind: "sys" },
  { text: `${HOST} login: `, typed: USER, kind: "sys" },
  { text: "Password: ", typed: "", kind: "sys", pause: 550 },
  { text: `Dernière connexion${NB}: lun. déc.  3 01:58:12 2046 sur tty1`, kind: "sys" },
  { text: "", kind: "sys" },
  ...box([`${HOST} · station d'analyse`, "hors réseau · scellé n° 0417", DOMAIN]).map((text) => ({ text, kind: "out" as const })),
  { text: "", kind: "out" },
  { text: `Station isolée${NB}: aucune interface réseau, et c'est voulu.`, kind: "out" },
  { text: `Règle d'or${NB}: une preuve se monte en lecture seule.`, kind: "out" },
  { text: "help liste les commandes · man COMMANDE explique · Tab complète.", kind: "out" },
  { text: "", kind: "out" },
];
const introLine = (i: number) => INTRO[i].text + (INTRO[i].typed ?? "");

/** The phone's bar above the keyboard: keys a touch keyboard lacks, and the commands typed most. */
type Chip = { label: string; name: string; key?: "tab" | "up" | "down" | "cancel" | "clear"; text?: string };
const CHIPS: Chip[] = [
  { label: "Tab", name: "Compléter (Tab)", key: "tab" },
  { label: "↑", name: "Commande précédente", key: "up" },
  { label: "↓", name: "Commande suivante", key: "down" },
  { label: "Ctrl+C", name: "Annuler la ligne (Ctrl+C)", key: "cancel" },
  { label: "Ctrl+L", name: "Effacer l'écran (Ctrl+L)", key: "clear" },
  ...["ls -la", "cd ..", "cd ", "cat ", "pwd", "help"].map((text) => ({
    label: text.trim() === text ? text : `${text.trim()}…`,
    name: `Écrire «${NB}${text.trim()}${NB}»`,
    text,
  })),
];

function load(): Saved {
  try {
    return readSaved(window.sessionStorage.getItem(TERMINAL_KEY));
  } catch {
    return readSaved(null);
  }
}

type Props = {
  view: EscapeView;
  /** The key is in the dock: without it, the shell works but /dev/sdb does not exist. */
  plugged: boolean;
  onExit: () => void;
  ref?: Ref<TerminalHandle>;
};

export function Terminal({ view, plugged, onExit, ref }: Props) {
  const reduced = useReducedMotion();
  const [saved] = useState<Saved>(() => (typeof window === "undefined" ? readSaved(null) : load()));
  const [screen, setScreen] = useState<{ lines: Line[]; queue: Line[] }>(() => ({ lines: saved.lines.map((line, i) => ({ ...line, id: i })), queue: [] }));
  const [past, setPast] = useState<string[]>(saved.past);
  const [cwd, setCwd] = useState(saved.cwd);
  const [previous, setPrevious] = useState<string | null>(null);
  const [introSeen, setIntroSeen] = useState(saved.intro);
  const [step, setStep] = useState({ line: 0, chars: 0 });
  const [input, setInput] = useState("");
  const [caret, setCaret] = useState(0);
  const [cursor, setCursor] = useState(-1);
  const [pending, setPending] = useState<{ command: string; file: string } | null>(null);
  const [search, setSearch] = useState<{ query: string; index: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [focused, setFocused] = useState(false);
  const log = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const wantCaret = useRef<number | null>(null);
  /** Every line gets an id, so the screen reader's log only hears the new ones. */
  const nextId = useRef(saved.lines.length);
  /** The text Tab is completing; null once the line has changed or been sent. */
  const completing = useRef<string | null>(null);
  const introDone = useRef(false);
  const [caretTick, setCaretTick] = useState(0);
  const intro = !introSeen;

  const stamp = (lines: Line[]) => lines.map((line) => ({ ...line, id: nextId.current++ }));
  const print = (...more: Line[]) => {
    const stamped = stamp(more);
    setScreen((s) => (reduced ? { lines: [...s.lines, ...s.queue, ...stamped].slice(-KEEP), queue: [] } : { ...s, queue: [...s.queue, ...stamped] }));
  };
  const flush = () => setScreen((s) => (s.queue.length ? { lines: [...s.lines, ...s.queue].slice(-KEEP), queue: [] } : s));
  /** Sets the line and where the caret goes; the hidden field follows even when the text is the same. */
  const setLine = (text: string, at = text.length) => {
    completing.current = null;
    setInput(text);
    setCaret(at);
    wantCaret.current = at;
    setCaretTick((n) => n + 1);
  };
  /** unzip's question is dropped, as Ctrl+C does. */
  const dropPrompt = () => {
    if (!pending) return;
    print({ kind: "sys", text: `[${pending.file}] journal_effaceur.log password: ^C` });
    setPending(null);
  };

  useImperativeHandle(ref, () => ({
    fill: (text) => {
      dropPrompt();
      setSearch(null);
      setLine(text);
      field.current?.focus();
    },
    print,
    focus: () => field.current?.focus(),
  }));

  // Output types itself, a few lines at a time (about a third of a second for a long one).
  useEffect(() => {
    if (!screen.queue.length) return;
    const timer = window.setTimeout(() => {
      setScreen((s) => {
        const batch = Math.max(1, Math.ceil(s.queue.length / 24));
        return { lines: [...s.lines, ...s.queue.slice(0, batch)].slice(-KEEP), queue: s.queue.slice(batch) };
      });
    }, 14);
    return () => window.clearTimeout(timer);
  }, [screen.queue]);

  // The login types itself, once per tab.
  useEffect(() => {
    if (!intro) return;
    const finish = () => {
      if (introDone.current) return;
      introDone.current = true;
      // The login comes first: anything printed meanwhile (the dock's kernel messages) follows it.
      const login = stamp(INTRO.map((_, i) => ({ kind: INTRO[i].kind, text: introLine(i) })));
      setScreen((s) => ({ lines: [...login, ...s.lines, ...s.queue].slice(-KEEP), queue: [] }));
      setIntroSeen(true);
    };
    if (reduced || step.line >= INTRO.length) {
      finish();
      return;
    }
    const line = INTRO[step.line];
    const typing = line.typed !== undefined && step.chars < line.typed.length;
    const delay = typing ? 70 : (line.pause ?? (line.typed !== undefined ? 220 : 75));
    const timer = window.setTimeout(() => setStep(typing ? { line: step.line, chars: step.chars + 1 } : { line: step.line + 1, chars: 0 }), delay);
    return () => window.clearTimeout(timer);
  }, [intro, reduced, step]);

  // Any key skips the login.
  useEffect(() => {
    if (!intro) return;
    const skip = (event: globalThis.KeyboardEvent) => {
      if (["Shift", "Control", "Alt", "Meta", "Escape", "Tab"].includes(event.key)) return;
      setStep({ line: INTRO.length, chars: 0 });
    };
    window.addEventListener("keydown", skip);
    return () => window.removeEventListener("keydown", skip);
  }, [intro]);

  useEffect(() => {
    if (!intro) field.current?.focus();
  }, [intro]);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(TERMINAL_KEY, JSON.stringify({ lines: screen.lines.slice(-KEEP), past, cwd, intro: introSeen } satisfies Saved));
    } catch {
      // The screen is a comfort: without storage it lives in memory.
    }
  }, [screen.lines, past, cwd, introSeen]);

  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight });
  }, [screen, step, input, pending, search]);

  useLayoutEffect(() => {
    if (wantCaret.current === null || !field.current) return;
    field.current.setSelectionRange(wantCaret.current, wantCaret.current);
    wantCaret.current = null;
  }, [input, caretTick]);

  const match = search && search.index >= 0 ? past[search.index] : "";

  async function run(typed: string) {
    const here = cwd;
    print({ kind: "in", text: typed, cwd: here });
    if (!typed.trim()) return;
    setPast((p) => [...p.slice(-49), typed]);
    const words = typed.trim().split(/\s+/);
    if (words[0] === "clear") {
      setScreen({ lines: [], queue: [] });
      return;
    }
    if (words[0] === "history") {
      print({ kind: "out", text: numbered([...past, typed].slice(-50)) });
      return;
    }
    if (words[0] === "exit" || words[0] === "logout") {
      onExit();
      return;
    }
    const goBack = words[0] === "cd" && words[1] === "-" && words.length === 2;
    if (goBack && !previous) {
      print({ kind: "err", text: "cd: OLDPWD non défini" });
      return;
    }
    play("key");
    setBusy(true);
    const reply = await send<Reply>("terminal", { command: goBack ? `cd ${previous}` : typed, cwd: here });
    setBusy(false);
    if (reply.cwd && reply.cwd !== here) {
      setPrevious(here);
      setCwd(reply.cwd);
      if (goBack) print({ kind: "out", text: tilde(reply.cwd) });
    }
    const text = reply.output || reply.error || reply.message || "";
    if (text) print({ kind: reply.wrong || (!reply.ok && !reply.output) ? "err" : "out", text });
    if (reply.prompt) {
      setSearch(null);
      setLine("");
      setPending({ command: reply.prompt.command, file: reply.prompt.file });
    }
  }

  async function answerPassword(password: string) {
    if (!pending) return;
    print({ kind: "sys", text: `[${pending.file}] journal_effaceur.log password:` });
    setBusy(true);
    const reply = await send<Reply>("terminal", { command: pending.command, password, cwd });
    setBusy(false);
    setPending(null);
    print({ kind: reply.wrong ? "err" : "out", text: reply.output || reply.error || reply.message || "" });
    play(reply.wrong ? "error" : "success");
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || intro) return;
    flush();
    const typed = search ? match : input;
    setSearch(null);
    setLine("");
    setCursor(-1);
    if (pending) void answerPassword(typed);
    else void run(typed);
  }

  /** Ctrl+C: the line is dropped (and unzip's question with it), nothing is sent. */
  function cancel() {
    flush();
    if (pending) print({ kind: "sys", text: `[${pending.file}] journal_effaceur.log password: ^C` });
    else print({ kind: "in", text: `${search ? match : input}^C`, cwd });
    setPending(null);
    setSearch(null);
    setLine("");
    setCursor(-1);
  }

  function historyUp() {
    if (!past.length) return;
    const next = cursor < 0 ? past.length - 1 : Math.max(0, cursor - 1);
    setCursor(next);
    setLine(past[next]);
  }

  function historyDown() {
    if (cursor < 0) return;
    const next = cursor + 1;
    if (next >= past.length) {
      setCursor(-1);
      setLine("");
    } else {
      setCursor(next);
      setLine(past[next]);
    }
  }

  async function tab(at: number) {
    if (!input.trim() || busy || pending || completing.current !== null) return;
    const typed = input;
    const before = input.slice(0, at);
    const after = input.slice(at);
    completing.current = typed;
    const reply = await send<Reply>("terminal", { action: "complete", command: before, cwd });
    if (completing.current !== typed) return; // typed over, sent or cleared meanwhile
    completing.current = null;
    const done = applyCompletion(before, reply.candidates ?? []);
    if (done.list) {
      const width = Math.max(20, Math.floor(((log.current?.clientWidth ?? 320) - 24) / CHAR_PX));
      print({ kind: "in", text: typed, cwd }, { kind: "out", text: columns(done.list, width) });
    }
    setLine(done.before + after, done.before.length);
  }

  function onKeys(event: KeyboardEvent<HTMLInputElement>) {
    flush();
    const el = event.currentTarget;
    const at = el.selectionStart ?? input.length;
    if (event.ctrlKey && !event.altKey && !event.metaKey) {
      const key = event.key.toLowerCase();
      if (key === "c") {
        // A selection is copied, as everywhere; otherwise Ctrl+C interrupts.
        if (el.selectionStart !== el.selectionEnd || String(window.getSelection() ?? "")) return;
        event.preventDefault();
        cancel();
        return;
      }
      if (key === "l") {
        event.preventDefault();
        setScreen({ lines: [], queue: [] });
        return;
      }
      if (key === "d" && !input && !pending) {
        event.preventDefault();
        onExit();
        return;
      }
      if (pending) return;
      if (key === "u") {
        event.preventDefault();
        setLine(input.slice(at), 0);
        return;
      }
      if (key === "w") {
        event.preventDefault();
        const cut = deleteWordBefore(input, at);
        setLine(cut.text, cut.caret);
        return;
      }
      if (key === "a" && !search) {
        event.preventDefault();
        setLine(input, 0);
        return;
      }
      if (key === "e" && !search) {
        event.preventDefault();
        setLine(input, input.length);
        return;
      }
      if (key === "r") {
        event.preventDefault();
        if (busy) return;
        if (!search) {
          setSearch({ query: "", index: -1 });
          setLine("");
        } else {
          const older = searchHistory(past, search.query, search.index < 0 ? past.length : search.index);
          if (older >= 0) setSearch({ ...search, index: older });
        }
        return;
      }
      if (key === "g" && search) {
        event.preventDefault();
        setSearch(null);
        setLine("");
        return;
      }
    }
    if (event.altKey && event.key === "Backspace" && !pending && !search) {
      event.preventDefault();
      const cut = deleteWordBefore(input, at);
      setLine(cut.text, cut.caret);
      return;
    }
    if (search) {
      if (event.key === "Escape" || event.key.startsWith("Arrow")) {
        // Leaves the search with the line found, ready to edit; Escape does not leave the station here.
        event.preventDefault();
        event.stopPropagation();
        setSearch(null);
        setLine(match);
      }
      return;
    }
    if (pending) return;
    if (event.key === "Tab" && !event.shiftKey && input.trim()) {
      // On an empty line Tab moves the focus on, as on any page. A held Tab completes once.
      event.preventDefault();
      if (!event.repeat) void tab(at);
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      historyUp();
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      historyDown();
    }
  }

  function onType(value: string, at: number | null) {
    if (search) {
      setInput(value);
      setSearch({ query: value, index: searchHistory(past, value) });
      return;
    }
    completing.current = null;
    setInput(value);
    setCaret(at ?? value.length);
  }

  function pressChip(chip: Chip) {
    if (pending && chip.key !== "cancel" && chip.key !== "clear") return;
    if (chip.key === "tab") void tab(caret);
    else if (chip.key === "up") historyUp();
    else if (chip.key === "down") historyDown();
    else if (chip.key === "cancel") cancel();
    else if (chip.key === "clear") setScreen({ lines: [], queue: [] });
    else if (chip.text) setLine(input.slice(0, caret) + chip.text + input.slice(caret), caret + chip.text.length);
  }

  const typing = intro && !reduced;
  const shownIntro = typing ? INTRO.slice(0, step.line).map((l, i) => ({ kind: l.kind, text: introLine(i) })) : [];
  const partial = typing && step.line < INTRO.length ? INTRO[step.line].text + (INTRO[step.line].typed ?? "").slice(0, step.chars) : null;

  return (
    <div className={`flex h-[26rem] flex-col sm:h-[30rem] ${reduced ? "" : styles.powerOn}`}>
      <div className="relative min-h-0 flex-1">
        <div
          ref={log}
          className="h-full overflow-y-auto p-3 text-[13px] leading-5 text-[#cfe8e3]"
          role="log"
          aria-live="polite"
          aria-busy={screen.queue.length > 0 || intro}
          aria-label="Sortie du terminal"
          onClick={() => {
            if (!String(window.getSelection() ?? "")) field.current?.focus();
          }}
        >
          {screen.lines.map((line, i) => (
            <Row key={line.id ?? `l${i}`} line={line} />
          ))}
          {shownIntro.map((line, i) => (
            <Row key={`intro-${i}`} line={line} />
          ))}
          {partial !== null && (
            <pre className="whitespace-pre-wrap break-words text-[#8fb5ae]">
              {partial}
              <span className={`${styles.cursor}`} aria-hidden="true">
                {" "}
              </span>
            </pre>
          )}
        </div>
        {intro && (
          <button
            type="button"
            className="absolute right-3 top-3 min-h-11 rounded-md border border-[#3ee08f] bg-[#04080b]/90 px-3 text-sm font-bold text-[#3ee08f] hover:bg-[#3ee08f]/15"
            onClick={() => setStep({ line: INTRO.length, chars: 0 })}
            autoFocus
          >
            Passer <span className="font-normal text-[#9cc4bc]">(une touche)</span>
          </button>
        )}
      </div>

      {!intro && (
        <form onSubmit={submit} className={`border-t border-[#1c3a44] px-3 py-2 text-[13px] leading-5 ${styles.promptLine}`}>
          {!pending && !search && (
            <p aria-hidden="true" className="text-[#3ee08f]">
              <PromptHead cwd={cwd} />
            </p>
          )}
          <div className="flex min-h-11 items-start">
            <label htmlFor="terminal" className="shrink-0 whitespace-pre text-[#3ee08f]">
              {pending ? (
                <span className="text-[#cfe8e3]">[{pending.file}] journal_effaceur.log password: </span>
              ) : search ? (
                <span className="text-[#cfe8e3]">(reverse-i-search)`</span>
              ) : (
                <>
                  <span aria-hidden="true">
                    └─<b className="text-[#5c9dff]">$</b>{" "}
                  </span>
                  <span className="sr-only">
                    Commande, dans {tilde(cwd)}
                    {NB}:
                  </span>
                </>
              )}
            </label>
            <div className="relative min-h-11 min-w-0 flex-1">
              <pre aria-hidden="true" className="whitespace-pre-wrap break-all text-[#e6fffb]">
                {pending ? (
                  <Cursor focused={focused} char=" " />
                ) : search ? (
                  <>
                    {search.query}&apos;: {match}
                    <Cursor focused={focused} char=" " />
                  </>
                ) : (
                  <>
                    {input.slice(0, caret)}
                    <Cursor focused={focused} char={input[caret] ?? " "} />
                    {input.slice(caret + 1)}
                  </>
                )}
              </pre>
              <input
                id="terminal"
                ref={field}
                value={input}
                onChange={(e) => onType(e.target.value, e.target.selectionStart)}
                onSelect={(e) => setCaret(e.currentTarget.selectionStart ?? input.length)}
                onKeyDown={onKeys}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                type={pending ? "password" : "text"}
                autoComplete="off"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="send"
                maxLength={200}
                readOnly={busy}
                aria-busy={busy}
                aria-describedby="terminal-aide"
                className="absolute inset-0 h-full w-full cursor-text bg-transparent text-[16px] text-transparent caret-transparent opacity-0"
              />
            </div>
          </div>
          <p id="terminal-aide" className="sr-only">
            Entrée exécute. Tab complète un nom, flèches haut et bas pour l’historique, Ctrl+C annule, Ctrl+L efface l’écran, Ctrl+R cherche dans l’historique.
          </p>
        </form>
      )}

      {!intro && (
        <div role="toolbar" aria-label="Touches du terminal" className={`${styles.chips} gap-1.5 overflow-x-auto border-t border-[#1c3a44] px-2 py-1.5`}>
          {CHIPS.map((chip) => (
            <button
              key={chip.label}
              type="button"
              aria-label={chip.name}
              className="min-h-11 shrink-0 rounded-md border border-[#1c3a44] bg-[#0b141b] px-3 font-mono text-[13px] text-[#9cfbe4] active:bg-[#132030]"
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => pressChip(chip)}
            >
              {chip.label}
            </button>
          ))}
        </div>
      )}

      <StatusBar view={view} cwd={cwd} plugged={plugged} />
    </div>
  );
}

function PromptHead({ cwd }: { cwd: string }) {
  return (
    <>
      ┌──(<b className="text-[#5c9dff]">
        {USER}㉿{HOST}
      </b>
      )-[<b className="text-white">{tilde(cwd)}</b>]
    </>
  );
}

function Row({ line }: { line: Line }) {
  if (line.kind === "in") {
    return (
      <div className="mt-1">
        <p aria-hidden="true" className="text-[#3ee08f]">
          <PromptHead cwd={line.cwd ?? CASE} />
        </p>
        <pre className="whitespace-pre-wrap break-words text-[#e6fffb]">
          <span aria-hidden="true" className="text-[#3ee08f]">
            └─<b className="text-[#5c9dff]">$</b>{" "}
          </span>
          <span className="sr-only">{tilde(line.cwd ?? CASE)}, commande{NB}: </span>
          {line.text}
        </pre>
      </div>
    );
  }
  const colour = line.kind === "err" ? "text-[#ff8a80]" : line.kind === "sys" ? "text-[#8fb5ae]" : "text-[#cfe8e3]";
  return <pre className={`whitespace-pre-wrap break-words ${colour}`}>{line.text}</pre>;
}

function Cursor({ focused, char }: { focused: boolean; char: string }) {
  return <span className={focused ? styles.cursor : styles.cursorIdle}>{char}</span>;
}

/** tmux's bar: the session and window on the left, the folder, the night's clock and the meter on the right. */
function StatusBar({ view, cwd, plugged }: { view: EscapeView; cwd: string; plugged: boolean }) {
  const { at } = useEscape();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const clock = wallClock(liveElapsed(view, at, now)).slice(0, 5);
  const meter = Math.round(liveMeter(view, at, now));
  return (
    <div aria-hidden="true" className="flex items-center justify-between gap-2 bg-[#3ee08f] px-2 text-[12px] leading-6 text-[#04110f]">
      <span className="truncate">
        [{HOST}] 0:zsh*{plugged ? "" : " · dock vide"}
      </span>
      <span className="shrink-0">
        <span className="hidden sm:inline">&quot;{tilde(cwd)}&quot; · </span>
        {clock} · Jauge {meter}
        {NB}%
      </span>
    </div>
  );
}
