# Cyber Escape terminal Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** forensic-01's simulated terminal feels like a real pentest shell (prompt, `cd`, completion, intro), SOC-01 boots with a login, and nothing the challenges check changes.

**Architecture:** the server terminal (`_lib/server/terminal.ts`) stays the only filesystem; it now takes a working folder per line and answers completion. A new client component `_components/Terminal.tsx` draws the shell (prompt, typed output, keys, chips, intro); `ForensicStation.tsx` hosts it.

**Tech Stack:** Next.js App Router, React, TypeScript strict, Tailwind, Vitest. No new dependency.

**Spec:** `docs/superpowers/specs/2026-12-06-cyber-terminal-design.md`

## Global Constraints

- French UI with accents, « guillemets », NBSP (` `) before `; : ! ?`; code and commits in English; LF endings.
- Commits labelled `cyber` (`feat(cyber): …`), ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- No answer value in the repo, no new value reachable earlier than today; `bundle.test.ts` must keep passing.
- Server checks unchanged: `evidenceAnswer`, `unzip` wrong-password cost, `plug`, dock transitions.
- Keyboard usable, contrast ≥ 4.5:1, `prefers-reduced-motion` respected, works at 360 px.
- Storage: only `cyber-escape-terminal-v2` (sessionStorage), its `legal.ts` line reworded.
- Never run `npm run escape:solutions`.

## Review Focus

- A `cwd` sent by a tampered client (`../../etc`, 5 000 chars, not a folder) → falls back to `~/cas-0417`, never throws.
- The full walkthrough typed from another folder (`cd /mnt/usb` then absolute paths) → still solves; extraction lands in `~/cas-0417`.
- Ctrl+C during unzip's password question → cancels it, no request sent, no meter cost.
- Old sessionStorage (a bare array of lines) → still loads.
- Tab on an empty line, or on a word with no match → nothing breaks, no request for an empty word.

---

### Task 1: Server shell — working folder, new commands, completion

**Files:**
- Modify: `src/app/cyber-escape/_lib/server/terminal.ts`, `src/app/cyber-escape/_lib/server/actions.ts`
- Test: `src/app/cyber-escape/_lib/server/server.test.ts`

**Interfaces:**
- Produces: `resolve(path: string, cwd?: string): string`; `run(line, ctx, password?, cwd?): TerminalResult` with `TerminalResult.cwd: string`; `complete(line: string, ctx: Context, cwd?: string): string[]`; `actions.terminal(state, now, p, evidence, line, password?, cwd?)` returns `cwd`; `actions.completeLine(state, now, p, evidence, line, cwd?) => Outcome<{ candidates: string[] }>`.

- [ ] **Step 1: Failing tests** — `describe("the shell")`:
  - `cd /mnt` then `pwd` (with returned cwd) → `/mnt`; `cd ..` from CASE → `/home/archiviste`; `cd nowhere` → contains `Aucun fichier ou dossier`, cwd unchanged; `cd /mnt/usb/LISEZMOI.txt` → `N'est pas un dossier`.
  - cwd `"../../../etc"` or `"x".repeat(500)` → treated as CASE.
  - `whoami` → `archiviste`; `hostname` → `forensic-01`; `uname -a` contains `Linux forensic-01`.
  - `grep -i procédure PROCEDURE.txt` contains `PROCÉDURE`; `grep x /mnt/usb/photo.png` (mounted) → `correspond` / binary message.
  - `tree ~` contains `cas-0417` and `PROCEDURE.txt`.
  - `head -n 2 PROCEDURE.txt` has 2 lines.
  - `ping 10.20.46.1`, `ssh`, `nmap` → `Network is unreachable`; `rm -rf /` → contains `preuve` and does not run anything.
  - before plug: `pwd` → CASE, `lsblk` lacks `sdb`.
  - `complete("ls /mnt/u", …)` → `["/mnt/usb/"]`; `complete("ex", …)` → contains `exiftool`; `complete("", …)` → `[]`.
  - walkthrough from cwd `/mnt/usb` with absolute paths still unzips into CASE.
  - update existing `rm -rf /` expectation.
- [ ] **Step 2:** `npx vitest run src/app/cyber-escape/_lib/server` → FAIL.
- [ ] **Step 3:** implement. `safeCwd(cwd)` = resolve(cwd ?? CASE, CASE) if it is a dir of the tree and length ≤ 200, else CASE. `run` no longer refuses before plug. New commands: cd, pwd, tree, grep, head, tail, wc, strings, whoami, id, hostname, uname, date (needs `elapsed` in ctx → `wallClock`), echo, man, neofetch, eggs. `binwalk -e`/`unzip` add a note `(dossier de travail : ~/cas-0417)` when cwd ≠ CASE.
- [ ] **Step 4:** tests pass.
- [ ] **Step 5:** commit `feat(cyber): a working folder and the basic shell commands at forensic-01`.

### Task 2: Route — cwd and completion

**Files:** Modify `src/app/api/cyber-escape/terminal/route.ts`.

- [ ] Accept `cwd` (`text(data.cwd, 200)`), pass it; reply `{ output, prompt, wrong, cwd }`. `action: "complete"` → `{ candidates }`. Plug unchanged. Typecheck; commit with Task 1 if small.

### Task 3: Client terminal

**Files:** Create `src/app/cyber-escape/_components/Terminal.tsx`; Modify `ForensicStation.tsx`, `escape.module.css`.

**Interfaces:** `Terminal({ plugged, onPlug?, view, reduced, onExit, fill?: (cmd) => void })`; storage shape `{ lines: Line[]; past: string[]; cwd: string; intro: boolean }`.

- [ ] Prompt two lines; display `~` for `/home/archiviste`. Block cursor via CSS (`.cursor`, blinking, steady under reduced motion). Status bar (`[forensic-01] 0:zsh*`, `wallClock(liveElapsed)`, `Jauge N %`).
- [ ] Typed reveal ~12 ms/line, any key flushes; reduced motion instant; `aria-busy` while typing.
- [ ] Keys: Tab / double Tab, ↑ ↓, Ctrl+C/L/U/W/R. Client commands `clear`, `history`, `exit`, `cd -`.
- [ ] Intro once per tab: CRT power-on, typed login, banner, MOTD; « Passer » + any key.
- [ ] Chips below `sm`.
- [ ] ForensicStation: keep dock, « Commandes utiles », report form; the terminal is shown once the gate is open (plugged or not) and the plug button stays.
- [ ] Commit `feat(cyber): a terminal that feels real at forensic-01`.

### Task 4: SOC-01 login

**Files:** Modify `Workstation.tsx`.
- [ ] Coloured `[  OK  ]`/`[ WARN ]`, then typed `soc-01 login: archiviste` + `Password:` dots + `Last login`, then desktop. Skippable (button + any key). Commit `feat(cyber): SOC-01 boots to a login`.

### Task 5: Docs and declaration

- [ ] `legal.ts` line for `cyber-escape-terminal-v2` reworded; README and spec list the new commands. Commit `docs(cyber): …`.

### Task 6: Verify

- [ ] `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` all pass.
- [ ] Headless check at 360 px and desktop on a free port (not 3131, 9333, 9444, 9555): intro, `cd`, Tab, Ctrl+C, the walkthrough start.
- [ ] Whole-branch review by a fresh reviewer; push `HEAD:refs/heads/cyber/terminal-shell`; open PR; ask before merging.
