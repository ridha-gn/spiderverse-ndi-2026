// Server only. Where page views are kept, and the statistics read from them.
//
// In production: the table audience_hits of the site's Neon database (created here if it is missing, so a
// deployment needs no manual step). Everywhere else (development, previews, tests): in memory, so that
// testing never writes into the production statistics.

import { sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { logError } from "@/lib/logger";
import { RETENTION_MONTHS, type Hit } from "../audience";

export const TIME_ZONE = "Europe/Paris";

export type Stats = {
  total: number;
  today: number;
  week: number;
  /** The last 14 days, oldest first, days without visits included. */
  days: { day: string; count: number }[];
  /** The most visited pages. */
  pages: { site: string; path: string; count: number }[];
  /** The latest page views, newest first: where the jury's test visit shows up. */
  latest: Hit[];
};

export type AudienceStore = {
  record(hit: Hit): Promise<void>;
  stats(now: Date): Promise<Stats>;
};

/** The calendar day of a date in Paris, as YYYY-MM-DD. */
export function parisDay(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

/** The 14 days ending today (Paris), oldest first. */
export function lastDays(now: Date, count = 14): string[] {
  const days: string[] = [];
  for (let i = count - 1; i >= 0; i--) days.push(parisDay(new Date(now.getTime() - i * 86_400_000)));
  return [...new Set(days)];
}

const LATEST = 20;
const TOP_PAGES = 30;

/** In memory: development, previews and tests. Bounded, oldest dropped first. */
export function memoryStore(limit = 5000): AudienceStore {
  const hits: Hit[] = [];
  return {
    async record(hit) {
      hits.push(hit);
      if (hits.length > limit) hits.splice(0, hits.length - limit);
    },
    async stats(now) {
      const today = parisDay(now);
      const days = lastDays(now);
      const weekStart = days[days.length - 7];
      const perDay = new Map<string, number>();
      const perPage = new Map<string, { site: string; path: string; count: number }>();
      for (const hit of hits) {
        const day = parisDay(hit.at);
        perDay.set(day, (perDay.get(day) ?? 0) + 1);
        const key = `${hit.site} ${hit.path}`;
        const page = perPage.get(key) ?? { site: hit.site, path: hit.path, count: 0 };
        page.count += 1;
        perPage.set(key, page);
      }
      return {
        total: hits.length,
        today: perDay.get(today) ?? 0,
        week: [...perDay].filter(([day]) => day >= weekStart && day <= today).reduce((sum, [, n]) => sum + n, 0),
        days: days.map((day) => ({ day, count: perDay.get(day) ?? 0 })),
        pages: [...perPage.values()].sort((a, b) => b.count - a.count || a.path.localeCompare(b.path)).slice(0, TOP_PAGES),
        latest: hits.slice(-LATEST).reverse(),
      };
    },
  };
}

/** In the Neon database: production. */
export function databaseStore(): AudienceStore {
  const db = getDb();
  let ready: Promise<unknown> | null = null;
  // Same statements as drizzle/0001_audience.sql, safe to run again.
  const ensureTable = () =>
    (ready ??= (async () => {
      await db.execute(sql`create table if not exists audience_hits (
        id uuid primary key default gen_random_uuid() not null,
        at timestamp with time zone default now() not null,
        site text not null,
        path text not null)`);
      await db.execute(sql`create index if not exists audience_hits_at_idx on audience_hits using btree (at)`);
    })().catch((error) => {
      ready = null;
      throw error;
    }));

  return {
    async record(hit) {
      await ensureTable();
      await db.insert(schema.audienceHits).values({ at: hit.at, site: hit.site, path: hit.path });
      // Retention, now and then (about one insert in fifty): nothing older than 13 months.
      if (Math.random() < 0.02) {
        await db.execute(sql`delete from audience_hits where at < now() - make_interval(months => ${RETENTION_MONTHS})`);
      }
    },
    async stats(now) {
      await ensureTable();
      const days = lastDays(now);
      const today = days[days.length - 1];
      const firstDay = days[0];
      const [totals, perDay, pages, latest] = await Promise.all([
        db.execute<{ total: string }>(sql`select count(*)::text as total from audience_hits`),
        db.execute<{ day: string; count: string }>(sql`
          select to_char((at at time zone ${TIME_ZONE})::date, 'YYYY-MM-DD') as day, count(*)::text as count
          from audience_hits
          where (at at time zone ${TIME_ZONE})::date >= ${firstDay}::date
          group by 1`),
        db.execute<{ site: string; path: string; count: string }>(sql`
          select site, path, count(*)::text as count from audience_hits
          group by site, path order by count(*) desc, path limit ${TOP_PAGES}`),
        db.execute<{ at: string; site: string; path: string }>(sql`
          select at::text as at, site, path from audience_hits order by at desc limit ${LATEST}`),
      ]);
      const counts = new Map(perDay.rows.map((r) => [r.day, Number(r.count)]));
      return {
        total: Number(totals.rows[0]?.total ?? 0),
        today: counts.get(today) ?? 0,
        week: days.slice(-7).reduce((sum, day) => sum + (counts.get(day) ?? 0), 0),
        days: days.map((day) => ({ day, count: counts.get(day) ?? 0 })),
        pages: pages.rows.map((r) => ({ site: r.site, path: r.path, count: Number(r.count) })),
        latest: latest.rows.map((r) => ({ at: new Date(r.at), site: r.site, path: r.path })),
      };
    },
  };
}

// Kept on globalThis: the API route and the statistics page can be separate server bundles in one process,
// and must share the same memory store.
const holder = globalThis as typeof globalThis & { __audienceStore?: AudienceStore };

/** The store for this server: the database in production, memory elsewhere. */
export function audienceStore(): AudienceStore {
  if (holder.__audienceStore) return holder.__audienceStore;
  const production = process.env.VERCEL_ENV === "production" && Boolean(process.env.DATABASE_URL);
  holder.__audienceStore = production ? databaseStore() : memoryStore();
  return holder.__audienceStore;
}

/** Reads the statistics; on a database failure, logs it and returns null (the page says so). */
export async function readStats(now = new Date()): Promise<Stats | null> {
  try {
    return await audienceStore().stats(now);
  } catch (error) {
    await logError("Conforme · Statistiques", error);
    return null;
  }
}
