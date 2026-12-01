// Every factual claim shown to visitors must point to one of these sources
// (CLAUDE.md §4.2). Never invent a fact: if you cannot find a reliable source,
// write TODO(source) in your notes and tell the team instead of adding it here.
//
// HOW TO ADD A SOURCE (no coding knowledge needed):
//   1. Copy one block below and give it a new key, e.g. "oms-vaccin-paludisme".
//   2. Paste the page title, who published it, and the link.
//   3. Open the link yourself and check that it works and says what we claim.

export type Source = {
  /** Title of the page, as written on the page. */
  title: string;
  /** Who published it, e.g. "ESA", "CNRS". */
  publisher: string;
  url: string;
  /** Language of the page, shown next to the link when it is not French. */
  lang: "fr" | "en";
};

export const sources = {
  "esa-philae": {
    title: "Philae’s extraordinary comet landing relived",
    publisher: "ESA (Agence spatiale européenne)",
    url: "https://www.esa.int/Science_Exploration/Space_Science/Rosetta/Philae_s_extraordinary_comet_landing_relived",
    lang: "en",
  },
  "ligo-ondes-gravitationnelles": {
    title: "Gravitational Waves Detected 100 Years After Einstein’s Prediction",
    publisher: "LIGO Laboratory (Caltech / MIT)",
    url: "https://www.ligo.caltech.edu/news/ligo20160211",
    lang: "en",
  },
  "planetary-falcon9": {
    title: "SpaceX Falcon 9 Returns to Flight, Sticks Landing at Cape Canaveral",
    publisher: "The Planetary Society",
    url: "https://www.planetary.org/articles/20151221-spacex-rtf-sticks-landing",
    lang: "en",
  },
  "eso-trou-noir": {
    title: "Les astronomes capturent la toute première image d’un trou noir",
    publisher: "ESO (Observatoire européen austral)",
    url: "https://www.eso.org/public/france/news/eso1907/",
    lang: "fr",
  },
  "esa-webb": {
    title: "First images from Webb telescope reveal unseen Universe",
    publisher: "ESA (Agence spatiale européenne)",
    url: "https://www.esa.int/Science_Exploration/Space_Science/Webb/First_images_from_Webb_telescope_reveal_unseen_Universe",
    lang: "en",
  },
  "nasa-plantes-sol-lunaire": {
    title: "Scientists Grow Plants in Lunar Soil",
    publisher: "NASA",
    url: "https://www.nasa.gov/humans-in-space/scientists-grow-plants-in-lunar-soil/",
    lang: "en",
  },
  "bnl-lusee-night": {
    title: "Lunar Telescope Will Search for Ancient Radio Waves",
    publisher: "Brookhaven National Laboratory",
    url: "https://www.bnl.gov/newsroom/news.php?a=119559",
    lang: "en",
  },
  "nobel-chimie-2020": {
    title: "Press release: The Nobel Prize in Chemistry 2020",
    publisher: "NobelPrize.org",
    url: "https://www.nobelprize.org/prizes/chemistry/2020/press-release/",
    lang: "en",
  },
  "oms-polio-afrique": {
    title: "L’Initiative mondiale pour l’éradication de la poliomyélite félicite la Région africaine de l’OMS, certifiée exempte de poliomyélite sauvage",
    publisher: "Organisation mondiale de la Santé (OMS)",
    url: "https://www.who.int/fr/news/item/25-08-2020-global-polio-eradication-initiative-applauds-who-african-region-for-wild-polio-free-certification",
    lang: "fr",
  },
  "oms-vaccin-paludisme": {
    title: "L’OMS recommande l'utilisation d'un vaccin antipaludique novateur destiné aux enfants exposés au risque de contracter la maladie",
    publisher: "Organisation mondiale de la Santé (OMS)",
    url: "https://www.who.int/fr/news/item/06-10-2021-who-recommends-groundbreaking-malaria-vaccine-for-children-at-risk",
    lang: "fr",
  },
  "oms-survie-enfants": {
    title: "Le nombre de décès d’enfants dans le monde atteint un niveau historiquement bas en 2022 – Rapport de l’ONU",
    publisher: "Organisation mondiale de la Santé (OMS)",
    url: "https://www.who.int/fr/news/item/13-03-2024-global-child-deaths-reach-historic-low-in-2022---un-report",
    lang: "fr",
  },
  "nobel-medecine-2023": {
    title: "Press release: The Nobel Prize in Physiology or Medicine 2023",
    publisher: "NobelPrize.org",
    url: "https://www.nobelprize.org/prizes/medicine/2023/press-release/",
    lang: "en",
  },
  "oms-dracunculose": {
    title: "Dracunculose",
    publisher: "Organisation mondiale de la Santé (OMS)",
    url: "https://www.who.int/fr/news-room/fact-sheets/detail/dracunculiasis-(guinea-worm-disease)",
    lang: "fr",
  },
  "fda-casgevy": {
    title: "FDA Approves First Gene Therapies to Treat Patients with Sickle Cell Disease",
    publisher: "FDA (agence américaine des médicaments)",
    url: "https://www.fda.gov/news-events/press-announcements/fda-approves-first-gene-therapies-treat-patients-sickle-cell-disease",
    lang: "en",
  },
  "onu-accord-paris": {
    title: "L’Accord de Paris",
    publisher: "Nations Unies (Action Climat)",
    url: "https://www.un.org/fr/climatechange/paris-agreement",
    lang: "fr",
  },
  "irena-couts-renouvelables": {
    title: "Renewable Power Generation Costs in 2020",
    publisher: "IRENA (Agence internationale pour les énergies renouvelables)",
    url: "https://www.irena.org/publications/2021/Jun/Renewable-Power-Costs-in-2020",
    lang: "en",
  },
  "pnue-couche-ozone": {
    title: "La reconstitution de la couche d’ozone est en bonne voie et permettra d’éviter 0,5 °C de réchauffement planétaire",
    publisher: "PNUE (Programme des Nations Unies pour l’environnement)",
    url: "https://www.unep.org/fr/actualites-et-recits/communique-de-presse/la-reconstitution-de-la-couche-dozone-est-en-bonne-voie",
    lang: "fr",
  },
  "uicn-lynx-iberique": {
    title: "Le lynx ibérique rebondit grâce aux mesures de conservation - Liste rouge de l’UICN",
    publisher: "UICN (Union internationale pour la conservation de la nature)",
    url: "https://iucn.org/fr/communique-de-presse/202406/le-lynx-iberique-rebondit-grace-aux-mesures-de-conservation-liste-rouge",
    lang: "fr",
  },
  "france-traite-haute-mer": {
    title: "Entrée en vigueur du Traité sur la haute mer pour mieux protéger l’océan",
    publisher: "Ministère de la Transition écologique (France)",
    url: "https://www.ecologie.gouv.fr/presse/entree-vigueur-du-traite-haute-mer-mieux-proteger-locean",
    lang: "fr",
  },
  "pnue-cop15-biodiversite": {
    title: "La COP15 se termine par un accord historique sur la biodiversité",
    publisher: "PNUE (Programme des Nations Unies pour l’environnement)",
    url: "https://www.unep.org/fr/actualites-et-recits/recit/la-cop15-se-termine-par-un-accord-historique-sur-la-biodiversite",
    lang: "fr",
  },
  "iter-en-quelques-mots": {
    title: "ITER en quelques mots",
    publisher: "ITER Organization",
    url: "https://www.iter.org/fr/en-quelques-mots",
    lang: "fr",
  },
  "raspberry-pi-anniversaire": {
    title: "Raspberry Jams around the world celebrate Raspberry Pi’s 8th birthday",
    publisher: "Raspberry Pi",
    url: "https://www.raspberrypi.com/news/raspberry-jams-celebrate-8th-birthday/",
    lang: "en",
  },
  "lets-encrypt-dix-ans": {
    title: "10 Years of Let’s Encrypt Certificates",
    publisher: "Let’s Encrypt (Internet Security Research Group)",
    url: "https://letsencrypt.org/2025/12/09/10-years/",
    lang: "en",
  },
  "uit-internet-2018": {
    title: "L’UIT publie des estimations régionales et mondiales concernant les TIC pour l’année 2018",
    publisher: "Union internationale des télécommunications (UIT)",
    url: "https://www.itu.int/fr/mediacentre/Pages/2018-PR40.aspx",
    lang: "fr",
  },
  "cnrs-software-heritage": {
    title: "Le CNRS apporte son soutien à Software Heritage",
    publisher: "CNRS",
    url: "https://www.cnrs.fr/fr/presse/le-cnrs-apporte-son-soutien-software-heritage",
    lang: "fr",
  },
  "embl-alphafold": {
    title: "AlphaFold prédit la structure de presque toutes les protéines cataloguées connues de la science",
    publisher: "EMBL (Laboratoire européen de biologie moléculaire)",
    url: "https://www.embl.org/news/science/alphafold-200-million/#a2",
    lang: "fr",
  },
  "uit-giga": {
    title: "Giga – Connecter toutes les écoles à l’Internet",
    publisher: "Union internationale des télécommunications (UIT)",
    url: "https://www.itu.int/fr/ITU-D/Initiatives/GIGA/Pages/default.aspx",
    lang: "fr",
  },
  "cnrs-moleculararxiv": {
    title: "PEPR Stockage moléculaire de données (MoleculArXiv)",
    publisher: "CNRS",
    url: "https://www.cnrs.fr/fr/nos-recherches/france-2030/pepr/stockage-moleculaire-donnees-molecularxiv",
    lang: "fr",
  },
  "onu-convention-handicap": {
    title: "Convention on the Rights of Persons with Disabilities (CRPD)",
    publisher: "Nations Unies (DESA)",
    url: "https://social.desa.un.org/issues/disability/crpd/convention-on-the-rights-of-persons-with-disabilities-crpd",
    lang: "en",
  },
  "zooniverse-galaxy-zoo": {
    title: "Galaxy Zoo — Research",
    publisher: "Zooniverse",
    url: "https://www.zooniverse.org/projects/zookeeper/galaxy-zoo/about/research",
    lang: "en",
  },
  "repair-cafe": {
    title: "À propos",
    publisher: "Fondation Repair Café",
    url: "https://www.repaircafe.org/fr/a-propos/",
    lang: "fr",
  },
  "onu-objectifs-developpement-durable": {
    title: "Le programme de développement durable",
    publisher: "Nations Unies",
    url: "https://www.un.org/sustainabledevelopment/fr/development-agenda/",
    lang: "fr",
  },
  "oms-eau-potable": {
    title: "Eau potable",
    publisher: "Organisation mondiale de la Santé (OMS)",
    url: "https://www.who.int/fr/news-room/fact-sheets/detail/drinking-water",
    lang: "fr",
  },
  "onu-objectif-eau": {
    title: "Objectif 6 : garantir l’accès de tous à l’eau et à l’assainissement",
    publisher: "Nations Unies",
    url: "https://www.un.org/sustainabledevelopment/fr/water-and-sanitation/",
    lang: "fr",
  },
} satisfies Record<string, Source>;

export type SourceId = keyof typeof sources;
