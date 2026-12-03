// Server only. The key of the Cyber Escape game and every value derived from it: the curator's password,
// the brick hiding the USB key, the ZIP's password, The Eraser's address and session key, the shutdown
// code. The repository is public, so none of them is written anywhere: each deployment derives its own
// from a secret it holds (ESCAPE_SECRET, or else DATABASE_URL), and so does `npm run escape:solutions`
// for the human who holds that secret.
//
// Self-contained on purpose (node:crypto only, types erased by Node): the build script
// scripts/escape-evidence.ts imports it directly, without Next.js.

import { createHash, createHmac, hkdfSync } from "node:crypto";

/** Used outside production only, so that `npm run dev` and the tests need no setup. Never in production. */
const DEV_SECRET = "spiderverse-cyber-escape-dev-only";

export type KeySource = "ESCAPE_SECRET" | "DATABASE_URL" | "dev";

/** The game's key, or null in production when no secret is configured (the routes then answer 503). */
export function escapeKey(env: Record<string, string | undefined> = process.env): { key: Buffer; source: KeySource } | null {
  const own = env.ESCAPE_SECRET?.trim();
  if (own && own.length >= 16) return { key: createHash("sha256").update(`escape:${own}`).digest(), source: "ESCAPE_SECRET" };
  const database = env.DATABASE_URL?.trim();
  if (database) {
    return { key: Buffer.from(hkdfSync("sha256", database, "spiderverse-ndi-2026", "cyber-escape key v2", 32)), source: "DATABASE_URL" };
  }
  if (env.NODE_ENV === "production") return null;
  return { key: createHash("sha256").update(DEV_SECRET).digest(), source: "dev" };
}

/** A short public fingerprint of the key: tells a built evidence file from a stale one, reveals nothing. */
export const keyId = (key: Buffer) => createHash("sha256").update(key).update("key-id").digest("hex").slice(0, 16);

/** Deterministic bytes for one purpose. */
export const derive = (key: Buffer, label: string) => createHmac("sha256", key).update(`cyber-escape:${label}`).digest();

/** The salt of the archive's encryption header: from the key, so that the build and the server agree. */
export const zipSalt = (key: Buffer) => derive(key, "zip-salt").subarray(0, 11);

const pick = (bytes: Buffer, offset: number, modulo: number) => bytes.readUInt32BE(offset) % modulo;

/** Weak on purpose, and on theme: what a hurried curator would choose. */
const CURATOR_WORDS = ["Rotonde", "Memoire", "Souvenir", "Archives", "Vitrine", "Patrimoine", "Musee", "Collection"] as const;

/** Bricks of the wall, numbered from 1, three rows of eight. */
export const WALL = { rows: 3, columns: 8 } as const;
export const BRICKS = WALL.rows * WALL.columns;

export type Puzzle = {
  curatorLogin: string;
  curatorPassword: string;
  /** The brick (1–24) the USB key is behind. */
  brick: number;
  /** The curator's password read in a mirror: The Eraser locked its archive with what it stole. */
  zipPassword: string;
  eraserIp: string;
  /** « SK-XXXX-XXXX-XXXX » (hexadecimal). */
  sessionKey: string;
  /** Six digits, typed on the exit door's keypad. */
  shutdownCode: string;
  /** A decoy scanner in the same range as The Eraser, to be told apart by the log. */
  scannerIp: string;
};

export function puzzle(key: Buffer): Puzzle {
  const a = derive(key, "values-a");
  const b = derive(key, "values-b");
  const word = CURATOR_WORDS[pick(a, 0, CURATOR_WORDS.length)];
  const year = 2006 + pick(a, 4, 41);
  const curatorPassword = `${word}${year}`;
  // Not the first or last brick of a row: the ball must be aimed.
  let brick = 1 + pick(a, 8, BRICKS);
  if (brick % WALL.columns === 1) brick += 1;
  if (brick % WALL.columns === 0) brick -= 1;
  const eraserLast = 17 + pick(a, 12, 220);
  let scannerLast = 17 + pick(a, 16, 220);
  if (scannerLast === eraserLast) scannerLast = eraserLast === 236 ? 18 : eraserLast + 1;
  const hex = b.subarray(0, 6).toString("hex").toUpperCase();
  const shutdownCode = String(100000 + pick(b, 8, 900000));
  return {
    curatorLogin: "c.verdier",
    curatorPassword,
    brick,
    zipPassword: [...curatorPassword].reverse().join(""),
    eraserIp: `203.0.113.${eraserLast}`,
    sessionKey: `SK-${hex.slice(0, 4)}-${hex.slice(4, 8)}-${hex.slice(8, 12)}`,
    shutdownCode,
    scannerIp: `203.0.113.${scannerLast}`,
  };
}
