import { describe, expect, it } from "vitest";
import { isRight, normalise } from "./answers";
import { cleanPath, visit } from "./intranet";
import { PORTAL_HOST as HOST } from "./mission";

describe("the pretend maintenance portal", () => {
  it("understands what a player types in the address bar", () => {
    expect(cleanPath("robots.txt")).toBe("/robots.txt");
    expect(cleanPath("  /Sauvegarde ")).toBe("/sauvegarde/");
    expect(cleanPath(`https://${HOST}/sauvegarde/notes-stagiaire.txt?x=1#bas`)).toBe("/sauvegarde/notes-stagiaire.txt");
    expect(cleanPath("")).toBe("/");
  });

  it("always answers, with a 404 page for anything else", () => {
    expect(visit("/").kind).toBe("login");
    expect(visit("/journal").status).toBe(403);
    for (const odd of ["/../../etc/passwd", "/constructor", "/__proto__", "/%00", "x".repeat(5000)]) {
      expect(visit(odd).status).toBe(404);
    }
  });

  it("can be solved by following its own clues", () => {
    // 1. The source of the login page gives the login and points to robots.txt.
    const home = visit("/");
    if (home.kind !== "login") throw new Error("the home page should be the login page");
    const login = /identifiant : (\S+)/.exec(home.source)?.[1];
    expect(home.source).toContain("robots");
    // 2. robots.txt names the folder.
    const robots = visit("/robots.txt");
    if (robots.kind !== "text") throw new Error("robots.txt should be text");
    const folder = /Disallow: (\/sauvegarde\/)/.exec(robots.body)?.[1];
    // 3. The folder lists the notes, and the notes give the password.
    const index = visit(folder!);
    if (index.kind !== "index") throw new Error("the folder should be a listing");
    const notes = visit(index.entries.find((entry) => entry.name.startsWith("notes"))!.path);
    if (notes.kind !== "text") throw new Error("the notes should be text");
    const password = /mot de passe = (\S+)/.exec(notes.body)?.[1];
    expect(isRight("web", `${login}:${password}`)).toBe(true);
  });
});

describe("checking answers", () => {
  it("forgives capitals and spaces, nothing else", () => {
    expect(normalise("  Marie : Mot-De-Passe ")).toBe("marie:mot-de-passe");
    expect(isRight("web", "admin:admin")).toBe(false);
    expect(isRight("web", "")).toBe(false);
  });

  it("opens nothing with an empty or oversized answer", () => {
    for (const lock of ["web", "crypto", "traces", "reseau", "reverse", "pwn"] as const) {
      expect(isRight(lock, "")).toBe(false);
      expect(isRight(lock, "a".repeat(81))).toBe(false);
    }
  });
});
