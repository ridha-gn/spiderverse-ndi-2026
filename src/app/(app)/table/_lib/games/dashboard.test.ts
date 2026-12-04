import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DashboardView } from "../../_components/Dashboard";
import { tableCards, tableRooms } from "../data/deck";
import { initialTable, type Table } from "../store/state";
import { viewOf } from "../store/view";
import { dashboardOf } from "./dashboard";

const deck = tableCards();
const rooms = tableRooms();
const board = (table: Table) => dashboardOf(viewOf(table, deck), deck, rooms);

describe("the progress dashboard", () => {
  it("starts empty and sends the visitor to the wheel", () => {
    const d = board(initialTable());
    expect(d.level.level).toBe(1);
    expect(d.tried).toBe(0);
    expect(d.games).toHaveLength(5);
    expect(d.answers).toEqual({ right: 0, total: 0 });
    expect(d.cards.owned).toBe(0);
    expect(d.cards.total).toBe(deck.length);
    expect(d.arms).toHaveLength(rooms.length * 2);
    for (const arm of d.arms) {
      expect(arm.seen).toBe(0);
      expect(arm.success).toBeCloseTo(0.5);
      expect(arm.mastered).toBe(false);
    }
    expect(d.next.href).toBe("/table");
    expect(d.achievements.every((a) => !a.done)).toBe(true);
  });

  it("counts the games tried from the server's own counters", () => {
    const table = initialTable();
    expect(board({ ...table, stats: { ...table.stats, spins: 2, pokerPlayed: 1 } }).tried).toBe(2);
  });

  it("counts the right answers", () => {
    const history = [true, true, false, true].map((right, i) => ({ id: deck[i].id, arm: `${deck[i].room}:${deck[i].kind}`, bet: 1, guess: deck[i].kind, right, mode: "ia" as const }));
    expect(board({ ...initialTable(), history }).answers).toEqual({ right: 3, total: 4 });
  });

  it("splits the cards by type, adding up to the whole deck", () => {
    const owned = { [deck[0].id]: { copies: 1, legendary: false } };
    const d = board({ ...initialTable(), collection: owned });
    expect(d.cards.owned).toBe(1);
    expect(d.cards.byNature.reduce((sum, n) => sum + n.total, 0)).toBe(deck.length);
    expect(d.cards.byNature.reduce((sum, n) => sum + n.owned, 0)).toBe(1);
  });

  it("recommends the game Nova recommends", () => {
    const history = [0, 1, 2].map((i) => ({ id: deck[i].id, arm: `${deck[i].room}:${deck[i].kind}`, bet: 1, guess: deck[i].kind, right: true, mode: "ia" as const }));
    expect(board({ ...initialTable(), history }).next.href).toBe("/table/poker");
  });

  it("shows « Votre progression », the level, and never NaN", () => {
    const html = renderToStaticMarkup(createElement(DashboardView, { dashboard: board(initialTable()) }));
    expect(html).toContain("Votre progression");
    expect(html).toContain("Niveau 1 · Débutant");
    expect(html).not.toContain("NaN");
    expect(html).not.toMatch(/ [:;!?]/);
  });
});
