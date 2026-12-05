# Reception check-in — design (Part 1 of the visitor badge)

Date: 2026-12-05 · Module: `src/app/immersion/` (national subject, label `musee`) · Status: draft for approval

## 1. Intent

Make the 3D visit's reception feel like a real visitor check-in. A first-time visitor arrives without a
badge; the receptionist asks whether this is their first visit or whether they already have a visitor
badge. A new visitor gives a name and receives a personalised badge with a unique visitor ID. A returning
visitor is recognised from the museum's register, presents their badge at the totem and walks in, without
registering again. The choices appear in the 3D world, like dialogue choices in a modern video game, and
are picked with the mouse or the keyboard. Everything the visitor sees and hears is in French.

Why: the reception is the first thing a jury member sees. A check-in that remembers them makes the museum
feel like a place with a memory, and it prepares Part 2 (the badge that levels up room by room, and the
receptionist's « VIP » welcome).

## 2. Goals, non-goals, anti-goals

Goals
- Two-choice dialogue at the desk: « C’est ma première visite. » / « J’ai déjà un badge visiteur. »
- First visit: ask only for a name (a first name or a nickname), create a visitor in the online database
  with a unique visitor ID, print the badge with the name, the ID and « Niveau 1 », scan it, wear it.
- Returning on the same browser: recognised at once, one scan and in.
- Returning on another device: type the visitor ID, found in the database, one scan and in.
- Dialogue choices drawn in 3D, usable with the mouse, the keyboard, touch, and a screen reader.
- « Supprimer mon profil » at any time.

Non-goals (Part 1)
- Levels going up, room scanners, the level-up animation, VIP lines: Part 2, its own design and PR. Part 1
  only stores `level = 1` and prints « Niveau 1 ».
- Camera / QR scanning, passwords, PIN codes, e-mail, account recovery. A lost visitor ID means a new
  profile.

Anti-goals (a failure even if it works)
- The visit is blocked because the database is down or slow.
- Asking for anything but a name; a name or an ID in a URL, in the logs or in analytics.
- A dialogue a keyboard or screen-reader user cannot complete.
- Existing paths broken: arriving by `?depuis=` / `?salle=`, « Passer l’accueil », the access badges, the
  reduced-motion path.

## 3. Constraints (from CLAUDE.md and the code)

- French UI with accents, « guillemets », a non-breaking space before ; : ! ? (written as ` `).
  Code, comments and commits in English.
- Accessibility (labels, visible focus, keyboard, contrast ≥ 4.5:1, `prefers-reduced-motion`) and 360 px.
- No new dependency. Every caught error goes through `logger` / `clientLogger`.
- New storage key, stored personal data and the new processing declared in
  `src/app/conforme/_lib/legal.ts` before use.
- Back end = route handlers in `src/app/api/`, Neon via Drizzle, conventions of the existing routes
  (`withLogging`, French `{ error }` JSON, `allow()` rate limit, same-origin check, capped body).
- Merging to `main` deploys to production and creates the table in the production database: the merge is
  the user's decision, asked for explicitly.

## 4. Approaches (decided with the user)

Where the visitor profile lives
- In the browser only: no personal data leaves the device, but another device starts fresh.
- **In the museum's online database (chosen).** Recognised on any device; costs a privacy-register
  entry, a retention period, a delete button and unguessable IDs.

How a returning visitor proves it is them on another device
- **Type the visitor ID printed on the badge (chosen).** Long random ID + rate limit. Whoever reads a badge
  can open that profile, which only holds a name and a level.
- ID + a 4-digit code: safer, one more step every time.
- Webcam QR scan: needs camera permission, Chrome/Edge only without a library, typing still needed.

How the dialogue is shown
- An HTML dialogue box over the 3D scene: accessible by default.
- **Choices drawn inside the 3D world (chosen).** Glowing panels the visitor points at. Kept accessible
  by an HTML mirror: keyboard keys, a hidden live region, and real (visually hidden) text fields for typing.

## 5. The design

### 5.1 Data and server

Table `visitors` (added to `src/db/schema.ts`, migration `drizzle/0002_visitors.sql`, and created at run
time with `create table if not exists` like the audience store, so the first production request creates it):

| column | type | note |
|---|---|---|
| `id` | uuid, default random | primary key, never sent to the client |
| `code` | text, unique | the visitor ID, `V-XXXX-XXXX` |
| `name` | text | 1–24 characters, as typed, trimmed |
| `level` | smallint, default 1 | Part 2 raises it |
| `created_at` | timestamptz | |
| `last_seen_at` | timestamptz | updated on every successful lookup |

- Visitor ID: `V-` + 8 characters from the 32-character alphabet `23456789ABCDEFGHJKLMNPQRSTUVWXYZ`
  (no `0`, `1`, `I`, `O`, so nothing can be misread; 8 × 5 bits = 40 bits), drawn with
  `crypto.getRandomValues`, written `V-7K4Q-2P9X`. Typing is forgiving: lower case, a missing `V-`, spaces
  and dashes are normalised before lookup; a `0`, `1`, `I` or `O` gets the hint « Les numéros ne
  contiennent ni 0, ni 1, ni I, ni O. » (*builder's call, settled before merge: this alphabet is frozen
  once badges exist*). On a unique-constraint clash the server draws again.
- Name rule: trimmed, 1–24 characters, letters (any script), spaces, `-`, `'`, `’`, `.`. Anything else
  is refused with a French message. No profanity filter (the name is only shown to its owner).
- Store: same pattern as `conforme/_lib/server/store.ts` — the database store in production
  (`VERCEL_ENV === "production" && DATABASE_URL`), an in-memory store otherwise (dev, preview, tests).
  Retention: profiles not seen for 12 months are deleted (random 2 % cleanup on writes, like the audience
  store).
- Routes, all `POST`, JSON body, same-origin only, body ≤ 1 KB, wrapped in `withLogging("Musée · Visiteurs · API", …)`:
  - `POST /api/visiteurs` `{ name }` → 201 `{ code, name, level }`. Rate limit 5 per 10 min per IP.
  - `POST /api/visiteurs/retrouver` `{ code }` → 200 `{ code, name, level }` or 404
    `{ error: "Aucun badge ne porte ce numéro." }`. Rate limit 10 per minute per IP. Updates `last_seen_at`.
  - `POST /api/visiteurs/supprimer` `{ code }` → 204. Rate limit 10 per minute per IP.
  - The ID travels in the body, never in the URL. The logger never receives the name or the ID.
- Client side: `localStorage` key `musee-visiteur-v1` holds the visitor ID only. The name and level always
  come from the server.

### 5.2 The conversation

A pure state machine in `src/app/immersion/_lib/check-in.ts` (no 3D, no browser, fully unit-tested) owns the
steps; `Immersion.tsx` runs it and calls the server; the engine shows it.

```
arrive ─ ID saved on this device? ─ yes ─► lookup ─ found ─► « welcome back » ─► scan ─► worn
   │                                         ├ not found (404) ─► forget the saved ID, ask (as if new)
   │                                         └ error / timeout ─► guest badge, the saved ID is kept
   no
   ▼
ask « Est-ce votre première visite ? »
   ├─ « C’est ma première visite. » ─► name ─► create ─► badge printed ─► scan ─► worn
   └─ « J’ai déjà un badge visiteur. » ─► code ─► lookup ─ found ─► scan ─► worn
                                                      └ not found ─► « Réessayer » / « C’est ma première visite. »
server unreachable at any step ─► « guest »: today's plain VISITEUR badge, the visit goes on
```

Receptionist lines (new ones; to be recorded with `scripts/voice-receptionist.mjs`, device voice until then):
- « Est-ce votre première visite ? »
- « Avec plaisir ! Comment souhaitez-vous que l’on vous appelle ? »
- « Enchantée ! Voici votre badge personnel. » · « Gardez bien votre numéro de visiteur : il vous servira à revenir. »
- « Bien sûr. Quel est votre numéro de visiteur ? »
- « Je vous ai retrouvé dans notre registre ! »
- « Quel plaisir de vous revoir ! »
- « Je ne trouve pas ce numéro. Voulez-vous réessayer ? »
- « Notre registre ne répond pas pour le moment. Je vous prête un badge visiteur pour aujourd’hui. »
The existing lines stay (welcome, « présenter votre badge », « reconnu », « autour de votre cou »,
farewell). The visitor's name is never spoken (it cannot be pre-recorded); it is printed on the badge and
shown in the subtitle. The new lines live in their own set (`CHECK_IN_LINES`); `narration.test.ts`'s
"never asks for anything personal" rule keeps covering `HOST_LINES` and gets an explicit exception for the
one line that asks how to call the visitor.

### 5.3 In the 3D world

- **Choice panels**: up to three glass panels (canvas text, like `signTexture`) floating between the
  visitor and the desk at eye height, numbered « 1 », « 2 », facing the guest spot. New target kind
  `choice` (`world.ts`, `REACH`, `activate`, prompt in `Immersion.tsx`). The pointed or keyboard-selected
  panel glows teal; picking it plays a short « select » cue and the panels fold away.
- **While a dialogue is open** the visitor does not walk: movement keys are paused (like `setReading`),
  the mouse is released, the panels can be clicked or tapped directly, and keys work: ↑ ↓ or 1 2 3 to
  select, Entrée to confirm. With reduced motion, panels appear and disappear without animation.
- **Typing** (name or ID): a panel shows the field (« Votre prénom ou un pseudonyme », the typed text, a
  blinking caret, the error message under it) and a « Valider » panel. A real `<input>` (visually hidden,
  labelled, focused) receives the keys — it opens the phone keyboard and the engine already ignores keys
  typed in inputs. Under the field: « Votre prénom et votre numéro sont gardés 12 mois après votre
  dernière visite. Vous pouvez les supprimer dans les Réglages. » with a link to `/confidentialite`.
- **Screen readers**: a visually hidden `aria-live="polite"` region reads the receptionist's line and the
  choices (« Choix 1 sur 2 : C’est ma première visite. »); the choices are also real hidden buttons in
  order, so Tab + Entrée works.
- **The badge**: `badgeTexture(profile?)` prints the name, the visitor ID and « Niveau 1 » in a modern
  layout; without a profile (guest) it draws today's « VISITEUR » card. The printed badge appears on the
  counter (a short print-out animation), then the existing take → scan → wear sequence runs unchanged.
- **Réglages** gets a « Votre badge » section: name, visitor ID (to note down), « Supprimer mon profil »
  (asks to confirm, calls the server, forgets the ID on this device, next arrival is a first visit).
- « Passer l’accueil » stays for a returning visitor: it skips the talk, still loads their profile badge.

### 5.4 Privacy register and texts

- `legal.ts`: a new processing « Badge visiteur » (purpose: the personalised badge and finding one's visit
  again; data: chosen name, visitor ID, level, dates; people: visitors who choose to register; basis:
  `"execution"`, art. 6.1.b — the visitor asks for a personal badge and the name is kept to provide it,
  decided by the user on 2026-12-05 instead of consent, so no extra « J'accepte » step and no age gate;
  « Supprimer mon profil » ends it at any time; recipients: the team; transfer: to the United States,
  like the other Neon processings (Neon, AWS us-east-1, Data Privacy Framework and standard contractual
  clauses), decided by the user on 2026-12-05; retention: 12 months after the last visit; security:
  random ID, rate limit, no ID in URLs or logs). The storage key `musee-visiteur-v1`. Neon's role in `PROCESSORS` gains « badges
  visiteurs ».
- Comments and docs that say the badge carries no name are updated (`badge.ts`, `textures.ts`,
  `narration.ts`, immersion `README.md`, `MUSEUM_SPEC.md`).

## 6. Tests

- `check-in.test.ts`: every transition above, including not found, server down, retry and the saved-ID path.
- Visitor ID: format, alphabet, normalisation of what people type, clash retry.
- Name rule: accepted and refused examples (empty, 25 characters, emoji, `<script>`).
- Routes: create → retrouver → supprimer → 404, same-origin refusal, rate limits, body cap, French errors,
  with the in-memory store (`DATABASE_URL=""`).
- `conforme.test.ts` passes with the new key; `narration.test.ts` for the new line set.
- Headless screenshots: the two choices, the name field, the printed badge; a keyboard-only run.

## 7. Left to the builder

Panel sizes and exact placement, the badge's visual layout, the print-out animation, cue sounds from the
existing set, and where exactly the « Votre badge » section sits in Réglages.

## 8. Open after Part 1

- Recording the new lines (the user runs the voice script with their key).
- Part 2: room scanners, levels, the level-up animation, the VIP welcome.
