// Server only. The museum's register of visitors: who chose a personal badge at the reception of the 3D visit.
//
// In production: the table `visitors` of the site's Neon database (created here if it is missing, so a
// deployment needs no manual step). Everywhere else (development, previews, tests): in memory, so that
// testing never writes into the production register.

import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { newVisitorCode, type Visitor } from "../visitor";

/** A visitor not seen for this long is deleted. */
export const RETENTION_MONTHS = 12;
/** A visitor ID already taken is drawn again, this many times at most (with 40 bits, twice is already rare). */
const DRAWS = 5;

export type VisitorStore = {
  /** A new visitor, at level 1, with a fresh visitor ID. */
  create(name: string, now: Date): Promise<Visitor>;
  /** The visitor with this ID (already normalised), null if there is none; their 12 months start again. */
  find(code: string, now: Date): Promise<Visitor | null>;
  /** Deletes the visitor with this ID: false if there was none. */
  remove(code: string): Promise<boolean>;
};

const expiry = (lastSeen: Date) => {
  const end = new Date(lastSeen);
  end.setUTCMonth(end.getUTCMonth() + RETENTION_MONTHS);
  return end;
};

/** In memory: development, previews and tests. */
export function memoryStore(newCode: () => string = () => newVisitorCode()): VisitorStore {
  const rows = new Map<string, Visitor & { lastSeen: Date }>();
  return {
    async create(name, now) {
      for (let draw = 0; draw < DRAWS; draw += 1) {
        const code = newCode();
        if (rows.has(code)) continue;
        rows.set(code, { code, name, level: 1, lastSeen: now });
        return { code, name, level: 1 };
      }
      throw new Error("No free visitor ID after several draws");
    },
    async find(code, now) {
      const row = rows.get(code);
      if (!row) return null;
      if (expiry(row.lastSeen) <= now) {
        rows.delete(code);
        return null;
      }
      row.lastSeen = now;
      return { code: row.code, name: row.name, level: row.level };
    },
    async remove(code) {
      return rows.delete(code);
    },
  };
}

/**
 * A failed query without what it was sent: drizzle-orm's error repeats the query's parameters (a name, a
 * visitor ID) in its message and stack, and the logs must never hold either. Kept: which operation failed,
 * and the driver's error code or kind.
 */
async function quietly<T>(op: keyof VisitorStore, run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    const cause = error instanceof Error && error.cause instanceof Error ? error.cause : error;
    const code = (cause as { code?: unknown } | null)?.code;
    const kind = typeof code === "string" ? code : cause instanceof Error ? cause.name : "unknown";
    throw new Error(`visitors.${op} failed (${kind})`);
  }
}

/** In the Neon database: production. */
export function databaseStore(): VisitorStore {
  const db = getDb();
  let ready: Promise<unknown> | null = null;
  // Same statements as drizzle/0002_visitors.sql, safe to run again.
  const ensureTable = () =>
    (ready ??= (async () => {
      await db.execute(sql`create table if not exists visitors (
        id uuid primary key default gen_random_uuid() not null,
        code text not null,
        name text not null,
        level smallint default 1 not null,
        created_at timestamp with time zone default now() not null,
        last_seen_at timestamp with time zone default now() not null,
        constraint visitors_code_unique unique (code))`);
      await db.execute(sql`create index if not exists visitors_last_seen_at_idx on visitors using btree (last_seen_at)`);
    })().catch((error) => {
      ready = null;
      throw error;
    }));

  const store: VisitorStore = {
    async create(name, now) {
      await ensureTable();
      const at = now.toISOString();
      for (let draw = 0; draw < DRAWS; draw += 1) {
        const code = newVisitorCode();
        const added = await db.execute<{ code: string; name: string; level: number }>(sql`
          insert into visitors (code, name, created_at, last_seen_at) values (${code}, ${name}, ${at}::timestamptz, ${at}::timestamptz)
          on conflict (code) do nothing
          returning code, name, level`);
        const row = added.rows[0];
        if (!row) continue;
        // Retention, now and then (about one new visitor in fifty).
        if (Math.random() < 0.02) {
          await db.execute(sql`delete from visitors where last_seen_at < now() - make_interval(months => ${RETENTION_MONTHS})`);
        }
        return { code: row.code, name: row.name, level: Number(row.level) };
      }
      throw new Error("No free visitor ID after several draws");
    },
    async find(code, now) {
      await ensureTable();
      const at = now.toISOString();
      const found = await db.execute<{ code: string; name: string; level: number }>(sql`
        update visitors set last_seen_at = ${at}::timestamptz
        where code = ${code} and last_seen_at > ${at}::timestamptz - make_interval(months => ${RETENTION_MONTHS})
        returning code, name, level`);
      const row = found.rows[0];
      return row ? { code: row.code, name: row.name, level: Number(row.level) } : null;
    },
    async remove(code) {
      await ensureTable();
      const gone = await db.execute<{ code: string }>(sql`delete from visitors where code = ${code} returning code`);
      return gone.rows.length > 0;
    },
  };
  return {
    create: (name, now) => quietly("create", () => store.create(name, now)),
    find: (code, now) => quietly("find", () => store.find(code, now)),
    remove: (code) => quietly("remove", () => store.remove(code)),
  };
}

// Kept on globalThis: the three routes can be separate server bundles in one process, and must share the
// same memory store.
const holder = globalThis as typeof globalThis & { __visitorStore?: VisitorStore };

/** The register for this server: the database in production, memory elsewhere. */
export function visitorStore(): VisitorStore {
  if (holder.__visitorStore) return holder.__visitorStore;
  const production = process.env.VERCEL_ENV === "production" && Boolean(process.env.DATABASE_URL);
  holder.__visitorStore = production ? databaseStore() : memoryStore();
  return holder.__visitorStore;
}
