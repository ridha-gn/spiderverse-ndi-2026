# Challenge « All in sur l’expérience utilisateur » — La Table du Temps

Spec: `docs/CASINO_CHALLENGE_SPEC.md` · Address: https://spiderverse-ndi.xyz/table

A casino table inside the museum: the croupier deals the museum's cards face down, the visitor bets « jetons de
mémoire » on « Fait réel » or « Souvenir du futur ». An AI croupier (a multi-armed bandit) learns where the
visitor hesitates and deals more of it. No real money. The same game, with the same progress, is played in the
3D visit's « Casino des Souvenirs — 2046 » (`src/app/immersion`, `docs/MUSEUM_SPEC.md` §14.3).

## Where the code lives

| File | What it does |
|---|---|
| `page.tsx` | The page, and its link to the casino room of the 3D visit (`/immersion?salle=casino`) |
| `_components/TableDuTemps.tsx` | The table: card, bets, reveal, what the croupier learned, flair, collection |
| `_components/Jeton.tsx` | The chip, drawn |
| `_components/RandomRoom.tsx` | « Une salle au hasard » (used by the site's 404) |
| `_lib/deck.ts` | The deck, built from the museum's content: for this page and for the 3D casino room |
| `_lib/croupier.ts` | The AI croupier, Nova: Thompson sampling over 10 kinds of card, and its explanations |
| `_lib/odds.ts` | Each room's chance of coming next, shown before the 3D wheel turns |
| `_lib/nova.ts` | What Nova says, chosen from the visitor's game (written in advance, no LLM) |
| `_lib/game.ts` | The rules: deal, bet, jackpot, the house's credit, rounds, flair, reading what was stored |
| `_lib/rng.ts` | A seeded random generator, so tests are exact |
| `_lib/store.ts` | The table kept in the browser (`localStorage`, key `musee-table-v1`) |
| `_lib/sound.ts` | Chips, card and jackpot sounds, synthesised |
| `_lib/game.test.ts`, `_lib/casino.test.ts` | Rules and croupier tests; odds, Nova's lines, the table cleared for the wheel |

## Git

Changes go on their own branch and pull request, with commits labelled `casino` (e.g. `feat(casino): …`).
