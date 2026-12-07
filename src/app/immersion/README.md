# Immersive visit — the museum in 3D

Spec: `docs/MUSEUM_SPEC.md` §13 · Address: https://spiderverse-ndi.xyz/immersion · Assets: `docs/ASSETS_3D.md`

The same museum as the classic visit (`src/app/(app)/`), walked through in first person: a rotunda,
five rooms, 35 display cases. It is part of the national subject, not a challenge of its own.
Three.js is loaded only here, and only once the visitor presses « Entrer dans le musée ».

## Where the code lives

| File | What it does |
|---|---|
| `page.tsx` | The page: reads the museum's content and loads the visit lazily |
| `_components/Immersion.tsx` | The interface around the 3D view: prompts, exhibit panel, touch buttons, settings |
| `_components/Quete.tsx` | The interface of the secret quest: documents, keypad, journal, the core's words |
| `_three/engine.ts` | The engine: camera, movement, examination, travel between areas, the test hooks |
| `_three/world.ts` | The rotunda and the rooms, built from the content |
| `_three/themes.ts`, `room-decor-plan.ts`, `room-decor.ts`, `room-textures.ts` | What makes each room its own place: a spaceship (Espace), a clinic (Santé), a greenhouse (Planète), a data centre (Numérique), an agora (Société). The cases stay where `plan.ts` puts them |
| `_three/flag-plan.ts`, `flags.ts` | The flags of Tunisia and France on the far wall of the reception hall, drawn in code to their official proportions |
| `_three/reception-plan.ts`, `reception.ts` | The reception hall where every visit starts: desk, badge reader, glass doors to the rotunda (plan, then scenery) |
| `_three/receptionist.ts` | The receptionist behind the desk: a loaded character (Rocketbox, MIT), her gestures and small habits (working at her screen, nodding, fidgeting), the head and eyes that follow the visitor, the lips that follow her recorded voice |
| `_lib/recorded-voice.ts`, `_lib/voix-accueil.json` | The receptionist's own voice: her lines recorded once (`scripts/voice-receptionist.mjs`, ElevenLabs, run by hand) and served from `public/voix/accueil/`, with the mouth shapes along each sentence |
| `_three/accueil-song.ts` | « Le hall s’éveille », the quiet music of the reception hall (played by `sound.ts`) |
| `_three/badge.ts`, `badge-face.ts` | The visitor's badge and lanyard: held in the hand, then worn on the chest. Printed with the visitor's chosen name, visitor ID and level, or « VISITEUR » for a guest |
| `_lib/check-in.ts`, `_three/dialogue.ts` | The check-in at the desk: « C’est ma première visite. » / « J’ai déjà un badge visiteur. » drawn as glass panels between the visitor and the desk (mouse, tap, ↑ ↓, 1–2, Entrée), a name or a visitor ID typed in a hidden field, the receptionist's lines (`CHECK_IN_LINES` in `narration.ts`, recorded with her ElevenLabs voice) |
| `_lib/visitor.ts`, `visitor-client.ts`, `_lib/server/visitors-*.ts`, `src/app/api/visiteurs/` | The register of visitors: visitor IDs (`V-7K4Q-2P9X`), name rules, the API (create, find, delete, progress; rate-limited, same-site only) and its store (the `visitors` table in Neon in production, memory elsewhere). The ID is kept on this device (`musee-visiteur-v1`); « Réglages » shows the badge and deletes the profile |
| `_lib/progress.ts`, `_three/mvp-cutscene.ts` | The badge's level and the MVP card: ten counted rooms raise it from Niveau 1 to 11 (kept in `musee-progres-v1` and, with a personal badge, in the register through `/api/visiteurs/progres`); the first entry into the Archives Oubliées plays the cutscene that turns the badge into the gold « CARTE MVP » (its timeline is a tested function; the gold overlay is in `badge.ts`) |
| `_three/access-badges.ts`, `access-desk.ts`, `_components/AccessScreen.tsx` | The two access badges on the reception counter, one per challenge: « Un café, deux sucres, trois erreurs dans les logs » (opens `https://un-cafe-deux-sucres.spiderverse-ndi.xyz`) and « Conforme by design » (opens `/statistiques`). Pointed at, a card lifts and glows in its colour (« Scanner pour entrer – nom »); scanned (E, a click or « Scanner »), it goes to the reader, access is granted, the camera pulls back to a wide shot and flies to the receptionist's screen, which starts up and shows the challenge (about 5.6 s; a fade with reduced motion). « Passer l’animation » throughout, « Retour à l’accueil » plays it back (Escape too). Our security headers forbid showing any page of the site inside another, so the screen opens the challenge in a new tab. The visitor's own badge is untouched |
| `_lib/returning.ts` | One flag in the browser: has the welcome been done before? Offers « Passer l’accueil » |
| `_three/plan.ts`, `motion.ts` | Sizes, walls and movement as plain tested functions |
| `_three/objects.ts`, `assets.ts`, `models/` | The 35 objects: made in code, some replaced by a real free model |
| `_three/sound.ts`, `soundscape.ts` | Every sound, synthesised in code: no audio file |
| `_lib/narrator.ts` | The museum's voice: one sentence at a time, subtitles, pause and resume; speaks through a replaceable "voice engine" (today the browser's French voice) |
| `_lib/narration.ts` | What the voice says: an exhibit's stored texts word for word, the five room welcomes, and the receptionist's five lines |
| `_components/Ecoute.tsx` | « Écouter la description » on an exhibit's card |
| `_components/Aide.tsx` | « Aide et commandes »: how to move, on a computer and on a phone; opened from the entrance screen and from « Réglages » |
| `_three/quest-world.ts` | Quest objects in the rooms: the folded sheets, the locked case, the workbench |
| `_three/passage.ts`, `quest-passage.ts` | The hidden stairs, the small maze, the fluorescent clues and the armoured door (plan, then scenery) |
| `_three/flashlight.ts`, `fluorescence.ts` | The flashlight's two lights (white, ultraviolet), and the marks that glow only in the ultraviolet beam |
| `_three/archive-plan.ts`, `archives.ts` | « Les Archives Oubliées »: the chamber, the core, the restoration |
| `_three/gallery-plan.ts`, `gallery.ts`, `gallery-rooms.ts` | « La Galerie haute » (`docs/MUSEUM_SPEC.md` §14): the balcony 4 m up, its two flights of stairs, the three doors to the games' rooms, and the rooms with their « Jouer » console. `/immersion?depuis=galerie` brings the visitor back onto the balcony |
| `_three/arcade-game.ts`, `mur-screen.ts`, `mur-3d.ts`, `_components/ArcadePanel.tsx` | « Le Mur de l'Oubli » on the museum screen of its room (§14.1): the game flow on the `/mur` rules (welcome, one level per room on its own wall of years, combos, the falling photos caught into the album, a last level against L'Effaceur, results), the picture with its display cases, the screen in the room (slow motion for a room's last case), the buttons over the view. Each broken case rings the next note of the hall's lullaby, so the hall's own song steps back while the wall is played (`soundscape.ts` `MUR_PLAY_SOUND`) |
| `_three/mur-archives-plan.ts`, `mur-archives.ts`, `_lib/archive-drawer.ts`, `_components/ArchivePanel.tsx` | The archives of the Mur de l'Oubli's room: along its side walls, one oak cabinet per room of the museum. « Ouvrir le tiroir » pulls its drawer out and shows that room's file cards in date order (real successes with their source; a souvenir du futur stays blank until it is saved). The game on the far wall is unchanged |
| `_three/soc-layout.ts`, `soc-room.ts`, `walker.ts`, `security-room.ts`, `_lib/cyber.ts`, `_components/CyberPanel.tsx`, `SecurityRoom3D.tsx` | « Cyber Escape Challenge », the security room (§14.2): one 20 m × 14 m room for the museum and the game's page, every object usable (five equipments, the decoration), each opening its view or card beside it with the game's own puzzles and server checks; the room shows the progress (lamps, drawer, brick, open door) and the Jauge de l'Oubli; the open exit door leads to the incident report and « Mission accomplie ». `/immersion?salle=cyber-escape` starts inside the room |
| `_three/guard-plan.ts`, `guard-path.ts`, `guard.ts`, `_lib/guard-lines.ts`, `_lib/guard-lines.json` | The guard of the security room (museum only): a loaded character (Rocketbox, MIT, `public/models/cyber/guard.glb`) who works seated at SOC-01 (monitors, CCTV wall, a look around, a yawn) for 40–90 s, then walks to the coffee corner and drinks for 10–15 s. He leaves SOC-01 free when the visitor comes within 2.5 m of it or uses it, comes back 4 s after they leave, waits when they stand in his way and cannot be walked through. He speaks to the visitor: the first time they come in (once per visit) he gets up, turns to them, waves and says « Bonjour et bienvenue dans la salle de sécurité ! Avant de commencer, prenez d’abord un café et quelques en-cas… », glancing at the coffee corner; after their first challenge he applauds (« Bien joué ! »), after the second too (« Excellent ! »); after the third he walks to the machine, fills a cup, carries it to them around the furniture and holds it out (« Tenez… ») until they take it (point at him + E, a click or a tap: « Prendre »), which gives the same energy as a cup from the machine. Only the three challenges count (SOC-01, the forensic station, the rack), not the lockers or the door, and nothing solved before the visit is cheered. Turns are made on the spot before walking on, the walk keeps the animation's pace, his arm reaches the cup out on top of the animation. With reduced motion he does not walk: he looks at the visitor while he speaks, and holds the cup out from the coffee corner. The routine and the tasks are plain numbers, tested (`guard-plan.test.ts`, `guard-tasks.test.ts`, `guard-path.test.ts`) |
| `_three/snack-gate.ts`, `snack-arrows.ts` | The start of the security room (museum only): once the guard has told the visitor to take a coffee and a snack first (his greeting), nothing else in the room can be used until they have drunk a coffee (the machine's, or the cup he brings) and eaten a snack; anything else answers « Pas si vite ! … suivez les flèches ». Meanwhile an amber arrow bobs above the machine and another above the snacks (still with reduced motion), each gone as soon as its item is taken. With both, the challenges open and the guard turns to the visitor: « Café bu, en-cas croqué : c’est l’heure de pirater ! Éthiquement, bien sûr. » The ways out stay open; in memory for the visit only. Tested (`snack-gate.test.ts`, `guard-tasks.test.ts`) |
| `_three/couloir-plan.ts`, `couloir.ts`, `hatch.ts` | « Le couloir sombre », the hidden passage behind the security room's exit door (museum only, for the visit, nothing stored). Once the exit door is open the guard brings the visitor night-vision glasses (« Tenez, vous en aurez peut-être besoin sur votre chemin. »), in place of a coffee not taken; before that, the door shows the mission's report as always. With the glasses taken, the open door leads into a dark corridor: no flashlight works there, only the glasses (G, or the « Lunettes » button) light it, in green through a filter of the page, with glowing marks along the floor. Halfway, a key hangs on the left wall (« TRAPPE »), bright through the glasses; at the end, ten steps go up to a landing and a ladder to a hatch in the ceiling, which the key opens, into the room of « Le Mur de l'Oubli ». There, the hatch in the floor of the far-left corner says « La trappe est verrouillée. Elle ne s’ouvre pas de ce côté. » until it is opened from below; then it stays open for the visit, both ways. The plan is plain numbers, tested (`couloir-plan.test.ts`), and so is the guard's hand-over (`guard-tasks.test.ts`) |
| `_lib/guard-voice.ts`, `_lib/voix-garde.json` | The guard's own voice: his lines recorded once (`scripts/voice-guard.mjs`, ElevenLabs, run by hand: `count`, `voices`, `sample <id>`, `make <id>`, and `make same` to record only a changed sentence) and served from `public/voix/garde/`, with the mouth along each sentence for his jaw. Until they are recorded, the device's voice says them |
| `_three/casino-room.ts`, `_three/nova.ts`, `_lib/casino.ts`, `_components/CasinoPanel.tsx` | « Casino des Souvenirs — 2046 » (§14.3): neon, spotlights, columns, floating screens, the « Roue des Connaissances » and Nova the AI guide as a hologram, a station per game (poker, dice, roulette, jackpot, collection case; the dice and the roulette are played on their tables, see the next row) lit on approach, and a golden die. Each panel is the casino's own game (`src/app/(app)/table`), played against the same server with the same chips and collection. `/immersion?salle=casino` starts inside the room |
| `_lib/casino-tables.ts`, `_lib/casino-roulette.ts`, `_three/dice-throw.ts`, `casino-dice-table.ts`, `casino-roulette-table.ts`, `casino-screens.ts`, `table-mode.ts`, `_components/CasinoTableBar.tsx`, `DiceTableBar.tsx`, `RouletteTableBar.tsx` | The games played on their table in the casino room, not in a panel (design: `docs/superpowers/specs/2026-12-06-casino-tables-design.md`; « Dés du Futur » and « La Roulette Souvenir » so far). `casino-tables.ts` (no three.js) says which games do, the dice table's controls, keys and words, and what its screen shows; `dice-throw.ts` plans a throw that lands on the server's faces (an arc with bounces off the tray's walls, the spin dying out on the final face, about 1.6 s; tested); `casino-dice-table.ts` builds the tray, the dice with six faces, the cup, the brass plates and chips of the rim (the lit one rises over a halo) and the big screen drawn by `casino-screens.ts`, whose histogram fills from the old counts to the new ones in about 0.8 s once the dice have landed (drawn at once with reduced motion); `casino-roulette.ts` (no three.js) holds the roulette's ring of 38 pockets (12 per period, alternating round the wheel, plus the gold « 0 » and « 00 » where the ball never lands), its controls, keys and words, the screen's text, and the planned spin: `spinSlot` picks a pocket of the chosen period from the spin's id (so the landing and the ball at rest on reopening agree) and `planSpin` scripts about 5 s, the ball one way and the rotor the other, ending in that pocket (tested); `casino-roulette-table.ts` builds the table, the wheel and the screen, the wheel being the code-built stand-in at first and the prepared model (`casino/roulette.glb`) swapped in only while the ball is idle, at the same place and angle, the stand-in staying if the model fails; the ball keeps its true size (9 mm) with a faint warm halo that is bright in flight and fades after the landing, and the view comes closer to the wheel during the spin; the wheel rests until played, then coasts to a stop in about 6 s after a landing (never under reduced motion, where the ball is placed at once). `table-mode.ts` leaves every key but E and Échap to the page while a table is played. `DiceTableBar.tsx` plays the game against the server and tells the result only once the dice land; `RouletteTableBar.tsx` does the same for the roulette (the chips are spent and the result told only once the ball lands; in the bar, keys 1, 2 and 3 choose a period 2006–2016, 2017–2026 or 2027–2046 and move the focus to « Lancer la bille », which is off until a period is chosen, and Entrée and Espace activate the focused control); a move the server refuses is shown, at both tables, on the 3D screen (« Mise refusée » and its message) as well as in the bar and the live status. `CasinoTableBar.tsx` is what lies over the view: the controls as real buttons (on a touch screen two rows of 44 px buttons labelled as on the table: « 1 dé », « 2 dés », « ×1 », « ×10 », « ×100 », « Reculer »; on a phone held upright the bar also writes the lesson, and the camera rises to the screen after each result and back to the tray at the next throw; on a computer the buttons show when tabbed to), the keys' reminder, « Reculer », and the table in words with a live status for screen readers. The other stations still open `CasinoPanel` |
| `_three/casino-materials.ts`, `_three/textures.ts` (`casinoCarpetTexture`, `damaskTexture`, `walnutTexture`, `baizeTexture`, `leatherTexture`), `_three/casino-decor.ts`, `_lib/casino-layout.ts` (`sconces`, `tablePools`) | The casino hall's look (design §9.2): a deep-navy carpet with a gold and teal lattice of eight-pointed stars, a deep-plum star damask on the walls (each wall of the room's box has its own copy of the material, repeated to its length, so the pattern keeps its size), a walnut wainscot with a brass rail above the zellige band (with a gap for the Sidi Bou Said door), a coffered ceiling of dark walnut beams edged with a thin cyan cove line, brass sconces between the columns (emissive glass and a glow on the fabric, no real-time light, three draw calls for all), and a brass pendant lamp over each game table with a warm pool of light: one spotlight each on a computer with a standard screen (four, about 4 ms a frame on an integrated GPU; the Roue's pool is the stage and its own spotlights), and on a high-density screen (pixel ratio above 1.25, where they would cost about 10 ms) or a phone, a soft additive glow on the table's top instead; a glow on the carpet everywhere. The table heights and the dice tray's place are written in `casino-room.ts` (`surface`): a PR that rebuilds a table moves its entry, and the pendants over the roulette and the jackpot hang 2 cm from a ceiling beam. Every texture is drawn on a canvas in code. `casinoMaterials(highQuality)` returns the shared materials `{ carpet, fabric, walnut, baize, brass, leather, wainscot }`, made once per quality (a second call returns the same objects); each map is one tile, sized in `CASINO_TILE`. The next tables (roulette, jackpot, poker, Roue) build with them: `tileUvs(geometry, across, up, CASINO_TILE.walnut)` keeps a pattern's size on a large piece, `repeated(material, across, up)` makes a copy for one face of fixed UVs; never change a shared material, clone it |

## Link with the museum

Nothing is copied: rooms, exhibits, questions and sources come from `src/content/`. Saved souvenirs
are the same as in the classic visit (`src/app/(app)/_lib/visit-store.ts`), so the ticket is shared.

## The secret quest « Les Archives Oubliées »

Optional and never announced; it never blocks the visit. Its rules, its one code and its texts are in
`src/app/(app)/_lib/quest.ts`, its progress in the browser (`quest-store.ts`, key `musee-quete-v1`).
Everything in it is fiction and is labelled as imagined. The order of the story:

1. Salle Numérique: a folded sheet on the floor behind a pedestal.
2. Salle Santé: the code is engraved on the back of the workshop microscope's base (come closer, or
   switch the flashlight on).
3. Salle Numérique: the locked case and its keypad; inside, an access card and a second sheet.
4. Salle Santé, back left corner: a sheet pinned beside a panel of the wall says that only
   ultraviolet light shows the way. Once it is read, the panel can be pushed. Dark stairs lead down
   to a small maze; with the UV light (key V) footprints, handprints and arrows glow along the right
   way to the armoured door, which opens with the card.
5. The archives: examine the core, read its four sentences, wake it.

The journal (« Carnet », key J) restarts the quest alone; « Rejouer » on the ticket resets the
souvenirs and the quest together.

## Testing

`/immersion?debug=1` exposes `window.__musee3d` (no mouse capture needed): `state()`, `step(frames)`,
`moveTo(x, z, yaw)`, `aim(x, y, z)`, `visit(slug)`, `show(exhibitId)`, `interact()`, `endInspect()`,
`setMove(x, y)`, `setSprint(on)`, `toggleLight()` (F), `toggleUv()` (V), `audio().log`, `audio().ducked`,
`guard()` (the security room's guard: `phase`, `activity`, `task`, `clip`, `x`, `z`, `paused`, `turning`, `solid`, `mug`,
`carrying`, `offered`, `reach`, `speaking`, `jaw`, `greeted`, his head's turn; null until the room has been entered),
`guard("break")` (sends him for his coffee now), `guard("greet" | "first" | "second" | "serve")` (his greeting, a cheer,
the coffee, now), `guard("glasses")` (brings the night-vision glasses now) and `guard("take")` (takes the cup or the
glasses he holds out, as E would; `item` says which he holds). `passage()` says what the visitor has of the passage behind
the exit door (`glasses`, `wearing`, `key`, `hatchOpen`); `passage("key")` takes the key, `passage("open")` opens the hatch;
`toggleGlasses()` is G. `gate()` says where the security room's start is (`phase`: `idle` before the guard's greeting,
`closed` while it waits for the coffee and the snack, `open` after; `coffee`, `snack`).
`state().light` says which light is on (`mode`: `off`, `white`, `uv`) and how bright each beam is. The visit starts in the hall (`state().area` is `"accueil"`);
`visit("accueil")` goes back there. Details in `docs/MUSEUM_SPEC.md` §13.
The same address exposes `window.__museeVoix`, the narrator: `state()` (what is being said, and whether
it is heard or only shown), `stop()`, `canSpeak()`. `state().host` says what the receptionist is doing
(loaded, current animation, speaking, where the head is turned) and `state().badge` where the badge
is (`step`, what the hand carries, whether it is worn, how far the doors are open). The doors of the
hall stay shut until the badge is worn: in a test, play the sequence (`interact()` when `nearby` is
`desk:pocket`, then `desk:reader`) or call `__musee3d.skipReception()`.
Badge levels: `visit(slug)` into a counted room (`"sante"`, `"archives"`…) raises the level; `state().badge.mvp` is
true once the cards are gold, `state().cutscene` is `"mvp"` while the MVP cutscene plays (`skipMvp()`, Échap or E
end it; `step(frames)` drives it: about 270 frames, 36 with reduced motion, plus the time the badge takes to reach the hand).
The check-in comes first: `state().badge.talking` is true while its choices are drawn. Answer with the page's
keys (1, 2, ↑ ↓, Entrée, typing into the focused field) or `showDialogue(null)` to put it away. Outside
production the register is kept in the server's memory: restarting the server forgets every visitor.
The access badges: `scanBadge("logs" | "conforme")` (false when refused: during an animation, or while the
visitor's own badge is in hand), `accessSkip()`, `accessBack()`, and `state().access` (`phase`, `badge`,
`away`: how far the camera has left the visitor's eyes). Drive the sequence with `step(frames)`.
The casino's dice table: `/immersion?debug=1&salle=casino`, stand by « Dés du Futur » (`nearby` is `casino:des`) and
press E; `state().table` says which table is played (`game`, `"des"` or null), whether its dice have landed
(`landed`) and what the camera looks at (`focus`: `"table"`, or `"screen"` after a result on a phone held upright,
narrower than 640 px). The page's keys then play (1, 2, ← →, Entrée or Espace, T, C), `diceTable(command)` drives the
table directly and `tableFocus("table" | "screen")` moves the camera.

Mouse capture, full screen, real sound, the voice (which one the device offers, how it sounds, whether
it starts on a phone) and frame rate must be checked by hand on a real computer and a real phone: a
test pane cannot do it.

## Git

Changes go on a `musee` branch and pull request, with commits labelled `musee`
(e.g. `feat(musee): …`). See CLAUDE.md §2.
