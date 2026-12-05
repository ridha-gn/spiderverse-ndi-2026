# Badge levels and the MVP card Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every counted room the visitor discovers raises their badge's level (1 → 11), and the first entry into the Archives Oubliées plays a cutscene that turns the badge into a gold « MVP » card, saved with the visitor ID.

**Architecture:** A pure progress module (`_lib/progress.ts`) owns the rules (counted rooms, level, merge, who owns the browser's progress). The register (`visitors` table + memory store) gains `rooms` and `mvp`, written through a new `POST /api/visiteurs/progres`. The page (`Immersion.tsx`) applies the rules on room entry and register answers; the engine reprints the badge and plays the cutscene, whose timeline is a pure function.

**Tech Stack:** Next.js 16 route handlers, Drizzle/Neon (raw `sql`), Vitest, three.js (lazy, `src/app/immersion/`).

**Spec:** `docs/superpowers/specs/2026-12-05-badge-levels-mvp-design.md`

## Global Constraints

- All UI text French, accents, « guillemets », NBSP (U+00A0) before ; : ! ? — write files with `newline="\n"` (LF).
- Code, comments, commits in English; commits labelled `musee`, ending `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- No new dependency; sounds synthesised; three.js only under `src/app/immersion/`.
- Every caught error through the logger (`clientLogger` / `withLogging`), never with a name or visitor ID.
- New storage key and new stored data declared in `src/app/conforme/_lib/legal.ts` before use (`conforme.test.ts`).
- Contrast ≥ 4.5:1 on printed text; `prefers-reduced-motion` respected; works at 360 px.
- Local servers only with `DATABASE_URL=postgres://none:none@127.0.0.1:1/none`; never the real database.
- Done = `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` all pass.

## Review Focus

1. A visitor ID typed on a browser holding someone else's progress: local progress is replaced, nothing posted (test in Task 1 `reconcile`).
2. `/progres` with unknown room ids, a non-array `rooms`, or `mvp: "yes"`: ignored / refused with 400, never stored (Task 2 route test).
3. The cutscene skipped mid-way (Échap/E) or entering the archives a second time: ends gold, never replays (Task 4 timeline test + engine guard `mvp already`).
4. Register down during a level-up: the level still rises locally; the failed post is retried by the next reconcile (Task 1 `reconcile` "local has more" case).
5. Existing quest finishers (journal holds `archives`) get `mvp` quietly on load, no cutscene (Task 5).

---

### Task 1: Progress rules and browser storage

**Files:**
- Create: `src/app/immersion/_lib/progress.ts`, `src/app/immersion/_lib/progress.test.ts`
- Modify: `src/app/conforme/_lib/legal.ts` (STORAGE: key `musee-progres-v1`, kind localStorage, why NEEDED, where « Visite en 3D », what « Les salles que vous avez visitées en 3D et votre carte MVP, pour le niveau de votre badge. », duration « Jusqu’à ce que vous l’effaciez ou supprimiez votre profil. »)

**Interfaces:**
- Produces:
  - `COUNTED_ROOMS: readonly string[]` = `["espace","sante","planete","numerique","societe","galerie-archives","galerie-table","galerie-mur","couloir-garde","archives"]`
  - `type Progress = { owner: string | null; rooms: string[]; mvp: boolean }`; `EMPTY: Progress` (owner null, [], false)
  - `levelFor(rooms: readonly string[]): number` → `1 + count of distinct counted rooms`
  - `withRoom(p: Progress, id: string): Progress` (same object when uncounted or known)
  - `merge(a, b): { rooms, mvp }` — union in `COUNTED_ROOMS` order, `mvp = a.mvp || b.mvp`
  - `parseProgress(raw: unknown): Progress` — drops unknown ids and bad shapes, never throws
  - `reconcile(local: Progress, visitor: { code: string; rooms: string[]; mvp: boolean }, how: "new" | "existing"): { progress: Progress; post: { rooms: string[]; mvp: boolean } | null }`
  - `loadProgress(): Progress`, `saveProgress(p: Progress): void`, `clearProgress(): void` (localStorage `musee-progres-v1`, errors to `clientLogger.exception("Musée · Badge visiteur", …)`)

- [ ] **Step 1: Write the failing tests** in `progress.test.ts`:
  - `levelFor([])` → 1; all ten → 11; `["sante","sante","rotonde"]` → 2.
  - `withRoom(EMPTY,"accueil")` returns the same object; `withRoom(EMPTY,"sante").rooms` → `["sante"]`.
  - `merge({rooms:["mur"…]})`: order follows `COUNTED_ROOMS` (`merge({rooms:["archives"],mvp:false},{rooms:["espace"],mvp:true})` → `{rooms:["espace","archives"], mvp:true}`).
  - `parseProgress(null)`, `parseProgress("x")`, `parseProgress({rooms:"a"})` → `EMPTY`; unknown ids dropped; `mvp:"yes"` → false.
  - `reconcile` cases: new badge takes guest progress (`owner` = code, `post` = local rooms/mvp when non-empty, null when empty); existing badge with same owner and local ⊂ server → post null, progress = server's; same owner and local has a room the server lacks → post = merged; guest or other owner → progress = server's owned by code, post null.
- [ ] **Step 2:** `npx vitest run src/app/immersion/_lib/progress.test.ts` — Expected: FAIL (module missing).
- [ ] **Step 3:** Implement `progress.ts`; add the STORAGE line in `legal.ts`.
- [ ] **Step 4:** Run the test file and `npx vitest run src/app/conforme` — Expected: PASS.
- [ ] **Step 5:** Commit `feat(musee): badge progress rules and storage`.

### Task 2: Register, API and client

**Files:**
- Modify: `src/app/immersion/_lib/visitor.ts` (`Visitor` gains `rooms: string[]; mvp: boolean`), `src/app/immersion/_lib/server/visitors-store.ts`, `src/app/immersion/_lib/server/visitors-http.ts` (LIMITS `progress: { calls: 60, windowMs: 60_000 }`), `src/db/schema.ts` (`rooms: text("rooms").array().notNull().default(sql\`'{}'::text[]\`)`, `mvp: boolean("mvp").notNull().default(false)`), `src/app/immersion/_lib/visitor-client.ts`, `src/app/conforme/_lib/legal.ts` (processing `badge-visiteur` data: add « les salles que vous avez visitées et votre carte MVP »), existing tests that build `Visitor` literals.
- Create: `drizzle/0003_visitor_progress.sql` (two `ALTER TABLE "visitors" ADD COLUMN IF NOT EXISTS …`), `src/app/api/visiteurs/progres/route.ts`, tests in `src/app/api/visiteurs/route.test.ts` and `visitors-store.test.ts`.

**Interfaces:**
- Consumes: `merge`, `levelFor`, `COUNTED_ROOMS` from Task 1.
- Produces:
  - `VisitorStore.progress(code: string, add: { rooms: string[]; mvp: boolean }, now: Date): Promise<Visitor | null>` — merges, never removes, sets `level = levelFor(rooms)`, refreshes `last_seen_at`, null when unknown/expired. Database: `update visitors set rooms = <merged>, mvp = mvp or $mvp, level = …` computed with SQL (`array(select distinct unnest(rooms || $rooms::text[]))`) then the returned rows normalised through `merge` for order; `ensureTable` also runs the two `alter table … add column if not exists`.
  - `create`/`find` return `rooms` and `mvp` too.
  - Route `POST /api/visiteurs/progres` body `{ code, rooms, mvp }`: `guard(request,"progress")`, `normaliseCode`; `rooms` must be an array of strings (else 400 « Progression illisible. »), filtered to counted ids; `mvp` must be boolean (else 400); 404 « Aucun badge ne porte ce numéro. »; 200 visitor. Wrapped in `withLogging("Musée · Visiteurs · API", …)`.
  - Client: `sendProgress(code: string, add: { rooms: string[]; mvp: boolean }, fetcher = fetch): Promise<Answer>`; `answer()` parses `rooms` (array, else []) and `mvp` (=== true).

- [ ] **Step 1: Failing tests:** memory store `progress` merges and never removes (`rooms ["sante"]` then `["espace"]` → `["espace","sante"]`, level 3; `mvp true` then `false` stays true; unknown code → null); route: 400 on `rooms:"x"`, 400 on `mvp:"yes"`, unknown ids dropped, 404 unknown code, 200 returns `level`; client `answer` maps `rooms`/`mvp`.
- [ ] **Step 2:** `npx vitest run src/app/api/visiteurs src/app/immersion/_lib` — Expected: FAIL.
- [ ] **Step 3:** Implement store, migration, schema, route, client, legal line.
- [ ] **Step 4:** Same command — Expected: PASS; `npm run typecheck` — Expected: 0 errors.
- [ ] **Step 5:** Commit `feat(musee): the register keeps rooms visited and the MVP card`.

### Task 3: Badge faces, level for guests, the gold card

**Files:**
- Modify: `src/app/immersion/_three/badge-face.ts` (+ test), `src/app/immersion/_three/textures.ts` (`badgeTexture`), `src/app/immersion/_three/badge.ts` (`printBadges` sets metalness 0.5 / roughness 0.3 on the face material when `mvp`, back to 0 / 0.42 otherwise).

**Interfaces:**
- Produces: `BadgeFace = { name: string | null; code: string | null; level: number; mvp: boolean }` (name null = guest « VISITEUR »). `badgeLines(face)` → `{ name, code, level: "Niveau N", title: "CARTE MVP" | null }`. `badgeTexture(face?: BadgeFace)`: no face → today's guest card; guest face → guest card with the level chip in place of « Laissez-passer · toutes les salles »; personal face → today's personal card; `mvp` → gold card (gold gradient, « CARTE MVP » band, name or « VISITEUR », ID when present, level chip, « Archives Oubliées · 2046 »; text `#3a2604`-ish on gold, ≥ 4.5:1 — check with the contrast helper if the repo has one, else compute in the test).
- `printBadges(root, face: BadgeFace | null)` unchanged signature.

- [ ] **Step 1: Failing tests:** `badgeLines({name:null,code:null,level:3,mvp:false})` → name « VISITEUR », code null, level « Niveau 3 », title null; `mvp:true` → title « CARTE MVP »; a contrast test of the gold palette ≥ 4.5.
- [ ] **Step 2:** `npx vitest run src/app/immersion/_three/badge-face.test.ts` — Expected: FAIL.
- [ ] **Step 3:** Implement; update callers of `BadgeFace` (engine `setVisitor`, `Immersion.tsx` call sites pass `mvp` and progress level — Task 5 wires the real values; here pass `mvp: false` and the visitor's level so the build stays green).
- [ ] **Step 4:** Test file PASS; `npm run typecheck` 0 errors.
- [ ] **Step 5:** Commit `feat(musee): guest badges show a level, and the gold MVP card`.

### Task 4: The cutscene and room ids from the engine

**Files:**
- Create: `src/app/immersion/_three/mvp-cutscene.ts` (+ `mvp-cutscene.test.ts`)
- Modify: `src/app/immersion/_three/engine.ts`, `src/app/immersion/_three/sound.ts` (cue `"gold"`: a short rising chime, synthesised like the others)

**Interfaces:**
- Produces:
  - `MVP_SECONDS = 4.5`, `MVP_REDUCED_SECONDS = 0.6`; `mvpFrame(t: number, reduced: boolean): { lift: number; sweep: number | null; gold: number; sparkle: number; done: boolean }` — full: lift 0→1 over 0–0.8 s, sweep x from −0.2 to 1.2 over 1.0–2.6 s (null outside), gold = sweep position clamped 0..1 (1 after), sparkle > 0 only 1.6–3.2 s, lift back 1→0 over 3.7–4.5 s, done at ≥ 4.5; reduced: lift 0, sweep null, sparkle 0, gold 0→1 over 0.6 s, done at ≥ 0.6.
  - `MuseumEvents.onArea(name: string, id: string)` (second argument new; the rotunda's id is `"rotonde"`).
  - `MuseumApi.playMvp(): void` — no-op if already gold; freezes move/look keys like `talking`; Échap/E (and a tap) jump to the end; at the end the worn badge is gold and `events.onMvpDone?.()` fires.
  - `state().badge.mvp: boolean`, `state().cutscene: "mvp" | null`.
- Engine work: during the cutscene the hand carries the badge (`hand.carry("badge")`, restored to the previous carried item after); the held card's face shows the gold texture blended by `sweep` (simplest: a second face plane with the gold texture whose `alphaMap`/clipping follows `sweep`, or swap at gold ≥ 0.5 with a bright sweep band — builder's choice) plus a few additive sparkle sprites; reduced motion fades the worn card instead. The DOM caption is the page's (Task 5).

- [ ] **Step 1: Failing tests** for `mvpFrame`: t=0 lift 0; t=2 sweep in (0,1); t=4.5 done, gold 1; reduced t=0.3 gold≈0.5, sweep null, done at 0.6; t past end clamps.
- [ ] **Step 2:** `npx vitest run src/app/immersion/_three/mvp-cutscene.test.ts` — Expected: FAIL.
- [ ] **Step 3:** Implement `mvp-cutscene.ts`, then the engine/sound changes.
- [ ] **Step 4:** Test PASS; `npm run typecheck`, `npm run lint` clean; existing engine-related tests still pass (`npm test`).
- [ ] **Step 5:** Commit `feat(musee): the MVP cutscene`.

### Task 5: The page wires it all, docs

**Files:**
- Modify: `src/app/immersion/_components/Immersion.tsx`, `src/app/immersion/_components/Reglages.tsx`, `docs/MUSEUM_SPEC.md` (Badge paragraph: levels, counted rooms, MVP, storage), `src/app/immersion/README.md` (new files).

**Behaviour (spec § Page logic):**
- A `progressRef` (engine callbacks keep the first-render closure: read refs) initialised from `loadProgress()`; if `hasQuestStep("archives")` and not `mvp`, set `mvp` quietly and save.
- `face()` = `{ name: profile?.name ?? null, code: profile?.code ?? null, level: levelFor(progress.rooms), mvp: progress.mvp }`, pushed with `api.current?.setVisitor(face)` at start, on every progress change and in `handOver` (replacing today's literal). Guests now pass a face too (`setVisitor(null)` only before the engine knows anything).
- Register answers (`handOver` "new" / "saved" / "typed", and `recogniseQuietly`): `reconcile(local, visitor, how === "new" ? "new" : "existing")`; save; if `post`, `sendProgress` (result's visitor becomes `profile`). A quiet lookup answering not-found clears progress owned by that code.
- `enterArea(name, id)`: if `withRoom` changes progress → save, `sendProgress(code, {rooms:[id], mvp:false})` when registered (failure: `clientLogger.warn` without the code; nothing else), reprint, `say("Niveau N · nouvelle salle : <name>")` — except for `archives` on the MVP entry, where the cutscene's caption is the one message.
- Quest `enter` archives, first time and not `mvp`: progress gets `mvp` (save, post), then `api.current?.playMvp()`; the caption « Carte MVP » / « Vous avez trouvé les Archives Oubliées » shows (aria-live « Votre badge devient la carte MVP. ») until `onMvpDone`.
- Keys ignored while `state().cutscene` (like `talking`), except Échap/E which the engine handles.
- `deleteProfile` also `clearProgress()` and reprints a level-1 guest face.
- Réglages « Votre badge »: « Niveau N · X salles sur 10 » and, when earned, « Carte MVP » (new prop `progress: { level: number; rooms: number; mvp: boolean }`).

- [ ] **Step 1:** Add a small test if a pure helper appears (e.g. the level-up line `levelLine(level, roomName)` in `progress.ts` → « Niveau 4 · nouvelle salle : Salle Santé »); watch it fail, then pass.
- [ ] **Step 2:** Wire `Immersion.tsx` and `Reglages.tsx`; update docs.
- [ ] **Step 3:** `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` — Expected: all pass.
- [ ] **Step 4:** Commit `feat(musee): rooms raise the badge level, the archives give the MVP card`.

### Task 6: Proof in a real browser (controller)

- [ ] Start the prod build with the dummy `DATABASE_URL`, drive headless Edge on CDP port 9444: check in as a new visitor → enter Salle Santé → badge « Niveau 2 », notice shown; reload → still Niveau 2; reach the archives (debug teleport if available) → `state().cutscene === "mvp"`, screenshots mid-sweep and after, `state().badge.mvp === true`; enter again → no replay; Échap skip works; reduced-motion run; 360 px screenshot; no console errors.
- [ ] Open the PR (`musee`), body with tests, screenshots, TODOs; stop and ask before merging.
