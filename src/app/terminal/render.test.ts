import { describe, expect, it } from "vitest";
import { EXHIBITS, QUESTIONS, allSouvenirs, openRooms } from "@/content/museum";
import { ROOM_ART, bigTitle } from "./art";
import { WIDTH, fade, render, wrap } from "./render";

const BASE = "https://spiderverse-ndi.xyz";
const get = (path: string, query = "") => render(BASE, path, new URLSearchParams(query));
const souvenir = (id: string) => EXHIBITS.find((e) => e.id === id)!;

/** Every page a visitor can reach, without and with saved souvenirs. */
function allPages() {
  const paths = ["/", "/salles", "/billet", "/immersion", "/jury", "/nulle-part"];
  for (const room of openRooms()) paths.push(`/salles/${room.slug}`);
  for (const e of EXHIBITS) paths.push(`/salles/${e.room}/${e.id}`);
  for (const q of QUESTIONS) {
    const room = souvenir(q.restores).room;
    q.options.forEach((_, i) => paths.push(`/salles/${room}/${q.restores}/${i + 1}`));
  }
  const all = allSouvenirs().map((s) => s.id).join(",");
  return ["", `s=${all}`].flatMap((query) => paths.map((path) => ({ path: `${path}?${query}`, ...get(path, query) })));
}

describe("museum in a terminal", () => {
  it("never writes a line wider than 80 columns (except a lone URL or command)", () => {
    for (const { path, body } of allPages()) {
      for (const line of body.split("\n")) {
        if (/^\s*(https?:\/\/\S+|curl -sL ("[^"]+"|\S+))$/.test(line)) continue;
        expect(Array.from(line).length, `${path}: «${line}»`).toBeLessThanOrEqual(WIDTH);
      }
    }
  });

  it("is plain text, not HTML, with no trailing spaces", () => {
    for (const { path, body } of allPages()) {
      expect(body, path).not.toMatch(/<\/?[a-z][^>]*>/i);
      for (const line of body.split("\n")) expect(line, path).toBe(line.trimEnd());
    }
  });

  it("closes every frame it opens, at exactly 80 columns", () => {
    for (const { path, body } of allPages()) {
      const framed = body.split("\n").filter((l) => /^[┌│└]/.test(l));
      for (const line of framed) expect(Array.from(line).length, `${path}: «${line}»`).toBe(WIDTH);
      expect(framed.filter((l) => l.startsWith("┌")).length, path).toBe(framed.filter((l) => l.startsWith("└")).length);
    }
  });

  it("lists every real exhibit in its room, with its full text and source on its own page", () => {
    for (const room of openRooms()) {
      const { status, body } = get(`/salles/${room.slug}`);
      expect(status).toBe(200);
      for (const exhibit of EXHIBITS.filter((e) => e.room === room.slug && e.kind === "reel")) {
        expect(body).toContain(exhibit.title);
        expect(body).toContain(`/salles/${room.slug}/${exhibit.id}`);
        const full = get(`/salles/${room.slug}/${exhibit.id}`).body;
        expect(full).toContain("[Fait réel]");
        expect(full).toContain("Source [1]");
        expect(full).toContain("[1] ");
      }
    }
  });

  it("labels every souvenir as imagined, faded or saved", () => {
    for (const room of openRooms()) {
      const futurs = EXHIBITS.filter((e) => e.room === room.slug && e.kind === "futur").length;
      for (const query of ["", `s=${allSouvenirs().map((s) => s.id).join(",")}`]) {
        const labels = get(`/salles/${room.slug}`, query).body.split("Souvenir du futur — imaginé").length - 1;
        expect(labels).toBeGreaterThanOrEqual(futurs);
      }
    }
  });

  it("fades a souvenir until it is saved, then restores it", () => {
    const q = QUESTIONS[0];
    const s = souvenir(q.restores);
    const room = get(`/salles/${s.room}`).body;
    expect(room).not.toContain(s.title);
    expect(room).toContain(fade(s.title));
    expect(room).not.toContain(s.cartel.slice(0, 40));

    const right = q.options.findIndex((o) => o.correct) + 1;
    const wrong = q.options.findIndex((o) => !o.correct) + 1;
    const saved = get(`/salles/${s.room}/${s.id}/${right}`).body;
    expect(saved).toContain("Souvenir sauvé.");
    expect(saved).toContain(s.cartel.slice(0, 40));
    const miss = get(`/salles/${s.room}/${s.id}/${wrong}`).body;
    expect(miss).not.toContain("Souvenir sauvé.");
    expect(miss).not.toContain(s.cartel.slice(0, 40));

    const after = get(`/salles/${s.room}`, `s=${s.id}`).body;
    expect(after).toContain(s.title);
    expect(after).toContain(s.cartel.slice(0, 40));
  });

  it("carries saved souvenirs from one command to the next", () => {
    const q = QUESTIONS[0];
    const s = souvenir(q.restores);
    const right = q.options.findIndex((o) => o.correct) + 1;
    const body = get(`/salles/${s.room}/${s.id}/${right}`).body;
    expect(body).toContain(`curl -sL "${BASE}/billet?s=${s.id}"`);
    expect(body).toMatch(new RegExp(`Souvenirs sauvés █+░* 1/${allSouvenirs().length}`));
  });

  it("ignores unknown or repeated souvenirs in the address", () => {
    const id = allSouvenirs()[0].id;
    const body = get("/billet", `s=${id},${id},pirate,<script>`).body;
    expect(body).toContain(`1/${allSouvenirs().length}`);
    expect(body).not.toContain("pirate");
    expect(body.split("\n").filter((l) => l.includes("[x]"))).toHaveLength(1);
  });

  it("answers 404 with a way back for unknown places and wrong numbers", () => {
    expect(get("/nulle-part").status).toBe(404);
    expect(get("/salles/atlantide").status).toBe(404);
    expect(get("/salles/espace/sante-f1/1").status).toBe(404);
    expect(get("/salles/espace/sante-01").status).toBe(404);
    expect(get("/salles/espace/espace-f1/1/2").status).toBe(404);
    expect(get("/salles/espace/espace-f1/9").body).toContain("Choisissez un numéro");
    expect(get("/nulle-part").body).toContain(`curl -sL ${BASE}/`);
  });

  it("fades the same way every time and keeps the first letter", () => {
    const title = souvenir(allSouvenirs()[0].id).title;
    expect(fade(title)).toBe(fade(title));
    expect(fade(title)[0]).toBe(title[0]);
    expect(fade(title)).toContain("_");
  });

  it("draws the title and every room within the width", () => {
    for (const line of bigTitle("2006 → 2046")) expect(Array.from(line).length).toBeLessThanOrEqual(WIDTH - 2);
    for (const room of openRooms()) {
      expect(ROOM_ART[room.slug], room.slug).toBeDefined();
      for (const line of ROOM_ART[room.slug]) expect(Array.from(line).length).toBeLessThanOrEqual(20);
    }
  });

  it("wraps on ordinary spaces only, keeping « : » with its word", () => {
    const lines = wrap("un deux : trois quatre", 8, "");
    expect(lines).toEqual(["un", "deux :", "trois", "quatre"]);
  });
});
