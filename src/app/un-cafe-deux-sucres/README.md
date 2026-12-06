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

## What is captured

Matching the défi's « plusieurs niveaux » (code, database, SQL, web server or API):

- **Code:** uncaught errors and rejected promises in the browser (`src/instrumentation-client.ts`), the React
  error boundaries, and uncaught server errors (`src/instrumentation.ts`).
- **Database and SQL:** a failed query is stored with the Postgres reason, not only Drizzle's wrapper.
- **API:** `withLogging` stores a crash as an error and a clean 500; an error answer the route gives itself is
  stored too: 4xx as a warning (« Requête refusée (429) : … ») and 5xx as an error, with the reason the API gave.
  The Cyber Escape's fake portal is left out: its 403 and 404 pages are part of the game.
- **Web server:** the 404 page reports the missing address as a warning (`NotFoundReport`), with the same-site
  page that linked to it; missing images, scripts and styles are reported by the browser.

## Design

The dashboard has its own dark « toile » look: colour tokens live in `src/app/admin/logs/_lib/theme.ts`
and are declared as CSS variables in the `.theme-toile` block of `src/app/globals.css` (a test checks
that both lists match and that every text colour reaches 4.5:1). The design is written up in
`docs/superpowers/specs/2026-12-04-logs-redesign-design.md`.

## Login scene

The login page (`/admin/logs/connexion`) shows the same web in 3D: a lit, tilted web with a few errors
caught in it as glowing drops, the largest one sending a red ripple. `three` is loaded only on that page,
through a dynamic `import()` of `src/app/admin/logs/connexion/_three/web-scene.ts` (CLAUDE.md §3); the form
works before it arrives. Three modes (`sceneMode` in `src/app/admin/logs/_lib/login-scene.ts`): **flat**
(no WebGL or Save-Data: the entry page's drawing, nothing downloaded), **still** (reduced motion: one 3D
frame) and **live**. The drops are decorative (`WEB_DROPS`, shared with the entry page's drawing), never real
incidents, because the page is public. If the scene fails (lost WebGL context, build error, download
error) it is logged as a **warning** under « Logs · Scène de connexion », so it never counts as an error or
becomes the board's headline, and the flat drawing comes back. Design:
`docs/superpowers/specs/2026-12-06-logs-3d-login-design.md`.

## Link with the museum

The museum is the site being watched. Each part of it logs under its own name (`Musée · Salle`,
`Musée · Souvenirs`, `Musée · Billet`…); the dashboard groups errors by these names. The entry page
links to the museum, and the museum's footer links back here.

## Git

Changes to this challenge go on their own branch and pull request, with commits labelled `logs`
(e.g. `feat(logs): …`). See CLAUDE.md §2.
