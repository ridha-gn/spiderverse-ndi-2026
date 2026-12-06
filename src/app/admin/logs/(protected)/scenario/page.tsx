import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { getDb } from "@/db";
import { scenarios } from "@/db/schema";
import { ScenarioQuiz } from "../../_components/ScenarioQuiz";
import { leaveScenario } from "../../_lib/actions";
import { startScenario } from "../../_lib/scenario";
import { COFFEE_SECONDS, findVariant } from "../../_lib/scenario-data";
import { getScope } from "../../_lib/scope";

export const metadata: Metadata = { title: "Scénario jury — Logs" };
export const dynamic = "force-dynamic";

async function currentScenario() {
  const { scenarioId } = await getScope();
  if (!scenarioId) return null;
  const [row] = await getDb().select().from(scenarios).where(eq(scenarios.id, scenarioId));
  const variant = row ? findVariant(row.variant) : undefined;
  return row && variant ? { row, variant } : null;
}

function Story() {
  return (
    <>
      <p className="font-display text-3xl font-extrabold text-crema">8&nbsp;h&nbsp;30 (enfin… plutôt 10&nbsp;h&nbsp;30)</p>
      <p className="mt-3 leading-relaxed text-silk">
        Vous posez votre café. Un message laissé hier&nbsp;: <em>«&nbsp;Des utilisateurs disent que ça a planté hier.&nbsp;»</em>
        <br />
        Pas d’heure. Pas de capture. Vous avez quitté le bureau à 15&nbsp;h&nbsp;45, et le collègue qui a laissé le message est{" "}
        <strong className="text-warning">en RTT</strong>.
      </p>
      <p className="mt-4 leading-relaxed text-silk">À vous de retrouver ce qui s’est passé avant que le café ne refroidisse.</p>
    </>
  );
}

export default async function ScenarioPage() {
  const current = await currentScenario();

  if (!current) {
    return (
      <main id="contenu" className="logs-solid mx-auto max-w-3xl px-4 py-8 md:px-8">
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-silk sm:text-4xl">
          <Icon name="cafe" className="mr-2 text-crema" />
          Scénario jury chronométré
        </h1>
        <blockquote className="mt-8 border-l-2 border-crema/70 pl-5">
          <Story />
        </blockquote>
        <section aria-labelledby="how-title" className="mt-8 border-t border-thread pt-6 text-mist">
          <h2 id="how-title" className="font-display text-lg font-extrabold text-silk">Comment ça marche</h2>
          <ol className="mt-2 list-decimal space-y-1 pl-5">
            <li>«&nbsp;Lancer le scénario&nbsp;» crée l’historique d’hier, rien que pour vous, et démarre le chrono.</li>
            <li>Ouvrez le tableau des incidents pour enquêter (recherche, filtres, diagnostic).</li>
            <li>Répondez à trois questions&nbsp;: quand, quel composant, quoi faire.</li>
          </ol>
          <p className="mt-2 text-sm text-mist">Objectif&nbsp;: moins de 5&nbsp;minutes. Vos journaux réels ne sont pas modifiés.</p>
          <form action={startScenario} className="mt-4">
            <button
              type="submit"
              data-track="Lancer le scénario"
              className="min-h-11 rounded-[6px] bg-glow px-5 font-semibold text-night transition-colors hover:bg-silk"
            >
              Lancer le scénario
            </button>
          </form>
        </section>
      </main>
    );
  }

  const { row, variant } = current;
  const questions = [
    { name: "time" as const, title: "Quand le plantage a-t-il eu lieu ?", hint: "regardez la colonne « Heure » de l’incident le plus fréquent.", options: variant.questions.time },
    { name: "component" as const, title: "Quel composant est en cause ?", hint: "le composant de l’incident aux nombreuses occurrences.", options: variant.questions.component },
    { name: "action" as const, title: "Que faut-il faire ?", hint: "ouvrez le diagnostic de l’incident : « Action suggérée ».", options: variant.questions.action },
  ];

  return (
    <main id="contenu" className="logs-solid mx-auto max-w-6xl px-4 py-6 md:px-8 md:py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-silk sm:text-4xl">Scénario jury</h1>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/admin/logs"
            target="_blank"
            rel="noopener"
            data-track="Ouvrir le tableau des incidents (scénario)"
            className="inline-flex min-h-11 items-center rounded-[6px] bg-glow px-4 font-semibold text-night transition-colors hover:bg-silk"
          >
            Ouvrir le tableau des incidents <span className="sr-only">(nouvel onglet)</span>
            <span aria-hidden="true"> ↗</span>
          </Link>
          <form action={startScenario}>
            <button type="submit" className="min-h-11 rounded-[6px] border border-thread px-4 font-semibold text-silk transition-colors hover:bg-raised">
              Recommencer
            </button>
          </form>
          <form action={leaveScenario}>
            <button type="submit" className="min-h-11 px-2 text-mist underline underline-offset-4 hover:text-silk">
              Quitter
            </button>
          </form>
        </div>
      </div>

      <ScenarioQuiz
        startedAt={row.startedAt.toISOString()}
        alreadySolvedMs={row.durationMs}
        coffeeSeconds={COFFEE_SECONDS}
        questions={questions}
        story={<Story />}
      />
    </main>
  );
}
