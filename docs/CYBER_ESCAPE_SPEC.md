# « Cyber Escape Challenge » — L’Effaceur

Challenge (AMAN Technologies, brought by the SupNum hub): build a small digital escape game **inside
the team's main application**. The player solves puzzles to reach a goal; the puzzles may draw on Web
Security, Cryptography, Pwn, Reverse Engineering, Digital Forensics and Network Security. Scenario and
technology are free. **We keep exactly three: Web Security, Digital Forensics, Network Security.**

The game is a room of the museum, `/salles/cyber-escape` (« Cyber Escape Challenge », padlock icon,
« 3 défis · 1 souvenir » on the map). Our own subdomain for this challenge,
`https://cyber-escape.spiderverse-ndi.xyz`, is the same app (`src/lib/subdomains.ts`): its root is the
challenge's entry page and `/mission` plays the same room; `/securite` explains how the game is protected.

> **To re-check on Thursday 3 December at 16:39:** the expected deliverables and the prize are hidden
> until the Night starts, registration opens then, and the page does not say whether the challenge is
> open to teams outside its hub. Read the page again before spending the Night on it.

## The story

**02 h 14, the night of 3 December 2046.** The Eraser (« L’Effaceur »), a rogue AI, is erasing the
museum's memories one by one. The player is the Archivist, locked in the security room of the Archives.
Goal: find the shutdown code, type it at the exit door, and save the 11th memory, « L’Archive
inviolable » (2043, labelled « Souvenir du futur — imaginé »), with the badge « Archiviste certifié » —
« 11 souvenirs sur 11 » on the museum's ticket.

## The three challenges

| # | Challenge | Equipment | The puzzle |
|---|---|---|---|
| 1 | Web Security | SOC-01 workstation (PC, monitor, power button) | Boot, then a fake browser on the Archives' portal: an HTML comment about the robots → `/escape/robots.txt` → `/escape/sauvegarde-conservateur/notes.txt` with the curator's weak, on-theme password → the admin login → the panel's pinned message gives a brick number. |
| — | (step, not a challenge) | The brick wall | The museum's brick-breaker engine with 24 numbered bricks: break the right one (or name it) to get the USB key « Evidence #0417 ». |
| 2 | Digital Forensics | forensic-01, an isolated laptop with a USB dock | A simulated terminal (whitelist: lsblk, mount, ls, cat, file, exiftool, binwalk, unzip; never a shell, never eval). `photo.png` is a real PNG with a ZIP appended: exiftool shows the password hint (the curator's password, read in a mirror), binwalk the hidden ZIP; the ZIP holds `journal_effaceur.log` with The Eraser's IP and session key, reported in « Rapport de preuve ». |
| 3 | Network Security | 19" rack: switch with blinking ports, patch panel, servers, UPS, firewall fw-zt-01 | The firewall's web console: find the connection to the IP from the log among eight (a decoy in the same range, museum services that must not be blocked), add a DENY rule, read the shutdown code in the logs. |

Then the **exit door**'s keypad takes the six-digit code. Each equipment opens full screen; once solved it
shows a green light, « ACCESS GRANTED » and its lesson, and the next one unlocks. The walkthrough is in
`src/app/cyber-escape/README.md`; the values are derived on the server (see rule 2).

## The room

A security operations room about 14 m × 10 m in 3D (`src/app/immersion/_three/security-room.ts`,
three.js lazy-loaded): the CCTV wall showing the rotunda, whose artworks fade as the meter drops; status
lights on every equipment; a wall clock synced with the game's time (from 02:14:00); a whiteboard with the
incident ticket `INC-20461203-0214`; cables on the floor; a red alarm light under 20 %. Drag (or the arrow
keys) to look around, click an equipment to open it. A text-only mode describes the same room in words;
the equipment buttons under the 3D view and the keys 1–5 open everything without a mouse. The walkable 3D
museum's room (`galerie-archives`) has the same five objects and opens the same views.

Fake systems, one naming plan: domain `archives.musee.interne`, network 10.20.46.0/24 (soc-01 .10,
fw-zt-01 .1, sw-core-01 .2, ups-01 .5, srv-memoire-01 .21, srv-backup-01 .22), public address
198.51.100.46, outside addresses only from the documentation ranges (RFC 5737), the curator Camille
Verdier (`c.verdier`). The firewall's console nods to Zero Trust and to AMAN Technologies.

## Mechanics

- **Oblivion Meter:** 100 % → 0 % in 40 minutes, −3 % per wrong answer. Below 50 % texts blur, below 20 %
  glitches and the alarm, at 0 % the night is lost and starts again. No-timer mode freezes it.
- **Hints:** three per challenge, costing 50, 100, 150 points, sent only when asked for.
- **Score:** seconds left + 300 per challenge without a hint − hints. Computed by the server.
- **Sound** (Web Audio, synthesised, nothing to download or credit): fan hum, keys, alarm, success, with a
  mute switch. **Notebook** for the player's notes. Preferences are kept in `localStorage` for comfort only.
- **Judges' shortcut:** `/mission?parcours=jury` offers to open the three challenges without a timer or a
  score; the code is then read in the firewall's logs and the door still needs it.

## Rules we hold ourselves to

1. **Everything is simulated.** The portal, the files, the terminal and the network are scenery. The game
   adds no real weakness to the site and asks nobody to attack anything.
2. **No answer in the public repository or in client code.** The answers are derived with HMAC-SHA256
   from `ESCAPE_SECRET` (else from `DATABASE_URL`, else a development key outside production), and
   checked in route handlers, in constant time. `npm run escape:solutions` prints them for whoever holds
   the key; its output is never committed or pasted.
3. **The game state is a signed cookie** (HMAC-SHA256, HttpOnly, SameSite=Strict, `__Host-` and Secure
   in production): no completion flag in the browser, and a changed cookie is refused.
4. **Moves are checked:** same-site only (Origin / Sec-Fetch-Site), JSON ≤ 600 bytes, rate-limited per
   address (30 answers, 120 terminal commands, 240 reads a minute; per server instance, a brake).
5. **The fake portal is real routes** under `/escape/` (readable with curl), isolated from the museum's
   data; the in-game browser renders them through a whitelist, never `innerHTML`.
6. **The evidence is generated at build time** (`scripts/escape-evidence.mjs` → `.escape/`, git-ignored),
   with an in-memory fallback.
7. **Nothing personal:** no account, no name.
8. **Fiction is labelled**, and the 11th memory always carries « Souvenir du futur — imaginé ».
9. **The site practises what the game teaches:** the site-wide security headers and `security.txt` are
   explained on `/cyber-escape/securite`, limits included.

## Where the code lives

See `src/app/cyber-escape/README.md`. Shared files touched by this version: `src/proxy.ts` (the fake
portal is left out of the curl rewrite), `src/app/(app)/salles/page.tsx` (the map entry),
`src/app/(app)/salles/cyber-escape/page.tsx` (the room), `src/app/(app)/_components/Ticket.tsx` and
`src/app/(app)/billet/page.tsx` (the 11th memory), `src/app/immersion/` (the 3D room), `src/app/jury/`
(the guide), `package.json` (the `prebuild` and `escape:solutions` scripts), `.gitignore`, `CLAUDE.md`.
