import { afterEach, describe, expect, it, vi } from "vitest";
import {
  COUNTED_ROOMS,
  EMPTY,
  levelFor,
  levelLine,
  loadProgress,
  merge,
  parseProgress,
  reconcile,
  saveProgress,
  archivesEntry,
  startingProgress,
  storedProgress,
  withRoom,
} from "./progress";
import { clientLogger } from "@/lib/logger/client";

vi.mock("@/lib/logger/client", () => ({ clientLogger: { exception: vi.fn(), warn: vi.fn() } }));

const CODE = "V-7K4Q-2P9X";
const visitor = (rooms: string[], mvp = false) => ({ code: CODE, rooms, mvp });

describe("the badge's level", () => {
  it("counts ten rooms, from Niveau 1 to Niveau 11", () => {
    expect(COUNTED_ROOMS).toEqual([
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
    ]);
    expect(levelFor([])).toBe(1);
    expect(levelFor(COUNTED_ROOMS)).toBe(11);
  });

  it("counts a room once, and never the rotunda or the reception", () => {
    expect(levelFor(["sante", "sante", "rotonde"])).toBe(2);
    expect(levelFor(["accueil", "rotonde"])).toBe(1);
  });
});

describe("the line that announces a new level", () => {
  it("says the level and the room, with non-breaking spaces", () => {
    expect(levelLine(4, "Salle Santé")).toBe("Niveau 4 · nouvelle salle : Salle Santé");
  });
});

describe("a room entered", () => {
  it("changes nothing for an uncounted room or one already visited", () => {
    expect(withRoom(EMPTY, "accueil")).toBe(EMPTY);
    const once = withRoom(EMPTY, "sante");
    expect(withRoom(once, "sante")).toBe(once);
  });

  it("adds a new counted room, in visit order, keeping the owner and the card", () => {
    expect(withRoom(EMPTY, "sante").rooms).toEqual(["sante"]);
    const p = withRoom({ owner: CODE, rooms: ["archives"], mvp: true }, "espace");
    expect(p).toEqual({ owner: CODE, rooms: ["espace", "archives"], mvp: true });
  });
});

describe("merging two records", () => {
  it("keeps every room of both, in the counted order, and the MVP card if either has it", () => {
    expect(merge({ rooms: ["archives"], mvp: false }, { rooms: ["espace"], mvp: true })).toEqual({
      rooms: ["espace", "archives"],
      mvp: true,
    });
    expect(merge({ rooms: ["sante", "x"], mvp: false }, { rooms: ["sante"], mvp: false })).toEqual({
      rooms: ["sante"],
      mvp: false,
    });
  });
});

describe("reading what the browser kept", () => {
  it("gives an empty record for anything that is not one, and never throws", () => {
    for (const raw of [null, undefined, "x", 42, [], { rooms: "a" }, { rooms: [1, 2] }]) {
      expect(parseProgress(raw)).toEqual(EMPTY);
    }
  });

  it("drops unknown rooms, a card that is not true, and an owner that is not text", () => {
    expect(parseProgress({ owner: CODE, rooms: ["sante", "cave", "espace"], mvp: true })).toEqual({
      owner: CODE,
      rooms: ["espace", "sante"],
      mvp: true,
    });
    expect(parseProgress({ owner: 7, rooms: ["sante"], mvp: "yes" })).toEqual({ owner: null, rooms: ["sante"], mvp: false });
  });
});

describe("when the register answers", () => {
  it("a new badge takes over the guest's progress and sends it once", () => {
    const guest = { owner: null, rooms: ["sante", "espace"], mvp: true };
    expect(reconcile(guest, visitor([]), "new")).toEqual({
      progress: { owner: CODE, rooms: ["espace", "sante"], mvp: true },
      post: { rooms: ["espace", "sante"], mvp: true },
    });
  });

  it("a new badge with nothing done sends nothing", () => {
    expect(reconcile(EMPTY, visitor([]), "new")).toEqual({ progress: { owner: CODE, rooms: [], mvp: false }, post: null });
  });

  it("an existing badge already holding everything the browser has: the register's record, nothing sent", () => {
    const local = { owner: CODE, rooms: ["sante"], mvp: false };
    expect(reconcile(local, visitor(["espace", "sante"], true), "existing")).toEqual({
      progress: { owner: CODE, rooms: ["espace", "sante"], mvp: true },
      post: null,
    });
  });

  it("an existing badge missing a room the browser has (a failed send): both merged and sent again", () => {
    const local = { owner: CODE, rooms: ["sante", "archives"], mvp: true };
    expect(reconcile(local, visitor(["espace"]), "existing")).toEqual({
      progress: { owner: CODE, rooms: ["espace", "sante", "archives"], mvp: true },
      post: { rooms: ["espace", "sante", "archives"], mvp: true },
    });
  });

  it("an existing badge typed on a browser holding a guest's or someone else's progress replaces it, sending nothing", () => {
    for (const owner of [null, "V-2222-2222"]) {
      const local = { owner, rooms: ["sante", "archives"], mvp: true };
      expect(reconcile(local, visitor(["espace"]), "existing")).toEqual({
        progress: { owner: CODE, rooms: ["espace"], mvp: false },
        post: null,
      });
    }
  });
});

describe("review fixes", () => {
  it("a new badge never takes over progress that belongs to another visitor", () => {
    const theirs = { owner: "V-2222-2222", rooms: ["sante"], mvp: true };
    expect(reconcile(theirs, visitor([]), "new")).toEqual({ progress: { owner: CODE, rooms: [], mvp: false }, post: null });
  });

  it("a visitor whose ID this browser kept owns the journal's quiet MVP card, so recognition sends it instead of erasing it", () => {
    const start = startingProgress(null, true, CODE);
    expect(start).toEqual({ owner: CODE, rooms: ["archives"], mvp: true });
    expect(reconcile(start, visitor([]), "existing")).toEqual({
      progress: { owner: CODE, rooms: ["archives"], mvp: true },
      post: { rooms: ["archives"], mvp: true },
    });
  });

  it("a first load with a kept ID starts owned by it, so a room counted before recognition is not lost", () => {
    expect(startingProgress(null, false, CODE)).toEqual({ ...EMPTY, owner: CODE });
  });

  it("entering the archives without the gold card plays the cutscene, even when the journal already holds them", () => {
    expect(archivesEntry({ ...EMPTY }, false)).toBe("mvp");
    expect(archivesEntry({ ...EMPTY }, true)).toBe("mvp");
    expect(archivesEntry({ ...EMPTY, mvp: true }, true)).toBe("line");
    expect(archivesEntry({ ...EMPTY, mvp: true }, false)).toBeNull();
  });
});

describe("the progress a visit starts from", () => {
  it("gives a visitor who reached the archives before levels existed that room and the MVP card, quietly", () => {
    expect(startingProgress(null, true)).toEqual({ owner: null, rooms: ["archives"], mvp: true });
    expect(startingProgress(null, false)).toEqual(EMPTY);
  });

  it("never gives the card from the journal once this browser keeps progress (someone else's badge may be on it)", () => {
    const someoneElse = { owner: CODE, rooms: ["sante"], mvp: false };
    expect(startingProgress(someoneElse, true)).toBe(someoneElse);
    expect(startingProgress(EMPTY, true)).toBe(EMPTY);
  });
});

describe("the browser's copy", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function fakeStorage() {
    const data = new Map<string, string>();
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (k: string) => data.get(k) ?? null,
        setItem: (k: string, v: string) => void data.set(k, v),
        removeItem: (k: string) => void data.delete(k),
      },
    });
    return data;
  }

  it("is saved and read back under musee-progres-v1, and says when nothing was ever kept", () => {
    const data = fakeStorage();
    expect(storedProgress()).toBeNull();
    expect(loadProgress()).toEqual(EMPTY);
    saveProgress({ owner: CODE, rooms: ["sante"], mvp: true });
    expect(JSON.parse(data.get("musee-progres-v1") ?? "null")).toEqual({ owner: CODE, rooms: ["sante"], mvp: true });
    expect(loadProgress()).toEqual({ owner: CODE, rooms: ["sante"], mvp: true });
    saveProgress(EMPTY);
    expect(storedProgress()).toEqual(EMPTY);
  });

  it("reads a broken copy as an empty record", () => {
    const data = fakeStorage();
    data.set("musee-progres-v1", "{not json");
    expect(loadProgress()).toEqual(EMPTY);
    expect(clientLogger.exception).toHaveBeenCalledWith("Musée · Badge visiteur", expect.anything(), expect.anything());
  });
});
