// The two floors of the miniature museum, as plain data (no 3D here, so the page can read it too):
// the five rooms of the rotunda downstairs, and the three games' rooms behind the balcony's doors
// upstairs, in the « Galerie haute ». The miniature shows one floor at a time.

import { GALLERY, GALLERY_ROOMS, galleryRoom, roomSize } from "./gallery-plan";
import { R } from "./plan";

export type MiniFloor = "bas" | "haut";

/** What the lever on the rim of the tray answers to when pointed at (it is not a room). */
export const FLOOR_SWITCH = "etage";

export const FLOORS: Record<MiniFloor, { label: string }> = {
  bas: { label: "Rez-de-chaussée" },
  haut: { label: "Galerie haute" },
};

export const floorOf = (slug: string): MiniFloor => (galleryRoom(slug) ? "haut" : "bas");

/** The lever can always be pointed at; a room only while its floor is shown. */
export const pickableOn = (slug: string, shown: MiniFloor) => slug === FLOOR_SWITCH || floorOf(slug) === shown;

/** Centre of an upstairs room in the plan of the whole museum (rotunda at the origin), behind its door and short passage. */
export function upperRoomCentre(slug: string): { x: number; z: number } {
  const room = galleryRoom(slug);
  if (!room) return { x: 0, z: 0 };
  const distance = R + GALLERY.lane + roomSize(slug).d / 2;
  return { x: Math.cos(room.angle) * distance, z: Math.sin(room.angle) * distance };
}

/** What the plan says about each upstairs room, once chosen. */
export const UPPER_INTROS: Record<(typeof GALLERY_ROOMS)[number]["slug"], string> = {
  "galerie-archives":
    "La salle de sécurité des Archives. Une IA, l’Effaceur, efface un à un les souvenirs du musée : trois défis de sécurité pour l’arrêter.",
  "galerie-table":
    "Le casino du musée, où l’on joue sans argent réel : les tables misent sur les souvenirs du futur et sur un peu de chance.",
  "galerie-mur":
    "L’oubli a muré le musée : cassez le mur, brique après brique, pour rendre à chaque salle ses souvenirs du futur.",
};
