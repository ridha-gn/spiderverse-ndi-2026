import { describe, expect, it } from "vitest";
import { GET as adminGET } from "@/app/escape/admin/route";
import { POST as loginPOST } from "@/app/escape/archives-admin/login/route";
import { GET as robotsGET } from "@/app/escape/robots.txt/route";
import { GET as homeGET } from "@/app/escape/route";
import { escapeKey, puzzle } from "@/app/cyber-escape/_lib/server/secrets";
import { COOKIE } from "@/app/cyber-escape/_lib/server/session";
import { GET as photoGET } from "./evidence/photo.png/route";
import { POST as exitPOST } from "./exit/route";
import { POST as sessionPOST, GET as sessionGET } from "./session/route";

const P = puzzle(escapeKey({ NODE_ENV: "test" })!.key);
const SITE = "https://spiderverse-ndi.xyz";
let caller = 0;

type Init = { method?: string; body?: string; headers?: Record<string, string>; cookie?: string; ip?: string };
function request(path: string, { method = "GET", body, headers = {}, cookie, ip }: Init = {}) {
  return new Request(`${SITE}${path}`, {
    method,
    body,
    headers: {
      host: "spiderverse-ndi.xyz",
      "x-forwarded-for": ip ?? `10.9.0.${(caller += 1)}`,
      ...(cookie ? { cookie } : {}),
      ...headers,
    },
  });
}
const json = (value: unknown) => ({ body: JSON.stringify(value), headers: { "content-type": "application/json", origin: SITE, "sec-fetch-site": "same-origin" } });
const cookieOf = (response: Response) => (response.headers.get("set-cookie") ?? "").split(";")[0];

async function started(): Promise<string> {
  const response = await sessionPOST(request("/api/cyber-escape/session", { method: "POST", ...json({ action: "start" }) }), undefined);
  expect(response.status).toBe(200);
  return cookieOf(response);
}

describe("the game's API", () => {
  it("starts a night in a signed, HttpOnly, SameSite=Strict cookie", async () => {
    const response = await sessionPOST(request("/api/cyber-escape/session", { method: "POST", ...json({ action: "start" }) }), undefined);
    const header = response.headers.get("set-cookie") ?? "";
    expect(header).toContain(`${COOKIE}=`);
    expect(header).toContain("HttpOnly");
    expect(header).toContain("SameSite=Strict");
    const view = ((await response.json()) as { view: { started: boolean } }).view;
    expect(view.started).toBe(true);
    const back = await sessionGET(request("/api/cyber-escape/session", { cookie: cookieOf(response) }), undefined);
    expect(((await back.json()) as { view: { started: boolean } }).view.started).toBe(true);
  });

  it("refuses moves from another site, other formats and big bodies", async () => {
    const foreign = await exitPOST(
      request("/api/cyber-escape/exit", { method: "POST", body: '{"code":"1"}', headers: { "content-type": "application/json", origin: "https://evil.example", "sec-fetch-site": "cross-site" } }),
      undefined,
    );
    expect(foreign.status).toBe(403);
    const form = await exitPOST(request("/api/cyber-escape/exit", { method: "POST", body: "code=1", headers: { "content-type": "application/x-www-form-urlencoded", origin: SITE } }), undefined);
    expect(form.status).toBe(415);
    const big = await exitPOST(request("/api/cyber-escape/exit", { method: "POST", ...json({ code: "1".repeat(700) }) }), undefined);
    expect(big.status).toBe(413);
  });

  it("ignores a forged cookie: the night starts over", async () => {
    const forged = `${COOKIE}=${Buffer.from('{"v":2,"stage":{"web":true}}').toString("base64url")}.AAAA`;
    const response = await sessionGET(request("/api/cyber-escape/session", { cookie: forged }), undefined);
    expect(((await response.json()) as { view: { started: boolean } }).view.started).toBe(false);
  });

  it("slows down guessing", async () => {
    const cookie = await started();
    const ip = "10.8.8.8";
    const statuses: number[] = [];
    for (let i = 0; i < 32; i += 1) {
      const response = await exitPOST(request("/api/cyber-escape/exit", { method: "POST", ip, cookie, ...json({ code: "000000" }) }), undefined);
      statuses.push(response.status);
    }
    expect(statuses).toContain(429);
  });

  it("sends the evidence file only once the key is out of the wall", async () => {
    const cookie = await started();
    expect((await photoGET(request("/api/cyber-escape/evidence/photo.png", { cookie }), undefined)).status).toBe(403);
  });
});

describe("the fake portal, real routes isolated from the museum", () => {
  it("hides its clue in the home page's source and lists the folders in robots.txt", async () => {
    const home = await (await homeGET(request("/escape"), undefined)).text();
    expect(home).toMatch(/<!--[^]*robots\.txt[^]*-->/);
    const robots = await (await robotsGET(request("/escape/robots.txt"), undefined)).text();
    expect(robots).toContain("Disallow: /escape/sauvegarde-conservateur/");
    expect(robots).toContain("Disallow: /escape/archives-admin/");
  });

  it("keeps the admin panel behind the login, judged on the server", async () => {
    let cookie = await started();
    const closed = await adminGET(request("/escape/admin", { cookie }), undefined);
    expect(closed.status).toBe(302);
    const form = (user: string, password: string) =>
      request("/escape/archives-admin/login", {
        method: "POST",
        cookie,
        body: new URLSearchParams({ identifiant: user, motdepasse: password }).toString(),
        headers: { "content-type": "application/x-www-form-urlencoded", origin: SITE },
      });
    const wrong = await loginPOST(form(P.curatorLogin, "nope"), undefined);
    expect(wrong.status).toBe(401);
    expect(await wrong.text()).not.toContain(P.curatorPassword);
    cookie = cookieOf(wrong);
    const right = await loginPOST(form(P.curatorLogin, P.curatorPassword), undefined);
    expect(right.status).toBe(303);
    expect(right.headers.get("location")).toBe("/escape/admin");
    const panel = await adminGET(request("/escape/admin", { cookie: cookieOf(right) }), undefined);
    expect(panel.status).toBe(200);
    expect(await panel.text()).toContain(String(P.brick));
  });
});
