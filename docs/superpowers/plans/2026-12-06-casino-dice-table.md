# Casino tables, PR 1: the dice table Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** In the casino room of the 3D visit, the « Dés du Futur » are played on their table: the dice are thrown
into the tray and settle on the server's faces, the floating screen shows the result and the lesson, with no
side panel; keyboard, touch and screen readers play it too. This PR also brings the pieces the roulette,
jackpot and poker PRs reuse.

**Architecture:** The server keeps deciding (one new field, `diceLast.faces`). A three-free module
(`_lib/casino-tables.ts`) holds the table's controls, keys and words; a three module plans the throw so it
ends on the asked faces (`_three/dice-throw.ts`); the table is built in `_three/casino-dice-table.ts` and
mounted by `casino-room.ts`. The engine gets a « table mode » (new target kind `casino-control`, page-owned
keys), and the page shows `CasinoTableBar` instead of `CasinoPanel` for the dice.

**Tech Stack:** Next.js App Router, TypeScript strict, three.js (lazy, `src/app/immersion/` only), Vitest (node).

**Spec:** `docs/superpowers/specs/2026-12-06-casino-tables-design.md` (§5.1–5.5 for this PR).

## Global Constraints

- French UI with accents, « guillemets », NBSP (` `, written ` ` or via the file's `NB` const) before ; : ! ?. Code, comments, commits in English. Files with LF.
- No new dependency. three.js only under `src/app/immersion/`, never imported by `_lib/` files.
- Works at 360 px wide; `prefers-reduced-motion`: pieces jump to their final state.
- Every caught error goes through `clientLogger` / `logger` (components `Musée · Immersion 3D`, `Musée · Casino des Souvenirs`).
- The server decides every result; the browser sends only `{ type: "dice", dice, rolls }`.
- Commits labelled `casino`, ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Only `des` plays on its table in this PR; every other station still opens `CasinoPanel`.
- Never run `npm run escape:solutions`. Local servers with `DATABASE_URL=postgres://none:none@127.0.0.1:1/none`. Headless Edge on CDP port 9555 (never 9333 or 9444).

## Review Focus

- A key held down or pressed twice, or a click during a throw: exactly one move is sent; the rest are ignored until the dice have landed. (Task 2 test, Task 6 step.)
- Leaving the table (E, Échap, « Reculer ») in the middle of a throw: the dice snap to their final faces, the held result is shown at once, the next visit to the table is not stuck. (`DiceTable.stop()` in Task 4, called by `endInspect` in Task 5; checked in the Task 7 proof.)
- A refused or failed move (rate limit, network): the server's French message on the screen and in the live region, dice untouched, controls enabled again. (Task 6 step, Task 7 proof.)
- A game saved before this PR (no `faces`) or with no throw yet: dice at rest, screen says « Lancez les dés », no animation. (Task 1 and Task 2 tests.)
- Switching between one and two dice: the histogram switches to that count's statistics and the second die goes to its cup. (Task 2 test.)

---

### Task 1: The server tells which faces fell

**Files:**
- Modify: `src/app/(app)/table/_lib/games/dice.ts`
- Modify: `src/app/(app)/table/_lib/store/state.ts:53` (type) and `:213-236` (parse)
- Modify: `src/app/(app)/table/_lib/store/actions.ts:205-215`
- Test: `src/app/(app)/table/_lib/games/games.test.ts`, `src/app/(app)/table/_lib/games/table.test.ts`

**Interfaces:**
- Produces: `throwDice(rng: Rng, dice: DiceCount, rolls: number): { results: number[]; faces: number[] }` in `dice.ts` (`faces`: the last throw's faces, length `dice`). `roll()` stays and returns `throwDice(...).results`.
- Produces: `Table.diceLast: { dice: DiceCount; results: number[]; faces?: number[] } | null` (so `TableView.diceLast` has it too).

- [ ] **Step 1: Write the failing tests**

```ts
// games.test.ts, in the dice describe
it("tells the faces of the last throw, drawn exactly as before", () => {
  const a = seeded(42); const b = seeded(42);
  const thrown = throwDice(a, 2, 10);
  expect(thrown.results).toEqual(roll(b, 2, 10));
  expect(thrown.faces).toHaveLength(2);
  expect(thrown.faces[0] + thrown.faces[1]).toBe(thrown.results[9]);
  expect(throwDice(seeded(7), 1, 1).faces).toEqual(throwDice(seeded(7), 1, 1).results);
});
// table.test.ts
it("keeps the dice's faces, and opens a save from before they existed", () => {
  // after a { type: "dice", dice: 2, rolls: 1 } move: view.diceLast.faces has 2 faces summing to results[0]
  // a token whose diceLast is { dice: 2, results: [7] } (no faces) parses with faces undefined
  // faces that do not match (length ≠ dice, a 7, or a sum ≠ the last result) are dropped (undefined), the rest kept
});
```
Use the seeded RNG helper these test files already use.

- [ ] **Step 2: Run them and see them fail**

Run: `npx vitest run "src/app/(app)/table/_lib/games"`
Expected: FAIL, `throwDice` is not exported / `faces` undefined.

- [ ] **Step 3: Implement `throwDice`, the parse and the action**

`throwDice` draws each throw with the same `face(rng)` calls in the same order as `roll` (one die: `face`; two: `face + face`), remembering the last throw's faces. In `parseTable`, keep `faces` only if it is an array of `dice` integers 1–6 whose sum (or value) equals the last of `results`. The `dice` action stores `{ dice, results, faces }`.

- [ ] **Step 4: Run the tests**

Run: `npx vitest run "src/app/(app)/table"`
Expected: PASS (all existing casino tests too).

- [ ] **Step 5: Commit** — `feat(casino): the dice tell which faces fell on the last throw`

---

### Task 2: The dice table's controls, keys and words (no three.js)

**Files:**
- Create: `src/app/immersion/_lib/casino-tables.ts`
- Test: `src/app/immersion/_lib/casino-tables.test.ts`

**Interfaces:**
- Consumes: `DiceCount`, `DiceRolls`, `DiceStats`, `diceValues`, `theory`, `frequencies`, `total`, `lesson` from `(app)/table/_lib/games/dice`; `CasinoObject` from `./casino`.
- Produces:
  - `type TableGame = "des"`; `const TABLE_GAMES: readonly TableGame[] = ["des"]`; `playsOnTable(id: CasinoObject): id is TableGame`.
  - `type TableControl = { id: string; label: string; pressed: boolean | null; disabled: boolean }`.
  - `type DiceControlId = "un-de" | "deux-des" | "x1" | "x10" | "x100"`; `DICE_START_FOCUS: DiceControlId = "x1"`.
  - `diceControls(dice: DiceCount, busy: boolean): TableControl[]` in that order; labels « Un dé », « Deux dés », « Lancer une fois », « Lancer 10 fois », « Lancer 100 fois »; `pressed` true/false for the two count plates, null for the chips; throws disabled while `busy`, plates too.
  - `type DiceIntent = { type: "dice"; dice: DiceCount } | { type: "throw"; rolls: DiceRolls } | { type: "move"; by: -1 | 1 } | { type: "activate" }`.
  - `diceKey(code: string): DiceIntent | null`: `Digit1`/`Numpad1` → dice 1, `Digit2`/`Numpad2` → dice 2, `KeyT` → throw 10, `KeyC` → throw 100, `ArrowLeft` → move −1, `ArrowRight` → move 1, `Space`/`Enter`/`NumpadEnter` → activate; anything else null.
  - `controlIntent(id: DiceControlId): DiceIntent` (plates → dice, chips → throw 1/10/100).
  - `type DiceLast = { dice: DiceCount; results: number[]; faces?: number[] } | null`.
  - `type DiceScreen = { title: string; big: string; values: number[]; theory: number[]; observed: number[]; throws: string; lesson: string }`.
  - `diceScreen(stats: DiceStats, dice: DiceCount, last: DiceLast): DiceScreen` (title « Dés du Futur »).
  - `diceWords(stats: DiceStats, dice: DiceCount, last: DiceLast): string`.
  - `DICE_KEYS = "1 / 2 : nombre de dés · ← → : choisir · Espace : lancer · T : 10 fois · C : 100 fois · E : quitter"` (NBSP before each colon).
  - `type DiceTableCommand = { type: "set"; dice: DiceCount; busy: boolean; focus: DiceControlId | null } | { type: "throw"; faces: number[] } | { type: "rest"; faces: number[] | null } | { type: "screen"; screen: DiceScreen }`.

- [ ] **Step 1: Write the failing tests**

```ts
it("plays only the dice on their table in this version", () => {
  expect(playsOnTable("des")).toBe(true);
  for (const id of ["roue", "poker", "roulette", "jackpot", "nova", "collection"] as const) expect(playsOnTable(id)).toBe(false);
});
it("lists the dice controls in order, the count pressed, the throws off while busy", () => {
  const free = diceControls(2, false);
  expect(free.map((c) => c.id)).toEqual(["un-de", "deux-des", "x1", "x10", "x100"]);
  expect(free.map((c) => c.pressed)).toEqual([false, true, null, null, null]);
  expect(diceControls(2, true).every((c) => c.disabled)).toBe(true);
});
it("maps the keys", () => {
  expect(diceKey("Digit1")).toEqual({ type: "dice", dice: 1 });
  expect(diceKey("KeyT")).toEqual({ type: "throw", rolls: 10 });
  expect(diceKey("KeyC")).toEqual({ type: "throw", rolls: 100 });
  expect(diceKey("Space")).toEqual({ type: "activate" });
  expect(diceKey("KeyE")).toBeNull(); // E belongs to the visit: it leaves the table
});
it("says « Lancez les dés » before the first throw, and for a save without faces", () => {
  expect(diceScreen(emptyDice(), 2, null).big).toBe("Lancez les dés");
  expect(diceWords(emptyDice(), 2, null)).toBe("Deux dés. Aucun lancer pour l’instant.");
  const stats = record(emptyDice(), 2, [7]);
  expect(diceScreen(stats, 2, { dice: 2, results: [7] }).big).toBe("Total 7");
});
it("shows the last throw and the counts of the chosen number of dice", () => {
  const stats = record(record(emptyDice(), 1, [5, 5, 2]), 2, [7]);
  const two = diceScreen(stats, 2, { dice: 2, results: [7], faces: [4, 3] });
  expect(two.big).toBe("4 + 3 = 7");
  expect(two.values).toHaveLength(11);
  expect(two.throws).toBe("1 lancer");
  expect(diceWords(stats, 2, { dice: 2, results: [7], faces: [4, 3] })).toMatch(/^Deux dés\. 1 lancer\. Dernier lancer : 4 et 3, total 7\. /);
  const one = diceScreen(stats, 1, { dice: 2, results: [7], faces: [4, 3] });
  expect(one.values).toHaveLength(6);
  expect(one.throws).toBe("3 lancers");
  expect(one.big).toBe("Lancez les dés"); // the last throw was with two dice
});
it("writes French with non-breaking spaces before : ; ! ?", () => {
  for (const text of [DICE_KEYS, diceWords(record(emptyDice(), 1, [5]), 1, { dice: 1, results: [5], faces: [5] })]) {
    expect(text).not.toMatch(/ [:;!?]/);
  }
});
```

- [ ] **Step 2: Run them and see them fail**

Run: `npx vitest run src/app/immersion/_lib/casino-tables.test.ts` — Expected: FAIL, module not found.

- [ ] **Step 3: Implement the module**

`diceScreen.lesson` is `lesson(stats, dice)`; `observed` is `frequencies`; `throws` is « Aucun lancer » / « 1 lancer » / « N lancers »; `big` is « Lancez les dés » unless `last.dice === dice` (one die: the face as text; two with faces: « a + b = s »; two without faces: « Total s »). `diceWords`: « Un dé. » / « Deux dés. », then « Aucun lancer pour l’instant. » or « N lancers. Dernier lancer : … », then the lesson (only once there is a throw).

- [ ] **Step 4: Run the tests** — `npx vitest run src/app/immersion/_lib` — Expected: PASS.

- [ ] **Step 5: Commit** — `feat(casino): the dice table's controls, keys and words`

---

### Task 3: A throw planned to end on the server's faces

**Files:**
- Create: `src/app/immersion/_three/dice-throw.ts`
- Test: `src/app/immersion/_three/dice-throw.test.ts`

**Interfaces:**
- Produces:
  - `type DieFace = 1 | 2 | 3 | 4 | 5 | 6`; `FACE_NORMALS: Record<DieFace, [number, number, number]>` = 1 `+y`, 6 `−y`, 2 `+x`, 5 `−x`, 3 `+z`, 4 `−z` (opposite faces add to 7; Task 4 draws the pips with this map).
  - `restingQuaternion(face: DieFace, yaw: number): THREE.Quaternion`.
  - `type Tray = { x0: number; x1: number; z0: number; z1: number; floor: number }` (the tray's inside, in the table's local frame, the visitor at +z).
  - `type DieThrow` (opaque to callers); `THROW_SECONDS = 1.6`.
  - `planThrow(faces: readonly DieFace[], tray: Tray, size: number, seed: number): DieThrow[]`.
  - `poseAt(plan: DieThrow, t: number, out: { position: THREE.Vector3; quaternion: THREE.Quaternion }): boolean` (true once settled, `t >= THROW_SECONDS`).

- [ ] **Step 1: Write the failing tests**

```ts
it("rests each face up, whatever the turn about the vertical", () => {
  for (const face of [1, 2, 3, 4, 5, 6] as const) for (const yaw of [0, 1, 2.5]) {
    const up = new THREE.Vector3(...FACE_NORMALS[face]).applyQuaternion(restingQuaternion(face, yaw));
    expect(up.y).toBeCloseTo(1, 6);
  }
});
it("ends exactly on the faces asked, apart, inside the tray, never through its floor", () => {
  const tray = { x0: -0.4, x1: 0.4, z0: -0.25, z1: 0.25, floor: 0 };
  for (const seed of [1, 2, 3, 99]) {
    const plan = planThrow([4, 3], tray, 0.09, seed);
    const pose = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion() };
    for (let t = 0; t <= THROW_SECONDS; t += 1 / 60) {
      for (const die of plan) {
        poseAt(die, t, pose);
        expect(pose.position.y).toBeGreaterThanOrEqual(tray.floor + 0.045 - 1e-6);
        expect(pose.position.x).toBeGreaterThanOrEqual(tray.x0 + 0.045 - 1e-6);
        expect(pose.position.x).toBeLessThanOrEqual(tray.x1 - 0.045 + 1e-6);
        // same for z
      }
    }
    const ends = plan.map((die) => { poseAt(die, THROW_SECONDS, pose); return { p: pose.position.clone(), q: pose.quaternion.clone() }; });
    expect(ends[0].p.distanceTo(ends[1].p)).toBeGreaterThan(0.09 * 1.3);
    expect(new THREE.Vector3(...FACE_NORMALS[4]).applyQuaternion(ends[0].q).y).toBeCloseTo(1, 6);
    expect(new THREE.Vector3(...FACE_NORMALS[3]).applyQuaternion(ends[1].q).y).toBeCloseTo(1, 6);
    expect(poseAt(plan[0], THROW_SECONDS, pose)).toBe(true);
  }
});
it("is the same throw for the same seed", () => { /* two planThrow calls with seed 5 give equal poses at t = 0.7 */ });
```

- [ ] **Step 2: Run them and see them fail** — `npx vitest run src/app/immersion/_three/dice-throw.test.ts` — FAIL.

- [ ] **Step 3: Implement**

A small seeded generator inside the module (the visual randomness only; the faces come from the server). Each die: start above the visitor's edge of the tray, end at a seeded spot (two dice kept apart), the horizontal path eased out and folded back off the far or a side wall (reflect any coordinate that passes the inset bound, so the path stays inside); height = rest height plus three decaying arcs (about 0.22, 0.08, 0.03 m) ending by 0.8 × `THROW_SECONDS`; rotation = `final × axisAngle(spinAxis, turns · 2π · (1 − ease(t)))` with `ease` reaching 1 at 0.85 × `THROW_SECONDS`, then a damped tilt of a few degrees that is exactly 0 at `THROW_SECONDS`. `restingQuaternion`: the rotation taking `FACE_NORMALS[face]` to `+y`, then `yaw` about `+y`.

- [ ] **Step 4: Run the tests** — PASS.

- [ ] **Step 5: Commit** — `feat(casino): plan a dice throw that ends on the server's faces`

---

### Task 4: The dice table in the room

**Files:**
- Create: `src/app/immersion/_three/casino-dice-table.ts`
- Create: `src/app/immersion/_three/casino-screens.ts` (the table screens' canvases; later tables add theirs here)
- Modify: `src/app/immersion/_three/casino-room.ts:320-343` (today's dice and tray replaced), `:670-673` (idle die motion removed), `CasinoRoom` type (adds `dice`)
- Modify: `src/app/immersion/_three/world.ts:99-107` (Target kind)
- Modify: `src/app/immersion/_lib/casino-layout.ts` (the dice footprint, if the table grows)
- Test: `src/app/immersion/_lib/casino-layout.test.ts` (unchanged tests must still pass)

**Interfaces:**
- Consumes: Task 2 (`DiceControlId`, `DiceScreen`, `DiceTableCommand`, `diceControls`), Task 3 (all), `canvas`, `finish`, `wrap`, `fontFamily` from `./textures`.
- Produces:
  - Target kind in `world.ts`: `{ kind: "casino-control"; game: TableGame; control: string; name: string }` (`name`: the control's French label).
  - `diceScreenTexture(screen: DiceScreen, colour: string): THREE.CanvasTexture` in `casino-screens.ts` (1024 × 576: title, `big` in large type, the histogram with bars and the dashed gold theory line as on `/table/des`, `throws`, then `lesson` wrapped).
  - `type DiceTable = { interactables: THREE.Object3D[]; command(c: DiceTableCommand): void; hover(control: DiceControlId | null): void; stop(): void; landed(): boolean; tick(dt: number): void }` and `buildDiceTable(parent: THREE.Group, at: { x: number; z: number }, turn: number, options: { reduced: boolean; onLanded: () => void }): DiceTable`. `stop()` puts a throw in flight at its final pose and calls `onLanded` once.
  - `CasinoRoom.dice: DiceTable`.

- [ ] **Step 1: Build the table**

Today's tray made deeper (walls of copper over felt, inside about 0.8 × 0.5 m, floor at 0.86 m), two dice of 9 cm with rounded edges (`RoundedBoxGeometry` from `three/examples/jsm/geometries/RoundedBoxGeometry.js`, part of three) and inset pips on all six faces per `FACE_NORMALS`; a small copper cup on the rim where the second die waits with « un dé ». Controls with `userData.target` of kind `casino-control`: two brass plates « 1 dé » / « 2 dés » and three chips « ×1 », « ×10 », « ×100 » on the visitor's rim (canvas labels), each with an invisible proxy at least 8 cm across. The focused or hovered control glows (emissive), the pressed plate stays lit. The screen: a plane about 1.8 × 1.0 m behind the tray at eye height (about 1.75 m), turned to the visitor, redrawn on `screen` commands only (dispose the old texture). The station's old floating title screen stays above it. `tick` runs the throw with `poseAt`; reduced motion: `throw` goes straight to the final pose and `onLanded` is called at once. `rest(null)` shows the dice flat with 5 and 3 up.

- [ ] **Step 2: Mount it in the room**

In `casino-room.ts`, replace the dice block with `buildDiceTable(group, L.dice, towardCentre(L.dice.x, L.dice.z), …)`, push its `interactables`, re-aim `subject("des", …)` so the tray and the screen are both in frame (centre about 1.2 m high, distance about 2.3 m, elevation about 0.3), call `dice.tick(dt)` in `tick`, and expose `dice`. Keep the golden die untouched. Update the dice footprint in `casino-layout.ts` if the table's box grows.

- [ ] **Step 3: Run the checks**

Run: `npm run typecheck && npx vitest run src/app/immersion` — Expected: PASS (layout tests keep the aisle free).

- [ ] **Step 4: Commit** — `feat(casino): a real dice table in the casino room`

---

### Task 5: Table mode in the engine

**Files:**
- Modify: `src/app/immersion/_three/engine.ts` (MuseumApi, events, `REACH`, `pick`, `onPointerUp`, pointer move while inspecting, `onKeyDown`, `endInspect`, `state()`)
- Test: `src/app/immersion/_three/table-mode.test.ts` (pure helper, below)

**Interfaces:**
- Consumes: Task 4 (`CasinoRoom.dice`, the target kind), Task 2 (`TableGame`, `DiceTableCommand`).
- Produces:
  - `MuseumApi.setTable(game: TableGame | null): void` — while set: movement and the visit's keys are ignored except E and Échap (which end the inspection), clicks and taps on that table's `casino-control` targets call `events.onTableControl`, pointing at one calls `area.casino.dice.hover`.
  - `MuseumApi.diceTable(command: DiceTableCommand): void` → `area.casino?.dice.command(command)` (every built casino room, like `setCasino`).
  - Events: `onTableControl(game: TableGame, control: string): void`, `onTableLanded(game: TableGame): void`.
  - `state().table: { game: TableGame | null; landed: boolean }` for the headless proof.
  - In `table-mode.ts` (new, no three): `tableKeyOwner(code: string, table: TableGame | null): "visit" | "page"` — with a table, `KeyE` and `Escape` are the visit's, every other key the page's.

- [ ] **Step 1: Failing test for the key split**

```ts
it("leaves every key to the page at a table, except E and Échap", () => {
  expect(tableKeyOwner("KeyE", "des")).toBe("visit");
  expect(tableKeyOwner("Escape", "des")).toBe("visit");
  expect(tableKeyOwner("ArrowLeft", "des")).toBe("page");
  expect(tableKeyOwner("KeyW", "des")).toBe("page");
  expect(tableKeyOwner("KeyW", null)).toBe("visit");
});
```

- [ ] **Step 2: Run it, see it fail; implement `table-mode.ts`; run it, see it pass.**

- [ ] **Step 3: Wire the engine**

`REACH["casino-control"] = 3`. `pick` skips `casino-control` targets unless `table === target.game`. In `onKeyDown`, when `tableKeyOwner(code, table) === "page"`, return before `keys.add`. In `onPointerUp`, when `table` is set and the tap did not move, pick at the pointer and, for a `casino-control`, call `events.onTableControl`. On pointer move while inspecting with no button down, hover as above. `endInspect` calls `area.casino?.dice.stop()` and sets `table = null` (the page also clears it). The room's `onLanded` calls `events.onTableLanded("des")`.

- [ ] **Step 4: Run the checks** — `npm run typecheck && npx vitest run src/app/immersion` — PASS.

- [ ] **Step 5: Commit** — `feat(casino): a table mode in the 3D visit, where the page owns the keys`

---

### Task 6: The page plays the dice on the table

**Files:**
- Create: `src/app/immersion/_components/CasinoTableBar.tsx` (shared shell)
- Create: `src/app/immersion/_components/DiceTableBar.tsx`
- Modify: `src/app/immersion/_components/Immersion.tsx:801-807` (the open station), `:1501` (panel or bar), the events object (`onTableControl`, `onTableLanded`), the prompt for `casino-control`

**Interfaces:**
- Consumes: Task 2, Task 5 (`setTable`, `diceTable`, the two events), `CasinoHook` (`view`, `busy`, `play`, `sound`), `GAME_SOUND.des`, `clientLogger`.
- Produces:
  - `CasinoTableBar({ label, words, status, controls, focus, keys, touch, onControl, onLeave }: { label: string; words: string; status: string; controls: TableControl[]; focus: string | null; keys: string; touch: boolean; onControl(id: string): void; onLeave(): void })` — pattern of `ArcadePanel.tsx`: a `section` with `aria-label`; a visually hidden block with `words` and a `role="status"` paragraph with `status`; the controls as `<button>`s in order (`aria-pressed` for plates), visible as 44 px buttons on touch, otherwise `sr-only focus:not-sr-only` so a tabbed-to button shows with a visible focus ring; « Reculer » (calls `onLeave`); on a computer, the `keys` line.
  - `DiceTableBar({ casino, api, touch, landed }: { casino: CasinoHook; api: MuseumApi | null; touch: boolean; landed: number })` — `landed` is a counter Immersion bumps on each `onTableLanded("des")`.

- [ ] **Step 1: Wire Immersion**

When `casinoOpen` and `playsOnTable(casinoOpen)`: render `DiceTableBar` instead of `CasinoPanel`, call `api.setTable("des")` (effect, cleared with `setTable(null)` when it closes). `onTableControl` forwards to the bar (a ref or state); `onTableLanded` bumps `landed`. The prompt for a `casino-control` target reads its `name`.

- [ ] **Step 2: The dice bar**

State: `dice` (from `view.diceLast?.dice ?? 2`), `focus` (`DICE_START_FOCUS`), `shown` (the `TableView` the table and the words show), `pending` (a result waiting for the landing), `status`. On mount: `diceTable({ type: "rest", faces: shown.diceLast?.faces ?? null })`, `set`, `screen`. Keys: a `window` `keydown` listener while mounted, ignoring `event.repeat` and keys typed in inputs, using `diceKey`; `move` changes `focus` among enabled controls; `activate` runs `controlIntent(focus)`. A throw while `busy` or `pending` is ignored. A throw: `sound("jeton")`, `await play({ type: "dice", dice, rolls })`; on `ok` with `faces`, keep the view in `pending`, send `throw` and `sound(GAME_SOUND.des)`; on refusal, `status` = the server's message (`casino.status.error`) and the screen keeps its state; a thrown error goes to `clientLogger.error("Musée · Casino des Souvenirs", …)`. When `landed` changes: `shown = pending`, redraw the `screen`, `status` = `diceWords(...)`. Every change of `dice`, `busy` or `focus` sends `set`. Clicks from the room arrive as control ids and go through `controlIntent`.

The visit's chip count needs no holding for the dice (no chips are at stake); the poker PR adds that hold.

- [ ] **Step 3: Run the checks** — `npm run typecheck && npm run lint && npm test` — PASS.

- [ ] **Step 4: Commit** — `feat(casino): the dice are played on their table in the 3D visit`

---

### Task 7: Docs, proof and PR

**Files:**
- Modify: `docs/CASINO_CHALLENGE_SPEC.md` (« In the 3D visit »: the dice are played on their table), `src/app/immersion/README.md` (new files), `src/app/(app)/table/README.md` (`faces`)

- [ ] **Step 1: Update the three docs** (one paragraph each, English).

- [ ] **Step 2: Full checks**

Run: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` — Expected: all pass; keep the output for the PR.

- [ ] **Step 3: Headless proof**

`npm start` on a free port with `DATABASE_URL=postgres://none:none@127.0.0.1:1/none` (background), Edge headless with `--remote-debugging-port=9555`, a node CDP script in the scratchpad. On `/immersion?debug=1&salle=casino`: walk to the dice (`__musee3d.moveTo`), press E, check `state().table.game === "des"`; press Space, screenshot mid-throw and after `state().table.landed`; check the hidden words match the screen; press 1 then C (a hundred throws); press E mid-throw and check the dice are settled and E again re-opens a working table; repeat at 360 × 740 and with `prefers-reduced-motion` emulated (no motion, landed at once); a refused move via a blocked request (`Fetch.enable` failing `/api/casino`) shows the message. Save the screenshots in the shared notes folder.

- [ ] **Step 4: Only if the screen is not legible at 360 × 740** (its lesson text under about 11 px high in the
  screenshot): add `MuseumApi.tableFocus(on: "table" | "screen")`, which glides the inspection's centre and
  elevation up to the screen; the dice bar calls it with « screen » after a landing on a portrait viewport
  narrower than 640 px, and « table » at the next throw. Re-run the 360 × 740 proof, commit
  `feat(casino): on a phone, the camera rises to the dice's screen after a throw`.

- [ ] **Step 5: Push and open the PR**

`git push origin HEAD:refs/heads/casino/dice-table`, then `gh pr create` (title `feat(casino): play the dice on their table in the 3D visit`, body: what changed, how to see it — `/immersion?salle=casino`, walk to « Dés du Futur », E —, the checks' output, the screenshots, what is left: roulette, jackpot, poker PRs; ending with `🤖 Generated with [Claude Code](https://claude.com/claude-code)`). Do not merge: ask the user.
