# Casino upgrade Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The same Casino des Souvenirs, bigger and alive: a 35 % larger 3D room laid out by rule, Nova walking and
advising, five learning levels, a progress dashboard, music and effects with separate controls, Tunisian touches,
better cards — the six games' rules and layouts untouched.

**Architecture:** Pure, tested modules carry every decision (`casino-layout.ts`, `nova-walk.ts`, `levels.ts`,
`dashboard.ts`, the audio fields of the sealed state, the music pattern); the three.js room and the React
components only draw what they return. The 3D room gets the visitor's position through the existing area `look`.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript strict, Tailwind v4, three.js (lazy, `src/app/immersion/`),
Web Audio API, Vitest (node env: React rendered with `createElement` + `renderToStaticMarkup` in `.test.ts`).

**Spec:** `docs/superpowers/specs/2026-12-04-casino-upgrade-design.md`

## Global Constraints

- French UI: accents, « guillemets » with NBSP inside, NBSP before : ; ! ? (`const NB = " "`, `{NB}` in JSX).
- Code, comments, commits in English; commits `feat(casino): …` / `fix(casino): …`, ending with
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Commits stay on local `main`; never push `main`.
- No new dependency, no downloaded asset, no new cookie or storage key (`legal.ts` unchanged).
- Errors go through `clientLogger` / `logger`. Accessible: labels, keyboard, contrast ≥ 4.5:1, reduced motion stops
  every new animation. Works at 360 px.
- The six games' rules, bets, payouts, layouts and texts do not change.
- Nova keeps its current figure (the suited hologram); no robot.
- Definition of done: `npm run typecheck`, `npm run lint`, `npm test`, `npx next build --webpack` all pass.

## Review Focus

1. An old save (no audio fields) must load with music off, volumes 40/80, and the effects switch as it was.
2. Nova must never stand inside a footprint or the entrance corridor, and must stop when the visitor is within 3 m
   or the Nova panel is open — even when it was mid-path.
3. Music must never start without the visitor turning it on, must stop when the tab is hidden, and must be silent
   while the 3D visit is muted.
4. The card choice must still deal uncollected cards first; a level preference that would empty the pool is ignored.
5. At 360 px the casino bar (title + level + audio controls) and the dashboard must not scroll sideways.

---

### Task 1: A bigger room, laid out by rule

**Files:**
- Create: `src/app/immersion/_lib/casino-layout.ts`, `src/app/immersion/_lib/casino-layout.test.ts`
- Modify: `src/app/immersion/_three/gallery-plan.ts:63` (roomSize), `src/app/immersion/_three/gallery-rooms.ts` (`casino()`, its call),
  `src/app/immersion/_three/casino-room.ts` (read the layout)

**Interfaces:**
- Produces: `CASINO_SIZE = { w: 9.7, d: 10.8, high: 5.6 }`;
  `casinoLayout(w: number, d: number): CasinoLayout` with
  `type Spot = { x: number; z: number }`, `type Footprint = { x0; x1; z0; z1 }`,
  `CasinoLayout = { stage: Spot & { r: number }; nova: Spot; poker: Spot; dice: Spot; roulette: Spot; jackpot: Spot;
  caseAt: Spot; board: Spot & { turn: number }; door: Spot & { turn: number }; lanterns: Spot[]; columns: Spot[];
  goldenDie: Spot; welcomeZ: number; footprints: { id: string; box: Footprint }[]; corridor: Footprint; posts: Spot[] }`.
  `posts` are Nova's stopping points (one by each of stage, poker, dice, roulette, jackpot, board).

- [ ] **Step 1: Write the failing tests** in `casino-layout.test.ts`:
  - `"is about 35 % bigger than the old 7.2 by 8 room"`: `CASINO_SIZE.w / 7.2` and `CASINO_SIZE.d / 8` in [1.3, 1.4]; `high` 5.6.
  - `"keeps every footprint inside the walls with 0.3 m to spare"` for `casinoLayout(9.7, 10.8)`.
  - `"leaves at least 1.2 m of floor between any two footprints"` (box-to-box gap, columns and case included).
  - `"keeps a clear corridor from the entrance to the stage"`: `corridor` spans x −0.7…0.7 from z −0.3 to the stage's front, and no footprint overlaps it.
  - `"puts Nova's posts on free floor"`: each post is ≥ 0.5 m from every footprint and inside the walls.
- [ ] **Step 2: Run** `npx vitest run src/app/immersion/_lib/casino-layout.test.ts` — Expected: FAIL (module missing).
- [ ] **Step 3: Implement `casinoLayout`**: positions as fractions of `w`, `d` (stage at z = −0.53 d; poker/dice at
  x = ∓0.3 w, z = −0.22 d; roulette/jackpot at x = ∓0.3 w, z = −0.7 d; case on the right wall at z = −0.42 d;
  board on the left wall near the entrance; door on the left wall at z = −0.7 d; columns at the four walls' quarter
  points; lanterns three over the central aisle). Footprints are the colliders `casino-room.ts` uses today, moved.
- [ ] **Step 4: Run the test** — Expected: PASS.
- [ ] **Step 5: Wire it**: `roomSize("galerie-table")` returns `{ w: CASINO_SIZE.w, d: CASINO_SIZE.d }`;
  `casino(group, RW, RD, …)` gets the room size and `high = CASINO_SIZE.high`; its console moves to `-RW / 2 + 0.45`.
  `buildCasinoRoom` reads every position from `casinoLayout(w, d)` and returns `colliders` from `footprints`.
  Add to `gallery-plan.test.ts`: `"the casino is 9.7 by 10.8"`. Run `npx vitest run src/app/immersion` — PASS.
- [ ] **Step 6: Commit** `feat(casino): a 35 % bigger room, its objects placed by rule`.

### Task 2: Nova walks, stops, speaks and points

**Files:**
- Create: `src/app/immersion/_lib/nova-walk.ts`, `src/app/immersion/_lib/nova-walk.test.ts`
- Modify: `src/app/immersion/_lib/casino.ts` (`CasinoView.nova`), `src/app/immersion/_three/casino-room.ts`,
  `src/app/immersion/_three/gallery-rooms.ts` (`Decor.tick` gets `look`), `src/app/immersion/_three/nova.ts`
  (walking bob/lean only), `src/app/immersion/_components/Immersion.tsx` (fills `view.nova`),
  `src/app/immersion/_three/textures.ts` (bubble texture)

**Interfaces:**
- Consumes: `CasinoLayout.posts`, `footprints` (Task 1); `novaLine` from `table/_lib/ai/nova.ts`.
- Produces: `type Walker = { x: number; z: number; yaw: number; post: number; leg: number; pause: number }`;
  `newWalker(posts: Spot[]): Walker`;
  `stepNova(w: Walker, input: { dt: number; posts: Spot[]; visitor: Spot | null; talking: boolean; reduced: boolean; face: Spot | null }): Walker`;
  `NOVA_STOP_RADIUS = 3`, `NOVA_SPEED = 0.6` (m/s), `NOVA_PAUSE = 4` (s at each post);
  `shortLine(text: string, max = 90): string` (first sentence, cut on a word with « … » when longer);
  `CasinoView.nova: { text: string; game: CasinoObject | null }` (`emptyView.nova = { text: "", game: null }`).

- [ ] **Step 1: Write the failing tests** in `nova-walk.test.ts`:
  - `"walks from post to post and pauses at each"`: from `newWalker(posts)`, stepping 0.1 s for 60 s visits ≥ 3 posts, speed never above `NOVA_SPEED`.
  - `"stops and turns to the visitor within 3 m"`: visitor 2 m away → position unchanged over 1 s, yaw points at the visitor (± 0.05).
  - `"stays put while its panel is open"`: `talking: true` → position unchanged.
  - `"with reduced motion stands at the first post"`.
  - `"faces the recommended station when idle at a post"` (`face` given).
  - `"never enters a footprint"`: 120 s of steps against `casinoLayout(9.7, 10.8).footprints`, every position ≥ 0.35 m outside each box.
  - `shortLine`: keeps a short first sentence; cuts a long one at ≤ 90 chars ending with « … »; never splits a word.
- [ ] **Step 2: Run** `npx vitest run src/app/immersion/_lib/nova-walk.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** straight-line legs between consecutive posts (the layout guarantees free lines; if a
  test shows a crossing, add a waypoint in the layout and ledger it), smooth yaw turn (rate 3 rad/s).
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Wire it**: `Decor.tick?: (time, dt, look?: { x: number; z: number; inspectId: string | null }) => void`
  and the area tick passes `look` on. In `casino-room.ts`: Nova's group follows the walker; the `casino:nova`
  subject's `centre` is updated in place; `talking = look.inspectId === "casino:nova"`; a bubble sprite above Nova
  shows `shortLine(view.nova.text)` (hidden when empty); the station of `view.nova.game` (or the wheel when
  `game` is null and Nova advises a kind of card) gets a beacon: a pulsing column of light on its ring.
  `Immersion.tsx` computes `novaLine(...)` from the casino view (as `NovaSays` does) and passes it in `setCasino`.
  `casino.test.ts` (immersion): `emptyView.nova` is `{ text: "", game: null }`.
- [ ] **Step 6: Commit** `feat(casino): Nova walks the room, stops for the visitor, says its advice and points the way`.

### Task 3: Five learning levels

**Files:**
- Create: `src/app/(app)/table/_lib/ai/levels.ts`, `src/app/(app)/table/_lib/ai/levels.test.ts`
- Modify: `_components/CasinoBar.tsx`, `_components/Collection.tsx`, `src/app/immersion/_components/CasinoPanel.tsx`
  (show « Niveau N · Nom » beside the title)

**Interfaces:**
- Produces: `MASTERY = { seen: 3, maxError: 0.35 }`; `LEVELS = [{ level: 1, name: "Débutant", from: 0 },
  { 2, "Curieux", 2 }, { 3, "Explorateur", 4 }, { 4, "Expert", 6 }, { 5, "Maître du temps", 8 }]`;
  `mastered(memory: Memory): string[]` (arms); `levelOf(memory: Memory): { level: 1|2|3|4|5; name: string;
  mastered: number; next: { name: string; need: number } | null }`; `levelLabel(l) → "Niveau 2 · Curieux"`.

- [ ] **Step 1: Write the failing tests**: empty memory → level 1, 0 mastered, next Curieux need 2; an arm 3 right /
  0 wrong is mastered, 2 right / 0 wrong is not (seen < 3), 3 right / 2 wrong is not (error 3/7 > 0.35);
  8 mastered arms → level 5, `next` null; `levelLabel` uses an NBSP-free « Niveau 2 · Curieux ».
  A render test (`createElement(CasinoBarLevel…)` or the bar's level line) shows « Niveau 1 · Débutant ».
- [ ] **Step 2: Run** `npx vitest run "src/app/(app)/table/_lib/ai/levels.test.ts"` — FAIL.
- [ ] **Step 3: Implement**; render the label next to the title in the three places (wraps under it at 360 px).
- [ ] **Step 4: Run** — PASS.
- [ ] **Step 5: Commit** `feat(casino): five learning levels from what Nova has learned`.

### Task 4: The deal follows the level and avoids repeats

**Files:**
- Modify: `src/app/(app)/table/_lib/ai/croupier.ts` (`chooseCard` options), `src/app/(app)/table/_lib/games/table.ts` (`deal`)
- Test: `src/app/(app)/table/_lib/games/table.test.ts`, `src/app/(app)/table/_lib/casino.test.ts`

**Interfaces:**
- Consumes: `levelOf` (Task 3), `rarityOf` (`data/cards.ts`).
- Produces: `chooseCard(deck, memory, { rng, mode, exclude, collected, recent?: readonly string[], prefer?: (card: Card) => boolean })`.
  Inside the chosen arm (ia mode only): uncollected → not in `recent` → `prefer`; each filter applies only if it
  leaves ≥ 1 card. `RECENT_MAX = 10`. `deal` passes `recent` = last 10 history ids and `prefer` = rarity
  `commune` at levels 1–2, `rare` at 3–5 (cards without a year: no preference).

- [ ] **Step 1: Write the failing tests**: an arm with an uncollected rare and a collected commune still deals the
  uncollected one at level 1; with both uncollected, level 1 deals the commune, level 3 the rare (seeded rng, 50
  draws, all match); a card in `recent` is not dealt when its arm has another; when every card of the arm is
  recent, one is still dealt; hasard mode ignores both (uniform as before).
- [ ] **Step 2: Run** the two test files — FAIL on the new tests.
- [ ] **Step 3: Implement.** If an existing seeded test now picks another card, check it is only the new preference
  at work, update the expected card and ledger a `Ruling:` naming the test.
- [ ] **Step 4: Run** `npx vitest run "src/app/(app)/table"` — PASS.
- [ ] **Step 5: Commit** `feat(casino): the deal follows the visitor's level and avoids recent cards`.

### Task 5: The progress dashboard

**Files:**
- Create: `src/app/(app)/table/_lib/games/dashboard.ts`, `dashboard.test.ts`, `_components/Dashboard.tsx`,
  `src/app/(app)/table/progression/page.tsx`
- Modify: `_components/CasinoBar.tsx` (`GAMES`: « Progression » → `/table/progression`), `src/app/immersion/_lib/casino.ts`
  (`CASINO_OBJECTS.progression = { name: "Tableau de progression", verb: "Consulter" }`), `casino-room.ts`
  (the holographic board at `layout.board`, its proxy and subject), `CasinoPanel.tsx` (`what === "progression"`)

**Interfaces:**
- Consumes: `levelOf` (Task 3), `ACHIEVEMENTS`, `novaLine`, `errorEstimate`, `seen`, the deck.
- Produces: `dashboardOf(view: TableView, deck: readonly TableCard[], rooms: readonly TableRoom[]): Dashboard` with
  `Dashboard = { level: ReturnType<typeof levelOf>; games: { id: "roue"|"poker"|"des"|"roulette"|"jackpot"; name: string; played: number }[];
  tried: number /* of 5 */; answers: { right: number; total: number }; cards: { owned: number; total: number;
  byNature: { nature: Nature; owned: number; total: number }[] }; achievements: { name: string; what: string; done: boolean }[];
  arms: { room: string; roomName: string; kind: Kind; seen: number; success: number /* 1 − errorEstimate */; mastered: boolean }[] /* 10 */;
  next: { label: string; href: string; why: string } }`.
  `next`: Nova's recommended game if any, else the weakest arm → « La Roue des Connaissances », `/table`.

- [ ] **Step 1: Write the failing tests**: fresh view → tried 0, answers 0/0, owned 0 of the deck's size, 10 arms
  all seen 0 with success 0.5, next = the Roue; after stats `{ spins: 2, pokerPlayed: 1 }` tried = 2; history of
  3 right 1 wrong → 3/4; `byNature` totals add up to the deck; a render test of `Dashboard` contains
  « Votre progression », « Niveau 1 · Débutant », and no « NaN ».
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Implement** the data, the component (headings, a `<progress>`-like meter with `role="meter"` and
  text, a table of the ten kinds with their bars, the list of achievements with « obtenu / à obtenir » in words),
  the page (same shell as the other casino pages via `CasinoPage`), the nav link, the 3D board (screen texture
  « Tableau de progression » + « E : consulter ») and the panel case.
- [ ] **Step 4: Run** `npx vitest run "src/app/(app)/table" src/app/immersion` — PASS.
- [ ] **Step 5: Commit** `feat(casino): a progress dashboard, on its page and on a board in the room`.

### Task 6: Music and sound effects with separate controls

**Files:**
- Create: `src/app/(app)/table/_lib/music.ts`, `music.test.ts`, `_components/AudioControls.tsx`, `_components/useCasinoMusic.ts`
- Modify: `_lib/store/state.ts` (fields, defaults, parse), `_lib/store/actions.ts` (action `audio`), `_lib/sound.ts`
  (volume; new sounds), `_components/CasinoBar.tsx` and `CasinoPanel.tsx` (AudioControls replaces the lone
  « Sons » checkbox), `_components/CasinoPage.tsx` (starts `useCasinoMusic`), `src/app/immersion/_components/Immersion.tsx`
  (`useCasinoMusic` gated by the visit's mute)
- Test: `_lib/store/actions.test.ts`, `_lib/casino.test.ts`

**Interfaces:**
- Produces: `Table.music: boolean` (false), `Table.musicVolume: number` (40), `Table.sfxVolume: number` (80), integers 0–100;
  action `{ type: "audio"; music?: boolean; musicVolume?: number; sfxVolume?: number }` (invalid → rejected; values clamped);
  `playSound(name, volume = 80)`; `TableSound` adds `"decouverte"` and `"nova"`;
  `MUSIC_BPM = 90`; `HIJAZ = [0, 1, 4, 5, 7, 8, 10]` (semitones from D); `bar(n: number): { pad: number[]; drum: ("doum"|"tek"|null)[]; phrase: number[] | null }`
  (pure: the chord's notes in Hz, 8 steps of darbuka, a phrase every 4th bar); `createMusic(): { start(volume): void; setVolume(v): void; stop(): void }`;
  `useCasinoMusic(view: TableView | null, gate?: { muted: boolean; master: number })`.

- [ ] **Step 1: Write the failing tests**: `parseTable` of a v2 save without the fields → `music false, musicVolume 40,
  sfxVolume 80`, `sound` unchanged; out-of-range volumes in a save → clamped; the `audio` action sets each field,
  rejects a string volume, clamps 140 → 100; `bar(0)` has 8 drum steps with « doum » on step 0; every phrase note
  belongs to the Hijaz scale on D; `bar(3).phrase` not null, `bar(1).phrase` null; a render of `AudioControls`
  has two checkboxes and two `type="range"` with labels « Musique », « Volume de la musique », « Effets sonores »,
  « Volume des effets ».
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Implement**: the music schedules one bar ahead with `AudioContext.currentTime`, fades in 1.5 s / out
  0.6 s, stops on `visibilitychange` hidden and on unmount; errors via `clientLogger`. Sliders update the sound
  at once and send the action on release (`onPointerUp`/`onKeyUp`/`onBlur`). Effects play at `sfxVolume` when
  `sound` is on. `"decouverte"` plays when a card is won for the first time (where `"gagne"` plays today for a new
  card in TableGame/Roulette — the sound only, no visual change); `"nova"` when the Nova panel opens.
- [ ] **Step 4: Run** `npx vitest run "src/app/(app)/table"` — PASS.
- [ ] **Step 5: Commit** `feat(casino): music and sound effects, each with its own switch and volume`.

### Task 7: The Tunisian touches and the room's atmosphere

**Files:**
- Create: `src/app/immersion/_three/casino-decor.ts`
- Modify: `src/app/immersion/_three/casino-room.ts` (calls it), `src/app/immersion/_three/textures.ts` (`zelligeTexture()`, `doorTexture()`)
- Test: `src/app/immersion/_lib/casino-layout.test.ts` (decor positions)

**Interfaces:**
- Consumes: `CasinoLayout.door`, `lanterns`, `stage` (Task 1).
- Produces: `buildCasinoDecor(group, layout, { w, d, high, reduced, hq }): { tick(time: number): void }`.

- [ ] **Step 1: Write the failing tests**: the door is on a wall (|x| = w/2 − 0.05) and its 1.2 m-wide box is clear of
  every footprint; the three lanterns hang over free floor (≥ 0.8 m from footprints in plan) and below the ceiling by ≥ 1.2 m.
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Implement**: a zellige inlay ring (r = stage.r + 0.25 … + 0.55) on the floor; a zellige band 0.6 m high
  along the walls' foot; the Sidi Bou Said door (blue arch, white frame, black studs, on canvas) on the left wall;
  three copper lanterns (pierced cylinder, warm PointLight 0xffb36b, slow sway ±0.05 rad); chechia red (0xb91c1c)
  on the station screens' edges; holographic dust (Points) in the spotlight beams. Reduced motion: no sway, no dust motion.
  Zellige colours: blue 0x1d4ed8, white 0xf8fafc, copper 0xb87333.
- [ ] **Step 4: Run** `npx vitest run src/app/immersion` — PASS.
- [ ] **Step 5: Commit** `feat(casino): zellige, a Sidi Bou Said door, copper lanterns and holographic dust`.

### Task 8: Better cards

**Files:**
- Modify: `src/app/(app)/table/_components/Cards.tsx`, `_components/casino.module.css`, `src/app/immersion/_three/casino-room.ts`
  (card thickness and back), `src/app/immersion/_three/textures.ts` (`casinoCardTexture` back with zellige and band)
- Test: `src/app/(app)/table/_components/cards.test.ts` (new)

**Interfaces:**
- Produces: `classOf(card: { kind: Kind }) → "Fait réel · 2006–2026" | "Souvenir du futur — imaginé · 2027–2046"`;
  `GameCard` unchanged props.

- [ ] **Step 1: Write the failing tests**: `classOf` both kinds; a face-down render contains no « Fait réel » or
  « Souvenir du futur » (no answer leak) and contains the back's mark class; a revealed render contains the band text.
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Implement**: back face with a zellige pattern (CSS gradients) and the casino's mark around the
  existing content (title, room, icon stay); a 6 px visible edge (a pseudo-element under the card); a light sheen
  on the face; the flip eased `cubic-bezier(.2,.7,.2,1)` 0.8 s; the band at the face's foot. In 3D: the card gets
  a thickness of 0.012 and the zellige back. Reduced motion: no sheen, no flip animation.
- [ ] **Step 4: Run** `npx vitest run "src/app/(app)/table"` — PASS.
- [ ] **Step 5: Commit** `feat(casino): cards with depth, a zellige back, a smoother flip and their period`.

### Task 9: Docs, checks and the walk through

**Files:**
- Modify: `src/app/(app)/table/README.md`, `docs/CASINO_CHALLENGE_SPEC.md`, `docs/CASINO_DELIVERABLES.md`, `CREDITS.md`

- [ ] **Step 1:** Document the levels, dashboard, audio, room size, Nova's walk and the decor; CREDITS: zellige,
  door, lanterns and music made in code by the team.
- [ ] **Step 2: Run** `npm run typecheck`, `npm run lint`, `npm test`, `npx next build --webpack` — all pass.
- [ ] **Step 3: Browser walk** (headless Edge, `scratchpad/cdp.mjs`, local `next start`): `/immersion?salle=casino&debug=1`
  at 1280 × 800 and 360 × 640 — room screenshot; Nova moves between two shots and stops when `__musee3d.moveTo`
  puts the visitor near it; E on Nova, wheel, poker, dice, roulette, jackpot, case, board opens each panel;
  `/table`, `/table/poker`, `/table/des`, `/table/roulette`, `/table/jackpot`, `/table/collection` look as before
  (shots compared with production); `/table/progression` at 360 px has no sideways scroll; music on → an
  AudioContext running, off → suspended/stopped; reduced motion emulated → Nova at its post. No console errors.
- [ ] **Step 4: Commit** `docs(casino): the upgrade in the README, the spec, the deliverables and the credits`.

---

## Addendum tasks (the user's request of 4 December, evening — spec « Addendum »)

### Task 10: A 20 × 24 m room, 10 m high, with its space filled
- Test first: `roomSize("galerie-table")` is `{ w: 20, d: 24 }`; `casino-layout.test.ts` size test expects 20 / 24 / 10;
  a colonnade of at least 4 columns per side wall, none in the aisle or on a station; at least 5 lanterns over the
  aisle; every existing layout and Nova test still passes at the new size.
- Then: `CASINO_SIZE`, `casinoLayout` (columns every ~4 m along both side walls, lanterns along the aisle),
  spotlight distance from `high` in casino-room.ts. Commit `feat(casino): a hall of 20 by 24 m …`.

### Task 11: A sound for every game
- Test first (`sound.test.ts`): `soundRecipe(name, seconds?)` returns timed tones and noise bursts; every
  `TableSound` has one, inside 0–6 s; « roue » ticks span the spin and slow down; « bille » ends with a clatter;
  « rouleaux » whirrs; « arret » is one low clunk; `GAME_SOUND` gives each game (roue, poker, des, roulette,
  jackpot, collection) its own distinct sound.
- Then: `playSound` plays the recipe; wire each game's main action (TableGame deal → roue, Poker deal → melange,
  Dice roll → des, Roulette → bille, Jackpot → rouleaux and arret per reel, Collection open → vitrine).

### Task 12: Music with echo, on by default
- Test first: a new table has `music: true`, `musicVolume: 25`, `sound: true`, `sfxVolume: 80`; an old save without
  audio fields loads music on at 25 and keeps its saved `sound`; `impulse(rate, seconds, seed)` gives two channels
  of the right length whose energy decays (last tenth ≪ first tenth) and is deterministic.
- Then: defaults in state.ts; a convolver reverb in music.ts (wet ≈ 0.35); the context is created only after the
  visitor's first gesture (no console warning). Update README / spec / deliverables / CREDITS.
