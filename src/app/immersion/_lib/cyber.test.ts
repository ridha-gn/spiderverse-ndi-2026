import { describe, expect, it } from "vitest";
import { EMPTY_VIEW, EQUIPMENT_IDS } from "../../cyber-escape/_lib/game";
import { CYBER_OBJECTS, CYBER_ORDER, cyberSolved, cyberStates } from "./cyber";

describe("the security room of the 3D visit", () => {
  it("has one object per equipment of the Cyber Escape game, in the same order", () => {
    expect([...CYBER_ORDER]).toEqual([...EQUIPMENT_IDS]);
    for (const id of CYBER_ORDER) expect(CYBER_OBJECTS[id].name.length).toBeGreaterThan(3);
  });

  it("marks the done objects, the next one, and keeps the later ones shut", () => {
    expect(cyberStates([])).toMatchObject({ web: "next", wall: "shut", door: "shut" });
    expect(cyberStates(["web", "wall"])).toMatchObject({ web: "open", wall: "open", forensics: "next", network: "shut" });
    expect(Object.values(cyberStates([...EQUIPMENT_IDS]))).toEqual(Array(5).fill("open"));
  });

  it("reads what is done from the server's stage", () => {
    expect(cyberSolved(EMPTY_VIEW.stage)).toEqual([]);
    expect(cyberSolved({ web: true, gate: true, forensics: false, network: false, exit: false })).toEqual(["web", "wall"]);
  });
});
