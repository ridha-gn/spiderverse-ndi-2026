import type { Metadata } from "next";
import Link from "next/link";
import { HOST, LEAD, PRIVACY_EMAIL, REPOSITORY, SITE_NAME, SITE_URL, TEAM, UPDATED, memberName } from "@/app/conforme/_lib/legal";

const NB = " ";

export const metadata: Metadata = { title: "Mentions légales" };

const h2 = "mt-10 font-display text-2xl font-extrabold";
const a = "font-medium text-primary-700 underline underline-offset-4";

// « Conforme by design »: who publishes the site and who hosts it (LCEN, art. 1-1).
export default function LegalNoticePage() {
  return (
    <main id="contenu" data-component="Conforme · Mentions légales" className="mx-auto w-full max-w-3xl px-4 pb-16 pt-10">
      <h1 className="font-display text-4xl font-extrabold tracking-tight sm:text-5xl">Mentions légales</h1>
      <p className="mt-3 text-ink-muted">
        Site {SITE_URL} et ses sous-domaines («{NB}{SITE_NAME}{NB}» et les défis de l’équipe). Mis à jour le {UPDATED}.
      </p>

      <h2 className={h2}>Éditeur</h2>
      <p className="mt-3">
        Ce site est publié à titre non professionnel, sans but commercial, par l’équipe étudiante <strong>Spiderverse</strong> pour la Nuit de l’Info
        2026. Conformément à l’article 1-1 (II) de la loi n°{NB}2004-575 du 21{NB}juin 2004 pour la confiance dans l’économie numérique (LCEN), les
        éléments d’identification des éditeurs ont été communiqués à l’hébergeur.
      </p>
      <h3 className="mt-6 font-display text-lg font-bold">Membres de l’équipe</h3>
      {/* role="list" keeps the list announced as one when its bullets are removed (Safari). */}
      <ul role="list" className="mt-3 grid list-none gap-2 sm:grid-cols-2 md:grid-cols-3">
        {TEAM.map((member) => (
          <li key={memberName(member)} className="rounded-lg border border-line bg-surface px-3 py-2">
            {memberName(member)}
            {member.lead ? <span className="block text-sm text-ink-muted">chef d’équipe</span> : null}
          </li>
        ))}
      </ul>

      <h2 className={h2}>Directeur de la publication</h2>
      <p className="mt-3">{memberName(LEAD)}, chef de l’équipe Spiderverse.</p>

      <h2 className={h2}>Contact</h2>
      <p className="mt-3">
        Par courriel{NB}: <a href={`mailto:${PRIVACY_EMAIL}`} className={a}>{PRIVACY_EMAIL}</a>. C’est aussi l’adresse pour toute question sur vos
        données personnelles.
      </p>

      <h2 className={h2}>Hébergeur</h2>
      <p className="mt-3">
        {HOST.name}, {HOST.address}. Contact{NB}: {HOST.contact}. Site{NB}:{" "}
        <a href={HOST.url} className={a}>
          vercel.com
        </a>
        .
      </p>

      <h2 className={h2}>Propriété intellectuelle et sources</h2>
      <p className="mt-3">
        Le code du site est publié sous licence MIT{NB}:{" "}
        <a href={REPOSITORY} className={a}>
          dépôt GitHub de l’équipe
        </a>
        . Les faits présentés dans le musée citent leur source{NB}; les «{NB}souvenirs du futur{NB}» (2027–2046) sont imaginés et signalés comme tels.
        Les images et sons sont faits par l’équipe ou libres de droits, crédités dans le fichier CREDITS.md du dépôt.
      </p>

      <h2 className={h2}>Données personnelles et statistiques</h2>
      <p className="mt-3">
        Ce que le site enregistre, pourquoi et combien de temps{NB}:{" "}
        <Link href="/confidentialite" className={a}>
          politique de confidentialité
        </Link>
        . Notre mesure d’audience, sans cookie, est publique{NB}:{" "}
        <Link href="/statistiques" className={a}>
          statistiques de visite
        </Link>
        .
      </p>
    </main>
  );
}
