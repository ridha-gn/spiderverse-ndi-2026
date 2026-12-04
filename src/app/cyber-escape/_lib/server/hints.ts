// Server only. Three free hints per challenge: where to look, what to do, then every step. They are sent to the
// page only once asked for, so the last ones, which come close to the answer, are never in
// the browser's code. None of them writes an answer: the values come from the key (secrets.ts).

import type { ChallengeId } from "../game";

const NB = " ";

const HINTS: Record<ChallengeId, readonly string[]> = {
  web: [
    // 1. Where to look.
    `Tout se passe sur le poste SOC-01${NB}: allumez-le, puis regardez le portail des Archives. Un navigateur ne montre pas tout${NB}: le bouton «${NB}Code source${NB}» (ou Ctrl+U) affiche ce que la page cache.`,
    // 2. What to do.
    `Dans le code source, un commentaire parle des robots. Ouvrez /escape/robots.txt${NB}: il liste les dossiers interdits aux robots d’indexation. Ce qu’on cache aux robots, n’importe qui peut l’ouvrir.`,
    // 3. Every step, without the value.
    `Étape par étape${NB}: 1. ouvrez /escape/sauvegarde-conservateur/${NB}; 2. cliquez notes.txt${NB}: l’identifiant (c.verdier) et le mot de passe de la conservatrice y sont écrits${NB}; 3. ouvrez /escape/archives-admin et connectez-vous avec eux${NB}; 4. lisez le message épinglé du panneau${NB}: il donne le numéro de la brique. Le mot de passe et le numéro s’ajoutent ensuite à «${NB}Preuves trouvées${NB}».`,
  ],
  forensics: [
    // 1. Where to look.
    `Branchez la clé USB dans le dock de la station forensic-01, puis tapez help dans le terminal${NB}: il liste les commandes, avec des exemples. La carte «${NB}Commandes utiles${NB}» à côté les remplit pour vous.`,
    // 2. What to do.
    `Une preuve ne se modifie jamais${NB}: montez la clé en lecture seule (mount -o ro /dev/sdb1 /mnt/usb), puis ls /mnt/usb. La photo cache deux choses${NB}: un indice dans ses métadonnées (exiftool) et une archive collée après l’image (binwalk).`,
    // 3. Every step, without the value.
    `Étape par étape${NB}: 1. exiftool /mnt/usb/photo.png${NB}: la clé de l’archive est le mot de passe de c.verdier écrit à l’envers (de la dernière lettre à la première, majuscules et chiffres gardés)${NB}; 2. binwalk -e /mnt/usb/photo.png extrait l’archive dans _photo.png.extracted/${NB}; 3. unzip -P suivi du mot de passe à l’envers, puis le chemin du fichier .zip extrait${NB}; 4. cat journal_effaceur.log${NB}: recopiez la clé de session «${NB}SK-…${NB}» dans «${NB}Rapport de preuve${NB}».`,
  ],
  network: [
    // 1. Where to look.
    `Ouvrez la console du pare-feu fw-zt-01 dans la baie serveurs. L’onglet «${NB}Connexions${NB}» montre ce qui entre dans le musée et ce qui en sort.`,
    // 2. What to do.
    `Cherchez la connexion sortante de srv-memoire-01 vers le port 8443 qui envoie des gigaoctets${NB}: son adresse est celle du journal de L’Effaceur, déjà dans «${NB}Preuves trouvées${NB}». Une autre adresse de la même plage est un leurre${NB}: comparez les chiffres un à un.`,
    // 3. Every step, without the value.
    `Étape par étape${NB}: 1. sur la ligne dont l’adresse est celle de «${NB}Preuves trouvées${NB}», cliquez «${NB}Bloquer${NB}» (ou ajoutez la règle dans l’onglet «${NB}Règles${NB}»)${NB}; 2. ne bloquez aucune adresse du musée (10.20.46.…)${NB}; 3. ouvrez l’onglet «${NB}Journaux${NB}»${NB}: le code d’arrêt à six chiffres y apparaît${NB}; 4. tapez-le sur le clavier de la porte de sortie.`,
  ],
};

export const hintTexts = (): Record<ChallengeId, readonly string[]> => HINTS;
