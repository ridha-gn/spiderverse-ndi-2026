import { describe, expect, it } from "vitest";
import { EXHIBITS, openRooms } from "@/content/museum";
import { GET } from "./route";

const call = (query = "") => GET(new Request(`https://spiderverse-ndi.xyz/api/expositions${query}`), undefined);

describe("API /expositions", () => {
  it("lists every open room", async () => {
    const response = await call();
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.salles.map((s: { salle: string }) => s.salle)).toEqual(openRooms().map((r) => r.slug));
  });

  it("gives a room's real exhibits with their source, and never reveals a souvenir", async () => {
    const body = await (await call("?salle=espace")).json();
    for (const oeuvre of body.oeuvres) {
      const exhibit = EXHIBITS.find((e) => e.id === oeuvre.id)!;
      if (exhibit.kind === "reel") expect(oeuvre.source.url).toMatch(/^https:\/\//);
      else {
        expect(oeuvre.type).toBe("Souvenir du futur — imaginé");
        expect(JSON.stringify(oeuvre)).not.toContain(exhibit.cartel.slice(0, 30));
      }
    }
  });

  it("answers 404 for an unknown room", async () => {
    expect((await call("?salle=atlantide")).status).toBe(404);
  });
});
