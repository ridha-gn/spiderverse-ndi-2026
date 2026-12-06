# Challenge « Casse-site » — Le Mur de l'Oubli

Spec: `docs/CASSE_SITE_SPEC.md` · Address: https://spiderverse-ndi.xyz/mur

A brick-breaker inside the museum, on a wall that is a timeline: one column per room, each exhibit's brick at the
height of its year (2006 at the foot, 2046 at the top). A broken brick's photo falls: catch it with the paddle
for your album, or it is forgotten. Each break rings the next note of the hall's lullaby; bricks broken in one
rally make a combo. Clearing a room saves its souvenirs du futur, which count on « Votre billet »; once the wall
is empty, L'Effaceur comes down for the final fight. Three bricks hide a bonus, each a real success of the
museum. Typing « casse » on any page of the museum turns that page into the wall, then rebuilds it.

## Where the code lives

| File | What it does |
|---|---|
| `page.tsx` | The page: builds the wall, the rooms' souvenirs and the bonuses from the museum's content |
| `_components/MurDeLOubli.tsx` | The game: canvas, controls, effects (shake, shards, slow motion), « Comment jouer », « Derrière le mur », « Votre album », the bonuses |
| `_components/CasseSite.tsx` | On every page of the museum (mounted in the layout): listens for « casse » and starts the hidden mode |
| `_lib/physics.ts` | The ball: walls, paddle angle, bricks, small steps so it never goes through one |
| `_lib/wall.ts` | The rules: the wall of years, blows, combos, falling photos, bonuses, L'Effaceur, balls, score; the fading souvenir titles |
| `_lib/page-smash.ts` | The hidden mode: the page's elements as bricks, then the rebuilding (loaded only when it starts) |
| `_lib/casse-event.ts` | The secret word and the event that start the hidden mode |
| `_lib/prefs.ts` | Record, settings and album in the browser (`localStorage`, key `musee-mur-v1`) |
| `_lib/sound.ts` | Sounds, synthesised (and the lullaby's bells and chords); never before the visitor's first gesture |
| `_lib/song.ts` | The lullaby's notes and chords, read from the 3D hall's tune (`immersion/_three/mur-song.ts`) |
| `_lib/art.ts` | How it looks, shared with the 3D visit's screen: the moon, the years, the scale of years, the museum pieces, the photos (falling, forgotten), L'Effaceur, fog and erasers |
| `_lib/words.ts` | A few words that depend on the game (the blows that beat L'Effaceur, the end title), shared with the 3D screen |
| `_lib/pictures.ts` | Each memory's picture (`public/mur-photos/`, and the black hole's real photo) |

Tests: `_lib/physics.test.ts`, `_lib/wall.test.ts`, `_lib/page-smash.test.ts`, `_lib/art.test.ts`,
`_lib/pictures.test.ts`, `_lib/sound.test.ts`, `_lib/song.test.ts`, `_lib/prefs.test.ts`, `_lib/words.test.ts`. When an exhibit's drawing changes, write its picture again with
`MUR_PICTURES=write npx vitest run pictures`. The 3D visit's screen (`src/app/immersion/_three/mur-screen.ts`)
draws with `_lib/art.ts` too. `/mur?debug=1` exposes
`window.__mur()`, the game's state.

## Git

Changes go on their own branch and pull request, with commits labelled `casse` (e.g. `feat(casse): …`).
