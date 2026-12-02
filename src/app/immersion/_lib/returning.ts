// Has this browser already been through the welcome at the desk? A returning
// visitor is offered « Passer l’accueil ». Kept in the browser only
// (localStorage), like the souvenirs and the settings: one flag, nothing personal.

import { clientLogger } from "@/lib/logger/client";

const KEY = "musee-3d-accueil-v1";
const COMPONENT = "Musée · Immersion";

export function knowsTheWelcome(): boolean {
  try {
    return window.localStorage.getItem(KEY) === "1";
  } catch (error) {
    clientLogger.exception(COMPONENT, error, { step: "lecture du passage à l’accueil" });
    return false;
  }
}

export function rememberWelcome(): void {
  try {
    window.localStorage.setItem(KEY, "1");
  } catch (error) {
    clientLogger.exception(COMPONENT, error, { step: "écriture du passage à l’accueil" });
  }
}
