# Challenge « All in sur l’expérience utilisateur » — Casino des Souvenirs — 2046

Spec: `docs/CASINO_CHALLENGE_SPEC.md` · Deliverables, routes, limits, demo script: `docs/CASINO_DELIVERABLES.md`
Address: https://spiderverse-ndi.xyz/table (and the casino room of the 3D visit, `/immersion?salle=casino`)

The museum's casino: six games played with virtual chips (no real money), all with the museum's own cards. The
server deals, draws, counts and pays; the browser only says what the visitor chose. An AI guide, Nova (a
multi-armed bandit), learns where the visitor hesitates and deals more of it. The same game, with the same
chips and collection, is played on these pages and in the 3D room.

The upgrade of 4 December (design: `docs/superpowers/specs/2026-12-04-casino-upgrade-design.md`, with its
addendum) added five learning levels and a deal that follows them, a progress dashboard, music with a hall's
echo and a sound for every game (each with its own switch and volume, on by default and quiet), a 3D hall of
20 × 24 m laid out by rule, Nova walking its room, Tunisian touches (zellige, a Sidi Bou Said door, copper
lanterns, a colonnade) and cards with depth.

## Pages

| Address | Game |
|---|---|
| `/table` | La Roue des Connaissances and La Table du Temps: fait réel or souvenir du futur |
| `/table/poker` | Poker des Souvenirs: Nova tells the truth or bluffs |
| `/table/des` | Dés du Futur: theory against observed frequencies (and a golden die hidden on the page) |
| `/table/roulette` | Roulette Souvenir: choose a period, read its odds, win one of its cards |
| `/table/jackpot` | Jackpot Souvenir: Salle, Année, Impact; a coherent pull wins the legendary edition |
| `/table/collection` | La vitrine de collection: every card, rarity, copies, points, title |
| `/table/progression` | Votre progression: level, games tried, answers, cards by type, Nova's next challenge, mastery per kind, achievements |

## Where the code lives

| File | What it does |
|---|---|
| `layout.tsx`, `page.tsx`, `*/page.tsx` | The casino's header (slogan, « Jetons virtuels : aucun argent réel. », the 3D link) and one page per game |
| `_components/CasinoPage.tsx` | A game on its page: the bar, the game, Nova beside it |
| `_components/CasinoBar.tsx` | Chips, title, level, the ticket's line, music and effects, « Comment jouer », achievements, the games' menu |
| `_components/AudioControls.tsx`, `useCasinoMusic.ts`, `_lib/music.ts` | « Musique » and « Effets sonores », each with its volume (saved in the sealed state); the music, generated with Web Audio: a synthesizer pad, a darbuka in maqsum and a Hijaz phrase on D, with a hall's echo (a convolver reverb); on by default and quiet from the visitor's first click, silent while the tab is hidden |
| `_components/Level.tsx`, `_lib/ai/levels.ts` | Five levels (Débutant, Curieux, Explorateur, Expert, Maître du temps) from the kinds of card mastered |
| `_components/Dashboard.tsx`, `_lib/games/dashboard.ts` | The progress dashboard (`/table/progression`, and the board in the 3D room) |
| `_components/TableGame.tsx`, `Wheel.tsx`, `spin.ts`, `Bet.tsx` | The wheel and the table; the spin shared with the 3D room |
| `_components/Poker.tsx`, `Dice.tsx`, `Roulette.tsx`, `Jackpot.tsx`, `Collection.tsx` | The other games (also opened in the 3D room) |
| `_components/Cards.tsx`, `casino.module.css` | Cards that turn over, rarity frames, « Scénario fictif » stamp, the card's sheet; the motion (stopped by reduced motion) |
| `_components/Nova.tsx` | Nova's line, what it learned, the IA/hasard switch with the real comparison, flair, how it chooses |
| `_components/useCasino.ts` | The game as the server last showed it, for a page or a panel |
| `_lib/data/deck.ts`, `_lib/data/cards.ts` | The deck, built from the museum's content; each card's type, rarity and impact |
| `_lib/ai/croupier.ts`, `_lib/ai/odds.ts`, `_lib/ai/nova.ts` | The bandit (Thompson sampling over 10 kinds of card; inside a kind, uncollected cards first, then cards not among the last ten, then the rarity of the visitor's level), the odds shown before a spin, Nova's lines (written in advance) |
| `_lib/games/*.ts` | The rules of each game, the collection, achievements and titles |
| `_lib/store/state.ts`, `actions.ts`, `view.ts` | The visitor's state, every action the server accepts, and what the browser may see of it |
| `_lib/store/client.ts` | The browser side: the sealed token and the last view (`localStorage`, key `musee-casino-v2`), moves sent one at a time |
| `_lib/server/token.ts`, `_lib/server/handle.ts` | Sealing the state (AES-256-GCM), replay and double-claim protection |
| `src/app/api/casino/route.ts` | `POST /api/casino`, rate-limited, logged |
| `_lib/sound.ts`, `_lib/rng.ts` | Synthesised sounds as tested recipes, one per game (`GAME_SOUND`: the wheel's ticks, the shuffle, the dice, the ball, the reels, the glass) plus the outcomes; a seeded random generator for exact tests |
| `*.test.ts`, `src/app/api/casino/route.test.ts` | Rules, bandit, odds and normalisation, jackpot, house credit, double claim, corrupted save, forged tokens |
| `_components/RandomRoom.tsx` | « Une salle au hasard » (used by the site's 404) |

The dice tell their faces (6 December): `throwDice` in `_lib/games/dice.ts` keeps the faces of the last throw of
a series, and `diceLast` carries them as `faces` (`[a]` with one die, `[a, b]` with two) beside `results`. The dice
are drawn with the same calls to the random source as before, so results and seeded tests do not change. A saved
state is read back with `faces` only when they are whole faces of 1 to 6, one per die, adding up to the last
result; older tokens without them still open (the 3D tray then shows the dice at rest, without a throw). The 3D
room uses `faces` to land its dice on the server's throw; the web page `/table/des` does not need them.

The 3D room lives in `src/app/immersion/`: `_lib/casino-layout.ts` (its size and where everything stands, as
shares of the room), `_lib/nova-walk.ts` (Nova's round), `_lib/zellige.ts` (the eight-pointed star),
`_three/casino-room.ts` (the room), `_three/casino-decor.ts` (the Tunisian touches) and `_three/nova.ts`.

## Git

Changes go on their own branch and pull request, with commits labelled `casino` (e.g. `feat(casino): …`).
