# Logs 3D Login and Board Polish Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The logs login page shows the team's spider web as a lit, animated 3D object (lazy-loaded plain `three`, with flat and still fallbacks), the form gains a show/hide password button, and the board gets a light glass polish, a once-only count-up and a real 24-hour error sparkline.

**Architecture:** Pure helpers (drop data, web geometry, mode choice, count-up easing, sparkline ordering) live in `src/app/admin/logs/_lib/` and are unit-tested. The only module that imports `three` is `src/app/admin/logs/connexion/_three/web-scene.ts`, reached by a dynamic `import()` from the client component `LoginWebScene.tsx`. The board's polish is CSS in the logs-only block of `globals.css` plus two small client components.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript strict, Tailwind v4, `three` 0.187 (already a dependency), Vitest (node environment, no DOM).

**Spec:** `docs/superpowers/specs/2026-12-06-logs-3d-login-design.md`. Visual reference and starting code: the uncommitted spike in the sibling worktree `ndi2026/wt-logs-3d-spike/` (`src/app/admin/logs/connexion/LoginWebScene.tsx`, `connexion/_three/web-scene.ts`, `connexion/page.tsx`). Do not copy its `next.config.ts` change or its `window.__webScene` hook.

## Global Constraints

- Work in the worktree `ndi2026/logs-3d-login` (detached from `origin/main`, packages linked). Never touch `ndi2026/ndi2026-kit`.
- No new dependency. No React Three Fiber, drei or Framer Motion.
- `three` is imported only by files under `src/app/admin/logs/connexion/_three/`, and only through a dynamic `import()`. The login page's initial JavaScript must not contain `three`.
- All user-facing text in French with accents, « guillemets », and a no-break space before ; : ! ? (`&nbsp;` in JSX).
- Colours come from `TOILE` / `LEVEL_COLOR` in `src/app/admin/logs/_lib/theme.ts` or the matching CSS variables, not new hex values.
- Contrast ≥ 4.5:1 for every text pair; `prefers-reduced-motion` respected; works at 360 px; keyboard usable; visible focus; 44 px targets.
- Scene failures are logged with `clientLogger.warn("Logs · Scène de connexion", message, context)`, never as errors. No WebGL, Save-Data and reduced motion are not logged.
- No change to auth, `login` action, sessions, logger, `/api/logs`, query meaning, scenario, routes, or the jury line (the jury password never appears anywhere).
- No new cookie or storage key; no third-party anything; CSP (`src/lib/security-headers.ts`) unchanged.
- Commits labelled `logs` (`feat(logs): …`, `fix(logs): …`, `docs(logs): …`), each ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Local servers: `DATABASE_URL=postgres://none:none@127.0.0.1:1/none`. Headless CDP ports: not 9333, 9444 or 9555. Turbopack cannot follow the linked `node_modules`: for local dev/start, either run with `--webpack` where it works or set a temporary, uncommitted `turbopack.root` to the parent folder; never commit that.
- Board checks in a browser need a session and data: start the local server with a throwaway `ADMIN_PASSWORD` generated for this run only (never the real one, never written to a file or shown in chat) and the database URL read from the main checkout's `.env.local` by the shell, without printing it. Board pages only read. If that is not possible, say which board checks could not be run.
- Definition of done: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` all pass.
- Pushing: `git push origin HEAD:refs/heads/feat/logs-3d-login`. Never merge: the user approves every merge (a merge deploys production).

## Review Focus

1. **Auto-refresh every 5 s on the board** must not replay the count-up or change anything visible except new numbers. → Task 5, Step 6.
2. **WebGL context lost while the login page is open** (GPU reset, laptop sleep) must end on the flat web with one warning, no retry loop, no console error. → Task 2, Step 7.
3. **Leaving the login page before `three` finishes downloading or right after login** must leave no canvas, no running animation frame, no listener. → Task 2, Step 8.
4. **Resizing across the 1024 px breakpoint** (side by side ↔ stacked) must resize the scene without stretching and without moving the form. → Task 2, Step 6.
5. **Keyboard-only login at 360 px** (Tab: username → password → show/hide → « Se connecter », Enter submits) with the password shown or hidden. → Task 3, Step 4.

---

### Task 1: Drop data, web geometry and mode choice (pure helpers); WebMark uses them

**Files:**
- Create: `src/app/admin/logs/_lib/login-scene.ts`
- Test: `src/app/admin/logs/_lib/login-scene.test.ts`
- Modify: `src/app/un-cafe-deux-sucres/WebMark.tsx`

**Interfaces:**
- Produces:
  - `type WebDrop = { hours: number; f: number; size: number; level: LogLevel }` (`f`: distance from the hub as a fraction of the radius; `size`: relative, 1 = the largest).
  - `const WEB_DROPS: readonly WebDrop[]` — exactly, in this order:
    `{2.2, 0.84, 1, "error"}`, `{2.0, 0.6, 0.38, "warning"}`, `{16.4, 0.84, 0.46, "error"}`, `{9.5, 0.36, 0.31, "info"}`, `{13.1, 0.66, 0.3, "info"}`, `{21.6, 0.46, 0.35, "warning"}`. The first four are today's `WebMark` drops (radius 13 px × size).
  - `function webAngle(hours: number): number` — radians, 0 h at the top, clockwise, in a y-up frame: `π/2 − hours/24 · 2π`.
  - `function webDepth(r: number, radius: number): number` — `−0.55 · (1 − (r/radius)²)` (the belly).
  - `function webPoint(hours: number, r: number, radius: number): { x: number; y: number; z: number }`.
  - `type SceneMode = "flat" | "still" | "live"` and `function sceneMode(env: { webgl: boolean; saveData: boolean; reducedMotion: boolean }): SceneMode`.

- [ ] **Step 1: Write the failing tests** in `login-scene.test.ts`:
  - `webAngle`: `webAngle(0)` ≈ `π/2`; `webAngle(6)` ≈ `0`; `webAngle(12)` ≈ `−π/2`; `webAngle(18)` ≈ `−π`.
  - `webPoint(0, 1, 1)` ≈ `{x: 0, y: 1, z: 0}`; `webPoint(6, 1, 1)` ≈ `{x: 1, y: 0, z: 0}` (clockwise: 6 h is on the right); `webPoint(3, 0, 2).z` ≈ `−0.55`.
  - `sceneMode`: no WebGL → `"flat"` (whatever the rest); Save-Data → `"flat"`; WebGL + reduced motion → `"still"`; WebGL alone → `"live"`.
  - `WEB_DROPS`: six drops; the first four equal `[{2.2,0.84,1,"error"},{2.0,0.6,0.38,"warning"},{16.4,0.84,0.46,"error"},{9.5,0.36,0.31,"info"}]`; every `f` in (0, 1), every `hours` in [0, 24).
- [ ] **Step 2: Run** `npx vitest run src/app/admin/logs/_lib/login-scene.test.ts` — expected FAIL (module not found).
- [ ] **Step 3: Implement** `login-scene.ts` with the interfaces above. No `three` import.
- [ ] **Step 4: Run** the same command — expected PASS.
- [ ] **Step 5: Change `WebMark.tsx`** to draw `WEB_DROPS.slice(0, 4)` (colour `var(--color-bug|warning|glow)` by level via a small map, radius `13 × size`, rounded to one decimal), and round the spoke line coordinates with `toFixed(1)` like the polygons (fixes the hydration warning). The picture must be pixel-identical to today's apart from rounding.
- [ ] **Step 6: Run** `npm run typecheck && npx vitest run src/app/admin/logs` — expected PASS.
- [ ] **Step 7: Commit** `feat(logs): shared web drops, geometry and scene mode for the login scene`.

### Task 2: The 3D web on the login page

**Files:**
- Create: `src/app/admin/logs/connexion/_three/web-scene.ts` (from the spike, hardened)
- Create: `src/app/admin/logs/connexion/LoginWebScene.tsx` (from the spike, hardened)
- Modify: `src/app/admin/logs/connexion/page.tsx`
- Modify: `CLAUDE.md` (§3, the `three` line only)
- Modify: `src/app/un-cafe-deux-sucres/README.md`

**Interfaces:**
- Consumes: `WEB_DROPS`, `webPoint`, `webDepth`, `webAngle`, `sceneMode`, `SceneMode` (Task 1); `TOILE`, `LEVEL_COLOR` (`_lib/theme.ts`); `clientLogger` (`@/lib/logger/client`); `WebMark` (`@/app/un-cafe-deux-sucres/WebMark`).
- Produces:
  - `createWebScene(host: HTMLElement, options: { mode: "still" | "live"; compact: boolean; onFailure: (message: string, error?: unknown) => void }): { setVisible(visible: boolean): void; dispose(): void }` in `web-scene.ts`.
  - `LoginWebScene(): JSX.Element` (client component, no props) in `LoginWebScene.tsx`.

- [ ] **Step 1: Port `web-scene.ts` from the spike** with the spike's look (spokes, nine sagging rings, four anchor threads, drops with halos, red ripple and red point light on the largest drop, five signals, dust, key/rim/ambient light, fog, sway, pointer follow) and these changes:
  - geometry from `webPoint`/`webDepth`, drops from `WEB_DROPS` (3D radius `0.05 + 0.11 × size`, colour `LEVEL_COLOR[level]`), colours from `TOILE`;
  - `mode: "still"` renders one frame and re-renders only on resize (no loop, no pointer listener); `"live"` runs the loop;
  - `compact: true` → about 120 dust points instead of 260 and pixel ratio capped at 1.5 (2 otherwise);
  - `setVisible(false)` cancels the animation frame, `setVisible(true)` restarts it (live only);
  - `webglcontextlost` on the canvas → `preventDefault`, stop the loop, `onFailure("Contexte WebGL perdu")`; any throw while building → `onFailure("Scène 3D impossible à construire", error)` after disposing what was built;
  - `dispose()` cancels the frame, disconnects the `ResizeObserver`, removes listeners, disposes every geometry, material and texture, disposes the renderer and removes the canvas; calling it twice is harmless;
  - no `window` debug hook.
- [ ] **Step 2: Port `LoginWebScene.tsx`**: state `phase: "flat" | "loading" | "ready" | "failed"`. On mount: detect WebGL (a probe canvas, `webgl2` then `webgl`), Save-Data (`navigator.connection?.saveData`), reduced motion (`matchMedia`), compact (`host.clientWidth < 640 || matchMedia("(pointer: coarse)").matches`); `sceneMode(...)`; `"flat"` → stay flat, nothing logged, no import. Otherwise `import("./_three/web-scene")`; on import failure or `onFailure` → `clientLogger.warn("Logs · Scène de connexion", message, { mode })`, dispose, `phase = "failed"` (flat web). An `IntersectionObserver` on the host calls `setVisible`. A `cancelled` flag covers unmount during the import. The flat `WebMark` stays rendered underneath until `ready`, then fades out over 300 ms (instant in still mode). The host is `aria-hidden="true"`, has no focusable content, and fills its parent (`absolute inset-0`).
- [ ] **Step 3: Lay out `connexion/page.tsx`** as the spike does: `grid min-h-dvh lg:grid-cols-[55fr_45fr]`; scene box `relative overflow-hidden h-60 sm:h-80 lg:h-auto` (size fixed by CSS); the card keeps today's content and copy exactly; card classes `logs-glass` come in Task 4 — for now keep the spike's `bg-panel/60 backdrop-blur-sm`.
- [ ] **Step 4: Update CLAUDE.md §3**, replacing the `three` sentence with exactly: « Three.js (`three`) is allowed for the immersive visit (`src/app/immersion/`) and the logs login scene (`src/app/admin/logs/connexion/_three/`) only, and must stay lazy-loaded (dynamic `import()`) from those folders. » Add a « Login scene » paragraph to `src/app/un-cafe-deux-sucres/README.md` (what it shows, the three modes, decorative data, failures logged as warnings).
- [ ] **Step 5: Run** `npm run typecheck && npm run lint` — expected PASS.
- [ ] **Step 6: Browser check — layouts** (local server, see Global Constraints): `/admin/logs/connexion` at 1280 × 800, 1024 × 768, 768 × 1024 and 360 × 740; resize from 1280 to 800 and back. Expected: web fully in frame, not stretched; card never moves while the scene loads (compare the card's `getBoundingClientRect()` before and after `ready`); console clean (no hydration warning). Screenshots of 1280 and 360.
- [ ] **Step 7: Browser check — failures and modes:**
  - reduced motion (emulated): one still 3D frame, two screenshots 2 s apart identical;
  - WebGL unavailable (in the page before load: `HTMLCanvasElement.prototype.getContext = () => null` via an init script): the flat web, no `three` chunk requested in the network list, no log POST;
  - context lost: `renderer canvas.getContext("webgl2").getExtension("WEBGL_lose_context").loseContext()` → the flat web appears, exactly one POST to `/api/logs` with level `warning` and component « Logs · Scène de connexion », no further POSTs over 10 s.
- [ ] **Step 8: Browser check — leaving:** throttle the network, load the login and navigate to `/` before the scene is ready; then load it normally and log in (throwaway local password, Global Constraints). Expected: no canvas left in the DOM, no console error, and (via `performance` or a temporary local-only log, removed before commit) no animation frame running after unmount.
- [ ] **Step 9: Commit** `feat(logs): the 3D web on the login page, lazy-loaded, with flat and still fallbacks` (CLAUDE.md and README in the same commit).

### Task 3: Show/hide password button and button light

**Files:**
- Modify: `src/app/admin/logs/connexion/LoginForm.tsx`
- Modify: `src/app/globals.css` (logs-only rules, see Task 4's block)

**Interfaces:**
- Consumes: nothing new.
- Produces: nothing other tasks use.

- [ ] **Step 1: Add the toggle**: `const [shown, setShown] = useState(false)`; the password input gets `type={shown ? "text" : "password"}` and right padding for the button; a `<button type="button">` placed after the input in the DOM, positioned inside the field's right edge, `min-h-11 min-w-11`, `aria-controls="password"`, `aria-pressed={shown}`, visible text « Afficher » / « Masquer », `aria-label` « Afficher le mot de passe » / « Masquer le mot de passe », visible focus ring. After a failed submit (`state.error` changes), set `shown` back to `false`.
- [ ] **Step 2: Button light**: the submit button gets a logs-only class (e.g. `logs-cta`) adding a soft `--color-glow` box-shadow on `:hover` and `:focus-visible`, inside `@media (prefers-reduced-motion: no-preference)` for its transition. Labels stay « Se connecter » / « Connexion… ».
- [ ] **Step 3: Run** `npm run typecheck && npm run lint` — expected PASS.
- [ ] **Step 4: Browser check at 360 px, keyboard only:** Tab order username → password → « Afficher » → « Se connecter »; Space on the toggle shows the typed text and the button reads « Masquer »; Enter in the password field submits; a wrong password shows the existing error and the field is hidden again. Screenshot with the field shown.
- [ ] **Step 5: Commit** `feat(logs): show or hide the password at the login`.

### Task 4: Glass panels and the static backdrop (contrast-checked)

**Files:**
- Modify: `src/app/admin/logs/_lib/theme.ts`
- Test: `src/app/admin/logs/_lib/theme.test.ts`
- Modify: `src/app/globals.css` (inside the logs-only section after `.theme-logs`)
- Modify: `src/app/admin/logs/(protected)/layout.tsx`, `src/app/admin/logs/(protected)/page.tsx`, `src/app/admin/logs/connexion/page.tsx`

**Interfaces:**
- Produces: `function mix(over: string, under: string, alpha: number): string` in `theme.ts` — "#RRGGBB" of `over` at `alpha` composited on `under`. `const GLASS = { card: 0.6, panel: 0.85 }` (alpha of `panel` for the login card and the board panels). CSS classes `.logs-glass` (panel at `GLASS.panel` alpha, `backdrop-filter: blur(6px)`, `thread` hairline), `.logs-glass-card` (same at `GLASS.card`), `.logs-backdrop` (the static texture on the page background).

- [ ] **Step 1: Write the failing tests** in `theme.test.ts`:
  - `mix("#FFFFFF", "#000000", 0.5)` is `"#808080"` (±1 per channel), `mix(x, y, 1) === x`, `mix(x, y, 0) === y`.
  - For each text colour (`silk`, `mist`, `bug`, `warning`, `glow`, `crema`): contrast ≥ 4.5 on `mix(panel, night, GLASS.card)` and on `mix(panel, thread, GLASS.panel)` (the worst case: a panel over the brightest texture line).
  - The `.logs-glass` and `.logs-glass-card` rules in `globals.css` use the alphas in `GLASS` (parse `color-mix(... N%, transparent)` or the `rgb(... / N)` value you choose, and compare).
- [ ] **Step 2: Run** `npx vitest run src/app/admin/logs/_lib/theme.test.ts` — expected FAIL.
- [ ] **Step 3: Implement** `mix` and `GLASS`; add the three CSS classes. `.logs-backdrop`: a few very large, very faint `thread`-coloured radial threads drawn with CSS gradients on `night` (or an inline SVG data URI made of lines), fixed, never animated, no colour brighter than `thread`.
- [ ] **Step 4: Run** the same command — expected PASS.
- [ ] **Step 5: Apply**: `.logs-backdrop` on the `(protected)/layout.tsx` wrapper and on the login `<main>`; `.logs-glass` replaces `bg-panel` on the board's web/figures panel (`page.tsx`, the `rounded-[12px] border border-thread bg-panel` grid) and the incident table's panel if it has one; `.logs-glass-card` on the login card (replacing the Task 2 temporary classes).
- [ ] **Step 6: Run** `npm run typecheck && npm run lint && npx vitest run src/app/admin/logs` — expected PASS. Browser: board and login at 1280 and 360, screenshots; nothing moves.
- [ ] **Step 7: Commit** `feat(logs): glass panels over a quiet backdrop, contrast-checked`.

### Task 5: Key figures count up once

**Files:**
- Create: `src/app/admin/logs/_lib/count-up.ts`
- Test: `src/app/admin/logs/_lib/count-up.test.ts`
- Create: `src/app/admin/logs/_components/CountUp.tsx`
- Modify: `src/app/admin/logs/(protected)/page.tsx` (`Figure`)

**Interfaces:**
- Produces: `function countUpValue(target: number, elapsedMs: number, durationMs: number): number` — integer, ease-out, 0 at 0 ms, `target` at and after `durationMs`, never above `target`, monotonic. `CountUp({ value }: { value: number }): JSX.Element` — client component.

- [ ] **Step 1: Write the failing tests**: `countUpValue(47, 0, 900) === 0`; `countUpValue(47, 900, 900) === 47`; `countUpValue(47, 5000, 900) === 47`; values over 0..900 ms in 50 ms steps are non-decreasing integers ≤ 47; `countUpValue(0, 300, 900) === 0`.
- [ ] **Step 2: Run** `npx vitest run src/app/admin/logs/_lib/count-up.test.ts` — expected FAIL.
- [ ] **Step 3: Implement** `countUpValue` (e.g. ease-out cubic, `Math.round`).
- [ ] **Step 4: Run** — expected PASS.
- [ ] **Step 5: Implement `CountUp`**: renders `<span className="sr-only">{value}</span>` plus an `aria-hidden` span with the displayed number. On first mount only (a ref set once), if reduced motion is off, animate with `requestAnimationFrame` over 900 ms; afterwards, and on every later `value` change (auto-refresh), show `value` directly. Server render shows `value` (no flash of 0 for no-JS). `Figure` uses `CountUp` when its value is numeric (« Erreurs », « Incidents groupés »); « Composant le plus touché » stays text.
- [ ] **Step 6: Browser check** on `/admin/logs` (session and data as in Global Constraints): first load counts up; wait 12 s (two auto-refreshes): no replay; trigger « Déclencher une erreur »: the number changes directly. Reduced motion: final numbers at once.
- [ ] **Step 7: Commit** `feat(logs): key figures count up once when the board opens`.

### Task 6: The 24-hour error sparkline

**Files:**
- Modify: `src/app/admin/logs/_lib/hours.ts`
- Test: `src/app/admin/logs/_lib/hours.test.ts`
- Create: `src/app/admin/logs/_components/ErrorSparkline.tsx`
- Modify: `src/app/admin/logs/(protected)/page.tsx`

**Interfaces:**
- Consumes: `HourBucket`, `foldHours` (`hours.ts`); `hourlyCounts(scope, filters)` and `Filters` (`queries.ts`); `parisClock(d: Date): number` (`format.ts`).
- Produces: `function lastDayBars(hours: HourBucket[], currentHour: number): number[]` — 24 error counts, oldest first, the last one being `currentHour`. `ErrorSparkline({ bars }: { bars: number[] }): JSX.Element` (server component, SVG).

- [ ] **Step 1: Write the failing tests** in `hours.test.ts`:
  - with errors 5 at hour 3 and 2 at hour 14, `lastDayBars(h, 14)` has length 24, last element 2, element at index `23 − (14 − 3)` = 12 equal to 5;
  - `lastDayBars(h, 0)`: last element is hour 0, first element is hour 1;
  - only `error` counts are used (warnings and info at the same hours are ignored);
  - an empty fold gives 24 zeros.
- [ ] **Step 2: Run** `npx vitest run src/app/admin/logs/_lib/hours.test.ts` — expected FAIL.
- [ ] **Step 3: Implement** `lastDayBars`.
- [ ] **Step 4: Run** — expected PASS.
- [ ] **Step 5: Implement `ErrorSparkline`**: 24 thin bars in `--color-bug` at reduced opacity, height relative to the max (all-zero → a flat hairline), about 32 px tall, full figure width, `aria-hidden="true"`, no animation. In `page.tsx`, when not in scenario mode, add `hourlyCounts(scope, { period: "24h", level: "error" })` to the existing `Promise.all` and render `<ErrorSparkline bars={lastDayBars(errorHours, Math.floor(parisClock(new Date())))} />` under the « Erreurs (24 h) » number. Hidden in scenario mode. Ignores the board's filters.
- [ ] **Step 6: Run** `npm run typecheck && npm run lint && npx vitest run src/app/admin/logs` — expected PASS. Browser (as Task 5 Step 6): sparkline under the figure at 1280 and 360, absent in scenario mode.
- [ ] **Step 7: Commit** `feat(logs): a 24-hour error sparkline under the error count`.

### Task 7: Full checks, bundle check, pull request

**Files:** none new.

- [ ] **Step 1: Run** `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` — all PASS; keep the output for the PR.
- [ ] **Step 2: Bundle check:** start the production build locally, fetch `/admin/logs/connexion`, download every `<script src>` of the HTML and search them for `WebGLRenderer`. Expected: no match. Then load the page in a browser and confirm a separate chunk containing `WebGLRenderer` is requested after load.
- [ ] **Step 3: Regression pass in the browser:** entry page (`/un-cafe-deux-sucres`, web drawing unchanged, no hydration warning), login, board, an incident page, the scenario page, « Déclencher une erreur », logout. Console clean.
- [ ] **Step 4: Push** `git push origin HEAD:refs/heads/feat/logs-3d-login` and open a PR on `ridha-gn/spiderverse-ndi-2026` titled `feat(logs): 3D web at the login and a light board polish`. The body lists the changed files, names the shared files changed (`CLAUDE.md`, `src/app/globals.css`), how to see it (URLs and clicks), the check output and screenshots, and ends with `🤖 Generated with [Claude Code](https://claude.com/claude-code)`.
- [ ] **Step 5: Stop and ask the user** whether to merge. Do not merge without their explicit yes.
