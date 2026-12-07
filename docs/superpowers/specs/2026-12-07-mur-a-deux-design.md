# « Le Mur à deux »: two friends break the wall together in the 3D museum

Date: 7 December 2026 · Module: `src/app/immersion/` (musee) · Builds on « Visiter à deux » (PR #73).

## Intent

Today, « Le Mur de l'Oubli » (the brick-breaker on the big screen of its room in the 3D visit) is played
alone. Each visitor's PC runs its own game, even when two friends stand in the room during a shared
visit.

The user wants the screen to offer **Solo** or **À deux**. In « À deux », the two friends play one match
together, each from their own PC:

- each moves their own paddle;
- there are two balls on the field;
- the wall is much harder and holds many more bricks than a solo level.

The point is a fun, surprising moment for two friends, and for the jury, who will try it in pairs. It
builds on the shared visit that just shipped.

## Decided with the user

- **Solo or à deux**, chosen at the screen.
- **Two paddles, two balls; any paddle can save any ball** (the user's choice over « each paddle saves only
  its own ball »).
- **A hard level with many bricks.**
- **Each PC predicts the balls** (the user's choice over « the inviter's PC runs the game »):
  - The PCs exchange short trajectory messages: « ball 2 left (x, y) at server time t at velocity (vx, vy) ».
  - Each PC draws every ball itself from those, so both screens show the balls in the same place.
  - Each PC alone decides whether **its own paddle** touched a ball. A save always counts for the one
    who made it.
  - To hide the delay on the partner's screen, a ball that reaches a paddle the local PC cannot judge
    **sticks to that paddle for a blink**: it is held at the paddle line until the claim arrives, or it
    falls once the wait is over.
- **No WebSockets, no WebRTC, no paid real-time service.** It reuses the shared visit's polling and its
  Neon table.
- **Keep the five ideas proposed:** the invitation, the duo wall, shared lives, the duo combo, and watchers.
  The user did not object to any of them.

## Goals

1. The screen of the Mur room offers « Jouer seul » and « Jouer à deux ».
   - « Jouer à deux » is offered only when a companion of the same shared visit is in the same room and
     not already playing.
   - The invited friend sees « Léa vous invite à jouer au Mur à deux » with « Accepter » and « Refuser ».
     The invitation lapses after 20 s.
2. A match:
   - **Paddles:** two paddles on the same paddle line, in the seat colours (turquoise and amber, as in
     `SEAT_COLOURS`), each labelled with its player's first name. Both paddles cross the whole width and
     may overlap.
   - **Balls:** two balls at the start. Any paddle bounces any ball.
   - **Shared state:** one brick state shared by both, one team score, team lives.
3. The duo wall is harder than any solo level (see « Duo wall »).
4. Both PCs agree on what happened:
   - which bricks are broken;
   - the team score, lives and result;
   - convergence within about one second of any event, even with 300 ms one way and lost polls.
5. Saves feel fair: the player who moves their paddle under a ball always sees it bounce.
6. The other visitors of the shared visit who stand in the room see the match on the big screen. They
   only watch.
7. Everything written for the screen and the overlay is in French, accessible, and works at 360 px with
   touch, like the solo game.

## Non-goals

- The `/mur` page stays solo.
- The solo 3D game keeps its rules and code paths. Solo players must not notice any change.
- No more than two players at the paddles. Visitors 3 and 4 only watch.
- No shared photo album: a photo caught goes into the album of whoever caught it (personal state stays
  personal, as in « Visiter à deux »).
- No ranking or leaderboard on the server, no voice chat, no chat at all.

## Anti-goals (a failure even if it works)

- A player sees their paddle clearly under the ball and the ball goes through it.
- The two screens disagree for good: a brick broken on one and standing on the other, or different scores
  at the end.
- Any change in the solo game, the solo visit, or the cost of a visit where nobody plays à deux.
- A match that hangs when one friend closes their tab: the other must be able to finish or leave.

## Constraints

- The project's rules (`CLAUDE.md`):
  - French UI with accents, « guillemets » and a non-breaking space before ; : ! ?
  - English code; commits labelled `musee`.
  - Accessible and usable at 360 px; no new dependency; three.js stays lazy.
  - Errors go through the logger. Done = typecheck + lint + test + build, plus a real two-browser check.
- **Network:** the shared visit polls `/api/visite/presence` (POST, about 220 ms while moving). The duo state
  travels on that same request and its reply: there is no other channel.
- **Serverless:** production instances share nothing in memory, so the duo state must go through the
  `visit_presence` table.
  - Previews and local runs use the in-memory store (one instance there, so that works).
- **Database:** one new nullable column. The user applies the SQL by hand in the Neon SQL Editor, as for
  PR #73; the code never alters the table.
  - Until it is applied, « Jouer à deux » must fail gracefully: the button reports that the duo game is
    unavailable, and solo still works.
- **Request budget (Vercel Hobby, about 1M function invocations a month):**
  - During a match, each PC polls about every 150 ms and also sends at once after each local event.
  - That is about 6–7 requests a second per player, roughly 13 a second for a pair, or about 48,000 an
    hour.
  - So about **20 hours of duo matches a month** if nothing else used the budget. (In chat I first said
    « about 40 hours »: that was wrong, and the user must be told.)
  - Outside a match, nothing changes.
- **Privacy:** the duo state holds no new personal data (paddle position, trajectories, brick hit counts,
  score). Update the existing « visite-a-deux » processing in `src/app/conforme/_lib/legal.ts` to mention
  it; `conforme.test.ts` must pass.

## Approaches (how the two PCs share a match)

1. **Each PC predicts the balls (chosen).**
   - Trajectories, claims and brick hit counters are exchanged; every PC simulates every ball with the
     existing physics (`advance`, `paddleBounce` in `mur/_lib/physics.ts`).
   - Saves are judged by the paddle's own PC. Small visual corrections are hidden by the « stick ».
   - It costs about twice the work of approach 2.
2. **The inviter's PC runs everything; the guest sends only its paddle and receives the picture.**
   - Simpler, but the guest plays with about 0.5 s of lag, and their saves often miss.
   - The user rejected it.
3. **A real-time channel (WebSockets, WebRTC, a hosted real-time service).**
   - Ruled out: the brief forbids it, and it needs a server Vercel Hobby does not keep, or a paid
     service.

## Design

### The shared state: each player publishes their own, both merge

No event log and no server logic. Each PC publishes its **own** duo state, all of it, on every presence
update. The server stores it as is, in a new column, and sends each player their partner's latest copy.
Each PC merges its own copy with the partner's.

Everything is cumulative or versioned, so a lost or late poll never loses anything: the next copy carries
it. This is a « last state wins per author » scheme, not a stream.

A player's published duo state (`DuoPost`, JSON, at most 8 KB, checked on the server like `checkPose`):

- `match`: the match id (random, made by the inviter), the inviter's seat and the guest's seat.
- `phase`:
  - `invite` (inviter only) → `accept` / `refuse` (guest only) → `play` → `over`;
  - `leave` when a player quits;
  - with `startAt`, the server time of the first launch, chosen by the inviter.
- `paddle`: x of their paddle's centre (field units), and its width (it changes with bonuses).
- `balls`: for each ball this player **owns** (last touched it, or launched it):
  - id, `seq` (increases at every change), and the trajectory start `t` (server ms), `x`, `y`, `vx`, `vy`;
  - or `lost: true` with its time.
- `hits`: for each brick id, how many times **this player's** balls hit it (a counter that only grows). A
  brick's remaining hits on every PC = its maximum − (my hits + partner's hits), never below 0.
- `caught`: the falling items (bonus capsules, photos) this player caught, with their time.
- `paused`: whether this player has paused (see « Pause »).

**Merging a ball** that both copies mention: the higher `seq` wins. Equal `seq` cannot come from one
author. Between authors, the claim with the **earlier contact time** wins, and on a tie the lower seat.
This is the « two paddles under the same ball » case.

**Score, lives and the result are not published.** Each PC computes them the same way from the merged
facts (hits, catches, lost balls, in server-time order), so they cannot disagree once both have the same
facts.

### Clock

- The presence reply gains `now`, the server's time in ms.
- Each PC keeps an offset to the server clock: half the round trip, from the sample with the shortest round
  trip in the last 20 polls.
- All match times are server times.

### Simulating balls

- Every frame, each PC moves every ball forward from its last trajectory to « now − nothing ». There is no
  interpolation delay for balls: they are predicted.
- The PC uses the existing `advance()` with the field walls and the merged brick state.
- **Walls and bricks:**
  - Wall bounces need no message: both PCs compute them the same way.
  - A brick bounce is judged by the ball's **owner**, who publishes a new trajectory and bumps its hit
    counter.
  - The other PC predicts the same bounce locally. If its brick state differed, the owner's next
    trajectory corrects it: the ball eases to the right path within about 150 ms, never teleporting
    across the screen.
- **At the paddle line:**
  - **My own paddle:** when a ball reaches my paddle line, my PC judges my paddle exactly, with no delay.
    If it touches, I claim the ball: I become its owner, bump its `seq`, publish the bounce at once and
    play the hit locally at once.
  - **My partner's paddle:** if the ball arrives where my partner's paddle **might** be, within the
    paddle's width plus how far it could have moved since its last known position (capped at 1.5
    paddle-widths), my PC **holds the ball on the paddle line** for up to 450 ms, waiting for the claim.
    - If the claim arrives, the ball bounces from the claimed trajectory.
    - If it doesn't, the ball falls.
  - **Out of reach:** if neither paddle could be there, the ball falls at once.
- **A lost ball** is declared by its owner. See « Calls made after the builder check », point 1.

### Duo wall

- The duo match is one level (my call): every room's cases at once on the wall of years, the same layout as
  the `/mur` page's full wall with one column per room. That is many more bricks than one room's level.
- **Harder:**
  - real cases take 3 hits and imagined ones 4 (solo: 2 and 3);
  - the ball starts 15 % faster than a solo first room;
  - the ball gets a little faster after each room's row is cleared, as in solo.
- **Then « L'Effaceur à deux »:** twice the solo hit points (16). Its fog and erasers are scheduled from the
  match's start time, so both PCs predict them alike. An eraser shrinks the paddle of whoever catches it.
- **Bonuses keep their effects:**
  - « Vue large » widens the catcher's paddle;
  - « Les ciseaux » splits every ball (cap 6);
  - « Fusée réutilisable » catches the team's next lost ball once.
  - Capsules and photos fall the same way on both PCs from their brick's break time. The catcher's PC
    claims them, and the earlier claim wins.

### Team rules

- **Lives:** 3 for the team.
- **Rescue (replaces the « shared lives » idea, which assumed one ball per player):**
  - When a ball is lost and another is still in play, the lost ball comes back after the team breaks 5
    more cases. It is launched from the paddle of the player who did not lose it.
  - When the last ball is lost, the team loses a life, and both balls are relaunched after a 3-2-1
    countdown, one from each paddle.
- **Duo combo:** two cases broken by balls last touched by different players within one second of each
  other give a « Combo à deux » bonus: the second case's points again. The solo rally combo (bricks broken
  between two paddle touches) still counts, for the team.
- **Score:** one team score. A « record à deux » is kept per device, like the solo record.

### Invitation, match screens, leaving

- **Screens:** reuse the solo game's screens:
  - welcome, now with « Jouer seul » and « Jouer à deux »;
  - « En attente de Sami… »;
  - a shared 3-2-1 countdown from `startAt`;
  - play;
  - results, with « Rejouer à deux » and « Quitter ».
- **Standing:** both players stand at the screen's playing spot (the solo `STAND`), a little apart.
  Watchers see their two characters there.
- **Pause:**
  - Either player can pause, and the match pauses for both. The overlay names who paused.
  - It resumes when the player who paused resumes.
  - After 60 s, the other player may resume or end the match.
- **A partner who goes quiet:** see « Calls made after the builder check », point 5.
- **Leaving:** walking away from the screen or pressing « Quitter » sends `leave`. The partner is told.

### Watchers

- A visitor of the same visit who is in the Mur room while a match is on sees it on the big screen. Their
  PC runs the same prediction from both players' copies, with no paddle of its own.
- Their own solo game is not offered until the match ends.

### Server

- **Column:** `visit_presence` gets `game jsonb` (nullable).
  - Migration `drizzle/0005_visit_presence_game.sql`:
    `ALTER TABLE "visit_presence" ADD COLUMN "game" jsonb;`
- **Presence request:** accepts an optional `game` (validated, size-capped). It is written in the same
  `UPDATE` (the CTE in `visite-store.ts`), and each companion's `game` is returned, plus `now`.
- **Clearing:** a `game` older than 15 s is not sent. `game: null` clears it.
- **Rate limits:**
  - per-seat limit 420 → 900 a minute;
  - per-address limit 1,800 → 3,600 a minute.
- **The in-memory store** carries `game` the same way.
- **No table yet (42P01 or « column does not exist », 42703):**
  - the presence update without `game` must keep working;
  - only the duo game reports « Le jeu à deux n’est pas encore disponible ».

### Where the code goes (builder's call within this)

- **The duo rules:** pure, testable modules next to `arcade-game.ts`: the merge, ball prediction, claims,
  team rules and the wall. They use `mur/_lib/physics.ts` and the brick specs from `wall.ts`, without
  changing `/mur`'s behaviour.
- **The screen's drawing:** `mur-screen.ts` gains the second paddle with names and colours, and the duo
  overlay screens. `ArcadePanel.tsx` gains the buttons.
- **Networking:** extends `visite-client.ts`: a `game` getter in the presence loop, the 150 ms cadence
  during a match, and an immediate send on duo events. It is still loaded only in a shared visit.

## Calls made after the builder check

The user handed these to me (« just do what fits for us »). These calls are authoritative where the text
above says otherwise.

1. **A late save beats a loss: a save always counts for the one who made it.**
   - The owner does not declare a ball lost until it has seen a copy of the partner's state posted
     **after** the ball crossed the paddle line, with a cap of 1.2 s. Until then, on the owner's screen,
     the ball stays held on the paddle line wherever the partner's paddle could be.
   - The loss is timed at the crossing. The merge rule stays: an earlier contact time wins. So if a claim
     still arrives later, the save wins: the ball comes back, and anything counted from the loss (life,
     rescue) is recomputed.
   - Score, lives and rescue are always recomputed from the merged facts (point 2), never kept as running
     counters, so undoing is free.
2. **Each player publishes a short timed list of their own facts.** It is part of their own published state,
   cumulative and capped (it fits easily in 8 KB):
   - `breaks`: brick id, time, and the seat of the ball's last toucher;
   - `touches`: time, ball id, and the paddle's seat;
   - `losses` and `catches` (with their times).
   Hits on a brick are the number of entries for it. The team score, the rally combo, the duo combo, lives,
   rescue and the result are all a pure function of both lists merged in time order (ties: lower seat
   first), so both PCs compute exactly the same thing.
   This is still « each player publishes their own state », not a server-side event log.
3. **Slow mode:** the match is played in slow mode if **either** player has it on. Accessibility wins. The
   inviter's PC writes it in the match header.
   - Duo figures in slow mode: real cases 2 hits and imagined ones 3 (the solo normal values), the solo
     slow ball speed + 15 %, and the Effaceur at 2 × the solo slow hit points (10).
4. **Room clears count for both players.** When a room's row of cases is cleared in a duo match, both
   players' visits save that room's souvenirs, as in solo (`saveSouvenir` on « Votre billet »). Photos
   still go to whoever caught them.
5. **A quiet partner can come back.**
   - After 5 s without news, the remaining player sees « Sami a perdu la connexion… ». Their PC keeps
     playing every ball; the absent paddle is greyed out and saves nothing.
   - If the partner's copy returns within 30 s, they rejoin from the merged state (their PC rebuilds
     everything from both copies).
   - After 30 s they are out: « Sami a quitté la partie » for the remaining player, and the results say so.
   - A returning PC that sees it was dropped shows « La partie a continué sans vous » and offers the
     results.
6. **A cheap budget switch.** The environment variable `MUR_A_DEUX=off` hides « Jouer à deux » and makes
   the server ignore `game`; it defaults to on. The PR note tells the team the ~20 hours/month figure and
   the switch.

## Testing

- **Unit tests on the duo modules:**
  - merge rules: seq, ties, cumulative hits;
  - prediction against the solo physics;
  - claims, the stick, lost balls;
  - team rules: rescue, lives, duo combo;
  - the Effaceur schedule.
- **A simulated match:** two simulated PCs and a fake relay with 300 ms one way, jitter and dropped polls
  play whole matches. Both must end with the same bricks, score and result.
  - A save under the partner's paddle is always accepted when the paddle was under the ball on its own
    PC.
- **Routes:** a `game` too large or malformed gets 400; the new rate limits; `now` is present.
- **The four checks, and a real check:**
  - a local production build with the dummy `DATABASE_URL`;
  - two headless Edge windows on CDP port 9888: invite, accept, a match where each saves the other's
    ball, a brick broken by each, the end screen showing the same score on both;
  - screenshots at 1080p and 360 px.

## Left to the builder

- How to split the duo modules, names, and how much of `wall.ts` to reuse rather than mirror.
- The exact easing for corrections, the stick timings within the stated bounds, and the colours of
  paddle labels.
- The screen layout for the waiting, invitation and results screens, within the solo screens' style.
- French wording, following the solo game's tone.

## Shipping

- One branch and PR (`musee/mur-a-deux`), never merged without the user's word.
- The PR note gives the one-line SQL to run in the Neon SQL Editor **before** merging.
