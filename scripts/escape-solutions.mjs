// For the human who holds the game's secret: prints the solutions of « Cyber Escape Challenge » for that
// secret (ESCAPE_SECRET, else DATABASE_URL, else the development key). Never commit or paste the output:
// the repository is public, and these are the live answers when run with the production secret.
//
//   npm run escape:solutions                 (development values)
//   vercel env pull .env.local, then load it (production values)

import { escapeKey, puzzle } from "../src/app/cyber-escape/_lib/server/secrets.ts";

const found = escapeKey();
if (!found) {
  console.error("No key: set ESCAPE_SECRET (or DATABASE_URL).");
  process.exit(1);
}
const p = puzzle(found.key);
console.log(`Cyber Escape Challenge — solutions for the key from ${found.source}`);
console.log("");
console.log(`1. Web Security       login ${p.curatorLogin} / password ${p.curatorPassword}  ->  admin panel: brick no. ${p.brick}`);
console.log(`   (wall)             break brick no. ${p.brick}  ->  USB key Evidence #0417`);
console.log(`2. Digital Forensics  ZIP password ${p.zipPassword} (the curator's password reversed)`);
console.log(`                      The Eraser's address ${p.eraserIp}, session key ${p.sessionKey}`);
console.log(`3. Network Security   block ${p.eraserIp} at fw-zt-01  ->  shutdown code ${p.shutdownCode}`);
console.log(`   (door)             type ${p.shutdownCode}`);
