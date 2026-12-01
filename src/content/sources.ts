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
} satisfies Record<string, Source>;

export type SourceId = keyof typeof sources;
