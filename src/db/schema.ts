import { index, integer, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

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
