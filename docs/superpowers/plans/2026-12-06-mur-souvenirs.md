# Le Mur de l'Oubli — falling memories, wall of years, lullaby, L'Effaceur: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the museum's brick-breaker (on `/mur` and on the 3D hall's screen) a story arc: bricks laid out by year, each broken brick's photo falling to be caught into an album, the hall's lullaby played note by note, more punch, and L'Effaceur as a final boss.

**Architecture:** Every rule goes into the shared rules engine `src/app/(app)/mur/_lib/wall.ts` (no drawing, played whole by Vitest); shared drawings go into `art.ts`; the `/mur` component and the 3D screen (`arcade-game.ts` → `mur-screen.ts`, events voiced in `Immersion.tsx#onArcade`) only draw, sound and announce.

**Tech Stack:** Next.js App Router, TypeScript strict, canvas 2D, Web Audio, Vitest. three.js only in `src/app/immersion/`.

**Spec:** `docs/superpowers/specs/2026-12-06-mur-souvenirs-design.md`

## Global Constraints

- User-facing text in French with accents, « guillemets », NBSP (` ` / `&nbsp;`) before ; : ! ? — code, comments, commits in English; files LF.
- Imagined exhibits always say « imaginé » / « Souvenir du futur — imaginé »; no fact outside `src/content/`.
- Reduced motion: no shake, no slow motion, no sway or fly arc drawn, no Effaceur wobble. 360 px wide must work.
- Errors through `clientLogger` (`COMPONENT = "Musée · Mur de l’Oubli"`). No new storage key, no new dependency, no file asset.
- Commits: `feat(casse): …` for `src/app/(app)/mur/`, `docs/`, `CREDITS.md`, `conforme/_lib/legal.ts` wording; `feat(musee): …` for `src/app/immersion/`. End each message with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Definition of done: `npm run typecheck`, `npm run lint`, `npm test`, `npx next build --webpack` (the worktree's `node_modules` is a junction; Turbopack refuses it).
- Other sessions edit `Immersion.tsx` and `engine.ts` (PR #55): keep changes there to the few lines named here.

## Review Focus

1. The wall is down and only photos are falling (`stage: "vide"`, no balls): this must **not** count as a lost ball. Expected: no life lost, `gagne`/Effaceur once the items are gone. → test in Task 4.
2. A fog brick broken during the fight: no photo, no note, no second `rangee` for a room already cleared. → test in Task 5.
3. « Les ciseaux » (up to 6 balls) during the fight and with photos falling: every ball can hit the Effaceur; the Effaceur loses only 1 hp per frame per ball hit. → test in Task 5.
4. Slow mode makes the fight gentler (hp 5, slower fog and erasers). → test in Task 5.
5. Pausing (P, tab hidden, walking away in 3D) while photos fall or during the fight freezes everything (the views simply stop calling `step`). → checked in the browser in Task 9.

---

### Task 1: The lullaby's notes and bells

**Files:**
- Create: `src/app/(app)/mur/_lib/song.ts`, `src/app/(app)/mur/_lib/song.test.ts`
- Modify: `src/app/(app)/mur/_lib/sound.ts`, `src/app/(app)/mur/_lib/sound.test.ts`

**Interfaces:**
- Produces: `TUNE: readonly number[]` (MUR_SONG.lead without the 0 rests, 26 notes), `noteAt(n: number): number` (= `TUNE[n % TUNE.length]`), `chordAt(n: number): number[]` (the chord of the bar the n-th tune note is in, from `MUR_SONG.chords`, bar = position of that note in `lead` / `stepsPerBar(MUR_SONG)`), `playBell(frequency: number): void`, `playChord(frequencies: readonly number[]): void` (both no-ops without an audio context, like `playSound`).
- Consumes: `MUR_SONG`, `stepsPerBar` from `src/app/immersion/_three/mur-song.ts` (stays there).

- [ ] **Step 1: Write the failing tests** in `song.test.ts`: `TUNE.length === 26`; `TUNE.every(hz => hz > 0)`; `noteAt(0) === MUR_SONG.lead[0]`, `noteAt(26) === noteAt(0)`; `chordAt(0)` equals `MUR_SONG.chords[0]`; `chordAt(TUNE.length - 1)` equals `MUR_SONG.chords[7]`. In `sound.test.ts` add: `playBell(440)` and `playChord([440, 550])` do not throw without `AudioContext`.
- [ ] **Step 2: Run** `npx vitest run src/app/\(app\)/mur/_lib/song.test.ts src/app/\(app\)/mur/_lib/sound.test.ts` — Expected: FAIL (module not found / not exported).
- [ ] **Step 3: Implement** `song.ts`, and in `sound.ts` `playBell` (two sines at f and 2.01·f, 10 ms attack, ~1.6 s exponential decay, volume ≈ 0.12, plus one quiet echo 0.36 s later at ≈ 35 %) and `playChord` (the chord's notes as soft sines, ≈ 1.2 s, volume ≈ 0.05 each). Keep `playSound("casse")` for the « casse » page mode.
- [ ] **Step 4: Run the same command** — Expected: PASS.
- [ ] **Step 5: Commit** `feat(casse): the lullaby's notes as bells for the Mur`.

### Task 2: The wall as a timeline

**Files:**
- Modify: `src/app/(app)/mur/_lib/wall.ts`, `wall.test.ts`, `src/app/(app)/mur/_lib/art.ts` (`yearAt`), `art.test.ts`

**Interfaces:**
- Produces (in `wall.ts`): `TIME = { top: 96, bottom: 440, brick: 22, gap: 3 } as const`; `yearY(year: number): number` (2046 → `TIME.top`, 2006 → `TIME.bottom`, linear, not clamped); `placeOnTimeline(bricks: MurBrick[], columns: readonly { key: string; x: number; w: number }[], keyOf: (b: MurBrick) => string, size: { h: number; maxLaneW?: number }): void` (sets `x, y, w, h` in place); `createMur` now lays its bricks with one column per room (`columns` from `SIDE`, `GAP` and the number of rooms; `size.h = TIME.brick`). `MurBrick` gains `fog?: boolean` (used in Task 5). `rows` and `rowOrder` stay (rows = rooms, used for `rangee`).
- Produces (in `art.ts`): `yearAt(y)` becomes the inverse of `yearY`, rounded, clamped to 2006–2046.
- Lane rule (the algorithm the tests do not fully determine): in a column, sort its bricks by year then id; each brick's `y = yearY(year) − h/2`; it takes the first lane whose previous brick satisfies `prev.y ≥ y + h + TIME.gap`, else opens a new lane; the column is then split into `n` equal lanes (`laneW = min(maxLaneW ?? ∞, (w − (n−1)·4) / n)`, lanes centred in the column).

- [ ] **Step 1: Write the failing tests** in `wall.test.ts` (`describe("the wall of years")`), on the real museum (`fresh()`): no two bricks overlap (rect intersection, strict); every brick inside `0..FIELD.w` and `TIME.top − TIME.brick ≤ y`, `y + h ≤ TIME.bottom + TIME.brick`; for every brick `Math.abs(yearAt(b.y + b.h / 2) − year) ≤ 1`; every `futur` brick's centre is above `yearY(2026.5)`; the bricks of one room share one column (all their centres within that column's x range); `placeOnTimeline` with one column of width 752 and `maxLaneW: 108` on the 7 bricks of `espace` gives no overlap and lane width ≤ 108. Update the first test (« one row per room ») so it checks one column per room instead of rows; keep the `shoot`/`breakBrick` helpers (they aim at each brick's own position).
- [ ] **Step 2: Run** `npx vitest run src/app/\(app\)/mur/_lib` — Expected: the new tests FAIL.
- [ ] **Step 3: Implement** `TIME`, `yearY`, `placeOnTimeline`, the new `createMur` layout, and the new `yearAt`.
- [ ] **Step 4: Run** `npx vitest run src/app/\(app\)/mur/_lib` — Expected: PASS (fix any old test that assumed row positions only by changing what it asserts about position, never the rule it checks).
- [ ] **Step 5: Commit** `feat(casse): the wall stands as a timeline, each brick at its year`.

### Task 3: Combos, the note counter and the last brick, in the rules

**Files:**
- Modify: `wall.ts`, `wall.test.ts`, `src/app/immersion/_three/arcade-game.ts`, `arcade-game.test.ts`

**Interfaces:**
- Produces (`wall.ts`): `Mur` gains `chain: number`, `bestChain: number`, `notes: number`; `MAX_COMBO = 5` moves here (re-exported by `arcade-game.ts`); event `casse` becomes `{ type: "casse"; id: string; note: number }` (`note` = `mur.notes` before it is incremented; fog bricks: Task 5); new event `{ type: "combo"; n: number; points: number; id: string }` emitted after the `casse` from the 2nd brick of a rally, adding `POINTS.casse × (min(n, 5) − 1)` to the score; `chain` resets on `raquette` and `balle-perdue`. `lastBrickNear(mur: Mur, reach = 90): boolean` — true when some room has exactly one alive non-fog brick and a ball is within `reach` of its centre moving towards it (`dot(velocity, centre − ball) > 0`).
- `arcade-game.ts`: `applyCombo` is removed; `Game.chain/bestChain/opened` read from / are fed by the mur (`opened` still counts `casse` events); `buildLevel` carries `notes` and `bestChain` like `score` and `lives`, and lays the room's cases with `placeOnTimeline(mur.bricks, [{ key: room, x: 24, w: FIELD.w − 48 }], (b) => b.room, { h: 60, maxLaneW: 108 })` instead of `layout()` (delete `layout` and its `CASE` constants).

- [ ] **Step 1: Write the failing tests**: in `wall.test.ts` — breaking 3 bricks in one rally (`breakBrick` 3 times without touching the paddle) emits `combo` with `n` 2 then 3 and the score equals `3·(POINTS.casse) + POINTS.casse·(1 + 2) + touches`; a `raquette` resets `chain` to 0; `casse` events carry `note` 0, 1, 2 in order; `lastBrickNear` is true with one brick left in a room and a ball 50 units under it going up, false when it goes down, false with two left. In `arcade-game.test.ts` replace the `applyCombo` tests by the same rule through `advanceGame`, and change the layout test to the timeline (no overlap, lane width ≤ 108, inside the field).
- [ ] **Step 2: Run** `npx vitest run src/app/\(app\)/mur src/app/immersion/_three/arcade-game.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** in `wall.ts`, then switch `arcade-game.ts` and `mur-screen.ts` (`game.chain` stays readable through the mur) to it.
- [ ] **Step 4: Run** the same command — Expected: PASS.
- [ ] **Step 5: Commit** `feat(casse): combos and the tune's counter in the Mur's rules` (wall files) and `feat(musee): the 3D wall plays its rooms as timelines and uses the shared combos` (immersion files).

### Task 4: Catch the memory, and the album

**Files:**
- Modify: `wall.ts`, `wall.test.ts`, `src/app/(app)/mur/_lib/prefs.ts`, create `src/app/(app)/mur/_lib/prefs.test.ts`, `src/app/conforme/_lib/legal.ts` (one `what` text)

**Interfaces:**
- Produces (`wall.ts`): `MEMORY = { size: 56, fall: 110, sway: 18, rate: 2.2 } as const`; `type Memory = Rect & { id: string; x0: number; age: number; seed: number }`; `Mur.memories: Memory[]`; `POINTS.souvenir = 100`; events `{ type: "souvenir"; id: string }`, `{ type: "oublie"; id: string }`; `Mur.stage: "mur" | "vide" | "effaceur"` (starts `"mur"`); `createMur(specs, rooms, { slow, effaceur?: boolean })`.
- Rules: a non-`POWERS`, non-fog `casse` pushes a memory centred on the brick; each step (in `pret` and `jeu`, before the `pret` early return) memories and bonuses fall, a memory's `x = clamp(x0 + sin(age·MEMORY.rate + seed·2π)·MEMORY.sway)`; touching the paddle → `souvenir` + points; `y > FIELD.h` → `oublie`. Catching a bonus capsule also emits `souvenir` with its `from`. When the last non-fog brick breaks: `stage = "vide"`, `balls = []`, no life lost while `stage === "vide"`; once `memories` and `falling` are both empty: `effaceur` option → Task 5's `startEffaceur(mur)`, else `phase = "gagne"` + `gagne`. A lost ball (`balle-perdue`) no longer clears `memories` (it still clears bonuses, as today).
- Produces (`prefs.ts`): `MurPrefs.album: string[]`; `parsePrefs` keeps only strings matching `/^[a-z]+-(0[1-9]|f[12])$/`, deduped, max 64; `addToAlbum(prefs: MurPrefs, id: string): MurPrefs` (same object when already there).
- `legal.ts`: `musee-mur-v1` `what` → « Vos réglages, records et album du Mur de l’Oubli. ».

- [ ] **Step 1: Write the failing tests** (`describe("catch the memory")`): breaking a plain brick adds one memory at the brick's centre; breaking `espace-05` adds none (bonus instead); a memory left alone produces `oublie` with its id once below the field and is removed; moving the paddle under it (`aim` = memory x each frame) produces `souvenir` and `+POINTS.souvenir`; after a `balle-perdue` the memory is still falling and moves during `pret`; breaking every brick of a museum wall (`effaceur: false`) with a memory still falling: no `gagne` yet, `balls` empty, `lives` unchanged for 3 s of steps, then `oublie` then `gagne`. `prefs.test.ts`: `parsePrefs({ album: ["espace-01", "espace-01", "x", 3, "societe-f2"] }).album` equals `["espace-01", "societe-f2"]`; old stored prefs without `album` parse to `album: []`; `addToAlbum` is idempotent. Run `npx vitest run src/app/conforme` too.
- [ ] **Step 2: Run** `npx vitest run src/app/\(app\)/mur src/app/conforme` — Expected: new tests FAIL.
- [ ] **Step 3: Implement** in `wall.ts`, `prefs.ts`, `legal.ts`.
- [ ] **Step 4: Run** `npx vitest run src/app/\(app\)/mur src/app/conforme src/app/immersion/_three/arcade-game.test.ts` — Expected: PASS (the 3D rooms now end after their photos: adjust `clearRoom` in `arcade-game.test.ts` to also empty `memories`/`falling`).
- [ ] **Step 5: Commit** `feat(casse): each broken brick's photo falls, to be caught into the album`.

### Task 5: L'Effaceur

**Files:**
- Modify: `wall.ts`, `wall.test.ts`

**Interfaces:**
- Produces: `EFFACEUR = { w: 130, h: 64, y: 44, hp: 8, hpSlow: 5, fogEvery: 4, fogEverySlow: 6, fogMax: 6, eraserEvery: 3, eraserEverySlow: 5, eraserFall: 200, shrink: 5, shrinkTo: 0.6 } as const`; `Mur.effaceur: (Rect & { hp: number; max: number; t: number; fog: number; eraser: number; hurt: number }) | null`; `Mur.erasers: Rect[]`; `Mur.shrink: number` (seconds left); `POINTS.effaceur = 100`, `POINTS.vaincu = 1000`, `POINTS.brouillard = 10`; events `{ type: "effaceur-arrive" }`, `{ type: "renfort" }`, `{ type: "effaceur-touche"; hp: number }`, `{ type: "brouillard"; id: string }`, `{ type: "gomme" }`, `{ type: "effaceur-vaincu" }`; `startEffaceur(mur: Mur): MurEvent[]` (stage `"effaceur"`, `lives = max(lives, 2)` with `renfort` when raised, phase `pret` with a resting ball, memories/bonuses cleared, returns `[effaceur-arrive, renfort?]`).
- Rules: `x = FIELD.w/2 − w/2 + sin(t·0.7)·(FIELD.w/2 − w/2 − 20)`, `y = EFFACEUR.y − h/2 + sin(t·1.9)·8` (time only advances in `jeu`); it is the last target given to `advance()` (index `bricks.length`): a hit → `hp − 1`, `hurt = 0.3`, points, `effaceur-touche`; `hp === 0` → `effaceur-vaincu`, `+POINTS.vaincu`, erasers and fog cleared, `phase = "gagne"`, `gagne`. Fog: every `fogEvery` s, if fewer than `fogMax` fog bricks are alive, the first dead slot in a fixed pseudo-random order (seeded by the brick id and a counter, no `Math.random`) comes back `alive, fog: true, left = max = 1` → `brouillard`. A fog brick that breaks gives `POINTS.brouillard`, no memory, no `note`, no `combo`, never a second `rangee` (`rangee` only if the room is not yet in `cleared`). Erasers: every `eraserEvery` s one falls from the Effaceur's centre; touching the paddle → `shrink = EFFACEUR.shrink`, `gomme`; paddle width = `base × (wide ? 1.6 : 1) × (shrink > 0 ? 0.6 : 1)`. A lost ball in the fight: one life as usual, `hp` and fog stay, erasers and `shrink` cleared.

- [ ] **Step 1: Write the failing tests** (`describe("L’Effaceur")`): on `/mur` rules (`effaceur: true`) clearing every brick (and letting the photos fall) gives `effaceur-arrive` and `stage === "effaceur"`; with 1 life left `renfort` and `lives === 2`; 8 balls shot into the Effaceur (place a ball under its rect going up, step) give `effaceur-touche` hp 7…0, then `effaceur-vaincu` and `gagne`, score up by `8·100 + 1000`; with `slow: true` the hp is 5; after `fogEvery` s of play one dead brick is alive with `fog`; breaking it gives no memory, no `rangee`, `+10`; an eraser stepped onto the paddle gives `gomme` and `paddle.w === Math.round(base × 0.6)`; losing the ball keeps `hp`, clears erasers and shrink; two balls hitting it in one frame take 2 hp (each ball's hit counts once).
- [ ] **Step 2: Run** `npx vitest run src/app/\(app\)/mur/_lib/wall.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** in `wall.ts`.
- [ ] **Step 4: Run** `npx vitest run src/app/\(app\)/mur src/app/immersion/_three` — Expected: PASS.
- [ ] **Step 5: Commit** `feat(casse): L’Effaceur, the final fight of the Mur`.

### Task 6: The drawings

**Files:**
- Modify: `src/app/(app)/mur/_lib/art.ts`, `art.test.ts`

**Interfaces:**
- Produces: `drawPhoto(ctx, picture, at, info: { year; futur; forgotten?: boolean }, alpha)` — `forgotten` draws it greyscale (`ctx.filter = "grayscale(1) brightness(0.75)"`, reset after) with « oublié » in place of the year; `drawFallingPhoto(ctx, picture, memory: Memory, info: { year; futur }, options: { time: number; reduced: boolean })` (a `drawPhoto` of `MEMORY.size` centred on the memory, tilted `sin(age·2.2)·0.25` unless reduced); `drawEffaceur(ctx, e: NonNullable<Mur["effaceur"]>, options: { time: number; reduced: boolean })` (ink blot with a wobbling edge, two white eyes, a pink eraser; lighter while `hurt > 0`; stays inside its rect + 10 %); `drawFog(ctx, b: MurBrick)` (grey slab with ░); `drawEraser(ctx, r: Rect)`; `drawTimeScale(ctx, options: { x: number; size: number })` (ticks and labels 2006 2016 2026 2036 2046 at `yearY`, the dashed « aujourd’hui » line at `yearY(2026.5)` across the field, and « ↑ imaginé · réel ↓ » at its right end, text with the outlined style of `yearText`); `drawHealth(ctx, e, options: { x: number; y: number })` (« L’EFFACEUR » and `max` pips, `hp` lit).

- [ ] **Step 1: Write the failing tests** with the existing `recorder()`: `drawEffaceur` points all within its rect grown by 15 %; `drawTimeScale` writes the texts `2006`, `2026`, `2046` and « aujourd’hui » ; `drawPhoto(..., { forgotten: true })` writes « oublié » and not the year; `drawHealth` with hp 3 of 8 draws 8 pips.
- [ ] **Step 2: Run** `npx vitest run src/app/\(app\)/mur/_lib/art.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** the drawings (colours: night `#0f1224`, ink `#14172b`, teal `#14b8a6`, lavender `#8b84f5`, amber `#f59e0b`, eraser pink `#f9a8d4`).
- [ ] **Step 4: Run** the same command — Expected: PASS.
- [ ] **Step 5: Commit** `feat(casse): drawings for the falling photos, the scale of years and L’Effaceur`.

### Task 7: The `/mur` page

**Files:**
- Modify: `src/app/(app)/mur/_components/MurDeLOubli.tsx`, `src/app/(app)/mur/page.tsx` (album data), `src/app/(app)/mur/README.md`, `docs/CASSE_SITE_SPEC.md`

**Interfaces:**
- Consumes: Tasks 1–6. `createMur(specs, order, { slow, effaceur: true })`.
- `page.tsx` passes nothing new (the album uses `bricks` already passed, with `title`, `year`, `kind`, `room`, `icon`).

- [ ] **Step 1: Wire the events** in `handle()`: `casse` → `playBell(noteAt(e.note))` (replaces `sound("casse")`), shake `4 + min(chain, 5)·1.5` (field units, decays `exp(−dt·9)`), ~9 debris with gravity 600 u/s² and spin, `navigator.vibrate?.(12)` (touch device = `matchMedia("(pointer: coarse)")`, only when sound is on and motion not reduced), caption « Photo : title (year)[ · Souvenir du futur — imaginé] »; `combo` → floating « COMBO ×n +points »; `souvenir` → `updatePrefs(p => addToAlbum(p, e.id))`, float « Souvenir retrouvé +100 », fly-to-album animation, vibrate 30, caption « Souvenir retrouvé : title. »; `oublie` → grey « oublié » print fading 2 s at the bottom, caption « Souvenir oublié : title. On le retrouvera à la prochaine partie. »; `rangee` → `playChord(chordAt(mur.notes − 1))`, vibrate `[40, 30, 40]`; `effaceur-arrive` → message « L’Effaceur arrive : il efface le passé. Touchez-le huit fois. » (« cinq » in slow mode); `renfort` → « Le musée vous rend une balle. »; `effaceur-touche` → `sound("bonus")`, « Touché ! Encore {hp}. »; `brouillard` → nothing spoken; `gomme` → `sound("perdue")`, « Une gomme ! La raquette rétrécit. »; `effaceur-vaincu` → `sound("gagne")`, « L’Effaceur est vaincu. Le musée est sauvé ! ». `perdu` during the fight: « L’Effaceur s’enfuit… Vos souvenirs sauvés le restent. ».
- [ ] **Step 2: Slow motion**: each frame `const slow = !reduced && lastBrickNear(mur)`; while it holds (max 1.2 s per brick, then 0.5 s cooldown) call `step` with `dt × 0.3` and draw a dark vignette and « DERNIÈRE VITRINE ».
- [ ] **Step 3: Draw**: `drawTimeScale` at the left edge, room names under the columns (`ctx` text, 14 u, `#b8bce0`), falling photos (`drawFallingPhoto`, under bonuses, paddle and moon), forgotten prints, fog bricks, erasers, the Effaceur and `drawHealth` (top-left), album strip at the top right (last 6 thumbnails at 22 u + « Album n / 35 »), debris, floats, vignette. The old `photo` pop (`PHOTO_SECONDS`, `photoPlace`) is removed from this view.
- [ ] **Step 4: Page text**: HUD adds « Album » `n / 35`; the end card says « Le musée est sauvé » when the Effaceur is beaten, adds « Souvenirs retrouvés : n » and « Meilleur combo : ×n »; new section « Votre album » under « Derrière le mur » (35 slots in room order; caught = 48 px thumbnail, year, « imaginé » for futur, link to `/salles/{room}#{id}`, `alt` = title; not caught = dashed frame, `sr-only` « Pas encore retrouvé »); « Comment jouer » items rewritten: 1) controls; 2) « Le mur est une frise : chaque objet est à la hauteur de son année. Les souvenirs du futur (pointillés) sont en haut, derrière le passé. » ; 3) « Quand un objet casse, sa photo tombe : attrapez-la avec la raquette pour la ranger dans votre album. » ; and one line « Au sommet vous attend L’Effaceur : touchez-le huit fois pour sauver le musée. ». README and `CASSE_SITE_SPEC.md` describe the five features.
- [ ] **Step 5: Run** `npm run typecheck && npm run lint && npx vitest run src/app/\(app\)/mur` — Expected: all pass.
- [ ] **Step 6: Commit** `feat(casse): /mur — a wall of years, falling photos, the album, the lullaby, combos and L’Effaceur`.

### Task 8: The 3D screen

**Files:**
- Modify: `src/app/immersion/_three/arcade-game.ts`, `arcade-game.test.ts`, `mur-screen.ts`, `mur-3d.ts` (only if `ArcadeState` needs new fields), `src/app/immersion/_three/soundscape.ts` (+ its test if it lists ambiences), `src/app/immersion/_three/engine.ts` (one line), `src/app/immersion/_components/Immersion.tsx` (`onArcade` only), `src/app/immersion/README.md`

**Interfaces:**
- Produces (`arcade-game.ts`): `Level = { room: string; name: string; boss?: boolean }`; `createGame` appends `{ room: "effaceur", name: "L’Effaceur", boss: true }`; `buildLevel` for the boss = `createMur` of the **last room's** specs with every brick dead and its room already in `cleared`, then `startEffaceur(mur)` (its events are returned with the `salle` card, from `nextRoom`); `freed()` ignores the boss level; `ArcadeState` gains `album: number` (filled by `mur-3d.ts` from `currentPrefs().album.length`) and `boss: { hp: number; max: number } | null`; results screen gets « Souvenirs retrouvés » (count of `souvenir` events this game, kept in `Game.caught`).
- `soundscape.ts`: `export const MUR_PLAY_SOUND = "galerie-mur:jeu"` with an `AMBIENCES` entry equal to `galerie-mur` without its `song` layer. `engine.ts`: `const hearing = way && inPassage(position.x) ? PASSAGE_SOUND : arcadeOn ? MUR_PLAY_SOUND : area.id;`.
- `Immersion.tsx#onArcade`: same mapping as Task 7 Step 1 for sounds, album and screen-reader notes (bells via `playBell(noteAt(e.note))`, album via `updatePrefs(addToAlbum)`, vibrate on touch).

- [ ] **Step 1: Write the failing tests** in `arcade-game.test.ts`: 4 levels for 3 rooms, the last one `boss`; after clearing the 3 rooms (with `clearRoom`, which now also empties `memories`/`falling`) the card shows `L’Effaceur` and `game.mur.stage === "effaceur"`; beating it (`effaceur.hp = 1`, shoot once) → `resultats` with `phase === "gagne"`; `freed(game)` has 3 rooms; scores and `notes` carry into the boss level; `caught` counts `souvenir` events.
- [ ] **Step 2: Run** `npx vitest run src/app/immersion/_three/arcade-game.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** `arcade-game.ts`, then `mur-screen.ts`: replace the photo pop by falling photos, forgotten prints and the album count in the left band (« ALBUM n / 35 » under « VITRINES »); draw `drawTimeScale` inside the field's left margin, fog, erasers, the Effaceur and its health; boss room card « L’Effaceur » / « Touchez-le huit fois » instead of « n vitrines à ouvrir » and the band shows « FINALE » instead of « SALLE 6 / 6 »; slow motion like Task 7 Step 2 (the painter gets `slow: boolean` in `View`, `mur-3d.ts` scales `dt` passed to `advanceGame` by 0.3 while `lastBrickNear` holds); results add « Souvenirs retrouvés » and « L’Effaceur vaincu ! » when beaten. Then `soundscape.ts`, `engine.ts`, `Immersion.tsx`.
- [ ] **Step 4: Run** `npx vitest run src/app/immersion && npm run typecheck && npm run lint` — Expected: PASS.
- [ ] **Step 5: Commit** `feat(musee): the 3D wall's timeline, falling photos, lullaby and L’Effaceur level`.

### Task 9: Verify and open the PR

- [ ] **Step 1:** `npm run typecheck`, `npm run lint`, `npm test`, `npx next build --webpack` — all pass; note the test count.
- [ ] **Step 2:** `next start -p 3240` on the build; in the browser at 1280 × 800 and 360 × 740: `/mur?debug=1` (timeline wall, a falling photo caught and one missed, the album filled, a combo, slow motion on a room's last brick, the Effaceur fight to « Le musée est sauvé », P pauses everything mid-fall, no console error, no sideways scroll at 360); 3D: `/immersion?debug=1` → « Entrer dans le musée » → `__musee3d.visit("galerie-mur")`, `moveTo(2.2,-10.4,0)`, `aim(3.2,0.95,-11.4)`, `interact()`, `arcade("launch")`; set up scenes through `__musee3d` / `game()`; screenshots of each feature; with `prefers-reduced-motion` emulated, no shake or vignette.
- [ ] **Step 3:** `git fetch origin && git rebase origin/main` (resolve `Immersion.tsx`/`engine.ts` conflicts keeping both sides), rerun Step 1, push `git push origin HEAD:refs/heads/feat/mur-souvenirs`, open the PR (body: what, files incl. shared ones, how to see it, checks, TODO; ends with the Claude Code line), and ask the user before merging.
