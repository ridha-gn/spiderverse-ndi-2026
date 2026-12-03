// What the casino adds to each card of the museum: its type, its rarity and a short « impact » line.
//
// The facts stay in the museum's content (src/content/museum.ts, sourced in sources.ts). The impact line only
// restates, in a few words, what the card's own museum label already says: no new fact is written here.
// It is what the third reel of the « Jackpot Souvenir » shows, so each one names a single card.

export type Nature = "decouverte" | "innovation" | "invention";
export type Rarity = "commune" | "rare" | "epique" | "legendaire";

export const NATURE_LABEL: Record<Nature, string> = {
  decouverte: "Découverte",
  innovation: "Innovation",
  invention: "Invention 2046",
};

/** What each type means, shown with the collection. */
export const NATURE_HELP: Record<Nature, string> = {
  decouverte: "une découverte ou un cap franchi, entre 2006 et 2026",
  innovation: "un outil, une technique ou un service nouveau, entre 2006 et 2026",
  invention: "un scénario imaginé pour 2027 à 2046, à partir de ce qui existe déjà",
};

export const RARITY_LABEL: Record<Rarity, string> = {
  commune: "Commune",
  rare: "Rare",
  epique: "Épique",
  legendaire: "Légendaire",
};

/**
 * How rare a card is, by its period: the same three periods as the « Roulette Souvenir ». Légendaire is not a
 * card of its own: it is the golden edition of any card, won only at the « Jackpot Souvenir ».
 */
export function rarityOf(card: { kind: "reel" | "futur"; year: number }): Exclude<Rarity, "legendaire"> {
  if (card.kind === "futur") return "epique";
  return card.year <= 2016 ? "commune" : "rare";
}

/** Collection points given by a card won again (a duplicate), by rarity. */
export const DUPLICATE_POINTS: Record<Rarity, number> = { commune: 1, rare: 2, epique: 3, legendaire: 5 };

type Meta = { nature: Exclude<Nature, "invention">; impact: string } | { nature: "invention"; impact: string };

/** One entry per exhibit id. A test checks that every exhibit has one, and that impacts are all different. */
export const CARD_META: Readonly<Record<string, Meta>> = {
  "espace-01": { nature: "decouverte", impact: "Une première sur une comète" },
  "espace-02": { nature: "decouverte", impact: "Écouter l’Univers vibrer" },
  "espace-03": { nature: "innovation", impact: "Des fusées qui resservent" },
  "espace-04": { nature: "decouverte", impact: "Un trou noir enfin visible" },
  "espace-05": { nature: "innovation", impact: "L’Univers vu en infrarouge" },
  "espace-f1": { nature: "invention", impact: "Des légumes cultivés sur la Lune" },
  "espace-f2": { nature: "invention", impact: "Écouter les premiers âges de l’Univers" },
  "sante-01": { nature: "decouverte", impact: "Modifier l’ADN avec précision" },
  "sante-02": { nature: "decouverte", impact: "Une région libérée de la polio sauvage" },
  "sante-03": { nature: "innovation", impact: "Protéger les enfants du paludisme" },
  "sante-04": { nature: "decouverte", impact: "Moins de décès d’enfants que jamais" },
  "sante-05": { nature: "decouverte", impact: "Des vaccins mis au point en un temps record" },
  "sante-f1": { nature: "invention", impact: "Une maladie vaincue par l’eau propre" },
  "sante-f2": { nature: "invention", impact: "Soigner les maladies héréditaires du sang" },
  "planete-01": { nature: "decouverte", impact: "Un cap commun contre le réchauffement" },
  "planete-02": { nature: "innovation", impact: "Une électricité solaire bon marché" },
  "planete-03": { nature: "decouverte", impact: "Notre bouclier d’ozone se répare" },
  "planete-04": { nature: "decouverte", impact: "Un félin menacé qui revient" },
  "planete-05": { nature: "decouverte", impact: "Des aires protégées en haute mer" },
  "planete-f1": { nature: "invention", impact: "30 % des terres et des océans protégés" },
  "planete-f2": { nature: "invention", impact: "L’énergie des étoiles, sans CO2" },
  "numerique-01": { nature: "innovation", impact: "Apprendre l’informatique à petit prix" },
  "numerique-02": { nature: "innovation", impact: "Des sites Web protégés gratuitement" },
  "numerique-03": { nature: "decouverte", impact: "La moitié de l’humanité en ligne" },
  "numerique-04": { nature: "innovation", impact: "Le code source préservé pour tous" },
  "numerique-05": { nature: "innovation", impact: "Les formes des protéines en accès libre" },
  "numerique-f1": { nature: "invention", impact: "Chaque école du monde en ligne" },
  "numerique-f2": { nature: "invention", impact: "Des archives conservées dans de l’ADN" },
  "societe-01": { nature: "decouverte", impact: "Les droits des personnes handicapées reconnus" },
  "societe-02": { nature: "innovation", impact: "Chacun peut aider la science" },
  "societe-03": { nature: "innovation", impact: "Réparer ensemble au lieu de jeter" },
  "societe-04": { nature: "decouverte", impact: "Un même plan pour toute l’humanité" },
  "societe-05": { nature: "decouverte", impact: "Une eau potable sûre pour 6 milliards de personnes" },
  "societe-f1": { nature: "invention", impact: "Chaque classe aide la recherche" },
  "societe-f2": { nature: "invention", impact: "L’eau potable dans chaque foyer" },
};

/** The card's casino attributes; an exhibit added later without an entry gets a neutral one. */
export function metaOf(card: { id: string; kind: "reel" | "futur"; title: string }): { nature: Nature; impact: string } {
  const meta = CARD_META[card.id];
  if (meta) return meta;
  return { nature: card.kind === "futur" ? "invention" : "decouverte", impact: card.title };
}
