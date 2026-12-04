# Cyber Escape — walkable security room and easier challenges — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One bigger (20 × 14 m) security room, walkable in the 3D museum and on the game's page, where every object (equipment and decoration) can be used, and challenges made easier: objective line, evidence panel, plainer clues, free hints, softer meter.

**Architecture:** The room's content moves out of `security-room.ts` into a renderer-free builder `soc-room.ts` (group, colliders, interactables, camera subjects, state updates). The museum's `galerie-archives` area uses it through the existing `verrou` target and `CyberPanel`; the game's page hosts it with its own renderer and a small first-person walker (`walker.ts`). Easier play is server-led: the session view gains `evidence` (values earned in play) and hints cost nothing.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript strict, three.js (lazy, `src/app/immersion/` only), Vitest.

**Spec:** `docs/superpowers/specs/2026-12-04-cyber-room-walkable-design.md`

## Global Constraints

- French UI text with correct typography: non-breaking space (` `, or the `NB` const) before `: ; ! ?` and inside « guillemets »; never a raw ` ` escape inside a JSX attribute literal (wrap it in `{"..."}`).
- Code, comments and commit messages in English; commits labelled `cyber` (`feat(cyber): …`), ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- No answer value (curator password, brick, ZIP password, Eraser IP, session key, shutdown code) in client code or in the repo; `src/app/cyber-escape/_lib/bundle.test.ts` must keep passing. Never run or paste `npm run escape:solutions` output.
- three.js only in `src/app/immersion/`, loaded lazily.
- Accessibility: labels on controls, visible focus, keyboard usable, `prefers-reduced-motion` respected, contrast ≥ 4.5:1; works at 360 px.
- No new dependency. Errors through `logger` / `clientLogger`.
- Every new storage key or cookie declared in `src/app/conforme/_lib/legal.ts` (none planned).
- Definition of done: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` all pass.
- `SESSION_RECAP.md` stays untracked: stage with `git add -A -- . ':!SESSION_RECAP.md'`.

## Review Focus

1. A value reaching the page before it is earned (e.g. the brick number before the web challenge is solved, or anything after the judges' shortcut) — the evidence list must be empty of it. Pinned in Task 2.
2. The walker leaving the room or getting stuck inside an object when spawned or after a fast diagonal against a corner — the player must stay inside and be able to move away. Pinned in Task 5.
3. Opening a view (equipment or decoration) while pointer lock is on — the lock must be released so the panel is usable with the mouse, and Échap closes the panel without leaving the page. Pinned in Task 6 (browser check).
4. A phone at 360 px: joystick, « Utiliser » button and the objective line must not cover each other. Pinned in Task 6 and Task 8 (browser check at 360 px).
5. An old session cookie (made before this change) must still load: the view must build with `evidence: []` and no crash. Pinned in Task 2.

---

### Task 1: Rules — free hints, 1 % penalty, simpler score

**Files:**
- Modify: `src/app/cyber-escape/_lib/game.ts` (`RULES`, `HINTS_PER_CHALLENGE`, `EscapeView.result`)
- Modify: `src/app/cyber-escape/_lib/server/session.ts` (`hintCost` removed, `score`)
- Modify: `src/app/cyber-escape/_components/EquipmentShell.tsx`, `Endings.tsx`, `EscapeRoom.tsx`, `src/app/cyber-escape/page.tsx`, `src/app/cyber-escape/securite/page.tsx` (texts mentioning hint costs, the bonus or −3 %)
- Test: `src/app/cyber-escape/_lib/server/server.test.ts`

**Interfaces:**
- Produces: `RULES = { duration: 2400, wrongPenalty: 1, hintsPerChallenge: 3, challengeBonus: 300, blurBelow: 50, glitchBelow: 20 }`; `HINTS_PER_CHALLENGE = RULES.hintsPerChallenge`; `EscapeView.result: { score: number; remaining: number; seconds: number } | null`; `score(state, now)` returns that shape.

- [ ] **Step 1: Write failing tests** in `server.test.ts`:
  - `"a wrong answer costs 1 % of the meter"`: a started state with `wrong: 2`, `nt: false`, at `t0` → `meter(state, t0) === 98`.
  - `"hints are free and do not change the score"`: two finished states identical except `hints` (`{web:0,…}` vs `{web:3,forensics:3,network:3}`) → equal `score(...).score`.
  - `"the score is the seconds left plus 300 per challenge"`: finished state with `nt: true` → `score(...).score === 900`, `remaining === 0`.
- [ ] **Step 2: Run** `npx vitest run src/app/cyber-escape/_lib/server/server.test.ts` — Expected: the three new tests FAIL.
- [ ] **Step 3: Implement**: change `RULES` as above (remove `hintCosts`, `noHintBonus`); `score` = `remaining + CHALLENGE_IDS.length * RULES.challengeBonus`; the hint route keeps its 3-per-challenge cap via `HINTS_PER_CHALLENGE`. Update every text that mentions costs or the bonus: `EquipmentShell` heading becomes « Indices — gratuits, du plus vague au plus précis », button « Indice {n} sur 3 »; `Endings` drops hint cost and bonus lines (shows « {remaining} secondes restantes + 900 points pour les trois défis »); rules line in `EscapeRoom` says « −1 % par erreur ». Fix existing tests that asserted old values.
- [ ] **Step 4: Run** `npx vitest run src/app/cyber-escape` and `npm run typecheck` — Expected: PASS.
- [ ] **Step 5: Commit** `feat(cyber): free hints, 1 % per mistake, simpler score`.

### Task 2: Evidence earned in play, sent by the server

**Files:**
- Modify: `src/app/cyber-escape/_lib/game.ts` (types, `EMPTY_VIEW.evidence`)
- Modify: `src/app/cyber-escape/_lib/server/session.ts` (`earnedEvidence`, `toView`)
- Modify: callers of `toView`: `src/app/api/cyber-escape/session/route.ts:14`, `src/app/api/cyber-escape/firewall/route.ts:24`, `src/app/cyber-escape/_lib/server/http.ts:82`, tests
- Test: `src/app/cyber-escape/_lib/server/server.test.ts`

**Interfaces:**
- Produces (game.ts, client-safe): `type EvidenceId = "login" | "password" | "brick" | "usb" | "ip" | "sessionKey" | "code"`; `type Evidence = { id: EvidenceId; label: string; value: string }`; `EscapeView.evidence: Evidence[]`; `EMPTY_VIEW.evidence = []`.
- Produces (session.ts): `earnedEvidence(state: State, puzzle: Puzzle): Evidence[]`; `toView(state: State, now: number, puzzle: Puzzle): EscapeView`.
- Labels (exact): login « Identifiant de la conservatrice », password « Mot de passe de la conservatrice », brick « Brique qui cache la clé », usb « Clé USB » (value `EVIDENCE_LABEL`), ip « Adresse de L’Effaceur », sessionKey « Clé de session de L’Effaceur », code « Code d’arrêt d’urgence ».

- [ ] **Step 1: Write failing tests**:
  - `"no evidence before anything is solved"` → `earnedEvidence(freshState(), P)` equals `[]`.
  - `"the web challenge earns the login, the password and the brick"` → ids `["login","password","brick"]`, values from `P` (`String(P.brick)`).
  - `"each step adds its evidence in order"`: stage `{web,gate,forensics,network:true}` → ids `["login","password","brick","usb","ip","sessionKey","code"]`.
  - `"the judges' shortcut earns nothing"`: `jury(P, T0).state` → `earnedEvidence(...)` equals `[]`.
  - `"an old cookie without evidence still builds a view"`: `toView(freshState(), T0, P).evidence` equals `[]`.
- [ ] **Step 2: Run** the test file — Expected: FAIL (`earnedEvidence` not defined).
- [ ] **Step 3: Implement** `earnedEvidence`: return `[]` when `state.jury`; otherwise push per stage flag (`web` → login, password, brick; `gate` → usb; `forensics` → ip, sessionKey; `network` → code). `toView` gains the `puzzle` parameter and sets `evidence`. Each caller already holds `g.puzzle` (`http.ts:35`).
- [ ] **Step 4: Run** `npx vitest run src/app/cyber-escape` (including `bundle.test.ts`) and `npm run typecheck` — Expected: PASS.
- [ ] **Step 5: Commit** `feat(cyber): evidence the player earned, sent by the server`.

### Task 3: Plainer clues and better hints

**Files:**
- Modify: `src/app/cyber-escape/_lib/server/hints.ts` (all nine texts)
- Modify: `src/app/cyber-escape/_lib/server/evidence.ts:45` (the exiftool description)
- Modify: `src/app/cyber-escape/_lib/server/terminal.ts` (`HELP` gains an « Exemples » block; unknown-command and wrong-password messages say what to try next)
- Modify: `src/app/cyber-escape/_components/ForensicStation.tsx` (a « Commandes utiles » card beside the terminal: `lsblk`, `mount -o ro /dev/sdb1 /mnt/usb`, `ls /mnt/usb`, `exiftool /mnt/usb/photo.png`, `binwalk -e /mnt/usb/photo.png`, `unzip -P <mot de passe> <fichier.zip>`, `cat <fichier>`; each button copies the command into the input, never runs it)
- Test: `src/app/cyber-escape/_lib/server/server.test.ts`

**Interfaces:**
- Consumes: nothing new. Produces: same `hintTexts()` shape (3 strings per challenge).
- Exact description text: `Archive scellée. Clé : le mot de passe de c.verdier, écrit à l’envers (comme lu dans un miroir).` (NBSP before `:`).
- Hint levels: 1 = where to look; 2 = what to do; 3 = every step, without any value. Forensics hint 3 must contain `unzip -P` and explain « -P suivi du mot de passe ».

- [ ] **Step 1: Write failing tests**: `"exiftool tells plainly that the key is the password backwards"` → terminal `exiftool /mnt/usb/photo.png` output contains `écrit à l’envers`; `"no hint contains an answer value"` → for a key, none of the nine hints contains `P.curatorPassword`, `P.zipPassword`, `String(P.brick)` as a whole word, `P.eraserIp`, `P.sessionKey`, `P.shutdownCode`; `"the last forensics hint explains -P"` → contains `-P`.
- [ ] **Step 2: Run** — Expected: the first and third FAIL.
- [ ] **Step 3: Implement** the texts and the card. Rebuild evidence with `npm run build` locally later (prebuild regenerates `.escape/`).
- [ ] **Step 4: Run** `npx vitest run src/app/cyber-escape` — Expected: PASS.
- [ ] **Step 5: Commit** `feat(cyber): plainer clues and step-by-step hints`.

### Task 4: Objective line and evidence panel (components)

**Files:**
- Modify: `src/app/cyber-escape/_lib/game.ts` (`objective`)
- Create: `src/app/cyber-escape/_components/Guide.tsx` (`Objective`, `EvidenceList`)
- Modify: `src/app/cyber-escape/_components/EscapeRoom.tsx` (header: objective line under the meter; « Preuves trouvées » toggle opening `EvidenceList`)
- Modify: `src/app/immersion/_components/CyberPanel.tsx` (objective at the top, `EvidenceList` collapsible)
- Test: `src/app/cyber-escape/_lib/game.test.ts` (create if absent)

**Interfaces:**
- Produces: `objective(stage: Stage, evidence: readonly Evidence[]): string`; `<Objective view={EscapeView} />`; `<EvidenceList evidence={Evidence[]} />` (a `<dl>`, values in `<code>`, empty state « Rien pour l’instant : vos découvertes s’afficheront ici. »).
- Exact sentences per `nextStep(stage)`: web « Trouvez le mot de passe de la conservatrice sur le portail des Archives (poste SOC-01). » · wall « Cassez la brique n° {brick} du mur pour récupérer la clé USB. » (without brick evidence: « Cassez la brique indiquée par le panneau d’administration. ») · forensics « Analysez la clé USB dans le terminal de la station forensic-01. » · network « Bloquez l’adresse de L’Effaceur au pare-feu fw-zt-01. » · door « Tapez le code d’arrêt sur le clavier de la porte de sortie. » · `stage.exit` « Mission accomplie : le onzième souvenir est sauvé. ».

- [ ] **Step 1: Write failing tests**: one per sentence above, including the brick-less wall case; `"every objective uses non-breaking spaces before colons"`.
- [ ] **Step 2: Run** `npx vitest run src/app/cyber-escape/_lib/game.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** `objective` and the components; the objective line is `role="status"` `aria-live="polite"`.
- [ ] **Step 4: Run** tests + typecheck — Expected: PASS.
- [ ] **Step 5: Commit** `feat(cyber): objective line and « Preuves trouvées »`.

### Task 5: The shared room builder and the walker (no renderer)

**Files:**
- Create: `src/app/cyber-escape/_lib/decor.ts` (client-safe decoration data)
- Create: `src/app/immersion/_three/soc-room.ts` (content moved from `security-room.ts`, scaled to 20 × 14 m)
- Create: `src/app/immersion/_three/walker.ts`
- Modify: `src/app/immersion/_lib/cyber.ts` (lock ids: `CyberLock = EquipmentId | \`decor-${DecorId}\``, `isCyberLock`)
- Test: `src/app/immersion/_three/soc-room.test.ts`, `src/app/immersion/_three/walker.test.ts`, `src/app/cyber-escape/_lib/decor.test.ts`

**Interfaces:**
- `decor.ts`: `type DecorId = "cctv" | "whiteboard" | "clock" | "shelves" | "coffee" | "ups" | "switch" | "cables" | "poster-passwords" | "poster-phishing" | "poster-updates" | "balcony"`; `DECOR: Record<DecorId, { name: string; verb: string; title: string; text: string; museumOnly?: true }>` (`balcony` is `museumOnly`). Texts: story or a general tip, one to three sentences, never a value.
- `soc-room.ts`: `SOC = { w: 20, d: 14, h: 3.6 }`; room entered at z = 0, running to z = −14, x from −10 to 10.
  `buildSocRoom(group: THREE.Group, options: { reduced: boolean; museum: boolean }): SocRoom` with
  `SocRoom = { colliders: Box[]; interactables: THREE.Object3D[]; subjects: QuestSubject[]; spawn: { x: number; z: number; yaw: number }; setState(s: SecurityRoomState): void; tick(time: number, dt: number): void }`, `Box = { x0: number; x1: number; z0: number; z1: number }`.
  Each interactable has `userData.target = { kind: "verrou", lock: CyberLock, name, verb }`; each lock has a subject `verrou:<lock>`. `museum: false` omits the `balcony` decor.
  `SecurityRoomState` moves here from `security-room.ts` (re-exported there).
- `walker.ts` (pure, no DOM): `type Walker = { x: number; z: number; yaw: number; pitch: number }`; `stepWalker(w: Walker, input: { forward: number; strafe: number; turn: number; look: number }, dt: number, colliders: readonly Box[], bounds: Box, radius = 0.3): Walker` — speed `WALK` from `motion.ts`, pitch clamped to ±0.6, slides along boxes (resolve x then z).

- [ ] **Step 1: Write failing tests**:
  - soc-room: `"every equipment and decoration can be used"` → for `museum: true`, the set of `userData.target.lock` equals the 5 equipment ids plus the 12 `decor-*` ids, and each has a subject; `museum: false` → no `decor-balcony`. `"the spawn is inside the room and in no collider"`. `"colliders stay inside the walls"`.
  - walker: `"walks forward at walking speed"` (1 s, forward 1, no colliders → moved `WALK` m); `"never leaves the room"` (600 steps diagonally into a corner → inside `bounds` minus radius); `"slides along a box instead of sticking"` (moving diagonally into a box face keeps the tangential motion); `"can walk away after touching a box"`.
  - decor: every entry has non-empty `title`/`text`, NBSP before `: ; ! ?`, and no digit run of 6 (no code-like value).
- [ ] **Step 2: Run** `npx vitest run src/app/immersion/_three/soc-room.test.ts src/app/immersion/_three/walker.test.ts src/app/cyber-escape/_lib/decor.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement**: move the scene content of `security-room.ts` (shell, lights, equipment, CCTV wall, clock, whiteboard, cables, alarm, `update` logic) into `buildSocRoom`, positions scaled to the new size with walking space between equipment; add archive shelves (west wall), coffee corner, three posters, UPS and switch as separate pickable objects. The next equipment's status light is the brightest (from `states`).
- [ ] **Step 4: Run** the tests — Expected: PASS.
- [ ] **Step 5: Commit** `feat(cyber): one bigger security room, with every object usable`.

### Task 6: The game's page — walk in the room

**Files:**
- Modify: `src/app/immersion/_three/security-room.ts` (now a host: renderer, camera, `buildSocRoom`, `stepWalker`, input)
- Modify: `src/app/immersion/_components/SecurityRoom3D.tsx` (prompt, joystick on touch, decor card)
- Create: `src/app/cyber-escape/_components/DecorCard.tsx` (title, text, « Fermer », Échap closes; used here and in Task 7)

**Interfaces:**
- Consumes: `buildSocRoom`, `stepWalker`, `DECOR`, `CyberLock`.
- Produces: `createSecurityRoom(canvas, { reduced, onPick: (lock: CyberLock) => void, onAim: (lock: CyberLock | null) => void })`; `SecurityRoom` adds `move(input: { forward: number; strafe: number }): void` (joystick) and `use(): void`.
- Controls: arrows / WASD move (arrows left/right turn when not pointer-locked); mouse drag looks; click into the room requests pointer lock on desktop (fine pointer only); E / Enter / click uses the aimed object (ray from the screen centre, reach 3 m); pointer lock is released before `onPick`. Touch: joystick bottom-left, drag elsewhere to look, « Utiliser » button bottom-right when aiming. Prompt at the bottom centre: « E — {verb} : {name} » (NBSP). Keys 1–5 and the equipment buttons keep working.
- `SecurityRoom3D`: `onPick` with an equipment id → existing `onOpen(id)`; with `decor-*` → shows `DecorCard`.

- [ ] **Step 1: Implement** the host and component (rendering is checked in the browser; walker and room are tested in Task 5).
- [ ] **Step 2: Run** `npm run typecheck && npm run lint` — Expected: PASS.
- [ ] **Step 3: Browser check** on `http://localhost:3000/salles/cyber-escape` (dev server `musee-dev`, tab-7): walk to SOC-01 with WASD and open it with E; open the whiteboard decor and close it with Échap; at 360 px wide (`resize_window` mobile) the joystick, « Utiliser » and the objective line don't overlap; no console errors. Reset the viewport to desktop after.
- [ ] **Step 4: Commit** `feat(cyber): walk in the security room on the game's page`.

### Task 7: The museum — the same room behind the balcony door

**Files:**
- Modify: `src/app/immersion/_three/gallery-rooms.ts` (`archives()` builds with `buildSocRoom(group, { reduced, museum: true })`; the room's shell, doorway, exit trigger and colliders use `SOC` instead of `W`/`D` for this room only)
- Delete: `src/app/immersion/_three/cyber-room.ts`
- Modify: `src/app/immersion/_three/world.ts` (`Area.cyber?: SocRoom`)
- Modify: `src/app/immersion/_three/engine.ts` (API `leave(): void` — the same travel as an `exit` target to the rotunda, ending on the balcony)
- Modify: `src/app/immersion/_components/CyberPanel.tsx` (`lock` may be `decor-*`: shows `DecorCard`; for `decor-balcony` adds « Retourner au balcon » calling `api.leave()` through a new `onLeaveRoom` prop)
- Modify: `src/app/immersion/_components/Immersion.tsx` (pass `onLeaveRoom`)
- Test: `src/app/immersion/_three/gallery-plan.test.ts` or a new `gallery-rooms.test.ts`

**Interfaces:**
- Consumes: `buildSocRoom`, `SocRoom`, `DecorCard`, `isCyberLock`.
- Produces: `MuseumApi.leave(): void`.

- [ ] **Step 1: Write failing test** `"the security room is 20 by 14 and the other side rooms keep their size"` (from the built areas' floor/colliders extents).
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement** as above; walking through the doorway still leaves at once.
- [ ] **Step 4: Run** `npx vitest run src/app/immersion` + typecheck — Expected: PASS.
- [ ] **Step 5: Browser check** on `http://localhost:3000/immersion`: climb to the balcony, enter « Cyber Escape Challenge », walk to the server rack and open it, open the CCTV decor, use the balcony exit's « Retourner au balcon », and walk out through the doorway. No console errors.
- [ ] **Step 6: Commit** `feat(cyber): the walkable security room in the 3D museum`.

### Task 8: Docs, full checks, browser run-through, PR

**Files:**
- Modify: `docs/CYBER_ESCAPE_SPEC.md`, `src/app/cyber-escape/README.md`, `src/app/immersion/README.md`, `docs/MUSEUM_SPEC.md` (room size, walking, decor, rules), `src/app/jury/cyber-escape/guide.ts` (rules/score lines, the clue's new wording)

- [ ] **Step 1: Update docs**; `grep -rn "hintCosts\|noHintBonus\|−3\|cyber-room" src docs` returns nothing stale.
- [ ] **Step 2: Run** `npm run typecheck && npm run lint && npm test && npm run build` — Expected: all PASS.
- [ ] **Step 3: Browser run-through** on the game's page in dev: play the whole mission (objective line changes at each step; evidence panel fills only as earned; hints free), then at 360 px.
- [ ] **Step 4: Commit, push, open PR** `feat(cyber): walkable security room, easier challenges` with shared files listed (`src/app/immersion/_three/engine.ts`, `world.ts`, `gallery-rooms.ts`, `Immersion.tsx`, docs). Do not merge.
