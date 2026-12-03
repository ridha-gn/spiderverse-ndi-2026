// The deck of the « Casino des Souvenirs — 2046 »: the museum itself, every exhibit of every open room, real and
// imagined, with what the casino adds (type, rarity, impact: cards.ts). Built from the museum's content on the
// server, for the casino's pages, for its room in the 3D visit and for its API.

import { exhibitsOf, findRoom, openRooms, type IconName } from "@/content/museum";
import { sources } from "@/content/sources";
import type { Card } from "../ai/croupier";
import { metaOf, rarityOf, type Nature, type Rarity } from "./cards";

export type TableCard = Card & {
  roomName: string;
  year: number;
  title: string;
  cartel: string;
  icon: IconName;
  seed: string | null;
  nature: Nature;
  rarity: Exclude<Rarity, "legendaire">;
  impact: string;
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
      const meta = metaOf(exhibit);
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
        nature: meta.nature,
        rarity: rarityOf(exhibit),
        impact: meta.impact,
        source: { publisher: source.publisher, title: source.title, url: source.url, english: source.lang === "en" },
      };
    }),
  );
}
