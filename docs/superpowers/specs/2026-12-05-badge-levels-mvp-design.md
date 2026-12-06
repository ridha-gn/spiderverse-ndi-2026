# Badge levels and the MVP card — design

Challenge: national subject (`musee`), 3D visit (`src/app/immersion/`). Date: 2026-12-05.

## Intent

The team's security lead asked (verbatim): « make all the rooms connected to the badge and the more you
visit the more your level will go higher and don't forget that for anyone who completes the UV light
mission, he will have the MVP card; it will happen some cut scenes with animation, the character will see
his card and in no time it will be like a gold card ».

Today the visitor's badge (reception check-in, PR #54) always says « Niveau 1 »: the register has a
`level` column that nothing ever raises. The badge should become the visitor's record of the visit: every
room they discover raises it, and finishing the secret UV quest turns it into a gold « MVP » card, shown
in a short cutscene.

The user approved this design in chat on 2026-12-05 (« Yes, go ahead »).

## Goals

1. **Rooms raise the level.** Each counted room entered for the first time adds one level. The badge is
   reprinted at once and the visitor is told (« Niveau 4 · nouvelle salle : Salle Santé »).
2. **Counted rooms (10):** the five themed rooms (`espace`, `sante`, `planete`, `numerique`, `societe`),
   the three gallery rooms (`galerie-archives` Cyber, `galerie-table` Casino, `galerie-mur` Mur), the dark
   corridor (`couloir-garde`) and the Archives Oubliées (`archives`). Not counted: the rotunda, the
   reception. Level = 1 + number of distinct counted rooms visited, so from Niveau 1 to Niveau 11.
   Re-entering a room never counts again.
3. **The MVP card.** The UV mission is complete when the visitor first enters the Archives Oubliées (the
   door at the end of the UV maze, quest step `archives`). At that moment a cutscene plays, the badge
   becomes a gold card printed « MVP », and it stays gold for the rest of this visit and every later one.
4. **Kept with the visitor ID.** Rooms visited and the MVP card are saved in the register with the name,
   so they follow the visitor to another device. Guests (« VISITEUR ») keep them in the browser only.
5. **Accessible:** the cutscene can be skipped (Échap or E), becomes a short fade with
   `prefers-reduced-motion`, and is announced to screen readers; level-ups are announced in the existing
   live region.

## Non-goals

- The casino's own learning level (`(app)/table/_lib/ai/levels.ts`, Débutant → Maître du temps) stays
  separate and unchanged.
- No leaderboard, no anti-cheat: a visitor who knows a visitor ID can raise its level, as they could
  already read its badge. IDs are 40-bit random secrets, rate-limited.
- No change to the casino, Cyber or Mur games themselves; entering their room is what counts.

## Anti-goals (a failure even if it works)

- A visitor losing the level or MVP card they earned (on reload, on another device, when a guest later
  registers).
- The cutscene trapping the visitor (no way out) or playing twice.
- Personal data stored or logged that is not declared in `legal.ts`, or a visitor ID in a log or an URL.

## Approaches considered

- **A. Register + browser (chosen).** Progress lives in the browser for everyone and, for visitors with a
  badge, is merged into the register (union of rooms, MVP never removed). Works across devices, and a
  guest who later registers keeps what they did.
- **B. Browser only.** No server change, but the level would not follow the visitor ID to another device,
  which is the point of the visitor ID.
- **C. Server only.** Guests would get nothing, and every level-up would wait on the network.

## Design

### Data

- `Visitor` (`_lib/visitor.ts`) gains `rooms: string[]` and `mvp: boolean`; `level` stays and is always
  `1 + rooms.length` (computed by one shared function, `levelFor(rooms)`).
- A pure module `_lib/progress.ts`: `COUNTED_ROOMS` (the ten ids above, in visit order), `levelFor`,
  `withRoom(progress, id)` (no-op for an uncounted or known room), `merge(a, b)` (union of rooms in
  `COUNTED_ROOMS` order, `mvp = a.mvp || b.mvp`), `parseProgress(raw)` (drops unknown ids).
- Browser: new localStorage key `musee-progres-v1` = `{ owner: string | null, rooms: string[], mvp: boolean }`,
  for every visitor; `owner` is the visitor ID the progress belongs to (null: a guest's). Declared in
  `legal.ts` STORAGE.
- Register: table `visitors` gains `rooms text[] not null default '{}'` and
  `mvp boolean not null default false` (`src/db/schema.ts`, migration `drizzle/0003_visitor_progress.sql`,
  and `alter table … add column if not exists` in `visitors-store.ts` `ensureTable`, so production needs
  no manual step). The `level` column is written as `1 + cardinality(rooms)` on every update.
- `VisitorStore` gains `progress(code, { rooms, mvp }, now)`: merges into the row (never removes a room,
  never unsets MVP), refreshes `last_seen_at`, returns the visitor or null. Memory store does the same.
- New route `POST /api/visiteurs/progres` `{ code, rooms, mvp }`: same `guard` (new limit kind
  `progress`, generous: one call per room entered), same body rules, the ID in the body only, unknown room
  ids ignored, returns the visitor. Errors are logged without the ID.
- `legal.ts`, processing `badge-visiteur`: data adds « les salles que vous avez visitées et votre carte
  MVP ».

### Page logic (`Immersion.tsx`)

- On load: progress = `parseProgress(localStorage)`. If the quest journal already holds `archives`
  (visitors who finished before this shipped), `mvp` is set quietly, no cutscene.
- When the register answers, who owns the browser's progress decides (so that on a shared computer, such
  as the jury's, one person's rooms never land on another person's badge):
  - **a new badge** (first visit): the guest progress (`owner: null`) is taken over: posted to `/progres`
    once, then saved locally with `owner` = the new ID. A guest who registers keeps what they did.
  - **an existing badge** (typed, or recognised on this device): if the local progress has the same
    `owner`, `merge(local, visitor)`, saved locally, and posted once if the local side had anything the
    server lacked (an earlier failed post). Otherwise (guest progress, or another visitor's) the local
    progress is replaced by the register's, owned by this ID; nothing is posted.
  - **register unreachable / guest badge lent:** the local progress is used as it is.
- `enterArea` (from the engine's `onArea`): if the area id is counted and new, progress gains it, is saved
  locally, posted for a registered visitor (fire-and-forget; failure is logged and retried on the next
  room), the badge is reprinted with the new level, and the live line says
  « Niveau N · nouvelle salle : <name> ». The engine needs to pass the area id with `onArea` (today it
  passes only the name).
- Quest event `enter` `archives`, first time: progress gains `archives` and `mvp`, then
  `api.playMvp()` starts the cutscene; the existing line « Vous avez trouvé les Archives Oubliées… » plays
  after it.
- « Supprimer mon profil » also clears `musee-progres-v1`; a profile deleted on another device is caught
  by the next lookup (not found: the local progress owned by that ID is cleared) (the badge goes back to a guest's, level 1).
  « Recommencer » (quest reset) does not touch the badge: the MVP card, once earned, stays.
- Réglages « Votre badge » shows « Niveau N · X salles sur 10 » and « Carte MVP » when earned.

### Badge printing

- `BadgeFace` gains `mvp: boolean`; a guest also gets a face with a level now: `name: null` prints
  « VISITEUR ». Guest badge shows « Niveau N » too (same chip as the personal badge).
- The gold face (`textures.ts`): gold gradient background, « CARTE MVP » band, name (or « VISITEUR »),
  visitor ID when there is one, « Niveau N », « Archives Oubliées · 2046 ». Dark brown text on gold,
  contrast ≥ 4.5:1. The card material becomes slightly metallic (metalness ~0.5, roughness ~0.3) when MVP.
  Worn, held and counter cards are all reprinted by `printBadges`.

### The cutscene (`_three/`)

Plays once, right after the fade-in into the archives:

1. Movement and look are frozen; the hint bar hides.
2. The hand brings the badge up in front of the eyes (the existing held-badge pose, `hand.carry("badge")`).
3. A band of light sweeps across the card left to right; behind it the face turns gold (the gold texture
   fades in through the sweep), with a few short-lived sparkles and a synthesised chime (`sound.cue`).
4. On screen: « Carte MVP » and « Vous avez trouvé les Archives Oubliées ».
5. The hand lowers; the badge is worn gold; control comes back. About 4.5 s in all.

Échap or E skips to the end state. `prefers-reduced-motion`: no sweep, no sparkles, no hand movement — the
worn badge fades to gold in 0.6 s while the caption shows. Screen readers: the live region says « Votre
badge devient la carte MVP. » Engine API: `playMvp(): void`, `state().badge.mvp`, and
`state().cutscene: "mvp" | null` for tests and the page (keys ignored while it plays, like `talking`).

## Constraints

- French UI with accents, « guillemets », NBSP before ; : ! ?. Code and comments in English.
- No new dependency; three.js stays in `src/app/immersion/`. Sounds synthesised (no new asset).
- Works at 360 px; phones get the same cutscene (tap skips).
- Errors through the logger, never with a name or a visitor ID.
- `legal.ts` updated before the new key and columns are used (`conforme.test.ts`).
- Definition of done: typecheck, lint, test, build; headless-browser proof of a level-up and the cutscene.

## Left to the builder

- Exact sweep shader or texture blend, sparkle count, chime notes, timings within ~4.5 s.
- Exact gold palette (meeting the contrast rule) and layout of the gold face.
- Rate-limit numbers for `progress`.
- Whether the level-up line also plays a small sound.

## Calls I made (for the user to check)

- Distinct rooms count, not repeat visits.
- The reception and rotunda do not count; the maximum is Niveau 11.
- The UV mission is « complete » at the first entry into the Archives Oubliées.
- Existing finishers get the gold card quietly, without the cutscene.
- Guests level up too, kept in the browser, and keep it when they register (only a brand-new badge takes
  over guest progress; an existing badge replaces it — reviewer's question on shared computers).
- The MVP trigger is entering the archives (the end of the UV part), not restoring the last memory (the
  quest's final step): this is what the approved chat design said.
- « Supprimer mon profil » resets the level; « Recommencer » keeps the MVP card.
