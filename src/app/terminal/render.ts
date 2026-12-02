// The museum as plain text, for a terminal (challenge « curl-moi ça »).
//
// Same content and same data as the web pages (src/content/), laid out on 80
// columns. Nothing here is new information: every sentence comes from the
// content files or repeats a sentence of the web pages.
//
// A terminal keeps no memory between two commands, so the souvenirs saved so
// far travel in the address (?s=id,id — the same format as the web ticket).
// Every command the page suggests carries them on.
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
import { ROOM_ART, bigTitle, noise } from "./art";

export const WIDTH = 80;
const INDENT = "  ";
/** Text width inside a frame: « │ » + space on each side. */
const INSIDE = WIDTH - 4;

// ---- Layout helpers ------------------------------------------------------

/** Visible length: one column per character (the content has no wide characters; a test checks it). */
const length = (text: string) => Array.from(text).length;
const pad = (text: string, width: number) => text + " ".repeat(Math.max(0, width - length(text)));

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

const rule = (character = "─") => character.repeat(WIDTH);

/** A title on the left and a note on the right, over `width` columns; the note goes below if it does not fit. */
function spread(left: string, right: string, width = WIDTH - 1): string[] {
  const gap = width - length(left) - length(right);
  return gap >= 2 ? [left + " ".repeat(gap) + right] : [left, " ".repeat(Math.max(0, width - length(right))) + right];
}

/** Lines in a frame of box-drawing characters, 80 columns wide. */
function frame(lines: string[]): string[] {
  return [
    `┌${"─".repeat(WIDTH - 2)}┐`,
    ...lines.map((line) => `│ ${pad(line, INSIDE)} │`),
    `└${"─".repeat(WIDTH - 2)}┘`,
  ];
}
const inside = (text: string, indent = "") => wrap(text, INSIDE - length(indent), indent);

/** Two columns: a drawing on the left, text on the right. */
function beside(left: string[], right: string[], leftWidth: number): string[] {
  return Array.from({ length: Math.max(left.length, right.length) }, (_, i) =>
    (pad(INDENT + (left[i] ?? ""), leftWidth) + (right[i] ?? "")).trimEnd(),
  );
}

/** A section title: « LES RÉUSSITES », underlined. */
function heading(title: string): string[] {
  return ["", INDENT + title.toUpperCase(), INDENT + "─".repeat(length(title))];
}

// ---- The visit: address and saved souvenirs --------------------------------

export type Visit = { base: string; saved: string[] };

/** Reads the saved souvenirs from ?s=, keeping only real ones, once each, in museum order. */
export function visitFrom(base: string, query: URLSearchParams): Visit {
  const asked = (query.get("s") ?? "").split(",");
  return { base, saved: allSouvenirs().map((s) => s.id).filter((id) => asked.includes(id)) };
}

function address(visit: Visit, path: string): string {
  const url = `${visit.base}${path}`;
  return visit.saved.length > 0 ? `${url}?s=${visit.saved.join(",")}` : url;
}

/** A command to type. Double quotes keep a « ? » away from the shell, in bash, zsh, PowerShell and cmd. */
function command(visit: Visit, path: string): string {
  const url = address(visit, path);
  return `${INDENT}  curl -sL ${url.includes("?") ? `"${url}"` : url}`;
}

/** « Plan du musée » + its command. */
const go = (visit: Visit, label: string, path: string) => ["", ...wrap(label), command(visit, path)];

const BAR = 10;
export function progress(visit: Visit): string {
  const total = allSouvenirs().length;
  const done = visit.saved.length;
  const filled = total === 0 ? 0 : Math.round((done / total) * BAR);
  return `Souvenirs sauvés ${"█".repeat(filled)}${"░".repeat(BAR - filled)} ${done}/${total}`;
}

// ---- Fading -----------------------------------------------------------------

const seedOf = (text: string) => Array.from(text).reduce((sum, c) => sum + c.charCodeAt(0), 0);

/** A title fading away: some letters are gone. The first letter stays, so it can still be recognised. */
export function fade(text: string): string {
  const seed = seedOf(text);
  const faded = Array.from(text).map((c, i) => (i > 0 && /\p{L}/u.test(c) && noise(i, seed) < 0.3 ? "_" : c));
  return `${faded.join("")} ░▒░`;
}

// ---- Sources, numbered per page --------------------------------------------

/** Sources are cited « [1] » in the text and listed with their full address at the bottom of the page. */
class Citations {
  private ids: SourceId[] = [];

  ref(id: SourceId): string {
    if (!this.ids.includes(id)) this.ids.push(id);
    return `[${this.ids.indexOf(id) + 1}]`;
  }

  lines(title = "Sources"): string[] {
    if (this.ids.length === 0) return [];
    return [
      ...heading(title),
      ...this.ids.flatMap((id, i) => {
        const s = sources[id];
        const lang = s.lang === "en" ? " (en anglais)" : "";
        return ["", ...wrap(`[${i + 1}] ${s.title} — ${s.publisher}${lang}`, WIDTH - 6, INDENT), `${INDENT}    ${s.url}`];
      }),
    ];
  }
}

// ---- Page frame -------------------------------------------------------------

function header(visit: Visit): string[] {
  return [rule("═"), ...spread("  LE MUSÉE QUI S’EFFACE  ·  2006 → 2046", progress(visit)), rule("═")];
}

function footer(visit: Visit): string[] {
  return [
    "",
    rule(),
    ...wrap(`Version terminal du musée. Même contenu, dans un navigateur : ${visit.base}/`),
    ...wrap("Les souvenirs du futur sont imaginés ; les réussites sont réelles et sourcées."),
    ...(visit.saved.length > 0 ? wrap("Vos souvenirs sauvés voyagent dans l’adresse (?s=…) : gardez-la pour reprendre.") : []),
    rule(),
    "",
  ];
}

const page = (visit: Visit, ...parts: string[][]) => [...header(visit), ...parts.flat(), ...footer(visit)].join("\n");

// ---- Pieces ----------------------------------------------------------------

const FUTUR_LABEL = "[Souvenir du futur — imaginé]";
const REAL_LABEL = "[Fait réel]";

const titleLine = (exhibit: Exhibit, title: string, label: string) => spread(`${exhibit.year}  ${title}`, label, INSIDE);

/** A souvenir in its frame: faded with its question, or restored once saved. */
function souvenirFrame(visit: Visit, exhibit: Exhibit, citations: Citations): string[] {
  const question = questionFor(exhibit.id);
  if (!question) return [];
  if (visit.saved.includes(exhibit.id)) {
    return frame([
      ...titleLine(exhibit, exhibit.title, FUTUR_LABEL),
      "",
      ...inside(exhibit.cartel),
      "",
      ...inside(`Ce qui existe déjà : ${exhibit.seed ?? ""} ${citations.ref(exhibit.source)}`),
      "",
      "Souvenir sauvé.",
    ]);
  }
  return [
    ...frame([
      ...titleLine(exhibit, fade(exhibit.title), FUTUR_LABEL),
      "",
      ...inside("Ce souvenir s’efface… Pour le sauver, répondez à cette question :"),
      "",
      ...inside(question.prompt),
      ...question.options.flatMap((option, index) => inside(`${index + 1}. ${option.label}`, "   ")),
    ]),
    ...wrap("Pour répondre, lancez la commande de votre choix :"),
    ...question.options.map((_, index) => command(visit, `/salles/${exhibit.room}/${exhibit.id}/${index + 1}`)),
  ];
}

// ---- Pages -----------------------------------------------------------------

export function homePage(visit: Visit): string {
  const rooms = openRooms();
  return [
    "",
    ...bigTitle("2006 → 2046").map((line) => (INDENT + line).trimEnd()),
    "",
    rule("═"),
    "",
    ...wrap("Nous revenons d’un bref voyage en 2046. Là-bas, l’humanité a trouvé comment vivre et grandir intelligemment."),
    "",
    ...wrap("Mais nos souvenirs du futur s’effacent déjà."),
    "",
    ...wrap(
      "Parcourez les réussites de ces vingt dernières années, et aidez-nous à sauver ce que nous avons vu avant qu’il ne soit trop tard.",
    ),
    "",
    INDENT + progress(visit),
    ...heading("Les salles"),
    ...rooms.flatMap((room, index) => {
      const futurs = exhibitsOf(room.slug, "futur");
      const saved = futurs.filter((e) => visit.saved.includes(e.id)).length;
      return [
        "",
        `${INDENT}${index + 1}. ${room.name}  ·  ${exhibitsOf(room.slug, "reel").length} réussites, ${saved}/${futurs.length} souvenirs sauvés`,
        command(visit, `/salles/${room.slug}`),
      ];
    }),
    ...heading("Autres commandes"),
    ...go(visit, "Plan du musée", "/salles"),
    ...go(visit, "Votre billet et toutes les sources", "/billet"),
    ...go(visit, "La visite immersive en 3D", "/immersion"),
    ...footer(visit),
  ].join("\n");
}

export function planPage(visit: Visit): string {
  return page(
    visit,
    heading("Plan du musée"),
    [""],
    wrap(
      "Visitez les salles dans l’ordre que vous voulez. Dans chaque salle, des réussites bien réelles et des souvenirs du futur à sauver.",
    ),
    ROOMS.flatMap((room) => {
      const reel = exhibitsOf(room.slug, "reel").length;
      const futurs = exhibitsOf(room.slug, "futur");
      if (reel + futurs.length === 0) return ["", `${INDENT}${room.name}  ·  Bientôt`];
      const saved = futurs.filter((e) => visit.saved.includes(e.id)).length;
      return [
        "",
        `${INDENT}${room.name}  ·  ${reel} réussites, ${saved}/${futurs.length} souvenirs sauvés`,
        ...wrap(room.intro, WIDTH - 4, "    "),
        command(visit, `/salles/${room.slug}`),
      ];
    }),
  );
}

const ART_COLUMN = 22;

export function roomPage(visit: Visit, slug: string): string | null {
  const room = findRoom(slug);
  if (!room) return null;
  const reels = exhibitsOf(room.slug, "reel");
  const futurs = exhibitsOf(room.slug, "futur");
  if (reels.length + futurs.length === 0) return null;
  const rooms = openRooms();
  const position = rooms.findIndex((r) => r.slug === room.slug) + 1;
  const next = nextRoom(room.slug);
  const citations = new Citations();

  return page(
    visit,
    [""],
    beside(
      ROOM_ART[room.slug] ?? [],
      [room.name.toUpperCase(), `Salle ${position} sur ${rooms.length}`, "", ...wrap(room.intro, WIDTH - ART_COLUMN - 1, "")],
      ART_COLUMN,
    ),
    heading("Les réussites"),
    reels.flatMap((exhibit, index) => [
      "",
      ...spread(`${INDENT}${index + 1}. ${exhibit.year}  ${exhibit.title}`, REAL_LABEL),
      command(visit, `/salles/${room.slug}/${exhibit.id}`),
    ]),
    futurs.length > 0
      ? [
          ...heading("Souvenirs du futur"),
          "",
          ...wrap("Voici ce que nous avons aperçu en 2046. Ces souvenirs sont imaginés, et ils s’effacent : à vous de les sauver."),
          ...futurs.flatMap((exhibit) => ["", ...souvenirFrame(visit, exhibit, citations)]),
        ]
      : [],
    heading("Et ensuite ?"),
    next ? go(visit, `Salle suivante : ${next.name}`, `/salles/${next.slug}`) : go(visit, "C’était la dernière salle. Votre billet :", "/billet"),
    go(visit, "Plan du musée", "/salles"),
    citations.lines(),
  );
}

/** One exhibit in full: a real success with its source, or one souvenir and its question. */
export function exhibitPage(visit: Visit, slug: string, id: string): string | null {
  const exhibit = findExhibit(id);
  if (!exhibit || exhibit.room !== slug) return null;
  const room = findRoom(slug);
  const citations = new Citations();
  const back = go(visit, `Revenir dans la ${room?.name ?? "salle"}`, `/salles/${slug}`);

  if (exhibit.kind === "futur") return page(visit, [""], souvenirFrame(visit, exhibit, citations), back, citations.lines());

  const reels = exhibitsOf(exhibit.room, "reel");
  const following = reels[reels.indexOf(exhibit) + 1];
  return page(
    visit,
    [""],
    frame([
      ...titleLine(exhibit, exhibit.title, REAL_LABEL),
      "",
      ...inside(exhibit.cartel),
      ...(exhibit.story ? ["", ...inside(`En savoir plus : ${exhibit.story}`)] : []),
      "",
      `Source ${citations.ref(exhibit.source)}`,
    ]),
    following ? go(visit, `Réussite suivante : ${following.title}`, `/salles/${slug}/${following.id}`) : [],
    back,
    citations.lines(),
  );
}

/**
 * The answer to a souvenir's question. `answer` is the number typed in the URL (1 = first option).
 * Returns null when the room, the souvenir or the number does not exist.
 */
export function answerPage(visit: Visit, slug: string, id: string, answer: string): string | null {
  const exhibit = findExhibit(id);
  const question = questionFor(id);
  if (!exhibit || exhibit.kind !== "futur" || exhibit.room !== slug || !question) return null;
  const index = /^\d+$/.test(answer) ? Number(answer) - 1 : -1;
  const option = question.options[index];
  const citations = new Citations();

  if (!option) {
    return page(
      visit,
      [""],
      frame([...titleLine(exhibit, fade(exhibit.title), FUTUR_LABEL), "", ...inside(`Choisissez un numéro entre 1 et ${question.options.length}.`)]),
      go(visit, "Revoir la question", `/salles/${slug}/${id}`),
    );
  }

  if (!option.correct) {
    const about = findExhibit(question.about);
    return page(
      visit,
      [""],
      frame([
        ...titleLine(exhibit, fade(exhibit.title), FUTUR_LABEL),
        "",
        ...inside(option.feedback),
        "",
        ...inside("Prenez votre temps, vous pouvez réessayer."),
      ]),
      about ? go(visit, `La réponse se trouve dans « ${about.title} » :`, `/salles/${slug}/${about.id}`) : [],
      go(visit, "Revoir la question", `/salles/${slug}/${id}`),
    );
  }

  // Saved: from now on, every command carries this souvenir too.
  const after = visitFrom(visit.base, new URLSearchParams({ s: [...visit.saved, id].join(",") }));
  return page(
    after,
    [
      "",
      `${INDENT}${exhibit.year}  ${fade(exhibit.title)}`,
      `${INDENT}  ↓`,
      `${INDENT}${exhibit.year}  ${exhibit.title}`,
      "",
    ],
    frame([
      ...titleLine(exhibit, exhibit.title, FUTUR_LABEL),
      "",
      ...inside(`${option.feedback} Souvenir sauvé.`),
      "",
      ...inside(exhibit.cartel),
      "",
      ...inside(question.link),
      "",
      ...inside(`Ce qui existe déjà : ${exhibit.seed ?? ""}`),
      "",
      `Source du fait réel ${citations.ref(exhibit.source)}`,
    ]),
    go(after, "Revenir dans la salle", `/salles/${slug}`),
    go(after, "Votre billet", "/billet"),
    citations.lines(),
  );
}

/** The ticket. The saved souvenirs come from ?s=id,id (the same link as the web page). */
export function ticketPage(visit: Visit): string {
  const souvenirs = allSouvenirs();
  const done = visit.saved.length;
  const citations = new Citations();
  for (const room of openRooms()) for (const e of exhibitsOf(room.slug)) citations.ref(e.source);
  return page(
    visit,
    heading("Votre billet"),
    [""],
    wrap(
      done > 0
        ? `${done} souvenir${done > 1 ? "s" : ""} sauvé${done > 1 ? "s" : ""} sur ${souvenirs.length}.`
        : `Aucun souvenir sauvé pour l’instant, sur ${souvenirs.length}. Chaque bonne réponse en sauve un.`,
    ),
    [""],
    souvenirs.map((s) => {
      const saved = visit.saved.includes(s.id);
      return `${INDENT}${saved ? "[x]" : "[ ]"} ${s.year}  ${saved ? s.title : fade(s.title)}`;
    }),
    go(visit, "Le plan du musée", "/salles"),
    citations.lines("Toutes les sources de la visite"),
  );
}

export function immersionPage(visit: Visit): string {
  return page(
    visit,
    heading("Visite immersive en 3D"),
    [""],
    wrap(
      "Marchez dans la rotonde, poussez la porte des salles, examinez chaque œuvre de près et sauvez les souvenirs du futur. La 3D a besoin d’un navigateur :",
    ),
    [`${INDENT}  ${visit.base}/immersion`, ""],
    wrap("Toutes les œuvres de la visite immersive sont aussi dans les salles, ici même :"),
    [command(visit, "/salles")],
  );
}

export function juryPage(visit: Visit): string {
  return page(
    visit,
    heading("Espace jury"),
    [""],
    wrap("L’espace jury s’affiche dans un navigateur. Le musée, lui, se visite aussi dans ce terminal :"),
    [command(visit, "/")],
  );
}

export function notFoundPage(visit: Visit, path: string): string {
  return page(visit, heading("Cette page n’existe pas"), [""], wrap(`Rien à l’adresse ${path}. L’entrée du musée :`), [command(visit, "/")]);
}

/** Which text page answers a path of the site. `query` holds the URL's search parameters. */
export function render(base: string, path: string, query: URLSearchParams): { status: number; body: string } {
  const visit = visitFrom(base, query);
  const parts = path.split("/").filter(Boolean).map(decodeURIComponent);
  const found = (body: string | null) => (body ? { status: 200, body } : { status: 404, body: notFoundPage(visit, path) });
  if (parts.length === 0) return found(homePage(visit));
  const [first, slug, id, answer] = parts;
  if (first === "salles" && parts.length <= 4) {
    if (!slug) return found(planPage(visit));
    if (!id) return found(roomPage(visit, slug));
    if (!answer) return found(exhibitPage(visit, slug, id));
    return found(answerPage(visit, slug, id, answer));
  }
  if (parts.length === 1 && first === "billet") return found(ticketPage(visit));
  if (parts.length === 1 && first === "immersion") return found(immersionPage(visit));
  if (parts.length === 1 && first === "jury") return found(juryPage(visit));
  return found(null);
}
