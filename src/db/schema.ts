import { sql } from "drizzle-orm";
import { boolean, index, integer, jsonb, pgTable, primaryKey, real, smallint, text, timestamp, uuid } from "drizzle-orm/pg-core";

export type LogLevel = "error" | "warning" | "info";

/** One user action recorded before an error (max 10 kept per event). */
export type Breadcrumb = {
  /** ISO timestamp. */
  at: string;
  type: "page" | "click" | "action";
  /** Human-readable label, e.g. "/quiz" or "Commencer". */
  label: string;
};

/**
 * Every error, warning or info event captured by src/lib/logger.
 * Identical errors share a `fingerprint`; a fingerprint is an "incident".
 */
export const logEvents = pgTable(
  "log_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    timestamp: timestamp("timestamp", { withTimezone: true }).notNull().defaultNow(),
    level: text("level").$type<LogLevel>().notNull(),
    component: text("component").notNull(),
    message: text("message").notNull(),
    /** Hash of component + normalised message (see src/lib/logger/fingerprint.ts). */
    fingerprint: text("fingerprint").notNull(),
    /** Page or API route where it happened, e.g. "/quiz" or "POST /api/scores". */
    route: text("route"),
    /** Last thing the user did, e.g. "clic : Valider". */
    userAction: text("user_action"),
    breadcrumbs: jsonb("breadcrumbs").$type<Breadcrumb[]>(),
    userAgent: text("user_agent"),
    context: jsonb("context").$type<Record<string, unknown>>(),
    requestId: text("request_id"),
    /** Anonymous per-tab id, used to count affected sessions. */
    sessionId: text("session_id"),
    source: text("source").$type<"server" | "client">().notNull(),
    /** Set only for rows seeded by the jury scenario; real logs keep it null. */
    scenarioId: text("scenario_id"),
  },
  (t) => [
    index("log_events_timestamp_idx").on(t.timestamp),
    index("log_events_fingerprint_idx").on(t.fingerprint),
    index("log_events_scenario_idx").on(t.scenarioId, t.timestamp),
  ],
);

/** One run of the timed jury scenario (/admin/logs/scenario). */
export const scenarios = pgTable("scenarios", {
  id: text("id").primaryKey(),
  variant: text("variant").notNull(),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  /** Correct answers, kept server-side. */
  answerTime: text("answer_time").notNull(),
  answerComponent: text("answer_component").notNull(),
  answerAction: text("answer_action").notNull(),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
  durationMs: integer("duration_ms"),
});

export type LogEvent = typeof logEvents.$inferSelect;
export type NewLogEvent = typeof logEvents.$inferInsert;
export type Scenario = typeof scenarios.$inferSelect;

/**
 * « Conforme by design »: one row per page view of the site's own audience measurement
 * (src/app/conforme/). When, which site, which page: no identifier, no IP address, no user agent.
 */
export const audienceHits = pgTable(
  "audience_hits",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
    /** « musee » for the main domain, else the subdomain's name. */
    site: text("site").notNull(),
    /** The page, without query string or fragment, e.g. "/salles/espace". */
    path: text("path").notNull(),
  },
  (t) => [index("audience_hits_at_idx").on(t.at)],
);

/**
 * The visitors who chose a personal badge at the reception of the 3D visit (src/app/immersion/): the name
 * they gave, their visitor ID, their level, the rooms they visited and their MVP card. Kept 12 months after their last visit, or until they delete it.
 */
export const visitors = pgTable(
  "visitors",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** The visitor ID printed on the badge, `V-7K4Q-2P9X`. */
    code: text("code").notNull().unique(),
    /** A first name or a nickname, as the visitor typed it. */
    name: text("name").notNull(),
    /** Always 1 + the number of rooms below (src/app/immersion/_lib/progress.ts). */
    level: smallint("level").notNull().default(1),
    /** The counted rooms of the 3D visit this visitor has entered (ids such as `sante`), never removed. */
    rooms: text("rooms").array().notNull().default(sql`'{}'::text[]`),
    /** The gold MVP card, earned in the Archives Oubliées, never taken back. */
    mvp: boolean("mvp").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("visitors_last_seen_at_idx").on(t.lastSeenAt)],
);

/**
 * « Visiter à deux » (src/app/immersion/): one row per visitor of a shared visit of the 3D museum. The visit code,
 * the seat (0–3), a hash of the tab's secret token, the first name shown above their head and where they last
 * stood. No IP address, no visitor ID. Deleted when they leave, and an hour after the last update at the latest.
 * Created by hand with drizzle/0004_visit_presence.sql: the code never creates it.
 */
export const visitPresence = pgTable(
  "visit_presence",
  {
    /** The visit code shared in the link, `K7QP`. */
    code: text("code").notNull(),
    /** 0 for whoever created the visit, then 1 to 3: the colour of their character. */
    seat: smallint("seat").notNull(),
    /** SHA-256 of the random token their tab holds; the token itself is never stored. */
    tokenHash: text("token_hash").notNull().unique(),
    /** A first name or a nickname, as typed. */
    name: text("name").notNull(),
    /** The area of the museum they are in (`accueil`, `rotonde`, a room's slug…). */
    area: text("area").notNull().default("accueil"),
    x: real("x").notNull().default(0),
    y: real("y").notNull().default(0),
    z: real("z").notNull().default(0),
    yaw: real("yaw").notNull().default(0),
    /** Walking, running, sliding and which light (src/app/immersion/_lib/visite.ts, packFlags). */
    flags: smallint("flags").notNull().default(0),
    /**
     * Their side of « Le Mur à deux » while they play it (paddle, balls, bricks hit; at most 8 KB, checked by
     * checkGame in src/app/immersion/_lib/visite.ts); null otherwise. drizzle/0005_visit_presence_game.sql.
     */
    game: jsonb("game"),
    /**
     * What this visitor's page posts to link up directly with the others (WebRTC offers and answers, one per seat)
     * and its last chat messages (checked by checkSignal); null otherwise. drizzle/0006_visit_presence_signal.sql.
     */
    signal: jsonb("signal"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.code, t.seat] }), index("visit_presence_updated_at_idx").on(t.updatedAt)],
);
