# Challenge « Cyber Escape Challenge » — L’Effaceur

Spec: `docs/CYBER_ESCAPE_SPEC.md` · Addresses: https://spiderverse-ndi.xyz/salles/cyber-escape (the museum's
room) and https://cyber-escape.spiderverse-ndi.xyz (the challenge's own subdomain, `/mission` plays the same room)

The Eraser (« L’Effaceur »), a rogue AI, is erasing the museum's memories. The player, the Archivist, is locked
in the security room and has to find the shutdown code, type it at the exit door, and save the 11th memory,
« L’Archive inviolable » (2043, imagined), with the badge « Archiviste certifié » (11 souvenirs sur 11).
Exactly three challenges, one equipment each: **Web Security**, **Digital Forensics**, **Network Security**.
Everything is simulated: the game attacks nothing and adds no real weakness to the site.

## Rules

- **Oblivion Meter** (« Jauge de l’Oubli »): 100 % → 0 % in 40 minutes, −1 % per wrong answer (a wrong
  password, a wrong session key, a museum service blocked, a wrong code). Below 50 % texts blur, below 20 %
  glitches and the red alarm; at 0 % the night is lost and starts again. A no-timer mode freezes it.
- **Hints:** three per challenge, free, from the vaguest to every step (without the values), sent by the server only when asked for.
- **Objective** (one sentence for the step in progress) and **Preuves trouvées** (the values earned so far, from the server) in the header, every view and the museum's panel.
- **Score** (computed by the server): seconds left (0 without the timer) + 300 per challenge solved.
- **The room:** 20 m × 14 m, walkable, every object usable (the decoration says a line or a tip, `_lib/decor.ts`); the same room in the 3D museum.
- Each challenge opens the next; the archive lockers between the first two are a step, not a challenge, and costs nothing.

## Solutions

The steps are below. The **values** (the curator's password, the locker, the ZIP password, The Eraser's
address and session key, the shutdown code) are not written anywhere in this public repository: the server
derives them from its secret key. Whoever holds the key prints them with:

```bash
npm run escape:solutions   # development values; with the production secret loaded, the live ones. Never commit or paste the output.
```

1. **Web Security — SOC-01 workstation.** Press the power button: a boot sequence, then a browser on the
   Archives' portal (`/escape`). « Code source » (Ctrl+U) shows an HTML comment about the robots →
   `/escape/robots.txt` disallows `/escape/archives-admin/` and `/escape/sauvegarde-conservateur/` →
   the backup folder lists `notes.txt`, with the curator's login (`c.verdier`) and her weak, on-theme
   password → log in at `/escape/archives-admin` → the admin panel's pinned message gives the locker number.
   *Lesson: robots.txt is not protection; never expose credentials.*
2. **The archive lockers (not a challenge).** On the north wall, 24 numbered archive lockers (`_lib/lockers.ts`):
   open that locker by hand (a click, a tap or the keyboard) → the USB key « Evidence #0417 ». Every other locker
   holds a file card (a page of the night's story or a security habit) and costs nothing. The server check is the
   same as before (`/api/cyber-escape/brick`).
3. **Digital Forensics — forensic station.** Plug the key into the dock → a simulated terminal:
   `lsblk`, `mount -o ro /dev/sdb1 /mnt/usb`, `ls /mnt/usb`, `exiftool /mnt/usb/photo.png` (the description:
   the key is « what c.verdier types every morning, read in a mirror », her password reversed),
   `binwalk /mnt/usb/photo.png` (a ZIP after the PNG's end), `binwalk -e …`, `unzip` the extracted `.zip`
   with the reversed password, `cat journal_effaceur.log` → The Eraser's IP and its session key. Report
   the session key in « Rapport de preuve ». The real `photo.png` can be downloaded and opened with the real tools.
   *Lesson: analyse evidence read-only on an isolated machine; files can hide files; check metadata.*
4. **Network Security — server rack and firewall.** Open fw-zt-01's console: in « Connexions »,
   srv-memoire-01 sends gigabytes to port 8443 of the address from the log (another address in the same
   range is a decoy, and blocking a museum service costs meter). Block it → « Journaux » shows the shutdown code.
   *Lesson: Zero Trust — never trust, always verify; block from evidence, not from a hunch.*
5. **Exit door.** Type the six digits on the keypad → victory: the 11th memory, the badge, the score, the three lessons.

The judges' guide (`/jury/cyber-escape`) has the same steps in French, and a shortcut
(`/mission?parcours=jury`) that opens the three challenges without a score; the code is then read in the firewall's logs.

## Security (the game's own)

- Answers checked in route handlers (`src/app/api/cyber-escape/`, `src/app/escape/`), in constant time;
  no answer, unasked hint or « solved » flag in client code (`_lib/bundle.test.ts` fails otherwise).
- Values derived with HMAC-SHA256 from `ESCAPE_SECRET` (≥ 16 characters), else from `DATABASE_URL` (HKDF),
  else a development key outside production. In production with neither, the game answers 503.
- The game state is a signed cookie: HMAC-SHA256, HttpOnly, SameSite=Strict, `__Host-` and Secure in production.
  The player's preferences (sound, text mode, notebook) are in `localStorage`, for comfort only.
- Moves must come from the site (Origin / Sec-Fetch-Site), as JSON ≤ 600 bytes; rate limits per address:
  30 answers, 120 terminal commands, 240 reads per minute.
- The terminal is a whitelist over a virtual filesystem: no shell, no eval, shell operators refused. The working folder
  the page sends with each line is checked against the station's folders (else `~/cas-0417`).
- The fake portal is real routes under `/escape/` (readable with curl; `src/proxy.ts` leaves them alone),
  isolated from the museum's data. The in-game browser only opens `/escape` paths and renders their HTML
  through a whitelist, never with `innerHTML`.
- `photo.png` and its ZIP are built at build time (`npm run build` → `prebuild` → `.escape/`, git-ignored);
  without that folder the server builds them in memory.

## The terminals

- **forensic-01** feels like a pentester's Linux box: a two-line prompt `┌──(archiviste㉿forensic-01)-[~/cas-0417]`,
  a blinking block cursor, a tmux-like status bar (night clock, meter), output that types itself (any key shows it all;
  instant with reduced motion). The first time in a tab, the screen powers on and the login types itself (« Passer »
  or any key skips it).
  - Commands: the analysis tools (lsblk, mount, ls, cat, file, exiftool, binwalk, unzip) and the everyday ones (cd, pwd,
    tree, grep, head, tail, less, wc, strings, whoami, id, hostname, uname, date, echo, man, neofetch, help); clear,
    history, exit and `cd -` are the page's own. ping, ssh, nmap, rm, vim… answer with the lesson they illustrate.
  - Keys: Tab completes (on an empty line it moves the focus, as anywhere), ↑ ↓, Ctrl+C, Ctrl+L, Ctrl+U,
    Alt+Backspace (Ctrl+W where the browser lets it through), Ctrl+A, Ctrl+E, Ctrl+R, Ctrl+D. Touch screens get a key bar above the keyboard.
  - binwalk -e and unzip always extract into `~/cas-0417`, wherever the player stands, so the walkthrough holds.
  - No new value: the new commands read the same files; strings and grep reach only what exiftool, binwalk and cat show.
- **SOC-01** boots with systemd-style statuses and a typed login before its browser, once per tab; any key skips it.

## The room's life (game page and 3D museum)

- **Server hum**: loud by the racks, low across the room, heard from their side.
  - On the game's page: `_lib/room-life.ts` `humMix`, applied in `_lib/sound.ts` `placeHum` as the player walks.
    The hum mixes fan rumble, fan blow around 500 Hz (audible on laptop speakers) and a 100 Hz buzz.
  - In the museum: the room has its own machine-room atmosphere (`immersion/_three/soundscape.ts`,
    `AMBIENCES["galerie-archives"]`), and the racks are a sound placed where they stand (`MACHINES`,
    played by the engine like a display case's voice). The visit's volume and mute apply.
- **Coffee machine**: E brews a cup (3 s), E again drinks it, in both places. The « Énergie » bar fills
  (45 per cup, 100 at most) and the player walks up to 1.8 times faster; it wears off in about a minute.
  - Rules: `room-life.ts`. The bar: `immersion/_components/EnergyMeter.tsx`.
  - In the museum the engine keeps the cup and the energy (`engine.ts`, `onCoffee`), and the boost follows the
    visitor out of the room.
- **Snacks** (3D museum only), at the other end of the coffee counter: E eats one. The « Forme » bar is full
  again at every snack and wears off in 90 s; while it lasts, a slide (Ctrl or C while running) reaches up to
  three times further (less friction, a longer time limit).
  - Rules: `room-life.ts` (`eatSnack`, `slideReach`) and `motion.ts` (`startSlide`'s `reach`). The bar:
    `immersion/_components/HealthMeter.tsx`. The engine keeps the health (`onSnacks`); it follows the visitor.
- **CCTV wall**: nine recorded views of our own 3D museum (`public/cyber-escape/cctv/`), looping, not live; they
  wash out as the meter falls. Each screen is its own plane:
  - its picture pans by sliding the texture, with nothing redrawn, so the motion stays smooth;
  - it dissolves into the next room instead of cutting (`cctvShot`, `cctvPan`);
  - names, clock and scan lines are a layer in front, redrawn once a second.

## Where the code lives

| Path | What it does |
|---|---|
| `src/app/(app)/salles/cyber-escape/page.tsx` | The room in the museum, `/salles/cyber-escape` |
| `src/app/cyber-escape/page.tsx` | The challenge's entry page; `mission/` the same room on the subdomain; `securite/` « Comment ce jeu est protégé » |
| `_components/EscapeRoom.tsx` | Briefing, HUD (meter, wall clock, sound, text mode, no timer, notebook), effects, keyboard (1–5, M, T, C), endings |
| `_components/Workstation.tsx`, `FakeBrowser.tsx` | Web Security on SOC-01 |
| `_components/LockerGate.tsx`, `_lib/lockers.ts` | The archive lockers of the north wall: 24 doors opened by hand, their file cards |
| `_components/ForensicStation.tsx` | Digital Forensics: the dock, the useful commands, the evidence report |
| `_components/Terminal.tsx`, `_lib/shell.ts` | forensic-01's shell: prompt, typed output, Tab, history, Ctrl keys, the login, the phone's key bar |
| `_components/ServerRack.tsx` | Network Security: the 19" rack and the firewall console |
| `_components/ExitDoor.tsx`, `Endings.tsx`, `RoomText.tsx`, `EquipmentShell.tsx` | The door, victory and failure, the text-only room, the equipment frame |
| `_lib/game.ts`, `client.ts`, `sound.ts` | Client-safe data and naming plan, the store, Web Audio sounds |
| `_lib/server/` | **Server only.** Key and values, evidence (PNG + ZipCrypto), signed session, moves, terminal, firewall, fake pages, hints |
| `src/app/api/cyber-escape/` | `session`, `hint`, `brick`, `terminal`, `evidence` (+ `photo.png`), `firewall`, `exit` |
| `src/app/escape/` | The fake portal: `/escape`, `robots.txt`, `archives-admin` (+ `login`), `admin`, `sauvegarde-conservateur/…` |
| `src/app/immersion/_three/security-room.ts`, `_components/SecurityRoom3D.tsx` | The 3D room (three.js, lazy-loaded) |
| `src/app/immersion/_three/soc-layout.ts`, `soc-room.ts`, `walker.ts`, `security-room.ts`, `_components/SecurityRoom3D.tsx` | The walkable 3D room: its plan (tested), its meshes, walking, and its host on the game's page |
| `src/app/immersion/_components/CyberPanel.tsx`, `_lib/cyber.ts`, `_components/DecorCard.tsx` | The same room in the 3D museum, and the decoration's cards |
| `scripts/escape-evidence.mjs`, `scripts/escape-solutions.mjs` | Build the evidence; print the solutions for the key you hold |

## Git

Changes to this challenge go on their own branch and pull request, with commits labelled `cyber`
(e.g. `feat(cyber): …`). See CLAUDE.md §2.
