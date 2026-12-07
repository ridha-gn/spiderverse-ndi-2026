# Casino jackpot table Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** In the 3D casino room, the visitor plays « Jackpot Souvenir » on a real slot machine. They pull its lever; the three reels (Salle, Année, Impact) spin and stop left to right on the server's pull. Only then does the machine's screen explain the pull, and show the legendary card with a halo on a win.

**Architecture:**
- The pure parts live in `_lib/casino-jackpot.ts` and are unit-tested: the control and keys, the reel strips, the planned pull with its pose at time t, the words and the screen data.
- `_three/casino-jackpot-table.ts` builds the machine: a code-built stand-in cabinet, the prepared model « Slot-machine » swapped in when idle, French artwork drawn in code on its panels, three code-built drums and the lever. Its interface mirrors the roulette table.
- The engine's table mode is widened to `"des" | "roulette" | "jackpot"`. `JackpotTableBar.tsx` reuses `CasinoTableBar`, on the pattern of `RouletteTableBar.tsx`.
- The server is unchanged: `{ type: "jackpot" }` → `table.jackpot = { id, reels: { room, year, impact }, card, from: { room, year, impact }, won, credit }` (`JackpotResult`, `(app)/table/_lib/store/state.ts`).

**Tech Stack:** three.js (lazy, under `src/app/immersion/`), React, Vitest (node), canvas textures.

**Spec:** `docs/superpowers/specs/2026-12-06-casino-tables-design.md` §5.1, §5.3 (Jackpot), §5.7, §5.9, §9. The model's measurements are in `casino-models-report.md` in the session notes folder (`C:\Users\msi\AppData\Roaming\Claude\side-session-notes\local_7be23cce-af5d-42ef-b7d7-d9da36cfd209`), section « Slot machine », with renders `casino-models-slot*.png`. The model is already on main: `public/models/casino/slot-machine.glb`, credited in `CREDITS.md` and `public/models/casino/LICENSE.txt`.

## Global Constraints

- French UI with accents, « guillemets », NBSP before ; : ! ? (the file's `NB` const). Code, comments and commits in English. LF line endings.
- No new dependency. three.js only under `src/app/immersion/`; `_lib/` never imports it.
- The server decides the pull. The browser sends only `{ type: "jackpot" }`. The reels show exactly the server's `reels` at the payline once stopped.
- Nothing is told before the third reel stops: the screen, the words, the live status and the chip count in the bar all hold until then (§5.1). Reduced motion: the reels and the lever show their final state at once.
- The pieces move only when played (§5.3): no idle reel or lever motion.
- No English, dollar sign or « Vegas » logo shows on the machine: the model's sign, front and lower panels carry the museum's French artwork (« Jackpot Souvenir », « Salle · Année · Impact », « 1 chance sur 5 », « Jetons virtuels : aucun argent réel »), and its buttons are plain.
- The model replaces the code-built stand-in only while the machine is idle, never mid-pull. If the model never loads, the stand-in plays the same game at the same size.
- Works at 360 px. Errors go through `clientLogger.error("Musée · Casino des Souvenirs", …)`.
- Commits labelled `casino`, each ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Local servers run with `DATABASE_URL=postgres://none:none@127.0.0.1:1/none`. Headless Edge on CDP port 9555, never 9333 or 9444. Never run `npm run escape:solutions`.

## Review Focus

- **Double pull:** a second pull while the reels run, or while the request is pending, is refused.
- **Leaving mid-pull:** E, Échap or « Reculer » stops the reels on the server's values and shows the result on the screen. No stale result is applied later.
- **Refused pull:** with fewer than 3 chips, the server's French message shows on the 3D screen, in the bar and in the live region, and nothing moves.
- **Long text on a reel or the screen:** the longest impact line and the longest room name fit their reel and the screen (wrapped or shrunk, never cut).
- **Model arriving mid-pull:** the swap waits until the reels have stopped.

---

### Task 1: The jackpot's pure rules

**Files:**
- Create: `src/app/immersion/_lib/casino-jackpot.ts`
- Test: `src/app/immersion/_lib/casino-jackpot.test.ts`

`casino-tables.ts` is not touched here: `TableGame` gains `"jackpot"` in Task 3, when the page plays it.

**Interfaces:**
- Consumes: `JACKPOT_COST`, `COHERENT_CHANCE`, `jackpotExplain`, `Reels` (`(app)/table/_lib/games/jackpot.ts`); `JackpotResult` (`store/state.ts`); `TableCard`; `TableControl`, `REFUSED_BIG` (`casino-tables.ts`). The roulette's `casino-roulette.ts` shows the house style for each piece below.
- Produces:
  - `JackpotControlId = "levier"`; `JACKPOT_START_FOCUS = "levier"`.
  - `jackpotControls(busy: boolean): TableControl[]`: one control, `{ id: "levier", label: "Tirer le levier", short: "Tirer le levier", detail: "Miser 2 jetons" (from JACKPOT_COST, NBSP), pressed: null, disabled: busy }`.
  - `JackpotIntent = { type: "pull" }`; `jackpotKey(code: string): JackpotIntent | null`: Space, Enter, NumpadEnter → pull; anything else null.
  - `JACKPOT_KEYS = "Entrée / Espace : tirer le levier · E : quitter"` with NBSP before each « : ».
  - `JACKPOT_CREDIT = "Machine : « Slot-machine », nermin, CC BY 4.0"` with NBSP (same form as `ROULETTE_CREDIT`).
  - `REEL_SLOTS = 20`; `ReelId = "room" | "year" | "impact"`; `REEL_IDS: readonly ReelId[] = ["room", "year", "impact"]`.
  - `ReelValues = Record<ReelId, string>`: what each reel shows at the payline (the room's name, the year as text, the impact line).
  - `reelValuesOf(reels: Reels, roomName: (slug: string) => string): ReelValues`.
  - `reelStrips(cards: readonly Pick<TableCard, "room" | "year" | "impact">[], roomName: (slug: string) => string): Record<ReelId, string[]>`: each strip has exactly `REEL_SLOTS` entries, drawn from the deck's distinct values in a fixed order (no randomness), cycling when the deck has fewer distinct values, and no two neighbours equal when the deck has at least 2 distinct values.
  - `landingSlot(current: number): number = (current + REEL_SLOTS / 2) % REEL_SLOTS`: the slot a reel stops on, opposite the one showing at launch, so its entry can be repainted with the server's value unseen.
  - `reelAngle(slot: number): number`: the drum angle (radians) that brings `slot` to the payline; slot k is at `k · 2π / REEL_SLOTS`.
  - `PULL_SECONDS = 3`; `LEVER_PULL = 0.9` (radians, the lever's full pull); `REEL_STOPS: readonly [number, number, number]` = the time each reel comes to rest, left to right, the last one ≤ `PULL_SECONDS` (the bar plays the « arret » sound at these times).
  - `PullPlan` (opaque to callers) and `planPull(from: readonly [number, number, number], seed: number): PullPlan`, where `from` are the three slots showing at launch; each reel ends on `landingSlot(from[i])` after at least 2 full turns.
  - `PullPose = { lever: number; reels: [number, number, number]; blur: [boolean, boolean, boolean] }` and `pullPoseAt(plan: PullPlan, t: number, out: PullPose): boolean` (true once all three rest). `reels` are drum angles; `blur[i]` is true while reel i turns faster than 3 slots per second.
  - The lever: down to `LEVER_PULL` in about 0.25 s, back to 0 by about 0.7 s with a small spring past 0 (≤ 0.08 rad). The reels start about 0.3 s, turn forward only until each passes its stop by a small overshoot (≤ 0.3 slot), then settle back onto it.
  - `JackpotCard = Pick<TableCard, "id" | "room" | "roomName" | "year" | "title" | "kind" | "rarity" | "impact">`.
  - `JackpotState = { cards: readonly JackpotCard[]; roomName: (slug: string) => string; result: Pick<JackpotResult, "reels" | "card" | "from" | "won"> | null }`.
  - `JackpotScreen = { title: string; heading: string; big: string; lines: string[]; card: { title: string; year: number; roomName: string; futur: boolean } | null }` (`card` non-null: the legendary card drawn with its halo).
  - `jackpotScreen(state: JackpotState): JackpotScreen`:
    - before any pull: title « Jackpot Souvenir », heading « Salle · Année · Impact », big « 1 chance sur 5 », lines `Mise : 2 jetons` and « Jetons virtuels : aucun argent réel » (NBSP), card null;
    - after a win: heading « Jackpot ! », big the card's title, lines the three reel values joined « · » then the `jackpotExplain` text then the gain line (same wording as the roulette's `gainLine`), card set;
    - after a miss: heading « Pas de combinaison », big the three reel values joined « · », lines the `jackpotExplain` text, card null.
  - `jackpotRefusedScreen(message: string): JackpotScreen`: heading « Salle · Année · Impact », big `REFUSED_BIG`, lines `[message]`.
  - `jackpotWords(state: JackpotState): string`: before, the chance and the cost; after, the three values, the explanation and on a win the gain (the page's `gainText` wording, with NBSP).
  - `JackpotTableCommand = { type: "pull"; values: ReelValues; seed: number } | { type: "rest"; values: ReelValues | null } | { type: "set"; busy: boolean; focus: JackpotControlId | null } | { type: "screen"; screen: JackpotScreen }`.

- [ ] **Step 1: Failing tests**, each with exact assertions:
  - `jackpotKey("Space")`, `("Enter")`, `("NumpadEnter")` give `{ type: "pull" }`; `("KeyE")`, `("Digit1")` give null;
  - each strip has 20 entries; with a deck of 3 rooms the room strip has no two equal neighbours (including slot 19 next to slot 0);
  - `landingSlot(0) === 10`, `landingSlot(15) === 5`;
  - for 100 seeds and random `from`: at `t = PULL_SECONDS` `pullPoseAt` returns true, each `reels[i]` equals `reelAngle(landingSlot(from[i]))` modulo 2π within 1e-6, `lever` is 0 within 1e-6 and every `blur` is false;
  - at `t = 0` the reels are at `reelAngle(from[i])` and the lever at 0;
  - the reels stop in order: reel 0 is at rest from `REEL_STOPS[0]`, before reel 1, before reel 2, and `REEL_STOPS[2] ≤ PULL_SECONDS`;
  - each reel's angle never decreases by more than 0.3 slot from its maximum (overshoot bound), and never decreases before passing its stop;
  - the lever reaches at least `LEVER_PULL − 0.01` during the pull and never goes below −0.08;
  - `jackpotScreen` before any pull gives big « 1 chance sur 5 »; after a win, `card` is set and big is the card's title; after a miss, `card` is null and a line contains « Pas de combinaison » via the explanation;
  - no screen, words, keys or credit text contains a plain space before « : », « ! » or « ? ».

- [ ] **Step 2:** Run the tests and see them fail. Implement. Run them again and see them pass: `npx vitest run src/app/immersion/_lib`.

- [ ] **Step 3: Commit:** `feat(casino): the jackpot's lever, reel strips, words and a pull planned to stop on the server's reels`

### Task 2: The slot machine in the room

**Files:**
- Create: `src/app/immersion/_three/casino-jackpot-table.ts`.
- Modify:
  - `_three/casino-screens.ts`: `jackpotScreenTexture(screen: JackpotScreen, colour: string)` and the machine's artwork: `slotSignTexture()`, `slotFrontTexture()` (reel windows transparent), `slotLowerTexture()`, and `reelStripTexture(entries: string[], blur: boolean)` with `repaintReelEntry(...)` for one slot.
  - `_three/casino-room.ts`: replace today's decorative cabinet (lines ~432–454), re-aim `subject("jackpot")`, keep `station("jackpot")`, expose `CasinoRoom.jackpot` and `jackpotViews` like `rouletteViews`; update the jackpot's entry in `surface()` if the glow needs it.
  - `_lib/casino-layout.ts`: the jackpot's footprint covers the machine and its screen. Do not move the jackpot's x/z or its pool (its pendant hangs 2 cm from a ceiling beam).
- Test: `src/app/immersion/_three/casino-jackpot-table.test.ts`, for any pure helper only.

**Interfaces:**
- Consumes: Task 1; `casinoMaterials`; `assets.ts` (load `/models/casino/slot-machine.glb`, Draco); the node names, materials, UV boxes, reel and lever positions in `casino-models-report.md` § « Slot machine ».
- Produces: `JackpotTable` with `command(cmd: JackpotTableCommand)`, `hover(control | null)`, `stop()`, `landed(): boolean`, `tick(dt)`, a settable `onLanded`, and `interactables`. Same contract as `RouletteTable`: `onLanded` fires exactly once per pull, synchronously under reduced motion; `stop()` jumps to the end and fires it once.

- [ ] **Step 1: The machine.**
  - The model, faced to +z as it comes (the room's machine faces the room, turn 0), its first machine only. Textures shrunk (§5.9). The painted materials get the French artwork drawn upright on CanvasTextures with `flipY = true`: `slot-sign` « Jackpot Souvenir », `slot-front` « Salle · Année · Impact » with the three reel windows cut out (canvas fractions x 0.164–0.357, 0.393–0.604, 0.639–0.840; y 0.158–0.734) and a payline at y ≈ 0.42, `slot-lower` « 1 chance sur 5 » and « Jetons virtuels : aucun argent réel ». `slot-button` caps plain. Look at the `slot-cabinet-panels` texture: if it carries English words, paint over them in a canvas copy.
  - The model's reel strips are dropped. Three drums are built in code: radius 0.1858, the widths of `slot-reel-1..3`, axis along x at the node's x and y and 0.143 m behind its z. Each carries its strip texture (Task 1 `reelStrips`), drawn with the reel's label colour; the impact reel wraps its line on two lines.
  - The lever is the model's `slot-lever`, turned about its pivot (local x, `rotation.x = +angle` pulls the ball forward and down); `slot-lever-base` stays.
  - The code-built stand-in has the same footprint and height (0.774 × 0.80 × 1.54 m), the same drums, front windows and lever, from `casinoMaterials`.
  - A screen panel about 1.1 × 0.62 m beside or above the machine, readable from the playing spot and never hiding the reels; `JackpotScreen` painted on it, with the legendary card in gold and a halo when `card` is set.
  - The control proxies are `casino-control` targets with `game: "jackpot"`, control `"levier"`: the lever and its ball (generous hit box), and the front of the machine.

- [ ] **Step 2: The motion.**
  - `pull` repaints each drum's `landingSlot` entry with the server's value, then runs `planPull` and poses the lever and the drums each tick from `pullPoseAt`. While `blur[i]`, the drum shows its blurred strip. Only scratch objects; nothing allocated per frame.
  - `rest` paints the given values on the slots showing and stops there (null: the strips as built).
  - Reduced motion: the drums and the lever jump to their final pose.
  - Commands other than `screen` and `set` are ignored mid-pull.

- [ ] **Step 3: The model.** Start loading when the room is built. Swap it in only while `landed()`, keeping the stand-in's size and the drums' state. Log any load error through `clientLogger`.

- [ ] **Step 4:** Checks: `npm run typecheck && npx vitest run src/app/immersion`. Commit: `feat(casino): a real slot machine in the casino room`.

### Task 3: Engine and page

**Files:**
- Modify: `_lib/casino-tables.ts`: `TableGame = "des" | "roulette" | "jackpot"`, `TABLE_GAMES` gains `"jackpot"`, the comments say so.
- Modify: `_three/engine.ts`: `MuseumApi.jackpotTable(command: JackpotTableCommand)`; `setTable`, the events, `tableFocus` (a `"pull"` look framing the reels like the roulette's `spin`) and `state().table` accept `"jackpot"`; `endInspect` also stops the machine; the hover cast handles it.
- Create: `_components/JackpotTableBar.tsx`, on the pattern of `RouletteTableBar.tsx`: lock while busy or pending, a `pending` ref set before the request, refused pulls on the 3D screen plus the alert and live region, `setStatus("")` at launch, landing the result in the catch if pending was set, `sound("jeton")` inside the `try`, the post-motion sounds in their own try/catch, on unmount the normal screen when nothing is pending, focus on the section when it opens, the narrow-portrait screen focus, `JACKPOT_CREDIT` passed as `credit`, `keyBelongsToPage`.
- Modify: `_components/Immersion.tsx`: render `JackpotTableBar` when `casinoOpen === "jackpot"`, with the same `heldView` hold.

- [ ] **Step 1:** Wire it. A pull: `sound("jeton")`, then `await play({ type: "jackpot" })`. On `ok`, take `result.view.jackpot`, hold the view, send `pull` with `reelValuesOf(reels)` and a seed from the pull's id, play `GAME_SOUND.jackpot` for `PULL_SECONDS` and « arret » at each `REEL_STOPS` time (timers cleared on stop, leave and unmount; none under reduced motion). On refusal, the refused screen and the status. On landing: the screen, the words, the status, « jackpot » on a win or « perdu » on a miss, and the held view released.

- [ ] **Step 2:** Checks: `npm run typecheck && npm run lint && npm test`. Commit: `feat(casino): the jackpot is played on its machine in the 3D visit`.

### Task 4: Docs, proof and PR

- [ ] Docs: `docs/CASINO_CHALLENGE_SPEC.md`, `src/app/immersion/README.md`, the spec addendum §9 rulings, `CREDITS.md` (check the slot machine's entry).

- [ ] The four checks.

- [ ] Headless proof, at 1280 × 800, at 360 × 740, and with reduced motion: open with E; pull; shots mid-pull and stopped; check that the payline shows the server's three values and the screen explains them; a win (forced through a test hook or repeated pulls) shows the gold card with its halo; leave mid-pull; a refused pull (`Fetch` 400); the model swapped in, and the stand-in when `/models/casino/slot-machine.glb` is blocked.

- [ ] The controller pushes `casino/jackpot-table` and opens the PR after the final review.
