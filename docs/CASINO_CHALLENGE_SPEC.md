# « All in sur l’expérience utilisateur » — Casino des Souvenirs — 2046

Challenge (CGI, brought by the hub UFR de mathématique et d’informatique de Strasbourg; theme: ergonomics and
accessibility): add to the national project an original feature inspired by the casino (roulette, chips, cards,
jackpot, bluff, probabilities) that has real value for the user, is part of the main project, uses an AI
component wisely, and involves no real money. « A slot machine in a corner will not do. »

Judged on: relevance, integration, the casino mechanic, the AI component (useful, not decorative), the quality
of the experience, technical quality; +1 point per extra casino reference (easter eggs, themed 404, random mode,
sounds…); +1 point if the project runs online.

Deliverables, routes, environment, limits and the 3-minute demo script: `docs/CASINO_DELIVERABLES.md`.

## The feature

« Casino des Souvenirs — 2046 », at `/table` (menu « Casino des Souvenirs », a box at the end of every room, a
line on « Votre billet ») and in its room of the 3D visit. Slogan: « Jouez, découvrez et explorez les souvenirs
de demain. » Every page says « Jetons virtuels : aucun argent réel. »

It trains the museum's key skill: telling a **real, sourced success** (2006–2026) from an **imagined souvenir du
futur** (2027–2046), and it turns each card into a way into the museum (« Voir dans la Salle … » and its source).

### The cards

The deck is the museum itself: every exhibit of the five rooms (35 cards). Nothing is written for the game except
what the casino adds to each card (`_lib/data/cards.ts`):

- **Type**: Découverte (a discovery or a milestone), Innovation (a new tool, technique or service), Invention 2046
  (every imagined souvenir).
- **Rarity**, by period: Commune (real, up to 2016), Rare (real, 2017–2026), Épique (imagined, 2027–2046),
  Légendaire (the golden edition, won only at the jackpot). Each has its own frame and mark (never colour alone).
- **Impact**: one short line, taken from the exhibit's own text.
- Every imagined card carries the stamp « SCÉNARIO FICTIF » once turned over.
- A duplicate gives collection points: 1, 2, 3 or 5 by rarity.

### The games

1. **La Roue des Connaissances + La Table du Temps** (`/table`). Before the wheel turns, each room's chance of
   coming next is shown. The server deals a card (Nova's choice, or pure chance), the wheel stops on that card's
   room, the card arrives face down (title, room, drawing; no year, no type). The visitor bets 1 to 3 chips on
   « Fait réel » or « Souvenir du futur » (keys 1 2 3, R, F). The card turns over: type, rarity, year, the stamp,
   its impact, text and source, « Pourquoi cette carte ? ». Even money. Every fifth right answer in a row pays a
   bonus (+10). Rounds of ten cards.
2. **Poker des Souvenirs** (`/table/poker`). Nova states something about a card; « Je te crois » or « Je détecte
   un bluff », with a bet (keys C, B). A bluff changes the year, or passes an imagined future off as a fact, or
   the other way round. The wording is the same for truths and bluffs. Then the verdict, the clues to spot it,
   and the card's sheet with its source.
3. **Dés du Futur** (`/table/des`). One or two dice, rolled 1, 10 or 100 times by the server. A histogram shows
   the observed frequencies against the theoretical probabilities (dashed gold line), a table gives the figures,
   and one paragraph explains what it means (law of large numbers, why 7 comes up most with two dice).
4. **Roulette Souvenir** (`/table/roulette`). Choose a period: 2006–2016, 2017–2026, or 2027–2046 (imagined,
   shown apart with a dashed frame and the stamp). For each, before playing: how many cards, the chance of each,
   the chance of a new card for this visitor, the share of each room. The ball lands on one card of the period,
   which joins the collection. Costs 2 chips.
5. **Jackpot Souvenir** (`/table/jackpot`). Three reels: Salle, Année, Impact. « 1 chance sur 5 » that the three
   describe one and the same card: the visitor wins its legendary edition. Otherwise the panel says which card
   each reel came from, so a miss still teaches who did what, and when. Costs 2 chips.
6. **La vitrine de collection** (`/table/collection`, and a case in the 3D room). Every card, room by room: won
   cards with their frame, copies and full sheet; missing cards show only what their back shows.

Roulette and jackpot never take the last chip (3 needed to play). Below one chip after a loss, the house gives
three back: nobody is ever stuck.

### The value for the visitor

- Reading like a museum visitor should: what is a fact with a source, what is an imagined future, what is a bluff.
- Probabilities made concrete: odds shown before every draw, the bet as a measure of confidence (« Votre flair »),
  the dice's theory against reality.
- Discovery: every card leads to its exhibit and its source; the collection shows what is left to explore.

## The AI component: Nova, a guide that learns

A multi-armed bandit with Thompson sampling (`_lib/ai/croupier.ts`). Its name comes from slot machines
(« bandits manchots »). Here an arm is a kind of card (a room × real or imagined, 10 arms) and its payout is the
chance the visitor gets it wrong: the place where they can learn.

- For each arm it keeps the visitor's right and wrong answers: a Beta(1 + wrong, 1 + right) belief.
- Before each card it draws one plausible error rate per arm and deals from the highest: what the visitor gets
  wrong comes back more often, and what it knows little of still gets tried. Inside the arm, an uncollected card
  first.
- It shows its work: « Ce que Nova a appris de vous » (rate, answers and confidence per kind, « À renforcer »),
  « Pourquoi cette carte ? » after each card, and « Comment Nova choisit les cartes ».
- « Qui choisit les cartes ? » switches to pure chance, and the page compares the success rate really measured in
  both modes (shown only after five cards in each: no invented figure).
- Nova speaks from the game: welcome, streak, house credit, end of round, the kind of card the visitor gets wrong
  with a hint that gives no answer away, and a challenge to try next (poker if futures fool them, roulette or
  jackpot when they can afford it). Every line is written in advance and chosen by rules: no LLM.

### Levels and the deal (upgrade of 4 December)

- A kind of card is mastered once Nova has seen the visitor answer it at least three times and estimates their
  error at 35 % or less. Five levels follow the kinds mastered, out of ten: Débutant (0), Curieux (2), Explorateur
  (4), Expert (6), Maître du temps (8). The level is shown in the bar, the collection, Nova's panel and the
  dashboard; the title still follows the collection.
- Inside the arm Nova picks, the card is chosen in order: one not yet collected, then one not among the last ten
  played, then, among real cards, « commune » at levels 1–2 and « rare » from level 3. Each filter applies only if
  it leaves a card.
- « Votre progression » (`/table/progression`, and a board on the left wall of the 3D room): level and what the
  next one needs, games tried out of five, good answers, cards discovered by type, the challenge Nova
  recommends (with its own line as the reason), mastery per kind and achievements.

Why not a language model: the project's rules (CLAUDE.md §3) forbid runtime LLM calls, paid APIs and keys in the
client, and the site must keep working for months of judging. The bandit is a real learning algorithm whose every
decision can be explained, and tests check that it deals what the visitor gets wrong more often than chance.

## The server decides (« contrôle côté serveur »)

All draws, results, gains, the balance, bonuses and game ids are the server's (`POST /api/casino`,
`_lib/store/actions.ts`). The browser sends only what the visitor chose (`{ type: "bet", game, guess, bet }`…),
never a balance or a result.

- The visitor's state is sealed in a token (compressed, then AES-256-GCM encrypted and authenticated) that the
  browser keeps in `localStorage` (`musee-casino-v2`). It cannot read the hidden answers in it nor change its
  chips: a token that does not open starts a fresh game, with a notice. No account, no personal data.
- What the browser is shown (`view.ts`) hides the answer until the visitor has answered: the card waiting for a
  bet comes without its type, the poker's statement without telling whether it bluffs.
- Every game that pays has an id; once settled it is refused (« double claim »). The same request sent twice gets
  the very same answer (a retry after a network error); the same token used for a different move is refused.
- Moves are sent one at a time; while one is on its way, the games' buttons are disabled.
- Rate limit: 120 moves a minute per address. Every error goes through the logger (`Casino · API`,
  `Musée · Casino des Souvenirs`).
- A first-version game kept in the browser (`musee-table-v1`) is brought over once, its chips capped at 40.

## Casino bonuses

- Achievements: Premier tour, Série de 5, Collectionneur légendaire, Détecteur de bluffs, Loi des grands nombres;
  announced when earned, listed in the bar.
- Titles by collection: Visiteur du casino, Apprenti croupier (3), Joueur averti (8), Gardien des souvenirs (15),
  Mémoire vivante (25), Légende de 2046 (35).
- « Votre billet : N cartes gagnées sur 35 », in the bar and on the museum's ticket.
- Easter eggs: « 777 » typed at the table, and a golden die hidden in the 3D room (and on the dice page): seven
  chips, once each.
- Card-dealing animation, a halo on a new card, rarity foils; cards with a thickness, a zellige back in a copper
  frame, a slower flip and their period on the face (« Fait réel · 2006–2026 », « Souvenir du futur — imaginé ·
  2027–2046 »).
- Sound, all synthesised in code: « Effets sonores », one per game (the wheel ticks as it slows, the poker deck
  is shuffled, the dice rattle, the roulette ball rolls and clatters, the jackpot reels whirr and clunk, the
  collection's glass rings) plus the outcomes; and « Musique » (a slow loop: a synthesizer pad, a darbuka in the
  maqsum rhythm, a short Hijaz phrase every fourth bar) through a hall's echo (a convolver reverb made in code).
  Each has its own switch and volume, saved with the game. Both are **on by default and quiet** (music 25 %), since
  the user's addendum of 4 December; they start at the visitor's first click or key, stop when the tab is hidden,
  and stay silent in the 3D visit when its sound is muted.
- Themed 404 for the whole site: « Rien ne va plus », with « Une salle au hasard » — `src/app/not-found.tsx`.

## In the 3D visit

The balcony room « Casino des Souvenirs — 2046 » (`docs/MUSEUM_SPEC.md` §14.3): the wheel on its stage, Nova as a
hologram, and one station per game (poker table, dice tray, roulette, jackpot cabinet, collection case), each under
a floating screen. Coming near a station lights its ring and its screen; « E : jouer » opens the same game in a
panel. Columns ringed with light, a welcome screen at the entrance, « Comment jouer » on the first visit. If the
device cannot show 3D, the page offers the casino in its simple mode (`/table`).

Since the upgrade of 4 December the room is a hall of 20 × 24 m, 10 m high (the user asked for a huge space), its
objects placed as shares of its size (`src/app/immersion/_lib/casino-layout.ts`) with a free aisle from the
door to the stage. Nova walks a round of six posts at a calm pace, pausing at each and turning to the station it
recommends, which a beacon marks; it stops and turns to a visitor within 3 m, stays put while its panel is open,
and stands still with reduced motion. A bubble over it shows the first sentence of its line. The look stays
about 70 % science fiction and 30 % Tunisian: a ring of zellige round the stage and a band along the walls, a
chechia-red band at the stage's foot, a blue Sidi Bou Said door, two rows of copper lanterns over the aisle,
holographic dust in the spotlights, and a colonnade along both long walls. The progress board hangs on the left
wall.

Since 6 December (design: `docs/superpowers/specs/2026-12-06-casino-tables-design.md`, first of four PRs) the
« Dés du Futur » are played on their own table, not in a panel: E at the station brings the camera to a deep tray
of copper and felt with two dice that show all six faces, and a big screen behind it (the last throw in large type,
the histogram with theory as the dashed gold line, the number of throws, the lesson). The table's controls are on
its rim: two brass plates « 1 dé » / « 2 dés » and three chips « ×1 », « ×10 », « ×100 », clicked or tapped, or
played with the keys (← → to choose, Entrée or Espace to play, 1 and 2, T for ten throws, C for a hundred; E or
Échap leaves). The server still throws the dice and now says which faces fell on the last throw (`faces`); the
dice in the tray are thrown so that they land on those faces (a scripted arc with bounces, about 1.6 s, no physics
engine), always in the back part of the tray where the front wall does not hide them, and nothing is told before
they land: the screen, the chips and a live region for screen readers wait for the landing. Once the dice have
landed, the screen's histogram fills from the old counts to the new ones in about 0.8 s (the result and the lesson
show at once; with ×10 and ×100 the bars visibly grow). With reduced motion the dice are placed and the histogram
drawn at once. The control lit by the pointer or the keys rises a little over a halo of light. On a touch screen
the controls are also two rows of 44 px buttons at the bottom, labelled as on the table (« 1 dé », « 2 dés »,
« ×1 », « ×10 », « ×100 », « Reculer »); on a phone held upright the bar also writes the lesson, and the camera
rises to the screen after each result and comes back to the tray at the next throw. On a computer the buttons
appear when tabbed to. The roulette (« La Roulette Souvenir ») is played the same way on its table: keys 1, 2 and 3 choose the
period, Entrée or Espace launches the ball, and the spin ends in a pocket of that period. The jackpot (« Jackpot
Souvenir ») is played at its machine: a real slot machine (the model « Slot-machine », its sign and panels redrawn
with the museum's own French artwork, no English and no dollar sign) with a screen floating above it. Its lever is
its only control (a click or a tap on it, or Entrée or Espace); the three reels Salle, Année, Impact spin with a
blur and stop left to right on the server's pull, in about 3 s, each with its stop sound, and only then does the
screen explain the pull (the three values and where each came from) and, on a win, show the legendary card in gold
with its halo. A pull the server refuses (fewer than 3 jetons) shows « Mise refusée » and its message on the screen,
and nothing moves. With reduced motion the reels stop at once.

Since 7 December (same design, §9.4) the « Poker des Souvenirs » is played at its own table **on a computer only**
(a mouse or a trackpad, and a window 1024 px wide or more); on a phone or a tablet E at the station still opens the
poker in its side panel, as before. The table is a big oval of 2.3 × 1.35 m, its baize drawn with the museum's
medallion, two zones « Je te crois » and « Je détecte un bluff », a dealing spot and the bet's spot, inside a padded
oxblood leather rail on walnut and brass; Nova's card shoe and the house's chips stand across from the visitor, the
visitor's chips on their right, and a screen floats behind the table. On opening, a card slides out of the shoe, face
up with its title, room and rarity (its year and kind hidden), and the screen gives Nova's statement. The card and the
bet chips are moved with the mouse: pressed, the card lifts towards the visitor, tilts and grows so that it reads, and
follows the pointer on the felt (never onto the shoe, the rack or the stack); let go on a zone, it answers. Let go
elsewhere it stays where it was put, and a drag that does not end with the button let go (the window losing the focus,
the pointer leaving the view) puts the card back where it was taken, without answering. The chips can be dragged too,
and the bet is chosen with 1, 2, 3, the bar or a click on the stack. The keys still play everything: N a new hand,
C « Je te crois », B « Je détecte un bluff », ← → and Entrée or Espace. When the answer is sent, the card slides to
its zone with the chips bet, turns over to show its year and its kind (« Fait réel », or « Souvenir du futur —
imaginé » with its « SCÉNARIO FICTIF » stamp), and the chips go to the house or come back with their gain; only then
do the screen, the bar and the live region tell the verdict, the clues and the room to see the card in. With reduced
motion the card turns at once. A refused answer shows « Mise refusée » and the server's message, and the card and the
chips go back. The table's screen, seen from the room or from a phone, names no key and no click. The Roue keeps its
panel; it moves onto its table in the next PR.

The room's look (same design, §9.2) is now that of a real casino hall, still about 70 % science fiction and 30 %
Tunisian, its layout unchanged: a deep-navy carpet woven with a lattice of eight-pointed stars in muted gold and
teal (the zellige's star, toned down) under the red runner; on the walls a walnut wainscot with a brass rail above
the zellige band, and above it a deep-plum fabric with a faint star damask; brass sconces glowing warm between the
columns; a coffered ceiling of dark walnut beams edged with a thin cyan cove line, so that the neon circuits read as
part of a designed ceiling. The game tables share one set of materials (`src/app/immersion/_three/casino-materials.ts`):
the dice table is now walnut with a padded oxblood leather edge, brass trim and a baize tray, and the poker table
baize in a leather rail on a walnut and brass pedestal (now the big oval table above). A brass pendant lamp hangs over each game table and lights
it with a warm pool (a spotlight on a computer with a standard screen; on a high-density screen or a phone, no extra light but a soft glow laid on the table), so the
eye goes to where one plays. Every texture is drawn in code; the floating screens, the sign and Nova's bubble keep
their contrast.

## Rules kept

- No real money, no purchase, no value: every page says so.
- Facts only from `src/content/` (the cards are the exhibits). Imagined cards are always stamped « SCÉNARIO
  FICTIF » and kept apart from the real periods.
- Accessible: real buttons and radio groups, live regions for results and achievements, focus moved to the next
  thing to do, keyboard keys for every game, every animation stopped by reduced motion, colour never alone, works
  at 360 px.

## Where the code lives

See `src/app/(app)/table/README.md`. The upgrade of 4 December also touched these shared files of the 3D visit:
`gallery-plan.ts`, `gallery-rooms.ts`, `textures.ts`, `nova.ts`, `casino-room.ts`, `_lib/casino.ts`,
`Immersion.tsx`, `CasinoPanel.tsx`. Earlier shared files touched: `src/app/(app)/layout.tsx` (menu),
`src/app/(app)/_components/Ticket.tsx` (the ticket line), `src/app/api/casino/` (new route). The 3D room lives in
`src/app/immersion/` (see its README).

## Still to do

- A subdomain of its own, like the other challenges (`src/lib/subdomains.ts`, `vercel domains add`, a CNAME at
  Porkbun added by a human), and a section in the Jury Hub.
- Check at registration that teams outside the Strasbourg hub can enter.
- The limits listed in `docs/CASINO_DELIVERABLES.md` (replaying an older token, the deck sent to the page).
