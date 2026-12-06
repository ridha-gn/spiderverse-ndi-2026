import { describe, expect, it } from "vitest";
import { GALLERY_ROOMS, roomSize } from "./gallery-plan";
import { FLOOR_SWITCH, FLOORS, UPPER_INTROS, floorOf, pickableOn, upperRoomCentre } from "./miniature-floors";
import { MINI_SCALE, PORTAL, R } from "./plan";

describe("the two floors of the miniature museum", () => {
  it("puts the five rooms downstairs and the three games' rooms upstairs", () => {
    for (const slug of ["espace", "sante", "planete", "numerique", "societe"]) expect(floorOf(slug)).toBe("bas");
    for (const room of GALLERY_ROOMS) expect(floorOf(room.slug)).toBe("haut");
  });

  it("names both floors in French for the switch", () => {
    expect(FLOORS.bas.label).toBe("Rez-de-chaussée");
    expect(FLOORS.haut.label).toBe("Galerie haute");
  });

  it("lets only the rooms of the floor shown be pointed at, and the lever always", () => {
    expect(pickableOn("sante", "bas")).toBe(true);
    expect(pickableOn("sante", "haut")).toBe(false);
    expect(pickableOn("galerie-mur", "haut")).toBe(true);
    expect(pickableOn("galerie-mur", "bas")).toBe(false);
    expect(pickableOn(FLOOR_SWITCH, "bas")).toBe(true);
    expect(pickableOn(FLOOR_SWITCH, "haut")).toBe(true);
  });

  it("places each upstairs room behind its door on the balcony, and inside the tray", () => {
    for (const room of GALLERY_ROOMS) {
      const { x, z } = upperRoomCentre(room.slug);
      const distance = Math.hypot(x, z);
      expect(distance).toBeGreaterThan(R);
      expect(Math.atan2(z, x)).toBeCloseTo(Math.atan2(Math.sin(room.angle), Math.cos(room.angle)), 6);
      const { w, d } = roomSize(room.slug);
      // The far corners stay on the tray.
      expect(Math.hypot(distance + d / 2, w / 2) * MINI_SCALE).toBeLessThan(PORTAL.ring - 0.07);
    }
  });

  it("has a short French introduction for each upstairs room, with a non-breaking space before its colons", () => {
    for (const room of GALLERY_ROOMS) {
      const intro = UPPER_INTROS[room.slug];
      expect(intro.length).toBeGreaterThan(40);
      expect(intro).not.toMatch(/ [:;!?]/);
    }
  });
});
