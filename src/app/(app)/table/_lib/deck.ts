// The deck of « La Table du Temps »: the museum itself, every exhibit of every open room, real and imagined.
// Built from the museum's content on the server, for the table's page and for the casino room of the 3D visit.

import { exhibitsOf, findRoom, openRooms, type IconName } from "@/content/museum";
import { sources } from "@/content/sources";
import type { Card } from "./croupier";

export type TableCard = Card & {
  roomName: string;
  year: number;
  title: string;
  cartel: string;
  icon: IconName;
  seed: string | null;
  source: { publisher: string; title: string; url: string; english: boolean };
};

export type TableRoom = { slug: string; name: string };

export function tableRooms(): TableRoom[] {
  return openRooms().map((room) => ({ slug: room.slug, name: room.name }));
}

export function tableCards(): TableCard[] {
  return openRooms().flatMap((room) =>
    exhibitsOf(room.slug).map((exhibit) => {
      const source = sources[exhibit.source];
      return {
        id: exhibit.id,
        room: exhibit.room,
        roomName: findRoom(exhibit.room)?.name ?? "",
        kind: exhibit.kind,
        year: exhibit.year,
        title: exhibit.title,
        cartel: exhibit.cartel,
        icon: exhibit.icon,
        seed: exhibit.seed ?? null,
        source: { publisher: source.publisher, title: source.title, url: source.url, english: source.lang === "en" },
      };
    }),
  );
}
