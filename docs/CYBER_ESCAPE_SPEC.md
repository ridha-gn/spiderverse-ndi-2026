# « Cyber Escape Challenge » — Alerte aux Archives

Challenge (AMAN Technologies, brought by the SupNum hub): build a small digital escape game **inside
the team's main application**. The player solves puzzles to reach a goal; the puzzles may draw on Web
Security, Cryptography, Pwn, Reverse Engineering, Digital Forensics and Network Security. Scenario and
technology are free.

Our own subdomain for this challenge: `https://cyber-escape.spiderverse-ndi.xyz`. It is the same app
as the museum (`src/lib/subdomains.ts`), so the game is in the main application as the challenge asks,
and it has its own folder, branch and address like our other challenges.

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
| 2 | Le message intercepté | Cryptography | A message in a simple cipher; the key is in the museum. | step 2 |
| 3 | Le fichier suspect | Digital Forensics | A file whose details say who made it and when. | step 2 |
| 4 | La fuite | Network Security | A list of network exchanges: find the machine sending data out. | step 2 |
| 5 | Le vérificateur | Reverse Engineering | A small scrambled function that checks a password: read it to find the password. | step 2 |
| 6 | Le lecteur de badge | Pwn | A reader that accepts more characters than it has room for: overflow it, shown cell by cell. | step 2 |

Every lock has a short story, three hints (from the vaguest to the most direct, shown only when asked
for) and, once open, « Ce qu’il faut retenir »: the real mistake it stages and how to avoid it, in two
sentences. No timer puts the player out, wrong answers cost nothing, and the whole game works on a
phone and with a keyboard alone.

## Rules we hold ourselves to

1. **Everything is simulated.** The portal of lock 1 is a table of pretend pages on the server: an
   address is a key in that table, no file is read, nothing is executed, there is no real account.
   The game adds no real weakness to the site and asks nobody to attack anything.
2. **Answers are checked on the server** (`POST /api/cyber-escape/check` → `{ ok: true | false }`).
   The right answer is never sent to the browser and a wrong one is not echoed.
3. **The browser only gets what the player has opened.** The pages of the pretend portal are served
   one at a time (`GET /api/cyber-escape/intranet?path=…`). `_lib/bundle.test.ts` fails if a file that
   runs in the browser imports the answers or those pages.
4. **The public repository does not spoil the game** where that is possible: `answers.ts` holds
   SHA-256 fingerprints, not answers, compared in constant time. This is honest but modest: a short
   answer can be found by trying, and lock 1's password is by nature written in the pretend page that
   reveals it (`intranet.ts`). Nothing of value is protected.
5. **Guessing is slowed down:** 20 answers a minute per address (the logger's in-memory limiter, per
   server instance: a brake, not a wall).
6. **Nothing personal:** progress (locks open, hints asked) stays in the browser (`localStorage`,
   key `cyber-escape-v1`). No account, no name, nothing stored on the server.
7. **Fiction is labelled:** the intruder, the portal and the Archives are imagined, and the entry page
   says so. No fact about the real world is claimed, so nothing here needs a source.

## Where the code lives

See `src/app/cyber-escape/README.md`. Shared files touched: `src/lib/subdomains.ts` (the subdomain),
`src/proxy.test.ts` (its test), `src/components/ui/Icon.tsx` (two icons: padlock, shield), `CLAUDE.md`.

## Steps

1. **Foundations (built):** this spec, the challenge in `CLAUDE.md`, the folder and its README, the
   entry page, the game's frame, answer checking, lock 1.
2. The five other locks.
3. The ending, and the links with the museum in both directions; phone and keyboard pass.
4. Tests, the subdomain (`vercel domains add`, then a CNAME at Porkbun added by a human), pull request.
   Going live is a human decision.
