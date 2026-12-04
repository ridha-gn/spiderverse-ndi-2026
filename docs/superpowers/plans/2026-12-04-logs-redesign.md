# Logs Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restyle the five Logs surfaces (« La Toile », done properly) and add two relevant charts, without changing any behaviour.

**Architecture:** New colour values live as CSS variables scoped to `.theme-toile` (mirrored in a typed `theme.ts` that a test keeps in sync and checks for contrast). Pure helpers (`hours.ts`, `timeline.ts`) carry the chart logic and are unit-tested in node; pages and components are restyled in place and checked in a browser.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript strict, Tailwind v4, Drizzle (Neon), Vitest (node).

**Spec:** `docs/superpowers/specs/2026-12-04-logs-redesign-design.md` (challenge spec: `docs/LOGS_CHALLENGE_SPEC.md`).

## Global Constraints

- French UI copy: accents, « guillemets » with NBSP inside, NBSP before `: ; ! ?` (`&nbsp;` or `{NB}` in JSX); sentence case; no all-caps labels.
- Code, comments, commits in English; commits `feat(logs): …` / `fix(logs): …`, ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- No new dependency, no new font. Bricolage Grotesque (`displayFont`) for headlines/big figures, Inter for the rest, `tabular-nums` for figures; monospace only for real code (raw context, Markdown).
- Global `@theme` values in `src/app/globals.css` are NOT changed; logs values are set inside `.theme-toile` only.
- Radius: 6 px controls/badges, 12 px top-level panels, none inside panels. No drop shadows.
- Motion: only the web's « catch » plus responses to user actions; all off under `prefers-reduced-motion`.
- 360 px wide works; keyboard; contrast ≥ 4.5:1; errors through `logger`/`clientLogger`.
- No change to the logger, `/api/logs`, grouping, diagnosis, scenario data, quiz answers, login logic, routes.
- Touch only `src/app/admin/logs/`, `src/app/un-cafe-deux-sucres/`, and the `.theme-toile` block of `src/app/globals.css` (shared file: say so in the PR).
- Done = typecheck + lint + test + build.

## Review Focus

1. Empty data: a new install or a scenario with no events — the board, strip and web must read as « nothing yet », not as broken charts.
2. One huge incident (thousands of « Déclencher une erreur » clicks): strip bars and web dots stay inside their boxes; the timeline note shows « Les 200 dernières occurrences sur N ».
3. Long component names / messages at 360 px: the table rows wrap or truncate, never widen the page.
4. Scenario mode: the scenario banner, scoped figures (« Erreurs (partie) ») and « sur la partie » strip caption all still appear.
5. Contrast of every text colour on `night`, `panel` and `raised` — pinned by `theme.test.ts` (Task 1).

---

### Task 1: Toile palette, scoped and checked

**Files:**
- Create: `src/app/admin/logs/_lib/theme.ts`, `src/app/admin/logs/_lib/theme.test.ts`
- Modify: `src/app/globals.css` (`.theme-toile` block only), `src/app/admin/logs/_components/LevelBadge.tsx`

**Interfaces:**
- Produces: `TOILE` (`as const` record: `night #11152A, panel #171C36, raised #1F2546, thread #2B3258, silk #DCE1FF, mist #A7ADD3, bug #FF7A6E, warning #F2B84B, glow #9DB0FF, crema #E7C29A`), `LEVEL_COLOR: Record<LogLevel, string>` (error→bug, warning→warning, info→glow), `contrast(a: string, b: string): number` (WCAG relative-luminance ratio).

- [ ] **Step 1: Write the failing tests** in `theme.test.ts`:
  - `contrast("#000000", "#FFFFFF")` is 21 (±0.01); `contrast("#777777", "#FFFFFF")` ≈ 4.48 (±0.02).
  - for each text token `silk, mist, bug, warning, glow, crema` and each ground `night, panel, raised`: `contrast(text, ground) >= 4.5`.
  - reading `src/app/globals.css` (node `fs`), the `.theme-toile { … }` block declares `--color-<name>: <hex>;` for every `TOILE` entry, case-insensitive hex.
- [ ] **Step 2: Run** `npx vitest run src/app/admin/logs/_lib/theme.test.ts` — Expected: FAIL (module not found).
- [ ] **Step 3: Implement** `theme.ts`; add the ten `--color-*` declarations inside `.theme-toile` in `globals.css`. If a value fails contrast, adjust the hex minimally and ledger a ruling.
- [ ] **Step 4: Restyle `LevelBadge`**: 6 px radius, level colour text on a 14 % tint of that colour (`color-mix`), a 6 px dot before the label, sentence case (« Erreur »).
- [ ] **Step 5: Run** the test file — Expected: PASS. Then `npm run -s lint`.
- [ ] **Step 6: Commit** `feat(logs): scoped Toile palette with contrast checks`.

### Task 2: Hourly data for the strip

**Files:**
- Create: `src/app/admin/logs/_lib/hours.ts`, `src/app/admin/logs/_lib/hours.test.ts`
- Modify: `src/app/admin/logs/_lib/queries.ts`

**Interfaces:**
- Produces: `type HourBucket = { hour: number; error: number; warning: number; info: number }`; `foldHours(rows: { hour: number; level: LogLevel; n: number }[]): HourBucket[]` (always 24 buckets, hours 0–23 in order; rows with a non-integer or out-of-range hour are ignored; repeated hour+level rows add up); `busiestHour(buckets: HourBucket[]): HourBucket | null` (largest total, earliest hour on ties, `null` when all totals are 0); `hourTotal(b: HourBucket): number`; in `queries.ts`: `filterConditions(scope: Scope, filters: Filters): SQL[]` (extracted from `listIncidents`, which then uses it) and `hourlyCounts(scope: Scope, filters: Filters): Promise<HourBucket[]>`.

- [ ] **Step 1: Write the failing tests** in `hours.test.ts`: empty input → 24 zero buckets with `hour` 0…23; `[{hour:2,level:"error",n:40},{hour:2,level:"info",n:3},{hour:2,level:"error",n:1}]` → bucket 2 is `{hour:2,error:41,warning:0,info:3}`; hour 24 and 2.5 ignored; `busiestHour` picks hour 2 over hour 18 with total 5; ties pick the earlier hour; all-zero → `null`.
- [ ] **Step 2: Run** `npx vitest run src/app/admin/logs/_lib/hours.test.ts` — Expected: FAIL (module not found).
- [ ] **Step 3: Implement** `hours.ts`. In `queries.ts`, extract `filterConditions` (scope + period + level + component + text, exactly today's logic) and add `hourlyCounts`: select `extract(hour from ${t.timestamp} at time zone 'Europe/Paris')::int` as `hour`, `level`, `count(*)` grouped by both, where `filterConditions`, then `foldHours`. The column is `timestamptz`, so `at time zone` gives Paris wall-clock hours including DST (the reason the DST case is not a unit test — ledger it).
- [ ] **Step 4: Run** the test file — Expected: PASS; `npm run -s typecheck` — Expected: no output.
- [ ] **Step 5: Commit** `feat(logs): hourly occurrence counts for the board`.

### Task 3: The web and the hourly strip

**Files:**
- Modify: `src/app/admin/logs/_components/IncidentWeb.tsx`, `src/app/globals.css` (`.theme-toile` block: draw-in keyframes)
- Create: `src/app/admin/logs/_components/HourStrip.tsx`

**Interfaces:**
- Consumes: `TOILE`, `LEVEL_COLOR` (Task 1); `HourBucket`, `busiestHour`, `hourTotal` (Task 2).
- Produces: `<HourStrip buckets={HourBucket[]} caption={string} />`.

- [ ] **Step 1: Restyle `IncidentWeb`** with `TOILE`/`LEVEL_COLOR` (no hard-coded hex left): threads `thread`, outer ring `silk` at low opacity, hour labels `mist` in Inter 12 px, dot stroke `night`; keep geometry, labels, links, `aria` and the ripple. Add a one-time draw-in of the rings (stroke-dashoffset, 0.9 s) under `@media (prefers-reduced-motion: no-preference)` only.
- [ ] **Step 2: Build `HourStrip`**: an SVG of 24 stacked columns (error on top, then warning, info; level colours), scaled to the busiest hour; ticks « 0 h », « 6 h », « 12 h », « 18 h »; the caption under it; an `aria-describedby` sentence from `busiestHour` (« Heure la plus chargée : 2 h, 41 erreurs, 3 infos. » or « Aucune occurrence sur la période. ») and a visually hidden `<table>` of the 24 values. All-zero → a flat baseline plus the « aucune » sentence.
- [ ] **Step 3: Run** `npm run -s typecheck && npm run -s lint` — Expected: no output.
- [ ] **Step 4: Commit** `feat(logs): restyled web and hourly strip`.

### Task 4: Board and shell

**Files:**
- Modify: `src/app/admin/logs/(protected)/layout.tsx`, `src/app/admin/logs/(protected)/page.tsx`, `src/app/admin/logs/_components/TriggerErrorButton.tsx`, `src/app/admin/logs/_components/AutoRefresh.tsx`

**Interfaces:**
- Consumes: `hourlyCounts` (Task 2), `HourStrip` (Task 3).

- [ ] **Step 1: Shell** — sidebar on `night` with a 1 px `thread` edge, the logo line, nav links with an active state (`aria-current="page"` from the path — the layout is a server component, so read it via a small client `NavLink` inside `_components/`), « Déconnexion » set apart at the bottom; no data access. Scenario banner restyled (warning hairline, no fill block), same text and actions.
- [ ] **Step 2: Board** — follow the design's wireframe: question + verdict headline (Bricolage), cause/action/link; one panel holding the web with `HourStrip` under it (caption « sur 7 jours », « sur la partie », etc. from the period / scenario); the figures as one column with dividers (same four figures and wording); filters in one row on wide screens, behind a `<details>` « Filtrer » at < 640 px; incidents as a table on ≥ 640 px (`<table>` with headers Heure, Niveau, Composant, Occurrences, Sessions; numbers right-aligned; the verdict's row marked by a 3 px left bar in its level colour) and two-line rows below; each row still links to `/admin/logs/[fingerprint]`. Fetch `hourlyCounts(scope, filters)` in the existing `Promise.all`.
- [ ] **Step 3: Restyle** `TriggerErrorButton` and `AutoRefresh` (6 px radius, outline style; same behaviour and messages).
- [ ] **Step 4: Run** `npm run -s typecheck && npm run -s lint && npx vitest run src/app/admin/logs` — Expected: no errors, all pass.
- [ ] **Step 5: Commit** `feat(logs): board and shell in the Toile design`.

### Task 5: Incident page and its timeline

**Files:**
- Create: `src/app/admin/logs/_lib/timeline.ts`, `src/app/admin/logs/_lib/timeline.test.ts`
- Modify: `src/app/admin/logs/(protected)/[incidentId]/page.tsx`, `src/app/admin/logs/_components/CopyButton.tsx`

**Interfaces:**
- Produces: `timelineBuckets(times: Date[]): { label: string; n: number }[]` (today's logic moved out of the page: oldest first, per minute, per hour when the span > 3 h, last 20 buckets); `timelineNote(total: number, shown: number): string | null` (`null` when `shown >= total`, else « Les 200 dernières occurrences sur 1 234 » with `shown` and a French-grouped `total`, NBSP as thousands separator).

- [ ] **Step 1: Write the failing tests** in `timeline.test.ts`: three times within one minute → one bucket `n: 3`; times spanning 5 h → hour buckets; 25 distinct minutes → 20 buckets, the latest kept; `timelineNote(150, 150)` → `null`; `timelineNote(1234, 200)` → `"Les 200 dernières occurrences sur 1 234"` (NBSP in « 1 234 »).
- [ ] **Step 2: Run** `npx vitest run src/app/admin/logs/_lib/timeline.test.ts` — Expected: FAIL (module not found).
- [ ] **Step 3: Implement** `timeline.ts`; the page's `Timeline` uses it and shows `timelineNote(incident.count, incident.events.length)` when not null. Restyle the page per the design: facts as one line under the component name; the Diagnostic panel as the only accented panel (`glow` hairline); « Ce que faisait l’utilisateur » as a vertical path with connecting thread; « Chronologie » as vertical columns with times beneath (list semantics kept); « Signaux juste avant » as compact rows; « Transmettre à l’équipe dev » and raw context folded, monospace kept for code. `CopyButton` restyled, same behaviour.
- [ ] **Step 4: Run** the test file — Expected: PASS; `npm run -s typecheck && npm run -s lint`.
- [ ] **Step 5: Commit** `feat(logs): incident page and timeline in the Toile design`.

### Task 6: Jury scenario

**Files:**
- Modify: `src/app/admin/logs/(protected)/scenario/page.tsx`, `src/app/admin/logs/_components/ScenarioQuiz.tsx`, `src/app/admin/logs/_components/CoffeeTimer.tsx`

- [ ] **Step 1: Restyle** — the story as a quoted message (left rule, Inter, time « Lundi, 8 h 02 » set apart); « Comment ça marche » as a short numbered list (it is a sequence); questions as fieldsets separated by hairlines; the timer as a small cup gauge (SVG fill level from elapsed time, `crema`) with the existing `aria-label`/text; success as one line in the global `success` green (`#12B76A`) with a check icon, if it reaches 4.5:1 on `night` (else `silk` — ledger it). Same logic, answers, reset.
- [ ] **Step 2: Run** `npm run -s typecheck && npm run -s lint && npx vitest run src/app/admin/logs` — Expected: clean, all pass.
- [ ] **Step 3: Commit** `feat(logs): jury scenario in the Toile design`.

### Task 7: Entry page and login

**Files:**
- Modify: `src/app/un-cafe-deux-sucres/page.tsx`, `src/app/admin/logs/connexion/page.tsx`, `src/app/admin/logs/connexion/LoginForm.tsx`
- Create: `src/app/un-cafe-deux-sucres/WebMark.tsx` (static decorative web, `aria-hidden`, server component)

- [ ] **Step 1: Entry page** — logo; plain-case line « Défi de la Nuit de l’Info 2026, équipe Spiderverse » (no caps, no middle dot); title in Bricolage; the paragraph; `WebMark` beside the title on ≥ 1024 px only; the three ways in as an `<ol>` (numbers are the real order) with title, text and one link/button each — no cards, no « ÉTAPE »; the live-error item keeps `TriggerErrorButton`; the museum section with the watched components as plain text chips (no monospace); the jury-access line. Same links and texts.
- [ ] **Step 2: Login** — centred narrow form on `night`, hairline frame, same fields, labels, errors and behaviour.
- [ ] **Step 3: Run** `npm run -s typecheck && npm run -s lint` — Expected: no output.
- [ ] **Step 4: Commit** `feat(logs): entry page and login in the Toile design`.

### Task 8: Checks, browser review, docs

**Files:**
- Modify: `src/app/un-cafe-deux-sucres/README.md` (one line: the design and where tokens live)

- [ ] **Step 1: Full checks** — `npm run typecheck`, `npm run lint`, `npx vitest run`, `npm run build` — Expected: all pass.
- [ ] **Step 2: Browser** — `npm run build` then a local `next start` with a throwaway `ADMIN_PASSWORD` in the session launch config (never the real one); screenshots at 1440 × 900 and 360 × 780 of the entry page, login, board (real data and a started scenario), an incident, the scenario page; tab through each page (focus visible); `prefers-reduced-motion` emulated once on the board. Fix what the screenshots show (each fix its own commit).
- [ ] **Step 3: Commit** the README line: `docs(logs): note the Toile design tokens`.
