// « Visiter à deux », in the page: the calls to src/app/api/visite/ and the loop that sends this visitor's pose
// and hears where the others are. Loaded only in a shared visit (Immersion.tsx imports it on demand).

import { clientLogger } from "@/lib/logger/client";
import { REFUSALS, VISIT_TIMES, nextDelay, type Companion, type Pose, type Refusal } from "./visite";

const COMPONENT = "Musée · Visite à deux";
/** This tab's seat, so that reloading the page keeps the visit: code, token, seat and the first name chosen. */
const SESSION_KEY = "musee-visite-v1";
const OFFLINE = "Le serveur ne répond pas. Vérifiez votre connexion, puis réessayez.";

export type VisitSession = { code: string; token: string; seat: number; name: string };
export type Answer<T> = ({ ok: true } & T) | { ok: false; error: string; reason?: Refusal };

async function post<T>(path: string, body: unknown): Promise<Answer<T>> {
  try {
    const response = await fetch(`/api/visite${path}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const reply = (await response.json().catch(() => ({}))) as T & { error?: string; reason?: Refusal };
    if (!response.ok) return { ok: false, error: reply.error ?? OFFLINE, reason: reply.reason };
    return { ok: true, ...reply };
  } catch (error) {
    clientLogger.warn(COMPONENT, "Appel à l’API de la visite à deux impossible", { path, error: error instanceof Error ? error.message : String(error) });
    return { ok: false, error: OFFLINE };
  }
}

/** Creates a visit: this visitor takes its first seat. */
export async function createVisit(name: string): Promise<Answer<{ session: VisitSession }>> {
  const reply = await post<{ code: string; token: string; seat: number }>("", { name });
  return reply.ok ? { ok: true, session: { code: reply.code, token: reply.token, seat: reply.seat, name } } : reply;
}

/** Can this visit be joined (asked before the first name is)? */
export function visitStatus(code: string): Promise<Answer<{ count: number; max: number }>> {
  return post<{ count: number; max: number }>("/statut", { code });
}

/** Takes a seat in a friend's visit. */
export async function joinVisit(code: string, name: string): Promise<Answer<{ session: VisitSession }>> {
  const reply = await post<{ code: string; token: string; seat: number }>("/rejoindre", { code, name });
  return reply.ok ? { ok: true, session: { code: reply.code, token: reply.token, seat: reply.seat, name } } : reply;
}

/** Leaves the visit: the server deletes this visitor's row. `beacon`: the tab is closing, the browser sends it anyway. */
export function leaveVisit(session: VisitSession, beacon = false) {
  const body = JSON.stringify({ code: session.code, token: session.token });
  if (beacon && typeof navigator.sendBeacon === "function") {
    navigator.sendBeacon("/api/visite/quitter", new Blob([body], { type: "application/json" }));
    return;
  }
  void post("/quitter", { code: session.code, token: session.token });
}

/** The seat kept in this tab for this visit, if any. */
export function keptSession(code: string): VisitSession | null {
  try {
    const kept = JSON.parse(sessionStorage.getItem(SESSION_KEY) ?? "null") as VisitSession | null;
    return kept && kept.code === code && typeof kept.token === "string" && typeof kept.name === "string" ? kept : null;
  } catch {
    return null;
  }
}

export function keepSession(session: VisitSession | null) {
  try {
    if (session) sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else sessionStorage.removeItem(SESSION_KEY);
  } catch (error) {
    clientLogger.warn(COMPONENT, "Impossible de garder la visite à deux dans cet onglet", { error: error instanceof Error ? error.message : String(error) });
  }
}

export type PresenceLoop = {
  /** Sends at once (the visitor came back to the tab, or moved after standing still). */
  wake(): void;
  stop(): void;
};

const moved = (a: Pose | null, b: Pose) =>
  !a || a.area !== b.area || Math.hypot(a.x - b.x, a.z - b.z, a.y - b.y) > 0.02 || Math.abs(a.yaw - b.yaw) > 0.01 || a.light !== b.light || a.sliding !== b.sliding;

/**
 * Sends this visitor's pose and hears the others, about 4–5 times a second while anyone moves, once a second
 * otherwise, every 15 s in a hidden tab. Stops for good when the server says the seat is gone.
 */
export function startPresence(options: {
  session: VisitSession;
  pose: () => Pose | null;
  heard: (companions: Companion[], receivedAt: number) => void;
  ended: (reason: Refusal, message: string) => void;
  /** The server could not be reached (true) or is answering again (false). */
  trouble?: (on: boolean) => void;
}): PresenceLoop {
  let stopped = false;
  let timer: number | undefined;
  let busy = false;
  let lastSent: Pose | null = null;
  let othersMoving = false;
  let lastPositions = new Map<number, string>();
  let troubled = false;

  async function tick() {
    if (stopped || busy) return;
    window.clearTimeout(timer);
    const pose = options.pose();
    if (!pose) {
      schedule(VISIT_TIMES.still);
      return;
    }
    busy = true;
    const selfMoving = moved(lastSent, pose) || pose.walking;
    const reply = await post<{ seat: number; companions: Companion[] }>("/presence", {
      code: options.session.code,
      token: options.session.token,
      pose,
    });
    busy = false;
    if (stopped) return;
    if (!reply.ok) {
      if (reply.reason === "gone" || reply.reason === "unknown" || reply.reason === "expired") {
        stopped = true;
        options.ended(reply.reason, REFUSALS[reply.reason]);
        return;
      }
      if (!troubled) {
        troubled = true;
        options.trouble?.(true);
      }
      schedule(VISIT_TIMES.retry);
      return;
    }
    if (troubled) {
      troubled = false;
      options.trouble?.(false);
    }
    lastSent = pose;
    const now = performance.now();
    const positions = new Map(reply.companions.map((c) => [c.seat, `${c.area}:${c.x}:${c.y}:${c.z}:${c.yaw}:${c.light}`] as const));
    othersMoving = reply.companions.some((c) => c.walking || c.sliding || positions.get(c.seat) !== lastPositions.get(c.seat));
    lastPositions = positions;
    options.heard(reply.companions, now);
    schedule(nextDelay(selfMoving || othersMoving, document.hidden));
  }

  /** The next update in `ms`; while everyone stands still, sooner as soon as this visitor moves again. */
  function schedule(ms: number) {
    if (stopped) return;
    window.clearTimeout(timer);
    const due = performance.now() + ms;
    const check = () => {
      if (stopped) return;
      const pose = ms === VISIT_TIMES.still ? options.pose() : null;
      if (performance.now() >= due || (pose && moved(lastSent, pose))) void tick();
      else timer = window.setTimeout(check, Math.min(VISIT_TIMES.active, due - performance.now()));
    };
    timer = window.setTimeout(check, Math.min(VISIT_TIMES.active, ms));
  }

  const onVisible = () => {
    if (!document.hidden) void tick();
  };
  document.addEventListener("visibilitychange", onVisible);
  void tick();

  return {
    wake() {
      if (!busy) void tick();
    },
    stop() {
      stopped = true;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    },
  };
}
