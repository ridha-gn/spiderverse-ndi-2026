"use server";

import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { logEvents, scenarios, type Breadcrumb, type NewLogEvent } from "@/db/schema";
import { logError } from "@/lib/logger";
import { fingerprint } from "@/lib/logger/fingerprint";
import { requireAdmin } from "./auth";
import { parisDateAt } from "./format";
import { VARIANTS, findVariant, type SeedIncident } from "./scenario-data";
import { SCENARIO_COOKIE, getScope } from "./scope";

const USER_AGENTS = [
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1",
  "Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36",
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_6) AppleWebKit/605.1.15 Version/18.1 Safari/605.1.15",
];

/** Builds the fake rows for one incident, spread over its time window. */
function seedRows(incident: SeedIncident, scenarioId: string): NewLogEvent[] {
  const start = parisDateAt(1, incident.at[0], incident.at[1], 5);
  const fp = fingerprint(incident.component, incident.message);
  const rows: NewLogEvent[] = [];
  for (let i = 0; i < incident.occurrences; i += 1) {
    const offsetMs =
      incident.occurrences === 1 ? 0 : Math.round((i / (incident.occurrences - 1)) * incident.spreadMinutes * 60_000);
    const timestamp = new Date(start.getTime() + offsetMs + Math.floor(Math.random() * 20_000));
    const session = incident.sessions > 0 ? `demo-${scenarioId.slice(0, 6)}-${i % incident.sessions}` : null;
    const breadcrumbs: Breadcrumb[] | null = incident.path
      ? incident.path.map((step, index, all) => ({
          at: new Date(timestamp.getTime() - (all.length - index) * 7_000).toISOString(),
          type: step.type,
          label: step.label,
        }))
      : null;
    const lastClick = incident.path?.filter((s) => s.type === "click").at(-1);
    rows.push({
      timestamp,
      level: incident.level,
      component: incident.component,
      message: incident.message,
      fingerprint: fp,
      route: incident.route,
      userAction: lastClick ? `clic : ${lastClick.label}` : null,
      breadcrumbs,
      userAgent: USER_AGENTS[i % USER_AGENTS.length],
      context: { cause: incident.cause, simulated: true },
      requestId: randomUUID(),
      sessionId: session,
      source: incident.source,
      scenarioId,
    });
  }
  return rows;
}

/** « Lancer le scénario »: seeds a private history for this juror and starts the clock. */
export async function startScenario(): Promise<void> {
  await requireAdmin();
  const variant = VARIANTS[Math.floor(Math.random() * VARIANTS.length)];
  const id = randomUUID();
  try {
    const db = getDb();
    const rows = [variant.crash, ...variant.noise].flatMap((incident) => seedRows(incident, id));
    await db.insert(logEvents).values(rows);
    const [h, m] = variant.crash.at;
    await db.insert(scenarios).values({
      id,
      variant: variant.key,
      answerTime: `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`,
      answerComponent: variant.crash.component,
      answerAction: variant.correctAction,
    });
  } catch (error) {
    await logError("Logs · Scénario jury", error, { route: "action startScenario" });
    throw error;
  }
  (await cookies()).set(SCENARIO_COOKIE, id, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 24 * 60 * 60,
  });
  redirect("/admin/logs/scenario");
}

export type CheckResult = {
  results: { time: boolean; component: boolean; action: boolean } | null;
  solvedInMs: number | null;
  error: string | null;
};

/** Checks the three answers server-side; stops the clock when all are right. */
export async function checkAnswers(_prev: CheckResult, formData: FormData): Promise<CheckResult> {
  await requireAdmin();
  const { scenarioId } = await getScope();
  if (!scenarioId) return { results: null, solvedInMs: null, error: "Aucun scénario en cours : lancez-en un." };

  const db = getDb();
  const [scenario] = await db.select().from(scenarios).where(eq(scenarios.id, scenarioId));
  if (!scenario || !findVariant(scenario.variant)) {
    return { results: null, solvedInMs: null, error: "Ce scénario a expiré : relancez-en un." };
  }

  const results = {
    time: formData.get("time") === scenario.answerTime,
    component: formData.get("component") === scenario.answerComponent,
    action: formData.get("action") === scenario.answerAction,
  };
  if (!(results.time && results.component && results.action)) {
    return { results, solvedInMs: null, error: null };
  }

  let solvedInMs = scenario.durationMs;
  if (solvedInMs == null) {
    solvedInMs = Date.now() - scenario.startedAt.getTime();
    await db
      .update(scenarios)
      .set({ finishedAt: new Date(), durationMs: solvedInMs })
      .where(eq(scenarios.id, scenarioId));
  }
  return { results, solvedInMs, error: null };
}
