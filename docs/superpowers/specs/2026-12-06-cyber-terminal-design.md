# Cyber Escape — a terminal that feels real (design)

Date: 2026-12-06 · Challenge: Cyber Escape (`cyber`) · Branch: `cyber/terminal-shell`

## Why

The security lead wants the game's terminals to feel like a pentester's Linux box (« like I'm using Kali »):
the basic commands work, it is light and easy, and sitting down at the PC is a moment. The challenges stay
exactly as they are; only the terminal experience changes.

## Goals

- A believable shell on forensic-01: `cd`, `ls -la`, `pwd`, `cat`, `tree`, `grep`… on a small fake filesystem.
- The comfort of a real terminal: Tab completion, ↑ ↓ history, Ctrl+C / Ctrl+L / Ctrl+U / Ctrl+W / Ctrl+R.
- A « sitting down » moment: the screen powers on and the login types itself, skippable.
- The same look on SOC-01's boot, with a login before its browser.
- Works at 360 px (a chip bar above the keyboard), with a keyboard only, with a screen reader, with reduced motion.

## Non-goals

- The camera gliding into the 3D laptop (option D2): later, if time allows. No change under `src/app/immersion/`.
- A terminal on the firewall: its web console stays as it is.
- A real shell, pipes, redirections, variables: still refused, as today.

## Anti-goals (a failure even if it works)

- Any value of the mission shown earlier or more easily than today. The new commands read the same files as
  the existing ones; `grep` and `strings` show nothing `cat`, `exiftool` and `binwalk` do not already show.
- Any change to what the server checks: the session key in « Rapport de preuve », the wrong-password cost of
  `unzip`, the dock's states. Existing server tests keep passing unchanged (except the `rm -rf /` message).
- An intro you must sit through: it plays once per tab, and any key or the « Passer » button skips it.
- The Kali name or dragon in the UI (a trademark and a logo): the look only, with our own banner.

## Approaches considered

1. **Extend the server terminal (chosen).** The server stays the only place that knows the files: it gets
   the working folder with each line, answers the new commands, and completes names on Tab. The client
   adds the look, the keyboard, the intro and the commands that are only about the screen (`clear`,
   `history`, `exit`).
2. **Shell in the browser, server only for the evidence.** Snappier, but two copies of the filesystem that
   can drift, and the file names of the case would ship in client code (`bundle.test.ts` guards that).
3. **Real terminal library (xterm.js).** True emulation, but a new dependency of about 300 kB for what a
   `<pre>` and an `<input>` already do; rejected by CLAUDE.md's « light and fast ».

## The design

**Server (`_lib/server/terminal.ts`, `actions.ts`, `api/cyber-escape/terminal/route.ts`)**

- `run(line, ctx, password, cwd)`: `cwd` comes from the client (≤ 200 chars); if it is not a folder of the
  tree it falls back to `~/cas-0417`. `resolve(path, cwd)`. The reply carries the new `cwd`.
- New commands: `cd` (`cd`, `cd ~`, `cd -` handled on the client by sending the previous folder, `cd ..`),
  `pwd`, `tree`, `grep [-i] [-n] [-r] MOTIF FICHIER…` (plain text, « Binary file … matches » on binaries, no
  regex beyond a plain substring), `head`/`tail [-n N]`, `wc`, `strings` (printable runs ≥ 6 from the file's
  bytes), `whoami`, `id`, `hostname`, `uname [-a]`, `date` (the night's clock, `wallClock`), `echo`, `man CMD`
  (a short French page per command), `neofetch` (our own ASCII banner, no logo of anyone else).
- Easter eggs that teach: `ping`, `ssh`, `nmap`, `curl`, `wget`, `apt` → « Network is unreachable » and why
  an analysis station is offline; `rm` → refused, one does not destroy evidence; `vim`/`nano` → the evidence
  is not edited here; `sudo` keeps its answer.
- Before the key is plugged, the shell answers (no `sdb` in `lsblk`, `mount` says the device does not exist)
  instead of « Aucune clé dans le dock » for everything. The `plug` action and its messages are unchanged.
- `binwalk -e` and `unzip` still write into `~/cas-0417` wherever the player stands, and say so when the
  working folder is elsewhere, so the walkthrough, the hints and the « Commandes utiles » stay true.
- `{ action: "complete", line, cwd }` → the candidates for the last word (command names, or the entries of
  the folder it points to). Same rate limit as commands (120 a minute); only on Tab.

**Client (`_components/ForensicStation.tsx` split into a small `_components/Terminal.tsx`)**

- Prompt on two lines: `┌──(archiviste㉿forensic-01)-[~/cas-0417]` / `└─$`, green frame, blue user and host,
  white folder. Block cursor that blinks (steady with reduced motion). Scanlines kept from `.crt`.
- A tmux-like status bar: `[forensic-01] 0:zsh*` · night clock · Jauge. On 360 px, only host and clock.
- Output appears line by line (about 12 ms a line); a key press shows it all at once; instant with
  `prefers-reduced-motion`. The log is `role="log"` with `aria-busy` while it types, so a screen reader reads
  the whole output once.
- Keys: Tab (complete; two Tabs list the choices), ↑ ↓, Ctrl+C (`^C`, cancels the line or unzip's password
  question), Ctrl+L, Ctrl+U, Ctrl+W, Ctrl+R (reverse search in history), Échap still leaves.
- Client-side commands: `clear`, `history`, `exit` (back to the room).
- The intro (« sitting down »): the screen powers on (a CSS line that opens, 300 ms), then
  `forensic-01 login: archiviste`, `Password:` with dots, `Last login…`, the banner and the MOTD, typed.
  Once per tab; « Passer » and any key skip it; instant with reduced motion. Same component on the game page
  and in the 3D museum, so both get it.
- Phones: below `sm`, a scrolling chip bar above the input (Tab, ↑, Ctrl+C, `ls`, `cd ..`, `clear`, and the
  « Commandes utiles »); the side list stays on wider screens.
- State kept in the existing sessionStorage key `cyber-escape-terminal-v2`: lines, history, working folder,
  intro seen (an old array is still read). Its line in `conforme/_lib/legal.ts` is reworded to say so.

**SOC-01 (`_components/Workstation.tsx`)**: the boot log gets the same colours and `[  OK  ]` styling, then a
typed login (`soc-01 login: archiviste`) before the desktop; skippable, once per tab (in memory), instant
with reduced motion.

## Checks

- Unit tests in `server.test.ts` for `cd`/`pwd`/relative paths, `grep`, `strings`, `complete`, the eggs, and
  that the full walkthrough still passes from a different working folder.
- `npm run typecheck`, `lint`, `test`, `build`; a headless look at 360 px and desktop, keyboard only.

## Calls made by the builder (the user said « choose what fits us better »)

All of the above beyond the chosen package (A + B + C + D1 + E + F + G + H): the colours, the timings, the
exact command list, keeping the server as the only filesystem, and leaving D2 out.
