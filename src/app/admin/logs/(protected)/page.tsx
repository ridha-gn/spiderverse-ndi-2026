import type { Metadata } from "next";
import Link from "next/link";
import type { LogLevel } from "@/db/schema";
import { diagnose } from "@/lib/logger/diagnose";
import { LOG_LEVELS } from "@/lib/logger/shared";
import { AutoRefresh } from "../_components/AutoRefresh";
import { IncidentWeb } from "../_components/IncidentWeb";
import { LevelBadge } from "../_components/LevelBadge";
import { TriggerErrorButton } from "../_components/TriggerErrorButton";
import { LEVEL_LABEL, formatAgo, formatDateTime, formatTime, shortId } from "../_lib/format";
import {
  PERIODS,
  getKpis,
  listComponents,
  listIncidents,
  type Filters,
  type IncidentRow,
  type Period,
} from "../_lib/queries";
import { getScope } from "../_lib/scope";
import { verdictHeadline, worstIncident } from "../_lib/verdict";

export const metadata: Metadata = { title: "Incidents — Logs" };
export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() || undefined;

function readFilters(params: Record<string, string | string[] | undefined>, inScenario: boolean): Filters {
  const level = one(params.niveau);
  const period = one(params.periode);
  return {
    q: one(params.q)?.slice(0, 100),
    component: one(params.composant)?.slice(0, 80),
    level: LOG_LEVELS.includes(level as LogLevel) ? (level as LogLevel) : undefined,
    period: PERIODS.some((p) => p.value === period) ? (period as Period) : inScenario ? "tout" : "7j",
  };
}

const field = "mt-1 min-h-11 w-full rounded-lg border border-thread bg-night-deep px-3 py-2 text-white placeholder:text-mist";

export default async function LogsDashboardPage({ searchParams }: { searchParams: SearchParams }) {
  const scope = await getScope();
  const inScenario = Boolean(scope.scenarioId);
  const filters = readFilters(await searchParams, inScenario);

  const [kpis, incidents, components] = await Promise.all([
    getKpis(scope),
    listIncidents(scope, filters),
    listComponents(scope),
  ]);

  const worst = worstIncident(incidents);
  const diagnosis = worst ? diagnose(worst.message) : null;

  return (
    <main id="contenu" className="mx-auto max-w-6xl px-4 py-6 md:px-8 md:py-10">
      {/* The question, then its answer in one sentence. */}
      <section aria-labelledby="page-title">
        <h1 id="page-title" className="text-base font-medium text-mist">
          {inScenario ? "Que s’est-il passé hier ?" : "Que s’est-il passé ?"}
        </h1>
        <p className="mt-2 max-w-4xl font-display text-3xl font-extrabold leading-[1.1] tracking-tight sm:text-4xl lg:text-5xl">
          {verdictHeadline(worst)}
        </p>
        {worst && diagnosis && (
          <div className="mt-4 max-w-3xl space-y-1 text-lavender">
            <p>Cause probable&nbsp;: {diagnosis.cause}</p>
            <p>
              Action suggérée&nbsp;: <strong className="font-semibold text-white">{diagnosis.action}</strong>
            </p>
            <Link
              href={`/admin/logs/${worst.fingerprint}`}
              className="inline-flex min-h-11 items-center font-semibold text-glow underline underline-offset-4"
            >
              Ouvrir le diagnostic {shortId(worst.fingerprint)}
            </Link>
          </div>
        )}
      </section>

      {!inScenario && (
        <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2">
          <TriggerErrorButton />
          <AutoRefresh />
        </div>
      )}

      <div className="mt-8 grid gap-6 lg:grid-cols-[3fr_2fr]">
        <section aria-labelledby="web-heading" className="rounded-2xl border border-thread bg-panel p-4 sm:p-6">
          <h2 id="web-heading" className="font-display text-lg font-extrabold">
            La toile
          </h2>
          <p className="text-sm text-mist">
            Chaque point est un incident&nbsp;: sa place donne l’heure, sa taille le nombre d’occurrences.
          </p>
          <IncidentWeb incidents={incidents} highlight={worst?.fingerprint} />
          <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-mist" aria-hidden="true">
            <span><span className="text-bug">●</span> Erreur</span>
            <span><span className="text-warning">●</span> Alerte</span>
            <span><span className="text-glow">●</span> Info</span>
          </p>
        </section>

        <section aria-label="Chiffres clés" className="rounded-2xl border border-thread bg-panel">
          <dl className="divide-y divide-thread">
            <Stat label={inScenario ? "Erreurs (partie)" : "Erreurs (24 h)"} value={String(kpis.errors)} />
            <Stat label="Incidents groupés" value={String(kpis.incidents)} />
            <Stat label="Composant le plus touché" value={kpis.topComponent ?? "—"} small />
            <div className="px-5 py-4">
              <dt className="text-sm text-mist">Statut actuel</dt>
              <dd className={`mt-1 font-display text-2xl font-extrabold ${kpis.errorsOngoing ? "text-warning" : "text-mint"}`}>
                <span aria-hidden="true">● </span>
                {kpis.errorsOngoing ? "Erreurs en cours" : "Stable"}
              </dd>
              <dd className="text-sm text-mist">
                {kpis.lastErrorAt ? `Dernière erreur ${formatAgo(kpis.lastErrorAt)}` : "Aucune erreur enregistrée"}
              </dd>
            </div>
          </dl>
        </section>
      </div>

      <form method="get" className="mt-8 grid gap-3 rounded-2xl border border-thread bg-panel p-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_auto]">
        <div>
          <label htmlFor="q" className="block text-sm font-medium text-lavender">
            Rechercher
          </label>
          <input id="q" name="q" type="search" defaultValue={filters.q} placeholder="« vide », « 404 », composant, page…" className={field} />
        </div>
        <Select id="composant" label="Composant" value={filters.component} options={components.map((c) => ({ value: c, label: c }))} empty="Tous" />
        <Select id="niveau" label="Niveau" value={filters.level} options={LOG_LEVELS.map((l) => ({ value: l, label: LEVEL_LABEL[l] }))} empty="Tous" />
        <Select id="periode" label="Période" value={filters.period} options={PERIODS} />
        <div className="flex items-end gap-2">
          <button type="submit" className="min-h-11 rounded-lg bg-primary px-4 py-2 font-semibold text-white hover:bg-primary-700">
            Filtrer
          </button>
          <Link href="/admin/logs" className="inline-flex min-h-11 items-center rounded-lg px-3 font-medium text-glow underline underline-offset-4">
            Effacer
          </Link>
        </div>
      </form>

      <section aria-labelledby="incidents-title" className="mt-6">
        <h2 id="incidents-title" className="font-display text-lg font-extrabold">
          Incidents <span className="font-sans text-base font-normal text-mist">({incidents.length})</span>
        </h2>
        {incidents.length === 0 ? (
          <p className="mt-3 rounded-2xl border border-dashed border-thread p-8 text-center text-mist">
            Aucun incident pour ces filtres. Bonne nouvelle&nbsp;!
          </p>
        ) : (
          <IncidentList incidents={incidents} highlight={worst?.fingerprint} />
        )}
      </section>
    </main>
  );
}

function Stat({ label, value, small }: { label: string; value: string; small?: boolean }) {
  return (
    <div className="px-5 py-4">
      <dt className="text-sm text-mist">{label}</dt>
      <dd className={`mt-1 break-words font-display font-extrabold ${small ? "text-xl" : "text-4xl"}`}>{value}</dd>
    </div>
  );
}

function Select({
  id,
  label,
  value,
  options,
  empty,
}: {
  id: string;
  label: string;
  value?: string;
  options: { value: string; label: string }[];
  empty?: string;
}) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-lavender">
        {label}
      </label>
      <select id={id} name={id} defaultValue={value ?? ""} className={field}>
        {empty && <option value="">{empty}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

function period(i: IncidentRow) {
  const start = formatTime(i.firstSeen);
  const end = formatTime(i.lastSeen);
  return start === end ? start : `${start} → ${end}`;
}

/** One row per incident, the most recent first; the verdict's incident is marked. */
function IncidentList({ incidents, highlight }: { incidents: IncidentRow[]; highlight?: string }) {
  return (
    <ul className="mt-3 divide-y divide-thread overflow-hidden rounded-2xl border border-thread bg-panel">
      {incidents.map((i) => (
        <li key={i.fingerprint}>
          <Link
            href={`/admin/logs/${i.fingerprint}`}
            className={`grid gap-x-4 gap-y-1 px-4 py-4 hover:bg-raised sm:grid-cols-[8.5rem_6rem_1fr_auto] sm:items-center sm:px-5 ${
              i.fingerprint === highlight ? "bg-[#2a1f36]" : ""
            }`}
          >
            <span className="text-sm tabular-nums text-lavender">
              {period(i)}
              <span className="block text-xs text-mist">{formatDateTime(i.firstSeen).split(",")[0]}</span>
            </span>
            <span>
              <LevelBadge level={i.level} />
            </span>
            <span className="min-w-0">
              <span className="block font-semibold text-white">{i.component}</span>
              <span className="block truncate text-sm text-mist">{i.message}</span>
            </span>
            <span className="text-right tabular-nums sm:min-w-16">
              <span className="font-display text-2xl font-extrabold">{i.count}</span>
              <span className="text-sm text-mist">&nbsp;×</span>
              <span className="block text-xs text-mist">
                {i.sessions} session{i.sessions > 1 ? "s" : ""}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
