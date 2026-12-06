// Server only. The museum's register of visitors: who chose a personal badge at the reception of the 3D visit.
//
// In production: the table `visitors` of the site's Neon database (created here if it is missing, so a
// deployment needs no manual step). Everywhere else (development, previews, tests): in memory, so that
// testing never writes into the production register.

import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { levelFor, merge, type Earned } from "../progress";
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
  /**
   * Adds rooms visited and the MVP card to this visitor's badge: a room is never removed, the card never
   * taken back, the level follows the rooms. Null if there is no such visitor; their 12 months start again.
   */
  progress(code: string, add: Earned, now: Date): Promise<Visitor | null>;
};

type Row = { code: string; name: string; level: number; rooms: string[] | string | null; mvp: boolean };

/** Postgres' text form of an array, `{espace,sante}`, in case the driver leaves it unparsed. */
const listOf = (rooms: Row["rooms"]): string[] =>
  Array.isArray(rooms) ? rooms : typeof rooms === "string" ? rooms.replace(/[{}"]/g, "").split(",") : [];

/** A row as the page sees it: rooms in visit order, only counted ones, the level computed from them. */
function visitorOf(row: Row): Visitor {
  const { rooms, mvp } = merge({ rooms: listOf(row.rooms), mvp: row.mvp === true }, { rooms: [], mvp: false });
  return { code: row.code, name: row.name, level: levelFor(rooms), rooms, mvp };
}

const expiry = (lastSeen: Date) => {
  const end = new Date(lastSeen);
  end.setUTCMonth(end.getUTCMonth() + RETENTION_MONTHS);
  return end;
};

/** In memory: development, previews and tests. */
export function memoryStore(newCode: () => string = () => newVisitorCode()): VisitorStore {
  const rows = new Map<string, Visitor & { lastSeen: Date }>();
  /** The live row with this ID, null if there is none or it is forgotten; its 12 months start again. */
  const seen = (code: string, now: Date) => {
    const row = rows.get(code);
    if (!row) return null;
    if (expiry(row.lastSeen) <= now) {
      rows.delete(code);
      return null;
    }
    row.lastSeen = now;
    return row;
  };
  return {
    async create(name, now) {
      for (let draw = 0; draw < DRAWS; draw += 1) {
        const code = newCode();
        if (rows.has(code)) continue;
        rows.set(code, { code, name, level: 1, rooms: [], mvp: false, lastSeen: now });
        return { code, name, level: 1, rooms: [], mvp: false };
      }
      throw new Error("No free visitor ID after several draws");
    },
    async find(code, now) {
      const row = seen(code, now);
      return row && visitorOf(row);
    },
    async remove(code) {
      return rows.delete(code);
    },
    async progress(code, add, now) {
      const row = seen(code, now);
      if (!row) return null;
      Object.assign(row, merge(row, add));
      row.level = levelFor(row.rooms);
      return visitorOf(row);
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
      // Same statements as drizzle/0003_visitor_progress.sql.
      await db.execute(sql`alter table visitors add column if not exists rooms text[] default '{}'::text[] not null`);
      await db.execute(sql`alter table visitors add column if not exists mvp boolean default false not null`);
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
        const added = await db.execute<Row>(sql`
          insert into visitors (code, name, created_at, last_seen_at) values (${code}, ${name}, ${at}::timestamptz, ${at}::timestamptz)
          on conflict (code) do nothing
          returning code, name, level, rooms, mvp`);
        const row = added.rows[0];
        if (!row) continue;
        // Retention, now and then (about one new visitor in fifty).
        if (Math.random() < 0.02) {
          await db.execute(sql`delete from visitors where last_seen_at < now() - make_interval(months => ${RETENTION_MONTHS})`);
        }
        return visitorOf(row);
      }
      throw new Error("No free visitor ID after several draws");
    },
    async find(code, now) {
      await ensureTable();
      const at = now.toISOString();
      const found = await db.execute<Row>(sql`
        update visitors set last_seen_at = ${at}::timestamptz
        where code = ${code} and last_seen_at > ${at}::timestamptz - make_interval(months => ${RETENTION_MONTHS})
        returning code, name, level, rooms, mvp`);
      const row = found.rows[0];
      return row ? visitorOf(row) : null;
    },
    async remove(code) {
      await ensureTable();
      const gone = await db.execute<{ code: string }>(sql`delete from visitors where code = ${code} returning code`);
      return gone.rows.length > 0;
    },
    async progress(code, add, now) {
      await ensureTable();
      const at = now.toISOString();
      // Only counted room ids (plain words), written as a Postgres array literal.
      const rooms = `{${merge(add, { rooms: [], mvp: false }).rooms.join(",")}}`;
      // The union is computed from the row itself, in one statement: two calls at once cannot lose a room.
      const updated = await db.execute<Row>(sql`
        update visitors set
          rooms = array(select distinct unnest(rooms || ${rooms}::text[])),
          level = 1 + cardinality(array(select distinct unnest(rooms || ${rooms}::text[]))),
          mvp = mvp or ${add.mvp}::boolean,
          last_seen_at = ${at}::timestamptz
        where code = ${code} and last_seen_at > ${at}::timestamptz - make_interval(months => ${RETENTION_MONTHS})
        returning code, name, level, rooms, mvp`);
      const row = updated.rows[0];
      return row ? visitorOf(row) : null;
    },
  };
  return {
    create: (name, now) => quietly("create", () => store.create(name, now)),
    find: (code, now) => quietly("find", () => store.find(code, now)),
    remove: (code) => quietly("remove", () => store.remove(code)),
    progress: (code, add, now) => quietly("progress", () => store.progress(code, add, now)),
  };
}

// Kept on globalThis: the four routes can be separate server bundles in one process, and must share the
// same memory store.
const holder = globalThis as typeof globalThis & { __visitorStore?: VisitorStore };

/** The register for this server: the database in production, memory elsewhere. */
export function visitorStore(): VisitorStore {
  if (holder.__visitorStore) return holder.__visitorStore;
  const production = process.env.VERCEL_ENV === "production" && Boolean(process.env.DATABASE_URL);
  holder.__visitorStore = production ? databaseStore() : memoryStore();
  return holder.__visitorStore;
}
