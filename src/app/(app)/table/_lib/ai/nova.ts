// What Nova says: Nova is the casino's AI guide and croupier (croupier.ts), shown as a hologram in the casino room
// of the 3D visit. Its words are not generated: they are written here and chosen from the visitor's game, so
// every sentence is true of what the croupier actually knows. Never the answer to a card face down.

import { BONUS_STREAK } from "../games/table";
import type { Stats } from "../games/progress";
import { errorEstimate, seen, type Kind, type Memory, type Mode } from "./croupier";

const NB = " ";

/** What Nova needs to know of the game: the server's view of it is enough. */
export type NovaInput = {
  history: readonly { right: boolean }[];
  mode: Mode;
  memory: Memory;
  chips: number;
  round: { phase: "mise" | "revele" | "fin"; plays: readonly { right: boolean }[]; last: { credit: boolean } | null; streak: number };
  stats: Stats;
  /** Different cards in the collection. */
  owned: number;
};

export type NovaMood = "accueil" | "bilan" | "maison" | "serie" | "hasard" | "conseil" | "defi" | "confiance";
export type NovaLine = { mood: NovaMood; text: string; /** The game Nova recommends, by its page. */ game?: "poker" | "des" | "roulette" | "jackpot" | "collection" };

/** The kind of card the visitor gets wrong most, once Nova has seen enough of it to say so. */
export function weakestArm(memory: Memory): { room: string; kind: Kind; estimate: number; seen: number } | null {
  let best: { room: string; kind: Kind; estimate: number; seen: number } | null = null;
  for (const arm of Object.keys(memory)) {
    const count = seen(memory, arm);
    const estimate = errorEstimate(memory, arm);
    const at = arm.lastIndexOf(":");
    const kind = arm.slice(at + 1);
    if (count < 2 || estimate < 0.4 || (kind !== "reel" && kind !== "futur")) continue;
    if (!best || estimate > best.estimate) best = { room: arm.slice(0, at), kind, estimate, seen: count };
  }
  return best;
}

export const TIP: Record<Kind, string> = {
  reel: `un fait réel a eu lieu entre 2006 et 2026, et une source le prouve.`,
  futur: `un souvenir du futur se passe entre 2027 et 2046${NB}: il est imaginé à partir de ce qui existe déjà, sans source qui le prouve.`,
};

/** A challenge to try next, from what the visitor has not done yet. */
function challenge(input: NovaInput): NovaLine | null {
  const { stats, history, owned, chips } = input;
  if (history.length < 3) return null;
  if (stats.pokerPlayed === 0) {
    return { mood: "defi", game: "poker", text: `Un défi${NB}? Au Poker des Souvenirs, je vous annonce un fait… et parfois je bluffe. Saurez-vous me démasquer${NB}?` };
  }
  if (stats.diceRolled === 0) {
    return { mood: "defi", game: "des", text: `Le hasard a ses lois. Aux Dés du Futur, lancez cent dés et regardez les fréquences rejoindre les probabilités.` };
  }
  if (stats.roulette === 0 && chips >= 3) {
    return { mood: "defi", game: "roulette", text: `Vous avez de quoi tenter la Roulette Souvenir${NB}: choisissez une période, voyez vos chances, et gagnez une carte.` };
  }
  if (stats.jackpot === 0 && owned >= 3 && chips >= 3) {
    return { mood: "defi", game: "jackpot", text: `Le Jackpot Souvenir vous attend${NB}: si la salle, l’année et l’impact vont ensemble, la carte devient légendaire.` };
  }
  return null;
}

/** Nova's line for where the visitor stands, most important first. `roomName` turns a room's slug into its name. */
export function novaLine(input: NovaInput, roomName: (slug: string) => string): NovaLine {
  const { round } = input;
  if (input.history.length === 0 && round.plays.length === 0 && input.stats.pokerPlayed === 0) {
    return {
      mood: "accueil",
      text: `Bienvenue au Casino des Souvenirs. Je suis Nova, l’IA guide. Lancez la Roue des Connaissances${NB}: elle s’arrête sur une salle du musée, et je vous sers une de ses cartes, face cachée. Fait réel ou souvenir du futur${NB}? Misez de 1 à 3 jetons de mémoire, selon votre confiance.`,
    };
  }
  if (round.phase === "fin") {
    const right = round.plays.filter((play) => play.right).length;
    return {
      mood: "bilan",
      text: `Partie terminée${NB}: ${right} bonne${right > 1 ? "s" : ""} réponse${right > 1 ? "s" : ""} sur ${round.plays.length}. La partie suivante garde vos jetons, votre collection et ce que j’ai appris de vous.`,
    };
  }
  if (round.phase === "revele" && round.last?.credit) {
    return { mood: "maison", text: `Plus de jetons${NB}? La maison vous en offre trois${NB}: ici, on ne perd jamais pour de vrai.` };
  }
  if (round.streak >= 2 && round.streak % BONUS_STREAK !== 0) {
    const left = BONUS_STREAK - (round.streak % BONUS_STREAK);
    return {
      mood: "serie",
      text: `${round.streak} bonnes réponses d’affilée${NB}! Encore ${left} et c’est la Série de 5${NB}: dix jetons de plus.`,
    };
  }
  if (input.mode === "hasard") {
    return {
      mood: "hasard",
      text: `Mode hasard${NB}: je tire les cartes au sort, sans tenir compte de votre jeu. Comparez vos résultats avec le mode IA, où je vous sers ce qui vous fait hésiter.`,
    };
  }
  const weak = weakestArm(input.memory);
  if (weak) {
    const what = weak.kind === "reel" ? "les faits réels" : "les souvenirs du futur";
    return {
      mood: "conseil",
      text: `${what[0].toUpperCase()}${what.slice(1)} de la ${roomName(weak.room)} vous font hésiter${NB}: je vous en servirai davantage. Un indice${NB}: ${TIP[weak.kind]}`,
      ...(weak.kind === "futur" ? { game: "poker" as const } : {}),
    };
  }
  const next = challenge(input);
  if (next) return next;
  return {
    mood: "confiance",
    text: `Jusqu’ici, vous êtes à l’aise sur toutes les cartes que je vous ai servies. Je continue d’essayer les genres de cartes que je connais encore mal, pour ne rien laisser de côté.`,
  };
}
