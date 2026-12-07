# Casino tables played in 3D — design

Date: 2026-12-06 · Modules: `src/app/immersion/` (3D visit) and `src/app/(app)/table/` (the casino's server
game, dice only) · Label `casino` · Status: draft for approval

## 1. Intent

In the casino room of the 3D visit, the four games are played **on their tables**, with pieces that really
move: the dice are thrown into the tray, the ball runs round a real roulette wheel, the jackpot's lever is
pulled and its reels spin, the poker card is dealt and the chips are pushed. Today pressing E at a station
opens a side panel with the same game as the casino's web pages; the 3D tables are decoration.

Why: the casino challenge (CGI, « All in sur l’expérience utilisateur ») is judged on the casino mechanic
and the quality of the experience. A jury member walking into the room should play where they stand, not
read a form beside a static table. The result still teaches the same thing: the screen over each table
explains it.

## 2. Goals, non-goals, anti-goals

Goals
- Dice, roulette, jackpot and poker played on their 3D tables, with no side panel.
- Realistic moving pieces: dice that tumble, bounce off the tray's walls and settle on the server's faces;
  a ball that runs round the wheel's track and drops into a pocket; reels that spin and stop one after the
  other; a card slid out of a shoe and turned over; chips that slide to where they are bet.
- Each station's floating screen shows the odds before, and the result and its explanation after.
- Mouse, touch, keyboard and screen reader can all play every game, from start to finish.
- Ready-made models for the roulette wheel and the slot machine; everything else built in code.

Non-goals
- The wheel (« Roue des Connaissances »), Nova, the collection case, the progress board and the golden die
  keep their panel as today.
- The casino's own pages (`/table/des`, `/table/roulette`, `/table/jackpot`, `/table/poker`) do not change.
- No physics engine: the motion is scripted (see §5.3).
- No change to the games' rules, odds, costs or server checks, except that the dice tell which faces fell
  (§5.2).

Anti-goals (a failure even if it works)
- The browser decides or reveals a result: a die face, a pocket or a reel the server did not choose.
- A piece lands on something other than what the screen then announces.
- A game a keyboard-only or screen-reader visitor cannot finish, or a reduced-motion visitor has to watch.
- A slower room for everyone: models over budget, textures at full size, three.js loaded outside the visit.
- Unreadable at 360 px: the screen's text too small to read on a phone in portrait.

## 3. Constraints (from CLAUDE.md, the brief and the code)

- French UI with accents, « guillemets », a non-breaking space before ; : ! ? (written ` `). Code,
  comments and commits in English. Files written with LF.
- No new dependency. Three.js stays lazy-loaded inside `src/app/immersion/`; models load through
  `_three/assets.ts` (`GLTFLoader` + Draco) and the code-built piece shows until the file arrives, and stays if
  it never does (the rule of `assets.ts`).
- Works at 360 px wide; every animation is cut short or skipped with `prefers-reduced-motion`.
- Errors go through `logger` / `clientLogger` (`Musée · Immersion 3D`, `Musée · Casino des Souvenirs`).
- The server decides every result, as today (`(app)/table/_lib/games`, `POST /api/casino`). The browser
  sends only the visitor's choice.
- Assets credited in `CREDITS.md` (both models are CC BY) with a `LICENSE.txt` beside the file.
- One PR per table: dice first, then roulette, jackpot, poker. Each PR leaves the room working. The dice PR
  brings the shared pieces (`CasinoTableBar`, the `casino-control` target, the screen drawing, the
  page ↔ room messages, the dice's `faces`); a later PR starts from `main` once the earlier one is merged,
  or is stacked on its branch while it waits, and is moved onto `main` after the merge (*builder's call*).
  Until its own PR lands, a table still opens today's panel.

## 4. Approaches (decided with the user)

How the games are played in the room
- A. Keep the side panel, animate the table behind it. Least work; the table is still decoration.
- **B. Play on the table, no panel (chosen, « B, play on table »).** The pieces are the controls; a thin
  accessible layer gives the same moves to keys, touch buttons and screen readers.
- C. A full-screen game view per table. Breaks the walk-around feel of the room.

Where the result and its explanation show
- In a panel or a toast over the view.
- **On the station's floating screen (chosen, « Floating screen »).** Redrawn for each state; the same text
  goes to a live region for screen readers.

Where the roulette wheel and the slot machine come from
- Built in code, like today's.
- **Ready-made models (chosen, « 2 »)**: « Roulette Wheel » by sipulitrader and « Slot-machine » by
  nermin, both CC BY, from Sketchfab. The roulette becomes a full-size wheel, about 80 cm across, on its own
  wooden table (« make it a bit bigger like the roulette you know »). The slot machine's textures are shrunk;
  its reels and lever are split out of the model, or rebuilt in code if they are fused into it.
- Built in code: the dice, the chips, the cards and the poker table.

## 5. The design

### 5.1 Playing at a table

- The visitor walks up to a station and presses E (or clicks / taps it), as today. The camera moves to the
  table's close view (the existing `subject` of each station, re-aimed so the playing surface and the
  floating screen are both in frame). Movement keys are paused and the pointer is free, as in the existing
  inspection mode. E or Échap leaves.
- Instead of `CasinoPanel`, the page shows `CasinoTableBar` (pattern of `ArcadePanel.tsx`): no panel, only
  - for screen readers, a visually hidden block that says the table's state in words and an
    `aria-live="polite"` status with each result and its explanation;
  - the table's moves as real `<button>`s, in order. On touch screens they are visible as a row of
    44 px buttons at the bottom; on a computer they are visually hidden until focused (visible focus when
    tabbed to), and a one-line keys reminder shows instead;
  - the chip count already in the visit's bar.
- The pieces on the table are clickable targets (a new target kind `casino-control`: `{ game, control }`,
  raycast only while that table is open). Pointing at one lights it, as a station's ring lights today.
- Keys, the same idea at every table: ← → (or Tab in the hidden buttons) move the highlight between the
  table's controls, Entrée or Espace activates it, and each game keeps short keys (below).
- While a move is on its way the controls are disabled (`busy`), as the panels do today. A refused move
  (not enough chips…) shows the server's French message on the screen and in the live region.
- **Nothing is told before the piece lands** (*builder's call*): the table keeps the view it is showing until
  its motion ends, then shows the new one. The chip count in the visit's bar, the screen and the live region
  all wait for the landing, so the chips cannot give the poker verdict away before the card turns. With
  reduced motion the landing is immediate.
- **Phones in portrait** (*builder's call*): the close view frames the table and its screen together. If the
  screen's text is too small at 360 × 740, the camera may glide up to the screen once the result is in, and
  back to the table at the next move. The headless proof checks it at that size.
- The four game components stay for the web pages. `CasinoPanel` stays for `roue`, `nova`, `collection`,
  `progression`, `de-dore`.

### 5.2 The server: dice tell their faces

`diceLast` gains `faces`, the faces of the **last throw** of the series: `[a]` with one die, `[a, b]` with
two. The dice are drawn exactly as today (same calls to the random source, so results and seeded tests do
not change); only the pair is kept. Older tokens without `faces` still open: the 3D tray then shows the dice
at rest without a throw. Nothing else changes on the server.

### 5.3 How the pieces move (scripted, no physics engine)

The server's result is known before the animation starts, so each motion is planned to end on it:
- **Dice**: the final orientation is the one that puts the server's face up, with a random turn about the
  vertical. The throw starts from the visitor's side of the tray; the die follows an arc with two or three
  bounces of decreasing height, glances off a wall of the tray, and its spin decays to zero exactly at the
  final orientation (the rotation is « final orientation × a shrinking extra turn »), then a short settle
  wobble. About 1.6 s. Throw sound: the existing dice rattle (`GAME_SOUND.des`).
- **Roulette**: the wheel's rotor spins one way, the ball the other along the outer track, slows, drops
  onto the cone, hops over two or three frets and settles in a pocket of the period played; the rotor keeps
  turning slowly with the ball in it. The pocket is chosen among the period's pockets so that the ball's
  path is smooth. About 5 s. *Built as: the wheel rests until played, and after a landing it coasts to a
  stop in about 6 s (never under reduced motion).*
- **Jackpot**: the lever is pulled down and springs back; the three reels spin with motion blur (a
  faster-scrolling strip), and stop left to right on the server's Salle, Année, Impact, with a small
  overshoot. About 3 s.
- **Poker**: the card slides out of the shoe to the middle of the felt, face up as far as the statement
  needs (title and room); the chips bet slide from the visitor's stack onto the zone chosen; on the verdict
  the card turns over to show its year and kind, and the chips slide to the house or back to the visitor
  with their gain.
- **Reduced motion**: every piece is placed at its final state at once; the screen and the live region say
  the result as usual.
- The idle motion of today (the roulette disc turning, the ball circling) stops: the pieces move only when
  played.

### 5.4 The floating screens

Each game's screen is redrawn on a canvas when its state changes (not every frame), bigger than today's
(builder's call, about 1.8 × 1.0 m, at eye height behind the table while it is played), with the colour of
its station. Text is the casino's own, from `(app)/table/_lib/games` (`lesson`, `periodOdds`,
`jackpotExplain`, `statement`, `pokerExplain`), so the 3D room and the web pages always say the same thing.
The same words go to the live region. At 360 px the close view frames the screen large enough to read
(checked in the headless proof at 360 × 740).

### 5.5 The dice table (PR 1)

- Built in code: the tray of today, made deeper with padded walls of copper and felt; two dice with rounded
  edges and inset pips (the six faces drawn, unlike today's two). With « un dé », the second die waits in a
  small cup on the rim.
- Controls on the table: two brass plates « 1 dé » / « 2 dés », and three chips on the rim « ×1 », « ×10 »,
  « ×100 ». Clicking a chip throws. Keys: 1 and 2 choose the number of dice; Espace or Entrée throws once,
  T throws ten times, C a hundred times.
- With ×10 and ×100 the dice are thrown once in the tray (the last throw of the series, `faces`) while the
  screen's histogram fills bar by bar.
- The screen: the last result in large type, the histogram (observed frequency as bars, theory as the
  dashed gold line, as on `/table/des`), the number of throws, and `lesson()` underneath.
- Hidden words: « Deux dés. 37 lancers. Dernier lancer : 4 et 3, total 7. » then the lesson.
- The golden die at the foot of the column is not touched.

### 5.6 The roulette table (PR 2)

- The model « Roulette Wheel » set into a wooden table about 1.6 × 0.9 m, the wheel about 80 cm across at
  one end, a felt betting layout at the other with three zones: 2006–2016, 2017–2026, and 2027–2046 shown
  apart with a dashed frame and the « SCÉNARIO FICTIF » stamp, as on `/table/roulette`.
- The pockets are repainted in the three period colours. The model's number ring is an American wheel:
  38 pockets, « 0 » and « 00 » (§5.9). Its texture is replaced by one drawn in code (`textures.ts`, same
  top-down layout as the original): 36 pockets, 12 per period, alternating round the wheel so each colour
  has pockets all round, each marked with its period's short label (« 06–16 », « 17–26 », « 27–46 ») so
  colour is never alone; « 0 » and « 00 » become the two gold house pockets, where the ball never lands
  (the game draws a card of the period, not a number). The three period colours are the builder's call
  (contrast ≥ 4.5:1 for the labels).
- Controls: click a zone to place the two chips there (they slide across), then click the wheel (or its
  « Lancer la bille » plate) to launch. Keys: 1, 2, 3 choose the period; Espace or Entrée launches.
  *Built as: Entrée and Espace activate the focused control, and choosing a period moves the focus to
  « Lancer la bille », which stays off until a period is chosen.*
- The screen before: the odds of the chosen period (`periodOdds`: cards, chance of each, chance of a new card,
  share of each room) and the cost (2 jetons). After: the card the ball landed on, its rarity, whether it is
  new, its room.
- *Built as: the ball keeps its true size (9 mm) with a faint warm halo, bright in flight and fading after the
  landing, and the view comes closer to the wheel during the spin.*

### 5.7 The jackpot (PR 3)

- The model « Slot-machine », first of its two machines only, textures shrunk (§5.9). Its sign, its front
  panels and its button labels carry English words, dollar signs and a « Vegas Slot » logo: they are
  replaced by the museum's own French artwork drawn in code (« Jackpot Souvenir », « Salle · Année ·
  Impact », « 1 chance sur 5 », « Jetons virtuels : aucun argent réel »), and the buttons become plain.
- The reels are rebuilt in code at the model's three reel positions (the model's reel strips are dropped):
  real drums the museum draws itself, the Salle reel with room names, the Année reel years, the Impact reel
  short impact lines (canvas strips, a few dozen entries each). The lever is the model's own, split from its
  base so it can turn about its pivot.
- Controls: pull the lever (click it, or Espace / Entrée). The screen before: « 1 chance sur 5 », the cost.
  After: `jackpotExplain`, and on a win the legendary card with a halo.

### 5.8 The poker table (PR 4)

- Built in code: an oval table with a wooden rail and green felt, a fixed card shoe across from the visitor
  (Nova does not walk over to deal; it turns towards the table, as it already does for the station it
  recommends; *builder's call*), the visitor's
  chip stack, and two marked zones on the felt « Je te crois » and « Je détecte un bluff ».
- Controls: the shoe deals (« Nouvelle main »); 1, 2, 3 chips taken from the stack (clicking the stack adds
  one, up to the maximum); clicking a zone pushes them there and answers. Keys: N deals, 1 2 3 bet, C
  believes, B calls the bluff (the keys of today's poker).
- The screen: Nova's statement (`statement`) and the hint (`pokerHint`); after, the verdict and the clues
  (`pokerExplain`), and the card's source link stays on the web page (the screen names the room to see it in).

### 5.9 Models

Downloaded from Sketchfab by the user, kept outside the repo, inspected, then prepared
with Blender 5.x by a script in `scripts/` (pattern of `convert-guard.py`): textures shrunk (1024 px at most,
512 for small parts), unused nodes dropped, the moving parts named, Draco-compressed GLB written to
`public/models/casino/` with a `LICENSE.txt`. Budget: about 1 MB each after preparation (builder's call if
the model needs a little more).

What the inspection found (files downloaded by the user on 2026-12-06, read as data only):

- **Roulette Wheel** (sipulitrader, CC BY 4.0, 2.69 MB, 58 k triangles). One node « Cylinder » holding four
  meshes by material, each made of loose pieces: wood (1024 px texture), gold (no texture; it includes the
  turret, 18 k vertices), green felt, and the number ring (512 px texture, an American wheel seen from
  above, mirrored). **The rotor and the bowl are not separate nodes, but they separate cleanly by loose
  pieces**: every piece narrower than about 1.6 of the model's 2.14 units (the turret, the cone, the frets,
  the pockets and the number ring) belongs to the rotor; the wider ones (wooden bowl, ball track, gold rims)
  to the bowl. Checked by rendering the split in Blender. The script splits them into two nodes
  `roulette-rotor` and `roulette-bowl`, drops the number ring's texture (drawn in code, §5.6), re-encodes the
  wood texture, and scales the wheel to 80 cm (factor about 0.373).
- **Slot-machine** (nermin, CC BY 4.0, 8.69 MB, low-poly: about 2.5 k triangles per machine). Two machines
  side by side, each with named nodes: `strip1`–`strip3` (the reels, **separate**), `handel` (the lever,
  **separate** from the cabinet but one mesh with its base), `shell`, `trim`, `topsign`, `frontdisplay`,
  `lowerpayglass`, buttons. Thirteen PNG textures, two of them 2048 px (shell and trim). **The second
  machine carries a « Jurassic Park » logo: it is dropped entirely.** The first keeps its cabinet and lever;
  its reel strips, sign, front display, lower panel and button textures are dropped (replaced in code,
  §5.7); shell and trim go to 1024 px JPEG. The lever is split from its base by loose pieces, its origin set
  at the pivot. Scaled from centimetres to metres (about 1.55 m tall).

The code-built stand-in (*builder's call*): `assets.ts` shows the code-built piece first and keeps it when
the file never arrives (an error, or a visitor with Save-Data). So the roulette and the jackpot also have a
simpler code-built version that **plays the same game correctly**, at the same size: a wheel of the same
diameter with the period-coloured pockets drawn on it, the same ball path; a cabinet with the same code-built
reels and lever. The motions are computed from the sizes (track radius, pocket angles, reel positions), so
they run on either version. The model replaces the stand-in only while the table is idle, never in the
middle of a motion.

Credits: two rows in `CREDITS.md` (title, author, Sketchfab link, CC BY 4.0, « modifié par l’équipe : … »).

## 6. Tests and proof

- Unit (no three.js): the table states and their keys (`_lib/casino-tables.ts`), the planned motions end on
  the asked result (die orientation → face up; ball → pocket of the period; reel → value), the dice's
  `faces` (same results as before for the same seed, old tokens accepted), screen text in French with the
  non-breaking spaces.
- Each PR: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, and a headless-browser proof
  (Edge over CDP on a free port, not 9333 or 9444; `/immersion?debug=1`): screenshots of the table before,
  during and after a throw at desktop size and at 360 × 740, a keyboard-only game, and a reduced-motion run.

## 7. Left to the builder

Exact sizes and placement of the new tables and screens (inside `casino-layout.ts`, the tests keep the aisle
free), the motion curves and timings, the screen layouts, which existing sounds go with each motion, and the
three period colours.

## 8. Open

Nothing open. The model work (§5.9) lands with the roulette and jackpot PRs, not with the dice PR.

## 9. Addendum — 6 December, afternoon (the user's new request)

The user, after the dice PR (#61) merged: « make the room of casino has more good texture and fancy and make
all the games not just the dice game feel real, all of them I can play them on interactive, not on the
interface … and if you have further more improvement go for it ». So:

### 9.1 Every game is played at its table, the Roue des Connaissances too

- The roulette (§5.6), the jackpot (§5.7) and the poker (§5.8) as designed above.
- **The Roue des Connaissances** (« La Table du Temps », the casino's first game) also leaves its panel, which
  §2 had kept. Its wheel on the stage and its card already exist in the room; what moves to the table:
  - a croupier's table at the foot of the stage, in the room's new wood and felt (§9.2): a brass plate
    « Tourner la roue », the visitor's stack of three chips, and two zones on the felt « Fait réel » and
    « Souvenir du futur »;
  - « Tourner la roue » (or N): the server deals (`{ type: "deal" }`), the stage's wheel turns to the card's
    room (its existing spin), and the card is laid face down on the felt, title and room showing;
  - 1, 2, 3 (or clicking the stack) take 1 to 3 chips (up to `maxBet`); clicking a zone, or R / F, pushes
    them there and bets (`{ type: "bet", game, guess, bet }`); the card turns over to its year and kind, the
    chips slide to the house or come back with their gain;
  - the screen: before, the room's odds (`roomOdds`) and the round (« Carte 3 sur 10 »); after, the verdict
    and `outcomeText`; the hidden words say the same.
- Nova, the collection case, the progress board and the golden die keep their panel: they are not games.
- Order of the PRs: the room's look (§9.2) first, since the new tables use its materials; then the roulette,
  the jackpot, the poker and the Roue. One PR each, each leaving the room working.

### 9.2 The room's look (*builder's call*, as the user handed it over: « go for it »)

The room keeps its 70 % science fiction / 30 % Tunisian balance (2026-12-04 design §6) and its layout. It
gains the materials of a real casino hall, all drawn in code (canvas textures in `textures.ts`, no download):
- **Floor**: a deep-navy casino carpet with a fine gold and teal lattice of eight-pointed stars (the zellige's
  star, toned down), tiled; the red runner, the stage's zellige ring and the station rings stay on top.
- **Walls**: a dark walnut wainscot to about 1.3 m with a brass rail, above it a deep-plum fabric with a faint
  star damask; brass sconces with a warm glow between the columns (emissive, no extra lights).
- **Ceiling**: coffers with a soft cyan cove line, so the neon circuits read as part of a designed ceiling.
- **The tables**: one set of shared materials (`casino-materials.ts`): walnut with a grain, green baize with a
  fine nap, brass, a padded leather rail. The dice table, which is a plain dark box today, is re-dressed in
  them; the roulette, poker and Roue tables are built with them.
- **Light**: a warm pool of light over each game table (one shared spotlight per table on high quality, an
  emissive disc on the felt otherwise), so the eye goes to where one plays. *Built as: the spotlights only on a
  standard-density screen (pixel ratio ≤ 1.25), where they cost about 4 ms a frame on a laptop's integrated GPU;
  on a high-density screen they cost about 10 ms, so there, as on a phone, the warm disc is laid on the table.*
- Budget: textures 512–1024 px, made once and shared; nothing new when `highQuality` is off but the
  textures; the room's frame time is checked in the headless proof against today's.

### 9.3 The jackpot, as built (*builder's calls* in its PR)

- **The screen above the machine**: a 1.1 × 0.62 m screen floats directly above the cabinet, leaning a little
  towards the visitor, and the station's title floats higher; beside it, the framing would have been twice as wide,
  too wide for a phone held upright. It never covers the reels.
- **The lever is the only control**: a click or a tap on the lever or the machine's front, or Entrée or Espace,
  pulls it. It is never locked for want of jetons: the server decides, and a refused pull shows « Mise refusée » and
  the server's message on the 3D screen, in the bar and in the live region, and nothing moves.
- **Strips of 20 slots**: each reel carries 20 entries from the casino's deck (room names, years, impact lines),
  in a fixed order with no two equal neighbours. A pull lands each reel on the slot opposite the one showing at
  launch, and that slot is repainted with the server's value while it is out of sight. The deck reaches the room
  through `gallery-rooms.ts`, from the open rooms' exhibits.
- **The camera**: during a pull, the reels and the lever up close (`pull`, 1.0 × 0.6 m, so that the lever's ball is
  in view and the impact reel's two small lines read); on a computer, the machine and its whole screen between the
  page's header and the bar (centre 1.3 m, 3.3 m away); on a phone held upright, the machine and its screen seen
  almost straight on below the header (centre 1.0 m, 4.0 m away), and its screen alone after the reels stop.
- **`TableGame` widened early**: the type gained `"jackpot"` with the machine itself (its controls are
  `casino-control` targets of that game), and the page played it once wired (`TABLE_GAMES`).

### 9.4 The poker, played at its table on a computer (7 December)

The user's request of 7 December, at the poker's turn: « now the cards make them playable, i can move them and all
that and make the texture even more better and make the table even more bigger », then « dont include this version
on the phone just for the pc right now ». So the poker of §5.8 changes:
- **On a computer only.** The poker is played at its table only on a computer; a phone (and a tablet) keeps
  today's side panel, unchanged. *Builder's call:* a computer is `(pointer: fine) and (min-width: 1024px)`
  (`POKER_COMPUTER`), checked live; a touch on a hybrid device still taps the controls, and only a mouse or a pen
  drags.
- **A bigger table, finer textures.** An oval of 2.3 × 1.35 m over a padded oxblood leather rail with cream
  stitches, its felt at 0.86 m, a walnut top and apron with brass beads, two turned walnut pedestals on brass
  feet. The baize is drawn in code: a woven nap with a vignette, a gold pinstripe, the medallion « Casino des
  Souvenirs · Musée · 2046 », a dealing spot, the two zones in teal and rose with their words, and the bet's ring.
  No model is used. *Builder's calls:* the table stays where the round one stood, turned to the middle of the room;
  Nova's walnut-and-brass card shoe and the house's rack stand on Nova's side, across from the visitor, and the
  visitor's chips on their right; the two zones lie side by side on the visitor's half, the dealing spot in the
  middle, the bet's spot between the zones.
- **The card and the chips are moved by hand.** Pressed with the mouse, the card lifts and follows the pointer on
  the felt; let go on a zone it answers, elsewhere it stays where it was put. The bet chips move the same way; they
  answer nothing (the bet is chosen with 1 2 3, the bar or a click on the stack). The keys and a click on a zone
  still answer. *Builder's calls:*
  - **The play view.** The camera frames the whole felt and the whole screen behind it (`pokerViews.play`), not
    the felt alone, because Nova's statement, the question, is only on the screen. The table is then about 56 % of
    the width at 1280 × 800, so the card held lifts 22 cm, tilts its face 1 rad to the visitor and grows 2.2× to
    read (title, room, rarity); at rest it is its own size.
  - **Only a real let-go is a drop.** A short click (under 7 px), the browser taking the pointer back, a lost
    capture, the pointer leaving the view, the window losing the focus, leaving the table: the piece goes back
    where it was taken and nothing is answered (final review).
  - **The card is always taken where it is pressed.** Its target stands above the zones' and the bet chips', and a
    press prefers the card or the chips to any other target under the pointer, so a card lying over a zone or over
    the chips is taken, never answered.
  - **Free felt only.** The card never goes onto the shoe, the rack or the visitor's stack (keep-out boxes), so it
    can always be taken again.
  - **Nothing moves after the answer** until the next hand; nothing can be taken while the page waits for the
    server, and a bet chosen while the chips are held is applied when they are put down.
- **The answer's motion.** The card slides to its zone, the bet chips slide onto the same zone (as §5.3 and §5.8
  say), the card turns over, then the chips go to the house or come back with the gain; only then are the verdict,
  the clues and the chip count told. With reduced motion everything is placed at once.
- **The screen.** *Builder's call:* the table is built with a neutral screen (« Poker des Souvenirs », « Vrai, ou
  bluff ? », « Nova dit vrai, ou bluffe ? ») that names no key and no click, since a phone sees it too and plays in
  the panel; the keys and the drag are named only once the poker is open at its table on a computer, and the bar
  puts the neutral screen back when it leaves with no hand. A hint (« Indice ») adds Nova's hint line.
