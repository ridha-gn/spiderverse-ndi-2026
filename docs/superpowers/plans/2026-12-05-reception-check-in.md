# Reception check-in Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** At the 3D visit's reception, ask « first visit or already a badge? » with 3D dialogue choices, register a new visitor (name → visitor ID in Neon), recognise a returning one (saved ID or typed ID), and print the badge with name, ID and « Niveau 1 ».

**Architecture:** Pure modules carry every rule (visitor ID and name rules, the check-in state machine, the dialogue layout, the badge face lines) and are unit-tested. A small store (Neon in production, memory elsewhere) sits behind three POST routes. `Immersion.tsx` runs the state machine, owns the keyboard, the hidden text field and the screen-reader mirror; the engine only draws the dialogue panels and the badge face and reports clicks.

**Tech Stack:** Next.js 16 route handlers, Drizzle + Neon (`@neondatabase/serverless` already in use), three.js 0.187, Vitest (node environment).

**Spec:** `docs/superpowers/specs/2026-12-05-reception-check-in-design.md`

## Global Constraints

- Work in a detached worktree from `origin/main`; push with `git push origin HEAD:refs/heads/feat/musee-reception-check-in`; one PR, label `musee`. Never commit on `main`, never merge without the user's explicit « merge ».
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- French UI text with accents, « guillemets », U+00A0 before `; : ! ?` and inside « » (write strings through Python or ` `); code/comments/commits in English.
- No new dependency. Every caught error goes through `logger`/`logError` (server) or `clientLogger.exception` (client).
- Never log, put in a URL or send to analytics a visitor's name or visitor ID.
- Accessibility: keyboard-complete, screen-reader-complete, contrast ≥ 4.5:1, `prefers-reduced-motion` respected, works at 360 px.
- Local servers run with `DATABASE_URL=postgres://none:none@127.0.0.1:1/none`; never touch the real database by hand.
- Do not run `scripts/escape-solutions.mjs`.
- Definition of done: `npm run typecheck`, `npm run lint`, `npm test`, `npx next build --webpack` all green.

## Review Focus

1. Lookup times out on a returning visitor's saved ID → guest badge, saved ID kept (never forgotten on a network error).
2. A visitor who refuses to type (empty name, Escape) or closes the field → can always go back to the two choices; never stuck in a mode where walking is impossible.
3. Arriving by `?depuis=` / `?salle=`, or pressing « Passer l’accueil » → no dialogue opens, nothing blocks the doors.
4. Keys typed in the hidden field (Z, Q, S, D, E, M, J, Espace) → go into the field only; no movement, no shortcut fires.
5. A name with HTML or emoji, or 25+ characters → refused with a French message, never stored, never drawn raw.

---

### Task 1: Visitor ID and name rules

**Files:**
- Create: `src/app/immersion/_lib/visitor.ts`
- Test: `src/app/immersion/_lib/visitor.test.ts`

**Interfaces:**
- Produces:
  - `VISITOR_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"`
  - `type Visitor = { code: string; name: string; level: number }`
  - `newVisitorCode(random?: (n: number) => Uint8Array): string` → `V-XXXX-XXXX` (default `crypto.getRandomValues`, rejection sampling not needed: 256 % 32 = 0, use `byte & 31`)
  - `normaliseCode(input: string): { ok: true; code: string } | { ok: false; error: string }`
  - `checkName(input: string): { ok: true; name: string } | { ok: false; error: string }`
  - `NAME_MAX = 24`

- [ ] **Step 1: Write the failing tests**
  - `newVisitorCode` matches `/^V-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/`; with `random = n => new Uint8Array(n)` gives `"V-2222-2222"`; with bytes `[31,…]` gives `Z`s; 1 000 codes are all distinct.
  - `normaliseCode`: `"v-7k4q-2p9x"`, `"7K4Q2P9X"`, `" V 7K4Q 2P9X "`, `"v7k4q-2p9x"` → `{ ok: true, code: "V-7K4Q-2P9X" }`; `"V-7K4Q-2P9O"` → error `"Les numéros ne contiennent ni 0, ni 1, ni I, ni O."`; `"V-7K4Q"` and `""` → error `"Un numéro de visiteur s’écrit comme V-7K4Q-2P9X."` (with U+00A0 handled by the test's `flat`).
  - `checkName`: `"  Lina "` → `"Lina"`; `"Jean-Pierre"`, `"Zoé L’Hôte"`, `"محمد"`, `"A."` accepted; `""`/`"   "` → `"Écrivez un prénom ou un pseudonyme."`; 25 letters → `"24 caractères au plus, s’il vous plaît."`; `"<script>"`, `"Lina😀"`, `"Lina2"` → `"Seulement des lettres, des espaces, des tirets et des apostrophes."`. (Digits are refused.)
- [ ] **Step 2: Run** `npx vitest run src/app/immersion/_lib/visitor.test.ts` — Expected: FAIL (module missing).
- [ ] **Step 3: Implement** `visitor.ts` (name rule: `/^[\p{L}\p{M}][\p{L}\p{M} .'’-]*$/u` after trim and collapsing inner spaces).
- [ ] **Step 4: Run the same command** — Expected: PASS.
- [ ] **Step 5: Commit** `feat(musee): visitor ID and name rules for the reception check-in`

### Task 2: Visitor store and table

**Files:**
- Modify: `src/db/schema.ts` (table `visitors`)
- Create: `drizzle/0002_visitors.sql` + `drizzle/meta/0002_snapshot.json` + journal entry (via `npm run db:generate -- --name visitors`; if it needs a database URL, run with `DATABASE_URL=postgres://none:none@127.0.0.1:1/none`; it must not connect)
- Create: `src/app/immersion/_lib/server/visitors-store.ts`
- Test: `src/app/immersion/_lib/server/visitors-store.test.ts`

**Interfaces:**
- Consumes: `Visitor`, `newVisitorCode` (Task 1).
- Produces:
  - `type VisitorStore = { create(name: string, now: Date): Promise<Visitor>; find(code: string, now: Date): Promise<Visitor | null>; remove(code: string): Promise<boolean> }`
  - `memoryStore(newCode?: () => string): VisitorStore`, `databaseStore(): VisitorStore`, `visitorStore(): VisitorStore` (database only when `VERCEL_ENV === "production" && DATABASE_URL`, cached on `globalThis.__visitorStore`, as `conforme/_lib/server/store.ts`)
  - `RETENTION_MONTHS = 12`
- Table: `id uuid pk default gen_random_uuid()`, `code text not null unique`, `name text not null`, `level smallint not null default 1`, `created_at timestamptz not null default now()`, `last_seen_at timestamptz not null default now()`, index on `last_seen_at`.

- [ ] **Step 1: Write the failing tests** (memory store): create returns `{ code, name, level: 1 }`; find(code) returns it and find(other) `null`; remove → `true` then find → `null`, remove again → `false`; a profile last seen 13 months before `now` is not found (expired); with `newCode` returning the same code twice then a new one, two creates get different codes (clash retry, at most 5 draws, then throws).
- [ ] **Step 2: Run** `npx vitest run src/app/immersion/_lib/server/visitors-store.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** the schema, generate the migration, implement both stores. The database store: `create table if not exists …` + index, same statements as the migration (memoised `ensureTable` like the audience store); insert with `on conflict (code) do nothing returning …` and redraw when nothing returned; `find` = `update visitors set last_seen_at = now() where code = $1 and last_seen_at > now() - 12 months returning code, name, level`; retention delete on 2 % of creates.
- [ ] **Step 4: Run** the same command — Expected: PASS. Run `npx tsc --noEmit` — Expected: no errors.
- [ ] **Step 5: Commit** `feat(musee): visitor store, in Neon in production and in memory elsewhere`

### Task 3: The three routes

**Files:**
- Create: `src/app/api/visiteurs/route.ts` (create), `src/app/api/visiteurs/retrouver/route.ts`, `src/app/api/visiteurs/supprimer/route.ts`
- Create: `src/app/immersion/_lib/server/visitors-http.ts` (shared: same-origin check, body read ≤ 1 KB, JSON object parse, French error helper)
- Test: `src/app/api/visiteurs/route.test.ts`

**Interfaces:**
- Consumes: `checkName`, `normaliseCode` (Task 1), `visitorStore` (Task 2), `allow`, `clientIp` (`src/lib/logger/rate-limit.ts`), `withLogging` (`src/lib/logger`).
- Produces (all `POST`, `export const dynamic = "force-dynamic"`, wrapped in `withLogging("Musée · Visiteurs · API", …)`):
  - `/api/visiteurs` `{ name }` → 201 `{ code, name, level }`; 400 `{ error }` from `checkName`; 429 after 5 per 10 min per IP (`visiteurs:create:<ip>`).
  - `/api/visiteurs/retrouver` `{ code }` → 200 visitor; 400 from `normaliseCode`; 404 `{ error: "Aucun badge ne porte ce numéro." }`; 429 after 10 per minute (`visiteurs:find:<ip>`).
  - `/api/visiteurs/supprimer` `{ code }` → 204 (also when unknown: no oracle); 400 on malformed; 429 after 10 per minute.
  - All: 403 when `sec-fetch-site` is present and not `same-origin`, or `origin` is another host; 413 over 1 KB; 415 when not JSON content-type; 400 on non-object JSON. Errors are `{ error: string }` in French.

- [ ] **Step 1: Write the failing tests** (call the exported `POST` with `new Request("https://spiderverse-ndi.xyz/api/visiteurs", …)`, a distinct `x-forwarded-for` per test): create → retrouver (lower-case typed code) → supprimer → retrouver 404; bad name 400 with the Task 1 message; 6th create from one IP 429; `sec-fetch-site: cross-site` 403; 2 KB body 413; `text/plain` 415; `[]` body 400; the store throwing → 500 from `withLogging` with the French message.
- [ ] **Step 2: Run** `npx vitest run src/app/api/visiteurs` — Expected: FAIL.
- [ ] **Step 3: Implement** the helper and the three routes.
- [ ] **Step 4: Run** the same command — Expected: PASS.
- [ ] **Step 5: Commit** `feat(musee): API to create, find and delete a visitor badge`

### Task 4: Client calls, saved ID, privacy register

**Files:**
- Create: `src/app/immersion/_lib/visitor-client.ts`
- Modify: `src/app/conforme/_lib/legal.ts` (PROCESSINGS, STORAGE, PROCESSORS Neon role)
- Test: `src/app/immersion/_lib/visitor-client.test.ts`; `src/app/conforme/conforme.test.ts` must stay green

**Interfaces:**
- Consumes: `Visitor` (Task 1), the routes (Task 3).
- Produces:
  - `const KEY = "musee-visiteur-v1"` (so `conforme.test.ts` checks it is declared)
  - `savedCode(): string | null`, `saveCode(code: string): void`, `forgetCode(): void` (localStorage, errors → `clientLogger.exception`, never with the code in the context)
  - `type Answer = { ok: true; visitor: Visitor } | { ok: false; reason: "invalid" | "not-found" | "busy" | "down"; message: string }`
  - `register(name: string, fetcher?: typeof fetch): Promise<Answer>`, `findVisitor(code: string, fetcher?): Promise<Answer>`, `deleteVisitor(code: string, fetcher?): Promise<boolean>`; timeout 6 s (`AbortSignal.timeout`); 400 → invalid (server message), 404 → not-found, 429 → busy (« Trop d’essais : réessayez dans une minute. »), network/5xx/timeout → down.
- `legal.ts` entry `{ id: "badge-visiteur", name: "Badge visiteur de la visite en 3D", purpose: "Imprimer votre badge personnel et vous reconnaître quand vous revenez, sur cet appareil ou un autre.", data: "Le prénom ou le pseudonyme que vous choisissez, votre numéro de visiteur, votre niveau, la date de création et celle de votre dernière visite.", people: "Visiteurs qui créent un badge à l’accueil de la visite en 3D", basis: "Exécution du service que vous demandez (art. 6.1.b RGPD) : un badge à votre nom. Vous pouvez le supprimer à tout moment dans les Réglages.", recipients: "L’équipe Spiderverse ; Neon (base de données, sous-traitant) ; Vercel.", transfer: "États-Unis (Neon, Vercel).", retention: "12 mois après votre dernière visite, puis suppression automatique ; immédiatement avec « Supprimer mon profil ».", security: "Numéro aléatoire, nombre d’essais limité, jamais dans une adresse ni dans les journaux." }`; STORAGE `{ key: "musee-visiteur-v1", kind: "localStorage", what: "Votre numéro de visiteur, pour vous reconnaître à l’accueil (votre prénom reste sur notre serveur).", why: NEEDED, duration: "Jusqu’à ce que vous l’effaciez ou supprimiez votre profil.", where: "Visite en 3D" }`; Neon role « … journal des erreurs, compteur de pages vues et badges visiteurs. » (all strings with U+00A0 where the rules ask).

- [ ] **Step 1: Write the failing tests** with a fake `fetcher`: 201 → ok visitor; 400 → invalid with the server's message; 404 → not-found; 429 → busy; `fetcher` rejecting → down « Notre registre ne répond pas pour le moment. »; request body is JSON and URL has no code in it.
- [ ] **Step 2: Run** `npx vitest run src/app/immersion/_lib/visitor-client.test.ts src/app/conforme` — Expected: FAIL (module missing; conforme fails on the undeclared key once the file exists).
- [ ] **Step 3: Implement** the client and the `legal.ts` entries.
- [ ] **Step 4: Run** the same command — Expected: PASS.
- [ ] **Step 5: Commit** `feat(musee): visitor badge calls, saved ID, and its entry in the privacy register`

### Task 5: Check-in lines and state machine

**Files:**
- Modify: `src/app/immersion/_lib/narration.ts` (add `CHECK_IN_LINES`, `checkInLine`)
- Modify: `src/app/immersion/_lib/narration.test.ts`
- Create: `src/app/immersion/_lib/check-in.ts`
- Test: `src/app/immersion/_lib/check-in.test.ts`

**Interfaces:**
- Consumes: `Visitor`, `normaliseCode`, `checkName` (Task 1).
- Produces:
  - `CHECK_IN_LINES = { first, askName, created, keepCode, askCode, found, welcomeBack, notFound, guest }` with the design's exact sentences (`first: "Est-ce votre première visite ?"`, `askName: "Avec plaisir ! Comment souhaitez-vous que l’on vous appelle ?"`, `created: "Enchantée ! Voici votre badge personnel."`, `keepCode: "Gardez bien votre numéro de visiteur : il vous servira à revenir."`, `askCode: "Bien sûr. Quel est votre numéro de visiteur ?"`, `found: "Je vous ai retrouvé dans notre registre !"`, `welcomeBack: "Quel plaisir de vous revoir !"`, `notFound: "Je ne trouve pas ce numéro. Voulez-vous réessayer ?"`, `guest: "Notre registre ne répond pas pour le moment. Je vous prête un badge visiteur pour aujourd’hui."`), `type CheckInLine`, `checkInLine(key)` → `{ id: "accueil:" + key, kind: "reception", sentences }`.
  - `check-in.ts`:
    - `type CheckIn = { step: "idle" } | { step: "lookup"; code: string } | { step: "ask" } | { step: "name"; value: string; error: string | null } | { step: "creating" } | { step: "code"; value: string; error: string | null } | { step: "finding"; code: string } | { step: "not-found" } | { step: "badge"; visitor: Visitor; how: "new" | "saved" | "typed" } | { step: "guest" }`
    - `type CheckInEvent = { type: "greet"; saved: string | null } | { type: "choose"; id: ChoiceId } | { type: "type"; value: string } | { type: "submit" } | { type: "back" } | { type: "found"; visitor: Visitor } | { type: "created"; visitor: Visitor } | { type: "not-found" } | { type: "invalid"; error: string } | { type: "down" }`
    - `type ChoiceId = "first" | "badge" | "retry" | "validate"`
    - `checkIn(state: CheckIn, event: CheckInEvent): CheckIn`
    - `choicesOf(state: CheckIn): { id: ChoiceId; label: string }[]` — ask: `first` « C’est ma première visite. », `badge` « J’ai déjà un badge visiteur. »; not-found: `retry` « Réessayer », `first`; name/code: `validate` « Valider »; otherwise `[]`.
    - `lineOf(state: CheckIn, previous: CheckIn): CheckInLine | null` — the line to say on entering a step (ask → `first`, name → `askName`, code → `askCode`, not-found → `notFound`, guest → `guest`, badge new → `created`, badge saved → `welcomeBack`, badge typed → `found`).
    - `forgetsSaved(previous: CheckIn, next: CheckIn): boolean` — true only for lookup → ask (the server said « not found »); false for lookup → guest (network error: the saved ID is kept).

- [ ] **Step 1: Write the failing tests**
  - narration: `CHECK_IN_LINES` word for word (via `flat`), « vous » only, U+00A0 before `!`/`?`; the « never asks for anything personal » regex now runs over `HOST_LINES` and over `CHECK_IN_LINES` except `askName`; `checkInLine("first")` shape.
  - check-in transitions: greet with saved → lookup; greet without → ask; ask+first → name (empty, no error); ask+badge → code; name+type → value kept; name+submit with `"  "` → error from `checkName`, step stays name; name+submit valid → creating; creating+created → badge new; creating+invalid → name with the server error; creating+down → guest; code+submit `"V-7K4Q"` → error, stays; code+submit valid → finding with normalised code; finding+found → badge typed; finding+not-found → not-found; not-found+retry → code (empty); not-found+first → name; lookup+found → badge saved; lookup+not-found → ask; lookup+down → guest; name/code+back → ask; any unexpected event → same state (identity).
  - `choicesOf` and `lineOf` for each step above.
  - `forgetsSaved`: lookup+not-found → true; lookup+down → false; every other transition → false.
- [ ] **Step 2: Run** `npx vitest run src/app/immersion/_lib/check-in.test.ts src/app/immersion/_lib/narration.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** (write the French strings with U+00A0 via Python).
- [ ] **Step 4: Run** the same command — Expected: PASS.
- [ ] **Step 5: Commit** `feat(musee): the receptionist's check-in lines and its state machine`

### Task 6: The personal badge face

**Files:**
- Create: `src/app/immersion/_three/badge-face.ts` (pure)
- Modify: `src/app/immersion/_three/textures.ts` (`badgeTexture(face?: BadgeFace)`), `src/app/immersion/_three/badge.ts` (reprint), `src/app/immersion/_three/engine.ts` (`setVisitor`)
- Test: `src/app/immersion/_three/badge-face.test.ts`

**Interfaces:**
- Consumes: `Visitor` (Task 1).
- Produces:
  - `type BadgeFace = { name: string; code: string; level: number }`
  - `badgeLines(face: BadgeFace): { name: string; code: string; level: string }` — name upper-cased with `toLocaleUpperCase("fr")`, cut to 14 characters with `…` beyond; level `"Niveau 1"`; code as given.
  - `textures.ts`: `badgeTexture(face?: BadgeFace)` — without a face, today's card unchanged; with one, the modern card: museum name small at the top, « VISITEUR » replaced by the name, the code in a framed line, « Niveau N » chip in the indigo/teal palette, contrast ≥ 4.5:1.
  - `badge.ts`: `buildHeldBadge()` and `createWornBadge()` return objects exposing `print(face: BadgeFace | null): void` (swap the card face's `map`, dispose the old texture).
  - `MuseumApi.setVisitor(face: BadgeFace | null): void` reprints both cards.
  - `MuseumApi.printBadge(): void` — a card with the current face slides out of a slot beside the receptionist's screen onto the counter (≈ 0.8 s, instant with reduced motion) and stays there until `askBadge()` is called, when it disappears as the visitor takes it (the existing pocket → hand path).

- [ ] **Step 1: Write the failing test**: `badgeLines({ name: "Zoé", code: "V-7K4Q-2P9X", level: 1 })` → `{ name: "ZOÉ", code: "V-7K4Q-2P9X", level: "Niveau 1" }`; a 20-letter name → 14 characters ending in `…`.
- [ ] **Step 2: Run** `npx vitest run src/app/immersion/_three/badge-face.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** `badge-face.ts`, then the texture, `print`, and `setVisitor`; update the header comments of `badge.ts` and `textures.ts` (the badge now carries the name the visitor chose).
- [ ] **Step 4: Run** the test, then `npx tsc --noEmit` — Expected: PASS, no errors.
- [ ] **Step 5: Commit** `feat(musee): the visitor's badge carries their name, ID and level`

### Task 7: Dialogue panels in the hall

**Files:**
- Modify: `src/app/immersion/_three/reception-plan.ts` (`DIALOGUE`, `dialogueSlots(count)`)
- Modify: `src/app/immersion/_three/reception-plan.test.ts`
- Create: `src/app/immersion/_three/dialogue.ts`
- Modify: `src/app/immersion/_three/world.ts` (Target kind `choice`), `src/app/immersion/_three/reception.ts` (add the dialogue group and its proxies to `interactables`), `src/app/immersion/_three/engine.ts` (`REACH.choice`, `activate`, API, events, pause)

**Interfaces:**
- Produces:
  - `DIALOGUE = { x, y, z, spacing, width, height, field: { width, height } }` and `dialogueSlots(count: number): { x: number; y: number; z: number }[]` — panels stacked from the top, centred on the guest's line of sight to the desk, between the guest spot (x 1.85) and the counter front (x 2.7).
  - `type DialogueView = { choices: string[]; selected: number; field: { label: string; value: string; error: string | null; hint: string } | null }`
  - `dialogue.ts`: `buildDialogue(reducedMotion: boolean): { group: THREE.Group; proxies: THREE.Mesh[]; show(view: DialogueView | null): void; tick(dt: number): void }` — canvas-texture glass panels (`« 1 »  label`), the selected one teal-lit, the field panel with a blinking caret (no blink with reduced motion), fade/slide in ≤ 0.25 s (instant with reduced motion).
  - `Target`: `{ kind: "choice"; index: number; name: string }`.
  - `MuseumApi.showDialogue(view: DialogueView | null): void` — while non-null: movement keys ignored (as `setReading`), pointer lock released, plain clicks/taps on panels activate them (the existing plain-click path, also when not in debug mode).
  - `MuseumEvents.onChoice(index: number): void` (click/tap/E on a panel) and `MuseumEvents.onChoiceHover(index: number): void` (crosshair or mouse over a panel).

- [ ] **Step 1: Write the failing tests** (reception-plan): for counts 1–3 every slot lies between x 1.95 and 2.6, |z| ≤ 0.9, 1.2 ≤ y ≤ 1.9, slots do not overlap (`spacing ≥ height + 0.02`), the field fits above the choices and under 2.1 m, and the first slot is the highest.
- [ ] **Step 2: Run** `npx vitest run src/app/immersion/_three/reception-plan.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** the plan numbers, `dialogue.ts`, the target kind and the engine wiring. Add `onChoice`/`onChoiceHover` no-ops wherever `MuseumEvents` objects are built so types stay complete.
- [ ] **Step 4: Run** the test, `npx tsc --noEmit`, `npx vitest run src/app/immersion` — Expected: all PASS.
- [ ] **Step 5: Commit** `feat(musee): dialogue choices drawn in the reception hall`

### Task 8: Run the check-in in the visit

**Files:**
- Modify: `src/app/immersion/_components/Immersion.tsx`
- Modify: `src/app/immersion/_components/Reglages.tsx` (« Votre badge » section)

**Interfaces:**
- Consumes: everything above.
- Behaviour:
  - `reception("greet")`: wave, say `HOST_LINES.welcome`, then dispatch `{ type: "greet", saved: savedCode() }`. On every state change: `api.showDialogue(view)` built from `choicesOf` + the field; say `lineOf(next, previous)` with `checkInLine`; run the side effects — lookup/finding → `findVisitor`, creating → `register`; badge → `saveCode`, `api.setVisitor`, `showDialogue(null)`, `api.printBadge()`, a notice « Badge imprimé au nom de <name> · numéro <code> » (shown on screen only, never logged), then the existing `askBadge()` + `hostSays("badge")` take → scan → wear chain unchanged; guest → `showDialogue(null)` then the existing chain with today's card; `forgetsSaved(previous, next)` → `forgetCode()`; lookup/finding `down` → guest (saved code kept).
  - Keyboard while choices show (capture-phase `keydown` on `window`, only when no text field has focus): ↑/↓ move `selected`, `1`–`3` select and confirm, Entrée confirms, Échap = `back` from name/code. `onChoiceHover` sets `selected`; `onChoice` confirms.
  - Hidden field (`className="sr-only"` input, `<label>` « Votre prénom ou un pseudonyme » / « Votre numéro de visiteur », `autoComplete="off"`, `maxLength` 24 / 14, `enterKeyHint="done"`): focused when name/code opens; `onChange` → `{ type: "type" }`; Entrée → submit; Échap → back. Touch: tapping the field panel focuses it (opens the phone keyboard).
  - Screen readers: a `sr-only` `aria-live="polite"` region with the current line and « Choix 1 sur 2 : … »; the choices also rendered as `sr-only` `<button>`s in order (Tab + Entrée), and the error under the field linked with `aria-describedby`. Under the field (visible text on the 3D panel and in the sr-only hint): « Votre prénom et votre numéro sont gardés 12 mois après votre dernière visite. Vous pouvez les supprimer dans les Réglages. » + link « Confidentialité » (`/confidentialite`).
  - « Passer l’accueil » (returning): unchanged behaviour plus, when a code is saved, `findVisitor` in the background and `api.setVisitor` on success (no dialogue).
  - Arriving by `?depuis`/`?salle`: unchanged (no dialogue).
  - Réglages « Votre badge »: shows name and ID when known (« Notez votre numéro : V-… »); « Supprimer mon profil » asks « Supprimer votre profil ? Votre badge et votre numéro seront effacés. » (Annuler / Supprimer), then `deleteVisitor`, `forgetCode`, `api.setVisitor(null)`, and says « Votre profil a été supprimé. ».

- [ ] **Step 1: Implement** the wiring (no new unit test: the logic it calls is covered by Tasks 1–7; this task is verified in Task 9).
- [ ] **Step 2: Run** `npx tsc --noEmit && npm run lint && npx vitest run src/app/immersion` — Expected: all green.
- [ ] **Step 3: Commit** `feat(musee): the receptionist asks, registers and recognises the visitor`

### Task 9: Docs, full checks, headless proof, PR

**Files:**
- Modify: `src/app/immersion/README.md`, `docs/MUSEUM_SPEC.md` (check-in section, debug notes), `src/app/immersion/_lib/narration.ts` header comment (the badge now carries a chosen name)
- Add: `docs/superpowers/specs/2026-12-05-reception-check-in-design.md`, this plan

- [ ] **Step 1: Update the docs.**
- [ ] **Step 2: Run** `npm run typecheck && npm run lint && npm test && npx next build --webpack` — Expected: all four green.
- [ ] **Step 3: Headless check** (`next start -p 3131` with the dummy `DATABASE_URL`, `cdp3.mjs`, `/immersion?debug=1`): screenshot the two choices; keyboard-only run `2` → type `v-zzzz-zzzz` → Entrée → « Je ne trouve pas ce numéro » + Réessayer; `1` → type `Lina` → Entrée → printed badge (look down after it is worn: name, ID, « Niveau 1 »); reload → « Quel plaisir de vous revoir ! » path; Réglages → Supprimer mon profil → reload → the two choices again; with the name field open, press Z/Q/S/D/M/J and check `__musee3d.state()` position is unchanged and no panel opened; open `/immersion?debug=1&salle=espace` and check no dialogue shows; check the console for errors and that no request URL contains a code.
- [ ] **Step 4: Commit** `docs(musee): reception check-in in the immersion README and the museum spec`, push `HEAD:refs/heads/feat/musee-reception-check-in`, open the PR (body: what, files, checks, how to see it, TODO: record the 9 new lines with `scripts/voice-receptionist.mjs`; merging creates the `visitors` table in production), stop and ask the user before merging.
