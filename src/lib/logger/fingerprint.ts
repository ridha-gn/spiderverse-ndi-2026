import { createHash } from "node:crypto";

/**
 * Removes the parts of a message that change between two occurrences of the
 * same error (ids, numbers, emails), so that identical errors group together.
 *
 *   "Timeout after 3012 ms for user 42"  →  "Timeout after <n> ms for user <n>"
 */
export function normalizeMessage(message: string): string {
  return message
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, "<id>")
    .replace(/\b[0-9a-f]{12,}\b/gi, "<hex>")
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "<email>")
    .replace(/\d+(?:[.,]\d+)?/g, "<n>")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 500);
}

/** fingerprint = first 16 hex chars of sha256(component | normalised message). */
export function fingerprint(component: string, message: string): string {
  return createHash("sha256")
    .update(`${component.trim().toLowerCase()}|${normalizeMessage(message)}`)
    .digest("hex")
    .slice(0, 16);
}
