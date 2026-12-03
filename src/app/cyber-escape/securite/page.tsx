import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { Logo } from "@/components/ui/Logo";
import { displayFont } from "@/lib/fonts";
import { securityHeaders } from "@/lib/security-headers";
import { CHALLENGE } from "../_lib/mission";

// « Comment ce jeu est protégé »: how the escape game keeps its own answers and its players safe,
// what the whole site sends to every browser, and, honestly, what all this does not protect.
// The headers shown are read from src/lib/security-headers.ts: the page cannot drift from what is sent.

export const metadata: Metadata = {
  title: `Comment ce jeu est protégé · ${CHALLENGE}`,
  description: "Réponses vérifiées sur le serveur, empreintes au lieu de réponses, en-têtes de sécurité, aucune donnée personnelle : comment le Cyber Escape Challenge se protège, et ses limites.",
};

const REPO = "https://github.com/ridha-gn/spiderverse-ndi-2026";

const MEASURES = [
  {
    title: "Vos réponses sont vérifiées sur le serveur",
    text: "Le navigateur envoie ce que vous avez trouvé, et le serveur répond seulement « oui » ou « non ». La bonne réponse n’arrive jamais dans votre navigateur, et une réponse fausse ne vous est pas renvoyée. C’est la leçon du verrou 5, appliquée au jeu lui-même.",
  },
  {
    title: "Les réponses ne sont écrites nulle part dans le code",
    text: "Notre code est public. Le serveur ne garde donc pas les réponses, mais leur empreinte SHA-256, et compare votre empreinte à la sienne en temps constant : le temps de réponse ne dit pas si vous êtes près du but.",
  },
  {
    title: "Le navigateur ne reçoit que ce que vous ouvrez",
    text: "Les pages du faux portail du verrou 1 sont servies une à une, à la demande. Un test automatique échoue si un fichier envoyé au navigateur importe les réponses ou les pages du portail.",
  },
  {
    title: "Deviner prend du temps",
    text: "Vingt réponses par minute et par adresse. Au-delà, le serveur demande d’attendre une minute.",
  },
  {
    title: "Rien de personnel",
    text: "Ni compte, ni nom, ni adresse e-mail. Votre progression reste dans votre navigateur, et vos réponses ne sont pas enregistrées. Seules les erreurs techniques du site sont journalisées, sans adresse IP, pour pouvoir les corriger.",
  },
  {
    title: "Tout est simulé",
    text: "Le portail, le fichier, le réseau et le lecteur de badge sont des décors : une adresse du portail n’est qu’une clé dans une table, aucun fichier n’est lu, rien n’est exécuté. Le jeu n’ajoute aucune vraie faille au site.",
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
  "Une réponse courte peut être trouvée en essayant : le frein de vingt essais par minute ralentit, il n’empêche pas. Il compte par serveur, pas pour tout le site.",
  "Comme le code est public, on peut aussi essayer des réponses contre les empreintes, sans passer par le serveur. Les réponses n’ont aucune valeur : nous protégeons le plaisir de jouer, pas un secret.",
  "Les pages du site sont préparées à l’avance pour être rapides. Elles contiennent de petits scripts que Next.js écrit dans la page, et la politique de sécurité doit donc les accepter. Les interdire demanderait de fabriquer chaque page à chaque visite.",
  "Chaque réponse peut, par nature, être déduite de ce que le jeu vous montre : c’est le jeu.",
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
            Des tests automatiques accompagnent le code, et nous les lançons avant chaque mise en ligne. Ils résolvent chaque verrou à partir de ce que le joueur
            voit, sans jamais écrire la réponse, vérifient qu’aucune réponse n’atteint le navigateur, et contrôlent ces en-têtes.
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
            href="/cyber-escape/mission"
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
