// What Nova says: Nova is the AI croupier of the table (croupier.ts), shown as a hologram in the casino room
// of the 3D visit. Its words are not generated: they are written here and chosen from the visitor's game,
// so every sentence is true of what the croupier actually knows. Never the answer to a card face down.

import { JACKPOT_STREAK, type Table } from "./game";
import { errorEstimate, seen, type Kind } from "./croupier";

const NB = " ";

export type NovaLine = { mood: "accueil" | "bilan" | "maison" | "serie" | "hasard" | "conseil" | "confiance"; text: string };

/** The kind of card the visitor gets wrong most, once Nova has seen enough of it to say so. */
export function weakestArm(table: Table): { room: string; kind: Kind; estimate: number; seen: number } | null {
  let best: { room: string; kind: Kind; estimate: number; seen: number } | null = null;
  for (const arm of Object.keys(table.memory)) {
    const count = seen(table.memory, arm);
    const estimate = errorEstimate(table.memory, arm);
    const at = arm.lastIndexOf(":");
    const kind = arm.slice(at + 1);
    if (count < 2 || estimate < 0.4 || (kind !== "reel" && kind !== "futur")) continue;
    if (!best || estimate > best.estimate) best = { room: arm.slice(0, at), kind, estimate, seen: count };
  }
  return best;
}

const TIP: Record<Kind, string> = {
  reel: `un fait réel a eu lieu entre 2006 et 2026, et une source le prouve.`,
  futur: `un souvenir du futur se passe entre 2027 et 2046${NB}: il est imaginé à partir de ce qui existe déjà, sans source qui le prouve.`,
};

/** Nova's line for where the visitor stands, most important first. `roomName` turns a room's slug into its name. */
export function novaLine(table: Table, roomName: (slug: string) => string): NovaLine {
  const { round } = table;
  if (table.history.length === 0 && round.plays.length === 0) {
    return {
      mood: "accueil",
      text: `Bienvenue au Casino des Souvenirs. Je suis Nova, l’IA guide. Lancez la roue${NB}: elle s’arrête sur une salle du musée, et je vous sers une de ses cartes, face cachée. Fait réel ou souvenir du futur${NB}? Misez de 1 à 3 jetons de mémoire, selon votre confiance.`,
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
  if (round.streak >= 2 && round.streak % JACKPOT_STREAK !== 0) {
    const left = JACKPOT_STREAK - (round.streak % JACKPOT_STREAK);
    return {
      mood: "serie",
      text: `${round.streak} bonnes réponses d’affilée${NB}! Encore ${left} et c’est le jackpot${NB}: dix jetons de plus.`,
    };
  }
  if (table.mode === "hasard") {
    return {
      mood: "hasard",
      text: `Mode hasard${NB}: je tire les cartes au sort, sans tenir compte de votre jeu. Comparez vos résultats avec le mode IA, où je vous sers ce qui vous fait hésiter.`,
    };
  }
  const weak = weakestArm(table);
  if (weak) {
    const what = weak.kind === "reel" ? "les faits réels" : "les souvenirs du futur";
    return {
      mood: "conseil",
      text: `${what[0].toUpperCase()}${what.slice(1)} de la ${roomName(weak.room)} vous font hésiter${NB}: je vous en servirai davantage. Un indice${NB}: ${TIP[weak.kind]}`,
    };
  }
  return {
    mood: "confiance",
    text: `Jusqu’ici, vous êtes à l’aise sur toutes les cartes que je vous ai servies. Je continue d’essayer les genres de cartes que je connais encore mal, pour ne rien laisser de côté.`,
  };
}
