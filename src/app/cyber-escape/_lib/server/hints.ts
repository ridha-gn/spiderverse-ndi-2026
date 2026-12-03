// Server only. Three hints per challenge, from the vaguest to the most direct. They are sent to the page only
// once asked for (and paid for in points), so the last ones, which come close to the answer, are never in
// the browser's code. None of them writes an answer: the values come from the key (secrets.ts).

import type { ChallengeId } from "../game";

const NB = " ";

const HINTS: Record<ChallengeId, readonly string[]> = {
  web: [
    `Un navigateur ne montre pas tout. Ouvrez le code source de la page d’accueil du portail${NB}: un développeur y a laissé un commentaire.`,
    `Le commentaire parle des robots. Les consignes d’un site aux robots d’indexation sont toujours à la même adresse${NB}: /escape/robots.txt. Ce qu’on leur interdit, un curieux peut l’ouvrir.`,
    `Ouvrez /escape/sauvegarde-conservateur/ puis notes.txt${NB}: l’identifiant et le mot de passe de la conservatrice y sont. Connectez-vous sur /escape/archives-admin, puis lisez le message du panneau.`,
  ],
  forensics: [
    `Une preuve ne se modifie jamais. Repérez la clé avec lsblk, puis montez-la en lecture seule${NB}: mount -o ro /dev/sdb1 /mnt/usb. Ensuite, ls /mnt/usb.`,
    `Une image peut cacher deux choses${NB}: des métadonnées (exiftool) et des données collées après sa fin (binwalk, puis binwalk -e pour les extraire).`,
    `«${NB}Lu dans un miroir${NB}», c’est écrit à l’envers${NB}: le mot de passe de l’archive est celui de la conservatrice, de la dernière lettre à la première. unzip -P <mot de passe> sur le fichier .zip extrait, puis cat journal_effaceur.log.`,
  ],
  network: [
    `Le tableau des connexions montre ce qui entre dans le musée et ce qui en sort. Une seule adresse correspond à celle du journal de L’Effaceur.`,
    `Cherchez la connexion sortante de srv-memoire-01 vers le port 8443${NB}: comparez son adresse à celle de journal_effaceur.log. Une autre adresse de la même plage est un leurre.`,
    `Ajoutez une règle «${NB}Bloquer${NB}» pour l’adresse du journal, puis ouvrez l’onglet «${NB}Journaux${NB}»${NB}: le code d’arrêt d’urgence y apparaît. N’entrez pas une adresse du musée.`,
  ],
};

export const hintTexts = (): Record<ChallengeId, readonly string[]> => HINTS;
