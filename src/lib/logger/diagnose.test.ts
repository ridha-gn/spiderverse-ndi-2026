import { describe, expect, it } from "vitest";
import { diagnose } from "./diagnose";

describe("diagnose", () => {
  it.each([
    ["Réponse vide de l’API : impossible d’afficher la question", "empty-response"],
    ["Délai dépassé : la requête a pris plus de 10000 ms", "timeout"],
    ["Temps de réponse > 3 s", "timeout"],
    ["Image introuvable (404) : /images/badge.png", "missing-resource"],
    ["Ressource introuvable : https://x.test/a.js", "missing-resource"],
    ["Champ e-mail invalide", "validation"],
    ["Requête refusée (400) : Demande illisible.", "validation"],
    ["Requête refusée (429) : Trop de coups en une minute.", "rate-limit"],
    ["Requête refusée (403) : Vous n’avez pas encore la clé de preuve.", "forbidden"],
    ["Requête refusée (404) : Aucun badge ne porte ce numéro.", "missing-resource"],
    ['relation "table_volontairement_absente" does not exist', "database"],
    ["connect ECONNREFUSED 127.0.0.1:5432", "database"],
    ["TypeError: Failed to fetch", "network"],
    ["TypeError: Cannot read properties of undefined (reading 'lat')", "code-bug"],
    ["x.map is not a function", "code-bug"],
  ])("%s → %s", (message, key) => {
    expect(diagnose(message).key).toBe(key);
  });

  it("falls back to a hand-off when nothing matches", () => {
    const d = diagnose("Quelque chose d’étrange");
    expect(d.key).toBe("unknown");
    expect(d.action).toMatch(/équipe dev/);
  });

  it("lets an explicit cause hint in the context win", () => {
    expect(diagnose("Message sans indice", { cause: "timeout" }).key).toBe("timeout");
  });

  it("ignores an unknown hint and uses the message", () => {
    expect(diagnose("Champ e-mail invalide", { cause: "nope" }).key).toBe("validation");
  });

  it("always returns French cause and action text", () => {
    const d = diagnose("Réponse vide");
    expect(d.cause.length).toBeGreaterThan(10);
    expect(d.action.length).toBeGreaterThan(10);
  });
});
