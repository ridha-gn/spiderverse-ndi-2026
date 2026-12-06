# « Casse-site » — Le Mur de l'Oubli

Challenge (Capgemini, brought by the hub UPPA – Département Informatique; theme: fun): revisit the
brick-breaker. The bricks can be parts of the site, data, anything; keep or twist the genre's codes; nothing
inappropriate. « Une seule règle : nous voulons casser quelque chose. »

Judged on: originality, quality, the mechanics, the overall fun; « l'inventivité de votre visualisation, son
fonctionnement avec la source choisie ». Expected: a solution already hosted and built into the national
subject. Each team presents it for 5 minutes to at least two examiners.

## The feature

« Le Mur de l'Oubli », at `/mur` in the museum (menu « Mur de l'Oubli »). Forgetting has walled the museum up:
the player breaks the wall to give each room back its souvenirs du futur. **The data source is the museum
itself** (`src/content/museum.ts` and `sources.ts`): nothing is written for the game.

1. **The wall is a timeline.** One column per room, one brick per exhibit (5 rooms × 7 exhibits = 35 bricks),
   each brick at the height of its year: 2006 at the foot of the wall, 2046 at its top, a scale of years down the
   left margin and the dashed line of « aujourd’hui » across. The real facts (2006–2026) stand below it, the
   souvenirs du futur (2027–2046, dashed border) above it, behind the past. A real fact gives way in two blows, an
   imagined souvenir in three. The bricks are drawn as museum objects on their plinths (rocket, satellite,
   globe, amphora, painting, bust, scroll, crystals, from each exhibit's drawing).
2. **Catch the memory.** A broken brick's **photo falls** (its picture and its year, « Souvenir du futur —
   imaginé » on an imagined one), swaying. Caught with the paddle, it goes into the player's **album** (+100,
   kept in the browser with the wall's settings) and flies to the strip at the top right; missed, it greys out
   at the foot of the wall: « oublié ». « Votre album », beside the wall, shows the 35 places, each caught photo
   linked to its exhibit in its room. Screen readers hear « Photo : title (year) », « Souvenir retrouvé :
   title. » or « Souvenir oublié : title. ».
3. **The lullaby.** Each broken brick rings the next note of « La berceuse de la Lune », the tune of the 3D
   visit's Mur hall (`immersion/_three/mur-song.ts`), as a small bell: a good rally plays the melody. A cleared
   room ends its phrase on the chord of that bar.
4. **Breaking a column brings its souvenirs back.** « Derrière le mur » shows each room's two souvenir titles,
   letters missing (░); the more bricks broken, the more letters come back. When the last brick of a room falls,
   both souvenirs are saved in the visit (`visit-store.ts`), so they count on « Votre billet ». Every brick broken
   in the same rally (before the ball touches the paddle again) is a **combo**, worth up to ×5. When a ball is
   about to take a room's last brick, time slows and the edges darken: « DERNIÈRE VITRINE ».
5. **L’Effaceur, the final fight.** Once the wall is empty and its last photos are caught or gone, L’Effaceur —
   a blot of ink with an eraser — comes down into the band above 2046. Eight blows beat it (five in slow mode);
   meanwhile it brings broken bricks back as grey fog (worth little, no photo) and drops erasers that shrink the
   paddle for five seconds. A player down to one ball gets a second one for the fight. Beaten: « Le musée est
   sauvé ». Lost: « L’Effaceur s’enfuit… », and the souvenirs saved stay saved.
6. **The bonuses are real successes**, hidden in their own exhibit's brick. When it breaks, the bonus falls; the
   paddle catches it (it counts in the album too). Each shows its exhibit's label and source once caught:
   - « Vue large » (the Webb telescope, `espace-05`): a wider paddle for 15 seconds;
   - « Les ciseaux » (CRISPR, `sante-01`): every ball splits in two;
   - « Fusée réutilisable » (the first orbital rocket to land again, `espace-03`): the next lost ball comes back
     into play, once, like the rocket.
7. **The ball is a small moon, and its light carries the years** of the height it flies at, on the wall's own
   scale. With reduced motion there is no trail, only one year beside the ball, and no shake, debris, tilt or
   slow motion.
8. **Punch.** Each break shakes the wall a little (more in a combo), throws shards that fall, and on a phone
   buzzes (only with the sound on); floating words say « COMBO ×3 +150 » and « Souvenir retrouvé +100 ». Three
   balls; the ball goes a little faster after each room; score, record, album count.

### The hidden mode: « Casse-site » for real

Typing **« casse »** on any page of the museum (outside a text field) turns the page into the wall: its titles,
paragraphs, links, pictures and menu become bricks, outlined in dashes; a paddle and a ball appear; each hit
knocks an element off the page. When every brick is down, or the three balls are lost, or the player presses
Échap or « Reconstruire le musée », **the museum rebuilds itself**: every element flies back into place, and
the page is exactly as before (each element's own `style` attribute is put back). Once the wall of `/mur` has
fallen, a button offers it too (« Et maintenant, cassez le site »), so it works on a phone.

Nothing is removed or changed for good: the elements are only moved and faded with an inline style. The game
code for this mode is downloaded only when it starts.

## Rules kept

- Facts only from `src/content/` (bricks, souvenirs, bonuses); futur exhibits are labelled « Souvenir du futur —
  imaginé » wherever they are named.
- Accessible as far as a reflex game can be: keyboard (arrows or Q/D, Space, P), mouse and touch; « Balle lente
  et raquette large » for an easier game; results announced in a live region; the souvenirs can always be saved
  in the rooms instead; particles and the page mode's flying elements stop with reduced motion. Works at 360 px.
- Sounds synthesised in code (no file): paddle, edge of the field, piece hit and broken, photo, lost ball, row
  (room) set free, won, game over. A labelled button « Couper le son » / « Activer le son » on /mur and « Couper le
  son du mur » on the 3D screen (the same setting); in the 3D visit the wall is also silent while the visit is
  muted. No sound before the visitor's first click, touch or key press.
- Nothing personal: record and settings in the browser (`localStorage`, key `musee-mur-v1`).
- Errors go through the logger (`Musée · Mur de l’Oubli`, `Musée · Casse-site`).

## Where the code lives

See `src/app/(app)/mur/README.md`. Shared files touched: `src/app/(app)/layout.tsx` (menu link, and the listener
of the hidden mode on every page), `CLAUDE.md`.

## Testing

`npm test` plays whole games on the rules (`_lib/wall.test.ts`), checks every bounce (`_lib/physics.test.ts`),
the page mode's choice of bricks (`_lib/page-smash.test.ts`), the years, the pieces inside their hit boxes and
the photo's labels, the scale of years and L’Effaceur's drawing (`_lib/art.test.ts`), the tune
(`_lib/song.test.ts`), the album (`_lib/prefs.test.ts`), every brick's picture (`_lib/pictures.test.ts`, which also regenerates
the drawn ones with `MUR_PICTURES=write`), and the sounds and their switch (`_lib/sound.test.ts`). In a browser, `/mur?debug=1` exposes
`window.__mur()`, the game's state, to set up a scene for a test or a demo recording.

## Still to do

- A subdomain of its own, like the other challenges (`src/lib/subdomains.ts`, `vercel domains add`, a CNAME at
  Porkbun added by a human), and a section in the Jury Hub.
- Prepare the 5-minute presentation.
