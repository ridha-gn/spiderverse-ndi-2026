# Cyber Escape — one walkable security room, easier challenges

Date: 4 December 2026 · Challenge: Cyber Escape (`cyber`) · Status: approved by the team lead (4 December)

## Why

Today the Cyber Escape room exists twice, and neither is what we want:

- **In the walkable 3D museum** (behind the balcony door, area `galerie-archives`, built by
  `src/app/immersion/_three/cyber-room.ts` inside `gallery-rooms.ts`): a small 7.2 × 8 m room with archive
  shelves and simple objects. It was left behind when the game was rebuilt (PR #26). This was a mistake.
- **On the game's page** (`/salles/cyber-escape`, `cyber-escape.…/mission`, built by
  `src/app/immersion/_three/security-room.ts` + `_components/SecurityRoom3D.tsx`): the 14 × 10 m security
  operations room the team likes, but the player stands still and can only turn the head (drag / arrows).

The team lead also found the challenges hard to follow (the « lu dans un miroir » clue in particular) and wants
them **easier and clearer, with good hints**.

## Goals

1. **One room**, the security operations room, **bigger** (about 20 × 14 m), used in both places: behind the
   museum's balcony door and on the game's page.
2. **Walk freely** in it in both places, like in the museum: arrows / WASD, drag (or mouse) to look, a joystick on
   touch screens; **E**, Enter or a click/tap on what you look at to use it.
3. **Every object can be used, decoration included.** The five equipments open the game's views as today; every
   decoration object gives a close-up and a short French text (story or a general security tip).
4. **Easier and clearer challenges**, with good hints, **all free**.

## Non-goals

- No new challenge, no change to the three challenges' substance or lessons (Web, Forensics, Network).
- No change to how answers are made and checked: derived from the key on the server, checked in route handlers,
  never in client code; signed session cookie; rate limits.
- No change to the other museum rooms (casino, Mur de l'Oubli).

## Anti-goals (a failure even if it works)

- An answer value (password, brick, IP, session key, shutdown code) ends up in client code or in the public repo.
- The game's page becomes slow or heavy on a phone (it must not load the whole museum).
- Keyboard-only or text-mode players lose access: the equipment buttons, keys 1–5 and the text-only room stay.

## Approaches considered

| | Approach | Trade-off | Decision |
|---|---|---|---|
| **A** | One shared room builder; the museum uses it with its own walking engine; the game's page gets a light walking controller of its own | Most work; the museum's side rooms share one size today, so this room needs its own | **Chosen** by the team lead |
| B | The game's page opens the whole 3D museum, standing in the room | One engine, but the page loads the whole museum and the game's HUD must be rewired into it | Rejected |
| C | Only the game's page becomes walkable; the museum door links to it | Least work, but the room leaves the museum — the opposite of the request | Rejected |

## Design

### 1. The room (shared)

- A new module `src/app/immersion/_three/soc-room.ts` builds the room's content into a `THREE.Group`, from the
  current `security-room.ts` scene, scaled up to about **20 × 14 m**, 3.6 m high, with room to walk between the
  equipments. It returns: the group, **colliders** (axis-aligned boxes, the format `world.ts` already uses), the
  **interactables** (each with an id, a kind `equipment` or `decor`, and a camera point for the close-up), a
  `setState({ meter, elapsed, stage, states })` that updates lights, CCTV fade, clock, alarm, brick, door, and
  `tick(time, dt)`.
- Everything in today's room stays (CCTV wall, SOC-01 desk with monitors, numbered brick wall, forensic-01 laptop
  and dock, 19" rack with switch, patch panel, servers, UPS, firewall fw-zt-01, exit door with keypad, clock synced
  to the game from 02:14:00, whiteboard with `INC-20461203-0214`, floor cables, red alarm under 20 %). Added for
  the bigger space: an archive shelving corner (ties the room to « les Archives »), a coffee corner, posters.
- three.js stays lazy-loaded and inside `src/app/immersion/`.

### 2. In the museum

- `galerie-archives` uses `soc-room.ts` instead of `cyber-room.ts` (removed). The room gets **its own size**
  (the other two side rooms keep 7.2 × 8). Each side room is its own `Area`, so a bigger room overlaps nothing.
- Entry from the balcony door as today; the room's exit door back to the balcony stays (the game's exit door is a
  separate object inside the room).
- Using an equipment works as today (`CyberPanel`): the camera goes close and the equipment's view opens.

### 3. On the game's page

- `SecurityRoom3D` keeps its props, but the room becomes walkable with a small first-person controller of its own
  (new `src/app/immersion/_three/walker.ts`): eye height 1.65 m, `WALK` speed from `motion.ts`, collisions with
  the room's colliders, drag/mouse to look (pointer lock on desktop when the player clicks into the room), arrows /
  WASD to move, a joystick on touch screens (same look as the museum's), E / Enter / click / tap to use what is
  under the centre of the view, a « E — Utiliser : <nom> » prompt.
- Spawn near the entrance, facing SOC-01. Keys 1–5 and the equipment buttons under the view keep opening the
  equipments directly; the text-only room is unchanged.

### 4. Decoration objects

Each one, when used, moves the camera close and shows a short panel (title + one to three French sentences, a
« Fermer » button, Échap closes). Texts tell the story or give a general security tip; **never an answer**.
First list (the builder may add a few): CCTV wall, whiteboard (incident ticket and timeline), wall clock, archive
shelves, coffee machine, UPS (battery level), network switch (blinking ports), floor cables, three posters
(passwords, phishing, updates), the room's own exit to the balcony (museum only).
The texts live in one client-safe file, `src/app/cyber-escape/_lib/decor.ts`.

### 5. Easier, clearer challenges

1. **« Objectif » line, always on screen** in the HUD: one plain sentence for the current step, from the stage
   (e.g. « Trouvez le mot de passe de la conservatrice sur le portail des Archives », « Cassez la brique n° … »,
   « Analysez la clé USB dans le terminal de forensic-01 », « Bloquez l'adresse de L'Effaceur au pare-feu »,
   « Tapez le code d'arrêt sur le clavier de la porte »). In the 3D room the next equipment's status light is the
   brightest.
2. **« Preuves trouvées » panel**: each value the player has earned, **sent by the server only once earned**:
   after the Web challenge, the curator's login and password and the brick number; after the wall, the USB key;
   after Forensics, The Eraser's IP and session key; after Network, the shutdown code. Values come from the
   session view (`session.ts`), never from client code, so `bundle.test.ts` still holds.
3. **Plainer clues**, story kept: the exiftool description becomes « Clé : le mot de passe de c.verdier, écrit à
   l'envers (comme lu dans un miroir). » The terminal gets `help` (the allowed commands, each with an example) and
   a « Commandes utiles » card beside it. Error messages say what to try next.
4. **Better hints, all free**: three per challenge, sent by the server when asked, as today. Level 1 says where to
   look, level 2 what to do, level 3 the full steps without the value. `unzip -P` is explained.
5. **Softer meter**: a wrong answer costs **1 %** instead of 3 %. 40 minutes unchanged.
6. **Score**: hints cost nothing; the « without a hint » bonus goes, since hints are free (see §6.4). The jury guide, the `/securite` page, the README and the spec are updated to match.

### 6. Decisions settled after the builder check (designer's calls)

1. **Both places get the aids.** On the game's page the « Objectif » line and « Preuves trouvées » sit in the
   `EscapeRoom.tsx` HUD (3D and text modes). In the museum they sit at the top of `CyberPanel.tsx` (the objective
   line always; the evidence as a collapsible list), sized for 360 px; no other museum overlay changes.
2. **Judges' shortcut:** a value enters « Preuves trouvées » only when the player earns it in play. Steps opened by
   the shortcut add nothing, so the shutdown code is still read in the firewall's « Journaux », as the jury guide says.
3. **Museum exit to the balcony:** walking through the doorway still leaves at once. Using (E / click) the exit
   shows its short text with a « Retourner au balcon » button.
4. **Score:** only a finished run has a score, as today. Score = seconds left at the exit door (0 without the timer)
   + 900 for the three challenges. Hints never change it. Docs say it this way.

## Constraints

French UI with correct typography (non-breaking space before : ; ! ?, « guillemets »); accessibility (labels,
focus, keyboard, `prefers-reduced-motion`, contrast); works at 360 px; no new dependency; no answer in client
code or in the repo; errors through `logger` / `clientLogger`; definition of done = typecheck + lint + test + build.
One branch and PR, commits labelled `cyber`; shared files changed are listed in the PR.

## Left to the builder

Exact layout and sizes inside the room, decor models, texts' wording, the walker's tuning, and test coverage
(at least: colliders keep the player inside, every interactable has a text or a view, the objective line covers
every stage, the evidence panel never shows a value before it is earned, score and penalty rules).
