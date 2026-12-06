# Le Mur de l'Oubli: falling memories, a wall of years, the lullaby, L'Effaceur — design

Date: 2026-12-06 · Challenge: Casse-site (`docs/CASSE_SITE_SPEC.md`) · Commit labels: `casse` (files under
`src/app/(app)/mur/`), `musee` (files under `src/app/immersion/`).

## Why

The user (security lead of the team) wants the museum's brick-breaker to be "so much cooler and creative" for the
Casse-site jury (Capgemini), who judge originality, quality, the mechanics, overall fun, and « l'inventivité de votre
visualisation, son fonctionnement avec la source choisie ». They did not know what they wanted; after seeing moving
sketches of seven ideas and two ways for the photos to fall, they chose:

- **A. Catch the memory**: a broken brick's photo falls with its year; caught, it goes to an album; missed, it
  greys out, « oublié ». (Their own idea, sharpened in the sketches.)
- My four picks, which they accepted: **the wall as a timeline**, **the lullaby**, **L'Effaceur as a final
  boss**, **more punch on `/mur`**.

Together they make one arc: you break through time from 2006 to 2046, you catch each memory before it is forgotten,
the hall's lullaby plays as you go, and the Effaceur waits at the top.

## Today (what exists, `origin/main` 4804a98)

- Rules: `src/app/(app)/mur/_lib/wall.ts` (bricks, balls, paddle, bonuses, rows, score; no drawing), physics in
  `physics.ts`, both tested by whole games in `wall.test.ts` and `physics.test.ts`.
- `/mur`: `MurDeLOubli.tsx`, one wall of 35 bricks (5 rows = 5 rooms × 7 exhibits), real fact = 2 hits, souvenir du
  futur = 3 hits (dashed lavender). A moon ball leaving years (`art.ts`, `yearAt`: 2006 at the paddle → 2046 at the
  top). Bricks drawn as museum pieces. A broken brick pops its photo for 1.8 s (`PHOTO_SECONDS`, `drawPhoto`).
  Bonuses « Vue large » (Webb), « Les ciseaux » (CRISPR), « Fusée réutilisable ». A cleared row saves the room's two
  souvenirs du futur in the visit (`visit-store.ts`). No combos, no shake.
- 3D: `immersion/_three/arcade-game.ts` wraps the same rules into screens (welcome, room card, 3-2-1, play, room
  freed, results), one level per room (its 7 cases laid out by `layout()`), combos ×2…×5; `mur-screen.ts` draws it
  (shake, flash, falling photo pop, orbs), `mur-3d.ts` puts it on the hall's big screen, `Immersion.tsx#onArcade`
  turns events into sounds and screen-reader notes, `ArcadePanel.tsx` has the phone buttons.
- Settings and record: `prefs.ts`, localStorage key `musee-mur-v1`, declared in `conforme/_lib/legal.ts`.
- The hall plays « La berceuse de la Lune » (`immersion/_three/mur-song.ts`, through `soundscape.ts`).

## Goals

1. **Catch the memory.** Every broken brick (except the three bonus bricks, which drop their bonus as now) drops a
   photo of its exhibit with its year, swaying as it falls. Caught by the paddle: « Souvenir retrouvé », +100, it
   flies into the album. Missed: it lands grey with « oublié » and fades. Both views.
2. **The wall is a timeline.** Each brick stands at the height of its exhibit's year: 2046 at the top, 2006 low. A
   year scale on the left edge, and a dashed « aujourd'hui » line at 2026 with « ↑ imaginé · réel ↓ ». The real facts
   (2006–2026) form the lower wall; the souvenirs du futur (2027–2046) sit above, behind them. The ball's year
   (`yearAt`) uses the same scale, so the year beside the moon is the year of the line it crosses. Both views.
3. **The lullaby.** Each broken brick rings the next note of « La berceuse de la Lune » as a bell; a cleared room
   ends the phrase with its chord. In 3D the hall's own song steps back while the game is played, so the breaks carry
   the tune. Both views.
4. **L'Effaceur.** When the wall is down (on `/mur`) or after the fifth room (3D: a sixth level), the Effaceur
   arrives: a living ink blot holding an eraser, drifting along the top. It rubs out the past again (grey fog bricks
   appear where bricks were broken) and drops erasers; an eraser that touches the paddle shrinks it for a while. Eight
   hits on it and it is beaten: « Le musée est sauvé ! ». Both views.
5. **More punch on `/mur`**, like the 3D screen has: combos, shake, debris that falls with gravity, slow motion on
   the last brick of a room (both views), a short buzz on phones.

## Non-goals

- The hall's real brick wall falling (idea 4), new bonuses (idea 6), cracked bricks healing (idea 7), daily
  challenge or ghost: not in this PR.
- No change to the hidden « casse » page mode, the archives, the hall, the server, or the data in `src/content/`.
- No new storage key, no new dependency, no audio or image file.

## Anti-goals (a failure even if it works)

- Guilt or punishment: a missed photo is « oublié » for this game only and can be caught in the next one; the
  Effaceur never takes back a saved souvenir; losing to it still says the museum's memories are safe.
- A photo, a fog brick or the Effaceur hiding the ball or the paddle, or making the game unreadable at 360 px.
- An imagined souvenir shown without « imaginé », or any new fact not in `src/content/`.
- A wall that is unbeatable or tedious: the boss must be winnable in about a minute by an average player; slow mode
  must make everything gentler.
- Breaking the 3D visit or the other sessions' work (PR #55 is changing `Immersion.tsx` and `engine.ts`).

## Constraints

CLAUDE.md applies: French UI text with accents, « guillemets », NBSP before ; : ! ?; English code and commits;
keyboard, 4.5:1 contrast, reduced motion, 360 px; errors through the logger; LF line endings; typecheck, lint, test,
build must pass. three.js stays in `src/app/immersion/`.

## Approaches considered

1. **Shared rules in `wall.ts` (chosen).** Photos, timeline layout, combos, the boss and the song's note counter
   become part of the rules engine both views already share; `art.ts` gets the shared drawings (polaroid, Effaceur,
   fog brick, year scale). One set of tests covers both views; the two views only draw and make sounds. Costs a
   careful refactor of `wall.ts` and `arcade-game.ts` (the 3D combos move into the rules).
2. Build each feature twice, in `MurDeLOubli.tsx` and in `arcade-game.ts`/`mur-screen.ts`. Faster to start, but the
   two views drift apart and the game logic leaves the tested place. Rejected.
3. A new separate game mode (« Mode frise ») next to the current game. Keeps the old game untouched but splits the
   challenge into two games to explain to the jury, and doubles the upkeep. Rejected.

The user handed me the how; approach 1 is my call.

## The design

### 1. Catch the memory (`wall.ts`)

- New item kind falling beside bonuses: `Memory = Rect & { id: string; x0: number; age: number }`, in
  `mur.memories`. Dropped on `casse` of any brick that is not in `POWERS`, from the brick's centre.
- It falls at `MEMORY_FALL` (≈ 110 units/s, slower than bonuses) and sways in the rules (so what is drawn is what is
  caught): `x = x0 + sin(age · 2.2 + seed(id)) · 18`, clamped to the field. Hit box ≈ 56 × 56.
- Caught when it touches the paddle: `+POINTS.souvenir` (100), event `{ type: "souvenir"; id }`. Catching a bonus
  capsule also sends `souvenir` for its exhibit (the bonus brick is a memory too).
- Missed when it passes the bottom: event `{ type: "oublie"; id }`.
- Memories keep falling while the ball waits on the paddle after a lost ball (the `pret` phase moves falling items
  too), so they can still be caught. Clearing a room on `/mur` (`rangee`) does not touch them.
- **The last brick's photo can be caught too.** When the last brick of the wall (or of a 3D level) breaks, the wall
  does not end at once: the balls leave the field (no more bounces), the paddle still moves, and `gagne` (or
  `effaceur-arrive` on `/mur`) comes only once every falling memory and bonus has been caught or has gone past the
  bottom. In 3D this delays « Salle libérée ! » by those 1–4 seconds. (My call, over "catch it automatically" or
  "lose it", so all 35 photos can be caught in every game.)
- **Album**: `MurPrefs.album: string[]` (exhibit ids caught at least once), in the existing key `musee-mur-v1`;
  `parsePrefs` keeps only known-looking ids (`/^[a-z]+-(0[1-9]|f[12])$/`) and dedupes. The legal text of that key
  becomes « Vos réglages, records et album du Mur de l'Oubli. » (`legal.ts`; `conforme.test.ts` must still pass).
- **Views**: the photo is drawn as a polaroid (picture, year; lavender frame + « imaginé » for a souvenir du futur),
  reusing the pictures and the `drawPhoto` look of `art.ts`. Caught: it flies to the album strip (top of the field,
  last few thumbnails + « Album 12 / 35 »), « Souvenir retrouvé +100 » floats up. Missed: grey, « oublié », fades
  in 2 s. Reduced motion: the photo falls straight, no fly-to-album arc (see "left to the builder" for the rule).
- `/mur` sidebar gets « Votre album »: 35 slots in room order, a caught one shows its thumbnail and year (and
  « imaginé »), linking to its exhibit; others are dashed empty frames. « Dernier objet retrouvé » stays.
- 3D: the album count shows on the screen's side panel (under « VITRINES »); the results screen adds « Souvenirs
  retrouvés : n ». The 1.8 s photo pop is replaced by the falling photo in both views.
- Screen readers: « Photo : title (year) » when it falls (as now), « Souvenir retrouvé : title. » when caught,
  « Souvenir oublié : title. On le retrouvera à la prochaine partie. » when missed.

### 2. The wall as a timeline (`wall.ts` layout + `art.ts` yearAt)

- One scale for everything: `yearY(year)` maps 2046 → `TIME.top` and 2006 → `TIME.bottom` (start values: 96 and
  440 of the 600-unit field, keeping the band above 2046 free for the Effaceur; paddle stays at 556), and `yearAt(y)` is its inverse, clamped to 2006–2046. The moon's
  year trail uses it.
- `/mur`: one column per room (room order = `openRooms()` order), column width = (field − sides − gaps) / 5. Each
  brick is centred on `yearY(year)`, height `TIME.brick` (≈ 22). Bricks of one column that would overlap get side
  by side **lanes**: greedy by year, a brick takes the first lane whose last brick ends above it (with a 2-unit gap);
  the column is split into as many equal lanes as it needs. Room names are written under the columns.
- 3D: each level is one room, so its 7 cases form a small timeline of their own: same `yearY` for height, lanes
  spread across the field's width (the 3D cases are big, so most cases get their own lane, like a staircase of
  years). The left year scale and the « aujourd'hui » line are drawn on the 3D screen too.
- Tests: no two bricks overlap, every brick is inside the field and above the paddle zone, each brick's centre
  `yearAt` equals its year (± 1), futur bricks are all above the « aujourd'hui » line.

### 3. The lullaby (`sound.ts`, song data)

- `mur-song.ts` stays where it is (five 3D files import it; it is plain data with no three.js), and the new
  `src/app/(app)/mur/_lib/song.ts` reads the tune from it.
- `notes(song)`: the lead's notes without rests (26 notes). The game counts breaks (`mur.notes`, reset by a new
  game, carried across 3D levels); each `casse` plays `bell(lead[n % 26])` (two sines, short attack, ~1.6 s decay,
  like the hall's bells) instead of today's « casse » crunch. A `rangee` (room cleared) plays that bar's chord softly.
  `touche`, `raquette` and the other sounds stay.
- 3D: while the visitor is at the console, the hall's « song » layer fades to silence (≈ 1 s) and comes back when
  they leave. This needs a small switch in the 3D sound engine (`soundscape.ts`/`sound.ts`); keep it minimal.
- Sound off (`prefs.sound`) or visit muted: nothing plays, as today.

### 4. L'Effaceur (`wall.ts` boss + views)

- New phase `"effaceur"`. On `/mur`, when the last brick falls, instead of `gagne` the wall emits
  `{ type: "effaceur-arrive" }` and enters the phase (the ball keeps playing). In 3D, `arcade-game.ts` adds a sixth
  level after the five rooms, card « L'Effaceur », same rules, starting with no bricks.
- The Effaceur: a rect ≈ 130 × 64 units, moving along the top band (x by a slow sine across the field, y gently
  bobbing around 70). Hit by a ball: ball bounces off it, `hp − 1`, `+POINTS.effaceur` (100), event
  `{ type: "effaceur-touche"; hp }`. `hp` starts at `EFFACEUR_HP` = 8 (slow mode: 5).
- Every `FOG_EVERY` (4 s; slow 6 s) it rubs one empty brick slot back as a **fog brick** (grey, 1 hit, 10 points,
  drops no photo), up to 6 fog bricks at once, choosing among the slots of bricks broken in this game (3D: the boss
  level uses the last room's slots). Event `{ type: "brouillard"; id }`.
- Every `ERASER_EVERY` (3 s; slow 5 s) it drops an **eraser** from under itself (falls at 200 u/s). Touching the
  paddle: the paddle shrinks to 60 % for 5 s (`mur.shrink`), event `{ type: "gomme" }`. « Vue large » still widens
  from the shrunk size.
- `hp` reaches 0: event `{ type: "effaceur-vaincu" }`, `+POINTS.vaincu` (1000), then `gagne`. Fog bricks and erasers
  vanish.
- **Lives during the fight work as everywhere else** (my call): losing the balls in play costs one life and the ball
  waits on the paddle again; the Effaceur's `hp` and the fog bricks stay, erasers in flight and the shrink are
  cleared. Only with no life left: `perdu`, message « L'Effaceur s'enfuit… Vos souvenirs sauvés le restent. ».
  So the fight is never sudden death, the fight starts with at least 2 balls (`lives = max(lives, 2)` when the
  Effaceur arrives, event `{ type: "renfort" }`, « Le musée vous rend une balle. » when it adds one).
- Drawing (`art.ts`, `drawEffaceur`): an ink blot with a wobbling edge (no wobble with reduced motion), two white
  eyes, a pink eraser; flashes light when hit; 8 pips « L'EFFACEUR » at the top. Fog brick: grey with ░ texture.
- Screen readers: « L'Effaceur arrive : il efface le passé. Touchez-le huit fois. », « Touché ! Encore n. »,
  « Une gomme ! La raquette rétrécit. », « L'Effaceur est vaincu. Le musée est sauvé ! ».
- `docs/CASSE_SITE_SPEC.md` describes it; `/mur`'s « Comment jouer » gets one line about it.

### 5. More punch

- **Combos move into the rules** (`wall.ts`): `mur.chain` (bricks broken since the ball last touched the paddle),
  `mur.bestChain`, from the second brick on `+POINTS.casse × (min(chain, 5) − 1)`, event `combo`. `arcade-game.ts`
  uses it instead of its own `applyCombo` (same rule, so 3D scores do not change); `/mur` shows « COMBO ×3 +150 »
  floating up and « Meilleur combo » in the end card.
- `/mur` shake on each break (stronger with the combo), debris: the broken piece bursts into ~9 fragments that fall
  with gravity and fade (replaces the straight ░ particles). Both off with reduced motion.
- **Slow motion** on the last brick of a row (`/mur`) or of a level (3D): when that brick is the last one and a ball
  is within ~90 units heading to it, the views run the rules at ×0.3 for up to 1.2 s, with a dark vignette and
  « DERNIÈRE VITRINE ». A view-side time scale; the rules stay deterministic. Off with reduced motion.
- **Buzz on phones**: `navigator.vibrate(12)` on a break, `30` on a caught photo, `[40, 30, 40]` on a cleared row,
  only on touch devices, only when the wall's sound is on and motion is not reduced (« Couper le son » stops it too).

## Calls I made (the user can overturn any of them)

- Bonus bricks drop their bonus capsule, not a photo; catching the capsule counts in the album.
- A caught photo is +100; the album lives in the existing settings key; a photo already in the album still scores.
- Saving the souvenirs du futur stays tied to clearing a room, not to catching photos.
- Fog bricks give no photo; the Effaceur never unsaves anything.
- On `/mur` the boss comes after the whole wall; in 3D it is a sixth level.
- Vibration follows the sound setting instead of a new setting.
- The 3D hall song steps back during play.
- A room or level ends only once its last photos have been caught or have fallen, so every photo can be caught.
- A lost ball during the Effaceur costs one life as usual, and the fight starts with at least 2 balls.

## Left to the builder

- Exact constants (scale, lane gap, speeds, timers, sizes) tuned by playing at 1280 and 360 px; the tests pin the
  rules, not the numbers.
- The drawings' details (polaroid, Effaceur, fog, debris), within the museum's colours.
- How the 3D screen fits the year scale beside its side panels.
- Whether reduced motion also stills the photo's sway in the rules (it is drawn without sway either way).

## Testing

- `wall.test.ts`: a photo drops on a break and is caught (`souvenir`, +100) or missed (`oublie`); bonus bricks drop
  no photo; memories keep falling in `pret`; combos score as the 3D did; the Effaceur arrives after the last brick,
  takes 8 hits, re-fogs slots, an eraser shrinks the paddle, `effaceur-vaincu` then `gagne`; slow mode gentler; a
  scripted whole game reaches `gagne` through the boss.
- Layout tests (timeline): no overlap, inside the field, `yearAt` at each brick ≈ its year, futur above the line.
- `arcade-game.test.ts`: six levels, the boss level last, scores carried, combo rule unchanged.
- `prefs` test: album parsed, deduped, bad ids dropped.
- `song` test (moved): the tune's data; notes without rests = 26.
- In the browser (headless Edge, 1280 × 800 and 360 × 740): `/mur?debug=1` and the 3D screen
  (`/immersion?debug=1`, `__musee3d.visit("galerie-mur")`, console at (3.2, −11.4)); screenshots of the timeline wall,
  a falling photo, the album, a combo, the slow motion, the Effaceur; no console error; no sideways scroll at 360 px.
