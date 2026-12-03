import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { Logo } from "@/components/ui/Logo";
import { displayFont } from "@/lib/fonts";
import { CHALLENGE, LOCKS, MISSION, MUSEUM_URL as MUSEUM } from "./_lib/mission";

// Entry page of the Cyber Escape challenge, separate from the museum (national subject).
// Served at the root of cyber-escape.spiderverse-ndi.xyz (src/lib/subdomains.ts)
// and at /cyber-escape on every other address.

export const metadata: Metadata = {
  title: CHALLENGE,
  description: "Alerte aux Archives : un jeu d’évasion sur la cybersécurité dans le musée « Le Musée qui s’efface ». Six verrous, tout est simulé.",
};

/** The security room of the 3D visit (src/app/immersion, ?salle=cyber-escape): the visit starts inside it. */
const ROOM_3D = "/immersion?salle=cyber-escape";

const PROMISES = [
  { title: "Tout est simulé", text: "Le portail, les fichiers et le réseau du jeu sont des décors. Rien n’est attaqué, et le site ne contient aucune vraie faille." },
  { title: "Des indices à chaque verrou", text: "Trois indices, du plus vague au plus direct, seulement si vous les demandez. Pas de chrono qui vous met dehors." },
  { title: "Une leçon à chaque porte", text: "Chaque verrou ouvert explique en deux phrases l’erreur qu’il met en scène et comment l’éviter pour de vrai." },
];

export default function CyberEscapePage() {
  return (
    <main id="contenu" className={`theme-toile ${displayFont.variable} min-h-dvh bg-night text-white`}>
      <div className="mx-auto max-w-5xl px-4 py-10 sm:py-16">
        <Logo size={48} />
        <p className="mt-6 text-sm font-bold uppercase tracking-widest text-glow">
          <Icon name="bouclier" className="mr-2 text-mint" />
          Défi de la Nuit de l’Info 2026 · équipe Spiderverse
        </p>
        <h1 className="mt-2 max-w-4xl font-display text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-6xl">{CHALLENGE}</h1>
        <p className="mt-5 max-w-3xl text-lg text-lavender">
          Un jeu d’évasion sur la cybersécurité, dans notre musée «&nbsp;Le Musée qui s’efface&nbsp;». Six énigmes, une par
          grande famille de la sécurité informatique, à résoudre sans rien installer.
        </p>

        <section aria-labelledby="mission-title" className="mt-10 rounded-2xl border border-bug/50 bg-panel p-6">
          <p className="text-xs font-bold uppercase tracking-widest text-bug">02&nbsp;h&nbsp;14 · alerte</p>
          <h2 id="mission-title" className="mt-1 font-display text-3xl font-extrabold">
            {MISSION}
          </h2>
          <p className="mt-3 max-w-3xl text-lavender">
            Les souvenirs du musée s’effacent un à un. Quelqu’un est entré dans le réseau des Archives et a enfermé la console
            de restauration derrière six verrous. Vous êtes l’analyste de garde cette nuit&nbsp;: ouvrez-les avant que le
            dernier souvenir ne disparaisse.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            {/* The mission played in its room of the 3D museum, « Cyber Escape Challenge ». Same site as this page,
                so the progress (kept in the browser) is shared with the 2D version. */}
            <Link
              href={ROOM_3D}
              prefetch={false}
              data-track="Cyber : jouer dans le musée en 3D"
              className="inline-flex min-h-12 items-center justify-center rounded-xl bg-primary px-6 text-lg font-semibold text-white hover:bg-primary-700"
            >
              <Icon name="lecture" className="mr-2" />
              Jouer dans le musée en 3D
            </Link>
            <Link
              href="/cyber-escape/mission"
              data-track="Cyber : commencer la mission"
              className="inline-flex min-h-12 items-center justify-center rounded-xl border-2 border-thread px-6 text-lg font-semibold text-white hover:bg-thread"
            >
              Jouer en 2D, sans 3D
            </Link>
          </div>
          <p className="mt-3 text-sm text-mist">
            En 3D, la mission se joue dans la salle «&nbsp;Cyber Escape Challenge&nbsp;» du musée&nbsp;: chaque objet de la salle cache un
            verrou. La version 2D est la même mission, plus légère, au clavier ou sur un petit téléphone.
          </p>
        </section>

        <section aria-labelledby="locks-title" className="mt-5">
          <h2 id="locks-title" className="font-display text-2xl font-extrabold">
            Six verrous, six familles de la cybersécurité
          </h2>
          <ol className="mt-4 grid gap-4 md:grid-cols-2">
            {LOCKS.map((lock, index) => (
              <li key={lock.id} className="rounded-2xl border border-thread bg-panel p-5">
                <p className="text-xs font-bold uppercase tracking-widest text-mist">
                  Verrou {index + 1} · {lock.field} <span lang="en">({lock.category})</span>
                </p>
                <h3 className="mt-1 font-display text-xl font-extrabold">{lock.title}</h3>
                <p className="mt-2 text-lavender">{lock.brief}</p>
                {!lock.ready && <p className="mt-3 inline-block rounded-lg bg-black/25 px-3 py-1 text-sm font-semibold text-mist">En cours d’installation</p>}
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="promises-title" className="mt-5 rounded-2xl border border-thread bg-panel p-6">
          <h2 id="promises-title" className="font-display text-2xl font-extrabold">
            Un jeu, pas une attaque
          </h2>
          <ul className="mt-4 grid gap-5 md:grid-cols-3">
            {PROMISES.map((promise) => (
              <li key={promise.title}>
                <h3 className="font-semibold text-white">
                  <Icon name="valide" className="mr-2 text-mint" />
                  {promise.title}
                </h3>
                <p className="mt-1 text-lavender">{promise.text}</p>
              </li>
            ))}
          </ul>
          <Link
            href="/cyber-escape/securite"
            data-track="Cyber : comment ce jeu est protégé"
            className="mt-5 inline-flex min-h-11 items-center rounded-xl border-2 border-thread px-5 font-semibold hover:bg-thread"
          >
            <Icon name="bouclier" className="mr-2 text-mint" />
            Comment ce jeu est protégé
          </Link>
        </section>

        <section aria-labelledby="museum-title" className="mt-5 rounded-2xl border border-mint/40 bg-[#0f3d36] p-6">
          <h2 id="museum-title" className="font-display text-2xl font-extrabold text-mint">
            Le site à défendre&nbsp;: Le Musée qui s’efface
          </h2>
          <p className="mt-2 max-w-3xl text-white/90">
            Le jeu se passe dans les coulisses de notre sujet national, un musée des réussites de l’humanité de 2006 à 2046.
            L’intrus, le portail et les Archives du jeu sont imaginés.
          </p>
          <a href={MUSEUM} className="mt-5 inline-flex min-h-11 items-center rounded-xl border-2 border-mint px-5 font-semibold text-mint hover:bg-mint/10">
            Visiter le musée
          </a>
        </section>
      </div>
    </main>
  );
}
