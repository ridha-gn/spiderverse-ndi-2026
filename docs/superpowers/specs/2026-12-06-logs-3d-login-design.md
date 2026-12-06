# Logs — the 3D web at the login, and a light polish of the board

Challenge: « Un café, deux sucres, trois erreurs dans les logs » (`docs/LOGS_CHALLENGE_SPEC.md`).
Builds on « La Toile » (`docs/superpowers/specs/2026-12-04-logs-redesign-design.md`, shipped in PR #29).
Branch: `feat/logs-3d-login` · one pull request · commits labelled `logs`.

## Intent

A friend of the team wrote a brief to turn the logs app into a full 3D, animated cybersecurity command
center (React Three Fiber, Framer Motion, 3D KPI cards, a holographic radar, particles everywhere). We
reviewed it with the user (the team's security lead) and kept the part that helps the jury result:
**one real 3D moment on the login page, built from the team's signature, the spider web**, plus a light
polish of the board that keeps the data first.

Why: the user wants it **mainly to impress the jury**. Juries judge the challenge for months on how it
looks and feels, and the login is the one screen where a strong visual moment costs the juror nothing: they
spend a few seconds there. The board is different: the spec's test is a juror who finds the crash, its
component and the action in under 5 minutes, so anything that slows reading there is a loss.

The visitor already reaches this challenge from the 3D museum (the « Un café, deux sucres » access badge at
the reception desk opens the logs site); a 3D login carries that world into the challenge.

A throwaway spike was shown to the user and approved as the direction. Its code is uncommitted in the
sibling worktree `ndi2026/wt-logs-3d-spike/` (`src/app/admin/logs/connexion/LoginWebScene.tsx`,
`connexion/_three/web-scene.ts`, the layout in `connexion/page.tsx`). *Design call:* **it is the visual
reference and the starting point**: the build hardens it (modes, failure handling, disposal, observers,
tests, theme tokens) rather than redrawing from this prose. Its `next.config.ts` turbopack-root tweak and
its `window.__webScene` debug hook are spike-only and are not carried over. What it showed: the 24-hour web as a lit
3D object, tilted, bellying away from the camera, four anchor threads running out of frame, caught errors as
glowing drops (red / amber / blue, sized by occurrences), the biggest one sending a red ripple and tinting
the threads near it red, small lights travelling along the spokes, a little dust, a slow sway and a slight
turn towards the pointer. Desktop: scene left (55 %), form right (45 %). Phone: the web as a band above the
form.

## Goals

1. The login page (`/admin/logs/connexion`) shows the 3D web as described above, at 60 fps on an ordinary
   laptop, and never delays or disturbs the form.
2. It degrades cleanly: no WebGL, Save-Data, reduced motion, a lost WebGL context or a failed download all
   end in a correct page (see « Modes »).
3. The login form gains a show/hide password button.
4. The board (`/admin/logs`) gets a light polish (see « Board polish ») without changing its layout, data
   or behaviour.
5. Works at 360 px, keyboard only, contrast ≥ 4.5:1, `prefers-reduced-motion`.

## Non-goals

- No new dependency. No React Three Fiber, no drei, no Framer Motion: plain `three` (already installed for
  the immersive visit) and CSS.
- No 3D on the board, the incident page, the scenario page or the entry page.
- No change to auth, the login action, sessions, the logger, `/api/logs`, grouping, queries' meaning, the
  scenario, routes or the jury text.
- No new font, no third-party anything, no new cookie or storage key.
- None of the brief's profile menu, notifications, 3D tilt cards, holographic radar, waveforms on every
  figure, particles behind data, or mouse parallax on the form.

## Anti-goals (a failure even if it works)

- The form moves, shifts or reflows while someone types (no parallax on the card, no layout shift when the
  scene loads).
- The form waits for the scene: it must be usable on first paint, before `three` has downloaded.
- Text over or beside the scene loses contrast, or the scene is announced to a screen reader or takes focus.
- The scene looks like real incident data. It is decorative (see « Data »).
- Motion that keeps running for someone who asked for reduced motion.
- The board gains motion that repeats on every 5-second auto-refresh.

## Constraints

- **CLAUDE.md change (needs the human's yes, given in this conversation by choosing approach A):** §3 says
  `three` is for the immersive visit only and stays lazy-loaded from `src/app/immersion/`. The pull request
  changes that line to allow the logs login scene too, still lazy-loaded, and says so in its description as
  a shared-file change. Proposed text:
  « Three.js (`three`) is allowed for the immersive visit (`src/app/immersion/`) and the logs login scene
  (`src/app/admin/logs/connexion/_three/`) only, and must stay lazy-loaded (dynamic `import()`) from those
  folders. »
- `three` must only be imported by modules under `connexion/_three/`, reached through a dynamic `import()`
  from a client component, the same pattern as `src/app/immersion/_components/SecurityRoom3D.tsx`. The
  login page's first load must not contain `three`.
- Content Security Policy (`src/lib/security-headers.ts`) already allows what this needs; do not loosen it.
- Errors are never silent: a failed import, a WebGL error or a lost context goes through `clientLogger`
  (`src/lib/logger/client.ts`) and the page falls back. *Design call:* these are logged with
  `clientLogger.warn` (level `warning`), component « Logs · Scène de connexion », never as `error`: the board
  counts only errors in « Erreurs (24 h) » and picks its headline from errors only (`worstIncident`), so a
  juror's laptop losing its WebGL context can never become the crash the board points at. No WebGL,
  Save-Data and reduced motion are modes, not failures: they are not logged.
- The login page is public and comes before authentication.

## Approaches considered

- **A. Real 3D with plain `three`, its code in the logs folder, lazy-loaded on the login page only.**
  Picked. The only option that reads as real 3D (light, depth, glow), it keeps the logs code inside the
  logs module, and `three` is already a dependency. Cost: one line in CLAUDE.md.
- **B. The same scene, its code in `src/app/immersion/_three/`, borrowed by the login** (as Cyber Escape
  borrows the security room). No rule change, but the logs challenge would depend on another owner's folder
  and be harder to present to a jury as its own work. Rejected.
- **C. No WebGL: the existing SVG web in CSS 3D perspective with parallax and glow.** Light and universal,
  but it reads as a tilted drawing, not an object; it does not meet « impress the jury ». Rejected (it
  survives as the fallback).
- The friend's brief (React Three Fiber + Framer Motion, 3D everywhere) was rejected in review: two new
  dependencies against CLAUDE.md, a large scope, motion behind data, invented metrics and non-working UI.

## Design

### Login page layout

```
desktop (≥ 1024 px)                              phone (360 px)
┌──────────────────────────┬───────────────────┐ ┌──────────────────┐
│                          │ ┌───────────────┐ │ │   (web, ~240 px) │
│    3D web (55 %)         │ │ logo          │ │ ├──────────────────┤
│    full height           │ │ Un café, …    │ │ │ logo, title,     │
│                          │ │ Accès admin.  │ │ │ jury line,       │
│                          │ │ jury line     │ │ │ form             │
│                          │ │ form          │ │ │                  │
│                          │ └───────────────┘ │ └──────────────────┘
└──────────────────────────┴───────────────────┘
```

- The scene's box has a fixed size from CSS (not from the scene), so nothing shifts when it loads.
- The card keeps today's content and copy exactly (logo, « Un café, deux sucres, trois erreurs dans les
  logs », « Accès administrateur », the jury line « … identifiant jury, mot de passe indiqué sur l'espace
  jury. », the prefilled « jury » username). The jury password never appears anywhere.
- The card: `panel` at about 60 % with a light backdrop blur and the `thread` hairline. It sits beside the
  scene on desktop and below it on phones, so its text never sits on top of moving pixels. Text contrast is
  checked against the card's solid colour as rendered.

### The scene

- **The web:** 12 spokes on the 24-hour clock (0 h at the top, clockwise, like the board's web), 9 rings
  that sag between spokes, the whole web bellying away from the camera (deeper towards the hub), four anchor
  threads running out of frame. Threads are thin tubes merged into one mesh, in `silk` with a faint `glow`
  emission, so they catch light.
- **Caught errors:** about six drops in the level colours (`bug`, `warning`, `glow`), each a small emissive
  sphere with an additive halo sprite, sized by a made-up occurrence count. The largest (red, around 2 h)
  sends a ripple every ~2.6 s and carries a small red point light that tints nearby threads.
- **Signals:** about five small lights travelling along spokes.
- **Dust:** a few hundred faint points in depth, drifting very slowly.
- **Light:** low ambient, a cool key light, a `glow` rim light, fog towards `night` for depth.
- **Motion:** slow sway; the web turns slightly towards the pointer (eased). Nothing reacts to the form.
- **Colours** come from the « La Toile » tokens (`src/app/admin/logs/_lib/theme.ts`), not new hex values.

### Modes

A small pure function decides the mode from what the browser reports; it is unit-tested.

| Condition | Mode |
|---|---|
| No WebGL, or Save-Data on | **flat**: the static SVG web (`WebMark`), no `three` download |
| `prefers-reduced-motion: reduce` | **still**: the 3D web, one rendered frame, re-rendered only on resize; no sway, ripple, signals, dust drift or pointer follow |
| Otherwise | **live** |

- While `three` downloads, the flat web shows in the same box, then is replaced (a short cross-fade in live
  mode, an instant swap in still mode).
- If the import fails, WebGL throws, or the context is lost: log through `clientLogger`, dispose, show the
  flat web.
- The render loop stops when the tab is hidden and when the scene's box is off screen (an
  `IntersectionObserver`: on phones the band scrolls away while typing).
- Phones (narrow box or coarse pointer): fewer dust points, pixel ratio capped lower.
- Everything is disposed on unmount (geometries, materials, textures, renderer, listeners, observers).
- The scene's box is `aria-hidden` and has no focusable content.

### Data

The scene is **decorative**: the drop positions and sizes are fixed. *Design call:* one shared constant
in the logs folder lists the six drops of the approved spike (hour, distance from the hub, relative size,
level); the scene draws all six, and `WebMark` draws the first four, which are exactly the four it draws
today, so the entry page's picture does not change. *Design call:* no real incident data
on this page, because it is public and shown before login; real data stays behind the login, on the board's
web.

### Login form

- A show/hide password button inside the password field: a real `<button type="button">` with
  `aria-pressed` and a French label that changes (« Afficher le mot de passe » / « Masquer le mot de
  passe »), keyboard reachable, 44 px target, visible focus.
- The submit button keeps « Se connecter » / « Connexion… »; it gets a subtle `glow` light on hover and
  focus (CSS only, off under reduced motion).
- No change to the server action, validation or error message.

### Board polish (`/admin/logs`)

All CSS or tiny components, all in the logs folder, layout unchanged:

1. **Background:** a faint static texture behind the page (a large, very low-contrast web or thread pattern
   at the edges), CSS only, never under text. Panels stay solid enough that every text pair keeps
   ≥ 4.5:1 (checked).
2. **Panels:** the board's panel and table get the same light glass treatment as the login card (slightly
   translucent `panel`, light blur, `thread` hairline), so the two pages read as one product. No shadows,
   no neon borders, no tilt.
3. **Figures count up once:** the « Chiffres clés » numbers count up on first load only, not on each
   5-second refresh; reduced motion shows the final numbers at once; screen readers get the final number.
4. **One real sparkline:** under « Erreurs (24 h) », 24 thin bars of errors per hour over the last 24 hours,
   oldest to newest, from the same table the figure counts. Decorative (`aria-hidden`), since the figure
   and the hour strip already carry the information. *Design call:* hidden in scenario mode, where the
   figure is « Erreurs (partie) » and a 24-hour window means nothing. *Design call:* like the figure above
   it (`getKpis` takes no filters), it ignores the board's filters.

Nothing else on the board changes: the verdict, the web, the hour strip, the filters, the table, the
« Déclencher une erreur » button, auto-refresh and the scenario banner stay as they are.

### Small fix carried along

`WebMark` (`src/app/un-cafe-deux-sucres/WebMark.tsx`) renders unrounded line coordinates that differ by one
float digit between server and browser, causing a hydration warning (seen in the spike). Round them like
the polygons already are.

## Done when

- typecheck, lint, test and build pass; unit tests cover the mode choice and the hour-to-angle geometry
  helper (0 h at the top, clockwise), and the sparkline's hour ordering.
- The login page's initial JavaScript does not include `three` (checked in the build output).
- Checked in a browser, with screenshots: desktop 1280 × 800 and phone 360 px; reduced motion (still
  frame, nothing moves); WebGL unavailable (flat web); keyboard-only login; console clean; the board at
  360 px and desktop, with the count-up once and no motion on refresh.
- `src/app/un-cafe-deux-sucres/README.md` mentions the login scene and its modes; CLAUDE.md §3 is updated.
- One pull request on `feat/logs-3d-login`; the user approves before any merge (a merge deploys
  production).

## Left to the builder

- File and component names; how the shared drop constant and theme colours are imported.
- Exact counts, sizes, speeds and light intensities, within the spike's look.
- How Save-Data, coarse pointer and narrow box are detected.
- The background texture's exact drawing, and the count-up's duration and easing.
- Whether the sparkline needs a new read-only query or can reuse `hourlyCounts` with a 24-hour, error-only
  filter re-ordered to end at the current hour.
