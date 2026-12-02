# Challenge « Un café, deux sucres, trois erreurs dans les logs »

Spec: `docs/LOGS_CHALLENGE_SPEC.md` · Address: https://un-cafe-deux-sucres.spiderverse-ndi.xyz

A real logging system for our museum (the national subject): every error is stored, grouped with
the same errors, and explained in French so a non-technical person understands what happened in
under five minutes.

## Where the code lives

| Folder | What it does |
|---|---|
| `src/app/un-cafe-deux-sucres/` | Entry page of the challenge (this folder) |
| `src/lib/logger/` | The logger: `log`, `logError`, `withLogging`, client logger, grouping, diagnosis |
| `src/app/api/logs/` | Receives the browser's errors; `demo/` triggers a harmless real error |
| `src/app/admin/logs/` | Dashboard (behind its login), incident pages, timed jury scenario |

## Link with the museum

The museum is the site being watched. Each part of it logs under its own name (`Musée · Salle`,
`Musée · Souvenirs`, `Musée · Billet`…); the dashboard groups errors by these names. The entry page
links to the museum, and the museum's footer links back here.

## Git

Changes to this challenge go on their own branch and pull request, with commits labelled `logs`
(e.g. `feat(logs): …`). See CLAUDE.md §2.
