import { afterEach, describe, expect, it } from "vitest";
import { LOCKERS, LOCKER_CARDS, closeLockers, lockerCard, lockerCell, lockerVersion, openLocker, openedLockers } from "./lockers";
import { WALL, BRICKS } from "./server/secrets";

describe("the archive lockers of the north wall", () => {
  afterEach(() => closeLockers());

  it("are as many as the numbers the server checks, in rows of eight", () => {
    expect(LOCKERS).toBe(BRICKS);
    expect(lockerCell(1)).toEqual({ row: 0, column: 0 });
    expect(lockerCell(8)).toEqual({ row: 0, column: WALL.columns - 1 });
    expect(lockerCell(9)).toEqual({ row: 1, column: 0 });
    expect(lockerCell(LOCKERS)).toEqual({ row: WALL.rows - 1, column: WALL.columns - 1 });
  });

  it("each hold a file card", () => {
    for (let n = 1; n <= LOCKERS; n += 1) {
      const card = lockerCard(n);
      expect(card.title.length, String(n)).toBeGreaterThan(5);
      expect(card.text.length, String(n)).toBeGreaterThan(40);
    }
  });

  it("write French with a non-breaking space before : ; ! ? and never give a code-like value", () => {
    for (const card of LOCKER_CARDS) {
      expect(`${card.title} ${card.text}`, card.title).not.toMatch(/ [:;!?»]|« /);
      expect(card.text, card.title).not.toMatch(/\d{6}|SK-[0-9A-F]|203\.0\.113|casier n/i);
    }
  });

  it("label the imagined future as imagined", () => {
    for (const card of LOCKER_CARDS) if (/2046/.test(card.title)) expect(card.text).toContain("Souvenir du futur — imaginé");
  });

  it("remember which were opened, once each, until a new game", () => {
    const before = lockerVersion();
    openLocker(3);
    openLocker(3);
    openLocker(30);
    openLocker(0);
    expect(openedLockers()).toEqual([3]);
    expect(lockerVersion()).toBe(before + 1);
    closeLockers();
    expect(openedLockers()).toEqual([]);
  });
});
