// Server only (node:crypto). The visitor's casino state travels sealed: compressed, then encrypted and authenticated (AES-256-GCM) with a
// key only the server knows. The browser stores the token (localStorage, no account, no personal data) and sends
// it back with each action; it can neither read the hidden answers in it nor change its chips. A token that does
// not open (damaged, edited, or sealed with another key) reads as nothing: the casino then starts a fresh game.
//
// The key: CASINO_SECRET if set (32 random bytes or more, recommended), otherwise derived from DATABASE_URL, a
// secret the server already has. Changing either starts every visitor afresh. Outside production, a fixed
// development key is used so that `npm run dev` works with no setup.

import { createCipheriv, createDecipheriv, createHash, hkdfSync, randomBytes } from "node:crypto";
import { deflateRawSync, inflateRawSync } from "node:zlib";

const PREFIX = "c2.";
/** Larger tokens are refused before any work: a real one is a few kilobytes. */
export const TOKEN_MAX = 48_000;
const PLAIN_MAX = 256_000;

export function casinoKey(): Buffer | null {
  const secret = process.env.CASINO_SECRET || process.env.DATABASE_URL;
  if (secret) return Buffer.from(hkdfSync("sha256", secret, "spiderverse-ndi-casino", "token-v2", 32));
  if (process.env.NODE_ENV !== "production") return createHash("sha256").update("spiderverse-casino-dev-key").digest();
  return null;
}

export function seal(value: unknown, key: Buffer): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const body = Buffer.concat([cipher.update(deflateRawSync(Buffer.from(JSON.stringify(value), "utf8"))), cipher.final()]);
  return PREFIX + Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64url");
}

/** The value sealed in the token, or null if it does not open. Never throws. */
export function open(token: string, key: Buffer): unknown {
  if (typeof token !== "string" || !token.startsWith(PREFIX) || token.length > TOKEN_MAX) return null;
  try {
    const raw = Buffer.from(token.slice(PREFIX.length), "base64url");
    if (raw.length < 29) return null;
    const decipher = createDecipheriv("aes-256-gcm", key, raw.subarray(0, 12));
    decipher.setAuthTag(raw.subarray(12, 28));
    const packed = Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]);
    return JSON.parse(inflateRawSync(packed, { maxOutputLength: PLAIN_MAX }).toString("utf8"));
  } catch {
    return null;
  }
}

export const fingerprint = (text: string) => createHash("sha256").update(text).digest("base64url");
