// What the hostesses of two games' rooms say: the one of « Le Mur de l’Oubli » and the one of the « Casino des
// Souvenirs ». The texts are in hostess-lines.json, so that scripts/voice-hostesses.mjs records exactly the same
// sentences. They welcome the visitor, say how the room's game is played and give one tip; nothing here is a
// fact about the world (the rules they tell are the games' own: docs/CASSE_SITE_SPEC.md, docs/CASINO_CHALLENGE_SPEC.md).

import { sentences } from "./narration";
import LINES from "./hostess-lines.json";

export const HOSTESS_LINES = LINES;
export type HostessRoom = keyof typeof HOSTESS_LINES;
export type HostessLineKey = keyof (typeof HOSTESS_LINES)["mur"];

/** One of a hostess's lines, ready for the narrator. */
export const hostessLine = (room: HostessRoom, key: HostessLineKey) => ({
  id: `hotesse:${room}:${key}`,
  kind: "hostess" as const,
  sentences: sentences(HOSTESS_LINES[room][key]),
});
