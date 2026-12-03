# « All in sur l’expérience utilisateur » — La Table du Temps

Challenge (CGI, brought by the hub UFR de mathématique et d’informatique de Strasbourg; theme: ergonomics and
accessibility): add to the national project an original feature inspired by the casino (roulette, chips, cards,
jackpot, bluff, probabilities) that has real value for the user, is part of the main project, uses an AI
component wisely, and involves no real money. « A slot machine in a corner will not do. »

Judged on: relevance, integration, the casino mechanic, the AI component (useful, not decorative), the quality
of the experience, technical quality; +1 point per extra casino reference (easter eggs, themed 404, random mode,
sounds…); +1 point if the project runs online.

## The feature

« La Table du Temps », at `/table` in the museum (menu « Table du Temps », a box at the end of every room, a line
on « Votre billet »). It trains the museum's key skill: telling a **real, sourced success** (2006–2026) from an
**imagined souvenir du futur** (2027–2046).

1. The croupier deals a museum card face down: title, room and drawing only. The year and the label are hidden,
   and so is the text (every souvenir's text opens with « Dans le futur que nous avons aperçu », which would give it
   away). The answer is not in the page until the card turns over.
2. The visitor bets 1 to 3 « jetons de mémoire » on « Fait réel » or « Souvenir du futur » (keys 1 2 3, R, F
   while focus is on the table).
3. The card turns over: label, year, text, source; for a souvenir, what already exists today and its source; a
   link to the exhibit in its room.
4. Even money, like red or black. Every fifth right answer in a row pays a jackpot (+10). Below one chip, the
   house gives three back: nobody loses for real. A card bet on rightly joins the collection (all 35 exhibits).
5. Rounds of ten cards. Chips, collection and what the croupier learned are kept in the browser
   (`localStorage`, key `musee-table-v1`); no account, nothing sent.

### The value for the visitor

- Reading like a museum visitor should: what is a fact with a source, what is an imagined future.
- Probabilities made concrete: the bet is how sure you are. « Votre flair » shows whether big bets were placed
  when the visitor was right (calibration), with advice in one sentence.
- Discovery: each card leads to its exhibit and its source.

## The AI component: a croupier that learns

A multi-armed bandit with Thompson sampling (`_lib/croupier.ts`). Its name comes from slot machines
(« bandits manchots »): each arm is a machine whose payout is unknown. Here an arm is a kind of card (a room ×
real or imagined, 10 arms) and its payout is the chance the visitor gets it wrong, the place where they can learn.

- For each arm it keeps the visitor's right and wrong answers: a Beta(1 + wrong, 1 + right) belief.
- Before each card it draws one plausible error rate per arm and deals from the highest: what the visitor gets
  wrong comes back more often, and what it knows little of still gets tried. Inside the arm, an uncollected card
  first.
- It shows its work: « Ce que le croupier a appris de vous » (the estimated success per room and kind, the very
  numbers it uses), « Pourquoi cette carte ? » after each card, in plain French, and « Comment le croupier
  choisit-il ? ».
- « Qui choisit les cartes ? » switches to pure chance, and the page compares the success rate in both modes.

Why not a language model: the project's rules (CLAUDE.md §3) forbid runtime LLM calls, paid APIs and keys in the
client, and the site must keep working for months of judging. The bandit runs in the browser, costs nothing,
sends nothing, and is a real learning algorithm whose every decision can be explained. Tests check that it deals
what the visitor gets wrong more than three times as often as chance (`_lib/game.test.ts`).

## Casino bonuses

- Themed 404 for the whole site: « Rien ne va plus », with « Une salle au hasard » (random mode) — `src/app/not-found.tsx`.
- Sounds of chips, card and jackpot, synthesised in code (no audio file), with an on/off switch.
- A hidden easter egg on the table.
- The croupier, the chips (drawn, no emoji), the jackpot, the house's credit.

## Rules kept

- No real money, no purchase, no value: the page says so.
- Facts only from `src/content/` (the cards are the exhibits; nothing is written for the game).
- Accessible: real buttons and radio groups, live region for results, the flip respects reduced motion, colour
  never alone (icons and words), works with keyboard, touch and at 360 px.
- Errors go through the logger (`Musée · Table du Temps`), so the logs challenge watches the game too.

## Where the code lives

See `src/app/(app)/table/README.md`. Shared files touched: `src/app/(app)/layout.tsx` (menu),
`src/app/(app)/salles/[salle]/page.tsx` (the box), `src/app/(app)/_components/Ticket.tsx` and
`src/app/(app)/billet/page.tsx` (the ticket line), `src/app/not-found.tsx` (new), `CLAUDE.md`.

## Still to do

- A subdomain of its own, like the other challenges (`src/lib/subdomains.ts`, `vercel domains add`, a CNAME at
  Porkbun added by a human), and a section in the Jury Hub.
- Check at registration that teams outside the Strasbourg hub can enter.
