# Spec — National subject: the museum (`src/app/(app)/`)

> Status: **draft written before the Night.** Everything here must be re-checked against the
> official subject text and rules on Thursday at 16:39. Open questions are listed in §11.
> Paste the official subject text here on Thursday (word for word, PROMPTS.md rule 7): «…»

## 1. The subject, in short

The 20th edition offers three subjects: one new, two from past editions. Each team picks one.

| Subject | Ask | Our decision |
|---|---|---|
| **2026 (new)** | After a short trip to 2046, create « votre musée des réussites de l'Humanité »: the inventions, discoveries, innovations and human adventures of 2006–2046, as rooms, guided visits or collections. Open to everyone, accessible to as many people as possible, made to pass on and inspire. The memories of the future are fading: time is short. | **Chosen** |
| 2018 (Stéphane Lévin) | A web "cockpit" assisting a lone explorer in extreme conditions: live data and alerts, check-lists, automatic vigilance check. | Tribute room only (§4) |
| 2020 (Surfrider) | An app that follows surfers' sessions and reports exposure and pollution data to the association. | Tribute room only (§4) |

Why the museum: it is the general-public, educational, accessible web app this repo was prepared
for; it needs no accounts or personal data (safe for months of judging); its content work
splits across the whole team; and it gives the logs challenge real components to watch.

## 2. Concept

**Working name:** « Le Musée qui s'efface » (to confirm, §11).

**One sentence:** the visitor walks through themed rooms of real successes (2006–2026) and saves
fading « souvenirs du futur » (2027–2046) by showing they understood what made each success possible.

**What the visitor learns:** that progress is built by people, step by step, and that the future
on display is a consequence of things already under way today.

**Tone:** positive, simple, reassuring, never guilt-tripping (CLAUDE.md §7). The museum
celebrates; it does not lecture.

## 3. The non-negotiable content rule: real vs imagined

The subject mixes history (2006–2026) with a future nobody can source (2027–2046). CLAUDE.md §4.2
forbids invented facts, so the museum must make the difference visible everywhere.

| | Real exhibit | Souvenir du futur |
|---|---|---|
| Period | 2006 → 2026 | 2027 → 2046 |
| Label shown | « Fait réel » + source (title + link) | « Souvenir du futur — imaginé » |
| Source | Required, from `src/content/sources.ts` | The *real* seed it grows from (research under way today), with its source |
| Wording | Past tense, checked figures only | Conditional or clearly narrative; no fake statistics, no fake quotes, no real person's name attached to an invented act |

- The two kinds must differ by **text label and icon**, not by colour or blur alone.
- A future exhibit never ships without its real seed. If nobody finds one, cut the exhibit.
- Any doubt on a real fact: write `TODO(source)` and tell a human. Nothing with `TODO(source)`
  may be visible to users at 07:00.

## 4. Rooms

Ship **three rooms that work end to end** before starting a fourth.

| Order | Room (French name) | Theme |
|---|---|---|
| 1 | Salle Santé | Medicine, vaccines, care |
| 2 | Salle Planète | Climate, energy, nature |
| 3 | Salle Numérique | Internet, open knowledge, tools for everyone |
| 4 | Salle Espace | Exploration and astronomy |
| 5 | Salle Société | Education, rights, solidarity, human adventures |
| Bonus | Salle Exploration extrême | Tribute to the 2018 subject (life in extreme conditions) |
| Bonus | Salle Océan | Tribute to the 2020 subject (water quality, ocean protection) |

Per room: **5 real exhibits + 2 souvenirs du futur**. The two bonus rooms are small (2–3 exhibits)
and exist only if the first three rooms are done and polished.

## 5. Visitor flow

1. **Entrance** (`/`): the story in three short lines (back from 2046, memories fading), one
   button « Commencer la visite », a secondary link « Visite libre ».
2. **Guided visit** (default, about 5 minutes): rooms in order, one exhibit at a time.
3. **Exhibit**: title, year, a short label (« cartel », 40–60 words), « En savoir plus » (the
   longer story), the source link.
4. **Saving a souvenir**: each souvenir du futur appears faded. To restore it, the visitor
   answers one question about a real exhibit of the same room. Right answer: the souvenir comes
   back, with one line explaining the link between the real success and the imagined future.
   Wrong answer: an encouraging hint, the right exhibit is pointed out, and they can try again.
5. **Free visit**: a plan of the museum; any room in any order; same exhibits and questions.
6. **Exit** (« Votre billet »): rooms visited, souvenirs saved (e.g. « 4 souvenirs sauvés sur 6 »),
   the full list of sources, « Rejouer », and a shareable link. The link carries only the
   visit summary (which souvenirs were saved): no name, no account, no personal data.

"Time is short" is told by the story and the fading visuals. **There is no countdown that can
make a visitor fail**: timed pressure excludes slower readers and assistive-technology users.
(The timed mechanic lives in the logs scenario, for the challenge jury only.)

## 6. Content model

One data file, typed, reviewed by humans. Shape to implement on Thursday (illustrative):

```ts
type Room = "sante" | "planete" | "numerique" | "espace" | "societe" | "exploration" | "ocean";

type Exhibit = {
  id: string;               // "sante-01"
  room: Room;
  kind: "reel" | "futur";
  year: number;             // 2006–2026 for "reel", 2027–2046 for "futur"
  title: string;            // French, shown to visitors
  cartel: string;           // 40–60 words
  story?: string;           // « En savoir plus », 120 words max
  alt: string;              // text alternative for the illustration
  source: { title: string; url: string }; // "reel": the fact; "futur": the real seed
  checkedBy: string;        // teammate who verified the source (not shown to visitors)
};

type Question = {
  id: string;
  room: Room;
  restores: string;         // id of the "futur" exhibit it brings back
  about: string;            // id of the "reel" exhibit it is about
  prompt: string;
  options: { label: string; correct: boolean; feedback: string }[];
};
```

Exhibits live with the sources in `src/content/` so the fact-check prompt (PROMPTS.md §6) can
list every claim in one place.

## 7. Content work for the team

Content is the main workload, and it is human work: Claude Code builds the rooms, people choose
and verify the exhibits.

- One **room owner** per room; a **second person checks** every source (`checkedBy`).
- Prefer primary or institutional sources (research bodies, UN agencies, space agencies,
  published papers, official statistics) over news summaries. Sources in French when a good one exists.
- Write the cartel only after the source is open in front of you.
- Images: only our own drawings or free-licence assets, credited in `CREDITS.md`. Simple
  consistent illustrations beat photos we cannot credit.

**Leads to research (not facts yet — every one needs a source before it ships):**

| Room | Leads |
|---|---|
| Santé | mRNA vaccines · gene editing · malaria vaccine · HIV prevention and treatment progress · low-cost diagnostics |
| Planète | falling cost of solar power · the Paris climate agreement · ozone layer recovery · electric transport · species brought back from the brink |
| Numérique | the smartphone for everyone · open collaborative knowledge · mobile money · open-source software · accessibility tools (screen readers, live captions) |
| Espace | reusable rockets · first image of a black hole · gravitational waves · exoplanet discoveries · new space telescopes |
| Société | progress in school enrolment · citizen science · community-built solutions (fablabs, repair cafés) · the Nuit de l'Info itself, 20 editions |

All marked `TODO(source)` until a teammate has verified them.

## 8. Accessibility (the subject asks for it by name)

Everything in CLAUDE.md §4.3–4.4, plus:

- Every exhibit is fully usable as text: the illustration is a bonus, never the only carrier.
- "Faded" souvenirs stay readable by screen readers, announced as « souvenir à sauver ».
- Questions: real radio buttons, feedback announced (`role="status"`), no time limit.
- Plain French: short sentences, no jargon without a one-line explanation.
- Works at 360 px, keyboard only, with reduced motion, and without images loading.
- Do not display an « RGAA » or « accessible » claim on the Jury Hub until the audit
  (PROMPTS.md §6) has been run on the finished museum.

## 9. Link with the logs challenge

The museum is what the logging system watches. On Thursday:

- Component names for `logger`: `Musée · Entrée`, `Musée · Salle`, `Musée · Souvenirs`,
  `Musée · Billet`, `API /expositions`.
- Wrap new route handlers with `withLogging("API /…", handler)`; add `data-track="…"` to the
  main buttons so the user path appears in incident diagnoses; send `trackingHeaders()` with
  fetch calls to our own API.
- Rename the stand-in components of the jury scenario (`QuizEngine`, `Carte interactive`,
  `API /scores`…) in `src/app/admin/logs/_lib/scenario-data.ts` to the museum's real ones, and
  re-run `npm test` (the scenario consistency tests will catch a mismatch).
- Update the Jury Hub's « Tester en 30 secondes » steps with the museum's exact button labels.

## 10. Build order and "done when"

1. Content file with one complete room (5 real + 2 futur + 2 questions), sources verified.
2. Entrance, room page, exhibit view, real/imagined labels.
3. Saving a souvenir (question, feedback, restore).
4. Exit page with sources and shareable link.
5. Rooms 2 and 3. Then free visit and the museum plan.
6. Bonus rooms, illustrations, polish.

**Done when:**
- A visitor who has never seen the site completes the guided visit on a 360 px phone, with the
  keyboard alone, and can tell at every moment what is real and what is imagined.
- Every real exhibit shows a working source link; no `TODO(source)` is visible.
- `npm run typecheck`, `npm run lint`, `npm test` and `npm run build` pass.
- Checkpoint 01:00 (PLAN.md): three rooms work end to end, or everyone stays on the museum.

**Out of scope:** accounts, visitor-written content, comments, runtime LLM calls, anything that
needs moderation during the months of judging. (3D: see §13.)

## 11. Open questions (answer before or at 16:39 Thursday)

1. ~~Rules for the three subjects~~ **Answered (team lead, 1 Dec):** teams pick **one** subject.
   Ours is the 2026 museum; the two tribute rooms stay optional bonuses.
2. Who judges the 2026 subject (the sheet names no sponsor)?
3. Museum name: keep « Le Musée qui s'efface »?
4. Tutoiement or vouvoiement for visitors (the admin and hub use vous).
5. Room owners and who double-checks sources.
6. Illustration style and who draws.

## 12. Ready-to-paste prompt for Thursday

```
Read CLAUDE.md and docs/MUSEUM_SPEC.md. Build step «N» of §10 in src/app/(app)/.
Content: use only src/content/ (exhibits and sources already verified by the team).
Requirements: French copy, mobile first, keyboard accessible, real vs imagined labels
exactly as in §3, no time limit, every caught error through logger with the component
names of §9. Plan first. Done when I can do «flow» on a 360 px screen and all four
checks pass.
```

## 13. Immersive visit in 3D (`src/app/immersion/`, prototype)

A second way to visit the same museum: a first-person 3D world. It never replaces the classic
visit, which stays the accessible version (screen readers, weak phones, reduced motion).

- **Engine:** Three.js, used directly (no React wrapper), loaded only when the visitor starts
  the immersive visit. Geometry, models, textures and sounds are generated in code. Sixteen exhibits
  then swap one part for a real, freely licensed asset (NASA, ESA, EHT, NIH 3D, AlphaFold DB,
  Smithsonian, Poly Haven) from
  `public/models/`; the code-built model shows first and stays if the file fails. Audit of every
  model, what is real, licences and the next batches: `docs/ASSETS_3D.md`, credits in `CREDITS.md`.
- **Files:** `_three/plan.ts` (the floor plan as numbers: sizes, doors, where each case stands, the
  podium and where one may walk on it; shared by the building, the miniature and the tests),
  `_three/world.ts` (rotunda, five themed rooms, colliders, doorways), `_three/themes.ts` (room colours),
  `_three/podium.ts` (platform, stairs, balustrade, lamps), `_three/portal.ts` (the great ring),
  `_three/miniature.ts` (the miniature museum shown by the portal),
  `_three/kit.ts` (modelling helpers), `_three/models/<room>.ts` (one detailed model per exhibit),
  `_three/objects.ts` (registry: exhibit id to model; a test checks it matches the content),
  `_three/assets.ts` (loads the real models and maps, fits them into the code-built model's place),
  `credits.ts` (the credit line shown in the panel for each real asset),
  `_three/textures.ts` (labels, signs and surface textures drawn on canvas),
  `_three/soundscape.ts` (the sound design as data: floor of each room, its atmosphere, the sound of
  each of the 35 cases; a test checks it matches the content),
  `_three/sound.ts` (the sound engine: everything is synthesised with Web Audio, no audio file),
  `_three/motion.ts` (the rules of the slide and of height: steps, jumping, falling, landing; tested
  without a browser), `_three/dust.ts` (dust of a slide and of a landing),
  `_three/flashlight.ts` (the beam) and `_three/viewmodel.ts` (the hand that holds it),
  `_three/engine.ts` (camera, walking, sprint, slide, jump, floor height, collisions, transitions, picking,
  examination, the camera around the miniature museum),
  `_components/Immersion.tsx` (start screen, prompts, panel, phone controls, immersive mode),
  `_components/Reglages.tsx` (the « Réglages » panel and its saved values).
- **Shared with the classic visit:** the content (`src/content/`), the exhibit and souvenir
  components shown in the panel, and the saved progress (`visit-store`), so the ticket is the same.
- **Style:** dark hall with spotlights on each case; a skylight in the rotunda's dome. Each room
  has its accent colour and its ceiling (stars, cells, canopy, circuits, lanterns). Real exhibits
  are fully lit; a souvenir du futur is a faint wireframe ghost that turns solid, with its
  spotlight, when the visitor saves it.
- **Controls:** keys by position (WASD / ZQSD) or arrows, either Shift to run, Space to jump, E, Enter
  or click to examine; on phones a joystick, a « Courir » toggle, « Sauter » and « Glisser » buttons,
  drag to look, tap to examine.
- **Mouse look:** one press on the scene captures the mouse (Pointer Lock); Esc releases it, a click
  takes it back. The first movement after the capture is ignored and each movement is capped, so the
  view never jumps. Sensitivity is set in « Réglages ». If the browser refuses the capture twice, the
  visitor is told to hold the button and drag instead.
- **Slide:** Ctrl or C while running (C exists because Ctrl+W closes the tab on QWERTY keyboards).
  It starts only above 4.3 m/s, follows the direction of travel, lowers the camera, kicks up dust,
  loses speed with friction and ends after 1.2 s at most. Walls, columns and cases stop it like they
  stop a walk; a short pause prevents chaining slides. With `prefers-reduced-motion` the camera
  barely drops, does not roll, and there is no dust.
- **Jump:** Space (« Sauter » on phones). Space no longer activates what the visitor looks at: that
  is E or Enter. Take-off at 4.7 m/s under the same gravity as a fall (20 m/s²): the feet rise about
  55 cm and are back in under half a second. Only from the ground, so there is no second jump in the
  air; a press up to 0.12 s before touching the ground starts the next jump on landing. In the air
  the visitor keeps their momentum and steers only a little, there are no footsteps and no head bob,
  and a slide cannot start. Jumping out of a slide ends it and keeps its speed. Every area gives the
  height of its ceiling (lower in the doorways) and the head (1.85 m above the feet) stops there.
  Walls, cases, the balustrade and the sides of the stairs block a jump like a walk: the highest
  jump is lower than the balustrade and the podium. Landing plays a thud that depends on the floor,
  bends the knees (the view sinks 5 to 16 cm and comes back) and raises a ring of dust; with
  `prefers-reduced-motion` there is no knee bend and no dust.
- **Flashlight:** F (« Lampe » on phones) switches it on and off, with a click; there is no battery.
  `_three/flashlight.ts`: one spotlight that leaves the hand (20 cm right of and below the eyes),
  aims where the visitor looks and catches up with the gaze with a slight delay (none with
  `prefers-reduced-motion`). A projected texture gives the round pool its bright heart and soft
  edge. Its strength falls with distance more slowly than real light (exponent 1.15 instead of 2)
  so the pool reads across a room without burning what is one metre away. The dust of the air
  shows where the beam passes: a few hundred points in one small shader, drawn only while the
  light is on. The light only adds: the museum's own lighting does not change. While an exhibit is
  examined it stays lit at a fifth of its power (F still switches it), enough to read a detail
  without washing out the object; it is hidden over the miniature museum. It casts no shadows (cost).
  **Ultraviolet mode:** V switches the same flashlight to ultraviolet light; V again switches it off,
  F goes back to white (and V from white goes straight to ultraviolet). Only one light is ever on.
  The beam is the same spotlight, cross-faded to a faint violet at 14 % of the white power, so it
  never tints the place. It makes the fluorescent marks of the secret quest glow
  (`_three/fluorescence.ts`): their brightness is computed per pixel from where the lens is and
  where it points (inside the cone only, brighter when close and face on, zero elsewhere), so they
  show only where the beam really falls and nothing is shown by the interface. Going from one light
  to the other, the thumb holds the button longer while the wrist turns the head (a selector ring:
  two notches, then the click); the lens glows violet. A quiet electrical hum plays while UV is on.
  Phones have no UV button (not asked for); the « Lampe » button is the white light.
- **Hand:** `_three/viewmodel.ts` shows the visitor's right hand holding the flashlight, at the bottom
  right of the view. It is an extra layer: a small scene drawn after the museum with its own depth
  and a fixed lens (50°), so it never sinks into a wall and does not stretch when the view widens
  for a run. The walking code is untouched; `engine.ts` only tells the hand what the visitor does.
  - The hand is a real rigged model, the WebXR « generic hand » (MIT, `public/models/hand/`, 94 KB).
    Its 25 joints come side by side in the file; the code links them into fingers, then closes each
    phalanx until it touches the handle. The thumb's pose was found by search. The glove material,
    its ribbed cuff, the sleeve and the flashlight (lathe shapes, knurled handle, lens, tail switch)
    are ours.
  - The hold is the one used with a tail-switch flashlight: forearm from below, fist around the
    handle, lens leaving on the little finger's side, thumb on the switch at the tail.
  - F: the hand rises (a light spring, about a third of a second), the thumb pushes the switch,
    and the light and the click come 0.07 s into the push. F again: push, click, light off, then
    the hand goes down. The hand stays up while an exhibit is examined (it is drawn in the part of
    the screen the panel leaves free). Over the miniature museum it is put away and comes back
    afterwards without a click.
  - Motion: it breathes at rest, sways with each step (more when running, where it is carried
    lower and tilted), tilts and rises in a slide, floats in a jump and dips on landing, and trails
    behind the gaze when the visitor turns. The beam leaves the lens and points where the
    flashlight points, so it moves with the hand. With `prefers-reduced-motion` only the rise, the
    push and the lowering remain.
  - If the model does not arrive (or the visitor saves data), the flashlight works without a hand,
    as before.
- **Sound:** every sound is synthesised by the team's code; the start screen and « Réglages » say
  that none is a real recording or a sonification of scientific data. Footsteps follow the speed
  (about two a second walking, three running) and the floor, which is also what the floor looks
  like: marble in the rotunda, metal in Espace and Numérique, stone in Santé, wood in Planète and
  Société. Each area has its own atmosphere, crossfaded at the door, and its own echo. Each case has a
  quiet sound placed in space (HRTF panner), heard within about 4.6 m, clearer during an
  examination and fainter for a souvenir not yet saved. Short cues mark examining, closing, doors,
  a closed door, a saved souvenir and the last souvenir. Levels were set by measuring the output
  (A-weighted, per frequency band, defaults of « Réglages »): atmospheres between −41 and −38 dB,
  footsteps about 13 dB above, a case's sound around −32 dB during an examination, the slide and
  the cues between −28 and −20 dB; nothing reaches full scale.
- **Podium and stairs:** under the oculus, a round marble platform (radius 4 m, 1.32 m high) with a
  balustrade, reached by one flight of eight rises facing the entrance, with lit nosings, side walls,
  brass handrails and two lamp columns. The floor now has a height (`Area.ground`): the visitor's feet
  follow steps up to 30 cm, a taller rise is a wall, a taller drop is a fall with gravity and a
  landing. Walking, running and sliding work on the stairs. The balustrade cannot be crossed.
- **Portal:** at the centre of the platform, a brass ring in a cradle with a whirl of light. Its light
  grows as the visitor comes closer. Within 5 m the hint « E · Explorer le musée » appears. E (or a
  tap, or the « Plan » button, or key M from anywhere) opens it: the ring tips flat, the columns,
  cornice and stairs light up, and the miniature museum rises on the tray in about two seconds.
- **Miniature museum:** built from the same plan as the real building, 34 times smaller: the rotunda
  (columns, dome ribs, podium) and every room at its door's angle, with its colours, its display cases
  where they really stand (a souvenir's light turns gold once saved), a symbol (rocket, DNA, globe,
  chip, people holding a ring) and a name plate. Drag to turn it, wheel or pinch to come closer. A
  click on a room (or its button in the panel, for keyboards and screen readers) selects it: the camera
  moves to it and the panel shows the room's introduction, its counts and the list of its exhibits
  (souvenirs labelled « Souvenir du futur — imaginé »), with « Entrer dans la salle ». Esc, E or M
  closes it.
- **Entrance screen:** one doorway of light, the museum's name, « Entrer dans le musée », « Aide et
  commandes » and « Préférer la visite classique ». The instructions that used to fill this screen are
  in `_components/Aide.tsx`, also opened from « Réglages »; while it is open the visitor stands still.
- **Reception hall (« Accueil »):** every visit starts here, not in the rotunda. `_three/reception-plan.ts`
  holds the plan as numbers (14 × 18 m, 5.2 m high; desk on the visitor's right with the badge reader on
  its counter; bench and the museum's name on the left; rope barriers, a plant in each corner) and the
  walking rules, tested; `_three/reception.ts` builds the scenery in code: marble floor and carpet,
  walnut panelling, street doors behind the visitor (scenery), the list of the open rooms and the dates
  the museum covers on the far wall, and two glass doors that slide open when the visitor comes close.
  Walking through them fades to the rotunda, where the visitor arrives facing the stairs. The hall has
  its own atmosphere (`accueil` in `soundscape.ts`): the ventilation, a warm low note and « Le hall
  s'éveille », a few slow bells over warm chords in C major that ring through the marble (`accueil-song.ts`,
  same player as the Mur de l'Oubli's song), kept quieter than that song and lowered under the voice. The plan of the museum (M) only opens from the
  rotunda on. The doors are locked until the visitor's badge has been read (see « Badge »): their lamp
  is amber, then green, and a visitor who walks up to them too early is told why. There is no way back
  to the hall from the rotunda yet.
- **Receptionist:** behind the desk stands a rigged character, the avatar « Business_Female_01 » of the
  Microsoft Rocketbox library (MIT; `public/models/accueil/receptionist.glb`, 3.3 MB, made from the
  library's files by `scripts/convert-receptionist.py`, credited in `CREDITS.md`; the face keeps its
  2048 px colours). `_three/receptionist.ts` chooses and blends the file's eleven animations: with
  nobody near (beyond 7 m for 4 s) she works at her screen; when the visitor comes close she looks up,
  smiles, and now and then makes a small gesture of her own (touches her hair, takes a breath); she
  waves, talks in one of three ways (a new one for each line, brows lifting as she starts), nods when
  the badge is read and shows the way at the end. Chest, neck and head turn towards the visitor, the
  eyes follow and wander a little, she blinks (sometimes twice). Her lines are her own recorded voice
  (see **Voice** below): the lips follow the letters being said (lips closed on p, b, m; open, spread or
  round on the vowels). A sentence without a recording falls back to the device's voice and the mouth
  to the rhythm of speech. The five lines are in `_lib/narration.ts` (`HOST_LINES`) and go through the
  narrator like every other voice, with subtitles marked « Accueil ». The receptionist waves and says
  the welcome when the visitor has walked a few steps towards the desk (once per visit), then asks for
  the badge, and says the last three lines as the badge is read and worn, showing the doors of the
  rotunda at the end. With reduced motion the character keeps still (head, eyes and mouth only). A
  visitor who saves data, or whose download fails, has the voice and the subtitles without the
  character.
- **Check-in:** after her welcome the receptionist asks « Est-ce votre première visite ? » and two
  answers float as glass panels between the visitor and the desk (`_three/dialogue.ts`, numbers in
  `reception-plan.ts` `DIALOGUE`): « C’est ma première visite. » and « J’ai déjà un badge visiteur. ».
  The visitor steps up to the desk and stands still; the mouse is free. A panel is chosen with the mouse,
  a tap, ↑ ↓ then Entrée (or E), or its number. A first visit gives a first name or a pseudonym (24
  letters at most: letters, spaces, hyphens, apostrophes) and gets a badge printed with it, a visitor ID
  (`V-7K4Q-2P9X`: 8 characters without 0, 1, I or O) and « Niveau 1 »; the badge slides out of a printer
  on the counter. A returning visitor types their ID, or is recognised at once when this device kept it
  (« Quel plaisir de vous revoir ! »). An unknown ID offers « Réessayer » or a first visit. When the
  register does not answer, or too many badges were just made from the same connection, a guest badge
  (« VISITEUR ») is lent for the day. While a name or an ID is asked, « Retour » (or Échap) goes back to
  the two answers: nobody is held at the desk. The steps are a pure state
  machine (`_lib/check-in.ts`); the lines are `CHECK_IN_LINES` in `narration.ts`, recorded with the
  receptionist's ElevenLabs voice (`node scripts/voice-receptionist.mjs make same`). The name is never
  said (it cannot be recorded in advance): it is printed and shown on screen. Typing happens in a hidden
  field (tapping the field panel opens a phone's keyboard); screen readers get the choices as buttons and
  « Choix 1 sur 2 : … ». **Data:** the register is the `visitors` table in Neon in production (name, ID,
  level, dates; kept 12 months after the last visit; declared in `src/app/conforme/_lib/legal.ts`, basis:
  the service asked for), in memory everywhere else. The API (`/api/visiteurs`, `/retrouver`,
  `/supprimer`) answers the museum's own pages only, takes the ID in the body (never in an address) and
  is rate-limited. « Réglages » shows the badge and « Supprimer mon profil ». « Passer l’accueil » and
  arriving from a game skip the check-in and only look up the kept ID quietly; skipping during the welcome
  asks nothing afterwards. Register errors reach the logs without the name or the ID.
- **Badge:** a prop of the museum's game, built in code (`_three/badge.ts`): a card with the museum's
  name and « 2006 – 2046 », printed with the visitor's name, visitor ID and level (or « VISITEUR » for a
  guest), on an indigo lanyard. The engine keeps the step (`state().badge.step`):
  `asked` (« E · Prendre le badge », from anywhere in the hall: it is in the visitor's own pocket; the
  hand comes up holding the badge in place of the flashlight, `viewmodel.ts` `carry("badge")`) →
  `held` (the reader pulses; pointing at it gives « E · Présenter le badge ») → `scanning` (the hand
  holds the badge out, the visitor watches, a bar of light sweeps the pad for 1.5 s) → `read` (green
  ring, green light, sound; « Parfait, votre badge est reconnu ! ») → `wearing` (the lanyard passes over
  the head, 1.1 s) → `worn`. From then on the badge hangs on the chest for the whole visit: it comes
  into view when the visitor looks down, and the top bar shows « Badge visiteur ». The doors unlock
  with the receptionist's last line. Every step follows what the visitor does, not what was heard:
  cutting the voice short (X) never blocks it. Without the hand's model (data saving) the steps and
  the prompts work the same, unseen. The flashlight is put away while the badge is in the hand.
  **« Passer l’accueil »:** a browser that has been through the welcome once (one flag in
  `localStorage`, `_lib/returning.ts`) is offered this button in the hall: badge on, doors unlocked,
  no speech.
- **Badge levels and the MVP card** (`docs/superpowers/specs/2026-12-05-badge-levels-mvp-design.md`):
  every counted room entered for the first time raises the badge one level, from « Niveau 1 » to
  « Niveau 11 ». Ten rooms count: the five themed rooms, the three rooms of the « Galerie haute », the
  dark corridor and the Archives Oubliées (not the rotunda, not the hall); entering again never counts.
  The badge is reprinted at once and the visitor reads « Niveau 4 · nouvelle salle : Salle Santé ».
  Guests (« VISITEUR ») have a level too. The first entry into the Archives Oubliées (the end of the UV
  maze) completes the UV mission: a cutscene (`_three/mvp-cutscene.ts`, about 4.5 s) brings the badge
  up before the eyes, a band of light sweeps it gold, with sparkles and a chime, and the visitor then
  wears the gold « CARTE MVP » for good. Échap, E or a tap skips it; with reduced motion the worn card
  only fades to gold. Visitors who reached the archives before levels existed get the card quietly.
  The rules are `_lib/progress.ts`. Progress is kept on the device (`musee-progres-v1`, with the visitor
  ID it belongs to) and, with a personal badge, in the register (`rooms`, `mvp` columns,
  `POST /api/visiteurs/progres`, never removing anything): a new badge takes over the guest's progress,
  an existing badge typed on a device holding someone else's progress replaces it. « Supprimer mon
  profil » resets the level; « Recommencer » the quest keeps the MVP card. « Réglages » shows
  « Niveau N · X salles sur 10 » and « Carte MVP ».
- **Voice (audioguide):** `_lib/narrator.ts` says a text one sentence at a time and tells the interface
  which sentence it is on: that sentence is the subtitle. Only one thing is ever said at once (a new line
  ends the one before) and the room's atmosphere drops to 45 % while the voice is heard. The narrator
  speaks through a "voice engine": today the browser's own French voice (`speechSynthesis`, free, no key,
  nothing sent by us; quality depends on the device), with a silent engine that keeps the subtitles
  rolling when there is no French voice, when the sound is cut or when a sentence fails. The
  receptionist's seven sentences are recorded files instead (`_lib/recorded-voice.ts`): recorded once by
  the team with ElevenLabs (`scripts/voice-receptionist.mjs`, run by hand with a team member's own key,
  which never reaches the site), committed in `public/voix/accueil/` with `_lib/voix-accueil.json` (file,
  length and mouth shapes of each sentence) and served by the museum itself like a picture: nothing is
  generated or sent anywhere during a visit. A recording that cannot play gives its sentence to the
  device's voice.
  Pause is "stop and remember the sentence", resume says that sentence again: it works on phones whose
  browser cannot pause speech.
  - *« Écouter la description »* on every exhibit card: play, pause, resume, « Réécouter », « Arrêter ».
    `_lib/narration.ts` builds what is said from the stored content only, word for word: title, year,
    « Fait réel » or « Souvenir du futur, imaginé », the cartel, the story, the source (publisher and
    title). A souvenir not yet saved is not read (its card does not show it either): the voice says it
    is fading and how to save it. A test checks this for all 35 exhibits. The description goes on if
    the card is closed (X or « Arrêter » on the subtitle ends it; X, because V is the ultraviolet light) and ends when the visitor changes area.
  - *Room welcomes:* two sentences per room, said once per visit when the visitor walks in, cut when
    they leave; « Réécouter l’accueil » beside the room's name says it again. No fact in them.
- **Réglages:** sound on or off (key N; M is the plan), general volume, voice, atmosphere, effects, look
  sensitivity, and a switch for the spoken room welcomes.
  Saved in the browser (`localStorage`), nothing is sent to the server.
- **Immersive mode:** the « Mode immersif » button (key P; F is the flashlight) puts the visit in full screen and hides
  the site's header and links; where the browser has no full screen for pages (iPhone) or refuses
  it, the header is hidden all the same. Leaving full screen (Esc) leaves the mode. Key H hides the
  whole interface; an « Afficher l’interface » button (or H) brings it back.
- **Examination:** E (or a tap) moves the camera itself to the object: it leaves the visitor's
  eyes, glides to the case, narrows its lens and re-centres the object in the part of the screen the
  panel leaves free. Drag to orbit, wheel or pinch to come closer, Esc or E to glide back. The
  visitor cannot walk while examining. The panel is the same exhibit card as in the classic visit.
- **Secret quest « Les Archives Oubliées » (optional, in progress):** a hidden side story that never
  blocks the visit and is never announced: no marker shows where anything is. It is a game: nothing
  in it is a fact about a real object, and the engraved code is fiction.
  - **Rules and state:** `src/app/(app)/_lib/quest.ts` holds the rules as plain functions (tested in
    `quest.test.ts`): the list of steps (`paper, clue, pin, case, card, note2, uvnote, stairs, door,
    archives, memory`), the three notes, the hint of the journal, and the one code, `QUEST.pin`, which
    the engraved plate, the keypad and the journal all read. `quest-store.ts` keeps the steps done in
    the browser (`localStorage`, key `musee-quete-v1`), next to the souvenirs: nothing is sent to the
    server. React owns the state; the engine is told with `setQuest()` and reports with `onQuest`.
  - **Objects:** `_three/quest-world.ts` builds them as real objects of the room, with their own
    colliders and targets. Salle Numérique: a folded sheet on the floor behind a pedestal (out of the
    walking path, no glow), and one locked case against the right wall (« Réserve · accès
    restreint ») with a keypad, a red light, a bolt and a wheel. Salle Santé: a conservator's
    workbench with a microscope, which is workshop equipment and not an exhibit (its panel says so).
    The microscope is the Poly Haven scan already used in Salle Société (CC0).
  - **Step 1 (built):** E picks up the sheet (it flies to the visitor, paper sound) and opens it as a
    document. E on the microscope examines it with the exhibit camera; the four digits are engraved
    on a brass plate at the back of its base, which the normal view does not show. The flashlight
    makes them readable from further away (2.4 m instead of 0.85 m); looking at them for 0.8 s
    writes the code in the journal. E on the case opens a keypad (keys or clicks, « Effacer »,
    « Valider », no timer, no lock-out, a clear message on a wrong code). The right code turns the
    wheel, draws the bolt and lifts the glass; inside, an access card and a second sheet are picked
    up with E.
  - **Journal:** once something is found, a « Carnet » button (key J) lists what to do next, the
    documents to read again, the clues and objects found and the steps done. It never shows what the
    visitor has not found. It also restarts the quest alone; « Rejouer » on the ticket resets the
    souvenirs and the quest together.
  - **Step 2 (built), the way down:** `_three/passage.ts` is its plan as numbers and plain tested
    functions (where the wall opens, the height of the floor on each step, where the visitor may
    stand); `_three/quest-passage.ts` is the scenery. In the back left corner of Salle Santé one
    panel of the wall is not the wall: a hairline around it, a piece of skirting of its own and a
    little cold light on the floor give it away. E pushes it; it goes in, then slides into the wall.
    Behind it: a landing, eighteen stone steps going down 3.24 m (real steps: the feet follow them,
    the visitor can run, jump and climb back), a corridor under three old lamps, and one armoured
    door, « Archives · niveau −1 », with a line of red light and a card reader.
    *(Since the UV passage, see below: the lamps are dead, and a small maze lies between the stairs and the door.)* Without the card the
    reader blinks, says « Carte requise » and the door stays shut. With it, E shows the card: it
    leaves the hand, touches the reader, is read (« Lecture… », then « Accès autorisé »), the bars
    are drawn back, the hub turns half a turn and the two leaves slide into the walls. During those
    few seconds the visitor stands still and their eyes go to the door (not with
    `prefers-reduced-motion`). The card opens nothing else. The passage is beside the room, never
    under its floor, because the floor's height depends on the place alone. The targets being
    invisible boxes, the door cannot be pointed at from the room, nor the room's cases from the
    stairs. The panel can be found at any time, even before the first paper. Restarting the quest
    from behind the wall puts the visitor back at the room's entrance.
  - **The paper, the UV light and the maze (built):** on the room's wall beside the panel, a real
    sheet is pinned (« Une feuille épinglée »; E « Lire » opens it in the document interface, word
    for word: « La lumière ordinaire ne vous montrera pas le chemin. / Certaines traces ne peuvent
    être révélées qu’à la lumière ultraviolette. / Suivez les empreintes sur les murs et les marques
    au sol. / Ne perdez pas leur trace. »). It stays on the wall and in the journal (step `uvnote`).
    The panel can only be pushed once it has been read; visitors who had already opened the stairs
    keep them open. Behind the panel everything is dark: the three caged lamps are dead, the
    ambient light falls to a tenth on computers (a quarter less on phones, which have no UV) and the
    museum's reflected light fades out with depth. At the bottom a compact maze (corridors 1.7 m
    wide, about 13 × 13 m, `passage.ts` `NODES`/`CORRIDORS`): three junctions, and at each one going
    straight on leads to a dark dead end (four dead ends in all), so walking straight never reaches the
    door. The right way: west at the first junction, south at the second (which also offers north
    and west), west at the third, to the armoured door, which now faces east. Under UV light, painted
    marks show it (`passage.ts` `CLUES`, generated from the route and tested): one shoe print on each
    step, left and right in turn, then prints every 0.6 m along the right way only; two handprints on
    the walls of the stairs; at each junction an arrow on the floor pointing into the right corridor
    and a handprint 1.35 m up on the far wall of its mouth, fingers leaning the right way; at the door
    a last handprint on the frame beside the reader and a seal on the floor. Nothing in the dead
    ends. The marks end at the door; the card and the door's cinematic are unchanged. The walls of
    the maze are computed from its corridors (`mazeWalls()`), and `keepInPassage` keeps the visitor
    in them (no invisible walls: every dead end can be walked into and out of).
    Sound: the passage has its own atmosphere and floor (`soundscape.ts` « souterrain », surface
    `rock`: still air, a very low drone, a drop of water, a little grit, a distant creak; footsteps
    with a little grit), chosen as soon as the visitor is behind the wall.
  - **Step 3 (built), « Les Archives Oubliées »:** an area of its own, like a room, reached by
    walking through the open armoured door (fade to black, as for the rooms) and left by its doorway
    (« Remonter vers la Salle Santé », which puts the visitor back in the corridor). `_three/archive-plan.ts`
    is its plan as numbers and plain tested functions; `_three/archives.ts` is the scenery: a round
    stone chamber 19 m wide under a dome with an oculus, twelve ribs, a wall of 275 archive drawers,
    brass lines in the floor and a platform of three round steps (real steps). On the platform, in
    a cradle, floats « Le Noyau de Mémoire »: three brass rings around a cracked crystal. Around it
    float glass fragments, each carrying the year and the title of a real exhibit of the museum
    (14 on computers, 8 on phones), and above them turns a ring of the years 2006 to 2046, real
    years in teal, imagined ones in indigo, with an empty frame at 2046.
    E on the core examines it (the camera turns slowly around it) and shows the four sentences of
    the story one at a time, over the view, not in a panel. The last one offers « Réveiller le
    Noyau ». The restoration lasts ten seconds and is one number from 0 to 1 that drives
    everything: the rings wake, the fragments fly to the core one by one, the rings line up, the
    crystal opens on a golden miniature of the rotunda full of walking lights, the room lights up
    (oculus, sconces, drawers' lamps), the fragments come back to rest under the ring of years, each
    near its year, a gold wave runs round the ring and 2046 lights up. The sound is one cue of ten
    seconds, synthesised, built from the notes of the five rooms. With `prefers-reduced-motion` the
    same things happen without the camera pulling back. Then the core shows « Le Dernier
    Souvenir — 2046 », the day the museum removed its last doors, labelled « Souvenir du futur —
    imaginé », in the same side panel as an exhibit (a bottom sheet on phones), and it stays
    examinable.
    The step `archives` is saved on entering the chamber, the step `memory` only when the
    restoration ends: leaving before the end restores nothing. The ticket (`Ticket.tsx`,
    `archiveStatus()`) then shows a section « Découverte secrète : Les Archives Oubliées » with two
    lines, the room (« Découverte ») and the last memory (« Restauré » or « Pas encore restauré »);
    nothing is shown to a visitor who never found the room, nor on a shared ticket, whose link only
    carries souvenirs. Coming back, or reloading the page, finds the chamber as it was left.
    Restarting the quest from inside the chamber puts the visitor back at the entrance of Salle
    Santé with the chamber asleep again.
  - **Step 4 (done), the full test:** played in the browser through the test hooks, at computer
    size and at phone size (375 × 812 and 360 × 740, with the touch buttons): a visit that never
    touches the quest (no « Carnet » button, exhibits, jump, lamp and doorways as before); the case
    with short and wrong codes, before and after the paper; the door without the card; the panel
    found before the first paper (steps may be done out of order); the code read with the lamp on a
    phone; the card taken alone, leaving, coming back for the second sheet; the door, the archives,
    stepping back before waking the core, the restoration, the last memory; a reload after each
    stage; the restart from the journal inside the archives, then the first paper picked up again.
    The core can only be woken while it is being examined. Still to check by hand on a real
    computer and a real phone: mouse capture, full screen, real sound, frame rate. Nothing of the
    quest is in production yet: going live is a human decision.
- **Status:** rotunda and the five rooms (35 exhibits). Rooms are built when first entered.
- **Testing:** add `?debug=1` to drive it without mouse capture; `window.__musee3d.state()`
  reports position, height, speed, camera, mode, slide, floor, dust, the miniature museum's state and
  the quest (steps done, document open, door sequence in progress),
  `.step(frames)` advances the simulation, `.moveTo(x, z, yaw)` places the visitor, `.visit(slug)`
  puts them in a room without the portal, `.aim(x, y, z)` turns the gaze to a point, `.show(id)` goes
  straight to an exhibit and examines it, `.openOverview()`, `.pickRoom(slug)` and `.enterRoom(slug)`
  drive the portal, and `.audio()` reports what
  the sound engine plays: atmosphere, case sound, a log of the last sounds, and the last samples sent
  to the speakers, so that loudness can be measured by a test that cannot listen.

## 14. La Galerie haute — the games' floor in the 3D visit

Asked by the team lead on 3 December: make the 3D museum bigger, with stairs up to doors leading to the
challenges' games, **the five rooms left exactly as they are**. Built in two steps: first the building (this
section), later each game made playable inside its room (e.g. the brick wall as real 3D bricks).

1. **Taller rotunda.** The wall goes from 7.5 m to about 11 m; the dome, the oculus, the central podium and its
   portal are kept and lifted with it where needed.
2. **A ring balcony** about 4 m up, all the way round the wall, above the five room doors, with a stone railing
   the visitor cannot pass. One can walk all of it and look down into the rotunda.
3. **Two curved staircases** along the wall, one each side of the doorway from the reception hall, reusing the
   podium stairs' steps, handrails and walking heights.
4. **Three doors on the balcony**, between the room doors below, each with a name plate: « Cyber Escape Challenge »
   (the Cyber Escape mission, « Alerte aux Archives »), « La Table du Temps » (casino, now « Casino des Souvenirs — 2046 », §14.3), « Le Mur de l'Oubli » (Casse-site).
5. **Three rooms behind them**: « Cyber Escape Challenge », the security room of the Archives, 20 m × 14 m and
   walkable, every object usable (§14.2); the Table with green felt, a lamp and chips (since replaced by the casino, §14.3); the Mur with brick walls and a cracked wall. The Table and the
   Mur have a console « Jouer » that opens the game's page (the security room's own SOC-01 desk plays that part); coming back (`/immersion?depuis=galerie`) puts the visitor on
   the balcony, not at reception. No room is ever empty: a judge reaches every game from the 3D museum.
6. **The portal's miniature museum** shows the gallery too.
7. **Tests** for the new walking areas (balcony, stairs, rooms, no falling through the railing), and a walk by hand.

Later, not in this step: the games playable inside the rooms; the map doors on the classic site (`/salles`).

### 14.1 Le Mur de l'Oubli, played on the museum screen of its room

Asked by the team lead on 3 December, as the first game made playable inside its room; reshaped the same day
from their choices: a modern museum screen, display cases for bricks, and all four extras below.

1. **A large museum screen** (10 m × 5.6 m, 16:9, thin bezel) hangs on the brick wall of the Mur hall; the player
   stands 7.7 m in front of it and looks up a little. Its light spreads as a halo on the bricks, a soft reflection on the floor, and a light on the
   room that flashes a little with every case opened. Asleep, it shows the title and « Approchez-vous de la console ».
2. **One game, start to finish**: « Jouer ici » at the console → the screen wakes on the welcome (title, the two kinds
   of cases, the controls for keys or touch) → « Salle 1 / 5 » card → 3-2-1 → play → « Salle libérée ! » → next
   room → results (score, record and « Nouveau record ! », cases opened, rooms set free, best combo) → « Rejouer ».
3. **The bricks are display cases**: a glass case with a glowing object inside and the year on its plinth. A hit
   cracks the glass, always in the same places; the last one shatters it and the memory rises from it. Clear glass
   for real facts (2 hits), lavender glass and a turning crystal for « souvenirs du futur » (3 hits).
4. **One level per room** (the open rooms, in order): the room's cases as two rows, or a pyramid of three; a little
   faster in each room; score and balls carried over.
5. **Combos**: every case broken before the ball comes back to the paddle earns its points again (×2 … ×5), with
   « COMBO ×3 +150 », a shake and a flash (none of it with reduced motion). Ball trail, floating points.
6. **The memory found**: a card with its title and year for about 1.5 s; souvenirs say « Souvenir du futur — imaginé ».
7. **Same rules and rewards as `/mur`** (`src/app/(app)/mur/_lib/wall.ts` is unchanged): bonuses, a room set free
   saves its souvenirs (« Votre billet »), the record is shared with `/mur` (combo points count towards it).
   `/mur` itself does not change. A game left halfway waits, paused.
8. **Controls**: computer: arrows, Q/D or the mouse move the paddle, Espace or a click (start, launch, continue,
   play again), P pause, Échap leave. Phone: slide a finger, « Commencer » / « Lancer » / « Continuer » /
   « Rejouer », « Pause », « Quitter le mur ». Screen readers hear the news of the game.
9. **The 2D page stays one step away**: a plaque « La page du jeu » on the side wall opens `/mur`.
10. **A much bigger room, with more to see** (asked by the user on 4 December): the room is now a hall of
    **16 m × 20 m, 9 m high** (`mur-hall-plan.ts`, `mur-hall.ts`). Around the walk to the screen:
    - a giant **crescent moon** hangs under a **ceiling of stars**, like the game's ball; it turns slowly, and now and
      then a shooting star crosses the sky (none of it moves with reduced motion);
    - a **path of years** on the floor, one stone every five years from 2006 by the door to 2046 before the screen,
      like the years that follow the ball; the stone under the visitor's feet lights up; the imagined years (after
      2026) have a dashed violet edge and say « Souvenir du futur — imaginé »;
    - the **eight museum pieces** the bricks are shaped like (fusée, satellite, globe, vase, tableau, buste,
      parchemin, cristal), life-size on lit plinths, their names facing the walk;
    - along the side walls, above the archive cabinets, **sixteen photos of memories** in gilded frames, oldest by the
      door, each with its title and year (« Souvenir du futur — imaginé » for the imagined ones);
    - by the door, the **« Records du Mur »** board: the best score kept in this browser and the memories found in
      the game on the screen (nothing is sent anywhere);
    - **music**: « La berceuse de la Lune », a slow tune of small bells over a soft pad, in D major, with a dotted
      echo that answers each note and the long ring of the hall (`mur-song.ts`, played by `sound.ts` as the hall's
      atmosphere). Like every sound of the visit it starts only after the visitor's first click or key, follows the
      visit's volume and mute settings, fades in and out at the door, and is silent while the tab is hidden.

### 14.2 Cyber Escape Challenge, played in its room

The balcony's room « Cyber Escape Challenge » is the security room of the Archives, **20 m × 14 m** (the casino is a
hall of 20 m × 24 m, the Mur's a hall of 16 m × 20 m), the same room as on the game's page (`soc-room.ts`), and the whole
Cyber Escape mission (`docs/CYBER_ESCAPE_SPEC.md`) is played on its objects, without leaving the 3D visit:

| Object | What it opens |
|---|---|
| Le poste SOC-01 (middle of the room) | Web security: the administration portal |
| Le mur de briques (north-west) | The brick with the USB key |
| La station d'analyse (west) | Digital forensics: the terminal |
| La baie serveurs et le pare-feu (east) | Network security: the firewall |
| La porte de sortie (north-east) | The keypad and its shutdown code |

- Every other object can be used too: the CCTV wall, the whiteboard, the clock, the shelves, the coffee
  corner, the UPS, the switch, the cables, three posters, and the sign by the doorway, whose card offers
  « Retourner au balcon » (engine API `leave()`). Walking through the doorway still leaves at once.
- E (or a tap) on an object: the camera comes close to it and its panel opens beside it. « Reculer », Échap
  or E steps back. The objective, the evidence found and the free hints are in the same panel.
- The puzzles, their checks on the server and the saved progress are the game's own: a step done in the
  room is done on `/salles/cyber-escape`, and the other way round.
- The room follows the progress: a status light by each equipment (red locked, amber and blinking for the
  next one, green done), the brick pulled out and the key on the forensic dock, the firewall band green,
  the door open.
- On arrival: the 02 h 14 alert and the object to start with (or where the mission stands). The top bar
  shows the **Jauge de l'Oubli** (100 % → 0 %, atmosphere only).
- The open exit door: the incident report, then « Mission accomplie ».
- **A guard works in the room** (museum only, not on the game's page): a security guard of the Microsoft
  Rocketbox library (MIT; `public/models/cyber/guard.glb`, 2.2 MB, made by `scripts/convert-guard.py`, credited
  in `CREDITS.md`). His routine (`_three/guard-plan.ts`, tested): seated at SOC-01 for 40 to 90 s, his eyes on
  the monitors or the CCTV wall, now and then a look around, a thoughtful pause or a yawn; then he gets up,
  walks around the desk's east end to the north end of the coffee counter, drinks for 10 to 15 s (a « sip »
  heard from his mug) and walks back to sit. **SOC-01 stays free for the visitor**: when they come within
  2.5 m of the desk or use it (close-up and panel), he gets up and goes for a coffee, or stays there; he comes
  back 4 s after they have left the desk (and turns round if they come back meanwhile). He waits when the
  visitor stands in his way, cannot be walked through while he stands (a circle of 0.3 m), and glances at a
  visitor who comes near. With reduced motion he never walks: seated (breathing, head only) while the desk is
  free, standing at the coffee corner while it is wanted. A visitor who saves data, or a missing file, has
  the room without him. `__musee3d.guard()` says what he does and where; `guard("break")` sends him for his
  coffee at once.
- `/immersion?salle=cyber-escape` starts the visit inside the room (from the Cyber Escape page). A plaque
  on the south wall, left of the doorway, still leads to the game's own page.

### 14.3 Casino des Souvenirs — 2046, played in its room

The balcony's casino room (`docs/CASINO_CHALLENGE_SPEC.md`), taller than the others (4.6 m) so that its sign
stays in sight above the wheel:

- Neon circuits on the ceiling and along the walls, violet, cyan and gold spotlights with their beams, a glossy
  dark floor, four columns ringed with gold and a strip of light. On the far wall, the neon sign « LE CASINO DES
  SOUVENIRS — 2046 », its slogan and « Jetons virtuels : aucun argent réel. ». Over the entrance, a floating
  welcome screen naming the games.
- On a central stage, **la Roue des Connaissances** (five rooms). E on it: the camera steps back to show the wheel
  and the card beside it, and the panel opens (below on a phone) with the table's game. The card dealt flies in
  from Nova's hand, face down, and turns over once the bet is placed (type, year, rarity, « SCÉNARIO FICTIF »).
- **Nova**, the AI guide, stands on the right: a hologram in a three-piece suit with gold circuit lines and an
  « IA GUIDE » badge, chips and a card floating above its open hand. E on it: its advice, the rules, the IA/hasard
  switch, what it has learned of the visitor.
- **One station per game**, each on a ring of light under a floating screen: the Poker des Souvenirs (a green
  felt table with chips), the Dés du Futur (a tray with two dice), the Roulette Souvenir (a bowl turning slowly),
  the Jackpot Souvenir (a cabinet with its three reels and lever), and the collection case against the right
  wall, whose small cards light up as the visitor wins them (gold for legendary ones). Coming near a station
  lights its ring and its screen, and the prompt reads « E : jouer ». The panel is the game's own component.
- A golden die waits at the foot of the left column: E picks it up (seven chips, once), then it is gone.
- On the first visit, « Comment jouer au casino » opens until « J’ai compris ».
- The games' keys work in the panel and do not reach the visit (F stays the flashlight elsewhere). « Reculer »,
  Échap or E steps back.
- A console against the left wall opens the 2D pages (`/table`); the game is the same, played against the same
  server. If WebGL is missing, the entrance offers the casino in its simple mode.
- `/immersion?salle=casino` starts the visit inside the room.
