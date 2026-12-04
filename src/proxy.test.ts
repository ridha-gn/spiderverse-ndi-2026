import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { proxy } from "./proxy";
import { SUBDOMAINS, subdomainOf } from "./lib/subdomains";

const CURL = { "user-agent": "curl/8.5.0", accept: "*/*" };
const BROWSER = { "user-agent": "Mozilla/5.0 Chrome/130", accept: "text/html" };

/** Where the proxy sends a request: the rewritten path, a redirect, or « next » (the page as asked). */
function route(host: string, path: string, headers: Record<string, string>) {
  const response = proxy(new NextRequest(`https://${host}${path}`, { headers: { ...headers, host } }));
  const rewrite = response.headers.get("x-middleware-rewrite");
  if (rewrite) return new URL(rewrite).pathname;
  const location = response.headers.get("location");
  if (location) return `redirect ${new URL(location).pathname}${new URL(location).hash}`;
  return "next";
}

describe("one subdomain per challenge", () => {
  it("keeps the main domain as the museum, text for curl", () => {
    expect(route("spiderverse-ndi.xyz", "/", BROWSER)).toBe("next");
    expect(route("spiderverse-ndi.xyz", "/", CURL)).toBe("/terminal");
    expect(route("spiderverse-ndi.xyz", "/salles/espace", CURL)).toBe("/terminal/salles/espace");
    expect(route("spiderverse-ndi.xyz", "/salles/espace/espace-f1/1", BROWSER)).toBe("redirect /salles/espace#espace-f1");
  });

  it("serves « curl-moi ça » at curl-moi-ca.", () => {
    expect(route("curl-moi-ca.spiderverse-ndi.xyz", "/", CURL)).toBe("/terminal");
    expect(route("curl-moi-ca.spiderverse-ndi.xyz", "/salles", CURL)).toBe("/terminal/salles");
    expect(route("curl-moi-ca.spiderverse-ndi.xyz", "/", BROWSER)).toBe("next");
  });

  it("serves the logs challenge's entry page at un-cafe-deux-sucres.", () => {
    expect(route("un-cafe-deux-sucres.spiderverse-ndi.xyz", "/", BROWSER)).toBe("/un-cafe-deux-sucres");
    expect(route("un-cafe-deux-sucres.spiderverse-ndi.xyz", "/", CURL)).toBe("/un-cafe-deux-sucres");
    expect(route("un-cafe-deux-sucres.spiderverse-ndi.xyz", "/salles", BROWSER)).toBe("next");
  });

  it("serves the Cyber Escape challenge's entry page at cyber-escape.", () => {
    expect(route("cyber-escape.spiderverse-ndi.xyz", "/", BROWSER)).toBe("/cyber-escape");
    expect(route("cyber-escape.spiderverse-ndi.xyz", "/", CURL)).toBe("/cyber-escape");
  });

  it("gives the Cyber Escape game short addresses on its own subdomain only", () => {
    const game = "cyber-escape.spiderverse-ndi.xyz";
    expect(route(game, "/mission", BROWSER)).toBe("/cyber-escape/mission");
    expect(route(game, "/securite", BROWSER)).toBe("/cyber-escape/securite");
    expect(route(game, "/mission", CURL)).toBe("/cyber-escape/mission");
    // The long addresses, used by links inside the app, send to the short ones there.
    expect(route(game, "/cyber-escape/mission", BROWSER)).toBe("redirect /mission");
    expect(route(game, "/cyber-escape/securite", BROWSER)).toBe("redirect /securite");
    expect(route(game, "/cyber-escape", BROWSER)).toBe("redirect /");
    // Anything else on the subdomain is still the same app.
    expect(route(game, "/salles", BROWSER)).toBe("next");
    expect(route(game, "/missions", BROWSER)).toBe("next");
    // The main domain and the other challenges keep their addresses.
    expect(route("spiderverse-ndi.xyz", "/cyber-escape/mission", BROWSER)).toBe("next");
    expect(route("spiderverse-ndi.xyz", "/mission", BROWSER)).toBe("next");
    expect(route("un-cafe-deux-sucres.spiderverse-ndi.xyz", "/un-cafe-deux-sucres", BROWSER)).toBe("next");
    expect(route("jury.spiderverse-ndi.xyz", "/mission", BROWSER)).toBe("next");
  });

  it("keeps the query of an address it shortens", () => {
    const response = proxy(
      new NextRequest("https://cyber-escape.spiderverse-ndi.xyz/cyber-escape/mission?from=museum", {
        headers: { ...BROWSER, host: "cyber-escape.spiderverse-ndi.xyz" },
      }),
    );
    expect(new URL(response.headers.get("location")!).search).toBe("?from=museum");
    expect(response.status).toBe(307); // not permanent: easy to change later
  });

  it("keeps the Jury Hub at jury.", () => {
    expect(route("jury.spiderverse-ndi.xyz", "/", BROWSER)).toBe("/jury");
    expect(route("jury.spiderverse-ndi.xyz", "/", CURL)).toBe("/terminal/jury");
  });

  it("serves the casino at all-in., each game at a short address", () => {
    const casino = "all-in.spiderverse-ndi.xyz";
    expect(route(casino, "/", BROWSER)).toBe("/table");
    for (const game of ["poker", "des", "roulette", "jackpot", "collection", "progression"]) {
      expect(route(casino, `/${game}`, BROWSER)).toBe(`/table/${game}`);
      expect(route(casino, `/table/${game}`, BROWSER)).toBe(`redirect /${game}`);
    }
    expect(route(casino, "/table", BROWSER)).toBe("redirect /");
    expect(route(casino, "/salles", BROWSER)).toBe("next");
    // The main domain keeps the long addresses.
    expect(route("spiderverse-ndi.xyz", "/table/poker", BROWSER)).toBe("next");
    expect(route("spiderverse-ndi.xyz", "/poker", BROWSER)).toBe("next");
  });

  it("serves Le Mur de l’Oubli at casse-site.", () => {
    expect(route("casse-site.spiderverse-ndi.xyz", "/", BROWSER)).toBe("/mur");
    expect(route("casse-site.spiderverse-ndi.xyz", "/mur", BROWSER)).toBe("next");
    expect(route("casse-site.spiderverse-ndi.xyz", "/salles", BROWSER)).toBe("next");
  });

  it("serves the audience statistics at conforme., the legal pages at their usual addresses", () => {
    expect(route("conforme.spiderverse-ndi.xyz", "/", BROWSER)).toBe("/statistiques");
    expect(route("conforme.spiderverse-ndi.xyz", "/statistiques", BROWSER)).toBe("next");
    expect(route("conforme.spiderverse-ndi.xyz", "/mentions-legales", BROWSER)).toBe("next");
    expect(route("conforme.spiderverse-ndi.xyz", "/confidentialite", BROWSER)).toBe("next");
  });

  it("only knows its own subdomains", () => {
    expect(subdomainOf("www.spiderverse-ndi.xyz")).toBeNull();
    expect(subdomainOf("constructor.spiderverse-ndi.xyz")).toBeNull();
    expect(subdomainOf(null)).toBeNull();
    expect(subdomainOf("JURY.spiderverse-ndi.xyz")).toBe(SUBDOMAINS.jury);
    for (const name of Object.keys(SUBDOMAINS)) expect(name).toMatch(/^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/);
  });
});
