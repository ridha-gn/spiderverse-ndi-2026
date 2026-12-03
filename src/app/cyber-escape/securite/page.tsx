import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { Logo } from "@/components/ui/Logo";
import { displayFont } from "@/lib/fonts";
import { securityHeaders } from "@/lib/security-headers";
import { CHALLENGE, ROOM_PATH, RULES } from "../_lib/game";

// « Comment ce jeu est protégé »: how the escape game keeps its own answers and its players safe,
// what the whole site sends to every browser, and, honestly, what all this does not protect.
// The headers shown are read from src/lib/security-headers.ts: the page cannot drift from what is sent.

export const metadata: Metadata = {
  title: `Comment ce jeu est protégé · ${CHALLENGE}`,
  description: "Réponses vérifiées sur le serveur, partie signée, terminal simulé, en-têtes de sécurité, aucune donnée personnelle : comment le Cyber Escape Challenge se protège, et ses limites.",
};

const REPO = "https://github.com/ridha-gn/spiderverse-ndi-2026";

const NB = " ";

const MEASURES = [
  {
    title: "Vos réponses sont vérifiées sur le serveur",
    text: `Le navigateur envoie ce que vous avez trouvé, et le serveur répond seulement «${NB}oui${NB}» ou «${NB}non${NB}». Les solutions, les indices non demandés et l’état «${NB}résolu${NB}» n’existent jamais dans le code envoyé au navigateur${NB}: un test automatique échoue si un fichier de la page importe le code du serveur.`,
  },
  {
    title: "Aucune réponse dans le code public",
    text: `Notre code est public. Le mot de passe de la conservatrice, la brique, le mot de passe de l’archive, l’adresse de L’Effaceur, sa clé de session et le code d’arrêt sont calculés sur le serveur à partir d’une clé secrète (HMAC-SHA256) que le dépôt ne contient pas. Les comparaisons se font en temps constant.`,
  },
  {
    title: "Une partie signée, que le navigateur ne peut pas modifier",
    text: `Votre partie tient dans un cookie HttpOnly (inaccessible aux scripts), SameSite=Strict, préfixé __Host- et Secure en production, et signé HMAC-SHA256. Changer une lettre l’invalide${NB}: impossible de s’accorder un défi ou de remonter la jauge.`,
  },
  {
    title: "Des requêtes vérifiées",
    text: `Chaque réponse doit venir de ce site (en-têtes Origin et Sec-Fetch-Site), en JSON, et peser moins de 600${NB}octets. Une page d’un autre site ne peut donc pas jouer à votre place.`,
  },
  {
    title: "Deviner prend du temps",
    text: `Trente réponses par minute et par adresse, cent vingt commandes du terminal. Au-delà, le serveur demande d’attendre. Chaque erreur coûte aussi ${RULES.wrongPenalty}${NB}% de jauge.`,
  },
  {
    title: "Un terminal simulé, jamais un vrai",
    text: `La station forensic-01 ne lance aucune commande${NB}: le serveur reconnaît huit commandes d’une liste blanche (lsblk, mount, ls, cat, file, exiftool, binwalk, unzip) et calcule leur sortie sur un système de fichiers imaginaire. Pas de shell, pas d’eval, et les caractères comme ; | & $ sont refusés.`,
  },
  {
    title: "Un faux portail isolé",
    text: `Les pages du portail des Archives (/escape/…) sont de vraies routes du site, lisibles avec curl, mais elles ne touchent à aucune donnée du musée. Le navigateur intégré au jeu n’accepte que ces adresses et affiche leurs pages sans jamais exécuter leur HTML.`,
  },
  {
    title: "Rien de personnel",
    text: "Ni compte, ni nom, ni adresse e-mail. Votre partie tient dans son cookie, vos préférences (son, mode texte, carnet) dans votre navigateur. Seules les erreurs techniques du site sont journalisées, sans adresse IP, pour pouvoir les corriger.",
  },
];

/** What each header asks of the browser, in plain words. */
const MEANING: Record<string, string> = {
  "Content-Security-Policy":
    "Le navigateur n’exécute que les scripts du site, ne se connecte à aucun autre site, et refuse les plugins, les formulaires vers d’autres sites et l’affichage du site dans un cadre étranger.",
  "X-Frame-Options": "Aucune page du site ne peut être affichée dans un autre site (contre le « clickjacking »), pour les navigateurs anciens.",
  "X-Content-Type-Options": "Le navigateur ne devine pas le type d’un fichier : un texte ne peut pas être exécuté comme un script.",
  "Referrer-Policy": "En quittant le site, seule son adresse de base est transmise, jamais le chemin des pages visitées.",
  "Permissions-Policy": "Caméra, micro, localisation et paiement sont refusés à toutes les pages ; seul le plein écran reste permis, pour la visite en 3D.",
  "Cross-Origin-Opener-Policy": "Un autre site qui ouvre le nôtre dans une fenêtre ne peut pas agir sur elle, ni elle sur lui.",
};

const LIMITS = [
  `Une réponse courte peut être trouvée en essayant${NB}: le frein ralentit, il n’empêche pas. Il compte par serveur, pas pour tout le site.`,
  `Qui détient la clé secrète du serveur (l’équipe) peut afficher les solutions avec la commande npm run escape:solutions. Si elle fuitait, il suffirait d’en changer${NB}: toutes les réponses changeraient avec elle.`,
  "Les pages du site sont préparées à l’avance pour être rapides. Elles contiennent de petits scripts que Next.js écrit dans la page, et la politique de sécurité doit donc les accepter. Les interdire demanderait de fabriquer chaque page à chaque visite.",
  `Chaque réponse peut, par nature, être déduite de ce que le jeu vous montre${NB}: c’est le jeu.`,
];

const FURTHER = [
  { title: "NIST SP 800-207, Zero Trust Architecture", lang: "en", href: "https://csrc.nist.gov/pubs/sp/800/207/final" },
  { title: "MDN, Content Security Policy (CSP)", lang: undefined, href: "https://developer.mozilla.org/fr/docs/Web/HTTP/Guides/CSP" },
  { title: "OWASP Secure Headers Project", lang: "en", href: "https://owasp.org/www-project-secure-headers/" },
  { title: "RFC 9116, le fichier security.txt", lang: undefined, href: "https://www.rfc-editor.org/rfc/rfc9116" },
];

const card = "rounded-2xl border border-thread bg-panel p-5 sm:p-6";

export default function SecuritePage() {
  const headers = securityHeaders(false);
  return (
    <main id="contenu" className={`theme-toile ${displayFont.variable} min-h-dvh bg-night text-white`}>
      <div className="mx-auto max-w-4xl px-4 py-8 sm:py-14">
        <Link href="/cyber-escape" className="flex min-h-11 w-fit items-center gap-3 font-display text-lg font-extrabold">
          <Logo size={32} />
          {CHALLENGE}
        </Link>

        <p className="mt-8 text-sm font-bold uppercase tracking-widest text-glow">
          <Icon name="bouclier" className="mr-2 text-mint" />
          Les coulisses du jeu
        </p>
        <h1 className="mt-2 font-display text-4xl font-extrabold leading-tight sm:text-5xl">Comment ce jeu est protégé</h1>
        <p className="mt-4 max-w-3xl text-lg text-lavender">
          Un jeu sur la sécurité doit d’abord être sûr lui-même. Nous avons suivi une règle simple, au cœur de l’approche dite
          «&nbsp;Zero Trust&nbsp;»&nbsp;: ne jamais faire confiance par défaut, toujours vérifier. Ici, cela veut dire que votre
          navigateur n’est jamais cru sur parole. Voici ce que nous avons fait, et ce que cela ne protège pas.
        </p>

        <section aria-labelledby="jeu-title" className="mt-10">
          <h2 id="jeu-title" className="font-display text-2xl font-extrabold">
            Dans le jeu
          </h2>
          <ul className="mt-4 grid gap-4 md:grid-cols-2">
            {MEASURES.map((measure) => (
              <li key={measure.title} className={card}>
                <h3 className="font-semibold">
                  <Icon name="valide" className="mr-2 text-mint" />
                  {measure.title}
                </h3>
                <p className="mt-2 text-lavender">{measure.text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="site-title" className={`${card} mt-8`}>
          <h2 id="site-title" className="font-display text-2xl font-extrabold">
            Sur tout le site
          </h2>
          <p className="mt-2 max-w-3xl text-lavender">
            Chaque page, chaque fichier et chaque réponse du serveur, sur le musée comme sur le jeu, arrive avec ces consignes
            pour votre navigateur. Le site n’est servi qu’en HTTPS, et l’hébergeur impose aux navigateurs de s’en souvenir.
          </p>
          <dl className="mt-5 space-y-4">
            {headers.map((header) => (
              <div key={header.key} className="rounded-xl bg-night p-4">
                <dt className="font-mono text-sm font-semibold text-glow">{header.key}</dt>
                <dd className="mt-1 text-lavender">{MEANING[header.key]}</dd>
                <dd className="mt-2 break-words font-mono text-xs text-mist">{header.value}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="limites-title" className={`${card} mt-8`}>
          <h2 id="limites-title" className="font-display text-2xl font-extrabold">
            Ce que cela ne protège pas
          </h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-lavender">
            {LIMITS.map((limit) => (
              <li key={limit}>{limit}</li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="preuves-title" className={`${card} mt-8`}>
          <h2 id="preuves-title" className="font-display text-2xl font-extrabold">
            Comment nous le vérifions
          </h2>
          <p className="mt-2 max-w-3xl text-lavender">
            Des tests automatiques accompagnent le code, et nous les lançons avant chaque mise en ligne. Ils jouent chaque défi à partir de ce que le joueur
            voit, sans jamais écrire la réponse, vérifient qu’aucune réponse n’atteint le navigateur, qu’une partie falsifiée est refusée, et contrôlent ces en-têtes.
            Tout le code est lisible sur{" "}
            <a href={REPO} className="font-semibold text-glow underline underline-offset-4">
              GitHub
            </a>
            , sous licence MIT.
          </p>
          <p className="mt-3 max-w-3xl text-lavender">
            Vous avez trouvé un vrai problème sur le site, pas une énigme du jeu&nbsp;? Notre contact de sécurité est dans{" "}
            <a href="/.well-known/security.txt" className="font-mono font-semibold text-glow underline underline-offset-4">
              security.txt
            </a>
            .
          </p>
        </section>

        <section aria-labelledby="plus-title" className="mt-8">
          <h2 id="plus-title" className="font-display text-xl font-extrabold">
            Pour aller plus loin
          </h2>
          <ul className="mt-3 space-y-2">
            {FURTHER.map((link) => (
              <li key={link.href}>
                <a href={link.href} className="text-glow underline underline-offset-4" lang={link.lang}>
                  {link.title}
                </a>
              </li>
            ))}
          </ul>
        </section>

        <div className="mt-10 flex flex-wrap gap-3">
          <Link
            href={ROOM_PATH}
            className="inline-flex min-h-12 items-center justify-center rounded-xl bg-primary px-6 text-lg font-semibold text-white hover:bg-primary-700"
          >
            <Icon name="lecture" className="mr-2" />
            Jouer la mission
          </Link>
          <Link href="/cyber-escape" className="inline-flex min-h-12 items-center justify-center rounded-xl border-2 border-thread px-5 font-semibold hover:bg-thread">
            Retour au défi
          </Link>
        </div>
      </div>
    </main>
  );
}
