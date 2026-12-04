"use client";

// « Votre progression »: the casino's dashboard (games/dashboard.ts). Shown on its own page (/table/progression)
// and in the 3D room, on the board near the entrance (CasinoPanel.tsx). Words carry every value: no colour alone.

import Link from "next/link";
import { levelLabel } from "../_lib/ai/levels";
import type { TableCard, TableRoom } from "../_lib/data/deck";
import { dashboardOf, type Dashboard as Data } from "../_lib/games/dashboard";
import type { CasinoHook } from "./useCasino";

const NB = " ";
const percent = (n: number) => `${Math.round(n * 100)}${NB}%`;
const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;

export function Dashboard({ casino, cards, rooms }: { casino: CasinoHook; cards: readonly TableCard[]; rooms: readonly TableRoom[] }) {
  if (!casino.view) return <p className="text-mist">Le tableau s’allume…</p>;
  return <DashboardView dashboard={dashboardOf(casino.view, cards, rooms)} />;
}

function Bar({ value, label }: { value: number; label: string }) {
  return (
    <span className="mt-1 block h-2 w-full overflow-hidden rounded-full bg-thread" aria-hidden="true" title={label}>
      <span className="block h-full rounded-full bg-glow" style={{ width: `${Math.round(Math.max(0, Math.min(1, value)) * 100)}%` }} />
    </span>
  );
}

export function DashboardView({ dashboard: d }: { dashboard: Data }) {
  const { level } = d;
  return (
    <div className="space-y-6">
      <section aria-labelledby="progression-niveau" className="rounded-2xl bg-raised p-4">
        <h3 id="progression-niveau" className="font-display text-xl font-extrabold">
          Votre progression
        </h3>
        <p className="mt-2 text-2xl font-extrabold">{levelLabel(level)}</p>
        <div role="meter" aria-label="Genres de carte maîtrisés" aria-valuemin={0} aria-valuemax={10} aria-valuenow={level.mastered} className="mt-2">
          <Bar value={level.mastered / 10} label={`${level.mastered} sur 10`} />
        </div>
        <p className="mt-2 text-sm text-mist">
          {plural(level.mastered, "genre")} de carte maîtrisé{level.mastered > 1 ? "s" : ""} sur 10
          {level.next ? ` · encore ${level.next.need} pour le niveau ${level.next.name}` : ` · le plus haut niveau`}.
        </p>
      </section>

      <dl className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl bg-raised p-4">
          <dt className="text-sm text-mist">Jeux essayés</dt>
          <dd className="text-2xl font-extrabold">{d.tried} sur 5</dd>
        </div>
        <div className="rounded-2xl bg-raised p-4">
          <dt className="text-sm text-mist">Bonnes réponses</dt>
          <dd className="text-2xl font-extrabold">
            {d.answers.right} sur {d.answers.total}
            {d.answers.total > 0 && <span className="block text-sm font-semibold text-mist">{percent(d.answers.right / d.answers.total)}</span>}
          </dd>
        </div>
        <div className="rounded-2xl bg-raised p-4">
          <dt className="text-sm text-mist">Cartes découvertes</dt>
          <dd className="text-2xl font-extrabold">
            {d.cards.owned} sur {d.cards.total}
          </dd>
        </div>
      </dl>

      <section aria-labelledby="progression-suite" className="rounded-2xl border-2 border-glow/60 p-4">
        <h3 id="progression-suite" className="text-sm font-bold text-mist">
          Prochain défi conseillé par Nova
        </h3>
        <p className="mt-1 text-lg font-extrabold">{d.next.label}</p>
        <p className="mt-1 text-sm leading-relaxed">{d.next.why}</p>
        <Link href={d.next.href} className="mt-2 inline-flex min-h-11 items-center font-semibold text-glow underline underline-offset-4">
          Y aller
        </Link>
      </section>

      <section aria-labelledby="progression-apprentissage">
        <h3 id="progression-apprentissage" className="font-display text-lg font-extrabold">
          Ce que vous maîtrisez, genre par genre
        </h3>
        <ul className="mt-2 grid gap-2 sm:grid-cols-2">
          {d.arms.map((arm) => (
            <li key={`${arm.room}:${arm.kind}`} className="rounded-xl bg-raised p-3 text-sm">
              <span className="font-bold">
                {arm.kind === "reel" ? "Faits réels" : "Souvenirs du futur"} · {arm.roomName}
              </span>
              <span className="block text-mist">
                {arm.seen === 0
                  ? "Pas encore vu"
                  : `${plural(arm.seen, "réponse")} · réussite estimée ${percent(arm.success)}${arm.mastered ? " · maîtrisé" : ""}`}
              </span>
              <Bar value={arm.seen === 0 ? 0 : arm.success} label={arm.seen === 0 ? "pas encore vu" : percent(arm.success)} />
            </li>
          ))}
        </ul>
      </section>

      <div className="grid gap-6 sm:grid-cols-2">
        <section aria-labelledby="progression-cartes">
          <h3 id="progression-cartes" className="font-display text-lg font-extrabold">
            Vos cartes, par type
          </h3>
          <ul className="mt-2 space-y-1 text-sm">
            {d.cards.byNature.map((n) => (
              <li key={n.nature}>
                {n.label}{NB}: {n.owned} sur {n.total}
              </li>
            ))}
          </ul>
          <h3 className="mt-4 font-display text-lg font-extrabold">Vos parties</h3>
          <ul className="mt-2 space-y-1 text-sm">
            {d.games.map((g) => (
              <li key={g.id}>
                {g.name}{NB}: {g.played === 0 ? "pas encore joué" : `${g.played} fois`}
              </li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="progression-succes">
          <h3 id="progression-succes" className="font-display text-lg font-extrabold">
            Succès
          </h3>
          <ul className="mt-2 space-y-2 text-sm">
            {d.achievements.map((a) => (
              <li key={a.name}>
                <span className="font-bold">{a.name}</span> — {a.done ? "obtenu" : "à obtenir"}
                <span className="block text-mist">{a.what}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
