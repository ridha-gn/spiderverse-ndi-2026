// The judges' solution guide to the Cyber Escape game, as data. The locks'
// titles, categories and lessons are read from the game itself
// (src/app/cyber-escape/_lib/mission.ts), so guide and game cannot drift apart.
// Like the game's own hints, the steps lead to each answer without writing it:
// the repository is public, and the answers stay on the server.

import type { LockId } from "@/app/cyber-escape/_lib/mission";

/** The game at its own address, the challenge's subdomain. */
export const GAME_URL = "https://cyber-escape.spiderverse-ndi.xyz";
export const MISSION_URL = `${GAME_URL}/mission`;
/** The mission with the judges' shortcut offered (the game asks before opening anything). */
export const SHORTCUT_URL = `${MISSION_URL}?parcours=jury`;
export const SECURITY_URL = `${GAME_URL}/securite`;

export type Walkthrough = {
  /** The real mistake the lock stages, in a few words. */
  stages: string;
  /** How to open it, step by step, with the game's own labels. */
  steps: readonly string[];
};

export const WALKTHROUGH: Record<LockId, Walkthrough> = {
  web: {
    stages: "Un compte de test oublié et un secret laissé dans ce que le navigateur reçoit.",
    steps: [
      "Sur la page du portail, cliquez sur «\u00a0Code source\u00a0». Un commentaire oublié donne l’identifiant d’un compte de test et dit que le mot de passe est rangé dans le dossier que les robots ne doivent pas voir.",
      "Dans le champ «\u00a0Adresse sur maintenance.musee.interne\u00a0», ouvrez /robots.txt\u00a0: il interdit deux dossiers aux robots, dont /sauvegarde/.",
      "Ouvrez /sauvegarde/\u00a0: le dossier liste ses fichiers. Le fichier de notes du stagiaire contient le mot de passe.",
      "Revenez à l’adresse / et connectez-vous avec cet identifiant et ce mot de passe.",
    ],
  },
  crypto: {
    stages: "Un chiffrement faible, cassé en essayant toutes ses clés.",
    steps: [
      "Chaque lettre du message est décalée du même nombre de places dans l’alphabet\u00a0: c’est le chiffre de César, qui n’a que 25 décalages possibles.",
      "Tournez la roue avec «\u00a0Reculer d’un cran\u00a0» et «\u00a0Avancer d’un cran\u00a0», en lisant «\u00a0Lecture avec ce décalage\u00a0»\u00a0: au décalage 7, le message devient du français.",
      "Le message finit par le mot de passe de la suite\u00a0: son dernier mot est la réponse.",
    ],
  },
  traces: {
    stages: "Des métadonnées mal nettoyées qui trahissent l’auteur d’un fichier.",
    steps: [
      "«\u00a0Aperçu\u00a0» montre une affiche presque vide, et «\u00a0Propriétés\u00a0» un auteur «\u00a0(effacé)\u00a0».",
      "Ouvrez «\u00a0Octets bruts\u00a0»\u00a0: un visualiseur hexadécimal, avec à droite les octets lisibles comme du texte.",
      "Dans cette colonne, un chemin de fichier commence par C:\\Users\\ suivi du nom du compte qui a créé l’affiche\u00a0: ce nom d’utilisateur est la réponse.",
    ],
  },
  reseau: {
    stages: "Une fuite de données, repérée au volume de ce qui sort du réseau.",
    steps: [
      "Le journal montre quinze échanges. Les machines du musée ont une adresse qui commence par 10.\u00a0; toutes les autres sont à l’extérieur.",
      "Activez «\u00a0Seulement ce qui sort du musée\u00a0», puis «\u00a0Trier par volume\u00a0».",
      "Une seule machine du musée envoie des dizaines de mégaoctets vers une adresse inconnue. Le plus gros échange de la nuit est un leurre\u00a0: une sauvegarde qui reste à l’intérieur.",
      "La réponse est l’adresse de cette machine, celle qui commence par 10., ou son nom.",
    ],
  },
  reverse: {
    stages: "Un mot de passe caché dans un programme qui tourne chez l’utilisateur.",
    steps: [
      "Le programme compare le mot de passe à une liste de nombres, «\u00a0cle\u00a0».",
      "Pour la lettre n°\u00a0i, il prend la liste en partant de la fin et retire 3\u00a0: le résultat est le code d’une lettre.",
      "Avec la «\u00a0Table des codes des lettres\u00a0», on reconstruit le mot\u00a0: le dernier nombre, 100, moins 3 donne 97, «\u00a0a\u00a0», et ainsi de suite.",
    ],
  },
  pwn: {
    stages: "Un dépassement de tampon\u00a0: une saisie copiée sans vérifier sa longueur.",
    steps: [
      "Le lecteur range le nom dans huit cases\u00a0; la neuvième contient le rôle (V, G ou A). La console demande le rôle A, administrateur.",
      "Tapez un nom dans «\u00a0Nom écrit sur le badge\u00a0»\u00a0: la mémoire du lecteur se dessine case par case. Rien n’empêche un neuvième caractère, qui écrase le rôle.",
      "Huit lettres suivies de A donnent le rôle administrateur, par exemple ARCHIVES puis A. Avec dix caractères, le lecteur plante.",
    ],
  },
};

/**
 * The idea behind the right option of each part of the incident report, in order. The wrong options
 * are the very mistakes the locks staged; the server says which parts to redo, never which option is right.
 */
export const REPORT_IDEAS: readonly string[] = [
  "Le portail de maintenance oublié, où un compte de test était resté ouvert.",
  "Le chiffre de César, qui se casse en essayant ses 25 décalages.",
  "Le chemin d’accès resté dans les octets bruts du fichier, avec le nom d’utilisateur.",
  "Une machine du musée qui envoyait beaucoup, la nuit, vers une adresse extérieure inconnue, et non «\u00a0le plus gros échange\u00a0», qui était une sauvegarde interne.",
  "Le programme contenait de quoi reconstruire le mot de passe, et tout programme peut être lu.",
  "Un nom trop long a débordé sur la case du rôle\u00a0: un dépassement de tampon.",
  "Fermer les comptes de test, ne laisser aucun secret dans ce qui part vers le navigateur et vérifier les secrets sur un serveur. Les trois autres mesures répètent les erreurs de la nuit.",
];
