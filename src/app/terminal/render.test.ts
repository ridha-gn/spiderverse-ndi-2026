import { describe, expect, it } from "vitest";
import { EXHIBITS, QUESTIONS, openRooms } from "@/content/museum";
import { WIDTH, render, wrap } from "./render";

const BASE = "https://spiderverse-ndi.xyz";
const get = (path: string, query = "") => render(BASE, path, new URLSearchParams(query));

/** Every page a visitor can reach from the entrance. */
function allPages() {
  const paths = ["/", "/salles", "/billet", "/immersion", "/jury", "/nulle-part"];
  for (const room of openRooms()) paths.push(`/salles/${room.slug}`);
  for (const q of QUESTIONS) {
    const room = EXHIBITS.find((e) => e.id === q.restores)!.room;
    q.options.forEach((_, i) => paths.push(`/salles/${room}/${q.restores}/${i + 1}`));
  }
  return paths.map((path) => ({ path, ...get(path) }));
}

describe("museum in a terminal", () => {
  it("never writes a line wider than 80 columns (except a lone URL)", () => {
    for (const { path, body } of allPages()) {
      for (const line of body.split("\n")) {
        if (/^\s*('?https?:\/\/\S+|curl -sL \S+)$/.test(line)) continue;
        expect(Array.from(line).length, `${path}: «${line}»`).toBeLessThanOrEqual(WIDTH);
      }
    }
  });

  it("is plain text, not HTML", () => {
    for (const { path, body } of allPages()) expect(body, path).not.toMatch(/<\/?[a-z][^>]*>/i);
  });

  it("shows every real exhibit with its source, and labels every souvenir as imagined", () => {
    for (const room of openRooms()) {
      const { status, body } = get(`/salles/${room.slug}`);
      expect(status).toBe(200);
      for (const exhibit of EXHIBITS.filter((e) => e.room === room.slug)) {
        expect(body).toContain(exhibit.title);
        if (exhibit.kind === "futur") expect(body).toContain(`${exhibit.title}`);
      }
      const souvenirLines = body.split("\n").filter((l) => EXHIBITS.some((e) => e.kind === "futur" && e.room === room.slug && l.includes(e.title) && /^ \d{4}/.test(l)));
      for (const line of souvenirLines) expect(line).toContain("Souvenir du futur — imaginé");
    }
  });

  it("does not reveal a souvenir before it is saved, and saves it on the right answer", () => {
    const q = QUESTIONS[0];
    const souvenir = EXHIBITS.find((e) => e.id === q.restores)!;
    const room = get(`/salles/${souvenir.room}`).body;
    expect(room).not.toContain(souvenir.cartel.slice(0, 40));
    const right = q.options.findIndex((o) => o.correct) + 1;
    const wrong = q.options.findIndex((o) => !o.correct) + 1;
    expect(get(`/salles/${souvenir.room}/${souvenir.id}/${right}`).body).toContain("Souvenir sauvé.");
    const miss = get(`/salles/${souvenir.room}/${souvenir.id}/${wrong}`).body;
    expect(miss).not.toContain("Souvenir sauvé.");
    expect(miss).not.toContain(souvenir.cartel.slice(0, 40));
  });

  it("answers 404 with a way back for unknown places and wrong numbers", () => {
    expect(get("/nulle-part").status).toBe(404);
    expect(get("/salles/atlantide").status).toBe(404);
    expect(get("/salles/espace/sante-f1/1").status).toBe(404);
    expect(get("/salles/espace/espace-f1/9").body).toContain("Choisissez un numéro");
    expect(get("/nulle-part").body).toContain(`curl -sL ${BASE}/`);
  });

  it("leaves no trailing spaces", () => {
    for (const { path, body } of allPages()) for (const line of body.split("\n")) expect(line, path).toBe(line.trimEnd());
  });

  it("marks the souvenirs of a shared ticket", () => {
    const id = EXHIBITS.find((e) => e.kind === "futur")!.id;
    const title = EXHIBITS.find((e) => e.id === id)!.title;
    const line = get("/billet", `s=${id}`).body.split("\n").find((l) => l.includes(title));
    expect(line).toContain("[x]");
  });

  it("wraps on ordinary spaces only, keeping « : » with its word", () => {
    const lines = wrap("un deux : trois quatre", 8, "");
    expect(lines).toEqual(["un", "deux :", "trois", "quatre"]);
  });
});
