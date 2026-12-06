// The badge's level: every counted room the visitor enters for the first time raises it by one, and the
// first entry into the Archives Oubliées (the end of the UV maze) turns the badge into the gold MVP card.
//
// Kept in the browser for everyone (localStorage, `musee-progres-v1`) and, for a visitor with a personal
// badge, in the register too (src/app/api/visiteurs/progres/), so it follows their visitor ID. The rules
// below are plain functions, shared by the page and the server.

import { clientLogger } from "@/lib/logger/client";

/** The rooms that raise the level, in visit order. The rotunda and the reception do not count. */
export const COUNTED_ROOMS: readonly string[] = [
  "espace",
  "sante",
  "planete",
  "numerique",
  "societe",
  "galerie-archives",
  "galerie-table",
  "galerie-mur",
  "couloir-garde",
  "archives",
];

/** What the visitor has done; `owner` is the visitor ID it belongs to (null: a guest's). */
export type Progress = { owner: string | null; rooms: string[]; mvp: boolean };
export type Earned = { rooms: string[]; mvp: boolean };

export const EMPTY: Progress = Object.freeze({ owner: null, rooms: [], mvp: false }) as Progress;

const counted = (rooms: readonly unknown[]): string[] => COUNTED_ROOMS.filter((id) => rooms.includes(id));

/** Niveau 1 with no room, plus one per distinct counted room: up to Niveau 11. */
export function levelFor(rooms: readonly string[]): number {
  return 1 + counted(rooms).length;
}

/** What the visitor is told when a new room raises their level: « Niveau 4 · nouvelle salle : Salle Santé ». */
export function levelLine(level: number, roomName: string): string {
  return `Niveau ${level} · nouvelle salle : ${roomName}`;
}

/** The progress with this room entered: the same object when the room does not count or is already known. */
export function withRoom(progress: Progress, id: string): Progress {
  if (!COUNTED_ROOMS.includes(id) || progress.rooms.includes(id)) return progress;
  return { ...progress, rooms: counted([...progress.rooms, id]) };
}

/** Everything both records hold: a room is never lost, the MVP card never taken back. */
export function merge(a: Earned, b: Earned): Earned {
  return { rooms: counted([...a.rooms, ...b.rooms]), mvp: a.mvp || b.mvp };
}

/** What the browser kept, made safe: unknown rooms and bad shapes are dropped. Never throws. */
export function parseProgress(raw: unknown): Progress {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return EMPTY;
  const { owner, rooms, mvp } = raw as Record<string, unknown>;
  if (!Array.isArray(rooms)) return EMPTY;
  return { owner: typeof owner === "string" ? owner : null, rooms: counted(rooms), mvp: mvp === true };
}

/**
 * The register has answered for this visitor: what the browser keeps now, and what to send to the register.
 * - "new" (a badge just created): the guest's progress is taken over and sent once.
 * - "existing" (typed, or recognised on this device): progress already owned by this visitor is merged with
 *   theirs, and sent again if the register lacked part of it (an earlier failed send); anyone else's (a
 *   guest's, or another visitor's on a shared computer) is replaced by the register's, and nothing is sent.
 */
export function reconcile(
  local: Progress,
  visitor: { code: string } & Earned,
  how: "new" | "existing",
): { progress: Progress; post: Earned | null } {
  // A new badge takes over a guest's progress only, never another visitor's.
  const owned = (how === "new" && local.owner === null) || local.owner === visitor.code;
  if (!owned) {
    const theirs = merge(visitor, EMPTY);
    return { progress: { owner: visitor.code, ...theirs }, post: null };
  }
  const both = merge(local, visitor);
  const lacking = local.rooms.some((id) => !visitor.rooms.includes(id)) || (local.mvp && !visitor.mvp);
  return { progress: { owner: visitor.code, ...both }, post: lacking ? both : null };
}

const KEY = "musee-progres-v1";
const COMPONENT = "Musée · Badge visiteur";

/**
 * The progress a visit starts from. A browser that has never kept any (`stored` null) but whose quest journal
 * holds the archives belongs to a visitor who got there before levels existed: that room and the MVP card,
 * quietly. Only then: once progress is kept, the journal (one per browser) must not give the card to whoever's
 * badge comes next on a shared computer.
 */
export function startingProgress(stored: Progress | null, archivesInJournal: boolean, savedCode: string | null = null): Progress {
  if (stored) return stored;
  // Owned by the visitor ID this browser kept, if any: recognition then sends it rather than replacing it.
  const start = savedCode ? { ...EMPTY, owner: savedCode } : EMPTY;
  return archivesInJournal ? { ...withRoom(start, "archives"), mvp: true } : start;
}

/**
 * The visitor walks into the Archives Oubliées: "mvp" when their badge is not gold yet (the cutscene plays,
 * whatever the quest journal says: on a shared computer it may hold someone else's visit), "line" for the
 * first entry of a badge already gold, null otherwise.
 */
export function archivesEntry(progress: Progress, firstInJournal: boolean): "mvp" | "line" | null {
  if (!progress.mvp) return "mvp";
  return firstInJournal ? "line" : null;
}

/** What this browser keeps, null if it has never kept anything (an unreadable copy counts as an empty one). */
export function storedProgress(): Progress | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw === null ? null : parseProgress(JSON.parse(raw));
  } catch (error) {
    clientLogger.exception(COMPONENT, error, { step: "lecture de la progression du badge" });
    return EMPTY;
  }
}

export function loadProgress(): Progress {
  return storedProgress() ?? EMPTY;
}

export function saveProgress(progress: Progress): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(progress));
  } catch (error) {
    clientLogger.exception(COMPONENT, error, { step: "écriture de la progression du badge" });
  }
}
