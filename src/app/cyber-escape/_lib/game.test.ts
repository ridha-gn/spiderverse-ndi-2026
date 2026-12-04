import { describe, expect, it } from "vitest";
import { EMPTY_VIEW, objective, type Evidence, type Stage } from "./game";

const NB = "\u00a0";
const stage = (done: Partial<Stage>): Stage => ({ ...EMPTY_VIEW.stage, ...done });
const brick: Evidence[] = [{ id: "brick", label: "Casier qui cache la clé", value: "14" }];

describe("the « Objectif » line: one plain sentence for the step in progress", () => {
  it("starts on the portal", () => {
    expect(objective(stage({}), [])).toBe("Trouvez le mot de passe de la conservatrice sur le portail des Archives (poste SOC-01).");
  });

  it("names the brick once it is known", () => {
    expect(objective(stage({ web: true }), brick)).toBe("Ouvrez le casier n°" + NB + "14 des archives pour récupérer la clé USB.");
  });

  it("speaks of the brick without its number when it is not in the evidence", () => {
    expect(objective(stage({ web: true }), [])).toBe("Ouvrez le casier indiqué par le panneau d’administration.");
  });

  it("then the forensic station, the firewall and the door", () => {
    expect(objective(stage({ web: true, gate: true }), brick)).toBe("Analysez la clé USB dans le terminal de la station forensic-01.");
    expect(objective(stage({ web: true, gate: true, forensics: true }), brick)).toBe("Bloquez l’adresse de L’Effaceur au pare-feu fw-zt-01.");
    expect(objective(stage({ web: true, gate: true, forensics: true, network: true }), brick)).toBe("Tapez le code d’arrêt sur le clavier de la porte de sortie.");
  });

  it("says the mission is done", () => {
    expect(objective(stage({ web: true, gate: true, forensics: true, network: true, exit: true }), brick)).toBe("Mission accomplie" + NB + ": le onzième souvenir est sauvé.");
  });

  it("every objective uses non-breaking spaces before colons", () => {
    const all = [stage({}), stage({ web: true }), stage({ web: true, gate: true, forensics: true, network: true, exit: true })].map((s) => objective(s, brick));
    for (const line of all) expect(line).not.toMatch(/ [:;!?]/);
  });
});
