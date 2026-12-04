import type { Metadata } from "next";
import Link from "next/link";
import { Icon, type IconName } from "@/components/ui/Icon";
import { Logo } from "@/components/ui/Logo";
import type { ReactNode } from "react";
import { DisplayCase } from "../(app)/_components/DisplayCase";
import { KindBadge } from "../(app)/_components/KindBadge";
import { StatusBadge } from "./_components/StatusBadge";
import { MISSION_URL, SECURITY_URL } from "./cyber-escape/guide";

// Jury Hub — docs/JURY_HUB_SPEC.md. Served at /jury and at jury.spiderverse-ndi.xyz
// (see src/proxy.ts). Text between «…» depends on the national subject and is
// filled in on Thursday night; nothing in «…» may remain at 07:00.

export const metadata: Metadata = {
  title: "Espace jury",
  description: "Tout pour évaluer le projet Spiderverse : application, démo, défi logs, rapport et équipe.",
};

const REPO_URL = "https://github.com/ridha-gn/spiderverse-ndi-2026";
// The other challenges, each at its own subdomain (src/lib/subdomains.ts).
const OTHER_CHALLENGES: { id: string; icon: IconName; challenge: string; title: string; text: ReactNode; links: { href: string; label: string }[] }[] = [
  {
    id: "casino",
    icon: "etoile",
    challenge: "All in sur l’expérience utilisateur",
    title: "Casino des Souvenirs — 2046",
    text: (
      <>
        Le casino du musée&nbsp;: six jeux avec des jetons virtuels (aucun argent réel) et les cartes du musée. Le serveur
        distribue, tire et paie&nbsp;; Nova, le guide, apprend où le visiteur hésite.
      </>
    ),
    links: [{ href: "https://all-in.spiderverse-ndi.xyz", label: "Ouvrir le casino" }],
  },
  {
    id: "casse-site",
    icon: "eclair",
    challenge: "Casse-site",
    title: "Le Mur de l’Oubli",
    text: (
      <>
        Un casse-briques dans le musée&nbsp;: une rangée de briques par salle, une brique par œuvre. Casser une rangée sauve
        les souvenirs du futur de la salle. Astuce&nbsp;: tapez «&nbsp;casse&nbsp;» sur n’importe quelle page du musée.
      </>
    ),
    links: [{ href: "https://casse-site.spiderverse-ndi.xyz", label: "Jouer au Mur de l’Oubli" }],
  },
  {
    id: "conforme",
    icon: "bouclier",
    challenge: "Conforme by design",
    title: "Un site conforme dès sa conception",
    text: (
      <>
        Tout le site suit le RGPD et les règles sur les traceurs&nbsp;: aucun script tiers, et une mesure d’audience maison,
        sans cookie. Pour tester&nbsp;: visitez une page du musée, puis ouvrez les statistiques&nbsp;; votre visite y apparaît
        en quelques secondes.
      </>
    ),
    links: [
      { href: "https://conforme.spiderverse-ndi.xyz", label: "Statistiques d’audience" },
      { href: "/confidentialite", label: "Politique de confidentialité" },
      { href: "/mentions-legales", label: "Mentions légales" },
    ],
  },
];

const DEMO_PASSWORD = process.env.ADMIN_PASSWORD ?? "« à définir »";

const NAV = [
  { href: "#demo", label: "Démo" },
  { href: "#defi-logs", label: "Défi logs" },
  { href: "#cyber-escape", label: "Cyber Escape" },
  { href: "#autres-defis", label: "Autres défis" },
  { href: "#rapport", label: "Rapport" },
  { href: "#equipe", label: "Équipe" },
];

const STEPS = [
  { action: "Sur la page d’accueil, cliquez sur « Commencer la visite »", feature: "Le musée" },
  { action: "Sauvez un souvenir du futur : répondez à sa question — essayez d’abord une mauvaise réponse", feature: "Contenu sourcé" },
  { action: "Dans l’espace logs, cliquez sur « Déclencher une erreur »", feature: "Défi logs" },
  { action: "L’erreur apparaît sur la toile et dans la liste des incidents, avec sa cause", feature: "Défi logs" },
];

const DOORS = [
  {
    step: "Étape 1",
    title: "Tableau des incidents",
    text: "Recherche, filtres, regroupement et cause probable de chaque erreur.",
    href: "/admin/logs",
    cta: "Ouvrir le tableau admin",
    visual: (
      <pre className="h-full overflow-hidden rounded-[10px] bg-ink p-4 font-mono text-xs leading-relaxed text-white" aria-hidden="true">
        {"02:13:07 "}
        <span className="text-[#f8a39b]">ERREUR</span>
        {" api/expositions 500\n↳ composant : Musée · Souvenirs\n↳ cause probable : réponse vide\n↳ 40 occurrences regroupées"}
      </pre>
    ),
  },
  {
    step: "Étape 2",
    title: "Scénario jury chronométré",
    text: "Trois questions : quand, quel composant, quoi faire. Avant que le café ne refroidisse.",
    href: "/admin/logs/scenario",
    cta: "Lancer le scénario",
    visual: (
      <div className="flex h-full flex-col items-center justify-center rounded-[10px] bg-gradient-to-br from-[#fdf0c4] to-[#fbe08a] p-4 text-[#92400e]" aria-hidden="true">
        <Icon name="cafe" size={40} />
        <span className="font-mono text-2xl font-bold">05:00</span>
        <span className="text-sm">Le café refroidit…</span>
      </div>
    ),
  },
  {
    step: "Étape 3",
    title: "Erreur en direct",
    text: "Provoquez un vrai incident, inoffensif, et suivez-le dans les logs en quelques secondes.",
    href: "/admin/logs",
    cta: "Essayer",
    visual: (
      <div className="flex h-full flex-col items-center justify-center rounded-[10px] bg-gradient-to-br from-[#3730a3] to-primary p-4 text-center text-white" aria-hidden="true">
        <span className="font-bold">
          <Icon name="eclair" className="mr-1.5" />
          Déclencher une erreur réelle
        </span>
        <span className="mt-1 text-sm text-white/85">elle apparaît en quelques secondes</span>
      </div>
    ),
  },
];

const STACK = ["Next.js", "Vercel", "Neon Postgres", "Licence MIT", "Sources citées", "Conçu avec Claude Code"];

export default function JuryHubPage() {
  return (
    <div className="min-h-dvh bg-white">
      <header className="sticky top-0 z-10 border-b border-line bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <Link href="/jury" className="flex min-h-11 items-center gap-3 font-bold">
            <Logo />
            Spiderverse
          </Link>
          <nav aria-label="Sections de l’espace jury" className="order-3 w-full sm:order-none sm:w-auto">
            <ul className="flex gap-1 overflow-x-auto text-sm font-medium">
              {NAV.map((n) => (
                <li key={n.href}>
                  <a href={n.href} className="flex min-h-11 items-center whitespace-nowrap rounded-lg px-3 hover:bg-surface">
                    {n.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <StatusBadge />
        </div>
      </header>

      <main id="contenu">
        {/* 1 — Hero */}
        <section className="bg-gradient-to-br from-accent-50 via-white to-primary-50">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 lg:grid-cols-2 lg:py-20">
            <div>
              <p className="inline-block rounded-full bg-primary-50 px-3 py-1 text-sm font-semibold text-primary-700">
                Nuit de l’Info 2026 · Sujet national
              </p>
              <h1 className="mt-4 text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">
                Vingt ans de réussites à visiter, <span className="text-primary-700">vingt ans de futur à sauver.</span>
              </h1>
              <p className="mt-5 max-w-prose text-lg text-ink-muted">
                Comment transmettre les réussites de l’Humanité, de 2006 à 2046, et donner envie de construire la
                suite&nbsp;? «&nbsp;Le Musée qui s’efface&nbsp;» fait visiter des faits réels et sourcés, puis invite
                chacun à sauver des souvenirs du futur.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link href="/" data-track="Lancer l’application (hub)" className="rounded-xl bg-primary px-5 py-3 font-semibold text-white hover:bg-primary-700">
                  <Icon name="lecture" className="mr-1.5" />
                  Lancer l’application
                </Link>
                <a href="#demo" className="rounded-xl border border-line bg-white px-5 py-3 font-semibold hover:bg-surface">
                  Voir la démo (90&nbsp;s)
                </a>
              </div>
              <dl className="mt-8 flex flex-wrap gap-x-8 gap-y-4">
                <Stat value="< 5 min" label="pour diagnostiquer un plantage" />
                <Stat value="5" label="salles à visiter" />
                <Stat value="100 %" label="open source (MIT)" />
              </dl>
            </div>
            {/* A live miniature of the museum, built from its real components. */}
            <div className="rounded-2xl bg-ink p-3 shadow-xl shadow-primary/20" aria-hidden="true">
              <div className="space-y-4 rounded-xl bg-white p-5 text-ink">
                <p className="text-sm text-ink-muted">Aperçu du musée · Salle Espace</p>
                <div className="flex items-start justify-between gap-4 border-l-4 border-accent pl-4">
                  <div>
                    <p className="text-4xl font-extrabold leading-none">2019</p>
                    <div className="mt-2">
                      <KindBadge kind="reel" />
                    </div>
                    <p className="mt-2 text-lg font-bold leading-tight">La première image d’un trou noir</p>
                  </div>
                  <DisplayCase icon="trou-noir" tone="reel" />
                </div>
                <div className="flex items-start justify-between gap-4 rounded-xl border-2 border-dashed border-primary/60 p-4">
                  <div>
                    <p className="text-4xl font-extrabold leading-none text-primary-700">2041</p>
                    <div className="mt-2">
                      <KindBadge kind="futur" />
                    </div>
                    <p className="mt-2 text-lg font-bold leading-tight">L’observatoire de la face cachée</p>
                    <p className="text-sm text-ink-muted">Ce souvenir s’efface… à vous de le sauver.</p>
                  </div>
                  <DisplayCase icon="antenne" tone="futur" dim />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2 — Demo video + 30-second path */}
        <section id="demo" aria-labelledby="demo-title" className="mx-auto grid max-w-6xl gap-8 px-4 py-16 lg:grid-cols-[3fr_2fr]">
          <div>
            <p className="text-sm font-bold uppercase tracking-widest text-primary-700">Vidéo de démonstration</p>
            <h2 id="demo-title" className="mt-1 text-3xl font-extrabold tracking-tight">Tout comprendre en 90&nbsp;secondes</h2>
            <div className="mt-5 flex aspect-video items-center justify-center rounded-2xl bg-gradient-to-br from-[#1e1b4b] via-[#312e81] to-[#0f6b63] p-6 text-center text-white">
              <p>
                <span className="block text-lg font-semibold">Vidéo bientôt en ligne</span>
                <span className="text-sm text-white/80">Muette, sous-titrée en français, avec chapitres — publiée le 4&nbsp;décembre.</span>
              </p>
            </div>
          </div>
          <div className="rounded-2xl border border-line p-6">
            <p className="inline-block rounded-full bg-warning-50 px-3 py-1 text-sm font-bold text-warning-700">
              <Icon name="chrono" className="mr-1.5" />
              30 secondes
            </p>
            <h3 className="mt-3 text-2xl font-extrabold">Tester en 30&nbsp;secondes</h3>
            <p className="text-sm text-ink-muted">Le chemin le plus court vers nos meilleures fonctionnalités.</p>
            <ol className="mt-5 space-y-4">
              {STEPS.map((s, i) => (
                <li key={s.action} className="flex gap-4 border-b border-dashed border-line pb-4 last:border-0">
                  <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary font-bold text-white">
                    {i + 1}
                  </span>
                  <span>
                    <span className="sr-only">Étape {i + 1}&nbsp;: </span>
                    {s.action}
                    <span className="block text-sm font-semibold text-success-700">{s.feature}</span>
                  </span>
                </li>
              ))}
            </ol>
            <Link href="/" className="mt-2 block rounded-xl bg-primary px-5 py-3 text-center font-semibold text-white hover:bg-primary-700">
              Démarrer le parcours <span aria-hidden="true">→</span>
            </Link>
          </div>
        </section>

        {/* 3 — Logs challenge */}
        <section id="defi-logs" aria-labelledby="logs-title" className="bg-surface">
          <div className="mx-auto max-w-6xl px-4 py-16">
            <p className="text-sm font-bold uppercase tracking-widest text-primary-700">Pour le jury du défi · Campus la Futaie</p>
            <h2 id="logs-title" className="mt-1 text-3xl font-extrabold tracking-tight">
              <Icon name="cafe" className="mr-2 text-primary-700" />
              Un café, deux sucres, trois erreurs dans les logs
            </h2>
            <p className="mt-2 max-w-3xl text-ink-muted">
              Un plantage signalé hier, sans heure ni capture&nbsp;: notre système permet de comprendre ce qui s’est passé en
              moins de 5&nbsp;minutes.
            </p>
            <ul className="mt-8 grid gap-5 md:grid-cols-3">
              {DOORS.map((d) => (
                <li key={d.title} className="flex flex-col rounded-2xl border border-line bg-white p-5">
                  <div className="h-36">{d.visual}</div>
                  <p className="mt-4 text-xs font-bold uppercase tracking-widest text-ink-muted">{d.step}</p>
                  <h3 className="mt-1 text-lg font-bold">{d.title}</h3>
                  <p className="mt-1 flex-1 text-ink-muted">{d.text}</p>
                  <Link href={d.href} className="mt-4 flex min-h-11 items-center justify-between border-t border-line pt-3 font-semibold text-primary-700">
                    {d.cta} <span aria-hidden="true">→</span>
                  </Link>
                </li>
              ))}
            </ul>
            <p className="mt-6 flex flex-wrap items-center gap-2 rounded-xl bg-white px-4 py-3">
              <Icon name="cle" className="text-primary-700" /> Accès admin de démonstration&nbsp;: identifiant
              <code className="rounded-md border border-line bg-surface px-2 py-0.5 font-mono font-bold">jury</code>
              mot de passe
              <code className="rounded-md border border-line bg-surface px-2 py-0.5 font-mono font-bold">{DEMO_PASSWORD}</code>
            </p>
          </div>
        </section>

        {/* Cyber Escape challenge — the game, its solution guide, how it is protected */}
        <section id="cyber-escape" aria-labelledby="cyber-title" className="mx-auto max-w-6xl px-4 py-16">
          <p className="text-sm font-bold uppercase tracking-widest text-primary-700">Pour le jury du défi · Cyber Escape Challenge</p>
          <h2 id="cyber-title" className="mt-1 text-3xl font-extrabold tracking-tight">
            <Icon name="cadenas" className="mr-2 text-primary-700" />
            L’Effaceur
          </h2>
          <p className="mt-2 max-w-3xl text-ink-muted">
            Un jeu d’évasion dans la salle de sécurité du musée, en 3D&nbsp;: trois défis (sécurité web, investigation numérique,
            sécurité réseau), puis le code d’arrêt à la porte de sortie. Tout est simulé, les réponses sont vérifiées sur le serveur et la
            partie tient dans un cookie signé.
          </p>
          <ul className="mt-6 flex flex-wrap gap-3">
            <li>
              <a href={MISSION_URL} className="flex min-h-11 items-center rounded-xl bg-primary px-5 font-semibold text-white hover:bg-primary-700">
                Jouer la mission
              </a>
            </li>
            <li>
              <Link href="/jury/cyber-escape" className="flex min-h-11 items-center rounded-xl border-2 border-primary px-5 font-semibold text-primary-700 hover:bg-primary-50">
                Guide de résolution et raccourci
              </Link>
            </li>
            <li>
              <a href={SECURITY_URL} className="flex min-h-11 items-center rounded-xl border border-line px-5 font-semibold hover:bg-surface">
                Comment ce jeu est protégé
              </a>
            </li>
          </ul>
        </section>

        {/* The other challenges, each at its own subdomain */}
        <section id="autres-defis" aria-labelledby="autres-defis-title" className="bg-surface">
          <div className="mx-auto max-w-6xl px-4 py-16">
            <p className="text-sm font-bold uppercase tracking-widest text-primary-700">Pour le jury des autres défis</p>
            <h2 id="autres-defis-title" className="mt-1 text-3xl font-extrabold tracking-tight">Chaque défi à sa propre adresse</h2>
            <ul className="mt-8 grid gap-5 md:grid-cols-3">
              {OTHER_CHALLENGES.map((c) => (
                <li key={c.id} id={c.id} className="flex flex-col rounded-2xl border border-line bg-white p-6">
                  <p className="text-sm font-bold uppercase tracking-widest text-primary-700">{c.challenge}</p>
                  <h3 className="mt-1 text-xl font-bold">
                    <Icon name={c.icon} className="mr-2 text-primary-700" />
                    {c.title}
                  </h3>
                  <p className="mt-3 text-ink-muted">{c.text}</p>
                  <ul className="mt-auto flex flex-col gap-2 pt-5">
                    {c.links.map((l, i) => (
                      <li key={l.href}>
                        <a
                          href={l.href}
                          className={
                            i === 0
                              ? "flex min-h-11 items-center justify-center rounded-xl bg-primary px-5 font-semibold text-white hover:bg-primary-700"
                              : "flex min-h-11 items-center justify-center rounded-xl border border-line px-5 font-semibold hover:bg-surface"
                          }
                        >
                          {l.label}
                        </a>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* 4 + 5 + 6 — Report, slides, behind the scenes, team */}
        <section id="rapport" aria-label="Rapport, présentation, coulisses et équipe" className="mx-auto grid max-w-6xl gap-5 px-4 py-16 md:grid-cols-2">
          <Card kicker="Rapport" title="Rapport technique (2 à 4 pages)">
            <p className="text-ink-muted">Problème · Solution · Choix de conception · Architecture · Défi logs · Sources</p>
            <p className="mt-3 text-sm font-semibold">Disponible le 4&nbsp;décembre (lecture en ligne et PDF).</p>
          </Card>
          <Card kicker="Présentation" title="Slides de présentation">
            <p className="text-ink-muted">5 à 8 slides, intégrées ici et en PDF.</p>
            <p className="mt-3 text-sm font-semibold">Disponibles le 4&nbsp;décembre.</p>
          </Card>
          <Card kicker="Coulisses" title="Architecture & transparence">
            <ul className="flex flex-wrap gap-2">
              {STACK.map((s) => (
                <li key={s} className="rounded-lg bg-surface px-3 py-1.5 text-sm font-medium">
                  {s}
                </li>
              ))}
            </ul>
            <p className="mt-4 text-sm">
              <a href={REPO_URL} className="font-semibold text-primary-700 underline underline-offset-4">
                Dépôt GitHub
              </a>
              {" · "}
              <a href={`${REPO_URL}/blob/main/CREDITS.md`} className="font-semibold text-primary-700 underline underline-offset-4">
                Crédits et licences
              </a>
            </p>
          </Card>
          <Card id="equipe" kicker="Équipe" title="« Spiderverse » · « École »">
            <p className="text-ink-muted">«&nbsp;noms, rôles&nbsp;» — chef de projet, front, back / logs, design, contenu.</p>
          </Card>
        </section>
      </main>

      <footer className="border-t border-line bg-surface">
        <p className="mx-auto max-w-6xl px-4 py-6 text-sm text-ink-muted">
          Nuit de l’Info 2026 · équipe Spiderverse · code sous licence MIT
        </p>
      </footer>
    </div>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div>
      <dt className="sr-only">{label}</dt>
      <dd>
        <span className="block text-2xl font-extrabold">{value}</span>
        <span className="text-sm text-ink-muted">{label}</span>
      </dd>
    </div>
  );
}

function Card({ id, kicker, title, children }: { id?: string; kicker: string; title: string; children: ReactNode }) {
  return (
    <article id={id} className="rounded-2xl border border-line p-6">
      <p className="text-sm font-bold uppercase tracking-widest text-primary-700">{kicker}</p>
      <h2 className="mt-1 text-xl font-bold">{title}</h2>
      <div className="mt-3">{children}</div>
    </article>
  );
}
