// Server only. The evidence file as built at build time (scripts/escape-evidence.ts writes .escape/photo.png
// and its manifest). If it is missing, or was built with another key (a build without the production secret),
// the same bytes are built again in memory: the file depends only on the key.

import { readFileSync } from "node:fs";
import path from "node:path";
import { logger } from "@/lib/logger";
import { buildEvidence, inspectEvidence, type Evidence } from "./evidence";
import { keyId, puzzle, zipSalt } from "./secrets";

export const EVIDENCE_DIR = ".escape";

let cached: { id: string; evidence: Evidence } | null = null;

export function evidenceFor(key: Buffer): Evidence {
  const id = keyId(key);
  if (cached?.id === id) return cached.evidence;
  let file: Buffer | null = null;
  try {
    const manifest = JSON.parse(readFileSync(path.join(process.cwd(), ".escape", "manifest.json"), "utf8")) as { keyId?: string };
    if (manifest.keyId === id) file = readFileSync(path.join(process.cwd(), ".escape", "photo.png"));
  } catch {
    // No build-time file (development, tests): built below.
  }
  if (!file) {
    file = buildEvidence(puzzle(key), zipSalt(key));
    if (process.env.NODE_ENV === "production") {
      void logger.warn("Cyber Escape · Preuve", "Fichier de preuve absent ou construit avec une autre clé : reconstruit en mémoire.", { keyId: id });
    }
  }
  cached = { id, evidence: inspectEvidence(file) };
  return cached.evidence;
}
