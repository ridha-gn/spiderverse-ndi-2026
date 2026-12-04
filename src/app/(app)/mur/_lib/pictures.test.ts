import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { EXHIBITS, openRooms } from "@/content/museum";
import { ExhibitIcon } from "../../_components/ExhibitIcon";
import { CAPTURED, PICTURE_DIR, REAL_PHOTOS, pictureKind, pictureSvg, pictureUrl } from "./pictures";

// The drawn pictures are files in public/mur-photos, generated from the exhibits' drawings. When a drawing
// changes, this test fails: run `MUR_PICTURES=write npx vitest run pictures` to write them again.
const WRITE = process.env.MUR_PICTURES === "write";
const PUBLIC = join(process.cwd(), "public");
const ON_WALL = EXHIBITS.filter((e) => openRooms().some((r) => r.slug === e.room));
const credits = readFileSync(join(process.cwd(), "CREDITS.md"), "utf8");

function drawnPicture(icon: (typeof EXHIBITS)[number]["icon"], kind: "reel" | "futur"): string {
  const svg = renderToStaticMarkup(createElement(ExhibitIcon, { name: icon }));
  const inner = svg.replace(/^<svg[^>]*>/, "").replace(/<\/svg>$/, "");
  return pictureSvg(inner, kind);
}

describe("the pictures of the memories", () => {
  it("gives every brick of the wall a picture file that exists", () => {
    for (const e of ON_WALL) {
      const url = pictureUrl(e.id);
      expect(existsSync(join(PUBLIC, url)), `${e.id}: ${url}`).toBe(true);
    }
  });

  it("draws the exhibits that have no photo nor capture from their own drawing, kept up to date", () => {
    if (WRITE) mkdirSync(join(PUBLIC, PICTURE_DIR), { recursive: true });
    for (const e of ON_WALL.filter((x) => pictureKind(x.id) === "dessin")) {
      const file = join(PUBLIC, pictureUrl(e.id));
      const expected = drawnPicture(e.icon, e.kind);
      if (WRITE) writeFileSync(file, expected);
      expect(readFileSync(file, "utf8"), `${e.id} is out of date`).toBe(expected);
      expect(expected).not.toContain("currentColor");
    }
  });

  it("uses captures only for exhibits that have a 3D model, and credits the photos and captures", () => {
    for (const id of CAPTURED) {
      expect(ON_WALL.some((e) => e.id === id), id).toBe(true);
      expect(existsSync(join(PUBLIC, "models", id, "LICENSE.txt")), id).toBe(true);
    }
    expect(credits).toContain("public/mur-photos/");
    for (const url of Object.values(REAL_PHOTOS)) expect(credits).toContain(url.replace("/models/", ""));
  });

  it("keeps the pictures small", () => {
    for (const e of ON_WALL) {
      const file = join(PUBLIC, pictureUrl(e.id));
      if (existsSync(file) && pictureKind(e.id) !== "photo") expect(readFileSync(file).length, e.id).toBeLessThan(40_000);
    }
  });
});
