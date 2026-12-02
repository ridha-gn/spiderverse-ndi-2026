// The incident report that ends the mission: once the six locks are open, the
// analyst writes down what happened, as one does after a real attack. One
// question per lock, then a recommendation. Like mission.ts, this file holds
// no answer: which option is right is checked on the server (answers.ts).

import type { LockId } from "./mission";

export const OPTION_IDS = ["a", "b", "c", "d"] as const;
export type OptionId = (typeof OPTION_IDS)[number];

export type ReportQuestion = {
  /** The part of the report, as a heading. */
  part: string;
  question: string;
  /** The lock it looks back on; none for the recommendation. */
  lock: LockId | null;
  options: readonly { id: OptionId; text: string }[];
};

const options = (...texts: [string, string, string, string]) => texts.map((text, index) => ({ id: OPTION_IDS[index], text }));

export const REPORT: readonly ReportQuestion[] = [
  {
    part: "L’entrée",
    question: "Par où l’intrus est-il entré dans le réseau des Archives ?",
    lock: "web",
    options: options(
      "Par un courriel piégé envoyé au gardien de nuit",
      "Par un portail de maintenance oublié, où un compte de test était resté ouvert",
      "Par le wifi des visiteurs",
      "Par une clé USB laissée à l’accueil",
    ),
  },
  {
    part: "Le complice",
    question: "Comment l’intrus a-t-il caché son message à son complice ?",
    lock: "crypto",
    options: options(
      "Avec un algorithme reconnu et une très longue clé",
      "Il ne l’a pas caché du tout",
      "Avec le chiffre de César, qui se casse en essayant ses 25 décalages",
      "En le glissant dans le son d’une vidéo",
    ),
  },
  {
    part: "Le fichier",
    question: "Qu’est-ce qui a trahi l’auteur de la fausse affiche ?",
    lock: "traces",
    options: options(
      "Le chemin d’accès resté dans les octets bruts du fichier, avec son nom d’utilisateur",
      "Son nom, écrit dans les propriétés du fichier",
      "La date imprimée sur l’affiche",
      "La taille du fichier",
    ),
  },
  {
    part: "La fuite",
    question: "Comment la fuite des souvenirs a-t-elle été repérée ?",
    lock: "reseau",
    options: options(
      "C’était l’échange le plus gros de la nuit",
      "Un visiteur l’a signalée à l’accueil",
      "Le site du musée était devenu lent",
      "Une machine du musée envoyait des dizaines de mégaoctets, la nuit, vers une adresse extérieure inconnue",
    ),
  },
  {
    part: "Le programme",
    question: "Pourquoi le programme de l’intrus n’a-t-il pas gardé son mot de passe secret ?",
    lock: "reverse",
    options: options(
      "Le mot de passe s’affichait à l’écran au démarrage",
      "Le programme contenait tout ce qu’il fallait pour reconstruire le mot de passe, et tout programme peut être lu",
      "Le complice l’avait donné dans son message",
      "Le programme acceptait n’importe quel mot de passe",
    ),
  },
  {
    part: "Le badge",
    question: "Quelle faille vous a donné le badge d’administrateur ?",
    lock: "pwn",
    options: options(
      "Un nom trop long a débordé sur la case du rôle : un dépassement de tampon",
      "Un badge d’administrateur oublié sur le comptoir",
      "Un mot de passe d’administrateur trop court",
      "Le lecteur acceptait tous les badges la nuit",
    ),
  },
  {
    part: "Recommandation",
    question: "Quelle mesure aurait le mieux protégé les Archives ?",
    lock: null,
    options: options(
      "Ranger le dossier de sauvegarde à une adresse citée dans robots.txt",
      "Remplacer le chiffre de César par une méthode maison plus compliquée",
      "Fermer les comptes de test, ne laisser aucun secret dans ce qui part vers le navigateur, et vérifier les secrets sur un serveur",
      "Donner neuf cases au lecteur de badge au lieu de huit",
    ),
  },
];

export const isOptionId = (value: unknown): value is OptionId => OPTION_IDS.includes(value as OptionId);

/** A full set of answers, one option per question, in order. */
export const isReportAnswers = (value: unknown): value is OptionId[] =>
  Array.isArray(value) && value.length === REPORT.length && value.every(isOptionId);
