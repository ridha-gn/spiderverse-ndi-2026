import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import type { LogLevel } from "@/db/schema";
import { diagnose } from "@/lib/logger/diagnose";
import { LOG_LEVELS } from "@/lib/logger/shared";
import { AutoRefresh } from "../_components/AutoRefresh";
import { CountUp } from "../_components/CountUp";
import { ErrorSparkline } from "../_components/ErrorSparkline";
import { FilterDisclosure } from "../_components/FilterDisclosure";
import { HourStrip } from "../_components/HourStrip";
import { IncidentWeb } from "../_components/IncidentWeb";
import { LevelBadge } from "../_components/LevelBadge";
import { TriggerErrorButton } from "../_components/TriggerErrorButton";
import { LEVEL_LABEL, formatAgo, formatDateTime, formatTime, parisClock } from "../_lib/format";
import { lastDayBars } from "../_lib/hours";
import {
  PERIODS,
  getKpis,
  hourlyCounts,
  lastDayErrorHours,
  listComponents,
  listIncidents,
  type Filters,
  type IncidentRow,
  type Period,
} from "../_lib/queries";
import { getScope } from "../_lib/scope";
import { LEVEL_COLOR } from "../_lib/theme";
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

const PERIOD_CAPTION: Record<Period, string> = {
  "24h": "sur les dernières 24 h",
  depart: "depuis votre départ (hier 15 h 45)",
  hier: "hier",
  "7j": "sur 7 jours",
  "30j": "sur 30 jours",
  tout: "depuis le début",
};

const field =
  "mt-1 min-h-11 w-full rounded-[6px] border border-thread bg-night px-3 py-2 text-silk placeholder:text-mist focus:border-glow";

export default async function LogsDashboardPage({ searchParams }: { searchParams: SearchParams }) {
  const scope = await getScope();
  const inScenario = Boolean(scope.scenarioId);
  const filters = readFilters(await searchParams, inScenario);
  const filtering = Boolean(filters.q || filters.component || filters.level);

  // The sparkline under « Erreurs (24 h) » always shows the last 24 hours of errors, whatever the filters.
  const [kpis, incidents, components, hours, errorHours] = await Promise.all([
    getKpis(scope),
    listIncidents(scope, filters),
    listComponents(scope),
    hourlyCounts(scope, filters),
    inScenario ? null : lastDayErrorHours(scope),
  ]);

  const worst = worstIncident(incidents);
  const diagnosis = worst ? diagnose(worst.message) : null;

  return (
    <main id="contenu" className="logs-solid mx-auto max-w-6xl px-4 py-6 md:px-8 md:py-10">
      {/* The question, then its answer in one sentence. */}
      <section aria-labelledby="page-title">
        <h1 id="page-title" className="text-base text-mist">
          {inScenario ? "Que s’est-il passé hier ?" : "Que s’est-il passé ?"}
        </h1>
        <p className="mt-2 max-w-4xl font-display text-3xl font-extrabold leading-[1.08] tracking-tight text-silk sm:text-4xl lg:text-[2.75rem]">
          {verdictHeadline(worst)}
        </p>
        {worst && diagnosis && (
          <div className="mt-4 grid max-w-3xl gap-1 border-l-2 pl-4" style={{ borderColor: LEVEL_COLOR[worst.level] }}>
            <p className="text-mist">
              Cause probable&nbsp;: <span className="text-silk">{diagnosis.cause}</span>
            </p>
            <p className="text-mist">
              Action suggérée&nbsp;: <strong className="font-semibold text-silk">{diagnosis.action}</strong>
            </p>
            <Link
              href={`/admin/logs/${worst.fingerprint}`}
              className="inline-flex min-h-11 w-fit items-center font-semibold text-glow underline underline-offset-4"
            >
              Ouvrir le diagnostic
            </Link>
          </div>
        )}
      </section>

      {!inScenario && (
        <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
          <TriggerErrorButton />
          <AutoRefresh />
        </div>
      )}

      <div className="logs-glass mt-8 grid overflow-hidden rounded-[12px] lg:grid-cols-[1fr_17rem]">
        <section aria-labelledby="web-heading" className="p-4 sm:p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4">
            <h2 id="web-heading" className="font-display text-lg font-extrabold text-silk">
              La toile
            </h2>
            <p className="flex gap-4 text-sm text-mist" aria-hidden="true">
              {LOG_LEVELS.map((level) => (
                <span key={level} className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: LEVEL_COLOR[level] }} />
                  {LEVEL_LABEL[level]}
                </span>
              ))}
            </p>
          </div>
          <p className="text-sm text-mist">
            Chaque point est un incident&nbsp;: sa place donne l’heure, sa taille le nombre d’occurrences.
          </p>
          <div className="mx-auto max-w-[30rem]">
            <IncidentWeb incidents={incidents} highlight={worst?.fingerprint} />
            <HourStrip buckets={hours} caption={inScenario && filters.period === "tout" ? "sur la partie" : PERIOD_CAPTION[filters.period]} />
          </div>
        </section>

        <section aria-label="Chiffres clés" className="border-t border-thread lg:border-l lg:border-t-0">
          <dl className="grid grid-cols-2 lg:grid-cols-1 [&>div]:border-thread [&>div:nth-child(n+3)]:border-t [&>div:nth-child(odd)]:border-r lg:[&>div:nth-child(odd)]:border-r-0 lg:[&>div:nth-child(n+2)]:border-t">
            <Figure label={inScenario ? "Erreurs (partie)" : "Erreurs (24 h)"} value={kpis.errors}>
              {errorHours && <ErrorSparkline bars={lastDayBars(errorHours, Math.floor(parisClock(new Date())))} />}
            </Figure>
            <Figure label="Incidents groupés" value={kpis.incidents} />
            <Figure label="Composant le plus touché" value={kpis.topComponent ?? "—"} small />
            <div className="px-5 py-4">
              <dt className="text-sm text-mist">Statut actuel</dt>
              <dd className={`mt-1 flex items-center gap-2 font-display text-xl font-extrabold ${kpis.errorsOngoing ? "text-warning" : "text-silk"}`}>
                <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${kpis.errorsOngoing ? "bg-warning" : "bg-success"}`} />
                {kpis.errorsOngoing ? "Erreurs en cours" : "Stable"}
              </dd>
              <dd className="mt-0.5 text-sm text-mist">
                {kpis.lastErrorAt ? `Dernière erreur ${formatAgo(kpis.lastErrorAt)}` : "Aucune erreur enregistrée"}
              </dd>
            </div>
          </dl>
        </section>
      </div>

      <FilterDisclosure active={filtering}>
        <form method="get" className="mt-3 grid gap-3 sm:mt-0 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1.5fr_auto]">
          <div className="sm:col-span-2 lg:col-span-1">
            <label htmlFor="q" className="block text-sm text-mist">
              Rechercher
            </label>
            <input id="q" name="q" type="search" defaultValue={filters.q} placeholder="« vide », « 404 », composant, page…" className={field} />
          </div>
          <Select id="composant" label="Composant" value={filters.component} options={components.map((c) => ({ value: c, label: c }))} empty="Tous" />
          <Select id="niveau" label="Niveau" value={filters.level} options={LOG_LEVELS.map((l) => ({ value: l, label: LEVEL_LABEL[l] }))} empty="Tous" />
          <Select id="periode" label="Période" value={filters.period} options={PERIODS} />
          <div className="flex items-end gap-2">
            <button type="submit" className="min-h-11 rounded-[6px] bg-glow px-4 font-semibold text-night transition-colors hover:bg-silk">
              Filtrer
            </button>
            <Link href="/admin/logs" className="inline-flex min-h-11 items-center px-2 text-mist underline underline-offset-4 hover:text-silk">
              Effacer
            </Link>
          </div>
        </form>
      </FilterDisclosure>

      <section aria-labelledby="incidents-title" className="mt-8">
        <h2 id="incidents-title" className="font-display text-lg font-extrabold text-silk">
          Incidents <span className="font-sans text-base font-normal tabular-nums text-mist">({incidents.length})</span>
        </h2>
        {incidents.length === 0 ? (
          <p className="mt-3 rounded-[12px] border border-dashed border-thread p-8 text-center text-mist">
            Aucun incident pour ces filtres. Bonne nouvelle&nbsp;!
          </p>
        ) : (
          <IncidentTable incidents={incidents} highlight={worst?.fingerprint} />
        )}
      </section>
    </main>
  );
}

function Figure({
  label,
  value,
  small,
  children,
}: {
  label: string;
  value: string | number;
  small?: boolean;
  children?: ReactNode;
}) {
  return (
    <div className="px-5 py-4">
      <dt className="text-sm text-mist">{label}</dt>
      <dd className={`mt-1 break-words font-display font-extrabold tabular-nums text-silk ${small ? "text-xl" : "text-4xl"}`}>
        {typeof value === "number" ? <CountUp value={value} /> : value}
        {children}
      </dd>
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
      <label htmlFor={id} className="block text-sm text-mist">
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

/**
 * One row per incident, the most recent first. A real table on a wide screen; on a phone each row reads as
 * two lines. The whole row opens the diagnosis; the verdict's incident has a bar in its level colour.
 */
function IncidentTable({ incidents, highlight }: { incidents: IncidentRow[]; highlight?: string }) {
  const head = "px-4 py-2.5 text-left text-sm font-normal text-mist";
  return (
    <div className="logs-glass mt-3 overflow-hidden rounded-[12px]">
      <table className="w-full border-collapse">
        <thead className="max-sm:sr-only">
          <tr className="border-b border-thread">
            <th scope="col" className={head}>Heure</th>
            <th scope="col" className={head}>Niveau</th>
            <th scope="col" className={head}>Composant</th>
            <th scope="col" className={`${head} text-right`}>Occurrences</th>
            <th scope="col" className={`${head} text-right`}>Sessions</th>
          </tr>
        </thead>
        <tbody>
          {incidents.map((i) => (
            <tr
              key={i.fingerprint}
              className="relative border-b border-thread transition-colors last:border-b-0 hover:bg-raised max-sm:grid max-sm:grid-cols-[1fr_auto] max-sm:gap-x-3 max-sm:px-4 max-sm:py-3"
              style={i.fingerprint === highlight ? { boxShadow: `inset 3px 0 0 ${LEVEL_COLOR[i.level]}` } : undefined}
            >
              <td className="px-4 py-3 align-top text-sm tabular-nums text-silk max-sm:order-2 max-sm:p-0 max-sm:text-right">
                {period(i)}
                <span className="block text-xs text-mist">{formatDateTime(i.firstSeen).split(",")[0]}</span>
              </td>
              <td className="px-4 py-3 align-top max-sm:order-3 max-sm:p-0 max-sm:pt-1.5">
                <LevelBadge level={i.level} />
              </td>
              {/* w-full + max-w-0: the column takes the room left and truncates, instead of widening the table. */}
              <td className="min-w-0 px-4 py-3 align-top max-sm:order-1 max-sm:p-0 sm:w-full sm:max-w-0">
                <Link
                  href={`/admin/logs/${i.fingerprint}`}
                  className="block font-semibold text-silk [overflow-wrap:anywhere] after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-glow"
                >
                  {i.component}
                </Link>
                <span className="block truncate text-sm text-mist">{i.message}</span>
              </td>
              <td className="px-4 py-3 text-right align-top tabular-nums max-sm:order-4 max-sm:p-0 max-sm:pt-1.5">
                <span className="font-display text-xl font-extrabold text-silk max-sm:text-base">{i.count}</span>
                <span className="text-sm text-mist">&nbsp;×</span>
                <span className="text-sm text-mist sm:hidden">
                  {" "}sur {i.sessions}&nbsp;session{i.sessions > 1 ? "s" : ""}
                </span>
              </td>
              <td className="px-4 py-3 text-right align-top text-sm tabular-nums text-mist max-sm:hidden">{i.sessions}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
