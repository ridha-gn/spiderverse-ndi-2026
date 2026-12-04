# Casino des Souvenirs — 2046: deliverables

For the challenge « All in sur l’expérience utilisateur » (CGI). What the feature is and why: 
`docs/CASINO_CHALLENGE_SPEC.md`. Where the code lives: `src/app/(app)/table/README.md`.

## What is delivered

- Six games in the museum, at `/table…`, all with the museum's own cards: Roue des Connaissances + Table du
  Temps, Poker des Souvenirs, Dés du Futur, Roulette Souvenir, Jackpot Souvenir, vitrine de collection.
- The same games in the 3D visit's casino room (`/immersion?salle=casino`): one station per game, highlighted
  on approach, played in a panel beside it.
- Nova, the AI guide: a multi-armed bandit (Thompson sampling) that learns where the visitor hesitates, shows
  what it learned, and can be switched off to compare with pure chance.
- Cards with types, rarities (including the legendary edition), impact, duplicate points, and the « SCÉNARIO
  FICTIF » stamp on every imagined card.
- Server-side control of every draw, result, gain, balance, bonus and game id; double claims refused.
- Achievements, titles, the ticket's line, two easter eggs, the themed 404.
- Five learning levels, with a deal that follows them, and a progress dashboard (`/table/progression`, and a
  board in the 3D room).
- Music with a hall's echo and a sound for every game, made in code, each with its own switch and volume; both
  on by default and quiet, from the visitor's first click.
- A 3D hall of 20 × 24 m, 10 m high, laid out by rule, with a colonnade, Nova walking it and recommending a station, Tunisian touches (zellige, a
  Sidi Bou Said door, copper lanterns), cards with depth.
- Tests (Vitest): rules, bandit, odds and normalisation, poker, dice, roulette, jackpot, house credit, double
  claim and retry, corrupted save, forged tokens, rate limit.

## Routes

| Route | What |
|---|---|
| `/table` | Roue des Connaissances and Table du Temps, with Nova's panel |
| `/table/poker`, `/table/des`, `/table/roulette`, `/table/jackpot`, `/table/collection` | The other games |
| `/table/progression` | The progress dashboard |
| `/immersion?salle=casino` | The 3D visit, starting inside the casino room |
| `POST /api/casino` | Every move of every game |

### `POST /api/casino`

Body: `{ "token": string | null, "action": Action }`. `token` is the sealed state the browser was last given
(null on a first visit). Actions:

| `type` | Fields | Effect |
|---|---|---|
| `hello` | | Returns the game (a new one if the token is missing or does not open) |
| `import` | `legacy` | Brings over a first-version browser game once (chips capped at 40) |
| `deal` | | Deals the next card of the table (Nova or chance) |
| `bet` | `game`, `guess` (`reel`/`futur`), `bet` (1–3) | Settles the card dealt as `game` |
| `clear` | | Back to the wheel (or a new round after ten cards) |
| `mode` | `mode` (`ia`/`hasard`) | Who chooses the cards |
| `sound` | `on` | Sounds on or off |
| `guide` | | « Comment jouer » was read |
| `egg` | `which` (`code`/`die`) | The « 777 » or the golden die: seven chips, once each |
| `poker-deal` | | Nova's next statement |
| `poker-answer` | `game`, `call` (`crois`/`bluff`), `bet` (1–3) | Settles the statement dealt as `game` |
| `dice` | `dice` (1/2), `rolls` (1/10/100) | Rolls on the server and counts |
| `roulette` | `period` (`2006-2016`/`2017-2026`/`2027-2046`) | Spins for 2 chips (needs 3) |
| `jackpot` | | Pulls for 2 chips (needs 3) |

Answer: `{ token, view, unlocked?, notice? }` (200), or `{ error }` with 400 (malformed), 409 (already settled,
or a token reused for another move), 413 (too long), 429 (more than 120 moves a minute from one address), 503
(no key configured). `Cache-Control: no-store`. `view` never holds an answer the visitor has not given yet.

## Environment variables

| Variable | Needed | Use |
|---|---|---|
| `CASINO_SECRET` | Optional, recommended | Key material for sealing the casino's tokens (32 random bytes or more). Changing it starts every visitor's casino afresh. |
| `DATABASE_URL` | Already set on Vercel | Used to derive the key when `CASINO_SECRET` is not set (HKDF-SHA-256). No database table is used by the casino. |

With neither in production, `/api/casino` answers 503 and logs it. In development, a fixed key is used so that
`npm run dev` works with no setup. Never commit either value.

## Limits (known, accepted for the Night)

- **Stateless tokens.** The state lives in the sealed token, not in a database. Replay protection (the same token
  used twice) is kept in memory per server instance for ten minutes. A visitor who saves an older token and sends
  it again later, or to another instance, goes back to that older state: they can retry a draw. They cannot forge
  chips or results, and nothing of value is at stake (virtual chips). A database table of spent game ids would
  close it.
- **The deck is sent to the page.** The cards (with their year and kind) are part of the page's data, so a
  visitor reading the page source could find an answer. The server still decides every result; the game only
  cheats the cheater. Sending a card's year and kind only after the answer would close it.
- **Key rotation** (changing `CASINO_SECRET` or `DATABASE_URL`) resets every visitor's casino.
- **Rate limit and replay memory are per instance** (serverless): a determined visitor spread over instances
  gets more than 120 moves a minute.
- The 3D room needs WebGL; without it, the page offers the simple mode (`/table`).

## Deployment

Nothing to configure beyond what production already has: the key is derived from `DATABASE_URL`. Optionally, a
human adds `CASINO_SECRET` in Vercel (Production and Preview) before merging, with a value they generate
themselves, e.g. `openssl rand -base64 48`. Merging to `main` deploys to production (team lead's approval). After
deployment: open `/table`, spin, bet, and check that the chips change; open `/immersion?salle=casino`.

## Demo script (3 minutes)

1. **0:00 — The promise.** Open `/table`. « Casino des Souvenirs — 2046 : jouez, découvrez et explorez les
   souvenirs de demain. » Point at « Jetons virtuels : aucun argent réel. » and at the bar: chips, title,
   « Votre billet : N cartes gagnées sur 35 ».
2. **0:20 — The wheel and Nova.** Show each room's chance before the spin. « Lancer la roue »: the wheel stops on
   the room of the card the server dealt. Bet 2 chips on « Fait réel » or « Souvenir du futur ». The card turns
   over: type, rarity, year, « SCÉNARIO FICTIF » on an imagined one, its source, « Voir dans la Salle… ».
3. **0:50 — The AI.** Open « Pourquoi cette carte ? », then « Ce que Nova a appris de vous ». Switch « Qui
   choisit les cartes ? » to chance: the comparison uses only the visitor's real answers.
4. **1:15 — Poker des Souvenirs.** Read Nova's statement, answer « Je détecte un bluff ». Show the clues and
   the source: critical thinking, with chips.
5. **1:35 — Probabilities.** Dés du Futur: roll two dice 100 times; the bars approach the dashed theory line,
   7 comes up most. Then the Roulette: choose 2027–2046, read the exact odds before the spin.
6. **2:00 — Jackpot and collection.** Pull the jackpot (« 1 chance sur 5 »); a miss explains where each reel
   came from. Open the vitrine: rarities, copies, points, title.
7. **2:20 — 3D.** « Entrer dans le casino en 3D »: walk to a station, it lights up, « E : jouer ». Same chips,
   same collection. Mention the golden die hidden at the foot of a column. Nova walks its round and stops to
   face you; the board on the left wall opens « Votre progression » (level, next challenge, mastery per kind).
8. **2:45 — Trust.** « Le serveur tire et compte » : one sentence on sealed tokens and double claims refused;
   quiet music and effects from the first click (each can be turned off), keyboard keys, reduced motion
   respected, works at 360 px.
