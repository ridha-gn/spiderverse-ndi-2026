// The archive lockers of the north wall: the short access step before the forensics challenge (not a
// challenge). Twenty-four numbered lockers, three rows of eight; the admin panel gives the number of the one
// where the curator hid the USB key, and only the server knows it (/api/cyber-escape/brick). Every other
// locker holds an archive file card: a page of the night's story or a security habit, never an answer.
//
// The lockers the visitor has opened are kept here, in memory, so that the 3D room shows their doors open
// (soc-room.ts reads `lockerVersion` every frame). Nothing is stored in the browser.

export const LOCKER_ROWS = 3;
export const LOCKER_COLUMNS = 8;
export const LOCKERS = LOCKER_ROWS * LOCKER_COLUMNS;

const NB = " ";

export type LockerCard = { kind: "recit" | "conseil"; title: string; text: string };

/** The file cards, handed out in turn: locker n holds card (n − 1) mod 12. */
export const LOCKER_CARDS: readonly LockerCard[] = [
  {
    kind: "recit",
    title: "Registre de nuit, 01 h 58",
    text: `«${NB}Ronde terminée, salle de sécurité calme. Les sauvegardes de la semaine sont rangées ici, hors réseau.${NB}» Seize minutes plus tard, l’alerte sonnait.`,
  },
  {
    kind: "conseil",
    title: "La règle 3-2-1",
    text: `Trois copies de chaque donnée, sur deux supports différents, dont une rangée loin du réseau. C’est la copie hors ligne qui sauve un musée quand tout le reste est effacé.`,
  },
  {
    kind: "recit",
    title: "Note de la conservatrice",
    text: `«${NB}Si je dois cacher une preuve, ce sera dans un casier, pas sur un serveur. L’Effaceur ne lit que ce qui est branché.${NB}»`,
  },
  {
    kind: "conseil",
    title: "Une preuve ne se touche pas",
    text: `Une clé USB trouvée ne se branche jamais sur un poste du réseau. Elle part sous scellé vers une station isolée, où on la lit sans rien y écrire.`,
  },
  {
    kind: "recit",
    title: "Fiche d’inventaire",
    text: `Dossiers papier des expositions, rangés par année, de 2006 à 2046. Chaque boîte porte une étiquette, chaque sortie est notée dans le registre.`,
  },
  {
    kind: "conseil",
    title: "Moindre privilège",
    text: `Chacun n’a que les accès dont il a besoin, rien de plus. Un compte d’administration ne sert qu’à administrer, jamais à lire ses courriels.`,
  },
  {
    kind: "recit",
    title: "Rapport d’incident, brouillon",
    text: `«${NB}02 h 14${NB}: des souvenirs disparaissent des vitrines numériques. Le pare-feu voit une connexion sortante inconnue. On isole d’abord, on analyse ensuite.${NB}»`,
  },
  {
    kind: "conseil",
    title: "Verrouiller son poste",
    text: `On s’éloigne de l’écran, on verrouille la session. Une session ouverte, c’est une porte ouverte pour la première personne qui passe.`,
  },
  {
    kind: "recit",
    title: "Clés du bâtiment",
    text: `Le registre des badges note qui entre dans la salle de sécurité, et à quelle heure. Un badge perdu se signale et se désactive aussitôt.`,
  },
  {
    kind: "conseil",
    title: "Tester ses sauvegardes",
    text: `Une sauvegarde que l’on n’a jamais restaurée n’est qu’un espoir. Une fois par mois, l’équipe en restaure une pour vérifier qu’elle fonctionne.`,
  },
  {
    kind: "recit",
    title: "Carte postale de 2046",
    text: `«${NB}Le musée a tenu, parce que quelqu’un avait gardé une copie dans un casier.${NB}» Souvenir du futur — imaginé.`,
  },
  {
    kind: "conseil",
    title: "Signaler sans attendre",
    text: `Un message étrange, une clé USB inconnue, un écran qui s’efface${NB}: on prévient tout de suite l’équipe de sécurité. Un incident signalé tôt se traite bien plus facilement.`,
  },
];

/** The file card of locker n (1 to 24). */
export function lockerCard(n: number): LockerCard {
  return LOCKER_CARDS[(((n - 1) % LOCKER_CARDS.length) + LOCKER_CARDS.length) % LOCKER_CARDS.length];
}

/** Row and column of locker n, counted from 0 at the top left, as the numbers read. */
export function lockerCell(n: number): { row: number; column: number } {
  return { row: Math.floor((n - 1) / LOCKER_COLUMNS), column: (n - 1) % LOCKER_COLUMNS };
}

// ---- The lockers opened during this visit --------------------------------------------------------

let opened: number[] = [];
let version = 0;

/** Marks locker n as open (its door stays open in the 3D room). */
export function openLocker(n: number): void {
  if (!Number.isInteger(n) || n < 1 || n > LOCKERS || opened.includes(n)) return;
  opened = [...opened, n];
  version += 1;
}

/** Closes every locker again (a new game). */
export function closeLockers(): void {
  if (!opened.length) return;
  opened = [];
  version += 1;
}

export const openedLockers = (): readonly number[] => opened;
/** Changes whenever a locker opens or they all close: cheap to compare every frame. */
export const lockerVersion = (): number => version;
