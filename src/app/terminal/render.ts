// The museum as plain text, for a terminal (challenge « curl-moi ça »).
//
// Same content and same data as the web pages (src/content/), laid out on 80
// columns. Nothing here is new information: every sentence comes from the
// content files or repeats a sentence of the web pages.
//
// Pure functions, no Next.js and no browser: tested in render.test.ts.

import {
  ROOMS,
  allSouvenirs,
  exhibitsOf,
  findExhibit,
  findRoom,
  nextRoom,
  openRooms,
  questionFor,
  type Exhibit,
} from "@/content/museum";
import { sources, type SourceId } from "@/content/sources";

export const WIDTH = 80;
const INDENT = "  ";

// ---- Layout helpers ------------------------------------------------------

/** Visible length: one column per character (the content has no wide characters; a test checks it). */
const length = (text: string) => Array.from(text).length;

/**
 * Wraps a paragraph to `width` columns. Breaks only on ordinary spaces: the
 * non-breaking spaces before « : ; ! ? » and inside « » keep their words together.
 * A word longer than the line (a URL) stays whole on its own line.
 */
export function wrap(text: string, width = WIDTH - INDENT.length, indent = INDENT): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/ +/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (line && length(next) > width) {
      lines.push(indent + line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(indent + line);
  return lines;
}

const rule = (character = "-") => character.repeat(WIDTH);

/** A title on the left and a note on the right, ending at column 79. */
function spread(left: string, right: string) {
  right = right.trimEnd();
  const gap = WIDTH - 1 - length(left) - length(right);
  return gap >= 2 ? left + " ".repeat(gap) + right : left;
}

function banner(): string[] {
  return [rule("="), spread("  LE MUSÉE QUI S’EFFACE", "2006 → 2046  "), rule("=")];
}

/** A section title: « LES RÉUSSITES », underlined. */
function heading(title: string): string[] {
  return ["", INDENT + title.toUpperCase(), INDENT + "-".repeat(length(title))];
}

function command(base: string, path: string) {
  const url = `${base}${path}`;
  // Quotes keep a « ? » from being read by the shell (zsh stops on it otherwise).
  return `${INDENT}  curl -sL ${url.includes("?") ? `'${url}'` : url}`;
}

function source(id: SourceId, label = "Source") {
  const s = sources[id];
  const lang = s.lang === "en" ? " (en anglais)" : "";
  return [...wrap(`${label} : ${s.title} — ${s.publisher}${lang}`), INDENT + s.url];
}

function footer(base: string): string[] {
  return [
    "",
    rule(),
    ...wrap(`Version terminal du musée. Même contenu, dans un navigateur : ${base}/`),
    ...wrap("Les souvenirs du futur sont imaginés ; les réussites sont réelles et sourcées."),
    rule(),
    "",
  ];
}

const page = (base: string, ...parts: string[][]) => [...banner(), ...parts.flat(), ...footer(base)].join("\n");

// ---- Pieces ----------------------------------------------------------------

function realExhibit(exhibit: Exhibit): string[] {
  return [
    "",
    rule(),
    spread(` ${exhibit.year}  ${exhibit.title}`, "[Fait réel] "),
    rule(),
    ...wrap(exhibit.cartel),
    ...(exhibit.story ? ["", ...wrap(`En savoir plus : ${exhibit.story}`)] : []),
    "",
    ...source(exhibit.source),
  ];
}

const FUTUR_LABEL = "[Souvenir du futur — imaginé] ";

function souvenirCard(exhibit: Exhibit, base: string): string[] {
  const question = questionFor(exhibit.id);
  if (!question) return [];
  return [
    "",
    rule(),
    spread(` ${exhibit.year}  ${exhibit.title}`, FUTUR_LABEL),
    rule(),
    ...wrap("Ce souvenir s’efface… Pour le sauver, répondez à une question sur ce que vous venez de voir dans cette salle."),
    "",
    ...wrap(question.prompt),
    ...question.options.flatMap((option, index) => wrap(`${index + 1}. ${option.label}`, WIDTH - 4, "    ")),
    "",
    ...wrap("Pour répondre (ici, la réponse 1) :"),
    command(base, `/salles/${exhibit.room}/${exhibit.id}/1`),
  ];
}

// ---- Pages -----------------------------------------------------------------

export function homePage(base: string): string {
  const rooms = openRooms();
  return page(
    base,
    [""],
    wrap("Nous revenons d’un bref voyage en 2046. Là-bas, l’humanité a trouvé comment vivre et grandir intelligemment."),
    [""],
    wrap("Mais nos souvenirs du futur s’effacent déjà."),
    [""],
    wrap(
      "Parcourez les réussites de ces vingt dernières années, et aidez-nous à sauver ce que nous avons vu avant qu’il ne soit trop tard.",
    ),
    heading("Les salles"),
    rooms.flatMap((room, index) => [
      "",
      `${INDENT}${index + 1}. ${room.name}  ·  ${exhibitsOf(room.slug, "reel").length} réussites, ${exhibitsOf(room.slug, "futur").length} souvenirs`,
      command(base, `/salles/${room.slug}`).replace(INDENT, INDENT + " "),
    ]),
    heading("Autres commandes"),
    [
      "",
      `${INDENT}Plan du musée`,
      command(base, "/salles"),
      "",
      `${INDENT}Votre billet et toutes les sources`,
      command(base, "/billet"),
      "",
      `${INDENT}La visite immersive en 3D`,
      command(base, "/immersion"),
    ],
  );
}

export function planPage(base: string): string {
  return page(
    base,
    heading("Plan du musée"),
    [""],
    wrap(
      "Visitez les salles dans l’ordre que vous voulez. Dans chaque salle, des réussites bien réelles et des souvenirs du futur à sauver.",
    ),
    ROOMS.flatMap((room) => {
      const reel = exhibitsOf(room.slug, "reel").length;
      const futur = exhibitsOf(room.slug, "futur").length;
      if (reel + futur === 0) return ["", `${INDENT}${room.name}  ·  Bientôt`];
      return ["", `${INDENT}${room.name}  ·  ${reel} réussites, ${futur} souvenirs`, ...wrap(room.intro, WIDTH - 4, "    "), "", command(base, `/salles/${room.slug}`)];
    }),
  );
}

export function roomPage(base: string, slug: string): string | null {
  const room = findRoom(slug);
  if (!room) return null;
  const reels = exhibitsOf(room.slug, "reel");
  const futurs = exhibitsOf(room.slug, "futur");
  if (reels.length + futurs.length === 0) return null;
  const rooms = openRooms();
  const position = rooms.findIndex((r) => r.slug === room.slug) + 1;
  const next = nextRoom(room.slug);

  return page(
    base,
    ["", spread(`${INDENT}${room.name.toUpperCase()}`, `Salle ${position} sur ${rooms.length}  `), ""],
    wrap(room.intro),
    heading("Les réussites"),
    reels.flatMap(realExhibit),
    futurs.length > 0
      ? [
          ...heading("Souvenirs du futur"),
          "",
          ...wrap("Voici ce que nous avons aperçu en 2046. Ces souvenirs sont imaginés, et ils s’effacent : à vous de les sauver."),
          ...futurs.flatMap((exhibit) => souvenirCard(exhibit, base)),
        ]
      : [],
    heading("Et ensuite ?"),
    next ? ["", `${INDENT}Salle suivante : ${next.name}`, command(base, `/salles/${next.slug}`)] : ["", `${INDENT}C’était la dernière salle. Votre billet :`, command(base, "/billet")],
    ["", `${INDENT}Plan du musée`, command(base, "/salles")],
  );
}

/**
 * The answer to a souvenir's question. `answer` is the number typed in the URL (1 = first option).
 * Returns null when the room, the souvenir or the number does not exist.
 */
export function answerPage(base: string, slug: string, id: string, answer: string): string | null {
  const exhibit = findExhibit(id);
  const question = questionFor(id);
  if (!exhibit || exhibit.kind !== "futur" || exhibit.room !== slug || !question) return null;
  const index = /^\d+$/.test(answer) ? Number(answer) - 1 : -1;
  const option = question.options[index];
  const head = ["", rule(), spread(` ${exhibit.year}  ${exhibit.title}`, FUTUR_LABEL), rule(), ""];
  if (!option) {
    return page(base, head, wrap(`Choisissez un numéro entre 1 et ${question.options.length}.`), ["", `${INDENT}Revoir la question`, command(base, `/salles/${slug}`)]);
  }
  if (!option.correct) {
    const about = findExhibit(question.about);
    return page(
      base,
      head,
      wrap(option.feedback),
      [""],
      wrap(`Prenez votre temps, vous pouvez réessayer. La réponse se trouve dans « ${about?.title ?? "cette salle"} » :`),
      [command(base, `/salles/${slug}`)],
    );
  }
  return page(
    base,
    head,
    wrap(`${option.feedback} Souvenir sauvé.`),
    [""],
    wrap(exhibit.cartel),
    [""],
    wrap(question.link),
    [""],
    wrap(`Ce qui existe déjà : ${exhibit.seed ?? ""}`),
    source(exhibit.source, "Source du fait réel"),
    ["", `${INDENT}Ajouter ce souvenir à votre billet`, command(base, `/billet?s=${exhibit.id}`)],
    ["", `${INDENT}Revenir dans la salle`, command(base, `/salles/${slug}`)],
  );
}

/** The ticket. `shared` lists the saved souvenirs, from ?s=id,id (the same link as the web page). */
export function ticketPage(base: string, shared: string[]): string {
  const souvenirs = allSouvenirs();
  const saved = souvenirs.filter((s) => shared.includes(s.id));
  const used = [...new Set<SourceId>(openRooms().flatMap((room) => exhibitsOf(room.slug).map((e) => e.source)))];
  return page(
    base,
    heading("Votre billet"),
    [""],
    wrap(
      saved.length > 0
        ? `${saved.length} souvenir${saved.length > 1 ? "s" : ""} sauvé${saved.length > 1 ? "s" : ""} sur ${souvenirs.length}.`
        : `Aucun souvenir sauvé pour l’instant, sur ${souvenirs.length}. Dans un terminal, chaque souvenir sauvé donne un lien vers ce billet.`,
    ),
    [""],
    souvenirs.map((s) => `${INDENT}${saved.includes(s) ? "[x]" : "[ ]"} ${s.year}  ${s.title}  (${findRoom(s.room)?.name ?? ""})`),
    heading("Toutes les sources de la visite"),
    used.flatMap((id) => {
      const s = sources[id];
      return ["", ...wrap(`${s.title} — ${s.publisher}${s.lang === "en" ? " (en anglais)" : ""}`), INDENT + s.url];
    }),
  );
}

export function immersionPage(base: string): string {
  return page(
    base,
    heading("Visite immersive en 3D"),
    [""],
    wrap(
      "Marchez dans la rotonde, poussez la porte des salles, examinez chaque œuvre de près et sauvez les souvenirs du futur. La 3D a besoin d’un navigateur :",
    ),
    [`${INDENT}${base}/immersion`, ""],
    wrap("Toutes les œuvres de la visite immersive sont aussi dans les salles, ici même :"),
    [command(base, "/salles")],
  );
}

export function juryPage(base: string): string {
  return page(
    base,
    heading("Espace jury"),
    [""],
    wrap("L’espace jury s’affiche dans un navigateur. Le musée, lui, se visite aussi dans ce terminal :"),
    [command(base, "/")],
  );
}

export function notFoundPage(base: string, path: string): string {
  return page(
    base,
    heading("Cette page n’existe pas"),
    [""],
    wrap(`Rien à l’adresse ${path}. L’entrée du musée :`),
    [command(base, "/")],
  );
}

/** Which text page answers a path of the site. `query` holds the URL's search parameters. */
export function render(base: string, path: string, query: URLSearchParams): { status: number; body: string } {
  const parts = path.split("/").filter(Boolean).map(decodeURIComponent);
  const found = (body: string | null) => (body ? { status: 200, body } : { status: 404, body: notFoundPage(base, path) });
  if (parts.length === 0) return found(homePage(base));
  const [first, slug, id, answer] = parts;
  if (first === "salles") {
    if (!slug) return found(planPage(base));
    if (!id) return found(roomPage(base, slug));
    if (!answer) return found(findExhibit(id)?.room === slug ? roomPage(base, slug) : null);
    if (parts.length === 4) return found(answerPage(base, slug, id, answer));
  }
  if (parts.length === 1 && first === "billet") return found(ticketPage(base, (query.get("s") ?? "").split(",")));
  if (parts.length === 1 && first === "immersion") return found(immersionPage(base));
  if (parts.length === 1 && first === "jury") return found(juryPage(base));
  return found(null);
}
