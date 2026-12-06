import { and, desc, eq, gte, ilike, isNull, lt, ne, or, sql, type SQL } from "drizzle-orm";
import { getDb } from "@/db";
import { logEvents, type LogEvent, type LogLevel } from "@/db/schema";
import { parisDateAt, startOfParisDay } from "./format";
import { foldHours, lastDayStart, type HourBucket } from "./hours";
import { DEPARTURE } from "./scenario-data";
import type { Scope } from "./scope";

export type Period = "24h" | "depart" | "hier" | "7j" | "30j" | "tout";
export const PERIODS: { value: Period; label: string }[] = [
  { value: "24h", label: "Dernières 24 h" },
  // The défi's story: the admin left at 15:45 yesterday. Everything since then.
  { value: "depart", label: "Depuis mon départ (hier 15 h 45)" },
  { value: "hier", label: "Hier" },
  { value: "7j", label: "7 derniers jours" },
  { value: "30j", label: "30 derniers jours" },
  { value: "tout", label: "Tout" },
];

export type Filters = {
  q?: string;
  component?: string;
  level?: LogLevel;
  period: Period;
};

export type IncidentRow = {
  fingerprint: string;
  component: string;
  message: string;
  level: LogLevel;
  count: number;
  sessions: number;
  firstSeen: Date;
  lastSeen: Date;
};

const t = logEvents;

function scopeCondition(scope: Scope): SQL {
  return scope.scenarioId ? eq(t.scenarioId, scope.scenarioId) : isNull(t.scenarioId);
}

function periodConditions(period: Period): SQL[] {
  const now = Date.now();
  switch (period) {
    case "24h":
      return [gte(t.timestamp, new Date(now - 86_400_000))];
    case "depart":
      return [gte(t.timestamp, parisDateAt(1, ...DEPARTURE))];
    case "hier":
      return [gte(t.timestamp, startOfParisDay(1)), lt(t.timestamp, startOfParisDay(0))];
    case "7j":
      return [gte(t.timestamp, new Date(now - 7 * 86_400_000))];
    case "30j":
      return [gte(t.timestamp, new Date(now - 30 * 86_400_000))];
    default:
      return [];
  }
}

/** Escapes % and _ so user text is matched literally by ILIKE. */
const likeText = (q: string) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

const levelRank = sql`case ${t.level} when 'error' then 0 when 'warning' then 1 else 2 end`;

const incidentColumns = {
  fingerprint: t.fingerprint,
  component: sql<string>`(array_agg(${t.component} order by ${t.timestamp} desc))[1]`,
  message: sql<string>`(array_agg(${t.message} order by ${t.timestamp} desc))[1]`,
  level: sql<LogLevel>`(array_agg(${t.level} order by ${levelRank}))[1]`,
  count: sql<number>`count(*)`.mapWith(Number),
  sessions: sql<number>`count(distinct ${t.sessionId})`.mapWith(Number),
  firstSeen: sql<Date>`min(${t.timestamp})`.mapWith(t.timestamp),
  lastSeen: sql<Date>`max(${t.timestamp})`.mapWith(t.timestamp),
};

/** The board's filters as SQL conditions (scope, period, level, component, free text). */
export function filterConditions(scope: Scope, filters: Filters): SQL[] {
  const conditions: SQL[] = [scopeCondition(scope), ...periodConditions(filters.period)];
  if (filters.level) conditions.push(eq(t.level, filters.level));
  if (filters.component) conditions.push(eq(t.component, filters.component));
  if (filters.q) {
    const pattern = likeText(filters.q);
    const text = or(ilike(t.message, pattern), ilike(t.component, pattern), ilike(t.route, pattern));
    if (text) conditions.push(text);
  }
  return conditions;
}

/** Incidents (events grouped by fingerprint) matching the filters, most recent first. */
export async function listIncidents(scope: Scope, filters: Filters): Promise<IncidentRow[]> {
  return getDb()
    .select(incidentColumns)
    .from(t)
    .where(and(...filterConditions(scope, filters)))
    .groupBy(t.fingerprint)
    .orderBy(sql`max(${t.timestamp}) desc`)
    .limit(100);
}

/** Occurrences matching the filters, per hour of the day in Paris time (DST included: the column is timestamptz). */
export async function hourlyCounts(scope: Scope, filters: Filters): Promise<HourBucket[]> {
  const hour = sql<number>`extract(hour from ${t.timestamp} at time zone 'Europe/Paris')::int`.mapWith(Number);
  const rows = await getDb()
    .select({ hour, level: t.level, n: sql<number>`count(*)`.mapWith(Number) })
    .from(t)
    .where(and(...filterConditions(scope, filters)))
    .groupBy(sql`1`, t.level);
  return foldHours(rows);
}

/** Errors per hour of the day since `lastDayStart(now)`, for the board's sparkline (ignores the filters). */
export async function lastDayErrorHours(scope: Scope, now = new Date()): Promise<HourBucket[]> {
  const hour = sql<number>`extract(hour from ${t.timestamp} at time zone 'Europe/Paris')::int`.mapWith(Number);
  const rows = await getDb()
    .select({ hour, level: t.level, n: sql<number>`count(*)`.mapWith(Number) })
    .from(t)
    .where(and(scopeCondition(scope), eq(t.level, "error"), gte(t.timestamp, lastDayStart(now))))
    .groupBy(sql`1`, t.level);
  return foldHours(rows);
}

export type Kpis = {
  errors: number;
  incidents: number;
  topComponent: string | null;
  lastErrorAt: Date | null;
  /** True when an error happened in the last 15 minutes. */
  errorsOngoing: boolean;
};

/** Headline numbers: last 24 h for real logs, the whole run for a scenario. */
export async function getKpis(scope: Scope): Promise<Kpis> {
  const db = getDb();
  const errorsOnly = and(
    scopeCondition(scope),
    eq(t.level, "error"),
    ...(scope.scenarioId ? [] : periodConditions("24h")),
  );
  const [totals] = await db
    .select({
      errors: sql<number>`count(*)`.mapWith(Number),
      incidents: sql<number>`count(distinct ${t.fingerprint})`.mapWith(Number),
    })
    .from(t)
    .where(errorsOnly);
  const [top] = await db
    .select({ component: t.component, n: sql<number>`count(*)`.mapWith(Number) })
    .from(t)
    .where(errorsOnly)
    .groupBy(t.component)
    .orderBy(sql`count(*) desc`)
    .limit(1);
  const [last] = await db
    .select({ at: sql<Date | null>`max(${t.timestamp})`.mapWith(t.timestamp) })
    .from(t)
    .where(and(scopeCondition(scope), eq(t.level, "error")));
  return {
    errors: totals?.errors ?? 0,
    incidents: totals?.incidents ?? 0,
    topComponent: top?.component ?? null,
    lastErrorAt: last?.at ?? null,
    errorsOngoing: Boolean(last?.at && Date.now() - last.at.getTime() < 15 * 60_000),
  };
}

export async function listComponents(scope: Scope): Promise<string[]> {
  const rows = await getDb()
    .selectDistinct({ component: t.component })
    .from(t)
    .where(scopeCondition(scope))
    .orderBy(t.component)
    .limit(200);
  return rows.map((r) => r.component);
}

export type IncidentDetail = IncidentRow & {
  routes: string[];
  events: LogEvent[];
};

/** One incident with its latest 200 occurrences. */
export async function getIncident(scope: Scope, fingerprint: string): Promise<IncidentDetail | null> {
  const db = getDb();
  const where = and(scopeCondition(scope), eq(t.fingerprint, fingerprint));
  const [summary] = await db.select(incidentColumns).from(t).where(where).groupBy(t.fingerprint);
  if (!summary) return null;
  const events = await db.select().from(t).where(where).orderBy(desc(t.timestamp)).limit(200);
  const routes = [...new Set(events.map((e) => e.route).filter((r): r is string => Boolean(r)))].slice(0, 5);
  return { ...summary, routes, events };
}

/** Other incidents that started shortly before this one: often the real root cause. */
export async function getPrecedingSignals(scope: Scope, fingerprint: string, firstSeen: Date): Promise<IncidentRow[]> {
  return getDb()
    .select(incidentColumns)
    .from(t)
    .where(
      and(
        scopeCondition(scope),
        ne(t.fingerprint, fingerprint),
        gte(t.timestamp, new Date(firstSeen.getTime() - 10 * 60_000)),
        lt(t.timestamp, new Date(firstSeen.getTime() + 60_000)),
      ),
    )
    .groupBy(t.fingerprint)
    .orderBy(sql`min(${t.timestamp})`)
    .limit(5);
}
