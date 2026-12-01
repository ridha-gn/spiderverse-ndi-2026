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
  { slug: "sante", name: "Salle Santé", intro:
      "Des maladies qui reculent, des vaccins inédits, des enfants qui vivent plus longtemps : vingt ans de progrès pour la santé de toutes et tous.", icon: "coeur" },
  { slug: "planete", name: "Salle Planète", intro:
      "Un accord mondial pour le climat, une énergie solaire devenue abordable, des espèces qui reviennent : la preuve qu’agir pour la planète, cela fonctionne.", icon: "feuille" },
  { slug: "numerique", name: "Salle Numérique", intro:
      "Un ordinateur à petit prix, un Web plus sûr, des savoirs partagés librement : quand le numérique s’ouvre à toutes et tous.", icon: "reseau" },
  { slug: "societe", name: "Salle Société", intro:
      "Des droits reconnus, des objectifs communs, des voisins qui réparent ensemble : des aventures humaines qui ont changé nos vies.", icon: "personnes" },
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
  {
    id: "sante-01",
    room: "sante",
    kind: "reel",
    year: 2012,
    title: "CRISPR, les ciseaux qui réécrivent l’ADN",
    cartel:
      "En 2012, Emmanuelle Charpentier, née en France, et Jennifer Doudna, née aux États-Unis, découvrent les « ciseaux génétiques » CRISPR/Cas9. Cet outil permet de modifier l’ADN avec une très grande précision. Il ouvre la voie à de nouveaux traitements contre des cancers et des maladies héréditaires. En 2020, il leur vaut le prix Nobel de chimie.",
    story:
      "Tout commence par une surprise. En étudiant une bactérie, Streptococcus pyogenes, Emmanuelle Charpentier découvre une molécule inconnue, qui fait partie du très ancien système de défense des bactéries contre les virus. Elle publie cette découverte en 2011 et s’associe la même année à la biochimiste Jennifer Doudna. Ensemble, elles recréent ces ciseaux en éprouvette, les simplifient, puis montrent qu’on peut les programmer pour couper n’importe quelle molécule d’ADN à un endroit choisi. Emmanuelle Charpentier, née en 1968 à Juvisy-sur-Orge, a obtenu son doctorat à l’Institut Pasteur, à Paris, en 1995.",
    icon: "adn",
    source: "nobel-chimie-2020",
    checkedBy: null,
  },
  {
    id: "sante-02",
    room: "sante",
    kind: "reel",
    year: 2020,
    title: "L’Afrique libérée du poliovirus sauvage",
    cartel:
      "Le 25 août 2020, la Région africaine de l’OMS est certifiée exempte de poliovirus sauvage, après quatre années sans aucun cas. Cette victoire est celle des gouvernements, des agents de santé, des bénévoles et des parents des 47 pays de la région, qui ont agi ensemble pour faire vacciner les enfants.",
    story:
      "Avec cette étape, 5 des 6 régions de l’OMS, qui représentent plus de 90 % de la population mondiale, sont exemptes de poliovirus sauvage. En 2020, sa transmission ne se poursuivait plus que dans deux pays, le Pakistan et l’Afghanistan. Ce succès profite à toute la santé : selon l’OMS, le programme contre la poliomyélite a renforcé la vaccination contre d’autres maladies et aidé la région à répondre à la COVID-19. Pour conserver cette victoire, l’OMS et ses partenaires invitent à poursuivre la vaccination et à rester vigilants.",
    icon: "bouclier",
    source: "oms-polio-afrique",
    checkedBy: null,
  },
  {
    id: "sante-03",
    room: "sante",
    kind: "reel",
    year: 2021,
    title: "Un premier vaccin contre le paludisme",
    cartel:
      "Le 6 octobre 2021, l’OMS recommande pour la première fois l’utilisation à grande échelle d’un vaccin contre le paludisme, le RTS,S, pour les enfants d’Afrique subsaharienne. Fruit de 30 années de recherche, il avait d’abord bénéficié à plus de 800 000 enfants au Ghana, au Kenya et au Malawi.",
    story:
      "La recommandation s’appuie sur un programme pilote mené depuis 2019 sous la direction des ministères de la Santé du Ghana, du Kenya et du Malawi. Plus de 2,3 millions de doses y ont été administrées, avec un profil d’innocuité favorable. Résultat observé : une réduction de 30 % des cas graves et mortels de paludisme, même là où les moustiquaires sont déjà largement utilisées. Le vaccin est donné en 4 doses aux enfants à partir de 5 mois. Selon le directeur général de l’OMS, associé aux outils existants, il pourrait sauver des dizaines de milliers de jeunes vies chaque année.",
    icon: "vaccin",
    source: "oms-vaccin-paludisme",
    checkedBy: null,
  },
  {
    id: "sante-04",
    room: "sante",
    kind: "reel",
    year: 2022,
    title: "La survie des enfants à un niveau record",
    cartel:
      "En 2022, le nombre de décès d’enfants de moins de 5 ans dans le monde n’a jamais été aussi bas : il a baissé de 51 % depuis 2000, selon un rapport de l’ONU publié en mars 2024. Derrière ce progrès, il y a des sages-femmes, des vaccinateurs et des soignants de proximité.",
    story:
      "Le rapport est préparé par un groupe des Nations Unies piloté par l’UNICEF, avec l’OMS et la Banque mondiale. Il estime à 4,9 millions le nombre de décès d’enfants de moins de 5 ans en 2022 : le chemin continue, mais ce nombre n’a jamais été aussi bas. Certains pays ont progressé encore plus vite : le Cambodge, le Malawi, la Mongolie et le Rwanda ont fait baisser leur taux de mortalité des moins de 5 ans de plus de 75 % depuis 2000. Les outils qui sauvent des vies sont connus : vaccination, personnel qualifié à la naissance, soins de santé primaires.",
    icon: "coeur",
    source: "oms-survie-enfants",
    checkedBy: null,
  },
  {
    id: "sante-05",
    room: "sante",
    kind: "reel",
    year: 2023,
    title: "Le Nobel des vaccins à ARN messager",
    cartel:
      "En 2023, le prix Nobel de médecine récompense Katalin Karikó et Drew Weissman. Leurs découvertes, publiées dès 2005, ont permis de mettre au point des vaccins à ARN messager efficaces contre la COVID-19. Deux de ces vaccins ont été approuvés dès décembre 2020, après avoir été développés à une vitesse record.",
    story:
      "Dans les années 1990, la biochimiste hongroise Katalin Karikó veut faire de l’ARN messager un traitement, même si elle peine à convaincre les financeurs. À l’université de Pennsylvanie, elle s’associe à l’immunologiste Drew Weissman. Ensemble, ils découvrent qu’en modifiant les « bases » de l’ARN messager, on supprime presque toute réaction inflammatoire. Quinze ans plus tard, cette idée permet de créer des vaccins contre la COVID-19 en un temps record. Selon l’Assemblée Nobel, les vaccins contre la COVID-19 ont sauvé des millions de vies. À l’avenir, cette technologie pourrait aussi aider à traiter certains cancers.",
    icon: "molecule",
    source: "nobel-medecine-2023",
    checkedBy: null,
  },
  {
    id: "sante-f1",
    room: "sante",
    kind: "futur",
    year: 2032,
    title: "Le dernier ver de Guinée",
    cartel:
      "Dans le futur que nous avons aperçu, la maladie du ver de Guinée aurait disparu de la planète. Dans les derniers villages touchés, chacun filtrerait son eau et protégerait les points d’eau. Une maladie serait ainsi vaincue sans vaccin ni médicament, grâce à l’eau propre, à la vigilance et à l’entraide entre voisins.",
    icon: "goutte",
    source: "oms-dracunculose",
    seed: "Selon l’OMS, la maladie du ver de Guinée (dracunculose) est sur le point d’être éradiquée : on estimait à 3,5 millions le nombre de cas au milieu des années 1980, contre 14 cas humains signalés en 2023.",
    checkedBy: null,
  },
  {
    id: "sante-f2",
    room: "sante",
    kind: "futur",
    year: 2040,
    title: "Les ciseaux génétiques, un soin courant",
    cartel:
      "Dans le futur que nous avons aperçu, les ciseaux génétiques seraient devenus un soin courant. Des enfants nés avec une maladie héréditaire du sang, comme la drépanocytose, seraient soignés près de chez eux, sur tous les continents. Les équipes médicales partageraient leur savoir-faire d’un pays à l’autre, et les familles retrouveraient une vie plus légère.",
    icon: "adn",
    source: "fda-casgevy",
    seed: "Le 8 décembre 2023, l’agence américaine des médicaments (FDA) a approuvé Casgevy, le premier traitement autorisé par cette agence à utiliser les ciseaux génétiques CRISPR/Cas9, pour soigner la drépanocytose chez des patients de 12 ans et plus.",
    checkedBy: null,
  },
  {
    id: "planete-01",
    room: "planete",
    kind: "reel",
    year: 2015,
    title: "L’Accord de Paris, un cap commun",
    cartel:
      "Le 12 décembre 2015, à Paris, les dirigeants du monde réunis pour la COP21 adoptent un accord historique pour le climat. Leur cap commun : limiter le réchauffement de la planète à 2 °C, et même viser 1,5 °C. Tous les cinq ans, les pays réévaluent leurs engagements pour aller plus loin.",
    story:
      "L’Accord de Paris est un traité international juridiquement contraignant, entré en vigueur le 4 novembre 2016. Il fonctionne par cycles de cinq ans : chaque pays présente un plan d’action national révisé, appelé « contribution déterminée au niveau national ». L’Accord prévoit aussi des ressources financières pour aider les pays en développement. Pour les Nations Unies, il marque le début d’une transition vers un monde à zéro émission nette.",
    icon: "accord",
    source: "onu-accord-paris",
    checkedBy: null,
  },
  {
    id: "planete-02",
    room: "planete",
    kind: "reel",
    year: 2020,
    title: "Le solaire devient une énergie bon marché",
    cartel:
      "En dix ans, l’électricité solaire est devenue beaucoup moins chère : entre 2010 et 2020, le coût de l’électricité produite par les grandes centrales photovoltaïques a baissé de 85 %. En 2020, 62 % des nouvelles capacités d’électricité renouvelable coûtaient déjà moins cher que la moins chère des nouvelles centrales à combustibles fossiles.",
    story:
      "Ces chiffres viennent de l’Agence internationale pour les énergies renouvelables (IRENA). Elle explique cette baisse par des technologies qui s’améliorent régulièrement, des économies d’échelle, des chaînes d’approvisionnement compétitives et l’expérience grandissante des porteurs de projets. Entre 2000 et 2020, la capacité mondiale de production d’électricité renouvelable a été multipliée par 3,7 : elle est passée de 754 à 2 799 gigawatts.",
    icon: "soleil",
    source: "irena-couts-renouvelables",
    checkedBy: null,
  },
  {
    id: "planete-03",
    room: "planete",
    kind: "reel",
    year: 2023,
    title: "La couche d’ozone se reconstitue",
    cartel:
      "Bonne nouvelle venue du ciel : en janvier 2023, un groupe d’experts parrainé par les Nations Unies confirme que la couche d’ozone, notre bouclier contre les rayons ultraviolets nocifs du soleil, est en voie de reconstitution. Grâce au Protocole de Montréal, près de 99 % des substances interdites qui détruisent l’ozone ont été éliminées.",
    story:
      "Le Protocole de Montréal est un accord mondial entré en vigueur en 1989. Si les politiques actuelles restent en place, la couche d’ozone devrait retrouver ses valeurs de 1980 vers 2066 au-dessus de l’Antarctique, 2045 au-dessus de l’Arctique et 2040 dans le reste du monde. Autre bonne nouvelle : l’Amendement de Kigali, conclu en 2016, réduit progressivement certains gaz à effet de serre, les HFC.",
    icon: "bouclier",
    source: "pnue-couche-ozone",
    checkedBy: null,
  },
  {
    id: "planete-04",
    room: "planete",
    kind: "reel",
    year: 2024,
    title: "Le grand retour du lynx ibérique",
    cartel:
      "En 2001, il ne restait que 62 lynx ibériques adultes. En 2022, on en comptait 648 ! Le 20 juin 2024, l’UICN annonce que ce félin n’est plus classé « En danger » mais « Vulnérable » sur sa Liste rouge des espèces menacées. La preuve que protéger la nature, cela fonctionne.",
    story:
      "Aujourd’hui, la population totale, jeunes compris, est estimée à plus de 2 000 lynx. Depuis 2010, plus de 400 lynx ibériques ont été réintroduits au Portugal et en Espagne. Les équipes ont aussi protégé et restauré les maquis et les forêts méditerranéens, et augmenté l’abondance de sa proie, le lapin européen. L’espèce reste fragile : les efforts continuent.",
    icon: "patte",
    source: "uicn-lynx-iberique",
    checkedBy: null,
  },
  {
    id: "planete-05",
    room: "planete",
    kind: "reel",
    year: 2026,
    title: "Un traité pour protéger la haute mer",
    cartel:
      "Le 17 janvier 2026, le « Traité sur la haute mer » entre en vigueur. Il concerne un espace immense : les deux tiers de l’Océan, des zones qui ne relèvent de la juridiction d’aucun pays. Grâce à lui, il devient possible d’y créer des aires marines protégées. Un succès majeur de la coopération entre les nations.",
    story:
      "Ce traité, aussi appelé « accord BBNJ », est entré en vigueur 120 jours après avoir atteint le seuil de 60 ratifications. Il complète la Convention des Nations unies sur le droit de la mer, adoptée en 1982. Il prévoit des évaluations d’impact environnemental pour les activités humaines en haute mer. Il contribuera aussi à un objectif mondial : protéger au moins 30 % de l’océan d’ici à 2030.",
    icon: "vague",
    source: "france-traite-haute-mer",
    checkedBy: null,
  },
  {
    id: "planete-f1",
    room: "planete",
    kind: "futur",
    year: 2030,
    title: "30 % de la planète protégée",
    cartel:
      "Dans le futur que nous avons aperçu, les pays du monde tiendraient la promesse faite à Montréal : au moins 30 % des terres et des océans seraient protégés. De grandes aires marines verraient le jour jusqu’en haute mer, les forêts reprendraient des forces, et chacun pourrait voir la nature revenir près de chez soi.",
    icon: "feuille",
    source: "pnue-cop15-biodiversite",
    seed: "Le 19 décembre 2022, à Montréal, la COP15 s’est terminée par l’adoption d’un cadre mondial pour la biodiversité, qui vise notamment à conserver au moins 30 % des terres, des zones côtières et des océans d’ici à 2030.",
    checkedBy: null,
  },
  {
    id: "planete-f2",
    room: "planete",
    kind: "futur",
    year: 2039,
    title: "L’énergie des étoiles s’allume en France",
    cartel:
      "Dans le futur que nous avons aperçu, la grande machine ITER, dans les Bouches-du-Rhône, réaliserait ses premières expériences avec le deutérium et le tritium, le combustible de la fusion. Des scientifiques du monde entier y apprendraient à maîtriser l’énergie des étoiles, et ouvriraient la voie aux centrales de demain, sans CO2.",
    icon: "ampoule",
    source: "iter-en-quelques-mots",
    seed: "En France, plus de trente pays construisent ensemble ITER, le plus grand tokamak jamais conçu, pour démontrer que la fusion, l’énergie du Soleil et des étoiles, peut devenir une source d’énergie à grande échelle sans émission de CO2 ; sa feuille de route prévoit le démarrage d’une phase d’exploitation deutérium-tritium en 2039.",
    checkedBy: null,
  },
  {
    id: "numerique-01",
    room: "numerique",
    kind: "reel",
    year: 2012,
    title: "Un ordinateur à 35 dollars pour apprendre",
    cartel:
      "Le 29 février 2012, un ordinateur de la taille d’une carte de crédit est lancé au prix de 35 dollars : le Raspberry Pi. En février 2020, plus de 30 millions d’exemplaires avaient déjà été vendus dans le monde. On s’en sert partout pour apprendre, enseigner et fabriquer toutes sortes d’objets ingénieux.",
    story:
      "Autour de ce petit ordinateur, des passionnés organisent des « Raspberry Jams » : des rencontres où des personnes de tous âges découvrent ensemble la création numérique, dans une ambiance amicale et ouverte à tous. Pour le huitième anniversaire du Raspberry Pi, en 2020, au moins 118 événements de ce type étaient prévus dans 35 pays, sur 6 continents.",
    icon: "puce",
    source: "raspberry-pi-anniversaire",
    checkedBy: null,
  },
  {
    id: "numerique-02",
    room: "numerique",
    kind: "reel",
    year: 2015,
    title: "La sécurité du Web devient gratuite",
    cartel:
      "Le 14 septembre 2015, Let’s Encrypt met en ligne son premier certificat : une sorte de carte d’identité numérique qui permet à un site Web de protéger les échanges avec ses visiteurs. Ce service, porté par une organisation à but non lucratif, est gratuit, automatisé et ouvert. En 2020, il avait déjà délivré un milliard de certificats.",
    story:
      "Le but : que les connexions aux sites Web soient chiffrées, c’est-à-dire illisibles pour les curieux. Et cela a fonctionné : en cinq ans environ, la part des connexions chiffrées dans le monde est passée de moins de 30 % à environ 80 %, d’après les statistiques du navigateur Firefox.",
    icon: "cadenas",
    source: "lets-encrypt-dix-ans",
    checkedBy: null,
  },
  {
    id: "numerique-03",
    room: "numerique",
    kind: "reel",
    year: 2018,
    title: "Plus de la moitié de l’humanité connectée",
    cartel:
      "Fin 2018, un cap est franchi : pour la première fois, plus de la moitié de la population mondiale utilise Internet. L’UIT, l’institution des Nations Unies chargée des technologies de l’information et de la communication, l’estime à 51,2 % de la population, soit 3,9 milliards de personnes.",
    story:
      "Les progrès les plus rapides viennent des pays en développement : la part des personnes utilisant Internet y est passée de 7,7 % en 2005 à 45,3 % fin 2018. C’est en Afrique que la hausse a été la plus forte, de 2,1 % à 24,4 % sur la même période.",
    icon: "reseau",
    source: "uit-internet-2018",
    checkedBy: null,
  },
  {
    id: "numerique-04",
    room: "numerique",
    kind: "reel",
    year: 2020,
    title: "Une bibliothèque universelle du code source",
    cartel:
      "Le « code source » est le texte qui fait fonctionner un logiciel. Pour ne pas perdre ce savoir, Software Heritage le collecte, le préserve et le rend accessible à tous. En novembre 2020, cette bibliothèque initiée par Inria et soutenue par l’Unesco contient plus de 9 milliards de fichiers, issus de plus de 140 millions de projets.",
    story:
      "Parmi les trésors conservés : le code source du système de navigation d’Apollo 11, qui permit le premier pas sur la Lune, et celui du navigateur NCSA Mosaic, qui popularisa l’utilisation du Web. L’archive accueille aussi les codes utilisés par les scientifiques pour leurs recherches, afin qu’ils puissent être consultés et réutilisés.",
    icon: "livre",
    source: "cnrs-software-heritage",
    checkedBy: null,
  },
  {
    id: "numerique-05",
    room: "numerique",
    kind: "reel",
    year: 2022,
    title: "200 millions de protéines en accès libre",
    cartel:
      "Connaître la forme en 3D d’une protéine, l’une des molécules qui font fonctionner le vivant, aide beaucoup les chercheurs. En juillet 2022, la base de données AlphaFold met en accès libre et sans coût plus de 200 millions de formes prédites par une intelligence artificielle : celles de presque toutes les protéines cataloguées connues de la science.",
    story:
      "DeepMind et l’Institut européen de bio-informatique de l’EMBL ont lancé cette base de données en juillet 2021, avec plus de 350 000 prédictions. En un peu plus d’un an, plus de 500 000 chercheurs de plus de 190 pays l’ont consultée. Elle a déjà été utile pour lutter contre la pollution plastique, comprendre la maladie de Parkinson ou améliorer la santé des abeilles.",
    icon: "molecule",
    source: "embl-alphafold",
    checkedBy: null,
  },
  {
    id: "numerique-f1",
    room: "numerique",
    kind: "futur",
    year: 2034,
    title: "Toutes les écoles du monde connectées",
    cartel:
      "Dans le futur que nous avons aperçu, la dernière école du monde encore hors ligne serait reliée à Internet. Dans chaque village, les élèves pourraient consulter les mêmes cours et les mêmes bibliothèques en ligne que partout ailleurs. Et l’école deviendrait un lieu où tout le voisinage viendrait apprendre et se connecter.",
    icon: "ecole",
    source: "uit-giga",
    seed: "Lancée en 2019 par l’UIT et l’UNICEF, l’initiative Giga a pour objectif de connecter toutes les écoles du monde à Internet.",
    checkedBy: null,
  },
  {
    id: "numerique-f2",
    room: "numerique",
    kind: "futur",
    year: 2041,
    title: "La mémoire du monde dans de l’ADN",
    cartel:
      "Dans le futur que nous avons aperçu, les bibliothèques et les archives confieraient leurs trésors à de l’ADN de synthèse, fabriqué en laboratoire. Livres, films et logiciels tiendraient dans de minuscules capsules, se conserveraient très longtemps et demanderaient très peu d’énergie. La mémoire de l’humanité serait ainsi transmise aux générations suivantes.",
    icon: "adn",
    source: "cnrs-moleculararxiv",
    seed: "Aujourd’hui, le programme de recherche MoleculArXiv, piloté par le CNRS, explore le stockage de données sur de l’ADN synthétique.",
    checkedBy: null,
  },
  {
    id: "societe-01",
    room: "societe",
    kind: "reel",
    year: 2006,
    title: "Une convention pour les droits des personnes handicapées",
    cartel:
      "Le 13 décembre 2006, au siège des Nations Unies à New York, la Convention relative aux droits des personnes handicapées est adoptée. Entrée en vigueur le 3 mai 2008, elle réaffirme que toutes les personnes handicapées doivent jouir de tous les droits humains et de toutes les libertés fondamentales.",
    story:
      "Le 30 mars 2007, jour de son ouverture à la signature, la Convention reçoit 82 signatures : c’est le plus grand nombre jamais atteint pour une convention de l’ONU le premier jour. Négociée de 2002 à 2006, elle est le premier grand traité des droits humains du XXIe siècle. Elle invite à voir les personnes handicapées comme des membres actifs de la société, capables de décider de leur vie.",
    icon: "accord",
    source: "onu-convention-handicap",
    checkedBy: null,
  },
  {
    id: "societe-02",
    room: "societe",
    kind: "reel",
    year: 2007,
    title: "Galaxy Zoo : la science ouverte à tous",
    cartel:
      "En juillet 2007, le site Galaxy Zoo est lancé avec une idée simple : demander à des volontaires d’aider les chercheurs à explorer les galaxies en les classant selon leur forme. Depuis plus de quinze ans, tout le monde est invité à participer et les résultats servent réellement à la science.",
    story:
      "Les grands relevés du ciel fournissent des centaines de milliers d’images de galaxies, mais il faut encore des personnes pour les trier selon leur forme. Car la forme d’une galaxie en dit long sur elle. L’aventure continue : le 29 avril 2025, Galaxy Zoo a ouvert un nouveau volet avec des images du télescope spatial James Webb.",
    icon: "loupe",
    source: "zooniverse-galaxy-zoo",
    checkedBy: null,
  },
  {
    id: "societe-03",
    room: "societe",
    kind: "reel",
    year: 2009,
    title: "Le tout premier Repair Café",
    cartel:
      "Le 18 octobre 2009, à Amsterdam, Martine Postma organise le tout premier Repair Café. L’idée : réparer ensemble, dans un lieu ouvert à tous, avec l’aide d’experts bénévoles. Vêtements, meubles, appareils électriques, bicyclettes, jouets… Les objets remis en état servent plus longtemps au lieu d’être jetés.",
    story:
      "Le succès est tel qu’une Fondation Repair Café voit le jour : depuis 2011, elle soutient les groupes locaux qui veulent lancer leur propre Repair Café. Le mouvement est devenu mondial : on trouve des Repair Cafés aux Pays-Bas, en Belgique, en Allemagne, en France, au Royaume-Uni, aux États-Unis, et jusqu’en Inde et au Japon.",
    icon: "outil",
    source: "repair-cafe",
    checkedBy: null,
  },
  {
    id: "societe-04",
    room: "societe",
    kind: "reel",
    year: 2015,
    title: "17 objectifs communs pour toute l’humanité",
    cartel:
      "En septembre 2015, à New York, les 193 États Membres des Nations Unies adoptent ensemble 17 objectifs de développement durable. Éliminer la pauvreté, protéger la planète, améliorer le quotidien de toutes les personnes : cet accord sans précédent donne à tous les pays un même plan sur quinze ans, à l’horizon 2030.",
    story:
      "Ces objectifs sont le fruit d’un processus participatif de trois ans, pendant lequel toutes les parties prenantes et les peuples ont pu s’exprimer. Accompagnés de 169 cibles, ils portent sur trois dimensions : la croissance économique, l’inclusion sociale et la protection de l’environnement. Ils ne sont pas juridiquement contraignants : chaque pays est invité à prendre les choses en main pour les atteindre.",
    icon: "terre",
    source: "onu-objectifs-developpement-durable",
    checkedBy: null,
  },
  {
    id: "societe-05",
    room: "societe",
    kind: "reel",
    year: 2022,
    title: "Six milliards de personnes boivent une eau sûre",
    cartel:
      "En 2022, selon l’Organisation mondiale de la Santé, 6 milliards de personnes, soit 73 % de la population mondiale, utilisent une eau potable gérée en toute sécurité : disponible sur le lieu d’usage, à tout moment, et sans contamination. Dès 2010, l’Assemblée générale des Nations Unies avait reconnu l’accès à l’eau potable comme un droit humain.",
    story:
      "Quand l’eau est plus proche et plus sûre, le quotidien change. Les gens passent moins de temps à aller la chercher. Les enfants, particulièrement exposés aux maladies transmises par l’eau, peuvent vivre en meilleure santé et aller plus régulièrement à l’école. Il reste du chemin à parcourir : en 2022, 2,2 milliards de personnes n’avaient pas encore accès à un tel service.",
    icon: "goutte",
    source: "oms-eau-potable",
    checkedBy: null,
  },
  {
    id: "societe-f1",
    room: "societe",
    kind: "futur",
    year: 2036,
    title: "Chaque classe aide la recherche",
    cartel:
      "Dans le futur que nous avons aperçu, chaque classe du monde participerait à un vrai projet de recherche. Les élèves classeraient des galaxies, compteraient des oiseaux ou écouteraient les océans, et leurs observations aideraient les scientifiques à faire de nouvelles découvertes. La science serait devenue une aventure partagée par toutes et tous.",
    icon: "ecole",
    source: "zooniverse-galaxy-zoo",
    seed: "Depuis plus de quinze ans, le projet Galaxy Zoo demande à des volontaires d’aider les chercheurs à explorer les galaxies.",
    checkedBy: null,
  },
  {
    id: "societe-f2",
    room: "societe",
    kind: "futur",
    year: 2040,
    title: "De l’eau potable dans chaque foyer",
    cartel:
      "Dans le futur que nous avons aperçu, le dernier foyer encore privé d’eau potable verrait enfin couler une eau sûre tout près de chez lui. Partout sur la planète, aller chercher l’eau ne prendrait plus des heures, et ce temps retrouvé servirait à apprendre, à travailler ou à jouer. L’eau sûre serait devenue une évidence pour tous.",
    icon: "goutte",
    source: "onu-objectif-eau",
    seed: "Les Nations Unies se sont fixé pour cible d’assurer l’accès universel et équitable à l’eau potable d’ici à 2030 ; entre 2015 et 2022, la part de la population mondiale ayant accès à une eau potable gérée en toute sécurité est passée de 69 % à 73 %.",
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
  {
    id: "q-sante-1",
    restores: "sante-f1",
    about: "sante-02",
    prompt: "Quelle victoire la Région africaine de l’OMS a-t-elle célébrée le 25 août 2020 ?",
    options: [
      {
        label: "Elle a été certifiée exempte de poliovirus sauvage",
        correct: true,
        feedback: "Exactement ! Après quatre années sans aucun cas, la région a été certifiée exempte de poliovirus sauvage. Une belle preuve qu’une maladie peut reculer jusqu’à disparaître.",
      },
      {
        label: "Elle a reçu le prix Nobel de médecine",
        correct: false,
        feedback: "Pas tout à fait. Indice : retournez voir le cartel « L’Afrique libérée du poliovirus sauvage », daté de 2020.",
      },
      {
        label: "Elle a lancé les premiers vaccins à ARN messager",
        correct: false,
        feedback: "Ce n’est pas cela. Indice : cherchez le cartel de 2020 qui parle d’un virus et de quatre années sans aucun cas.",
      },
    ],
    link: "En 2020, l’Afrique a montré qu’un virus peut être chassé de tout un continent ; demain, le ver de Guinée pourrait à son tour disparaître de la planète.",
  },
  {
    id: "q-sante-2",
    restores: "sante-f2",
    about: "sante-01",
    prompt: "Qu’ont découvert Emmanuelle Charpentier et Jennifer Doudna en 2012 ?",
    options: [
      {
        label: "Les « ciseaux génétiques » CRISPR/Cas9",
        correct: true,
        feedback: "Bravo ! Cet outil permet de modifier l’ADN avec une très grande précision. Il leur a valu le prix Nobel de chimie en 2020.",
      },
      {
        label: "Les vaccins à ARN messager",
        correct: false,
        feedback: "Pas cette fois : l’ARN messager, c’est l’histoire de Katalin Karikó et Drew Weissman. Relisez le cartel « CRISPR, les ciseaux qui réécrivent l’ADN ».",
      },
      {
        label: "Un vaccin contre le paludisme",
        correct: false,
        feedback: "Ce n’est pas cela. Indice : leur outil ne protège pas d’un microbe, il coupe l’ADN. Le cartel de 2012 vous attend.",
      },
    ],
    link: "Découverts en 2012, les ciseaux génétiques soignent déjà de premiers patients ; demain, ils pourraient devenir un soin courant partout dans le monde.",
  },
  {
    id: "q-planete-1",
    restores: "planete-f1",
    about: "planete-05",
    prompt: "Que permet de créer le Traité sur la haute mer, entré en vigueur le 17 janvier 2026 ?",
    options: [
      {
        label: "Des aires marines protégées",
        correct: true,
        feedback: "Bravo ! Le traité permet de mieux protéger la haute mer, notamment en y créant des aires marines protégées.",
      },
      {
        label: "De nouveaux ports de commerce",
        correct: false,
        feedback: "Pas tout à fait. Relisez « Un traité pour protéger la haute mer » : il parle d’espaces où la vie marine est préservée.",
      },
      {
        label: "Des îles artificielles",
        correct: false,
        feedback: "Ce n’est pas cela. Un indice dans l’œuvre de 2026 : le traité sert à protéger l’Océan, pas à le transformer.",
      },
    ],
    link: "En rendant possibles les aires marines protégées en haute mer, le traité de 2026 rapproche le monde de son objectif : protéger au moins 30 % de l’océan d’ici à 2030.",
  },
  {
    id: "q-planete-2",
    restores: "planete-f2",
    about: "planete-02",
    prompt: "De combien le coût de l’électricité des grandes centrales solaires a-t-il baissé entre 2010 et 2020 ?",
    options: [
      {
        label: "De 85 %",
        correct: true,
        feedback: "Exact ! En dix ans, le coût de l’électricité des grandes centrales photovoltaïques a baissé de 85 %, selon l’IRENA.",
      },
      {
        label: "De 15 %",
        correct: false,
        feedback: "C’est bien plus ! Retournez voir « Le solaire devient une énergie bon marché » : la baisse y est indiquée.",
      },
      {
        label: "De 50 %",
        correct: false,
        feedback: "Encore mieux que cela ! Le chiffre exact figure dans l’œuvre de 2020 consacrée à l’énergie solaire.",
      },
    ],
    link: "Le solaire a montré qu’une énergie sans CO2 peut progresser très vite quand le monde s’y met ; avec ITER, plus de trente pays préparent ensemble la suivante : la fusion.",
  },
  {
    id: "q-numerique-1",
    restores: "numerique-f1",
    about: "numerique-03",
    prompt: "Selon l’UIT, quelle part de la population mondiale utilisait Internet fin 2018 ?",
    options: [
      {
        label: "Un peu plus de la moitié",
        correct: true,
        feedback: "Bravo ! L’UIT l’estimait à 51,2 %, soit 3,9 milliards de personnes : un cap franchi pour la première fois.",
      },
      {
        label: "Environ un quart",
        correct: false,
        feedback: "Pas tout à fait : c’était bien davantage. Retournez voir l’œuvre de 2018, son titre vous donne la réponse.",
      },
      {
        label: "Presque tout le monde",
        correct: false,
        feedback: "Pas encore ! En 2018, un grand cap venait tout juste d’être franchi. Regardez l’œuvre de 2018 pour le retrouver.",
      },
    ],
    link: "En 2018, plus de la moitié de l’humanité utilisait Internet ; dans ce futur imaginé, ce seraient toutes les écoles du monde qui seraient connectées.",
  },
  {
    id: "q-numerique-2",
    restores: "numerique-f2",
    about: "numerique-04",
    prompt: "Que conserve la bibliothèque universelle Software Heritage ?",
    options: [
      {
        label: "Le code source des logiciels",
        correct: true,
        feedback: "Exact ! En novembre 2020, elle contenait déjà plus de 9 milliards de fichiers de code source, accessibles à tous.",
      },
      {
        label: "Des livres anciens en papier",
        correct: false,
        feedback: "Pas tout à fait. Relisez l’œuvre de 2020 : cette bibliothèque conserve ce qui fait fonctionner les logiciels.",
      },
      {
        label: "Des enregistrements de musique",
        correct: false,
        feedback: "Pas tout à fait. Un indice dans l’œuvre de 2020 : on y trouve même le système de navigation d’Apollo 11.",
      },
    ],
    link: "Aujourd’hui, Software Heritage préserve le code source des logiciels ; dans ce futur imaginé, l’ADN de synthèse aiderait à conserver toute notre mémoire numérique.",
  },
  {
    id: "q-societe-1",
    restores: "societe-f1",
    about: "societe-02",
    prompt: "Que demande Galaxy Zoo aux volontaires depuis 2007 ?",
    options: [
      {
        label: "De classer des galaxies selon leur forme",
        correct: true,
        feedback: "Exact ! Chacun peut aider les chercheurs en triant des images de galaxies.",
      },
      {
        label: "De construire un télescope chez soi",
        correct: false,
        feedback: "Pas besoin de matériel ! Relisez « Galaxy Zoo : la science ouverte à tous » : tout se passe sur un site Web.",
      },
      {
        label: "De financer le lancement de fusées",
        correct: false,
        feedback: "Ce n’est pas une question d’argent. L’indice est dans l’œuvre de 2007 : il s’agit de regarder des images.",
      },
    ],
    link: "Avec Galaxy Zoo, chacun peut déjà aider la recherche depuis chez soi ; dans ce futur imaginé, ce serait le cas de chaque classe.",
  },
  {
    id: "q-societe-2",
    restores: "societe-f2",
    about: "societe-05",
    prompt: "En 2022, quelle part de la population mondiale utilisait une eau potable gérée en toute sécurité ?",
    options: [
      {
        label: "73 %",
        correct: true,
        feedback: "Oui ! Selon l’Organisation mondiale de la Santé, 73 % de la population mondiale, soit 6 milliards de personnes.",
      },
      {
        label: "50 %",
        correct: false,
        feedback: "C’est davantage ! Relisez l’œuvre de 2022 : on y parle de 6 milliards de personnes.",
      },
      {
        label: "25 %",
        correct: false,
        feedback: "Bonne nouvelle, c’est bien plus ! Un indice : près des trois quarts de l’humanité. L’œuvre de 2022 vous donnera le chiffre exact.",
      },
    ],
    link: "En 2022, 6 milliards de personnes utilisaient déjà une eau potable sûre ; dans le futur que nous avons aperçu, ce progrès finirait par atteindre chaque foyer.",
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
