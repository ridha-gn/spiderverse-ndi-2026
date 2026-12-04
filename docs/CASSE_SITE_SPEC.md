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

1. **One row per room, one brick per exhibit** (5 rooms × 7 exhibits = 35 bricks). A row is the room's real
   facts by year, with its two souvenirs set among them. Bricks are drawn with the fading characters of the
   museum's title (█ ▓ ▒): a real fact gives way in two blows, an imagined souvenir (dashed border) in three.
2. **Breaking a row brings its souvenirs back.** Beside the wall, « Derrière le mur » shows each room's two
   souvenir titles, letters missing (░); the more bricks broken, the more letters come back. When the last
   brick of a row falls, both souvenirs are saved in the visit (`visit-store.ts`), so they count on « Votre
   billet » like answering their questions in the rooms.
3. **The bonuses are real successes**, hidden in their own exhibit's brick. When it breaks, the bonus falls; the
   paddle catches it. Each shows its exhibit's label and source once caught:
   - « Vue large » (the Webb telescope, `espace-05`): a wider paddle for 15 seconds;
   - « Les ciseaux » (CRISPR, `sante-01`): every ball splits in two;
   - « Fusée réutilisable » (the first orbital rocket to land again, `espace-03`): the next lost ball comes back
     into play, once, like the rocket.
4. **Each brick is a museum piece and gives back a photo.** The bricks are drawn as museum objects on their
   plinths (rocket, satellite, globe, amphora, painting, bust, scroll, crystals: chosen from each exhibit's
   drawing); the hit box is unchanged and stays outlined. Breaking one pops up, for 1.8 s, a framed **picture of
   its memory, not a sentence**: only its year is written on it (« Souvenir du futur — imaginé » too for an
   imagined one). Screen readers hear « Photo : title (year) ». Under the wall, « Dernier objet retrouvé » keeps
   the title and a link to the exhibit in its room. The pictures (`_lib/pictures.ts`): the museum's real photo
   of the black hole, our own captures of the 3D visit's display cases for the twelve exhibits that have a 3D
   model, and for the others the exhibit's own drawing set on a lit plinth.
4b. **The ball is a small moon, and its light carries the years.** The years 2006 → 2046 follow its height: 2006
   at the paddle, 2046 at the top of the field, in between in a straight line, rounded. Its light trail leaves
   a year behind it every few centimetres, which fades. With reduced motion there is no trail, only one year
   beside the ball.
5. Three balls; the ball goes a little faster after each row; score and record. Lost or won, the souvenirs saved
   stay saved.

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
the photo's labels (`_lib/art.test.ts`), every brick's picture (`_lib/pictures.test.ts`, which also regenerates
the drawn ones with `MUR_PICTURES=write`), and the sounds and their switch (`_lib/sound.test.ts`). In a browser, `/mur?debug=1` exposes
`window.__mur()`, the game's state, to set up a scene for a test or a demo recording.

## Still to do

- A subdomain of its own, like the other challenges (`src/lib/subdomains.ts`, `vercel domains add`, a CNAME at
  Porkbun added by a human), and a section in the Jury Hub.
- Prepare the 5-minute presentation.
