# « Cyber Escape Challenge » — Alerte aux Archives

Challenge (AMAN Technologies, brought by the SupNum hub): build a small digital escape game **inside
the team's main application**. The player solves puzzles to reach a goal; the puzzles may draw on Web
Security, Cryptography, Pwn, Reverse Engineering, Digital Forensics and Network Security. Scenario and
technology are free.

Our own subdomain for this challenge: `https://cyber-escape.spiderverse-ndi.xyz`. It is the same app
as the museum (`src/lib/subdomains.ts`), so the game is in the main application as the challenge asks,
and it has its own folder, branch and address like our other challenges. On that subdomain its pages
have short addresses: `/mission` (the game) and `/securite`; the long ones (`/cyber-escape/mission`)
send there, and the main domain keeps them.

> **To re-check on Thursday 3 December at 16:39:** the expected deliverables and the prize are hidden
> until the Night starts, registration opens then, and the page does not say whether the challenge is
> open to teams outside its hub. Read the page again before spending the Night on it.

## The game

**02 h 14.** The souvenirs of « Le Musée qui s’efface » are being erased one by one. Someone got into
the network of the Archives and shut the restoration console behind six locks. The player is the
analyst on duty and opens them, in order.

| # | Lock | Category | The puzzle | Status |
|---|---|---|---|---|
| 1 | Le portail oublié | Web Security | A forgotten maintenance portal asks for a login and a password. The login is in a comment of the page's source; the comment points to `robots.txt`, which names a folder; the folder holds a note with the password. | built |
| 2 | Le message intercepté | Cryptography | The intruder's message to an accomplice, in Caesar's cipher. A wheel reads it with any of the 25 shifts; one gives French and the password. | built |
| 3 | Le fichier suspect | Digital Forensics | A fake exhibition poster. Its properties had the author wiped, but its raw bytes (a hex viewer) still hold the original path, `C:\Users\<name>\…`: the answer is that user name. | built |
| 4 | La fuite | Network Security | Fifteen exchanges on the Archives' network. Keeping only what leaves the museum (addresses not in `10.`) and sorting by volume shows the one machine sending tens of megabytes to an unknown address; the biggest exchange overall is an internal backup, a decoy. The address or the machine's name opens it. | built |
| 5 | Le vérificateur | Reverse Engineering | A small JavaScript function checks a password against a list of numbers, read from the end, minus 3. With the table of letter codes, the player rebuilds the word. | built |
| 6 | Le lecteur de badge | Pwn | The reader copies the badge name into 8 cells with no length check; the 9th cell holds the role (V visiteur, G gardien, A administrateur). Nine characters ending in A overwrite the role; ten crash the reader. The memory is drawn cell by cell as the player types. | built |

Every lock has a short story, three hints (from the vaguest to the most direct, shown only when asked
for) and, once open, « Ce qu’il faut retenir »: the real mistake it stages and how to avoid it, in two
sentences. No timer puts the player out, wrong answers cost nothing, and the whole game works on a
phone and with a keyboard alone.

### The room: « Cyber Escape Challenge » (built)

The mission happens in one room, the security room of the Archives, drawn at the top of the mission
page (`_components/Salle.tsx`, data in `_lib/room.ts`). Each object of the room opens one lock, so the
room is the way to move between locks:

| # | Object | Lock |
|---|---|---|
| 1 | Le poste de garde (the PC, on the maintenance portal) | Le portail oublié |
| 2 | Le tiroir du bureau (a printed message inside) | Le message intercepté |
| 3 | La brique descellée (a USB key behind it) | Le fichier suspect |
| 4 | La baie des serveurs (its firewall) | La fuite |
| 5 | L’ordinateur portable (a program on screen) | Le vérificateur |
| 6 | La porte de sortie (its badge reader) | Le lecteur de badge |

The next object is lit, later ones are dimmed and locked, opened ones change (the drawer opens, the brick
comes out, the PC says « ACCÈS OK ») and the exit door opens when the six locks are. The **Jauge de
l’Oubli** goes from 100 % to 0 % as locks open: atmosphere only, it never makes the player lose. The
picture is hidden from screen readers; the buttons over the objects carry their names and states, and
work with a keyboard. The clock stays at 02 h 14 and the alarm light only pulses without reduced motion.

### The ending (built)

1. **The incident report.** Once the six locks are open, the console wants a report before it restarts
   the Archives, as an analyst writes one after a real attack. Seven multiple-choice parts: one per lock
   (how the intruder got in, how they hid their message, what gave the file's author away, how the leak
   was spotted, why the program could not keep its password, which flaw gave the admin badge), then a
   recommendation. The wrong options are the very mistakes the locks staged (robots.txt as a hiding
   place, a home-made cipher, a bigger buffer). The server says which parts to look at again, never which
   option is right; tries are unlimited, within the locks' rate limit.
2. **Mission accomplie.** The souvenirs du futur of the museum come back on a progress bar (played once,
   not with reduced motion), then the player's record: six locks, hints asked out of 18, time from the
   first opening of the mission to the report (when known), and a grade: « Analyste d’élite » (0–3 hints),
   « Analyste de confiance » (4–9), « Analyste en devenir » (10 or more). Every grade is a success. The
   six lessons are gathered in one list, the fiction is stated once more, and « Retour au musée » closes
   the game. « Bilan de la mission » stays in the list of locks to come back to it.

### The judges' shortcut (built)

A judge has little time. The solution guide in the Jury Hub links to `/mission?parcours=jury`, which
offers « Parcours jury »: one click opens the six locks in that browser only (the progress already there
is replaced, and the page says so), so the judge can look at every puzzle and its lesson, then fill in
the incident report. Nothing happens without that click, and the address forgets the query once it is
answered. The report must still be right; the ending then shows « Parcours jury » instead of a grade, as
no grade was earned. « Recommencer la mission » removes the mark. Progress is in the browser anyway, so
the shortcut gives nothing a player could not already do to their own copy of the game.

## Rules we hold ourselves to

1. **Everything is simulated.** The portal of lock 1 is a table of pretend pages on the server: an
   address is a key in that table, no file is read, nothing is executed, there is no real account.
   The game adds no real weakness to the site and asks nobody to attack anything.
2. **Answers are checked on the server** (`POST /api/cyber-escape/check` → `{ ok: true | false }`;
   the report: `POST /api/cyber-escape/report` → `{ ok, wrong }`, the positions of the parts to redo).
   The right answer is never sent to the browser and a wrong one is not echoed.
3. **The browser only gets what the player has opened** for lock 1: the pages of the pretend portal
   are served one at a time (`GET /api/cyber-escape/intranet?path=…`). Locks 2 to 5 give the player a
   piece to study (`_lib/pieces.ts`), which is in the page like any puzzle: working the answer out of
   it is the game. `_lib/bundle.test.ts` fails if a file that runs in the browser imports the answers
   or the portal's pages.
4. **The public repository does not spoil the game** where that is possible: `answers.ts` holds
   SHA-256 fingerprints, not answers, compared in constant time, and the tests solve each lock from
   its piece without writing the answer. This is honest but modest: a short answer can be found by
   trying, and each answer can by nature be worked out from its piece. Lock 6 has many right answers,
   so the server judges it with the same pretend reader the page draws (`_lib/badge.ts`). Nothing of
   value is protected.
5. **Guessing is slowed down:** 20 answers a minute per address (the logger's in-memory limiter, per
   server instance: a brake, not a wall).
6. **Nothing personal:** progress (locks open, hints asked, when the mission started and ended) stays
   in the browser (`localStorage`, key `cyber-escape-v1`). No account, no name, nothing stored on the server.
7. **Fiction is labelled:** the intruder, the portal and the Archives are imagined, and the entry page
   says so. No fact about the real world is claimed, so nothing here needs a source.
8. **The site practises what the game teaches.** Every response of the whole site (museum, game, API)
   carries security headers (`src/lib/security-headers.ts`, wired in `next.config.ts`): a content
   security policy with no outside site allowed, `X-Frame-Options`, `X-Content-Type-Options`,
   `Referrer-Policy`, `Permissions-Policy` and `Cross-Origin-Opener-Policy`. Inline scripts stay allowed
   because the pages are static (nonces would make every page dynamic). `public/.well-known/security.txt`
   (RFC 9116) gives a contact, and « Comment ce jeu est protégé » (`/cyber-escape/securite`) explains all
   this to players and judges, limits included, with the headers read from the same file as those sent.

## Where the code lives

See `src/app/cyber-escape/README.md`. Shared files touched: `src/lib/subdomains.ts` (the subdomain),
`src/proxy.test.ts` (its test), `src/components/ui/Icon.tsx` (two icons: padlock, shield), `CLAUDE.md`.
The site-wide security headers and `security.txt` (rule 8) are shared files, changed in their own pull
request (labelled `domains`); the game only explains them.

## Steps

1. **Foundations (built):** this spec, the challenge in `CLAUDE.md`, the folder and its README, the
   entry page, the game's frame, answer checking, lock 1.
2. **The five other locks (built).** Outside addresses in lock 4 come from the ranges reserved for
   documentation (RFC 5737), so they belong to nobody.
3. The ending (built: the incident report and « Mission accomplie »); the links with the museum in both
   directions; phone and keyboard pass.
4. Tests, the subdomain (`vercel domains add`, then a CNAME at Porkbun added by a human), pull request.
   Going live is a human decision.
