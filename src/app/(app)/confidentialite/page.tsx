import type { Metadata } from "next";
import Link from "next/link";
import { DeviceData } from "@/app/conforme/_components/DeviceData";
import { RETENTION_MONTHS } from "@/app/conforme/_lib/audience";
import { PRIVACY_EMAIL, PROCESSINGS, PROCESSORS, STORAGE, TEAM_COOKIES, THIRD_PARTIES, UPDATED } from "@/app/conforme/_lib/legal";

const NB = " ";

export const metadata: Metadata = { title: "Politique de confidentialité" };

const h2 = "mt-12 scroll-mt-6 font-display text-2xl font-extrabold";
const a = "font-medium text-primary-700 underline underline-offset-4";
const kinds = { cookie: "Cookie", localStorage: "Stockage local", sessionStorage: "Stockage de session" } as const;

// « Conforme by design »: what the site does with data (GDPR art. 13), written from src/app/conforme/_lib/legal.ts.
export default function PrivacyPage() {
  return (
    <main id="contenu" data-component="Conforme · Confidentialité" className="mx-auto w-full max-w-4xl px-4 pb-16 pt-10">
      <h1 className="font-display text-4xl font-extrabold tracking-tight sm:text-5xl">Politique de confidentialité</h1>
      <p className="mt-3 text-ink-muted">Mise à jour le {UPDATED}.</p>

      <section aria-labelledby="bref" className="mt-8 rounded-xl border border-line bg-surface p-5">
        <h2 id="bref" className="font-display text-xl font-extrabold">
          En bref
        </h2>
        <ul className="mt-3 list-disc space-y-1 pl-6">
          <li>Pas de compte, pas de formulaire, pas de publicité{NB}: nous ne vous demandons ni nom ni adresse électronique.</li>
          <li>Aucun traceur soumis à consentement{NB}: c’est pourquoi ce site n’affiche pas de bandeau cookies.</li>
          <li>Nos statistiques sont faites maison, sans cookie ni identifiant, et elles sont publiques.</li>
          <li>Vos parties et vos souvenirs restent sur votre appareil{NB}: vous pouvez les voir et les effacer plus bas.</li>
        </ul>
      </section>

      <h2 id="responsable" className={h2}>
        Qui est responsable{NB}?
      </h2>
      <p className="mt-3">
        L’équipe Spiderverse, éditrice du site (voir les{" "}
        <Link href="/mentions-legales" className={a}>
          mentions légales
        </Link>
        ). Pour toute question ou demande sur vos données{NB}: <a href={`mailto:${PRIVACY_EMAIL}`} className={a}>{PRIVACY_EMAIL}</a>. Nous n’avons pas
        de délégué à la protection des données{NB}: il n’est pas obligatoire pour un site comme le nôtre.
      </p>

      <h2 id="traitements" className={h2}>
        Ce que nous traitons, et pourquoi
      </h2>
      <div className="mt-4 space-y-4">
        {PROCESSINGS.map((p) => (
          <section key={p.id} id={p.id === "audience" ? undefined : p.id} aria-labelledby={`t-${p.id}`} className="rounded-xl border border-line p-4">
            <h3 id={`t-${p.id}`} className="font-display text-lg font-extrabold">
              {p.name}
            </h3>
            <dl className="mt-2 grid gap-x-4 gap-y-2 text-sm sm:grid-cols-[11rem_1fr]">
              <dt className="font-semibold">Pourquoi</dt>
              <dd>{p.purpose}</dd>
              <dt className="font-semibold">Quelles données</dt>
              <dd>{p.data}</dd>
              <dt className="font-semibold">Base légale</dt>
              <dd>{p.basis}</dd>
              <dt className="font-semibold">Qui les reçoit</dt>
              <dd>{p.recipients}</dd>
              <dt className="font-semibold">Combien de temps</dt>
              <dd>{p.retention}</dd>
            </dl>
          </section>
        ))}
      </div>

      <h2 id="audience" className={h2}>
        Notre mesure d’audience, sans cookie
      </h2>
      <p className="mt-3">
        À chaque page affichée, votre navigateur envoie à notre serveur une seule information{NB}: l’adresse de la page. Le serveur enregistre la date,
        le site et cette page. Il n’enregistre ni votre adresse IP, ni votre navigateur, ni aucun identifiant, et rien n’est écrit sur votre
        appareil pour cela{NB}; la seule chose lue est votre éventuel refus d’être compté (plus bas), pour le respecter. Les statistiques sont donc anonymes dès l’enregistrement, servent seulement à savoir quelles pages du musée sont vues, ne
        sont croisées avec rien et ne suivent personne d’un site à l’autre. Elles sont conservées {RETENTION_MONTHS}{NB}mois (la CNIL admet jusqu’à
        25{NB}mois) et sont{" "}
        <Link href="/statistiques" className={a}>
          publiques
        </Link>
        .
      </p>
      <p className="mt-3">
        Comme aucun traceur n’est déposé et que la seule lecture sert à respecter votre refus (un choix que vous avez fait, exempté par
        l’article{NB}82), ce compteur n’a pas à recueillir votre consentement. Vous pouvez tout de même refuser d’être compté,
        en un clic, ci-dessous{NB}; nous respectons aussi automatiquement le réglage Global Privacy Control ou «{NB}Do Not Track{NB}» de votre navigateur.
      </p>

      <h2 id="appareil" className={h2}>
        Vos données sur cet appareil
      </h2>
      <p className="mt-3">
        Le site garde quelques éléments dans votre navigateur pour que les jeux et la visite fonctionnent comme vous l’attendez. Ils ne quittent pas
        votre appareil (sauf le jeton du casino et le cookie du jeu Cyber Escape, renvoyés à notre seul serveur pour jouer, sans donnée personnelle)
        et ne servent à rien d’autre.
      </p>
      <DeviceData />
      <div className="mt-6 overflow-x-auto">
        <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
          <caption className="mb-2 text-left font-semibold">Tout ce que le site peut garder sur votre appareil</caption>
          <thead>
            <tr className="border-b border-line text-ink-muted">
              <th scope="col" className="py-2 pr-3 font-medium">Nom</th>
              <th scope="col" className="py-2 pr-3 font-medium">Type</th>
              <th scope="col" className="py-2 pr-3 font-medium">À quoi il sert</th>
              <th scope="col" className="py-2 pr-3 font-medium">Durée</th>
              <th scope="col" className="py-2 font-medium">Consentement</th>
            </tr>
          </thead>
          <tbody>
            {[...STORAGE, ...TEAM_COOKIES].map((item) => (
              <tr key={item.key} className="border-b border-line/60 align-top">
                <td className="py-2 pr-3 font-mono text-xs">{item.key}</td>
                <td className="py-2 pr-3">{kinds[item.kind]}</td>
                <td className="py-2 pr-3">
                  {item.what} <span className="text-ink-muted">({item.where})</span>
                </td>
                <td className="py-2 pr-3">{item.duration}</td>
                <td className="py-2">{item.why}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 id="tiers" className={h2}>
        Services tiers et partage
      </h2>
      <ul className="mt-3 list-disc space-y-2 pl-6">
        {THIRD_PARTIES.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>

      <h2 id="transferts" className={h2}>
        Sous-traitants et transferts hors de l’Union européenne
      </h2>
      <p className="mt-3">Deux prestataires traitent des données pour nous, aux États-Unis{NB}:</p>
      <ul className="mt-3 space-y-3">
        {PROCESSORS.map((p) => (
          <li key={p.name} className="rounded-xl border border-line p-4 text-sm">
            <p className="font-semibold">{p.name}</p>
            <p className="mt-1">{p.role}</p>
            <p className="mt-1">Lieu{NB}: {p.where}.</p>
            <p className="mt-1">
              Garantie{NB}: {p.safeguard}.{" "}
              <a href={p.url} className={a}>
                Sa politique de confidentialité
              </a>
            </p>
          </li>
        ))}
      </ul>

      <h2 id="droits" className={h2}>
        Vos droits
      </h2>
      <p className="mt-3">
        Vous pouvez demander l’accès à vos données, leur rectification, leur effacement, la limitation de leur traitement, et vous opposer à un
        traitement fondé sur notre intérêt légitime (articles 15 à 21 du RGPD). Écrivez à <a href={`mailto:${PRIVACY_EMAIL}`} className={a}>{PRIVACY_EMAIL}</a>
        {NB}: nous répondons sous un mois. Comme nous n’enregistrons ni nom, ni adresse IP, ni identifiant durable, nous ne pourrons souvent retrouver
        aucune donnée vous concernant (article 11 du RGPD){NB}; ce que votre appareil garde, vous pouvez l’effacer vous-même ci-dessus.
      </p>
      <p className="mt-3">
        Aucune donnée ne vous est demandée pour utiliser le site, et aucune décision automatisée n’est prise à votre sujet.
      </p>
      <p className="mt-3">
        Si vous estimez que vos droits ne sont pas respectés, vous pouvez adresser une réclamation à la CNIL{NB}:{" "}
        <a href="https://www.cnil.fr/fr/plaintes" className={a}>
          cnil.fr/fr/plaintes
        </a>
        , ou par courrier{NB}: CNIL, Service des plaintes, 3{NB}place de Fontenoy, 75007{NB}Paris.
      </p>
    </main>
  );
}
