# National subject — « Le Musée qui s'efface »

Spec: `docs/MUSEUM_SPEC.md` · Address: https://spiderverse-ndi.xyz

A museum of humanity's successes, 2006–2046: rooms of real, sourced successes, and fading
« souvenirs du futur » (clearly labelled as imagined) that the visitor saves by answering questions.

## Where the code lives

| Folder | What it does |
|---|---|
| `src/app/(app)/` | The museum's pages: entrance, map, rooms, ticket (this folder) |
| `src/content/` | Rooms, exhibits, questions (`museum.ts`) and every source (`sources.ts`) |
| `src/app/api/expositions/` | The museum as JSON (`API /expositions`) |
| `src/app/immersion/` | The immersive 3D visit (`docs/MUSEUM_SPEC.md` §13) |

## Link with the other challenges

- **Logs** (« Un café, deux sucres, trois erreurs dans les logs »): the museum is the site being
  watched. Each part logs under its own name (`Musée · Salle`, `Musée · Souvenirs`, `Musée · Billet`,
  `API /expositions`…). The footer links to https://un-cafe-deux-sucres.spiderverse-ndi.xyz.
- **curl-moi ça**: the same rooms and exhibits, as text for a terminal (`src/app/terminal/`).

## Git

Changes to the museum go on their own branch and pull request, with commits labelled `musee`
(e.g. `feat(musee): …`). See CLAUDE.md §2.
