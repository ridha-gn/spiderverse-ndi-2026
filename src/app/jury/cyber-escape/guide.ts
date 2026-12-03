// The judges' solution guide to the Cyber Escape game, as data. The challenges' titles, categories and
// lessons are read from the game itself (src/app/cyber-escape/_lib/game.ts), so guide and game cannot
// drift apart. The steps lead to each answer without writing it: the values (passwords, brick, address,
// session key, shutdown code) are derived on the server from a secret key the public repository does not
// hold, and the team prints them with `npm run escape:solutions`.

import type { ChallengeId } from "@/app/cyber-escape/_lib/game";

const NB = " ";

/** The game at its own address, the challenge's subdomain. */
export const GAME_URL = "https://cyber-escape.spiderverse-ndi.xyz";
export const MISSION_URL = `${GAME_URL}/mission`;
/** The mission with the judges' shortcut offered (the game asks before opening anything). */
export const SHORTCUT_URL = `${MISSION_URL}?parcours=jury`;
export const SECURITY_URL = `${GAME_URL}/securite`;

export type Walkthrough = {
  /** The real mistake the challenge stages, in a few words. */
  stages: string;
  /** How to solve it, step by step, with the game's own labels. */
  steps: readonly string[];
  /** What comes right after it, before the next challenge. */
  then: string;
};

export const WALKTHROUGH: Record<ChallengeId, Walkthrough> = {
  web: {
    stages: `Un dossier «${NB}caché${NB}» par robots.txt, et des identifiants écrits dans un fichier lisible depuis le Web.`,
    steps: [
      `Au poste SOC-01, appuyez sur le bouton d’alimentation. Le navigateur s’ouvre sur le portail des Archives. Cliquez «${NB}Code source${NB}» (ou Ctrl+U)${NB}: un commentaire de l’en-tête parle des robots.`,
      `Ouvrez /escape/robots.txt${NB}: il interdit deux dossiers aux robots, dont le dossier de sauvegarde de la conservatrice.`,
      `Ouvrez /escape/sauvegarde-conservateur/${NB}: le dossier liste ses fichiers. notes.txt contient l’identifiant et le mot de passe de la conservatrice.`,
      `Connectez-vous sur /escape/archives-admin avec eux. Le panneau d’administration affiche un message épinglé${NB}: le numéro de la brique qui cache la clé de preuve.`,
    ],
    then: `Au mur de l’Oubli, cassez cette brique avec la balle (le casse-briques du musée), ou nommez-la dans «${NB}Sans jouer${NB}: desceller une brique par son numéro${NB}». Derrière${NB}: la clé USB «${NB}Evidence #0417${NB}». Ce passage n’est pas un défi et ne coûte rien.`,
  },
  forensics: {
    stages: "Une archive ZIP collée après la fin d’une image PNG, et un indice laissé dans les métadonnées de l’image.",
    steps: [
      `À la station forensic-01, branchez la clé dans le dock. Dans le terminal${NB}: lsblk, puis mount -o ro /dev/sdb1 /mnt/usb (en lecture seule${NB}: une preuve ne se modifie pas).`,
      `ls /mnt/usb, puis exiftool /mnt/usb/photo.png${NB}: la description dit que la clé est «${NB}ce que c.verdier tape chaque matin, lu dans un miroir${NB}», son mot de passe écrit à l’envers.`,
      `binwalk /mnt/usb/photo.png montre une archive ZIP après la fin de l’image${NB}; binwalk -e /mnt/usb/photo.png l’extrait dans _photo.png.extracted/.`,
      `unzip sur le fichier .zip extrait, avec le mot de passe à l’envers, donne journal_effaceur.log. cat le lit${NB}: l’adresse IP de L’Effaceur et sa clé de session «${NB}SK-…${NB}».`,
      `Versez la clé de session dans «${NB}Rapport de preuve${NB}». La vraie photo.png peut aussi être téléchargée et analysée avec les vrais outils.`,
    ],
    then: "La baie serveurs s’ouvre.",
  },
  network: {
    stages: "Une fuite de données vers le serveur de commande de L’Effaceur, coupée au pare-feu à partir d’une preuve.",
    steps: [
      `À la baie, ouvrez la console du pare-feu fw-zt-01. L’onglet «${NB}Connexions${NB}» liste les échanges de la nuit.`,
      `srv-memoire-01 envoie des gigaoctets vers le port 8443 de l’adresse lue dans journal_effaceur.log. Une autre adresse de la même plage est un leurre, et bloquer un service du musée coûte de la jauge.`,
      `Bloquez cette adresse (bouton de la ligne, ou onglet «${NB}Règles${NB}»). L’onglet «${NB}Journaux${NB}» affiche alors le code d’arrêt d’urgence à six chiffres.`,
    ],
    then: "Tapez ce code sur le clavier de la porte de sortie. La porte s’ouvre, le onzième souvenir est sauvé et le badge « Archiviste certifié » est remis.",
  },
};
