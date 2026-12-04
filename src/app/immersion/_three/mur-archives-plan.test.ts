import { describe, expect, it } from "vitest";
import { ARCHIVE_SPAN, CABINET, PLAQUE_SPAN, cabinetCollider, cabinetSpots, drawerY, facingOf, openDrawerCentre } from "./mur-archives-plan";
import { GALLERY, roomSize } from "./gallery-plan";
import { PLAYER_RADIUS } from "./plan";
import { SCREEN, STAND } from "./mur-3d";
import { CONSOLE as AT, PLANE_Z } from "./mur-hall-plan";

const MUR = roomSize("galerie-mur");
const ROOMS = ["espace", "sante", "planete", "numerique", "societe"].map((room) => ({ room, name: `Salle ${room}` }));
const spots = cabinetSpots(ROOMS);
/** Where the player stands to play (mur-3d.ts: in front of the screen's plane). */
const STAND_Z = PLANE_Z + STAND;
/** The room's console (mur-hall-plan.ts) and the plaque by the door (gallery-rooms.ts). */
const CONSOLE = { x0: AT.x - 0.8, x1: AT.x + 0.8, z0: AT.z - 0.5, z1: AT.z + 0.5 };
const PLAQUE = { z: -1.9, half: 0.75 };

describe("the archive cabinets of the Mur de l’Oubli", () => {
  it("gives every room of the museum its cabinet, in the museum's order", () => {
    expect(spots.map((s) => s.room)).toEqual(ROOMS.map((r) => r.room));
    expect(spots.map((s) => s.name)).toEqual(ROOMS.map((r) => r.name));
    // The first rooms on the left, from the door; the others on the right.
    expect(spots.slice(0, 3).every((s) => s.side === 1)).toBe(true);
    expect(spots.slice(3).every((s) => s.side === -1)).toBe(true);
    expect(spots[0].z).toBeGreaterThan(spots[1].z);
  });

  it("stands them against the side walls, inside the room", () => {
    for (const s of spots) {
      const c = cabinetCollider(s);
      expect(Math.abs(s.side === 1 ? c.x0 + MUR.w / 2 : c.x1 - MUR.w / 2)).toBeLessThan(1e-9);
      expect(c.z1).toBeLessThanOrEqual(ARCHIVE_SPAN.near + 1e-9);
      expect(c.z0).toBeGreaterThanOrEqual(ARCHIVE_SPAN.far - 1e-9);
    }
  });

  it("keeps a gap between two cabinets, even with six rooms", () => {
    for (const list of [spots, cabinetSpots([...ROOMS, { room: "extra", name: "Salle extra" }])]) {
      for (const a of list) {
        for (const b of list) {
          if (a === b || a.side !== b.side) continue;
          expect(Math.abs(a.z - b.z)).toBeGreaterThanOrEqual(CABINET.width + CABINET.gap - 1e-9);
        }
        const c = cabinetCollider(a);
        expect(c.z1).toBeLessThanOrEqual(ARCHIVE_SPAN.near + 1e-9);
        expect(c.z0).toBeGreaterThanOrEqual(ARCHIVE_SPAN.far - 1e-9);
      }
    }
  });

  it("leaves the doorway, the plaque and the console clear", () => {
    for (const s of spots) {
      const c = cabinetCollider(s);
      expect(c.z1).toBeLessThan(-GALLERY.lane / 2); // well inside, away from the way in
      expect(c.z1).toBeLessThan(PLAQUE_SPAN.far);
      expect(c.z0 > CONSOLE.z1 + PLAYER_RADIUS * 2 || c.z1 < CONSOLE.z0 - PLAYER_RADIUS * 2 || c.x1 < CONSOLE.x0 || c.x0 > CONSOLE.x1).toBe(true);
    }
  });

  it("keeps the panelling's battens off the plaque by the door", () => {
    expect(PLAQUE_SPAN.near).toBeGreaterThan(PLAQUE.z + PLAQUE.half);
    expect(PLAQUE_SPAN.far).toBeLessThan(PLAQUE.z - PLAQUE.half);
  });

  it("leaves a wide way down the middle to the game's console and screen", () => {
    const inner = Math.min(...spots.filter((s) => s.side === -1).map((s) => cabinetCollider(s).x0));
    const outer = Math.max(...spots.filter((s) => s.side === 1).map((s) => cabinetCollider(s).x1));
    expect(inner - outer).toBeGreaterThan(SCREEN.w - 0.1);
  });

  it("never stands between the player and the screen", () => {
    // Seen from where the game is played, every cabinet is behind the player or outside the screen's edges.
    const screenHalfAngle = Math.atan(SCREEN.w / 2 / (STAND_Z - (-MUR.d + 0.25)));
    for (const s of spots) {
      const c = cabinetCollider(s);
      if (c.z0 > STAND_Z) continue;
      const front = s.side === 1 ? c.x1 : c.x0;
      const ahead = STAND_Z - c.z0;
      expect(Math.atan(Math.abs(front) / ahead)).toBeGreaterThan(screenHalfAngle);
    }
  });

  it("opens the drawer at chest height, towards the room, and the camera comes from the room's side", () => {
    expect(drawerY(CABINET.opens)).toBeGreaterThan(1.1);
    expect(drawerY(CABINET.opens)).toBeLessThan(1.5);
    expect(drawerY(0)).toBeLessThan(CABINET.height);
    expect(drawerY(CABINET.drawers - 1)).toBeGreaterThan(0);
    for (const s of spots) {
      const front = openDrawerCentre(s);
      expect(Math.abs(front.x)).toBeLessThan(Math.abs(s.x));
      expect(Math.sin(facingOf(s))).toBeCloseTo(s.side, 9); // from +x on the left wall, from -x on the right
    }
  });
});
