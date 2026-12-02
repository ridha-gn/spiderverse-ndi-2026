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
  (`src/app/immersion/_three/`), licence MIT. Aucun fichier 3D tiers pour l’instant ; l’inventaire et le plan
  de remplacement par des modèles libres (NASA, NIH 3D, Smithsonian, Poly Haven…) sont dans
  `docs/ASSETS_3D.md`.
- Sons de la visite immersive (pas, carillon) — synthétisés en code (`src/app/immersion/_three/sound.ts`),
  licence MIT. Aucun fichier audio.

Aucun autre média pour l’instant. Chaque image, son ou vidéo ajouté doit être listé ici avec son auteur et sa licence.
