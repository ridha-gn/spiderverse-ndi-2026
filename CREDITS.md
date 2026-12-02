# Crédits

## Code

- Code de l’équipe Spiderverse — licence MIT (voir [LICENSE](LICENSE)).
- Conçu avec l’aide de Claude Code (Anthropic).

## Bibliothèques

| Bibliothèque | Licence |
|---|---|
| Next.js, React | MIT |
| Tailwind CSS | MIT |
| Drizzle ORM | Apache-2.0 |
| @neondatabase/serverless | MIT |
| three.js (visite immersive uniquement) | MIT |
| Draco, décodeur de géométrie (Google, fourni avec three.js, servi depuis `public/draco/`) | Apache-2.0 |

## Polices

- Inter — Rasmus Andersson, SIL Open Font License 1.1 (servie localement par `next/font`).
- Bricolage Grotesque — Mathieu Triay, SIL Open Font License 1.1 (titres de l’espace logs, servie localement par `next/font`).

## Contenus et sources

Les sources des contenus factuels sont listées dans `src/content/sources.ts` et affichées dans l’application.

## Images et médias

- Logo «&nbsp;Bug attrapé&nbsp;» (toile d’araignée qui a attrapé un bug) — création originale de l’équipe
  Spiderverse, licence MIT. Source : `src/components/ui/logo-svg.ts`. Sans lien avec une franchise ou un
  personnage existant.

- Illustrations des œuvres du musée (comète, fusée, télescope…) — dessinées en code par l’équipe
  (`src/app/(app)/_components/ExhibitIcon.tsx`), licence MIT.

- Maquettes 3D de la visite immersive (35 objets, décors, textures) — modélisées en code par l’équipe
  (`src/app/immersion/_three/`), licence MIT. Dans onze vitrines, une partie de la maquette est remplacée par
  un vrai modèle ou une vraie carte, listés ci-dessous. L’inventaire complet est dans `docs/ASSETS_3D.md`.
- Sons de la visite immersive (pas, carillon) — synthétisés en code (`src/app/immersion/_three/sound.ts`),
  licence MIT. Aucun fichier audio.

### Modèles 3D et cartes de tiers (visite immersive)

Ces fichiers ne sont **pas** sous licence MIT : chacun garde sa licence d’origine. Ils sont dans
`public/models/`, avec un fichier `LICENSE.txt` par dossier (source, auteur, licence, modifications).
Récupérés le 2 décembre 2026.

| Fichier | Vitrine | Auteur et source | Licence |
|---|---|---|---|
| `espace-05/jwst.glb` | Le télescope Webb | NASA / Christopher R. Meaney — [NASA 3D Resources](https://github.com/nasa/NASA-3D-Resources) | Domaine public |
| `planete-03/aura.glb` | La couche d’ozone (satellite Aura) | NASA — [NASA 3D Resources](https://github.com/nasa/NASA-3D-Resources) | Domaine public |
| `terre/earth-colour.jpg` | Globes terrestres | NASA Earth Observatory, Reto Stöckli — Blue Marble Next Generation | Domaine public |
| `terre/earth-relief.jpg` | Globes terrestres | NASA Earth Observatory, données GEBCO | Domaine public |
| `terre/earth-night.jpg` | Le réseau mondial | NASA Earth Observatory, Joshua Stevens, données Suomi NPP VIIRS (Miguel Román) — Black Marble 2016 | Domaine public |
| `sante-01/cas9.glb` | CRISPR (Cas9, structure PDB 5F9R) | [NIH 3D, 3DPX-003784](https://3d.nih.gov/entries/3DPX-003784) | Domaine public |
| `sante-f2/hbs.glb` | Hémoglobine S (structure PDB 2HBS) | [NIH 3D, 3DPX-000211](https://3d.nih.gov/entries/3DPX-000211) | Domaine public |
| `planete-f1/coral.glb` | Corail corne de cerf, spécimen USNM 1171477 | Smithsonian Institution, National Museum of Natural History | CC0 |
| `societe-01/wheelchair_01*` | Fauteuil roulant | Garreth Dean — [Poly Haven](https://polyhaven.com/a/wheelchair_01) | CC0 |
| `societe-f1/vintage_microscope*` | Microscope | Luis José Fernández Rodríguez — [Poly Haven](https://polyhaven.com/a/vintage_microscope) | CC0 |
| `societe-03/screwdriver*`, `pliers*` | Tournevis et pince | PierreB3D — [Poly Haven](https://polyhaven.com/a/screwdriver) | CC0 |

La NASA, les NIH et la Smithsonian Institution ne soutiennent ni ne cautionnent ce projet ; aucun de leurs
logos n’est utilisé.

Aucun autre média pour l’instant. Chaque image, son ou vidéo ajouté doit être listé ici avec son auteur et sa licence.
