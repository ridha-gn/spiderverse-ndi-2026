// « Recommencer la quête »: what the page does when the visitor starts the secret quest « Les Archives
// Oubliées » again, from the top bar or from the journal. No 3D and no React here, so it can be tested.
//
// Only the quest is forgotten (localStorage `musee-quete-v1`): the saved souvenirs, the badge, the visitor
// ID, the settings and the welcome stay as they are. The scene follows by itself: once the steps are empty,
// the engine (`setQuest`) puts the papers back, shuts the case, the panel of Salle Santé and the archives'
// door, puts the core back to sleep, and brings a visitor who stood behind the wall or in the archives back
// up to Salle Santé. No reload, no return to the reception.

import { resetQuest } from "../../(app)/_lib/quest-store";

/** Said (and subtitled) once the quest is back at its start. */
export const QUEST_RESTARTED = "La quête est remise à zéro : tout est de nouveau à sa place.";

/** What the page closes or stops around the quest; each is a no-op when nothing is open. */
export type QuestRestartPage = {
  /** The object of the quest being examined (the microscope, the keypad, the core). */
  endInspect(): void;
  /** The journal, a paper being read, the restoration under way, a pending close of the case. */
  closeQuestPanels(): void;
  say(line: string): void;
};

/** Ids of the scene's subjects that belong to the quest (see quest-world.ts and archives.ts). */
export const isQuestSubject = (id: string | null | undefined): boolean => Boolean(id?.startsWith("quest:"));

/**
 * Starts the quest again, live. `openId` is what the visitor is examining, if anything: an object of the
 * quest is put down first, since it is about to go back to its place. `forget` is only replaced by tests.
 */
export function restartQuest(openId: string | null, page: QuestRestartPage, forget: () => void = resetQuest): void {
  if (isQuestSubject(openId)) page.endInspect();
  page.closeQuestPanels();
  forget();
  page.say(QUEST_RESTARTED);
}
