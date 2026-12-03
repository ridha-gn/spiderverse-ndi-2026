# Challenge « Cyber Escape Challenge » — Alerte aux Archives

Spec: `docs/CYBER_ESCAPE_SPEC.md` · Address: https://cyber-escape.spiderverse-ndi.xyz

An escape game about cybersecurity, set backstage in our museum (the national subject): someone is
erasing the souvenirs, and the player opens six locks, one per family of security named by the
challenge. Everything is simulated: the game attacks nothing and adds no real weakness to the site.

## Where the code lives

| File | What it does |
|---|---|
| `src/app/cyber-escape/page.tsx` | Entry page of the challenge: « Jouer dans le musée en 3D » (the mission in its room of the 3D visit, `/immersion?salle=cyber-escape`) or « Jouer en 2D » |
| `src/app/cyber-escape/mission/` | The game's page |
| `src/app/cyber-escape/securite/` | « Comment ce jeu est protégé »: the game's own protections, the site's security headers (read from `src/lib/security-headers.ts`), and their limits |
| `_components/Mission.tsx` | The frame: progress, story, hints, lesson, restart |
| `_components/Salle.tsx` | « Cyber Escape Challenge », the security room: each object opens a lock (the lock navigation), the Jauge de l’Oubli |
| `_components/Portail.tsx` | Lock 1: a pretend browser on a pretend maintenance portal |
| `_components/Chiffre.tsx` | Lock 2: an intercepted message and a cipher wheel |
| `_components/Fichier.tsx` | Lock 3: one file seen three ways (picture, properties, raw bytes) |
| `_components/Reseau.tsx` | Lock 4: the network log, with sorting and an « outside only » filter |
| `_components/Verificateur.tsx` | Lock 5: the intruder's password checker, as code, and a table of letter codes |
| `_components/Badge.tsx` | Lock 6: the badge reader's memory, drawn cell by cell |
| `_components/AnswerForm.tsx` | The answer field shared by locks 2 to 5 |
| `_components/Rapport.tsx` | The incident report, once the six locks are open: seven parts to choose |
| `_components/Finale.tsx` | « Mission accomplie »: the souvenirs restored, the player's record and grade, the six lessons |
| `_components/JuryOffer.tsx` | « Parcours jury », offered at `/mission?parcours=jury` (the Jury Hub's guide): opens the six locks in one click |
| `_lib/room.ts` | The room's objects, their place on the picture and their state, the Jauge de l’Oubli (atmosphere only) |
| `_lib/report.ts` | The report's questions and options (no answer in it) |
| `_lib/mission.ts` | The six locks, their hints and lessons, the progress rules (no answer in it) |
| `_lib/pieces.ts` | What the player is given for locks 2 to 5 (message, file, network log, program) |
| `_lib/badge.ts` | The pretend badge reader of lock 6, used to draw it and to judge it on the server |
| `_lib/store.ts` | Progress kept in the browser (`localStorage`, key `cyber-escape-v1`) |
| `_lib/answers.ts` | **Server only.** Checks an answer against its fingerprint |
| `_lib/intranet.ts` | **Server only.** The pages of lock 1's pretend portal |
| `src/app/api/cyber-escape/check/` | « Is this the right answer? » → yes or no, rate limited |
| `src/app/api/cyber-escape/intranet/` | One page of the pretend portal at a time |
| `src/app/api/cyber-escape/report/` | « Is the report right? » → which parts to redo, never the right options; same rate limit |

`_lib/bundle.test.ts` fails if a file that runs in the browser imports one of the two server-only files.
`_lib/intranet.test.ts` and `_lib/locks.test.ts` solve every lock from what the player is shown, without
writing any answer in the test.

## Link with the museum

Same app, same design, same story: the Archives being attacked are the ones of « Le Musée qui
s’efface ». The entry page links to the museum; the museum links back here (step 3).

## Git

Changes to this challenge go on their own branch and pull request, with commits labelled `cyber`
(e.g. `feat(cyber): …`). See CLAUDE.md §2.
