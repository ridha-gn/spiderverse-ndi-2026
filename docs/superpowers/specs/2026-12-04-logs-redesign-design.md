# Logs redesign — « La Toile », done properly

Challenge: « Un café, deux sucres, trois erreurs dans les logs » (`docs/LOGS_CHALLENGE_SPEC.md`).
Branch: `feat/logs-redesign` · commits labelled `logs`.

## Intent

The user asked (in French) to fully modernise the SpiderVerse Logs front end: a professional art
direction, a coherent and distinctive identity, careful hierarchy, elegant type, subtle animation and
natural interactions, inspired by real SaaS monitoring and cybersecurity products, with relevant data
visualisation — every component looking designed by an experienced team, with no effect overload, no
repeated components and nothing that looks AI-generated. Then make it live (the merge still needs the
user's yes).

Why: juries judge the challenge for months on how it looks and feels. The functionality already meets
the spec; the look is what lets the team down (purple rounded cards, all-caps eyebrows, full-width
buttons).

## Decided with the user

- **Direction A — keep the spider web** (« La Toile ») as the team's signature, done properly: the web
  stays the 24-hour clock of incidents and becomes the one memorable element. Everything around it is
  quiet, precise and dense like a real monitoring console.
- Every existing feature, route, text meaning and behaviour stays (CLAUDE.md: preserve functionality).

## Goals

1. One identity across the five surfaces: entry page (`/un-cafe-deux-sucres`), login
   (`/admin/logs/connexion`), board (`/admin/logs`), incident (`/admin/logs/[id]`), jury scenario
   (`/admin/logs/scenario`).
2. Hierarchy that serves the spec's 5-minute task: verdict first, then *when* (the web + an hourly
   strip), *which component*, *what to do*.
3. Relevant data visualisation: the web, plus an **hourly occurrence strip** under it on the board and a
   **proper bar timeline** on the incident page (the « Chronologie » data already exists).
4. Works at 360 px, keyboard, contrast ≥ 4.5:1, `prefers-reduced-motion`.

## Non-goals

- No change to the logger, `/api/logs`, grouping, diagnosis rules, scenario data, quiz answers, login
  logic or routes.
- No new dependency, no new font file, no third-party anything.
- The museum and the other challenges keep their look; the shared `globals.css` changes only inside the
  logs theme block.

## Anti-goals (a failure even if it works)

- The SaaS-card kit: everything in identical rounded cards with the same shadow and gradient washes.
- Template tells: tracked ALL-CAPS eyebrows (« ÉTAPE 1 »), « A · B · C » meta strings, a monospace face
  for small labels, « → » appended to buttons, one accented word in a headline.
- Motion everywhere: section fade-ins, hover lifts on every row.

## Design tokens (logs theme only)

Colour — a blue-graphite night rather than black, signal colours that mean something:

| Token | Hex | Role |
|---|---|---|
| `night` | `#11152A` | page background |
| `panel` | `#171C36` | the one surface level (board panels, table) |
| `raised` | `#1F2546` | hover / selected row |
| `thread` | `#2B3258` | hairlines, the web's threads |
| `silk` | `#DCE1FF` | primary text and the web's highlighted thread |
| `mist` | `#A7ADD3` | secondary text (≥ 4.5:1 on `panel`) |
| `bug` | `#FF7A6E` | error |
| `warning` | `#F2B84B` | warning |
| `glow` | `#9DB0FF` | info, links, focus ring |
| `crema` | `#E7C29A` | coffee: the scenario timer only |

Existing token names stay (`night`, `panel`, `raised`, `thread`, `mist`, `glow`, `bug`) so markup that
uses them keeps working. *(Design call)* The global `@theme` values are **not** changed — the casino, the
Mur, Cyber Escape, the 3D visit and `/jury` use them too. The new values are set as CSS variables inside
`.theme-toile` only (Tailwind v4 utilities read `var(--color-…)`, so they follow the scope); `silk` and
`crema` are added the same way. Logs markup that uses other names (`night-deep`, `lavender`, `mint`,
`primary`) moves to the names above, and the hex colours hard-coded in `IncidentWeb.tsx` move to the new
palette. Contrast is checked for every text/background pair used.

Type — no new font: Bricolage Grotesque (already self-hosted) for headlines and big figures, Inter for
everything else. Figures use `tabular-nums`. Monospace only where the content *is* code (raw context,
the Markdown for the dev team). Scale: 12 / 14 / 16 / 20 / 28 / 40 px (headline 48 on wide screens),
line length ≤ 75 characters, sentence case everywhere.

Shape — radius by hierarchy, not one value: 6 px for controls and badges, 12 px for the few top-level
panels; rows and lists inside a panel have none. No drop shadows; depth comes from `panel` on `night`
and 1 px `thread` lines.

Motion — one orchestrated moment: on the board, the web draws its threads and the worst incident's
ripple « catches » (existing `web-catch`, kept). Everything else is response to the user: row hover
tint, focus ring, copy confirmation, the « Déclencher une erreur » result. All off under reduced
motion.

## Layout

Board (`/admin/logs`), wide:

```
┌ sidebar ─┐┌────────────────────────────────────────────────────────────┐
│ Logs     ││ Que s’est-il passé ?                                        │
│ Incidents││ Le panier du musée a planté 40 fois hier à 2 h 13.   (verdict)│
│ Scénario ││ Cause probable … · Action suggérée …   [Ouvrir le diagnostic]│
│ Jury     ││┌──────────── La toile ─────────────┐┌── Chiffres ───────────┐│
│          │││        (web, 24-h clock)          ││ Erreurs 24 h      47  ││
│          │││                                   ││ Incidents          3  ││
│          │││ ▁▁▂▁▁▁▁▁█▃▁▁▁▁▁▁▁▁▂▁▁▁▁▁ 0h … 23h ││ Le plus touché  Quiz  ││
│ Déconn.  ││└───────────────────────────────────┘│ Statut   ● Stable     ││
│          ││ [recherche…] [composant] [niveau] [période]  Filtrer  Effacer│
│          ││ Heure      Niveau  Composant · message           Occ.  Sess.│
│          ││ 02:11→02:13 Erreur QuizEngine  Réponse API vide…   40    12 │
└──────────┘└────────────────────────────────────────────────────────────┘
```

- The key figures become one quiet column with dividers (not four tiles).
- The incident list becomes a real table on wide screens (column headers, right-aligned numbers),
  collapsing to two-line rows at 360 px. The verdict's incident row is marked by a left bar in its
  level colour, not a purple background.
- Narrow (360 px): verdict → web (full width) → hourly strip → figures → filters (folded behind
  « Filtrer ») → list. The sidebar becomes a top bar with a horizontally scrolling nav (as today).

Incident page: header (component, level, first/last seen, count, sessions as one line of facts) →
Diagnostic panel (the only panel with an accent border) → two columns: « Ce que faisait
l’utilisateur » as a vertical path, « Chronologie » as a bar timeline → « Transmettre à l’équipe dev »
→ raw context folded.

Scenario: the story reads like a message (left-aligned, quoted), the coffee timer is a small cup gauge
in `crema` beside the questions, questions are plain fieldsets with dividers; the success state is one
line in green with the time.

Entry page: left-aligned title in Bricolage, one paragraph, then a static drawing of the web (decorative,
`aria-hidden`) on wide screens. The three ways in are a real sequence (1, 2, 3) shown as a numbered list
with plain links/buttons — no cards, no all-caps « ÉTAPE ». The museum section and the jury-access line
stay, restyled.

Login: one centred narrow form on `night`, no card chrome beyond a hairline.

## New data needed

- `hourlyCounts(scope, filters)` in `src/app/admin/logs/_lib/queries.ts`, read-only, same filters as the
  list (component, level, text, period). *(Design call)* It **folds the selected period onto the 24 hours
  of the day** (Europe/Paris), so each bar sits under the web's matching hour — the strip is the web's
  clock unrolled. It counts **occurrences**, split by level, and the bars are stacked error / warning /
  info in the level colours, so an info-heavy hour never looks like an incident. Labels: « 0 h », « 6 h »,
  « 12 h », « 18 h »; caption names the period (« sur 7 jours », « sur la partie »). Text alternative:
  the busiest hour and its counts, plus a visually hidden table of the 24 values. Pure helper
  `bucketByHour(rows)` in `_lib/format.ts`, unit-tested (Paris time across DST, levels kept apart).
- The incident timeline reuses the occurrences `getIncident` already returns (the latest 200).
  *(Design call)* When the incident has more occurrences than that, the timeline says so
  (« Les 200 dernières occurrences sur N ») instead of adding a query.
- *(Design call)* No status light in the sidebar: the layout stays free of data access, and the status
  lives once, in the board's figures column.

## Builder's calls (left open)

Exact spacing values, the web's thread opacity, hover tints, the strip's bar width, how the incident
table collapses at 360 px, the wording of new labels (French, typographic rules of CLAUDE.md).

## Done when

- The five surfaces follow this document; every existing feature still works (filters, auto-refresh,
  trigger error, copy for dev, quiz, timer, reset, scenario banner, logout).
- 360 px and desktop screenshots reviewed; contrast checked; reduced motion checked.
- typecheck, lint, test, build pass.
