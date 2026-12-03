// Build step of « Cyber Escape Challenge » (npm run build runs it first, as `prebuild`): builds the evidence
// file of the forensics challenge, photo.png (a PNG with a password-protected ZIP appended, as
// `cat image.png archive.zip > photo.png` would), from the game's key, into .escape/ (not committed).
// Without a key it does nothing: the server builds the same file in memory when it first needs it.
// Node runs the TypeScript sources directly (type stripping, Node 22.18+).

import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { buildEvidence, inspectEvidence } from "../src/app/cyber-escape/_lib/server/evidence.ts";
import { escapeKey, keyId, puzzle, zipSalt } from "../src/app/cyber-escape/_lib/server/secrets.ts";

const found = escapeKey();
if (!found) {
  console.log("escape-evidence: no key (ESCAPE_SECRET or DATABASE_URL); the server will build the evidence itself.");
} else {
  const file = buildEvidence(puzzle(found.key), zipSalt(found.key));
  const { png, zipAt, entry } = inspectEvidence(file);
  const dir = path.join(process.cwd(), ".escape");
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, "photo.png"), file);
  writeFileSync(path.join(dir, "manifest.json"), JSON.stringify({ keyId: keyId(found.key), bytes: file.length, zipAt, entry: entry.name, width: png.width, height: png.height }, null, 2));
  console.log(`escape-evidence: .escape/photo.png built (${file.length} bytes, archive at ${zipAt}, key from ${found.source}).`);
}
