# Challenge « Casse-site » — Le Mur de l'Oubli

Spec: `docs/CASSE_SITE_SPEC.md` · Address: https://casse-site.spiderverse-ndi.xyz (also https://spiderverse-ndi.xyz/mur)

A brick-breaker inside the museum: one row of bricks per room, one brick per exhibit. Breaking a room's row saves
its souvenirs du futur, which count on « Votre billet ». Three bricks hide a bonus, each a real success of the
museum. Typing « casse » on any page of the museum turns that page into the wall, then rebuilds it.

## Where the code lives

| File | What it does |
|---|---|
| `page.tsx` | The page: builds the wall, the rooms' souvenirs and the bonuses from the museum's content |
| `_components/MurDeLOubli.tsx` | The game: canvas, controls, « Comment jouer », « Derrière le mur », the bonuses |
| `_components/CasseSite.tsx` | On every page of the museum (mounted in the layout): listens for « casse » and starts the hidden mode |
| `_lib/physics.ts` | The ball: walls, paddle angle, bricks, small steps so it never goes through one |
| `_lib/wall.ts` | The rules: the wall, blows, rows, bonuses, balls, score; the fading souvenir titles |
| `_lib/page-smash.ts` | The hidden mode: the page's elements as bricks, then the rebuilding (loaded only when it starts) |
| `_lib/casse-event.ts` | The secret word and the event that start the hidden mode |
| `_lib/prefs.ts` | Record and settings in the browser (`localStorage`, key `musee-mur-v1`) |
| `_lib/sound.ts` | Sounds, synthesised |

Tests: `_lib/physics.test.ts`, `_lib/wall.test.ts`, `_lib/page-smash.test.ts`. `/mur?debug=1` exposes
`window.__mur()`, the game's state.

## Git

Changes go on their own branch and pull request, with commits labelled `casse` (e.g. `feat(casse): …`).
