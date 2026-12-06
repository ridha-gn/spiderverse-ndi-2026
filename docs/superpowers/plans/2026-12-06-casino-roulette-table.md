# Casino roulette table Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** In the 3D casino room, the visitor plays « La Roulette Souvenir » on a real roulette table. They place two chips on a period zone and launch the ball. The ball runs round the wheel and drops into a pocket of that period. The screen then shows the card the server drew.

**Architecture:**
- The pure parts live in `_lib/casino-roulette.ts` and are unit-tested: the ring layout, the controls and keys, the words, the screen data, and the planned spin with its pose at time t.
- `_three/casino-roulette-table.ts` builds the table: a wooden body and a baize layout from `casino-materials.ts`, a code-built wheel stand-in, the prepared model swapped in when idle, the ball and the chips. Its interface mirrors the dice table.
- The engine's table mode is widened from `"des"` to `"des" | "roulette"`.
- `RouletteTableBar.tsx` reuses `CasinoTableBar`.
- The server is unchanged: `{ type: "roulette", period }` → `table.roulette = { id, period, card, won, credit }`.

**Tech Stack:** three.js (lazy, under `src/app/immersion/`), React, Vitest (node), canvas textures.

**Spec:** `docs/superpowers/specs/2026-12-06-casino-tables-design.md` §5.1, §5.3 (Roulette), §5.6, §5.9, §9. The model measurements are in `casino-models-report.md` in the session notes folder. The model is on branch `casino/models` (commit b8adb6f), which is cherry-picked into this branch first.

## Global Constraints

- French UI with accents, « guillemets », NBSP before ; : ! ? (the file's `NB` const). Code, comments and commits in English. LF line endings.
- No new dependency. three.js only under `src/app/immersion/`; `_lib/` never imports it.
- The server decides the card. The browser sends only `{ type: "roulette", period }`. The pocket the ball lands in is presentation only: any pocket of that period, chosen on the client from a seed, never revealing anything before the landing.
- Nothing is told before the ball settles: the screen, the words, the live status and the chip count in the bar all hold until then (§5.1). Reduced motion: the ball is placed in its pocket at once.
- Ring colours: three period colours with labels « 06–16 », « 17–26 », « 27–46 », so colour is never alone, with label contrast ≥ 4.5:1. 0 and 00 are gold house pockets, where the ball never lands.
- The model replaces the code-built stand-in only while the table is idle, never mid-spin. If the model never loads, the stand-in plays the same game.
- Works at 360 px. Errors go through `clientLogger.error("Musée · Casino des Souvenirs", …)`.
- Commits labelled `casino`, each ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Local servers run with `DATABASE_URL=postgres://none:none@127.0.0.1:1/none`. Headless Edge on CDP port 9555, never 9333 or 9444. Never run `npm run escape:solutions`.

## Review Focus

- **Double launch:** a second launch while the ball runs, or while the request is pending, is refused.
- **Leaving mid-spin:** E, Échap or « Reculer » settles the ball in its pocket and shows the result on the screen. No stale result is applied later.
- **Refused spin:** with fewer than 3 chips, the server's French message shows and the ball does not move.
- **Changing period while idle versus mid-spin:** only allowed while idle.
- **Model arriving mid-spin:** the swap waits until the ball has landed.

---

### Task 1: The roulette's pure rules

**Files:**
- Create: `src/app/immersion/_lib/casino-roulette.ts`
- Test: `src/app/immersion/_lib/casino-roulette.test.ts`
- Modify: `src/app/immersion/_lib/casino-tables.ts`: `TableGame = "des" | "roulette"`, `TABLE_GAMES`.

**Interfaces:**
- Produces:
  - `RING: readonly { kind: "period"; period: PeriodId; label: string }[] | { kind: "house"; label: "0" | "00" }[]`: 38 slots in wheel order. Slots 0 and 19 are the house pockets « 0 » and « 00 ». The other 36 cycle through the three periods, so each period has 12 pockets spread round the wheel.
  - `pocketsOf(period: PeriodId): number[]`: the slot indices of that period, always 12.
  - `slotAngle(slot: number): number`: the slot's centre angle on the rotor, in radians.
  - `RouletteControlId = "p1" | "p2" | "p3" | "lancer"`.
  - `rouletteControls(period: PeriodId | null, busy: boolean): TableControl[]`. The labels are the period labels, with `short` « 06–16 »… and `detail` « Miser 2 jetons sur 2006–2016 »…, plus « Lancer la bille ».
  - `ROULETTE_START_FOCUS = "p1"`.
  - `rouletteKey(code): RouletteIntent | null`: Digit1/2/3 (and Numpad) choose; Space/Enter activate; ← → move. `RouletteIntent = { type: "period"; period } | { type: "launch" } | { type: "move"; by } | { type: "activate" }`.
  - `rouletteWords(...)`, `rouletteScreen(...)`: the screen data before (the chosen period's `periodOdds`: number of cards, chance of each, chance of a new card, share of each room, cost « 2 jetons ») and after (the card's title, year, rarity, new or not, room).
  - `ROULETTE_KEYS` (the keys line, French with NBSP).
  - `RouletteTableCommand = { type: "choose"; period: PeriodId | null } | { type: "spin"; slot: number } | { type: "rest"; slot: number | null } | { type: "set"; busy: boolean; focus: RouletteControlId | null } | { type: "screen"; screen: RouletteScreen }`.
  - `planSpin(slot: number, seed: number): SpinPlan` and `spinPoseAt(plan: SpinPlan, t: number, out: SpinPose): boolean` (true once settled), with `SpinPose = { rotor: number; ballAngle: number; ballRadius: number; ballHeight: number }`, all in the wheel's own frame, sized from `RouletteSizes = { track: number; pockets: number; cone: number; rimY: number; pocketY: number }`.
  - `SPIN_SECONDS ≈ 5`.
  - `chooseSlot(period: PeriodId, seed: number): number`: one of `pocketsOf(period)`.

- [ ] **Step 1: Failing tests**, each with exact assertions:
  - the ring has 38 slots, with 0 and 19 as house slots;
  - every period has 12 slots, and no two slots of the same period are neighbours;
  - `chooseSlot` always returns a slot of its period, for 200 seeds;
  - after `SPIN_SECONDS`, the ball's angle relative to the rotor equals `slotAngle(slot)` within 1e-3 rad, the ball's radius equals `sizes.pockets`, and `spinPoseAt` returns true;
  - at t = 0 the ball is on the track radius;
  - the ball's angular speed relative to the rotor never changes sign before the drop;
  - the ball never goes below `pocketY`;
  - `rouletteKey("Digit2")` gives `{ type: "period", period: "2017-2026" }`;
  - the words and screen text contain no plain space before « : ».

- [ ] **Step 2:** Run the tests and see them fail. Implement. Run them again and see them pass: `npx vitest run src/app/immersion/_lib`.

- [ ] **Step 3: Commit:** `feat(casino): the roulette's ring, keys, words and a spin planned to end in a period's pocket`

### Task 2: The roulette table in the room

**Files:**
- Create: `src/app/immersion/_three/casino-roulette-table.ts`.
- Modify:
  - `_three/textures.ts`: `rouletteRingTexture()` and `rouletteLayoutTexture()`.
  - `_three/casino-screens.ts`: `rouletteScreenTexture`.
  - `_three/casino-room.ts`: replace today's decorative roulette (lines ~392–411 and its tick at ~772), re-aim `subject("roulette")`, expose `CasinoRoom.roulette`.
  - `_lib/casino-layout.ts`: the roulette's footprint becomes the new table's.
- Test: `src/app/immersion/_three/casino-roulette-table.test.ts`, for any pure helper only.

**Interfaces:**
- Consumes: Task 1; `casinoMaterials` (walnut, baize, brass, leather); `assets.ts` (load `/models/casino/roulette.glb`; nodes `roulette-rotor`, `roulette-bowl`; ring material `roulette-ring`; the UV recipe and radii from `casino-models-report.md`).
- Produces: `RouletteTable` with `command(cmd: RouletteTableCommand)`, `hover(control | null)`, `stop()`, `landed(): boolean`, `tick(dt)`, and a settable `onLanded`. Same contract as `DiceTable`: `onLanded` fires exactly once per spin, synchronously under reduced motion.

- [ ] **Step 1:** Build the table:
  - a walnut table about 1.6 × 0.9 m with a leather rail;
  - the wheel (about 0.80 m across) at one end, and a baize layout at the other with three zones (2006–2016, 2017–2026, and 2027–2046 behind a dashed frame with the « SCÉNARIO FICTIF » stamp, as on `/table/roulette`);
  - a brass plate « Lancer la bille »;
  - the visitor's two chips.

  The ring texture is drawn in code: 38 slots, period colours plus short labels, 0/00 in gold. It is painted on the stand-in, and on the model's `roulette-ring` material per the recipe.

  The control proxies are `casino-control` targets with `game: "roulette"`: the three zones and the plate. The wheel itself also launches.

- [ ] **Step 2:** The motion:
  - `choose` slides the two chips to that zone (about 0.35 s).
  - `spin` runs `planSpin` and poses the rotor group and the ball each tick from `spinPoseAt`. Only scratch objects are used; nothing is allocated per frame.
  - After landing, the rotor keeps turning slowly with the ball in it.
  - Under reduced motion, the ball and rotor jump to their final pose.
  - `stop()` jumps to the end and calls `onLanded` once.

- [ ] **Step 3:** The model: start loading it when the room is built. Swap in the model's rotor and bowl only while `landed()`, keep the stand-in's sizes, and log any load error through `clientLogger`.

- [ ] **Step 4:** Checks: `npm run typecheck && npx vitest run src/app/immersion`. Commit: `feat(casino): a real roulette table in the casino room`.

### Task 3: Engine and page

**Files:**
- Modify: `_three/engine.ts`:
  - `MuseumApi.rouletteTable(command: RouletteTableCommand)`;
  - `setTable`, the events and `state().table` accept `"roulette"`;
  - `endInspect` also stops the roulette;
  - the hover cast handles both games.
- Create: `_components/RouletteTableBar.tsx`, on the same pattern as `DiceTableBar.tsx`: lock while busy or pending, a `pending` ref set before `rouletteTable({type:"spin"})`, refused spins, the `alive` ref, focus on open, the `keyBelongsToPage` rule, the narrow-portrait screen focus and lesson.
- Modify: `_components/Immersion.tsx`, to render `RouletteTableBar` when `casinoOpen === "roulette"`.

- [ ] **Step 1:** Wire it so that only « roulette » and « des » use the table, and every other station keeps its panel. A launch: `sound("jeton")`, then `await play({ type: "roulette", period })`. On `ok`, take `result.view.roulette.card`, choose a slot with `chooseSlot(period, seed)`, store it pending, send `spin`, and play the roulette sound if `GAME_SOUND` has one. On refusal, show the status. On landing, show the result.

- [ ] **Step 2:** Checks: `npm run typecheck && npm run lint && npm test`. Commit: `feat(casino): the roulette is played on its table in the 3D visit`.

### Task 4: Docs, proof and PR

- [ ] Docs: `docs/CASINO_CHALLENGE_SPEC.md`, `src/app/immersion/README.md`, `CREDITS.md` (already done in the models commit; check it).

- [ ] The four checks.

- [ ] Headless proof, at 1280 × 800, at 360 × 740, and with reduced motion:
  - open with E;
  - choose 2, then launch;
  - take shots mid-spin and landed;
  - check that the ball's slot belongs to the period and that the screen shows the server's card;
  - leave mid-spin;
  - a refused spin (`Fetch` 400);
  - the model swapped in, and the stand-in when `/models/casino/roulette.glb` is blocked.

- [ ] The controller pushes `casino/roulette-table` and opens the PR after the final review.
