import { describe, expect, it } from "vitest";
import { SUBDOMAINS } from "@/lib/subdomains";
import {
  ACCESS_BADGES,
  ACCESS_TIMES,
  accessBack,
  accessBadge,
  accessBusy,
  accessCard,
  accessReader,
  accessFade,
  accessScan,
  accessScreenLight,
  accessShot,
  accessSkip,
  accessStep,
  curve,
  idleAccess,
  type AccessState,
} from "./access-badges";

/** Runs the sequence in small steps for `seconds`, as the engine's frames do. */
function run(state: AccessState, seconds: number, dt = 1 / 60): AccessState {
  let s = state;
  for (let t = 0; t < seconds - 1e-9; t += dt) s = accessStep(s, Math.min(dt, seconds - t));
  return s;
}

/** Every phase the sequence goes through, in order, from a scan until it settles. */
function phases(state: AccessState, dt = 1 / 60): string[] {
  const seen = [state.phase];
  let s = state;
  for (let i = 0; i < 60 * 20; i += 1) {
    s = accessStep(s, dt);
    if (s.phase !== seen[seen.length - 1]) seen.push(s.phase);
  }
  return seen;
}

describe("the two badges on the reception desk", () => {
  it("are the logs challenge and Conforme by design, under their exact names", () => {
    expect(ACCESS_BADGES.map((b) => b.name)).toEqual(["Un café, deux sucres, trois erreurs dans les logs", "Conforme by design"]);
  });

  it("each open their own challenge, never the other one", () => {
    expect(accessBadge("logs")?.href).toBe("https://un-cafe-deux-sucres.spiderverse-ndi.xyz");
    expect(accessBadge("conforme")?.href).toBe("/statistiques");
    expect(new Set(ACCESS_BADGES.map((b) => b.href)).size).toBe(ACCESS_BADGES.length);
  });

  it("send the logs badge to a subdomain that really exists, under the same challenge name", () => {
    const host = new URL(accessBadge("logs")!.href).hostname.split(".")[0];
    expect(SUBDOMAINS[host]?.challenge).toBe(accessBadge("logs")!.name);
  });

  it("are easy to tell apart: their own colour, icon and ID number", () => {
    for (const key of ["colour", "icon", "number"] as const) expect(new Set(ACCESS_BADGES.map((b) => b[key])).size).toBe(ACCESS_BADGES.length);
  });

  it("know nothing of an unknown badge", () => {
    expect(accessBadge("casino")).toBeNull();
  });
});

describe("the scan sequence", () => {
  it("goes from the scan to the challenge in about five to six seconds", () => {
    const total = ACCESS_TIMES.scan + ACCESS_TIMES.granted + ACCESS_TIMES.wide + ACCESS_TIMES.screen + ACCESS_TIMES.boot;
    expect(total).toBeGreaterThanOrEqual(5);
    expect(total).toBeLessThanOrEqual(6);
    expect(phases(accessScan(idleAccess(false), "logs"))).toEqual(["scan", "granted", "wide", "screen", "boot", "open"]);
    expect(run(accessScan(idleAccess(false), "logs"), total + 0.05).phase).toBe("open");
    expect(run(accessScan(idleAccess(false), "logs"), total - 0.1).phase).toBe("boot");
  });

  it("keeps the badge that was scanned all the way to the challenge", () => {
    const open = run(accessScan(idleAccess(false), "conforme"), 8);
    expect(open.phase).toBe("open");
    expect(open.badge).toBe("conforme");
  });

  it("refuses a second scan while an animation runs, and an unknown badge", () => {
    const scanning = accessScan(idleAccess(false), "logs");
    expect(accessScan(scanning, "conforme")).toBe(scanning);
    const moving = run(scanning, ACCESS_TIMES.scan + ACCESS_TIMES.granted + 0.3);
    expect(moving.phase).toBe("wide");
    expect(accessBusy(moving)).toBe(true);
    expect(accessScan(moving, "conforme")).toBe(moving);
    expect(accessScan(idleAccess(false), "casino").phase).toBe("idle");
  });

  it("refuses a scan while the challenge is open, too", () => {
    const open = run(accessScan(idleAccess(false), "logs"), 8);
    expect(accessBusy(open)).toBe(false);
    expect(accessScan(open, "conforme")).toBe(open);
  });

  it("stays still when nothing has been scanned", () => {
    const idle = idleAccess(false);
    expect(accessStep(idle, 1)).toBe(idle);
    expect(accessSkip(idle)).toBe(idle);
    expect(accessBack(idle)).toBe(idle);
  });
});

describe("« Passer l’animation » and « Retour à l’accueil »", () => {
  it("skipping jumps straight to the challenge, from any step of the way there", () => {
    let s = accessScan(idleAccess(false), "logs");
    for (const phase of ["scan", "granted", "wide", "screen", "boot"]) {
      while (s.phase !== phase) s = accessStep(s, 1 / 60);
      const skipped = accessSkip(s);
      expect(skipped.phase).toBe("open");
      expect(skipped.badge).toBe("logs");
    }
  });

  it("going back plays the path in reverse, then the reception is free again", () => {
    const open = run(accessScan(idleAccess(false), "logs"), 8);
    const back = accessBack(open);
    expect(back.phase).toBe("unzoom");
    expect(phases(back)).toEqual(["unzoom", "return", "idle"]);
    const home = run(back, ACCESS_TIMES.unzoom + ACCESS_TIMES.return + 0.05);
    expect(home.phase).toBe("idle");
    expect(home.badge).toBeNull();
    expect(accessScan(home, "conforme").phase).toBe("scan");
  });

  it("skipping the way back lands at the reception at once", () => {
    const back = accessBack(run(accessScan(idleAccess(false), "logs"), 8));
    expect(accessSkip(back).phase).toBe("idle");
    expect(accessSkip(accessStep(back, ACCESS_TIMES.unzoom + 0.1)).phase).toBe("idle");
  });

  it("only goes back from the challenge screen", () => {
    const scanning = accessScan(idleAccess(false), "logs");
    expect(accessBack(scanning)).toBe(scanning);
    const back = accessBack(run(scanning, 8));
    expect(accessBack(back)).toBe(back);
  });
});

describe("reduced motion", () => {
  it("is a simple fade to the challenge and back, with no camera move", () => {
    const scan = accessScan(idleAccess(true), "logs");
    expect(phases(scan)).toEqual(["fade-in", "open"]);
    const open = run(scan, 2);
    expect(open.badge).toBe("logs");
    expect(phases(accessBack(open))).toEqual(["fade-out", "idle"]);
  });

  it("cuts the view from the visitor's eyes to the screen in the dark, never in between", () => {
    const scan = accessScan(idleAccess(true), "logs");
    for (let t = 0; t < ACCESS_TIMES.fade; t += 0.02) {
      const shot = accessShot(accessStep(scan, t));
      expect(shot.k === 0 || shot.k === 1).toBe(true);
    }
    expect(accessShot(accessStep(scan, ACCESS_TIMES.fade * 0.25))).toMatchObject({ from: "eye", to: "eye" });
    expect(accessShot(accessStep(scan, ACCESS_TIMES.fade * 0.75))).toMatchObject({ from: "screen", to: "screen" });
  });

  it("can still skip and go back", () => {
    const scan = accessScan(idleAccess(true), "conforme");
    expect(accessSkip(scan).phase).toBe("open");
    expect(accessSkip(accessBack(accessSkip(scan))).phase).toBe("idle");
  });

  it("refuses a second scan during the fade", () => {
    const scan = accessScan(idleAccess(true), "logs");
    expect(accessScan(scan, "conforme")).toBe(scan);
  });
});

describe("where the camera is", () => {
  const at = (s: AccessState, seconds: number) => accessShot(run(s, seconds));
  const scan = accessScan(idleAccess(false), "logs");

  it("stays at the visitor's eyes for the scan, pulls back to the wide shot, then goes to the screen", () => {
    expect(at(scan, 0.5)).toEqual({ from: "eye", to: "eye", k: 0 });
    const pulling = at(scan, ACCESS_TIMES.scan + ACCESS_TIMES.granted + ACCESS_TIMES.wide / 2);
    expect(pulling.from).toBe("eye");
    expect(pulling.to).toBe("wide");
    expect(pulling.k).toBeGreaterThan(0.2);
    expect(pulling.k).toBeLessThan(0.8);
    const closing = at(scan, ACCESS_TIMES.scan + ACCESS_TIMES.granted + ACCESS_TIMES.wide + ACCESS_TIMES.screen / 2);
    expect(closing).toMatchObject({ from: "wide", to: "screen" });
    expect(at(scan, 8)).toEqual({ from: "screen", to: "screen", k: 1 });
  });

  it("goes back the same way", () => {
    const back = accessBack(run(scan, 8));
    expect(accessShot(accessStep(back, ACCESS_TIMES.unzoom / 2))).toMatchObject({ from: "screen", to: "wide" });
    expect(accessShot(accessStep(back, ACCESS_TIMES.unzoom + ACCESS_TIMES.return / 2))).toMatchObject({ from: "wide", to: "eye" });
    expect(accessShot(run(back, 4))).toEqual({ from: "eye", to: "eye", k: 0 });
  });

  it("follows a curve that meets both ends exactly and rises above the straight line", () => {
    const a = { x: 0, y: 3, z: 4 };
    const b = { x: 4, y: 1.4, z: -1 };
    const c = { x: 5, y: 2, z: -1.2 };
    expect(curve(a, c, b, 0)).toEqual(a);
    expect(curve(a, c, b, 1)).toEqual(b);
    const middle = curve(a, c, b, 0.5);
    expect(middle.x).toBeGreaterThan((a.x + b.x) / 2);
  });
});

describe("the receptionist's screen", () => {
  it("starts up in the badge's colour as the camera arrives, stays on, and goes out on the way back", () => {
    const scan = accessScan(idleAccess(false), "logs");
    expect(accessScreenLight(run(scan, ACCESS_TIMES.scan + ACCESS_TIMES.granted + ACCESS_TIMES.wide + 0.5))).toBe(0);
    const booting = run(scan, ACCESS_TIMES.scan + ACCESS_TIMES.granted + ACCESS_TIMES.wide + ACCESS_TIMES.screen + ACCESS_TIMES.boot / 2);
    expect(booting.phase).toBe("boot");
    expect(accessScreenLight(booting)).toBeGreaterThan(0.3);
    expect(accessScreenLight(booting)).toBeLessThan(0.7);
    const open = run(scan, 8);
    expect(accessScreenLight(open)).toBe(1);
    expect(accessScreenLight(run(accessBack(open), ACCESS_TIMES.unzoom + 0.1))).toBe(0);
  });

  it("with reduced motion, the fade is darkest when the view is cut, and clear at both ends", () => {
    const scan = accessScan(idleAccess(true), "logs");
    expect(accessFade(scan)).toBe(0);
    expect(accessFade(accessStep(scan, ACCESS_TIMES.fade / 2))).toBeCloseTo(1);
    expect(accessFade(run(scan, 2))).toBe(0);
    expect(accessFade(accessScan(idleAccess(false), "logs"))).toBe(0);
  });
});

describe("the scanned card and the reader", () => {
  const scan = accessScan(idleAccess(false), "logs");

  it("the card goes from its holder to the reader during the scan and stays there", () => {
    expect(accessCard(idleAccess(false), "logs")).toBe(0);
    expect(accessCard(scan, "logs")).toBe(0);
    expect(accessCard(run(scan, ACCESS_TIMES.scan), "logs")).toBe(1);
    expect(accessCard(run(scan, 8), "logs")).toBe(1);
    // The other card never moves.
    expect(accessCard(run(scan, ACCESS_TIMES.scan), "conforme")).toBe(0);
  });

  it("goes back into its holder on the way back", () => {
    const back = accessBack(run(scan, 8));
    expect(accessCard(run(back, ACCESS_TIMES.unzoom + ACCESS_TIMES.return + 0.1), "logs")).toBe(0);
    expect(accessCard(accessSkip(back), "logs")).toBe(0);
  });

  it("the reader sweeps once the card is on it, then says yes in the badge's colour", () => {
    expect(accessReader(accessStep(scan, 0.1))).toBeNull();
    expect(accessReader(accessStep(scan, ACCESS_TIMES.scan * 0.8))).toBe("sweep");
    expect(accessReader(run(scan, ACCESS_TIMES.scan + 0.2))).toBe("granted");
    expect(accessReader(run(scan, 8))).toBeNull();
  });
});
