import { describe, expect, it } from "vitest";
import { tableKeyOwner } from "./table-mode";

describe("table mode", () => {
  it("leaves every key to the page at a table, except E and Échap", () => {
    expect(tableKeyOwner("KeyE", "des")).toBe("visit");
    expect(tableKeyOwner("Escape", "des")).toBe("visit");
    expect(tableKeyOwner("ArrowLeft", "des")).toBe("page");
    expect(tableKeyOwner("KeyW", "des")).toBe("page");
    expect(tableKeyOwner("KeyW", null)).toBe("visit");
    expect(tableKeyOwner("Escape", "roulette")).toBe("visit");
    expect(tableKeyOwner("Digit3", "roulette")).toBe("page");
    expect(tableKeyOwner("Enter", "roulette")).toBe("page");
  });
});
