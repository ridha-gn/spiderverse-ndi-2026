import { describe, expect, it } from "vitest";
import { CASE, applyCompletion, columns, commonPrefix, deleteWordBefore, numbered, readSaved, searchHistory, tilde } from "./shell";

describe("the terminal's memory", () => {
  it("reads the current shape, the old bare array, and nothing usable", () => {
    const saved = readSaved(JSON.stringify({ lines: [{ kind: "in", text: "ls", cwd: "/mnt" }], past: ["ls"], cwd: "/mnt", intro: true }));
    expect(saved).toEqual({ lines: [{ kind: "in", text: "ls", cwd: "/mnt" }], past: ["ls"], cwd: "/mnt", intro: true });
    const old = readSaved(JSON.stringify([{ kind: "out", text: "bonjour" }, { kind: "bad", text: 1 }]));
    expect(old.lines).toEqual([{ kind: "out", text: "bonjour" }]);
    expect(old.cwd).toBe(CASE);
    expect(old.intro).toBe(true);
    expect(readSaved("{broken")).toEqual({ lines: [], past: [], cwd: CASE, intro: false });
    expect(readSaved(JSON.stringify({ cwd: "relative/path", past: [1, "pwd"] }))).toMatchObject({ cwd: CASE, past: ["pwd"] });
    expect(readSaved(null).intro).toBe(false);
  });
});

describe("the shell's small text operations", () => {
  it("shows the home folder as ~", () => {
    expect(tilde("/home/archiviste")).toBe("~");
    expect(tilde(CASE)).toBe("~/cas-0417");
    expect(tilde("/mnt/usb")).toBe("/mnt/usb");
    expect(tilde("/home/archiviste2")).toBe("/home/archiviste2");
  });

  it("completes one candidate, extends a shared prefix, and lists the rest", () => {
    expect(applyCompletion("cat /mnt/u", ["/mnt/usb/"])).toEqual({ before: "cat /mnt/usb/", list: null });
    expect(applyCompletion("exif", ["exiftool"])).toEqual({ before: "exiftool ", list: null });
    expect(applyCompletion("ex", ["exiftool", "exit"])).toEqual({ before: "exi", list: null });
    expect(applyCompletion("exi", ["exiftool", "exit"])).toEqual({ before: "exi", list: ["exiftool", "exit"] });
    expect(applyCompletion("ls /mnt/usb/", ["/mnt/usb/LISEZMOI.txt", "/mnt/usb/photo.png"]).list).toEqual(["LISEZMOI.txt", "photo.png"]);
    expect(applyCompletion("ls x", [])).toEqual({ before: "ls x", list: null });
    expect(commonPrefix([])).toBe("");
  });

  it("lays names out in columns", () => {
    expect(columns(["a", "bb", "ccc"], 10)).toBe("a    bb\nccc");
    expect(columns([], 40)).toBe("");
  });

  it("deletes the word before the caret (Ctrl+W)", () => {
    expect(deleteWordBefore("cat /mnt/usb/photo.png", 22)).toEqual({ text: "cat ", caret: 4 });
    expect(deleteWordBefore("ls -la  ", 8)).toEqual({ text: "ls ", caret: 3 });
    expect(deleteWordBefore("", 0)).toEqual({ text: "", caret: 0 });
  });

  it("searches the history backwards (Ctrl+R)", () => {
    const past = ["lsblk", "ls /mnt/usb", "exiftool photo.png", "ls -la"];
    expect(searchHistory(past, "ls")).toBe(3);
    expect(searchHistory(past, "ls", 3)).toBe(1);
    expect(searchHistory(past, "zzz")).toBe(-1);
    expect(searchHistory(past, "")).toBe(-1);
    expect(numbered(["pwd"])).toBe("    1  pwd");
  });
});
