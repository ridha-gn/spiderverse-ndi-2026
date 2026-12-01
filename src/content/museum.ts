// The museum's content: rooms, exhibits and questions (docs/MUSEUM_SPEC.md).
//
// HOW TO ADD AN EXHIBIT (no coding knowledge needed):
//   1. Add its source to sources.ts first.
//   2. Copy an existing block in EXHIBITS below and change the text.
//   3. kind "reel"  = it really happened between 2006 and 2026 (source = proof).
//      kind "futur" = imagined, 2027–2046 (source = the REAL research it grows from).
//   4. Put your name in checkedBy only after you opened the source and compared.
//   5. Run `npm test`: it tells you if something is missing or inconsistent.
//
// Typography: put a non-breaking space before ? ! : ; and inside « » (copy one from an existing text).

import type { SourceId } from "./sources";

export type RoomSlug = "sante" | "planete" | "numerique" | "espace" | "societe";

export type Room = {
  slug: RoomSlug;
  name: string;
  /** One or two sentences shown at the top of the room. */
  intro: string;
  /** Drawing on the room's door in the rotunda. */
  icon: IconName;
};

/** Visit order. A room appears as « Bientôt » until it has exhibits. */
export const ROOMS: Room[] = [
  {
    slug: "espace",
    name: "Salle Espace",
    intro:
      "En vingt ans, l’humanité s’est posée sur une comète, a entendu l’Univers vibrer et a vu ce que personne n’avait jamais vu. Voici comment.",
    icon: "telescope",
  },
  { slug: "sante", name: "Salle Santé", intro: "Soigner mieux, plus tôt, et partout.", icon: "coeur" },
  { slug: "planete", name: "Salle Planète", intro: "Des solutions pour le climat, l’énergie et le vivant.", icon: "feuille" },
  { slug: "numerique", name: "Salle Numérique", intro: "Des outils et des savoirs ouverts à toutes et tous.", icon: "reseau" },
  { slug: "societe", name: "Salle Société", intro: "Des aventures humaines qui ont changé nos vies.", icon: "personnes" },
];

/** Drawings available for exhibits and room doors (see ExhibitIcon.tsx). */
export type IconName =
  | "comete" | "onde" | "fusee" | "trou-noir" | "telescope" | "pousse" | "antenne"
  | "coeur" | "vaccin" | "adn" | "bouclier"
  | "soleil" | "feuille" | "eolienne" | "terre" | "vague" | "patte" | "accord" | "goutte"
  | "telephone" | "reseau" | "cadenas" | "puce" | "livre" | "molecule"
  | "personnes" | "ecole" | "outil" | "ampoule" | "loupe";

export type Exhibit = {
  /** Unique id, e.g. "espace-01" (real) or "espace-f1" (futur). Never reuse or rename one. */
  id: string;
  room: RoomSlug;
  kind: "reel" | "futur";
  /** 2006–2026 for "reel", 2027–2046 for "futur". */
  year: number;
  title: string;
  /** The museum label: 40–60 words. */
  cartel: string;
  /** « En savoir plus »: optional, 120 words max. */
  story?: string;
  icon: IconName;
  /** "reel": the proof. "futur": the real research the imagined future grows from. */
  source: SourceId;
  /** "futur" only: one sentence on what already exists today (from the source). */
  seed?: string;
  /** Teammate who opened the source and compared. null = not verified by a human yet. */
  checkedBy: string | null;
};

export type Question = {
  id: string;
  /** id of the "futur" exhibit this question brings back. */
  restores: string;
  /** id of the "reel" exhibit (same room) the question is about. */
  about: string;
  prompt: string;
  /** Exactly one option has correct: true. Feedback is shown after the answer. */
  options: { label: string; correct: boolean; feedback: string }[];
  /** Shown when the souvenir is saved: how the real success leads to the imagined future. */
  link: string;
};

export const EXHIBITS: Exhibit[] = [
  {
    id: "espace-01",
    room: "espace",
    kind: "reel",
    year: 2014,
    title: "Philae se pose sur une comète",
    cartel:
      "Le 12 novembre 2014, après un voyage de dix ans à travers le Système solaire, le petit robot Philae, largué par la sonde européenne Rosetta, se pose sur une comète. C’est une première dans l’histoire de l’exploration spatiale.",
    story:
      "L’atterrissage ne s’est pas passé comme prévu : Philae a rebondi d’un site à un autre avant de s’immobiliser. Il a tout de même transmis des mesures sur la surface de la comète et sa température. Une première n’a pas besoin d’être parfaite pour compter.",
    icon: "comete",
    source: "esa-philae",
    checkedBy: null,
  },
  {
    id: "espace-02",
    room: "espace",
    kind: "reel",
    year: 2015,
    title: "On entend l’Univers vibrer",
    cartel:
      "Le 14 septembre 2015, les deux détecteurs de l’expérience LIGO, aux États-Unis, captent pour la première fois des ondes gravitationnelles : d’infimes vibrations de l’espace, nées de la fusion de deux trous noirs. Einstein les avait prédites un siècle plus tôt.",
    story:
      "Les deux détecteurs sont installés dans deux États éloignés, la Louisiane et l’État de Washington : le même signal a été capté aux deux endroits. La découverte est annoncée le 11 février 2016. Elle ouvre une nouvelle façon d’observer l’Univers : non plus seulement le voir, mais aussi l’écouter.",
    icon: "onde",
    source: "ligo-ondes-gravitationnelles",
    checkedBy: null,
  },
  {
    id: "espace-03",
    room: "espace",
    kind: "reel",
    year: 2015,
    title: "Une fusée revient se poser",
    cartel:
      "Le 21 décembre 2015, après avoir envoyé onze satellites en orbite, le premier étage d’une fusée Falcon 9 revient se poser debout à Cap Canaveral, en Floride. C’est la première fois qu’une fusée ayant servi à atteindre l’orbite est récupérée intacte.",
    story:
      "Environ deux minutes après le décollage, le premier étage s’est séparé du reste de la fusée, a rallumé ses moteurs et a fait demi-tour vers la côte de Floride. Une fusée que l’on récupère est une fusée qui peut resservir, au lieu d’être perdue à chaque vol.",
    icon: "fusee",
    source: "planetary-falcon9",
    checkedBy: null,
  },
  {
    id: "espace-04",
    room: "espace",
    kind: "reel",
    year: 2019,
    title: "La première image d’un trou noir",
    cartel:
      "Le 10 avril 2019, des scientifiques du monde entier dévoilent la toute première image d’un trou noir, au centre de la galaxie M87, à 55 millions d’années-lumière. Pour l’obtenir, ils ont relié huit radiotélescopes répartis sur toute la planète.",
    story:
      "Aucun télescope seul n’était assez grand. En combinant huit observatoires éloignés, l’Event Horizon Telescope se comporte comme un instrument de la taille de la Terre. Les observations datent de 2017 ; il a fallu deux ans de travail collectif pour en tirer une image.",
    icon: "trou-noir",
    source: "eso-trou-noir",
    checkedBy: null,
  },
  {
    id: "espace-05",
    room: "espace",
    kind: "reel",
    year: 2022,
    title: "Le télescope Webb ouvre les yeux",
    cartel:
      "Le 12 juillet 2022, le télescope spatial James Webb livre ses premières images en couleur et révèle un Univers jamais vu avec autant de détails. Ce programme international réunit les agences spatiales américaine, européenne et canadienne. Webb observe le ciel en lumière infrarouge.",
    icon: "telescope",
    source: "esa-webb",
    checkedBy: null,
  },
  {
    id: "espace-f1",
    room: "espace",
    kind: "futur",
    year: 2038,
    title: "La première salade lunaire",
    cartel:
      "Dans le futur que nous avons aperçu, les habitants d’une base lunaire récolteraient leurs premiers légumes, cultivés dans le sol même de la Lune. Un repas tout simple, partagé très loin de la Terre.",
    icon: "pousse",
    source: "nasa-plantes-sol-lunaire",
    seed: "En 2022, des scientifiques ont réussi à faire germer et pousser des plantes dans de la terre lunaire rapportée par les missions Apollo.",
    checkedBy: null,
  },
  {
    id: "espace-f2",
    room: "espace",
    kind: "futur",
    year: 2041,
    title: "L’observatoire de la face cachée",
    cartel:
      "Dans le futur que nous avons aperçu, un grand radiotélescope installé sur la face cachée de la Lune écouterait les tout premiers âges de l’Univers, à l’abri des ondes radio de la Terre.",
    icon: "antenne",
    source: "bnl-lusee-night",
    seed: "Un premier instrument, LuSEE-Night, est en préparation pour capter des ondes radio très anciennes depuis la face cachée de la Lune.",
    checkedBy: null,
  },
];

export const QUESTIONS: Question[] = [
  {
    id: "q-espace-1",
    restores: "espace-f1",
    about: "espace-03",
    prompt: "Qu’a réussi une fusée pour la première fois en décembre 2015 ?",
    options: [
      {
        label: "Revenir se poser debout après avoir mis des satellites en orbite",
        correct: true,
        feedback: "Exact ! Une fusée qui revient peut resservir.",
      },
      {
        label: "Emmener un équipage jusqu’à Mars",
        correct: false,
        feedback: "Pas encore : personne n’est allé sur Mars. Relisez « Une fusée revient se poser ».",
      },
      {
        label: "Faire le tour du Soleil",
        correct: false,
        feedback: "Ce n’est pas cela. L’indice est dans « Une fusée revient se poser », un peu plus haut.",
      },
    ],
    link: "Des fusées qui resservent rendent le voyage plus accessible : de quoi imaginer, un jour, un potager sur la Lune.",
  },
  {
    id: "q-espace-2",
    restores: "espace-f2",
    about: "espace-04",
    prompt: "Comment a-t-on obtenu la première image d’un trou noir ?",
    options: [
      {
        label: "Avec un seul télescope géant",
        correct: false,
        feedback: "Aucun télescope seul n’était assez grand. Relisez « La première image d’un trou noir ».",
      },
      {
        label: "En reliant huit radiotélescopes répartis sur la planète",
        correct: true,
        feedback: "Exact ! Ensemble, ils forment un instrument grand comme la Terre.",
      },
      {
        label: "Avec une sonde envoyée tout près du trou noir",
        correct: false,
        feedback: "Il est bien trop loin : 55 millions d’années-lumière. L’indice est dans « La première image d’un trou noir ».",
      },
    ],
    link: "Relier des télescopes éloignés, c’est voir plus loin ensemble : la même idée qui mènerait un jour jusqu’à la face cachée de la Lune.",
  },
];

// ---- Helpers used by the pages -------------------------------------------

export const exhibitsOf = (room: RoomSlug, kind?: Exhibit["kind"]) =>
  EXHIBITS.filter((e) => e.room === room && (!kind || e.kind === kind)).sort((a, b) => a.year - b.year);

/** Rooms that have at least one exhibit, in visit order. */
export const openRooms = () => ROOMS.filter((r) => exhibitsOf(r.slug).length > 0);

export const findRoom = (slug: string) => ROOMS.find((r) => r.slug === slug);

export const findExhibit = (id: string) => EXHIBITS.find((e) => e.id === id);

export const questionFor = (futurId: string) => QUESTIONS.find((q) => q.restores === futurId);

/** Every souvenir du futur of the open rooms, in visit order. */
export const allSouvenirs = () => openRooms().flatMap((r) => exhibitsOf(r.slug, "futur"));

/** The room after `slug` in the visit, or null when it is the last one. */
export function nextRoom(slug: RoomSlug): Room | null {
  const rooms = openRooms();
  const index = rooms.findIndex((r) => r.slug === slug);
  return index >= 0 && index < rooms.length - 1 ? rooms[index + 1] : null;
}
