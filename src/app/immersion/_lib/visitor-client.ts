// The visit's side of the museum's register of visitors (src/app/api/visiteurs/): create a badge, find one
// again, delete it, and remember on this device the visitor ID only (the name stays on the server). The ID
// travels in the body of a POST, never in an address, and never goes to the logger.

import { clientLogger } from "@/lib/logger/client";
import type { Visitor } from "./visitor";

const KEY = "musee-visiteur-v1";
const COMPONENT = "Musée · Badge visiteur";
const TIMEOUT_MS = 6000;

export type Answer =
  | { ok: true; visitor: Visitor }
  | { ok: false; reason: "invalid" | "not-found" | "busy" | "down"; message: string };

const DOWN = "Notre registre ne répond pas pour le moment.";
const BUSY = "Trop d’essais : réessayez dans une minute.";

/** The visitor ID kept on this device, if any. */
export function savedCode(): string | null {
  try {
    return window.localStorage.getItem(KEY);
  } catch (error) {
    clientLogger.exception(COMPONENT, error, { step: "lecture du numéro de visiteur" });
    return null;
  }
}

export function saveCode(code: string): void {
  try {
    window.localStorage.setItem(KEY, code);
  } catch (error) {
    clientLogger.exception(COMPONENT, error, { step: "écriture du numéro de visiteur" });
  }
}

export function forgetCode(): void {
  try {
    window.localStorage.removeItem(KEY);
  } catch (error) {
    clientLogger.exception(COMPONENT, error, { step: "effacement du numéro de visiteur" });
  }
}

async function ask(path: string, body: Record<string, unknown>, fetcher: typeof fetch): Promise<Response | null> {
  try {
    return await fetcher(path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    // Offline or too slow: the visit goes on with a guest badge, nothing to log.
    return null;
  }
}

async function answer(response: Response | null): Promise<Answer> {
  if (!response) return { ok: false, reason: "down", message: DOWN };
  const reply = (await response.json().catch(() => ({}))) as Partial<Visitor> & { error?: string };
  if (response.ok && typeof reply.code === "string" && typeof reply.name === "string") {
    const rooms = Array.isArray(reply.rooms) ? reply.rooms.filter((id): id is string => typeof id === "string") : [];
    return {
      ok: true,
      visitor: { code: reply.code, name: reply.name, level: Number(reply.level ?? 1), rooms, mvp: reply.mvp === true },
    };
  }
  if (response.status === 400) return { ok: false, reason: "invalid", message: reply.error ?? DOWN };
  if (response.status === 404) return { ok: false, reason: "not-found", message: reply.error ?? DOWN };
  if (response.status === 429) return { ok: false, reason: "busy", message: BUSY };
  return { ok: false, reason: "down", message: DOWN };
}

/** A new visitor: the name they chose, a new badge. */
export async function register(name: string, fetcher: typeof fetch = fetch): Promise<Answer> {
  return answer(await ask("/api/visiteurs", { name }, fetcher));
}

/** A returning visitor, by their ID. */
export async function findVisitor(code: string, fetcher: typeof fetch = fetch): Promise<Answer> {
  return answer(await ask("/api/visiteurs/retrouver", { code }, fetcher));
}

/** The rooms just visited and the MVP card, added to the visitor's badge in the register (never removed). */
export async function sendProgress(
  code: string,
  add: { rooms: string[]; mvp: boolean },
  fetcher: typeof fetch = fetch,
): Promise<Answer> {
  return answer(await ask("/api/visiteurs/progres", { code, rooms: add.rooms, mvp: add.mvp }, fetcher));
}

/** « Supprimer mon profil »: true once the server has deleted it. */
export async function deleteVisitor(code: string, fetcher: typeof fetch = fetch): Promise<boolean> {
  const response = await ask("/api/visiteurs/supprimer", { code }, fetcher);
  return response?.status === 204;
}
