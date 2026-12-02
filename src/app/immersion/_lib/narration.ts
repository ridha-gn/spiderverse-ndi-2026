// What the museum's voice says. Nothing is written here about the exhibits:
// their narration is put together from the texts already stored in
// src/content/ (title, year, label, cartel, story, source), word for word, so
// the voice can never say a fact the museum does not show.

import type { Exhibit, Question } from "@/content/museum";
import { sources } from "@/content/sources";

/** Said when the visitor walks into a room. One or two sentences, no fact in them. */
export const ROOM_WELCOMES: Readonly<Record<string, string>> = {
  espace: "Bienvenue dans la Salle Espace. Découvrez les grandes étapes de l’exploration de notre Univers.",
  sante: "Bienvenue dans la Salle Santé. Explorez les avancées scientifiques qui transforment notre compréhension du corps humain.",
  planete: "Bienvenue dans la Salle Planète. Découvrez les avancées qui nous aident à comprendre et préserver notre planète.",
  numerique: "Bienvenue dans la Salle Numérique. Découvrez les innovations qui ont transformé notre monde.",
  societe: "Bienvenue dans la Salle Société. Découvrez les réalisations qui ont marqué l’évolution de nos sociétés.",
};

/**
 * What the receptionist says in the hall, in the order of the welcome. The badge is part of the
 * museum's game: nothing is asked of the visitor but to play along.
 */
export const HOST_LINES = {
  welcome: "Bonjour et bienvenue au musée ! Nous sommes ravis de vous accueillir.",
  badge: "Pour commencer votre visite, pourriez-vous me présenter votre badge, s’il vous plaît ?",
  recognised: "Parfait, votre badge est reconnu !",
  neck: "Vous pouvez maintenant passer votre badge autour de votre cou.",
  farewell: "Votre visite peut commencer. Je vous souhaite une excellente découverte !",
} as const;
export type HostLine = keyof typeof HOST_LINES;

/** One of the receptionist's lines, ready for the narrator. */
export const hostLine = (key: HostLine) => ({ id: `accueil:${key}`, kind: "reception" as const, sentences: sentences(HOST_LINES[key]) });

/** Cuts a text into sentences: each one is said, and shown as a subtitle, on its own. */
export function sentences(text: string): string[] {
  // A sentence runs to its final mark, and takes with it what closes it: « … fin. »
  const found = text.match(/[^.!?…]+(?:[.!?…]+[")\]]*(?:[\s ]*[»”])?|$)/g) ?? [];
  return found.map((sentence) => sentence.trim()).filter((sentence) => /[\p{L}\p{N}]/u.test(sentence));
}

/** A title has no final dot: it gets one, so the voice marks a pause after it. */
const closed = (text: string) => (/[.!?…]$/.test(text.trim()) ? text.trim() : `${text.trim()}.`);

/**
 * The narration of an exhibit, sentence by sentence: its title, its year, whether it is real or
 * imagined, then exactly what its card shows. A souvenir of the future that is still fading has no
 * text on its card yet, so the voice does not read it either.
 */
export function exhibitNarration(exhibit: Exhibit, options: { saved: boolean; question?: Question }): string[] {
  const source = sources[exhibit.source];
  const head = [closed(exhibit.title), `Année ${exhibit.year}.`];

  if (exhibit.kind === "reel") {
    return [
      ...head,
      "Fait réel.",
      ...sentences(exhibit.cartel),
      ...(exhibit.story ? sentences(exhibit.story) : []),
      closed(`Source : ${source.publisher}, ${source.title}`),
    ];
  }

  if (!options.saved) {
    return [...head, "Souvenir du futur, imaginé.", "Ce souvenir s’efface.", "Pour le sauver et l’entendre en entier, répondez à la question affichée."];
  }
  return [
    ...head,
    "Souvenir du futur, imaginé.",
    ...sentences(exhibit.cartel),
    ...(options.question ? sentences(options.question.link) : []),
    ...(exhibit.seed ? sentences(`Ce qui existe déjà : ${exhibit.seed}`) : []),
    closed(`Source du fait réel : ${source.publisher}, ${source.title}`),
  ];
}
