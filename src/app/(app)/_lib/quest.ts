// The secret quest « Les Archives Oubliées »: its rules, as plain data and
// plain functions. No browser and no 3D here, so that the scene, the keypad,
// the journal, the ticket and the tests all read the same thing.
//
// The quest is optional and entirely fictional: a game hidden in the museum.
// Nothing in it is a fact about a real object.

export const QUEST = {
  name: "Les Archives Oubliées",
  /** The one code of the quest: engraved on the microscope's base, and checked by the keypad. */
  pin: "7316",
} as const;

/** Everything that can happen in the quest, in the order of the story. */
export const STEPS = ["paper", "clue", "pin", "case", "card", "note2", "uvnote", "stairs", "door", "archives", "memory"] as const;
export type QuestStep = (typeof STEPS)[number];

/** What the visitor has done, in the order they did it. */
export type QuestSteps = readonly QuestStep[];

const isStep = (value: unknown): value is QuestStep => typeof value === "string" && (STEPS as readonly string[]).includes(value);

/** Reads saved progress: anything unknown or repeated is dropped, never trusted. */
export function parseSteps(raw: unknown): QuestStep[] {
  if (!Array.isArray(raw)) return [];
  const steps: QuestStep[] = [];
  for (const value of raw) if (isStep(value) && !steps.includes(value)) steps.push(value);
  return steps;
}

/** The same list with one more step. Returns the list itself when nothing changes. */
export function withStep(steps: QuestSteps, step: QuestStep): QuestSteps {
  return steps.includes(step) ? steps : [...steps, step];
}

/** Only digits count: spaces typed between them are forgiven. */
export function checkPin(input: string): boolean {
  return input.replace(/\D/g, "") === QUEST.pin;
}

export type QuestNote = { id: "paper" | "note2" | "uvnote"; title: string; lines: string[] };

/** The three papers of the quest, word for word. */
export const NOTES: Record<QuestNote["id"], QuestNote> = {
  paper: {
    id: "paper",
    title: "Un feuillet plié",
    lines: [
      "Le code que vous cherchez ne se trouve pas dans cette salle.",
      "Il est gravé sur l’instrument qui permet de voir ce que l’œil humain ne peut percevoir.",
      "Cherchez attentivement. La réponse est cachée dans ses détails.",
    ],
  },
  note2: {
    id: "note2",
    title: "Un second feuillet",
    lines: [
      "Si vous êtes arrivé jusqu’ici, vous avez trouvé ce que nous avions caché.",
      "Une porte existe sous la Salle Santé.",
      "Elle ne s’ouvre pas avec une clé ordinaire.",
      "Prenez cette carte.",
    ],
  },
  // Pinned to the wall of Salle Santé, beside the panel that hides the stairs: it stays there once read.
  uvnote: {
    id: "uvnote",
    title: "Une feuille épinglée",
    lines: [
      "La lumière ordinaire ne vous montrera pas le chemin.",
      "Certaines traces ne peuvent être révélées qu’à la lumière ultraviolette.",
      "Suivez les empreintes sur les murs et les marques au sol.",
      "Ne perdez pas leur trace.",
    ],
  },
};

/** What the journal says about a step once it is done. Steps that are not done are never listed. */
export const STEP_LABELS: Record<QuestStep, string> = {
  paper: "Vous avez ramassé un feuillet plié.",
  clue: "Vous avez lu son message.",
  pin: "Vous avez remarqué quatre chiffres gravés sur un microscope.",
  case: "Vous avez ouvert la vitrine verrouillée.",
  card: "Vous avez pris la carte d’accès.",
  note2: "Vous avez ramassé un second feuillet.",
  uvnote: "Vous avez lu une feuille épinglée au mur.",
  stairs: "Vous avez découvert un escalier dérobé.",
  door: "La porte du sous-sol s’est ouverte.",
  archives: "Vous êtes entré dans les Archives Oubliées.",
  memory: "Vous avez restauré le dernier souvenir.",
};

/** The papers the visitor holds, in the order they were found. */
export function notesOf(steps: QuestSteps): QuestNote[] {
  return steps.filter((step): step is QuestNote["id"] => step === "paper" || step === "note2" || step === "uvnote").map((id) => NOTES[id]);
}

/**
 * What to look for next, said only with what the visitor has already read or seen:
 * never a place, a code or an object they have not found themselves.
 */
export function objective(steps: QuestSteps): string | null {
  const has = (step: QuestStep) => steps.includes(step);
  if (steps.length === 0) return null;
  if (has("memory")) return null;
  if (has("archives")) return "Quelque chose attend au centre des Archives.";
  if (has("door")) return "La porte est ouverte.";
  // Down the stairs, after the sheet: only what it said.
  const traces = has("stairs") && has("uvnote") ? " Suivre les traces à la lumière ultraviolette." : "";
  if (has("note2")) return (has("card") ? "Une porte existe sous la Salle Santé." : "Une porte existe sous la Salle Santé. Il faut une carte.") + traces;
  if (has("card")) return "Cette carte ouvre quelque chose. Reste à trouver quoi.";
  if (has("case")) return "La vitrine est ouverte.";
  if (has("pin") && has("clue")) return "Vous avez un code. Reste à trouver ce qu’il ouvre.";
  if (has("clue")) return "Trouver l’instrument qui permet de voir ce que l’œil humain ne peut percevoir.";
  if (has("pin")) return "Quatre chiffres gravés sur un microscope. À quoi servent-ils ?";
  // Found by chance, before any paper: say only what they saw or read.
  if (has("stairs")) return `Un escalier dérobé descend sous la Salle Santé.${traces}`;
  if (has("uvnote")) return "Certaines traces ne se révèlent qu’à la lumière ultraviolette.";
  return "Lire le feuillet.";
}

/** What the core of the archives says when the visitor wakes it, one line at a time. */
export const CORE_LINES = [
  "Vous pensiez visiter un musée consacré aux souvenirs de l’humanité.",
  "Mais ce musée a lui-même oublié quelque chose.",
  "Une dernière mémoire existe.",
  "Elle n’a jamais été exposée.",
] as const;

/**
 * The last memory, kept in the core. It is imagined, like every souvenir after 2026,
 * and is never shown without its label.
 */
export const LAST_MEMORY = {
  title: "Le Dernier Souvenir",
  year: 2046,
  label: "Souvenir du futur — imaginé",
  lines: [
    "Ce jour-là, le musée retire ses dernières portes. Plus de guichet, plus d’horaires, plus de seuil à franchir\u00a0: chacun peut entrer, d’où qu’il vienne.",
    "Et chacun peut y déposer une réussite, la sienne ou celle d’un proche, pour qu’elle soit transmise à son tour.",
    "Le musée gardait ce souvenir pour la fin, puis il l’avait oublié\u00a0: le jour où il est devenu le musée de tout le monde.",
  ],
} as const;

/**
 * What the ticket says about the quest: nothing until the archives have been entered,
 * then whether their last memory has been restored. Finding the room is not restoring it.
 */
export function archiveStatus(steps: QuestSteps): "hidden" | "found" | "restored" {
  if (!steps.includes("archives")) return "hidden";
  return steps.includes("memory") ? "restored" : "found";
}
