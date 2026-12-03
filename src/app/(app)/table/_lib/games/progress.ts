// The visitor's progress at the casino: achievements (« succès »), a title that grows with the collection, and
// the line of the museum's ticket. All computed from what the server keeps; nothing to claim by hand.

const NB = " ";

export type Stats = {
  /** Cards dealt by the « Roue des Connaissances ». */
  spins: number;
  bestStreak: number;
  pokerPlayed: number;
  pokerRight: number;
  bluffsCaught: number;
  diceRolled: number;
  roulette: number;
  jackpot: number;
};

export const emptyStats = (): Stats => ({ spins: 0, bestStreak: 0, pokerPlayed: 0, pokerRight: 0, bluffsCaught: 0, diceRolled: 0, roulette: 0, jackpot: 0 });

export type AchievementId = "premier-tour" | "serie-5" | "collectionneur-legendaire" | "detecteur" | "grands-nombres";

export type Achievement = { id: AchievementId; name: string; what: string; done: (s: { stats: Stats; legendary: number }) => boolean };

export const ACHIEVEMENTS: readonly Achievement[] = [
  { id: "premier-tour", name: "Premier tour", what: "Lancer la Roue des Connaissances pour la première fois.", done: ({ stats }) => stats.spins >= 1 },
  { id: "serie-5", name: "Série de 5", what: "Cinq bonnes réponses d’affilée à la Table du Temps.", done: ({ stats }) => stats.bestStreak >= 5 },
  {
    id: "collectionneur-legendaire",
    name: "Collectionneur légendaire",
    what: "Gagner une carte légendaire au Jackpot Souvenir.",
    done: ({ legendary }) => legendary >= 1,
  },
  { id: "detecteur", name: "Détecteur de bluffs", what: "Démasquer cinq bluffs de Nova au Poker des Souvenirs.", done: ({ stats }) => stats.bluffsCaught >= 5 },
  { id: "grands-nombres", name: "Loi des grands nombres", what: "Lancer cent dés du futur.", done: ({ stats }) => stats.diceRolled >= 100 },
];

export const isAchievement = (value: unknown): value is AchievementId => ACHIEVEMENTS.some((a) => a.id === value);

/** The achievements newly earned: those done now and not yet in `have`. */
export function newAchievements(have: readonly string[], state: { stats: Stats; legendary: number }): AchievementId[] {
  return ACHIEVEMENTS.filter((a) => !have.includes(a.id) && a.done(state)).map((a) => a.id);
}

/** The titles, by number of different cards in the collection. */
export const TITLES: readonly { from: number; title: string }[] = [
  { from: 0, title: "Visiteur du casino" },
  { from: 3, title: "Apprenti croupier" },
  { from: 8, title: "Joueur averti" },
  { from: 15, title: "Gardien des souvenirs" },
  { from: 25, title: "Mémoire vivante" },
  { from: 35, title: "Légende de 2046" },
];

export function titleOf(owned: number): { title: string; next: { title: string; at: number } | null } {
  let index = 0;
  TITLES.forEach((t, i) => {
    if (owned >= t.from) index = i;
  });
  const next = TITLES[index + 1];
  return { title: TITLES[index].title, next: next ? { title: next.title, at: next.from } : null };
}

/** « Votre billet : N cartes gagnées sur X », the line shared with the museum's ticket. */
export function billetLine(owned: number, total: number): string {
  return `Votre billet${NB}: ${owned} carte${owned > 1 ? "s" : ""} gagnée${owned > 1 ? "s" : ""} sur ${total}`;
}
