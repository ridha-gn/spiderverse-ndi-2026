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
- Le Mur de l’Oubli (`/mur` et l’écran de la visite 3D) : la balle en forme de lune, les années de sa traînée, les
  briques en objets de musée (fusée, satellite, globe, amphore, tableau, buste, parchemin, cristaux), le cadre des
  photos et les sons — dessinés et synthétisés en code par l’équipe (`src/app/(app)/mur/_lib/art.ts`, `sound.ts`),
  licence MIT. Aucun fichier audio.
- La salle du Mur de l’Oubli dans la visite 3D : la lune géante, le ciel étoilé et ses étoiles filantes, le chemin des
  années, les huit pièces de musée sur leurs socles, les cadres des photos et le tableau « Records du Mur » —
  modélisés en code par l’équipe (`src/app/immersion/_three/mur-hall.ts`), licence MIT ; sa musique, « La berceuse
  de la Lune » (clochettes, nappe, écho et résonance de grande salle), composée par l’équipe et synthétisée en code
  (`mur-song.ts`, `sound.ts`), licence MIT. Aucun fichier audio.
- La voix de l’hôtesse d’accueil dans la visite 3D (`public/voix/accueil/`, vingt et une phrases : l’accueil et l’enregistrement des visiteurs) : générée par l’équipe avec
  [ElevenLabs](https://elevenlabs.io) (modèle `eleven_multilingual_v2`, voix « Adina » de la bibliothèque de voix
  ElevenLabs, abonnement payant de l’équipe), à partir des phrases de `src/app/immersion/_lib/narration.ts`
  (`scripts/voice-receptionist.mjs`). Les fichiers sont servis par le musée lui-même : aucun appel à ElevenLabs
  pendant la visite.
- La voix de l’agent de sécurité dans la visite 3D (`public/voix/garde/`, quinze phrases) : générée par l’équipe avec
  [ElevenLabs](https://elevenlabs.io) (modèle `eleven_multilingual_v2`, voix « Marcel – Warm and Conversational » de
  la bibliothèque de voix ElevenLabs), à partir des répliques de `src/app/immersion/_lib/guard-lines.json`
  (`scripts/voice-guard.mjs`). Les fichiers sont servis par le musée lui-même : aucun appel à ElevenLabs pendant la
  visite.
- Les voix des deux hôtesses des salles des jeux dans la visite 3D, celle du Mur de l’Oubli (`public/voix/hotesse-mur/`)
  et celle du Casino des Souvenirs (`public/voix/hotesse-casino/`), six phrases chacune : générées par l’équipe avec
  [ElevenLabs](https://elevenlabs.io) (modèle `eleven_multilingual_v2`, deux voix françaises différentes de la
  bibliothèque de voix ElevenLabs, choisies par `scripts/voice-hostesses.mjs`), à partir des répliques de
  `src/app/immersion/_lib/hostess-lines.json`. Les fichiers sont servis par le musée lui-même : aucun appel à
  ElevenLabs pendant la visite.
- La musique du hall d’accueil dans la visite 3D, « Le hall s’éveille » (quelques clochettes lentes sur des accords
  doux, résonance du hall de marbre), composée par l’équipe et synthétisée en code (`accueil-song.ts`, `sound.ts`),
  licence MIT. Aucun fichier audio.
- Images des souvenirs du Mur de l’Oubli (`public/mur-photos/`) : les fichiers `.svg` sont les illustrations des
  œuvres ci-dessus, posées sur un socle éclairé (licence MIT) ; les douze fichiers `.jpg` sont des captures de
  notre propre visite 3D, faites par l’équipe, qui montrent les vitrines et leurs modèles 3D listés plus bas : chaque
  capture garde la licence du modèle qu’elle montre (par exemple CC BY-SA 3.0 IGO pour la comète 67P, CC BY 4.0
  pour la protéine Spike et AlphaFold, domaine public ou CC0 pour les autres) et le crédit de son auteur, dans le
  tableau ci-dessous. La photo du trou noir est celle de l’EHT (`espace-04/m87-eht.jpg`, ci-dessous).
- Icônes de l’interface (tasse de café, éclair, coche, croix, clé, étoile, chrono, lecture) — dessinées en code par
  l’équipe (`src/components/ui/Icon.tsx`), licence MIT. Elles remplacent les émojis.
- Titre en grandes lettres et dessins des salles de la version terminal (fusée, cœur, planète, écran,
  personnes) — dessinés en caractères par l’équipe (`src/app/terminal/art.ts`), licence MIT.

- Maquettes 3D de la visite immersive (35 objets, décors, escalier, portail, musée en miniature, lampe torche et son faisceau, gant et manche du visiteur, objets de la quête secrète : feuillets pliés, vitrine à digicode, carte d’accès, établi, lampe d’atelier et plaque gravée, panneau du mur, escalier dérobé, porte blindée et son lecteur de carte, salle ronde des Archives Oubliées, Noyau de Mémoire, fragments de verre et anneau des années, textures) — modélisées en code par l’équipe
  (`src/app/immersion/_three/`), licence MIT. Dans seize vitrines, une partie de la maquette est remplacée par
  un vrai modèle, une vraie carte ou une vraie image, listés ci-dessous. L’inventaire complet est dans `docs/ASSETS_3D.md`.
- Sons de la visite immersive (pas selon le sol, saut et réception, glissade, interrupteur de la lampe, papier, touches, verrou, panneau de pierre, lecteur de carte et porte blindée de la quête secrète, réveil du Noyau de Mémoire, ambiance de chaque salle et des Archives Oubliées, son de chaque vitrine,
  signaux de l’interface) — tous synthétisés en code par l’équipe (`src/app/immersion/_three/sound.ts`,
  recettes dans `soundscape.ts`), licence MIT. Aucun fichier audio. Ce sont des évocations artistiques :
  aucun n’est un enregistrement réel ni une sonification de données scientifiques.
- Casino des Souvenirs — 2046 : musique (nappe de synthétiseurs, darbouka au rythme maqsoum, phrase en mode
  Hijaz, écho de grande salle calculé en code), effets sonores de chaque jeu, zellige (étoile à huit branches), porte bleue de Sidi Bou Saïd, lanternes de cuivre,
  dos des cartes — tous créés en code par l’équipe (`src/app/(app)/table/_lib/music.ts`, `sound.ts`,
  `src/app/immersion/_lib/zellige.ts`, `_three/casino-decor.ts`, `_three/textures.ts`), licence MIT. Aucun
  fichier audio ni image importés ; ce sont des évocations, pas des reproductions d’œuvres existantes.

### Modèles 3D et cartes de tiers (visite immersive)

Ces fichiers ne sont **pas** sous licence MIT : chacun garde sa licence d’origine. Ils sont dans
`public/models/`, avec un fichier `LICENSE.txt` par dossier (source, auteur, licence, modifications).
Récupérés le 2 décembre 2026. Dans la visite, le crédit est aussi affiché sous la fiche de chaque vitrine
concernée (`src/app/immersion/credits.ts`). Les fichiers que nous avons convertis ou allégés l’ont été avec
`scripts/prepare-3d-assets.mjs`.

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
| `societe-f1/vintage_microscope*` | Microscope (vitrine de la Salle Société et établi de la Salle Santé) | Luis José Fernández Rodríguez — [Poly Haven](https://polyhaven.com/a/vintage_microscope) | CC0 |
| `societe-03/screwdriver*`, `pliers*` | Tournevis et pince | PierreB3D — [Poly Haven](https://polyhaven.com/a/screwdriver) | CC0 |
| `espace-01/67p.glb` | Comète 67P (forme mesurée par Rosetta) | ESA/Rosetta/NAVCAM — [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:67P-Churyumov-Gerasimenko.stl). Converti du format STL par l’équipe. | [CC BY-SA 3.0 IGO](https://creativecommons.org/licenses/by-sa/3.0/igo/) (le fichier converti reste sous cette licence) |
| `espace-04/m87-eht.jpg` | Première image d’un trou noir, M87* (aussi la photo de sa brique dans le Mur de l’Oubli) | EHT Collaboration — [ESO, eso1907a](https://www.eso.org/public/images/eso1907a/). Recadrée et réduite par l’équipe. | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `numerique-05/af-p69905.glb` | Structure prédite de l’hémoglobine alpha (AF-P69905-F1) | [AlphaFold Protein Structure Database](https://alphafold.ebi.ac.uk/entry/P69905), Google DeepMind et EMBL-EBI. Tracé de la chaîne réalisé par l’équipe à partir des coordonnées. | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `sante-05/spike.glb` | Protéine Spike du SARS-CoV-2 (structure PDB 6VSB, Wrapp et al., 2020) | [NIH 3D, 3DPX-013050](https://3d.nih.gov/entries/3DPX-013050), déposé par cruzp2 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `sante-02/poliovirus.glb` | Capside du poliovirus (structure PDB 2PLV) | [NIH 3D, 3DPX-002406](https://3d.nih.gov/entries/3DPX-002406). Simplifiée par l’équipe. | Domaine public |
| `terre/earth-clouds.jpg` | Nuages du globe terrestre | [Solar System Scope](https://www.solarsystemscope.com/textures/). Convertie en niveaux de gris par l’équipe. | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `hand/right.glb` | Main du visiteur (main droite articulée, 25 articulations) qui tient la lampe torche | « generic-hand », [WebXR Input Profiles](https://github.com/immersive-web/webxr-input-profiles), paquet `@webxr-input-profiles/assets` 1.0.20. Fichier inchangé ; la pose des doigts, le gant, la manche et la lampe sont réalisés par l’équipe. | MIT (texte dans `public/models/hand/LICENSE.txt`) |
| `accueil/receptionist.glb` | Personnage de l’accueil (hôtesse animée derrière le comptoir) | Avatar « Business_Female_01 » et onze animations de la [Microsoft Rocketbox Avatar Library](https://github.com/microsoft/Microsoft-Rocketbox), © 2020 Microsoft. Converti par l’équipe (`scripts/convert-receptionist.py`) : textures réduites (sauf le visage), 14 expressions du visage conservées, animations ajustées au squelette et raccourcies. Le choix des gestes, le regard, les clignements, le sourire et le mouvement des lèvres sont réalisés par l’équipe. | MIT (texte dans `public/models/accueil/LICENSE.txt`) |
| `cyber/guard.glb` | Agent de sécurité de la salle de sécurité (Cyber Escape) : il travaille au poste SOC-01, va prendre son café, accueille le visiteur, l’applaudit et lui apporte un café | Avatar « Security_Male_01 » et douze animations de la [Microsoft Rocketbox Avatar Library](https://github.com/microsoft/Microsoft-Rocketbox), © 2020 Microsoft. Converti par l’équipe (`scripts/convert-guard.py`) : textures réduites, 5 expressions du visage conservées, animations ajustées au squelette, marche rendue sur place ; la tasse est réalisée par l’équipe. Sa routine, ses déplacements, son bras tendu et son regard sont réalisés par l’équipe. | MIT (texte dans `public/models/cyber/LICENSE.txt`) |
| `hotesses/mur.glb`, `hotesses/casino.glb` | Hôtesses de deux salles des jeux de la visite en 3D (Le Mur de l’Oubli, le Casino des Souvenirs) : elles accueillent le visiteur et lui expliquent le jeu | Avatars « Female_Adult_04 » et « Female_Adult_03 » et onze animations de la [Microsoft Rocketbox Avatar Library](https://github.com/microsoft/Microsoft-Rocketbox), © 2020 Microsoft. Convertis par l’équipe (`scripts/convert-hostess.py`) : textures réduites (sauf le visage), 14 expressions du visage conservées, animations ajustées au squelette. Le choix des gestes, le regard, les clignements, le sourire et le mouvement des lèvres sont réalisés par l’équipe. | MIT (texte dans `public/models/hotesses/LICENSE.txt`) |
| `casino/roulette.glb` | Roulette de la salle du casino de la visite en 3D (Casino des Souvenirs) | « Roulette Wheel » par sipulitrader — [Sketchfab](https://sketchfab.com/3d-models/roulette-wheel-841a9636a82f49d9b66f0add39b0df1a) ; modifié par l’équipe : cylindre tournant et cuvette séparés, texture de la couronne des numéros retirée (remplacée par une couronne dessinée en code), texture du bois réencodée, modèle ramené à 80 cm de diamètre, géométrie compressée (Draco) — `scripts/prepare-casino-models.py`. | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) (détails dans `public/models/casino/LICENSE.txt`) |
| `casino/slot-machine.glb` | Machine à sous de la salle du casino de la visite en 3D (Casino des Souvenirs), sur laquelle se joue le « Jackpot Souvenir » | « Slot-machine » par nermin — [Sketchfab](https://sketchfab.com/3d-models/slot-machine-b853ed93538a4405949800ab501606d8) ; modifié par l’équipe : une seule des deux machines conservée, rouleaux retirés (redessinés en code), textures de l’enseigne, de l’écran, de la vitre basse et des boutons retirées (textes anglais et logo remplacés par nos propres visuels en français), levier séparé de son socle, textures réduites, modèle converti en mètres, géométrie compressée (Draco) — `scripts/prepare-casino-models.py`. | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) (détails dans `public/models/casino/LICENSE.txt`) |

La NASA, l’ESA, l’ESO, les NIH, la Smithsonian Institution, Google DeepMind, l’EMBL-EBI et Microsoft ne soutiennent ni
ne cautionnent ce projet ; aucun de leurs logos n’est utilisé.

Les neuf images du mur de vidéosurveillance de la salle de sécurité (`public/cyber-escape/cctv/*.jpg`) sont des
captures de notre propre visite 3D du musée, faites par l’équipe Spiderverse ; licence MIT comme le reste du projet.

Aucun autre média pour l’instant. Chaque image, son ou vidéo ajouté doit être listé ici avec son auteur et sa licence.
