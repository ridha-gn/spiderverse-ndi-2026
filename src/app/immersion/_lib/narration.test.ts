import { describe, expect, it } from "vitest";
import { EXHIBITS, QUESTIONS, openRooms } from "@/content/museum";
import { sources } from "@/content/sources";
import { ROOM_WELCOMES, exhibitNarration, sentences } from "./narration";

const words = (text: string) => text.replace(/\s+/g, " ").trim();

describe("cutting a text into sentences", () => {
  it("keeps every word, in order", () => {
    const text = "Première phrase. Une question ? Oui ! Et la suite…  Fin";
    expect(sentences(text)).toEqual(["Première phrase.", "Une question ?", "Oui !", "Et la suite…", "Fin"]);
  });

  it("keeps a closing quotation mark with its sentence", () => {
    expect(sentences("Elle dit : « C’est fini. » Puis elle sort.")).toEqual(["Elle dit : « C’est fini. »", "Puis elle sort."]);
  });

  it("returns nothing for an empty text", () => {
    expect(sentences("")).toEqual([]);
    expect(sentences(" … ")).toEqual([]);
  });
});

describe("what the voice says of an exhibit", () => {
  it("is exactly the stored content, for every exhibit of the museum", () => {
    expect(EXHIBITS.length).toBeGreaterThan(30);
    for (const exhibit of EXHIBITS) {
      const question = QUESTIONS.find((q) => q.restores === exhibit.id);
      const said = exhibitNarration(exhibit, { saved: true, question });
      const source = sources[exhibit.source];
      const expected =
        exhibit.kind === "reel"
          ? [exhibit.title, `Année ${exhibit.year}.`, "Fait réel.", exhibit.cartel, exhibit.story ?? "", `Source : ${source.publisher}, ${source.title}`]
          : [
              exhibit.title,
              `Année ${exhibit.year}.`,
              "Souvenir du futur, imaginé.",
              exhibit.cartel,
              question?.link ?? "",
              exhibit.seed ? `Ce qui existe déjà : ${exhibit.seed}` : "",
              `Source du fait réel : ${source.publisher}, ${source.title}`,
            ];
      // Same words in the same order: only a final dot may be added after a title or a source.
      const strip = (text: string) => words(text).replace(/[.]/g, "");
      expect(strip(said.join(" ")), exhibit.id).toBe(strip(expected.filter(Boolean).join(" ")));
      expect(said.every((sentence) => sentence.length > 0), exhibit.id).toBe(true);
    }
  });

  it("always says whether it is real or imagined, right after the year", () => {
    for (const exhibit of EXHIBITS) {
      const said = exhibitNarration(exhibit, { saved: true });
      expect(said[1]).toBe(`Année ${exhibit.year}.`);
      expect(said[2]).toBe(exhibit.kind === "reel" ? "Fait réel." : "Souvenir du futur, imaginé.");
    }
  });

  it("does not read a souvenir that is still fading", () => {
    const futur = EXHIBITS.find((exhibit) => exhibit.kind === "futur")!;
    const said = exhibitNarration(futur, { saved: false }).join(" ");
    expect(said).toContain("Souvenir du futur, imaginé.");
    expect(said).toContain("Ce souvenir s’efface.");
    expect(said).not.toContain(futur.cartel.slice(0, 30));
  });
});

describe("room welcomes", () => {
  it("exist for every open room, name it, and are short", () => {
    for (const room of openRooms()) {
      const welcome = ROOM_WELCOMES[room.slug];
      expect(welcome, room.slug).toBeDefined();
      expect(welcome).toContain(`Bienvenue dans la ${room.name}.`);
      expect(sentences(welcome)).toHaveLength(2);
    }
  });
});
