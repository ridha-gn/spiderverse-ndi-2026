// The security room « Cyber Escape Challenge » of the 3D visit, without three.js: its objects, what
// they are called, and which one is shut, next or open. The room (_three/cyber-room.ts) and the page
// (_components/CyberPanel.tsx) both read it; the page must not load three.js before the visit starts.
// The objects are the equipment of the Cyber Escape game (src/app/cyber-escape/_lib/game.ts): the
// SOC-01 workstation, the brick wall, the forensic station, the server rack and the exit door.

import { EQUIPMENT, EQUIPMENT_IDS, equipmentState, type EquipmentId, type Stage } from "../../cyber-escape/_lib/game";
import { DECOR, isDecorId, type DecorId } from "../../cyber-escape/_lib/decor";

/** The room's name, on its door on the balcony and at the top of the screen (gallery-plan.ts). */
export const CYBER_ROOM = "Cyber Escape Challenge";

/** The objects, in the order of the mission. */
export const CYBER_ORDER: readonly EquipmentId[] = EQUIPMENT_IDS;
export type CyberObject = EquipmentId;

/** What each object is called when the visitor stands in front of it. */
export const CYBER_OBJECTS: Record<CyberObject, { name: string; verb: string }> = Object.fromEntries(
  EQUIPMENT_IDS.map((id) => [id, { name: EQUIPMENT[id].name, verb: EQUIPMENT[id].verb }]),
) as Record<CyberObject, { name: string; verb: string }>;

export const isCyberObject = (value: string): value is CyberObject => (EQUIPMENT_IDS as readonly string[]).includes(value);

/** The objects already done, from the game's stage as the server sent it. */
export const cyberSolved = (stage: Stage): CyberObject[] => EQUIPMENT_IDS.filter((id) => equipmentState(stage, id) === "solved");

export type CyberState = "shut" | "next" | "open";

/** An object is open once done; the first one still shut is the next; the others wait. */
export function cyberStates(solved: readonly string[]): Record<CyberObject, CyberState> {
  const next = CYBER_ORDER.find((id) => !solved.includes(id));
  return Object.fromEntries(CYBER_ORDER.map((id) => [id, solved.includes(id) ? "open" : id === next ? "next" : "shut"])) as Record<CyberObject, CyberState>;
}

/** Everything in the room that can be used: the five equipments, and the decoration (`decor-<id>`). */
export type CyberLock = CyberObject | `decor-${DecorId}`;

export const isCyberLock = (value: string): value is CyberLock =>
  isCyberObject(value) || (value.startsWith("decor-") && isDecorId(value.slice("decor-".length)));

/** The decoration a lock names, or null for an equipment. */
export const decorOf = (lock: string): DecorId | null => {
  const id = lock.startsWith("decor-") ? lock.slice("decor-".length) : "";
  return isDecorId(id) ? id : null;
};

/** What the player reads when looking at a lock: its name and its verb. */
export function lockLabel(lock: CyberLock): { name: string; verb: string } {
  const decor = decorOf(lock);
  return decor ? { name: DECOR[decor].name, verb: DECOR[decor].verb } : CYBER_OBJECTS[lock as CyberObject];
}
