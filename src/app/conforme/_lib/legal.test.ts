// « Conforme by design »: the legal notice's « Éditeur » names the real people who publish the site, once each,
// by their real name (no GitHub account, no nickname).

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { LEAD, TEAM, memberName } from "./legal";

// The GitHub accounts the page used to show instead of names.
const OLD_HANDLES = ["ridha-gn", "Hayfabellazreg", "SarraAbbessii", "selmisalsabil65-tech", "fediosmen", "nessrine-bs", "Vampirdo1"];

describe("the publishing team in the legal notice", () => {
  const names = TEAM.map(memberName);

  it("lists the 18 members the team lead gave", () => {
    expect(TEAM).toHaveLength(18);
  });

  it("names each person once", () => {
    expect(new Set(names).size).toBe(names.length);
  });

  it("shows « Prénom Nom » made of letters only: no @, no digits, no account names", () => {
    for (const member of TEAM) {
      for (const part of [member.firstName, member.lastName]) {
        expect(part).toMatch(/^\p{Lu}\p{Ll}+(?: \p{Lu}\p{Ll}+)*$/u);
      }
    }
    for (const name of names) {
      expect(name).not.toContain("@");
      for (const handle of OLD_HANDLES) expect(name.toLowerCase()).not.toContain(handle.toLowerCase());
    }
  });

  it("has one lead, Ridha Gnounou, who is the publication director", () => {
    expect(TEAM.filter((m) => m.lead)).toHaveLength(1);
    expect(memberName(LEAD)).toBe("Ridha Gnounou");
  });

  it("is not written anywhere else with GitHub accounts", () => {
    for (const page of ["app/(app)/mentions-legales/page.tsx", "app/jury/page.tsx"]) {
      const text = readFileSync(join(process.cwd(), "src", page), "utf8");
      expect(text).not.toMatch(/github\.com\/(?!ridha-gn\/spiderverse)/);
      for (const handle of OLD_HANDLES) expect(text).not.toContain(`@${handle}`);
    }
  });
});
