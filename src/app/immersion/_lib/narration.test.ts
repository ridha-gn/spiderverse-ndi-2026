import { describe, expect, it } from "vitest";
import { EXHIBITS, QUESTIONS, openRooms } from "@/content/museum";
import { sources } from "@/content/sources";
import { CHECK_IN_LINES, HOST_LINES, ROOM_WELCOMES, checkInLine, exhibitNarration, hostLine, sentences } from "./narration";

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

describe("what the receptionist says", () => {
  it("is the welcome asked for, word for word, in French with « vous »", () => {
    const flat = (text: string) => text.replace(/ /g, " ");
    expect(Object.values(HOST_LINES).map(flat)).toEqual([
      "Bonjour et bienvenue au musée ! Nous sommes ravis de vous accueillir.",
      "Pour commencer votre visite, pourriez-vous me présenter votre badge, s’il vous plaît ?",
      "Parfait, votre badge est reconnu !",
      "Vous pouvez maintenant passer votre badge autour de votre cou.",
      "Votre visite peut commencer. Je vous souhaite une excellente découverte !",
    ]);
    for (const text of Object.values(HOST_LINES)) expect(text).not.toMatch(/(tu|ton|ta|tes|toi)/i);
  });

  it("puts a non-breaking space before ! and ?, and never asks for anything personal", () => {
    for (const text of Object.values(HOST_LINES)) {
      expect(text).not.toMatch(/[^ ][!?]/);
      expect(text).not.toMatch(/nom|adresse|identité|date de naissance|courriel|téléphone/i);
    }
  });

  it("gives the narrator each line cut into its sentences", () => {
    expect(hostLine("welcome")).toEqual({
      id: "accueil:welcome",
      kind: "reception",
      sentences: ["Bonjour et bienvenue au musée !", "Nous sommes ravis de vous accueillir."],
    });
    expect(hostLine("farewell").sentences).toHaveLength(2);
  });
});

describe("what the receptionist says at the check-in", () => {
  const flat = (text: string) => text.replace(/ /g, " ");

  it("is the dialogue of the design, word for word, in French with « vous »", () => {
    expect(Object.fromEntries(Object.entries(CHECK_IN_LINES).map(([key, text]) => [key, flat(text)]))).toEqual({
      first: "Est-ce votre première visite ?",
      askName: "Avec plaisir ! Comment souhaitez-vous que l’on vous appelle ?",
      created: "Enchantée ! Voici votre badge personnel.",
      keepCode: "Gardez bien votre numéro de visiteur : il vous servira à revenir.",
      askCode: "Bien sûr. Quel est votre numéro de visiteur ?",
      found: "Je vous ai retrouvé dans notre registre !",
      welcomeBack: "Quel plaisir de vous revoir !",
      notFound: "Je ne trouve pas ce numéro. Voulez-vous réessayer ?",
      guest: "Notre registre ne répond pas pour le moment. Je vous prête un badge visiteur pour aujourd’hui.",
    });
    for (const text of Object.values(CHECK_IN_LINES)) expect(text).not.toMatch(/(tu|ton|ta|tes|toi)/i);
  });

  it("puts a non-breaking space before ! ? : and asks for nothing but how to call the visitor", () => {
    for (const text of Object.values(CHECK_IN_LINES)) {
      expect(text).not.toMatch(/[^ ][!?:;]/);
      expect(text).not.toMatch(/nom|adresse|identité|date de naissance|courriel|téléphone/i);
    }
  });

  it("gives the narrator each line cut into its sentences, as one of the receptionist's", () => {
    expect(checkInLine("askCode")).toEqual({
      id: "accueil:askCode",
      kind: "reception",
      sentences: ["Bien sûr.", "Quel est votre numéro de visiteur ?"],
    });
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
