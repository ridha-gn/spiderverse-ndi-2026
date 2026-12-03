import { describe, expect, it } from "vitest";
import { LOCK_IDS } from "../../cyber-escape/_lib/mission";
import { CYBER_LOCKS, CYBER_OBJECTS, cyberStates } from "./cyber";

describe("the security room of the 3D visit", () => {
  it("has one object per lock of the Cyber Escape mission, in the same order", () => {
    expect([...CYBER_LOCKS]).toEqual([...LOCK_IDS]);
    for (const lock of CYBER_LOCKS) expect(CYBER_OBJECTS[lock].name.length).toBeGreaterThan(3);
  });

  it("marks the opened locks, the next one, and keeps the later ones shut", () => {
    expect(cyberStates([])).toMatchObject({ web: "next", crypto: "shut", pwn: "shut" });
    expect(cyberStates(["web", "crypto"])).toMatchObject({ web: "open", crypto: "open", traces: "next", reseau: "shut" });
    expect(Object.values(cyberStates([...LOCK_IDS]))).toEqual(Array(6).fill("open"));
  });
});
