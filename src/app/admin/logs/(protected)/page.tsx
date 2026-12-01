import type { Metadata } from "next";
import Link from "next/link";
import { LOG_LEVELS } from "@/lib/logger/shared";
import { diagnose } from "@/lib/logger/diagnose";
import type { LogLevel } from "@/db/schema";
import { AutoRefresh } from "../_components/AutoRefresh";
import { LevelBadge } from "../_components/LevelBadge";
import { TriggerErrorButton } from "../_components/TriggerErrorButton";
import { LEVEL_LABEL, formatAgo, formatDateTime, formatTime, shortId } from "../_lib/format";
import {
  PERIODS,
  getIncident,
  getKpis,
  listComponents,
  listIncidents,
  type Filters,
  type IncidentRow,
  type Period,
} from "../_lib/queries";
import { getScope } from "../_lib/scope";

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

export default async function LogsDashboardPage({ searchParams }: { searchParams: SearchParams }) {
  const scope = await getScope();
  const inScenario = Boolean(scope.scenarioId);
  const filters = readFilters(await searchParams, inScenario);

  const [kpis, incidents, components] = await Promise.all([
    getKpis(scope),
    listIncidents(scope, filters),
    listComponents(scope),
  ]);

  // The most frequent error incident gets an explained summary (bottom box).
  const worst = incidents.filter((i) => i.level === "error").sort((a, b) => b.count - a.count)[0];
  const worstDetail = worst ? await getIncident(scope, worst.fingerprint) : null;
  const recentError = kpis.errorsOngoing;

  return (
    <main id="contenu" className="mx-auto max-w-6xl px-4 py-6 md:px-8 md:py-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
            {inScenario ? "Que s’est-il passé hier ?" : "Que s’est-il passé ?"}
          </h1>
          {!inScenario && <AutoRefresh />}
        </div>
        {!inScenario && <TriggerErrorButton />}
      </div>

      <section aria-label="Chiffres clés" className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label={inScenario ? "Erreurs (partie)" : "Erreurs (24 h)"} value={String(kpis.errors)} />
        <Kpi label="Incidents groupés" value={String(kpis.incidents)} />
        <Kpi label="Composant le plus touché" value={kpis.topComponent ?? "—"} small />
        <div className="rounded-[var(--radius-card)] border border-line bg-white p-4">
          <p className="text-sm text-ink-muted">Statut actuel</p>
          <p className={`mt-1 text-lg font-bold ${recentError ? "text-warning-700" : "text-success-700"}`}>
            <span aria-hidden="true">● </span>
            {recentError ? "Erreurs en cours" : "Stable"}
          </p>
          <p className="text-xs text-ink-muted">
            {kpis.lastErrorAt ? `Dernière erreur ${formatAgo(kpis.lastErrorAt)}` : "Aucune erreur enregistrée"}
          </p>
        </div>
      </section>

      <form method="get" className="mt-6 grid gap-3 rounded-[var(--radius-card)] border border-line bg-white p-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_auto]">
        <div>
          <label htmlFor="q" className="block text-sm font-medium">
            Rechercher
          </label>
          <input
            id="q"
            name="q"
            type="search"
            defaultValue={filters.q}
            placeholder="« vide », « 404 », composant, page…"
            className="mt-1 min-h-11 w-full rounded-lg border border-line px-3 py-2"
          />
        </div>
        <Select id="composant" label="Composant" value={filters.component} options={components.map((c) => ({ value: c, label: c }))} empty="Tous" />
        <Select id="niveau" label="Niveau" value={filters.level} options={LOG_LEVELS.map((l) => ({ value: l, label: LEVEL_LABEL[l] }))} empty="Tous" />
        <Select id="periode" label="Période" value={filters.period} options={PERIODS} />
        <div className="flex items-end gap-2">
          <button type="submit" className="min-h-11 rounded-lg bg-ink px-4 py-2 font-semibold text-white hover:bg-ink/85">
            Filtrer
          </button>
          <Link href="/admin/logs" className="inline-flex min-h-11 items-center rounded-lg px-3 font-medium text-primary-700 underline underline-offset-4">
            Effacer
          </Link>
        </div>
      </form>

      <section aria-labelledby="incidents-title" className="mt-6">
        <h2 id="incidents-title" className="sr-only">
          Incidents
        </h2>
        {incidents.length === 0 ? (
          <p className="rounded-[var(--radius-card)] border border-dashed border-line bg-white p-8 text-center text-ink-muted">
            Aucun incident pour ces filtres. Bonne nouvelle&nbsp;!
          </p>
        ) : (
          <IncidentList incidents={incidents} />
        )}
      </section>

      {worst && worstDetail && <WorstSummary incident={worst} crumbs={worstDetail.events.find((e) => e.breadcrumbs?.length)?.breadcrumbs ?? []} context={worstDetail.events[0]?.context ?? null} />}
    </main>
  );
}

function Kpi({ label, value, small }: { label: string; value: string; small?: boolean }) {
  return (
    <div className="rounded-[var(--radius-card)] border border-line bg-white p-4">
      <p className="text-sm text-ink-muted">{label}</p>
      <p className={`mt-1 break-words font-extrabold ${small ? "text-lg" : "text-3xl"}`}>{value}</p>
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
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
      </label>
      <select id={id} name={id} defaultValue={value ?? ""} className="mt-1 min-h-11 w-full rounded-lg border border-line bg-white px-3 py-2">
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

function IncidentList({ incidents }: { incidents: IncidentRow[] }) {
  return (
    <>
      {/* Phones: one card per incident */}
      <ul className="space-y-3 lg:hidden">
        {incidents.map((i) => (
          <li key={i.fingerprint}>
            <Link
              href={`/admin/logs/${i.fingerprint}`}
              className={`block rounded-[var(--radius-card)] border border-line bg-white p-4 ${i.level === "error" ? "border-l-4 border-l-danger-700" : ""}`}
            >
              <div className="flex items-center justify-between gap-2">
                <LevelBadge level={i.level} />
                <span className="text-sm font-semibold">{i.count}&nbsp;×</span>
              </div>
              <p className="mt-2 font-semibold">{i.component}</p>
              <p className="text-sm text-ink-muted">{i.message}</p>
              <p className="mt-1 text-xs text-ink-muted">
                {formatDateTime(i.firstSeen)} · {period(i)}
              </p>
            </Link>
          </li>
        ))}
      </ul>

      {/* Tablets and desktops: table */}
      <div className="hidden overflow-x-auto rounded-[var(--radius-card)] border border-line bg-white lg:block">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Incidents regroupés, du plus récent au plus ancien</caption>
          <thead className="bg-surface text-ink-muted">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">Heure</th>
              <th scope="col" className="px-4 py-3 font-semibold">Niveau</th>
              <th scope="col" className="px-4 py-3 font-semibold">Composant</th>
              <th scope="col" className="px-4 py-3 font-semibold">Message</th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">Occurrences</th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">Sessions</th>
            </tr>
          </thead>
          <tbody>
            {incidents.map((i) => (
              <tr key={i.fingerprint} className={`border-t border-line ${i.level === "error" ? "bg-danger-50/40" : ""}`}>
                <td className="whitespace-nowrap px-4 py-3">
                  {period(i)}
                  <span className="block text-xs text-ink-muted">{formatDateTime(i.firstSeen).split(",")[0]}</span>
                </td>
                <td className="px-4 py-3">
                  <LevelBadge level={i.level} />
                </td>
                <td className="px-4 py-3 font-medium">
                  <Link href={`/admin/logs/${i.fingerprint}`} className="text-primary-700 underline underline-offset-4">
                    {i.component}
                  </Link>
                </td>
                <td className="px-4 py-3">{i.message}</td>
                <td className="px-4 py-3 text-right font-bold">{i.count}</td>
                <td className="px-4 py-3 text-right">{i.sessions}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function WorstSummary({
  incident,
  crumbs,
  context,
}: {
  incident: IncidentRow;
  crumbs: { label: string; type: string }[];
  context: Record<string, unknown> | null;
}) {
  const d = diagnose(incident.message, context);
  const path = crumbs.length ? [...crumbs.map((c) => c.label), "plantage"].join(" → ") : "non disponible";
  return (
    <section aria-labelledby="worst-title" className="mt-6 rounded-[var(--radius-card)] bg-ink p-5 font-mono text-sm text-white">
      <h2 id="worst-title" className="font-sans text-base font-bold">
        Incident le plus fréquent&nbsp;: {incident.component} ({incident.count}&nbsp;occurrence{incident.count > 1 ? "s" : ""})
      </h2>
      <ul className="mt-3 space-y-1.5">
        <li>▸ Quand&nbsp;: {formatDateTime(incident.firstSeen)} → {formatTime(incident.lastSeen)}</li>
        <li>▸ Cause probable&nbsp;: {d.cause}</li>
        <li>▸ Parcours utilisateur&nbsp;: {path}</li>
        <li>▸ Action suggérée&nbsp;: {d.action}</li>
      </ul>
      <Link
        href={`/admin/logs/${incident.fingerprint}`}
        className="mt-2 inline-flex min-h-11 items-center font-sans font-semibold text-white underline underline-offset-4"
      >
        Ouvrir le diagnostic complet {shortId(incident.fingerprint)}
      </Link>
    </section>
  );
}
