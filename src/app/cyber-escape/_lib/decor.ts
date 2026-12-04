// The decoration of the security room: every object can be used, and says a line of the story or a general
// security tip. Never an answer: the values of the mission stay on the server. Client-safe, no three.js:
// the 3D room (src/app/immersion/_three/soc-room.ts) and both pages' panels read it.

import { HOSTS, INCIDENT_ID } from "./game";

const NB = " ";

export const DECOR_IDS = [
  "cctv",
  "whiteboard",
  "clock",
  "shelves",
  "coffee",
  "snacks",
  "ups",
  "switch",
  "cables",
  "poster-passwords",
  "poster-phishing",
  "poster-updates",
  "balcony",
] as const;
export type DecorId = (typeof DECOR_IDS)[number];

export type Decor = {
  /** What the object is called when the player looks at it. */
  name: string;
  verb: string;
  title: string;
  text: string;
  /** Only in the 3D museum, where the room opens onto the balcony. */
  museumOnly?: true;
};

export const DECOR: Record<DecorId, Decor> = {
  cctv: {
    name: "Le mur de vidéosurveillance",
    verb: "Regarder",
    title: "Neuf caméras sur le musée",
    text: `Chaque écran passe en boucle les images d’une salle du musée${NB}: l’accueil, la rotonde, les cinq salles, le casino, le Mur de l’Oubli. Quand la Jauge de l’Oubli baisse, les images pâlissent une à une${NB}: c’est L’Effaceur au travail. Arrêtez-le avant qu’elles ne deviennent blanches.`,
  },
  whiteboard: {
    name: "Le tableau blanc",
    verb: "Lire",
    title: `Ticket ${INCIDENT_ID}`,
    text: `L’équipe de nuit a noté le plan${NB}: le poste SOC-01 et le portail d’administration, puis la preuve USB à la station d’analyse, en lecture seule, puis le canal à couper au pare-feu. Suivez-le dans l’ordre.`,
  },
  clock: {
    name: "L’horloge murale",
    verb: "Regarder",
    title: "02 h 14, la nuit de l’alerte",
    text: `L’horloge est partie de l’heure de l’alerte et avance avec la mission. Sans chrono, le temps ne compte plus${NB}: prenez-le.`,
  },
  shelves: {
    name: "Les rayonnages des Archives",
    verb: "Examiner",
    title: "Les boîtes d’archives",
    text: `Des dossiers papier, rangés par année, de 2006 à 2046. Ici, rien ne s’efface${NB}: c’est la copie hors ligne. Une bonne sauvegarde est toujours rangée loin du réseau.`,
  },
  coffee: {
    name: "Le coin café",
    verb: "Examiner",
    title: "Un café, deux sucres",
    text: `La machine est encore chaude. Une tasse porte un post-it «${NB}mot de passe Wi-Fi au dos${NB}». Un mot de passe sur un post-it, c’est un mot de passe pour tout le monde.`,
  },
  snacks: {
    name: "Les en-cas",
    verb: "Manger un en-cas",
    title: "Le panier de l’équipe de nuit",
    text: `Biscuits, barres et fruits pour tenir jusqu’au matin. Avant d’aller grignoter, l’équipe verrouille son poste${NB}: une session ouverte, c’est une porte ouverte.`,
    museumOnly: true,
  },
  ups: {
    name: "L’onduleur",
    verb: "Examiner",
    title: "Onduleur ups-01",
    text: `Batterie à 100${NB}%. S’il y a une coupure, il tient la salle quarante minutes${NB}: juste le temps de la mission. La disponibilité fait aussi partie de la sécurité.`,
  },
  switch: {
    name: "Le commutateur réseau",
    verb: "Examiner",
    title: `Commutateur sw-core-01`,
    text: `Ses voyants clignotent à chaque échange entre les machines du musée. Le trafic de cette nuit passe par ici, puis par le pare-feu ${HOSTS.firewall.name}, avant de sortir.`,
  },
  cables: {
    name: "Les câbles au sol",
    verb: "Suivre",
    title: "Les câbles réseau",
    text: `Le bleu et le jaune relient le poste SOC-01 à la baie serveurs. Le gris va vers la station d’analyse${NB}? Non${NB}: il s’arrête à sa lampe. La station reste hors réseau, et c’est voulu.`,
  },
  "poster-passwords": {
    name: `L’affiche «${NB}Mots de passe${NB}»`,
    verb: "Lire",
    title: "Un mot de passe, ce n’est pas un mot",
    text: `Un mot du dictionnaire suivi d’une année se devine en quelques secondes. Préférez une phrase de passe longue, différente pour chaque site, rangée dans un gestionnaire de mots de passe.`,
  },
  "poster-phishing": {
    name: `L’affiche «${NB}Hameçonnage${NB}»`,
    verb: "Lire",
    title: "Avant de cliquer, regardez l’adresse",
    text: `Un message urgent, un lien qui ressemble au bon site${NB}: c’est souvent un piège. Vérifiez l’adresse, et en cas de doute passez par le site officiel.`,
  },
  "poster-updates": {
    name: `L’affiche «${NB}Mises à jour${NB}»`,
    verb: "Lire",
    title: "Mettre à jour, c’est se protéger",
    text: `La plupart des attaques passent par des failles déjà corrigées. Installer les mises à jour vite ferme ces portes.`,
  },
  balcony: {
    name: "La sortie vers le balcon",
    verb: "Lire",
    title: "Retour à la Galerie haute",
    text: `Cette porte ramène au balcon de la rotonde. Votre mission reste où vous l’avez laissée${NB}: vous pourrez revenir la finir.`,
    museumOnly: true,
  },
};

export const isDecorId = (value: string): value is DecorId => (DECOR_IDS as readonly string[]).includes(value);
