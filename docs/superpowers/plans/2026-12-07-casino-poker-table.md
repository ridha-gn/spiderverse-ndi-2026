# Casino poker table Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** On a computer, the visitor plays « Poker des Souvenirs » at a big oval table in the 3D casino. Nova's card slides out of a shoe. The visitor can grab the card and the chips with the mouse and move them on the felt. They bet by dragging chips onto a zone (or with 1 2 3). They answer by dropping the card on « Je te crois » or « Je détecte un bluff » (or with C / B / the bar's buttons). The card then flips to show the truth, and the chips go to the house or come back with the gain. Phones and touch screens keep today's side panel.

**Architecture:**
- The pure parts live in `_lib/casino-poker.ts`, unit-tested: controls, keys, words, the screen data, and the felt's geometry (the oval, the zones, which zone a point falls in).
- `_three/casino-poker-table.ts` builds the table: an oval of fine baize in a stitched leather rail, a walnut apron with a brass edge, the shoe, the card (faces drawn in code like the web page's cards), the chips. It owns the motion and the dragging of its pieces. Its interface mirrors the roulette and jackpot tables.
- The engine's table mode gains `"poker"`, plus a drag gesture: press on a piece, move it on the felt's plane, release.
- `PokerTableBar.tsx` reuses `CasinoTableBar`, on the pattern of `JackpotTableBar.tsx` and `RouletteTableBar.tsx`.
- The server is unchanged: `{ type: "poker-deal" }` and `{ type: "poker-answer", game, call, bet }`; the view's `poker` carries `statement`, `imagined`, `phase`, `variant` and `outcome` once revealed.

**Tech Stack:** three.js (lazy, under `src/app/immersion/`), React, Vitest (node), canvas textures.

**Spec:** `docs/superpowers/specs/2026-12-06-casino-tables-design.md` §5.1, §5.3 (Poker), §5.8, §9, plus the user's request of 7 December (below, binding).

**The user's words (7 December):** « now the cards make them playable, i can move them and all that and make the texture even more better and make the table even more bigger », then « dont include this version on the phone just for the pc right now and try to work fast ».

## Global Constraints

- **Computer only.** The poker is played at its table only where `(pointer: fine) and (min-width: 1024px)` matches. Everywhere else (phones, tablets, touch), the poker station opens today's side panel unchanged.
- French UI with accents, « guillemets », NBSP before ; : ! ? (the file's `NB` const). Code, comments and commits in English. LF line endings.
- No new dependency. three.js only under `src/app/immersion/`; `_lib/` never imports it.
- The server decides: the browser sends only `poker-deal` and `poker-answer`. The card's year and kind show only after the server's answer (`phase: "revele"`), never before.
- Nothing is told before the card has turned over and the chips have moved (§5.1): the screen, the words, the live status and the chip count hold until then. Reduced motion: every piece jumps to its final place.
- Everything the mouse can do, the keyboard can do too (N, 1 2 3, C, B, Entrée/Espace on the focused control), and the bar's buttons too.
- Errors go through `clientLogger.error("Musée · Casino des Souvenirs", …)`.
- Commits labelled `casino`, each ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Local servers run with `DATABASE_URL=postgres://none:none@127.0.0.1:1/none`. Headless Edge on CDP port 9555, never 9333 or 9444. Never run `npm run escape:solutions`.

## Review Focus

- **Dropping the card off any zone, or off the table:** the card stays on the felt where it was dropped (kept inside the oval); no answer is sent.
- **Answering twice:** a second drop or C/B while the answer is pending or the card is turning is ignored.
- **Dragging while the camera would turn:** a drag never turns the view, and releasing outside the canvas ends the drag cleanly.
- **Leaving mid-reveal:** E, Échap or « Reculer » finishes the motion and shows the result; nothing stale applies later.
- **A refused answer** (bet above the maximum, stale hand): the server's French message shows on the 3D screen and in the bar; the pieces go back.

---

### Task 1: The poker's rules and the big table

**Files:**
- Create: `src/app/immersion/_lib/casino-poker.ts`, `src/app/immersion/_lib/casino-poker.test.ts`.
- Create: `src/app/immersion/_three/casino-poker-table.ts` (+ a test for pure helpers and the command contract, mocked like the jackpot's).
- Modify: `_three/casino-screens.ts` (`pokerScreenTexture`, the card faces, the felt), `_three/casino-room.ts` (replace today's round table, lines ~367–390; `subject`, `station`, `pokerViews`; its entry in `surface()`), `_lib/casino-layout.ts` (footprint and pool of the bigger table).

**Interfaces (produced):**
- `PokerControlId = "donner" | "mise-1" | "mise-2" | "mise-3" | "crois" | "bluff" | "indice"`; `pokerControls(phase: "aucune" | "annonce" | "revele", bet: number, maxBet: number, busy: boolean): TableControl[]` (« Nouvelle main », « 1 jeton », « 2 jetons », « 3 jetons », « Je te crois », « Je détecte un bluff », « Indice »; bets above `maxBet` disabled; answers only in « annonce »).
- `pokerKey(code): PokerIntent | null`: KeyN deal, Digit/Numpad 1–3 bet, KeyC crois, KeyB bluff, ← → move, Space/Enter activate. `POKER_KEYS` (French, NBSP).
- Felt geometry, in the table's own frame (metres, +z toward the visitor): `FELT = { rx: 1.0, rz: 0.55 }` (the oval inside the rail); `POKER_ZONES: Record<PokerCall, { x: number; z: number; w: number; d: number }>` (the two zones side by side on the visitor's half); `zoneAt(x, z): PokerCall | null`; `clampToFelt(x, z, margin): { x: number; z: number }` (inside the ellipse).
- `PokerScreen = { title: string; heading: string; big: string; lines: string[]; verdict: "juste" | "faux" | null }`; `pokerScreen(state)`: before the answer, Nova's statement as `big` and « Glissez la carte sur votre réponse » with the bet; with the hint asked, `pokerHint`; after, `pokerExplain`'s verdict and clues, the gain, and « Source : dans la <salle> » (the link stays on the web page). `pokerRefusedScreen(message)`. `pokerWords(state)`.
- `PokerCardFace = { title: string; roomName: string; rarity: string; year: number | null; kind: "reel" | "futur" | null }` (year and kind null until revealed).
- `PokerTableCommand = { type: "deal"; face: PokerCardFace } | { type: "bet"; bet: number } | { type: "answer"; call: PokerCall; face: PokerCardFace; right: boolean; gain: number } | { type: "rest"; face: PokerCardFace | null; bet: number; call: PokerCall | null } | { type: "set"; busy: boolean; focus: PokerControlId | null } | { type: "screen"; screen: PokerScreen }`.
- `PokerTable`: `command`, `hover`, `stop`, `landed`, `tick`, settable `onLanded` (fires once after an `answer` has turned the card and moved the chips; synchronously under reduced motion), `interactables`, and the drag API: `grab(piece: "card" | "chips", at: THREE.Vector3): boolean`, `dragTo(at: THREE.Vector3): void`, `release(): { piece: "card" | "chips"; zone: PokerCall | null } | null`, `feltPlane(): THREE.Plane` (world space).
- `PokerTableCommand` for chips: the bet chips stack on the zone they were dropped on, or in front of the visitor if none.

- [ ] **Step 1: Failing tests** for the pure file: `zoneAt` at each zone's centre gives its call and at the felt's centre gives null; `clampToFelt` keeps any point inside the ellipse; `pokerKey("KeyN")`, `("Digit2")`, `("KeyC")`, `("KeyB")`; bets above `maxBet` disabled; answers disabled outside « annonce »; the screen before the answer never contains the card's real year when the hand is a bluff on the year; no plain space before « : ! ? » in any text.
- [ ] **Step 2:** Implement and pass: `npx vitest run src/app/immersion/_lib`.
- [ ] **Step 3: The table**, much bigger than today's round one (r 0.62): an oval about 2.3 × 1.35 m over the rail, top at about 0.86 m, on a walnut apron with a brass edge and two pedestals (or one long one) on brass feet. Richer textures, all drawn in code: fine baize with a subtle weave and a printed museum medallion (« Casino des Souvenirs — 2046 ») in the middle, the two zones printed in their colours with their words, a dealing spot; a padded leather rail with visible stitching; walnut with grain. A card shoe (walnut and brass) on Nova's side, across from the visitor. The card: a thin box with a back (the casino's pattern) and a face drawn like the web page's cards (title, room, rarity frame; after the reveal the year and « Fait réel » or « Souvenir du futur — imaginé »). The visitor's chip stack on the visitor's side; the bet chips. A screen panel like the roulette's, readable from the playing spot. The model does not apply: everything is code-built.
- [ ] **Step 4: Motion.** `deal`: the card slides out of the shoe to the middle of the felt, face up (0.5 s). `bet`: chips slide from the stack. `answer`: the card turns over (0.4 s), then the bet chips slide to the house (lost) or back to the stack with the gain (won); then `onLanded`. Dragging: a grabbed piece lifts 3 cm (the card lifts 12 cm and tilts toward the visitor, to read it), follows the felt plane, stays inside the oval; released, it settles there. Reduced motion: jumps. Nothing allocated per frame.
- [ ] **Step 5: The room.** Replace the round table where it stands (`L.poker`); grow its footprint and light pool to the new size; check it clears the dice table, the columns, Nova's round and the way through (move it a little if needed and say so). Interactables: `casino-control` targets with `game: "poker"` for the shoe (« donner »), the stack (cycles the bet), the two zones, and the card and the chips (draggable).
- [ ] **Step 6:** `npm run typecheck && npx vitest run src/app/immersion && npx eslint src/app/immersion`. Proof shots at 1280 × 800 (`casino-poker-t1-*.png` in the notes folder): the table from the doorway, from the playing spot, the felt close up. Commit: `feat(casino): a big oval poker table, with a shoe, a card and chips you can move`.

### Task 2: Dragging, engine and bar (computer only)

**Files:**
- Modify: `_lib/casino-tables.ts` (`TableGame` gains `"poker"`; the poker is a table game only on a computer: `playsOnTable(id, computer: boolean)` or an equivalent the page uses), `_three/engine.ts` (`MuseumApi.pokerTable`, `setTable`/events/`tableFocus`/`state().table` accept `"poker"`, `endInspect` stops it, hover; the drag gesture: pointerdown on a draggable poker piece while `table === "poker"` grabs it, pointermove drags it on `feltPlane()`, pointerup / pointercancel / leaving the canvas releases it and emits an event `onTableDrop("poker", piece, zone)`; the view never turns during a drag; the cursor shows grab/grabbing), `_components/Immersion.tsx` (the computer test `(pointer: fine) and (min-width: 1024px)`, kept live with a media-query listener; renders `PokerTableBar` when the poker is open at its table).
- Create: `_components/PokerTableBar.tsx`, on the pattern of `JackpotTableBar.tsx` (pending ref before the request, alive ref, lock while busy or pending, refusal on the 3D screen plus alert and live region, `setStatus("")` at each answer, landing in the catch if pending, `sound` in try, post-motion sounds in their own try/catch, unmount pushes the normal screen, focus on open, `keyBelongsToPage`, the held view until landing).

- [ ] **Step 1:** Opening the table deals a hand if none is waiting (`poker-deal`, as the web page does), then `deal` with the face (no year or kind). « Nouvelle main » after a reveal deals again. Betting: 1 2 3, the bar's buttons, clicking the stack (cycles 1→max), or dragging chips onto a zone (the bet stays what is chosen; dragging places the chips). Answering: C / B, the bar's buttons, clicking a zone, or dropping the card on a zone → `sound("carte")`, `play({ type: "poker-answer", game, call, bet })`; on `ok`, hold the view, send `answer` with the revealed face, the result shown at `onLanded` with « gagne » or « perdu »; on refusal, the refused screen and the pieces back. Dropping the card elsewhere just leaves it there.
- [ ] **Step 2:** Checks: `npm run typecheck && npm run lint && npm test`.
- [ ] **Step 3: Proof** at 1280 × 800 (`casino-poker-t2-*.png`): opened with E; the card dragged across the felt (CDP `Input.dispatchMouseEvent` press/move/release); chips dragged onto a zone; the card dropped on « Je détecte un bluff » → turned over with the verdict on the screen; a miss and a win; reduced motion; and at 360 × 740 with touch emulation, the poker station still opens the side panel. Commit: `feat(casino): the poker is played at its table on a computer — drag the card to answer`.

### Task 3: Docs, final review, PR

- [ ] `docs/CASINO_CHALLENGE_SPEC.md`, `src/app/immersion/README.md`, spec §9.4 (the user's request of 7 December and the builder's calls).
- [ ] The four checks. The controller pushes `casino/poker-table` and opens the PR after the final review.
