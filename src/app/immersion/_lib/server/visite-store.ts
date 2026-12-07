// Server only. « Visiter à deux »: who is in which shared visit, and where they stand.
//
// In production: the table `visit_presence` of the site's Neon database (drizzle/0004_visit_presence.sql, applied
// by hand: this code never creates or changes a table). Everywhere else (development, previews, tests): in memory.
//
// One row per visitor of a visit: the visit code, their seat (0–3), the hash of their tab's secret token (never
// the token itself), the first name shown above their head, their last pose, and, while they play « Le Mur à
// deux », their side of the match (`game`: paddle, balls, bricks hit; drizzle/0005_visit_presence_game.sql). No IP address, no visitor ID,
// nothing of their quest or badge. A row is deleted when its visitor leaves, and an hour after its last update
// at the latest once anyone uses the service again.

import { createHash } from "node:crypto";
import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import type { DuoPost } from "../duo/duo-rules";
import {
  GAME_FRESH,
  MAX_VISITORS,
  START_POSE,
  VISIT_TIMES,
  newVisitCode,
  packFlags,
  seatFor,
  signalFor,
  unpackFlags,
  type Companion,
  type Pose,
  type Refusal,
  type SeatRow,
  type SignalPost,
} from "../visite";

/** A new code already in use is drawn again, this many times at most. */
const DRAWS = 6;
/** One update in this many also deletes the rows kept for over an hour (create, join and leave always do). */
const SWEEP_EVERY = 20;

export type Joined = { ok: true; code: string; seat: number } | { ok: false; reason: Exclude<Refusal, "gone"> };
/** `game`: whether the store can carry « Le Mur à deux » (false while the `game` column is missing). */
export type Updated = { ok: true; seat: number; companions: Companion[]; game: boolean; signal: boolean } | { ok: false; reason: "gone" };

export type PresenceStore = {
  /** A new visit, with its creator on seat 0. */
  create(name: string, token: string, now: Date): Promise<Joined>;
  /** Can this visit be joined now (and how many are in it)? Changes nothing. */
  status(code: string, now: Date): Promise<{ ok: true; count: number } | { ok: false; reason: Exclude<Refusal, "gone"> }>;
  /** Takes a seat in this visit. */
  join(code: string, name: string, token: string, now: Date): Promise<Joined>;
  /**
   * Records where this visitor is (and their side of « Le Mur à deux », null when they send none) and returns the
   * others heard from in the last minute, with their game when it is under 15 s old.
   */
  update(code: string, token: string, pose: Pose, now: Date, game?: DuoPost | null, signal?: SignalPost | null): Promise<Updated>;
  /** This visitor leaves: their row is deleted. False if there was none. */
  leave(code: string, token: string): Promise<boolean>;
};

/** Only a hash of the token is stored: whoever reads the table cannot speak for a visitor. */
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

const age = (now: Date, at: Date) => Math.max(0, now.getTime() - at.getTime());
const counted = (rows: readonly SeatRow[], now: Date) => rows.filter((r) => age(now, r.updatedAt) <= VISIT_TIMES.seat).length;

type MemoryRow = Pose & { code: string; seat: number; hash: string; name: string; updatedAt: Date; game: DuoPost | null; signal: SignalPost | null };

/** In memory: development, previews and tests. `newCode` lets a test choose the codes. */
export function memoryPresence(newCode: () => string = () => newVisitCode()): PresenceStore {
  let rows: MemoryRow[] = [];
  const sweep = (now: Date) => {
    rows = rows.filter((r) => age(now, r.updatedAt) <= VISIT_TIMES.retention);
  };
  const of = (code: string) => rows.filter((r) => r.code === code);
  const seat = (code: string, seat: number, name: string, token: string, now: Date) => {
    rows = rows.filter((r) => !(r.code === code && r.seat === seat));
    rows.push({ ...START_POSE, code, seat, hash: hashToken(token), name, updatedAt: now, game: null, signal: null });
  };
  return {
    async create(name, token, now) {
      sweep(now);
      for (let draw = 0; draw < DRAWS; draw += 1) {
        const code = newCode();
        if (of(code).length > 0) continue;
        seat(code, 0, name, token, now);
        return { ok: true, code, seat: 0 };
      }
      throw new Error("No free visit code after several draws");
    },
    async status(code, now) {
      sweep(now);
      const found = seatFor(of(code), now);
      return found.ok ? { ok: true, count: counted(of(code), now) } : found;
    },
    async join(code, name, token, now) {
      sweep(now);
      const found = seatFor(of(code), now);
      if (!found.ok) return found;
      seat(code, found.seat, name, token, now);
      return { ok: true, code, seat: found.seat };
    },
    async update(code, token, pose, now, game = null, signal = null) {
      const hash = hashToken(token);
      const me = rows.find((r) => r.code === code && r.hash === hash && age(now, r.updatedAt) <= VISIT_TIMES.retention);
      if (!me) return { ok: false, reason: "gone" };
      Object.assign(me, pose, { updatedAt: now, game, signal });
      const companions = of(code)
        .filter((r) => r !== me && age(now, r.updatedAt) <= VISIT_TIMES.seat)
        .map(({ seat, name, area, x, y, z, yaw, walking, running, sliding, light, updatedAt, game, signal }) => ({
          seat,
          name,
          area,
          x,
          y,
          z,
          yaw,
          walking,
          running,
          sliding,
          light,
          age: age(now, updatedAt),
          ...(game && age(now, updatedAt) < GAME_FRESH ? { game } : {}),
          ...(signal && age(now, updatedAt) < GAME_FRESH ? { signal: signalFor(signal, me.seat) } : {}),
        }));
      return { ok: true, seat: me.seat, companions, game: true, signal: true };
    },
    async leave(code, token) {
      const hash = hashToken(token);
      const before = rows.length;
      rows = rows.filter((r) => !(r.code === code && r.hash === hash));
      return rows.length < before;
    },
  };
}

/**
 * A failed query without what it was sent: drizzle-orm's error repeats the query's parameters (a first name, a
 * visit code) in its message, and the logs must never hold them. Kept: which operation failed, and the driver's
 * error code (42P01 when the table has not been created yet).
 */
async function quietly<T>(op: keyof PresenceStore, run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    const cause = error instanceof Error && error.cause instanceof Error ? error.cause : error;
    const kind = codeOf(error) ?? (cause instanceof Error ? cause.name : "unknown");
    throw new Error(`visit_presence.${op} failed (${kind})`);
  }
}

type DbSeat = { seat: number; updated_at: string | Date };
type DbCompanion = {
  me: number | null;
  seat: number | null;
  name: string | null;
  area: string | null;
  x: number | null;
  y: number | null;
  z: number | null;
  yaw: number | null;
  flags: number | null;
  age: number | string | null;
  game?: unknown;
  signal?: unknown;
};

const seatRows = (rows: DbSeat[]): SeatRow[] => rows.map((r) => ({ seat: Number(r.seat), updatedAt: new Date(r.updated_at) }));

/** The driver's error code of a failed query (`42703`: no such column). */
const codeOf = (error: unknown) => {
  const cause = error instanceof Error && error.cause instanceof Error ? error.cause : error;
  const code = (cause as { code?: unknown } | null)?.code;
  return typeof code === "string" ? code : null;
};

/**
 * In the Neon database: production. The table must exist (drizzle/0004_visit_presence.sql); its `game` column
 * (0005) may not yet: until it does, presence works as before and « Le Mur à deux » says it is unavailable.
 */
export function databasePresence(): PresenceStore {
  const db = getDb();
  let gameMissing = false;
  /** The same for the direct link's `signal` column (drizzle/0006_visit_presence_signal.sql). */
  let signalMissing = false;
  const sweep = (now: Date) =>
    db.execute(sql`delete from visit_presence where updated_at < ${now.toISOString()}::timestamptz - make_interval(secs => ${VISIT_TIMES.retention / 1000})`);
  const seatsOf = async (code: string) =>
    seatRows((await db.execute<DbSeat>(sql`select seat, updated_at from visit_presence where code = ${code}`)).rows);

  /** Takes `seat` for this visitor: a free seat, or one quiet for a minute. False when someone took it meanwhile. */
  async function take(code: string, seat: number, name: string, token: string, now: Date, fresh: boolean): Promise<boolean> {
    const at = now.toISOString();
    const hash = hashToken(token);
    const stale = VISIT_TIMES.seat / 1000;
    const taken = fresh
      ? await db.execute<{ seat: number }>(sql`
          insert into visit_presence (code, seat, token_hash, name, area, created_at, updated_at)
          select ${code}, ${seat}, ${hash}, ${name}, ${START_POSE.area}, ${at}::timestamptz, ${at}::timestamptz
          where not exists (select 1 from visit_presence where code = ${code})
          on conflict (code, seat) do nothing
          returning seat`)
      : await db.execute<{ seat: number }>(sql`
          insert into visit_presence (code, seat, token_hash, name, area, created_at, updated_at)
          values (${code}, ${seat}, ${hash}, ${name}, ${START_POSE.area}, ${at}::timestamptz, ${at}::timestamptz)
          on conflict (code, seat) do update set
            token_hash = excluded.token_hash, name = excluded.name, area = excluded.area,
            x = 0, y = 0, z = 0, yaw = 0, flags = 0,
            created_at = excluded.created_at, updated_at = excluded.updated_at
          where visit_presence.updated_at < ${at}::timestamptz - make_interval(secs => ${stale})
          returning seat`);
    return taken.rows.length > 0;
  }

  const store: PresenceStore = {
    async create(name, token, now) {
      await sweep(now);
      for (let draw = 0; draw < DRAWS; draw += 1) {
        const code = newVisitCode();
        if (await take(code, 0, name, token, now, true)) return { ok: true, code, seat: 0 };
      }
      throw new Error("No free visit code after several draws");
    },
    async status(code, now) {
      const rows = await seatsOf(code);
      const found = seatFor(rows, now);
      return found.ok ? { ok: true, count: counted(rows, now) } : found;
    },
    async join(code, name, token, now) {
      await sweep(now);
      // Two friends joining at the same instant may want the same seat: the loser looks again.
      for (let attempt = 0; attempt < MAX_VISITORS; attempt += 1) {
        const found = seatFor(await seatsOf(code), now);
        if (!found.ok) return found;
        if (await take(code, found.seat, name, token, now, false)) return { ok: true, code, seat: found.seat };
      }
      return { ok: false, reason: "full" };
    },
    async update(code, token, pose, now, game = null, signal = null) {
      if (Math.random() < 1 / SWEEP_EVERY) await sweep(now);
      const at = now.toISOString();
      const hash = hashToken(token);
      const kept = VISIT_TIMES.retention / 1000;
      const heard = VISIT_TIMES.seat / 1000;
      const fresh = GAME_FRESH / 1000;
      // One round trip: update this visitor's row, then read the others (as they were before this statement).
      // No row for this token: no line at all. A row but nobody else: one line of nulls beside `me`.
      const statement = (withGame: boolean, withSignal: boolean) => sql`
        with me as (
          update visit_presence set
            area = ${pose.area}, x = ${pose.x}, y = ${pose.y}, z = ${pose.z}, yaw = ${pose.yaw},
            flags = ${packFlags(pose)}, updated_at = ${at}::timestamptz${withGame ? sql`, game = ${game ? JSON.stringify(game) : null}::jsonb` : sql``}${
              withSignal ? sql`, signal = ${signal ? JSON.stringify(signal) : null}::jsonb` : sql``
            }
          where code = ${code} and token_hash = ${hash}
            and updated_at > ${at}::timestamptz - make_interval(secs => ${kept})
          returning seat
        )
        select me.seat as me, p.seat, p.name, p.area, p.x, p.y, p.z, p.yaw, p.flags,
          round(extract(epoch from (${at}::timestamptz - p.updated_at)) * 1000) as age${
            withGame ? sql`, case when p.updated_at > ${at}::timestamptz - make_interval(secs => ${fresh}) then p.game end as game` : sql``
          }${
            withSignal ? sql`, case when p.updated_at > ${at}::timestamptz - make_interval(secs => ${fresh}) then p.signal end as signal` : sql``
          }
        from me left join visit_presence p
          on p.code = ${code} and p.token_hash <> ${hash}
          and p.updated_at > ${at}::timestamptz - make_interval(secs => ${heard})`;
      // A column that is not there yet (migration 0005 or 0006 not applied, error 42703): presence goes on
      // without it. The newest column is dropped first.
      let result;
      for (;;) {
        try {
          result = await db.execute<DbCompanion>(statement(!gameMissing, !signalMissing));
          break;
        } catch (error) {
          if (codeOf(error) !== "42703" || (gameMissing && signalMissing)) throw error;
          if (!signalMissing) signalMissing = true;
          else gameMissing = true;
        }
      }
      const rows = result.rows;
      if (rows.length === 0 || rows[0].me === null) return { ok: false, reason: "gone" };
      const companions: Companion[] = rows
        .filter((r) => r.seat !== null)
        .map((r) => ({
          seat: Number(r.seat),
          name: r.name ?? "",
          area: r.area ?? START_POSE.area,
          x: Number(r.x),
          y: Number(r.y),
          z: Number(r.z),
          yaw: Number(r.yaw),
          ...unpackFlags(Number(r.flags)),
          age: Math.max(0, Number(r.age)),
          ...(r.game ? { game: (typeof r.game === "string" ? JSON.parse(r.game) : r.game) as DuoPost } : {}),
          ...(r.signal ? { signal: signalFor((typeof r.signal === "string" ? JSON.parse(r.signal) : r.signal) as SignalPost, Number(rows[0].me)) } : {}),
        }));
      return { ok: true, seat: Number(rows[0].me), companions, game: !gameMissing, signal: !signalMissing };
    },
    async leave(code, token) {
      await sweep(new Date());
      const gone = await db.execute<{ seat: number }>(sql`delete from visit_presence where code = ${code} and token_hash = ${hashToken(token)} returning seat`);
      return gone.rows.length > 0;
    },
  };
  return {
    create: (name, token, now) => quietly("create", () => store.create(name, token, now)),
    status: (code, now) => quietly("status", () => store.status(code, now)),
    join: (code, name, token, now) => quietly("join", () => store.join(code, name, token, now)),
    update: (code, token, pose, now, game, signal) => quietly("update", () => store.update(code, token, pose, now, game, signal)),
    leave: (code, token) => quietly("leave", () => store.leave(code, token)),
  };
}

// Kept on globalThis: the routes can be separate server bundles in one process, and must share the same memory.
const holder = globalThis as typeof globalThis & { __presenceStore?: PresenceStore };

/** The presence store for this server: the database in production, memory elsewhere. */
export function presenceStore(): PresenceStore {
  if (holder.__presenceStore) return holder.__presenceStore;
  const production = process.env.VERCEL_ENV === "production" && Boolean(process.env.DATABASE_URL);
  holder.__presenceStore = production ? databasePresence() : memoryPresence();
  return holder.__presenceStore;
}
