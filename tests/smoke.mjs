// End-to-end smoke test against a running server.
//
//   BASE_URL=http://localhost:3000 ADMIN_PASSWORD=… npm run test:smoke
//   BASE_URL=https://spiderverse-ndi.xyz ADMIN_PASSWORD=… npm run test:smoke
//
// It reports one error with a unique marker and checks that it shows up in the
// admin dashboard (capture → storage → grouping → display). Rows it creates use
// the component "Test · smoke"; with DATABASE_URL set they are deleted at the end.

import { createHash, createHmac, randomUUID } from "node:crypto";

const BASE = (process.env.BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");
const PASSWORD = process.env.ADMIN_PASSWORD;
const COMPONENT = "Test · smoke";
const marker = `smoke-${randomUUID().slice(0, 8)}`;

let failures = 0;
async function check(name, fn) {
  try {
    await fn();
    console.log(`  ✓ ${name}`);
  } catch (error) {
    failures += 1;
    console.log(`  ✗ ${name}\n      ${error.message}`);
  }
}
function assert(condition, message) {
  if (!condition) throw new Error(message);
}
const get = (path, init = {}) => fetch(`${BASE}${path}`, { redirect: "manual", ...init });

/** Same signed session cookie the app issues after login (see _lib/auth.ts). */
function adminCookie() {
  const key = createHash("sha256").update(`ndi-admin-v1:${PASSWORD}`).digest();
  const exp = Math.floor(Date.now() / 1000) + 600;
  return `ndi_admin=${exp}.${createHmac("sha256", key).update(`jury.${exp}`).digest("base64url")}`;
}

console.log(`Smoke test → ${BASE}\n`);

await check("GET / renders the app shell in French", async () => {
  const res = await get("/");
  assert(res.status === 200, `status ${res.status}`);
  const html = await res.text();
  assert(html.includes('lang="fr"'), "html lang is not fr");
  assert(!res.headers.get("x-powered-by"), "x-powered-by header is exposed");
});

await check("GET /api/health → ok, db:true", async () => {
  const res = await get("/api/health");
  const body = await res.json();
  assert(res.status === 200 && body.status === "ok" && body.db === true, JSON.stringify(body));
});

await check("GET /jury renders the Jury Hub", async () => {
  const html = await (await get("/jury")).text();
  assert(html.includes("Un café, deux sucres, trois erreurs dans les logs"), "logs section missing");
});

await check("jury.* host shows the hub at /", async () => {
  if (!BASE.startsWith("http://localhost")) return; // checked via the real subdomain in production
  const html = await (await get("/", { headers: { host: "jury.spiderverse-ndi.xyz" } })).text();
  assert(html.includes("Espace jury"), "rewrite did not happen");
});

await check("admin pages redirect to the login when logged out", async () => {
  for (const path of ["/admin/logs", "/admin/logs/scenario", "/admin/logs/0123456789abcdef"]) {
    const res = await get(path);
    assert(res.status === 307 || res.status === 303, `${path} → ${res.status}`);
    assert(res.headers.get("location")?.includes("/admin/logs/connexion"), `${path} → ${res.headers.get("location")}`);
  }
});

await check("GET /api/logs is not allowed (POST only)", async () => {
  const res = await get("/api/logs");
  assert(res.status === 405, `status ${res.status}`);
});

await check("POST /api/logs rejects garbage with 400", async () => {
  const res = await get("/api/logs", { method: "POST", body: "nope", headers: { "content-type": "application/json" } });
  assert(res.status === 400, `status ${res.status}`);
});

await check("POST /api/logs stores a valid browser error (204)", async () => {
  const res = await get("/api/logs", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      level: "error",
      component: COMPONENT,
      message: `Erreur de test ${marker}`,
      route: "/smoke",
      sessionId: marker,
      breadcrumbs: [{ at: new Date().toISOString(), type: "click", label: "Bouton de test" }],
    }),
  });
  assert(res.status === 204, `status ${res.status}`);
});

await check("POST /api/logs/demo → 202 (voluntary error, not a 500)", async () => {
  const res = await get("/api/logs/demo", { method: "POST" });
  assert(res.status === 202, `status ${res.status}`);
});

if (PASSWORD) {
  await check("the reported error appears in the dashboard, with its diagnosis page", async () => {
    const cookie = adminCookie();
    const html = await (await get(`/admin/logs?q=${marker}&periode=24h`, { headers: { cookie } })).text();
    assert(html.includes(marker), "marker not found in the dashboard");
    const id = html.match(/\/admin\/logs\/([0-9a-f]{16})/)?.[1];
    assert(id, "no incident link");
    const detail = await (await get(`/admin/logs/${id}`, { headers: { cookie } })).text();
    assert(detail.includes("Bouton de test"), "breadcrumb missing on the diagnosis page");
    assert(detail.includes("Copier pour l’équipe dev"), "hand-off button missing");
  });
} else {
  console.log("  – dashboard check skipped (set ADMIN_PASSWORD to run it)");
}

if (process.env.DATABASE_URL) {
  const { neon } = await import("@neondatabase/serverless");
  const sql = neon(process.env.DATABASE_URL);
  await sql`delete from log_events where component = ${COMPONENT} or (component like 'Démo%' and route like '%/api/logs/demo' and session_id is null)`;
  console.log("\n  (test rows cleaned up)");
}

console.log(failures ? `\n${failures} check(s) failed` : "\nAll smoke checks passed");
process.exit(failures ? 1 : 0);
