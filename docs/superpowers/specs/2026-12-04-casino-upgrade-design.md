# Casino des Souvenirs — 2046: the upgrade (design)

Date: 2026-12-04 · Challenge: « All in sur l’expérience utilisateur » (commits labelled `casino`)
Source request: the team lead's « FINAL MASTER PROMPT — IMPROVE THE EXISTING CASINO ONLY ». The lead's NOVA
picture (the chechia robot) is **not** part of this work: "man in the suit for now". Nova keeps its look (the
hologram of a young man in a three-piece suit) and gains behaviour; the robot comes later, separately.

## Why

The casino is judged by CGI on user experience. It already plays well (six games, a real Thompson-sampling
croupier, chips sealed by the server). What it lacks is the *room* around the games: it is small (7.2 × 8 m),
Nova stands still, nothing tells the visitor how far they have come, there is no music, and nothing in it says
« Tunisia », the team's identity. The upgrade makes the same casino bigger, alive and readable, without
touching how the games play.

## Goals

1. The 3D casino room ~35 % bigger on each side, with more space between stations and a higher ceiling.
2. Nova keeps its look, and comes alive: it walks between the stations, turns to the visitor, says its advice
   in a bubble and shows the game it recommends.
3. Five learning levels computed from what the croupier has learned, shown everywhere the title is shown.
4. A progress dashboard: level, games tried, right answers, cards discovered, achievements, learning per kind of
   card, recommended next challenge. On its own page and on a screen in the 3D room.
5. Music (generated in the browser) and sound effects with separate on/off and volume controls.
6. A 70 % sci-fi / 30 % Tunisian look in the room: zellige, a Sidi Bou Said door, copper lanterns, chechia red.
7. Better-looking cards: thickness, a new back, a smoother flip, a clear « fait réel / souvenir du futur » band.

## Non-goals and anti-goals

- **The six games keep their rules, layouts, questions, scoring and animations.** The lead listed five (Roue des
  Connaissances, Réel ou Futur ?, Poker, Dés, Roulette); the sixth, the Jackpot Souvenir, is kept unchanged too.
  No new button or panel inside a game.
- No second casino room, no rebuild of the room: `casino-room.ts` is edited in place; every existing object
  stays (wheel, stage, card, stations, case, columns, golden die, welcome screen, spotlights, circuits).
- Nothing outside the casino changes for the visitor: other rooms, the homepage, the logs, the cyber room.
- No audio or model file downloaded, no generated asset, no new dependency, no new cookie or storage key.
- Failure even if it "works": music that starts by itself; Nova walking into the visitor or through a table;
  a dashboard that shows numbers the server does not have; a phone at 360 px that cannot reach the controls.

## Constraints (from the repo contract, CLAUDE.md)

- French UI with correct typography (NBSP before : ; ! ?, « guillemets »); code and commits in English.
- Accessible: labels on every control, keyboard, contrast ≥ 4.5:1, `prefers-reduced-motion` stops the walk,
  the sway, the particles and the flip animation (Nova then stands at its post).
- 360 px wide must work. three.js stays lazy-loaded inside `src/app/immersion/`.
- No new storage key: the audio settings go into the casino's existing sealed save (`musee-casino-v2`),
  already declared in `legal.ts`. Old saves load with the new fields at their defaults.
- Assets are our own: the zellige, the door, the lanterns and the music are drawn or synthesised in code and
  noted in `CREDITS.md`.

## Approaches considered

- **A — Build everything in code, in the existing files (chosen).** Positions by rule, textures drawn on
  canvas, the music with the Web Audio API, Nova's existing figure moved by a small walk controller. No file
  to license, no download, nothing replaced.
- B — Generated or downloaded assets (models, music tracks): costs credits or licences, adds heavy files to a
  lazy-loaded scene, breaks "our own assets". Rejected.
- C — Keep the room's size and only add the systems (levels, dashboard, music): cheaper, but drops the
  bigger room and the living Nova, both asked for. Rejected.

## Design

### 1. A bigger room, laid out by rule
- `roomSize("galerie-table")` becomes 9.7 × 10.8 m (×1.35 each side); the ceiling goes from 4.6 m to 5.6 m.
- A new pure module `src/app/immersion/_lib/casino-layout.ts` returns every position from `(w, d)`: stage,
  stations, case, columns, golden die, welcome screen, dashboard screen, door, lanterns, Nova's posts and path.
  `casino-room.ts` reads it instead of its hard-coded numbers. The same objects, spread further apart.
- Tests: everything inside the walls with a margin; ≥ 1.2 m of floor between any two footprints; a clear
  corridor from the entrance to the stage; Nova's path never inside a footprint.

### 2. Nova comes alive (same figure)
- `nova.ts` keeps the hologram exactly as it is; it only gains a walking motion (a light bob and lean while
  moving) and stays `buildNova(reduced, hq) → { group, tick }`. No replacement.
- Behaviour (pure, tested, in `casino-layout.ts` / a small `nova-walk.ts`): Nova strolls between posts next to
  the stations. When the visitor comes within ~3 m, it stops and turns to face them. When the visitor presses
  E on Nova, it stays put while the panel is open. The interaction proxy moves with it and the camera subject
  follows its position. With reduced motion, Nova stands at its post by the stage.
- A speech bubble (canvas sprite) above Nova shows a short form of its current line (the existing `novaLine`).
  The station Nova recommends gets a beacon (a pulsing column of light) and Nova faces it when idle.

### 3. Five levels
- `levelOf(memory)` in `_lib/ai/levels.ts`: a kind of card is *mastered* when it was seen ≥ 3 times and its
  estimated error (mean of Beta(1 + wrong, 1 + right)) is ≤ 0.35. Levels by kinds mastered, out of 10:
  1 Débutant (0–1), 2 Curieux (2–3), 3 Explorateur (4–5), 4 Expert (6–7), 5 Maître du temps (8–10).
  Returns the level, its name, kinds mastered, and what is left to reach the next level.
- Difficulty follows the level, inside the croupier's existing choice (the arm is still chosen by Thompson
  sampling): within the arm, levels 1–2 prefer « commune » cards, levels 3–5 prefer « rare » ones; cards dealt
  in the visitor's last 10 are avoided when the arm has others. Order inside the arm: cards not yet collected
  first (as today), then not dealt recently, then the level's rarity; each rule applies only when it leaves at
  least one card. Imagined cards are all « épique », so for those five kinds only the first two rules act: that
  is accepted. The game's rules, bets and payouts do not change.
- The level sits beside the existing title, which stays as it is (the title measures the collection, the level
  measures learning). The bar shows « Niveau 2 · Curieux » next to the title; at 360 px it wraps to its own line.

### 4. The progress dashboard
- `dashboardOf(view)` (pure) builds: level and progress bar; games tried out of five, counted from the server's
  stats (Roue des Connaissances / Réel ou Futur ? as one flow by `spins`, Poker, Dés, Roulette, Jackpot); right answers / answers;
  cards discovered out of the deck, by type (découverte, innovation, invention 2046); achievements earned;
  the ten kinds of card with their estimated success and how many were seen; the recommended next challenge
  (Nova's `game`, else the weakest kind → the Roue).
- Shown on a new page `/table/progression` (« Votre progression »), linked from the casino bar's menu, and in
  the 3D room on a holographic board near the entrance (E opens the same component in the panel).
- Everything shown comes from the server's view; nothing is computed from what the browser claims.

### 5. Music and sound effects
- The sealed state gets `music: boolean` (default off), `musicVolume` and `sfxVolume` (0–100, defaults 40 and
  80) next to the existing `sound` (effects on/off). One new action, `{ type: "audio", … }`, validated like the
  others; old saves get the defaults.
- `_lib/music.ts`: a generated loop, about 90 bpm — a slow sci-fi pad (two detuned oscillators, low-pass),
  a soft darbuka pattern (doum/tek from filtered noise and a sine thump), and now and then a short phrase in a
  Hijaz-like scale. Starts only after the visitor turns it on; fades in and out; stops when the tab is hidden.
- `playSound` takes the effects volume. New effects: a soft chime when a card is discovered, a two-note greeting
  when Nova is spoken to. Controls (`AudioControls`): two switches and two sliders, in the casino bar and in the
  3D casino panel.
- In the 3D room the casino music has its own small pipeline (not the visit's engine), and it is silent whenever
  the visit is muted; its volume is the casino's music volume times the visit's master volume. The room's own
  atmosphere keeps playing under it, a little lower while the music plays. The visit's own sounds are unchanged.

### 6. The Tunisian touches (subtle)
- A zellige inlay ring around the stage and a zellige band along the bottom of the walls (canvas texture: an
  eight-point star pattern in Sidi Bou Said blue, white and copper).
- One Sidi Bou Said door (blue, arched, white frame, studs) on a side wall, as decoration.
- Three copper lanterns hanging with warm light and a slow sway; chechia red on the station screens' edges.
- Holographic dust in the spotlight beams; the welcome screen and sign keep their text.

### 7. Cards
- 2D (`Cards.tsx`, `casino.module.css`): a new back (zellige pattern and the casino's mark), a visible edge,
  a light sheen on the face, a smoother flip; a band on the face: « Fait réel · 2006–2026 » or « Souvenir du
  futur — imaginé · 2027–2046 ». Same size, same layout, same text.
- 3D (the card beside the wheel): the same back texture, a real thickness, the same band.

## Shared files touched (outside `src/app/(app)/table/` and the casino's own 3D files)

- `src/app/immersion/_three/gallery-plan.ts` — the casino's size in `roomSize`.
- `src/app/immersion/_three/gallery-rooms.ts` — `casino()` uses the room size and the new height.
- `src/app/immersion/_three/engine.ts` — only if the room needs the visitor's position for Nova (one call).
- `src/app/immersion/_components/CasinoPanel.tsx` — the dashboard and the audio controls in the panel.
- `CREDITS.md`, `docs/CASINO_CHALLENGE_SPEC.md`, `docs/CASINO_DELIVERABLES.md`, the casino README.

## Left to the builder

The lantern and door details, the exact music notes, bubble wording
length, the dashboard's visual layout (it follows the casino pages' existing style).

## How it is checked

Unit tests for the layout, Nova's walk, the levels, the dashboard data, the audio settings and their action,
the card choice by level; then typecheck, lint, the full suite and the build; then a headless-browser walk:
the room at desktop and 360 px, Nova walking and stopping, each station's panel, the six games played once on
their pages, the dashboard, music and effects switched on and off, reduced motion.

## Addendum — 4 December, evening (the user's new request)

The user asked: « make it huge space and much bigger and with sound effects as well for every game and with little
music in the background like echo sounds real », and chose, when asked, a room of **20 × 24 m, 10 m high** and
music and effects **on by default, quiet**. This supersedes « off by default » above (§ audio).

- **Room:** 20 × 24 × 10 m. Objects keep their shares of the room (casino-layout.ts). The extra space is filled
  with a colonnade along both side walls, a row of copper lanterns over the aisle, and spotlights whose reach
  follows the ceiling's height. The aisle from the door to the stage stays free; Nova keeps its round.
- **A sound for every game** (synthesised, no files): the wheel ticks as it slows; the poker deck is shuffled; the
  dice rattle; the roulette ball rolls and clatters; the jackpot reels whirr and each stops with a clunk; opening a
  card in the collection rings like glass. Outcomes keep « gagné », « perdu », « découverte », « jackpot ».
- **Music with a real room's echo:** the loop goes through a reverb (a convolver with a decaying impulse made in
  code, about 3 s), mixed in gently. Quiet by default (25 %), effects on (80 %). It starts at the visitor's first
  click or key (browsers allow nothing before), stops when the tab is hidden, stays silent while the 3D visit is
  muted, and the switches still turn either off; the choice is saved. A returning visitor keeps the effects
  setting already saved.
