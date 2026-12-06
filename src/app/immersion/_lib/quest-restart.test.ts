import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QUEST_RESTARTED, isQuestSubject, restartQuest, type QuestRestartPage } from "./quest-restart";
import { addQuestStep, hasQuestStep, resetQuest } from "../../(app)/_lib/quest-store";

/** A browser's localStorage, in memory. */
function fakeStorage() {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, String(value)),
    removeItem: (key: string) => void data.delete(key),
  };
}

function fakePage() {
  const calls: string[] = [];
  const page: QuestRestartPage = {
    endInspect: () => calls.push("endInspect"),
    closeQuestPanels: () => calls.push("closeQuestPanels"),
    say: (line) => calls.push(`say:${line}`),
  };
  return { calls, page };
}

describe("« Recommencer la quête »", () => {
  let storage: ReturnType<typeof fakeStorage>;

  beforeEach(() => {
    storage = fakeStorage();
    vi.stubGlobal("window", { localStorage: storage, addEventListener: () => {}, removeEventListener: () => {} });
  });
  afterEach(() => {
    resetQuest();
    vi.unstubAllGlobals();
  });

  it("forgets every step of the quest, the open door and the archives included", () => {
    for (const step of ["paper", "clue", "pin", "case", "card", "uvnote", "stairs", "door", "archives", "memory"] as const) addQuestStep(step);
    expect(hasQuestStep("door")).toBe(true);
    restartQuest(null, fakePage().page);
    expect(JSON.parse(storage.getItem("musee-quete-v1")!)).toEqual([]);
    expect(hasQuestStep("door")).toBe(false);
    expect(hasQuestStep("stairs")).toBe(false);
    expect(hasQuestStep("paper")).toBe(false);
  });

  it("keeps the badge, the visitor ID, the settings, the welcome, the souvenirs and the badge levels", () => {
    const kept: Record<string, string> = {
      "musee-visiteur-v1": "V-ABCD-1234",
      "musee-3d-reglages-v1": JSON.stringify({ muted: true }),
      "musee-3d-accueil-v1": "1",
      "musee-souvenirs-v1": JSON.stringify(["s1"]),
      "musee-progres-v1": JSON.stringify({ mvp: true }),
    };
    for (const [key, value] of Object.entries(kept)) storage.setItem(key, value);
    addQuestStep("door");
    restartQuest(null, fakePage().page);
    for (const [key, value] of Object.entries(kept)) expect(storage.getItem(key)).toBe(value);
  });

  it("puts down an object of the quest being examined, closes the quest's panels, then says it is done", () => {
    const { calls, page } = fakePage();
    restartQuest("quest:keypad", page);
    expect(calls).toEqual(["endInspect", "closeQuestPanels", `say:${QUEST_RESTARTED}`]);
  });

  it("leaves an exhibit being examined alone", () => {
    const { calls, page } = fakePage();
    restartQuest("exhibit:telescope-james-webb", page);
    expect(calls).not.toContain("endInspect");
    restartQuest(null, page);
    expect(calls).not.toContain("endInspect");
  });

  it("closes the panels before forgetting, so nothing reads a step that is gone", () => {
    const order: string[] = [];
    restartQuest(null, { endInspect: () => {}, closeQuestPanels: () => order.push("close"), say: () => order.push("say") }, () => order.push("forget"));
    expect(order).toEqual(["close", "forget", "say"]);
  });

  it("knows the quest's subjects by their id", () => {
    expect(isQuestSubject("quest:core")).toBe(true);
    expect(isQuestSubject("quest:microscope")).toBe(true);
    expect(isQuestSubject("cyber:terminal")).toBe(false);
    expect(isQuestSubject(null)).toBe(false);
  });

  it("writes French with a non-breaking space before the colon", () => {
    expect(QUEST_RESTARTED).toContain("zéro :");
  });
});
