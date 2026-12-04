# Spec — Jury Hub (`jury.«team».dev`, route `src/app/jury/`)

One page that gives every jury the live app, the report, the demo video, the slides and a
direct door into the logs challenge. The national jury lands **in the app**, not here;
the hub is linked from the app footer and from the challenge submission.

Build it **last** (05:00 – 06:30), from this spec, after the app is stable.

## Sections (top to bottom) — mockups in `docs/mockups/`

1. **Hero** (`fig1_hero.png`) — project name, one-line French tagline, the sponsor's problem in
   one sentence, buttons « Lancer l'application » and « Voir la démo (90 s) », live « En ligne »
   badge fed by `/api/health`, small stats row (e.g. « < 5 min pour diagnostiquer », « 90 s de
   démo », « 100 % open source », « RGAA »).
2. **Demo video + « Tester en 30 secondes »** (`fig2_demo.png`) — 60–90 s video (muted,
   French subtitles, chapters) beside 3–4 exact steps, each tagged with the feature it proves.
   Button labels must match the app exactly.
3. **Logs challenge** (`fig3_challenges.png`) — three doors: incident dashboard, timed
   scenario, live error; demo login shown in plain sight.
3b. **Cyber Escape** (built) — the game at its subdomain, « Comment ce jeu est protégé », and the
   **solution guide** `/jury/cyber-escape`: per lock, the mistake it stages, the steps with the game's
   own labels, the lesson (read from the game, so they cannot drift); the idea behind each part of the
   incident report; and « Voir directement la fin », which opens the game's judges' shortcut
   (`/mission?parcours=jury`). The guide never writes an answer (the repo is public; a test tries every
   word of it on the locks) and is `noindex`.
3c. **Autres défis** (built) — one card per other challenge (casino, Le Mur de l’Oubli, Conforme by design),
   each with a link to its subdomain (`src/lib/subdomains.ts`).
4. **Report & slides** (`fig4_report.png`) — read online + PDF; slides embedded + PDF.
5. **Behind the scenes** — stack, MIT licence, repo link, sources, credits, Claude Code
   credit if the rules ask for it.
6. **Team** — names, roles, school, team brand.

Mobile layout: `fig5_mobile.png`. Architecture: `fig7_arch.png`.

## Rules

- French copy, same design tokens as the app (see CLAUDE.md §7).
- Mobile first, accessible (Lighthouse accessibility ≥ 95), fast (video hosted externally).
- Every link tested before 07:00. No placeholder text left.
