# Challenge « Cyber Escape Challenge » — Alerte aux Archives

Spec: `docs/CYBER_ESCAPE_SPEC.md` · Address: https://cyber-escape.spiderverse-ndi.xyz

An escape game about cybersecurity, set backstage in our museum (the national subject): someone is
erasing the souvenirs, and the player opens six locks, one per family of security named by the
challenge. Everything is simulated: the game attacks nothing and adds no real weakness to the site.

## Where the code lives

| File | What it does |
|---|---|
| `src/app/cyber-escape/page.tsx` | Entry page of the challenge |
| `src/app/cyber-escape/mission/` | The game's page |
| `_components/Mission.tsx` | The frame: progress, story, hints, lesson, restart |
| `_components/Portail.tsx` | Lock 1: a pretend browser on a pretend maintenance portal |
| `_lib/mission.ts` | The six locks, their hints and lessons, the progress rules (no answer in it) |
| `_lib/store.ts` | Progress kept in the browser (`localStorage`, key `cyber-escape-v1`) |
| `_lib/answers.ts` | **Server only.** Checks an answer against its fingerprint |
| `_lib/intranet.ts` | **Server only.** The pages of lock 1's pretend portal |
| `src/app/api/cyber-escape/check/` | « Is this the right answer? » → yes or no, rate limited |
| `src/app/api/cyber-escape/intranet/` | One page of the pretend portal at a time |

`_lib/bundle.test.ts` fails if a file that runs in the browser imports one of the two server-only files.

## Link with the museum

Same app, same design, same story: the Archives being attacked are the ones of « Le Musée qui
s’efface ». The entry page links to the museum; the museum links back here (step 3).

## Git

Changes to this challenge go on their own branch and pull request, with commits labelled `cyber`
(e.g. `feat(cyber): …`). See CLAUDE.md §2.
