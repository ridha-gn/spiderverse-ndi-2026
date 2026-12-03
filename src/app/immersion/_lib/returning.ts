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

// Back from one of the « Galerie haute »'s games (`/immersion?depuis=galerie`): the visitor
// reappears on the balcony, in front of the door they went through. Kept for this tab only.
const BALCONY = "musee-3d-galerie-v1";

export function rememberBalcony(slug: string): void {
  try {
    window.sessionStorage.setItem(BALCONY, slug);
  } catch (error) {
    clientLogger.exception(COMPONENT, error, { step: "écriture de la porte de la galerie" });
  }
}

export function balconyToReturnTo(): string | null {
  try {
    return window.sessionStorage.getItem(BALCONY);
  } catch (error) {
    clientLogger.exception(COMPONENT, error, { step: "lecture de la porte de la galerie" });
    return null;
  }
}
