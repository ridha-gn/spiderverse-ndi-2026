// Browser-side logger: keeps a breadcrumb trail of the last 10 user actions and
// sends errors to POST /api/logs. Every function swallows its own failures:
// a broken logger must never break the page.

import {
  LIMITS,
  TRACKING_HEADERS,
  describeError,
  type Breadcrumb,
  type ClientLogPayload,
  type LogLevel,
} from "./shared";

const SESSION_KEY = "ndi-session-id";
const CRUMBS_KEY = "ndi-breadcrumbs";
/** Max reports sent per page load, so an error loop cannot flood the API. */
const MAX_REPORTS_PER_PAGE = 20;
/** The same message is reported at most once in this window. */
const DEDUPE_MS = 2000;

let reportsSent = 0;
const lastSentAt = new Map<string, number>();

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null; // e.g. storage disabled in private mode
  }
}

/** Anonymous id for this browser tab, used to count affected sessions. */
export function getSessionId(): string {
  const store = storage();
  try {
    const existing = store?.getItem(SESSION_KEY);
    if (existing) return existing;
    const id = crypto.randomUUID();
    store?.setItem(SESSION_KEY, id);
    return id;
  } catch {
    return "inconnu";
  }
}

export function getBreadcrumbs(): Breadcrumb[] {
  try {
    const raw = storage()?.getItem(CRUMBS_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as Breadcrumb[]) : [];
  } catch {
    return [];
  }
}

export function addBreadcrumb(type: Breadcrumb["type"], label: string): void {
  try {
    const clean = label.replace(/\s+/g, " ").trim().slice(0, LIMITS.breadcrumbLabel);
    if (!clean) return;
    const crumbs = getBreadcrumbs();
    const last = crumbs.at(-1);
    if (last && last.type === type && last.label === clean) return; // skip exact repeats
    crumbs.push({ at: new Date().toISOString(), type, label: clean });
    storage()?.setItem(CRUMBS_KEY, JSON.stringify(crumbs.slice(-LIMITS.breadcrumbs)));
  } catch {
    // ignore
  }
}

function lastUserAction(crumbs: Breadcrumb[]): string | undefined {
  const lastClick = [...crumbs].reverse().find((c) => c.type !== "page");
  return lastClick ? `clic : ${lastClick.label}` : undefined;
}

/** Sends one event to /api/logs. Fire-and-forget; never throws. */
export function reportClient(
  level: LogLevel,
  component: string,
  message: string,
  context?: Record<string, unknown>,
): void {
  try {
    if (typeof window === "undefined" || reportsSent >= MAX_REPORTS_PER_PAGE) return;
    const key = `${component}|${message}`;
    const now = Date.now();
    if (now - (lastSentAt.get(key) ?? 0) < DEDUPE_MS) return;
    lastSentAt.set(key, now);
    reportsSent += 1;

    const breadcrumbs = getBreadcrumbs();
    const payload: ClientLogPayload = {
      level,
      component,
      message,
      route: window.location.pathname,
      userAction: lastUserAction(breadcrumbs),
      breadcrumbs,
      context,
      sessionId: getSessionId(),
    };
    void fetch("/api/logs", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
      keepalive: true,
    }).catch(() => {
      // Network down: nothing else we can do without risking a loop.
    });
  } catch {
    // ignore
  }
}

/** Reports a caught exception (message + stack). */
export function reportClientError(component: string, error: unknown, context?: Record<string, unknown>): void {
  const { message, stack, name } = describeError(error);
  reportClient("error", component, message, { ...context, errorName: name, stack: stack?.slice(0, 2000) });
}

/**
 * Add to fetch() calls to our own API so a server-side error is linked to
 * this session and its breadcrumbs:
 *   fetch("/api/scores", { headers: trackingHeaders() })
 */
export function trackingHeaders(): Record<string, string> {
  try {
    return {
      [TRACKING_HEADERS.session]: getSessionId(),
      [TRACKING_HEADERS.breadcrumbs]: encodeURIComponent(JSON.stringify(getBreadcrumbs())),
    };
  } catch {
    return {};
  }
}

export const clientLogger = {
  error: (component: string, message: string, context?: Record<string, unknown>) =>
    reportClient("error", component, message, context),
  warn: (component: string, message: string, context?: Record<string, unknown>) =>
    reportClient("warning", component, message, context),
  info: (component: string, message: string, context?: Record<string, unknown>) =>
    reportClient("info", component, message, context),
  exception: reportClientError,
};
