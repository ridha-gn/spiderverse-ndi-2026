import { describe, expect, it } from "vitest";
import { RULES } from "../game";
import * as act from "./actions";
import { buildEvidence, crc32, inspectEvidence, readPng, unzipEntry } from "./evidence";
import { connections, legitimate, logs } from "./firewall";
import { hintTexts } from "./hints";
import { BRICKS, WALL, escapeKey, keyId, puzzle, zipSalt } from "./secrets";
import { earnedEvidence, failed, freshState, meter, score, seal, toView, unseal, type State } from "./session";

const KEY = escapeKey({ NODE_ENV: "test" })!.key;
const P = puzzle(KEY);
const EVIDENCE = inspectEvidence(buildEvidence(P, zipSalt(KEY)));
const T0 = 1_800_000_000_000;

describe("the server's key and the night's values", () => {
  it("takes ESCAPE_SECRET first, then DATABASE_URL, then a dev key, and none in production without a secret", () => {
    expect(escapeKey({ ESCAPE_SECRET: "a-long-enough-secret", DATABASE_URL: "postgres://x" })?.source).toBe("ESCAPE_SECRET");
    expect(escapeKey({ ESCAPE_SECRET: "short", DATABASE_URL: "postgres://x" })?.source).toBe("DATABASE_URL");
    expect(escapeKey({ NODE_ENV: "development" })?.source).toBe("dev");
    expect(escapeKey({ NODE_ENV: "production" })).toBeNull();
  });

  it("derives every value from the key: another key, other answers", () => {
    const other = puzzle(escapeKey({ ESCAPE_SECRET: "another-secret-for-this-test" })!.key);
    expect(puzzle(KEY)).toEqual(P);
    expect(other.shutdownCode === P.shutdownCode && other.sessionKey === P.sessionKey).toBe(false);
    expect(keyId(KEY)).toMatch(/^[0-9a-f]{16}$/);
  });

  it("gives values of the expected shape", () => {
    expect(P.curatorLogin).toBe("c.verdier");
    expect(P.curatorPassword).toMatch(/^[A-Z][a-z]+20[0-4]\d$/);
    expect(P.zipPassword).toBe([...P.curatorPassword].reverse().join(""));
    expect(P.brick).toBeGreaterThanOrEqual(1);
    expect(P.brick).toBeLessThanOrEqual(BRICKS);
    const column = (P.brick - 1) % WALL.columns;
    expect(column).not.toBe(0);
    expect(column).not.toBe(WALL.columns - 1);
    expect(P.eraserIp).toMatch(/^203\.0\.113\.\d+$/);
    expect(P.scannerIp).toMatch(/^203\.0\.113\.\d+$/);
    expect(P.scannerIp).not.toBe(P.eraserIp);
    expect(P.sessionKey).toMatch(/^SK-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}$/);
    expect(P.shutdownCode).toMatch(/^\d{6}$/);
  });
});

describe("the evidence file: a real PNG with a ZIP after its end", () => {
  it("computes CRC-32 like everyone else", () => {
    expect(crc32(Buffer.from("123456789"))).toBe(0xcbf43926);
  });

  it("is a 640 × 400 PNG whose description holds the password hint", () => {
    expect(EVIDENCE.file.subarray(0, 8)).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    const png = readPng(EVIDENCE.file)!;
    expect([png.width, png.height]).toEqual([640, 400]);
    expect(png.text.find(([k]) => k === "Description")?.[1]).toContain("miroir");
  });

  it("hides an encrypted ZIP after IEND, opened only by the mirrored password", () => {
    const png = readPng(EVIDENCE.file)!;
    expect(EVIDENCE.zipAt).toBeGreaterThanOrEqual(png.end);
    expect(unzipEntry(EVIDENCE.zip, "wrong-password")).toBeNull();
    const log = unzipEntry(EVIDENCE.zip, P.zipPassword)!;
    expect(log).toContain(P.eraserIp);
    expect(log).toContain(P.sessionKey);
    expect(EVIDENCE.zip.includes(Buffer.from(P.sessionKey))).toBe(false);
  });
});

describe("the signed cookie", () => {
  const started: State = { ...freshState("abc"), t0: T0 };

  it("reads back what it sealed, and nothing that was changed", () => {
    const value = seal(started, KEY);
    expect(unseal(value, KEY)).toEqual(started);
    const [body, mac] = value.split(".");
    const forged = Buffer.from(JSON.stringify({ ...started, stage: { ...started.stage, web: true } })).toString("base64url");
    expect(unseal(`${forged}.${mac}`, KEY)).toBeNull();
    expect(unseal(`${body}.${mac.slice(0, -2)}AA`, KEY)).toBeNull();
    expect(unseal(value, escapeKey({ ESCAPE_SECRET: "another-secret-for-this-test" })!.key)).toBeNull();
    expect(unseal("not-a-cookie", KEY)).toBeNull();
    expect(unseal(undefined, KEY)).toBeNull();
  });

  it("drains the meter with time and with errors, and the night is lost at zero", () => {
    expect(meter(started, T0)).toBe(100);
    expect(meter(started, T0 + (RULES.duration / 2) * 1000)).toBeCloseTo(50, 5);
    expect(meter({ ...started, wrong: 2 }, T0)).toBe(100 - 2 * RULES.wrongPenalty);
    expect(failed(started, T0 + RULES.duration * 1000 + 1)).toBe(true);
    const calm = act.noTimer(started, T0 + 600_000).state;
    expect(meter(calm, T0 + RULES.duration * 2000)).toBeCloseTo(75, 5);
    expect(failed(calm, T0 + RULES.duration * 2000)).toBe(false);
  });

  it("tells the page only the hints it paid for, and no answer", () => {
    let s = act.start(freshState(), T0, false).state;
    s = act.hint(s, T0, "web").state;
    const view = toView(s, T0, P);
    expect(view.hints.web).toHaveLength(1);
    expect(view.hints.forensics).toHaveLength(0);
    const text = JSON.stringify(view);
    for (const value of [P.curatorPassword, P.zipPassword, P.eraserIp, P.sessionKey, P.shutdownCode]) expect(text).not.toContain(value);
  });
});

/** A whole night, played move by move as the routes would. */
describe("a whole night, in order", () => {
  it("refuses moves out of order, costs meter for wrong answers only, and opens the door", () => {
    let s = act.start(freshState(), T0, false).state;
    const now = T0 + 60_000;
    const terminal = (line: string, password?: string) => {
      const out = act.terminal(s, now, P, EVIDENCE, line, password);
      s = out.state;
      return out;
    };

    // Nothing opens before its turn.
    expect(act.brick(s, now, P, P.brick).status).toBe(409);
    expect(act.evidenceAnswer(s, now, P, P.sessionKey).status).toBe(409);
    expect(act.block(s, now, P, P.eraserIp).status).toBe(409);
    expect(act.exit(s, now, P, P.shutdownCode).status).toBe(409);

    // Web Security.
    let o = act.login(s, now, P, "c.verdier", "Rotonde2000x");
    expect(o.ok).toBe(false);
    expect(o.state.wrong).toBe(1);
    s = act.login(o.state, now, P, " C.Verdier ", P.curatorPassword).state;
    expect(s.stage.web).toBe(true);

    // The archive lockers: a wrong locker costs nothing, and opens (no status: the route marks it `empty`).
    o = act.brick(s, now, P, P.brick === 2 ? 3 : 2);
    expect([o.ok, o.state.wrong, o.status]).toEqual([false, 1, undefined]);
    s = act.brick(s, now, P, P.brick).state;
    expect(s.stage.gate).toBe(true);

    // Digital Forensics, at the simulated terminal.
    s = act.plug(s, now).state;
    expect(terminal("ls /mnt/usb").output).toBe("");
    expect(terminal("lsblk").output).toContain("sdb1");
    terminal("mount -o ro /dev/sdb1 /mnt/usb");
    expect(s.dock.mounted).toBe("ro");
    expect(terminal("ls /mnt/usb").output).toContain("photo.png");
    expect(terminal("file /mnt/usb/photo.png").output).toContain("PNG image data, 640 x 400");
    expect(terminal("exiftool /mnt/usb/photo.png").output).toContain("miroir");
    expect(terminal("binwalk /mnt/usb/photo.png").output).toContain("Zip archive data");
    terminal("binwalk -e /mnt/usb/photo.png");
    expect(s.dock.extracted).toBe(true);
    const zip = (terminal("ls _photo.png.extracted").output ?? "").split(/\s+/).find((name) => name.endsWith(".zip"))!;
    expect(zip).toBeTruthy();
    expect(act.evidenceAnswer(s, now, P, P.sessionKey).status).toBe(409); // not read yet
    const asked = terminal(`unzip _photo.png.extracted/${zip}`);
    expect(asked.prompt?.kind).toBe("password");
    const before = s.wrong;
    terminal(`unzip _photo.png.extracted/${zip}`, "nope");
    expect(s.wrong).toBe(before + 1);
    terminal(`unzip -P ${P.zipPassword} _photo.png.extracted/${zip}`);
    expect(s.dock.unzipped).toBe(true);
    const log = terminal("cat journal_effaceur.log").output;
    expect(log).toContain(P.eraserIp);
    o = act.evidenceAnswer(s, now, P, "SK-0000-0000-0000");
    expect(o.state.wrong).toBe(s.wrong + 1);
    s = act.evidenceAnswer(s, now, P, P.sessionKey.toLowerCase().replaceAll("-", " ")).state;
    expect(s.stage.forensics).toBe(true);

    // Network Security: the logs say nothing before the block.
    expect(logs(P, false).join("\n")).not.toContain(P.shutdownCode);
    expect(connections(P).some((c) => c.destination === P.eraserIp)).toBe(true);
    o = act.block(s, now, P, legitimate(P)[0]);
    expect([o.ok, o.state.wrong]).toEqual([false, s.wrong + 1]);
    o = act.block(s, now, P, P.scannerIp);
    expect([o.ok, o.state.stage.network, o.state.wrong]).toEqual([false, false, s.wrong]);
    expect(act.block(s, now, P, "999.1.1.1").status).toBe(400);
    s = act.block(o.state, now, P, P.eraserIp).state;
    expect(s.stage.network).toBe(true);
    expect(logs(P, true).join("\n")).toContain(P.shutdownCode);

    // The exit door.
    o = act.exit(s, now, P, "000000" === P.shutdownCode ? "111111" : "000000");
    expect([o.ok, o.state.wrong]).toEqual([false, s.wrong + 1]);
    s = act.exit(s, now, P, P.shutdownCode).state;
    expect(s.stage.exit).toBe(true);
    const result = score(s, now)!;
    expect(result.score).toBe(result.remaining + 3 * RULES.challengeBonus);
    expect(act.login(s, now, P, "x", "y").status).toBe(409); // the night is over
  });

  it("never runs a shell: operators and unknown commands are refused", () => {
    const s = { ...act.jury(P, T0).state, dock: { plugged: true, mounted: "ro" as const, extracted: false, unzipped: false } };
    const run = (line: string) => act.terminal(s, T0, P, EVIDENCE, line).output ?? "";
    for (const line of ["ls; cat /etc/passwd", "cat $(whoami)", "ls | sh", "ls > x", "`id`"]) expect(run(line), line).toContain("désactivés");
    expect(run("rm -rf /")).toContain("commande introuvable");
    expect(run("cat /etc/shadow")).toMatch(/Aucun fichier|No such file/);
  });

  it("takes the judges' shortcut without a score, the door still locked", () => {
    const s = act.jury(P, T0).state;
    expect(s.stage).toMatchObject({ web: true, forensics: true, network: true, exit: false });
    expect(toView(s, T0, P).jury).toBe(true);
    expect(meter(s, T0 + 10 * RULES.duration * 1000)).toBe(100);
  });
});

describe("easier rules: free hints, a softer meter", () => {
  const finished = (extra: Partial<State> = {}): State => ({
    ...freshState(),
    t0: T0,
    fin: T0 + 600_000,
    stage: { web: true, gate: true, forensics: true, network: true, exit: true },
    ...extra,
  });

  it("a wrong answer costs 1 % of the meter", () => {
    const s: State = { ...freshState(), t0: T0, wrong: 2 };
    expect(meter(s, T0)).toBe(98);
  });

  it("hints are free and do not change the score", () => {
    const none = score(finished(), T0 + 600_000);
    const all = score(finished({ hints: { web: 3, forensics: 3, network: 3 } }), T0 + 600_000);
    expect(all.score).toBe(none.score);
  });

  it("the score is the seconds left plus 300 per challenge", () => {
    const result = score(finished({ nt: true, hints: { web: 1, forensics: 2, network: 3 } }), T0 + 600_000);
    expect(result.remaining).toBe(0);
    expect(result.score).toBe(900);
  });
});

describe("« Preuves trouvées »: the values the player earned, and only those", () => {
  const ids = (s: State) => earnedEvidence(s, P).map((e) => e.id);
  const at = (stage: Partial<State["stage"]>): State => ({ ...freshState(), t0: T0, stage: { ...freshState().stage, ...stage } });

  it("no evidence before anything is solved", () => {
    expect(earnedEvidence(freshState(), P)).toEqual([]);
  });

  it("the web challenge earns the login, the password and the brick", () => {
    const found = earnedEvidence(at({ web: true }), P);
    expect(found.map((e) => e.id)).toEqual(["login", "password", "brick"]);
    expect(found.map((e) => e.value)).toEqual([P.curatorLogin, P.curatorPassword, String(P.brick)]);
  });

  it("each step adds its evidence in order", () => {
    expect(ids(at({ web: true, gate: true, forensics: true, network: true }))).toEqual(["login", "password", "brick", "usb", "ip", "sessionKey", "code"]);
    const all = earnedEvidence(at({ web: true, gate: true, forensics: true, network: true }), P);
    expect(all.find((e) => e.id === "sessionKey")?.value).toBe(P.sessionKey);
    expect(all.find((e) => e.id === "code")?.value).toBe(P.shutdownCode);
  });

  it("the judges' shortcut earns nothing", () => {
    expect(earnedEvidence(act.jury(P, T0).state, P)).toEqual([]);
  });

  it("an old cookie without evidence still builds a view", () => {
    expect(toView(freshState(), T0, P).evidence).toEqual([]);
  });
});

describe("plainer clues and step-by-step hints", () => {
  const mounted = { ...act.jury(P, T0).state, dock: { plugged: true, mounted: "ro" as const, extracted: false, unzipped: false } };

  it("exiftool tells plainly that the key is the password backwards", () => {
    expect(act.terminal(mounted, T0, P, EVIDENCE, "exiftool /mnt/usb/photo.png").output).toContain("écrit à l'envers"); // PNG text is Latin-1: a straight apostrophe
  });

  // « casier » (or the wall's old « brique »), up to six other characters, then the locker's number as a whole number.
  const namesBrick = (n: number) => new RegExp(String.raw`(?:casier|brique)\D{0,6}${n}\b`);

  it("the locker check catches a hint that would name the locker", () => {
    expect(`Ouvrez le casier n° ${P.brick} des archives.`).toMatch(namesBrick(P.brick));
    expect(`Cassez la brique n° ${P.brick} du mur.`).toMatch(namesBrick(P.brick));
    expect(`Ouvrez le casier n° ${P.brick}0 des archives.`).not.toMatch(namesBrick(P.brick));
  });

  it("no hint contains an answer value", () => {
    const all = Object.values(hintTexts()).flat().join("\n");
    for (const value of [P.curatorPassword, P.zipPassword, P.eraserIp, P.sessionKey, P.shutdownCode]) expect(all).not.toContain(value);
    expect(all).not.toMatch(namesBrick(P.brick));
  });

  it("the last forensics hint explains -P", () => {
    const last = hintTexts().forensics.at(-1)!;
    expect(last).toContain("unzip -P");
    expect(last).toContain("-P suivi du mot de passe");
  });
});
