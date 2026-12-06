// Server only. Every move of the game as a plain function: the state in, the new state and what to say out.
// The route handlers only read the request, call one of these, and seal the new state in the cookie. The
// order is enforced here (each challenge opens the next) and every answer is judged here, against values
// derived from the key, compared in constant time.

import { createHash, timingSafeEqual } from "node:crypto";
import { HINTS_PER_CHALLENGE, type ChallengeId } from "../game";
import type { Evidence } from "./evidence";
import { connections, isIpv4, legitimate } from "./firewall";
import { FW_MAX, elapsed, failed, freshState, meter, type State } from "./session";
import type { Puzzle } from "./secrets";
import { PLUG_MESSAGES, complete, run, type TerminalResult } from "./terminal";

export type Outcome<T = object> = { state: State; ok: boolean; message?: string; status?: number } & Partial<T>;

/** Equal, without telling by its timing how much of the answer was right. */
export function same(given: string, expected: string): boolean {
  const a = createHash("sha256").update(given).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

const NB = " ";

/** Why this move cannot be played now, or null. */
export function blocked(state: State, now: number): string | null {
  if (state.t0 === null) return "La partie n’a pas commencé.";
  if (state.fin !== null) return "La mission est déjà accomplie.";
  if (failed(state, now)) return "La Jauge de l’Oubli est à zéro\u00a0: recommencez la mission.";
  return null;
}

const refuse = (state: State, message: string, status = 409): Outcome => ({ state, ok: false, message, status });
const wrong = (state: State, message: string): Outcome => ({ state: { ...state, wrong: state.wrong + 1 }, ok: false, message });

export function start(state: State, now: number, noTimer: boolean): Outcome {
  if (state.t0 !== null) return { state, ok: true };
  return { state: { ...state, t0: now, nt: noTimer, frozen: 100 }, ok: true };
}

export const reset = (): Outcome => ({ state: freshState(), ok: true });

/** No-timer mode, for those who need it: the meter stops where it is, for the rest of the game, and the score has no time part. */
export function noTimer(state: State, now: number): Outcome {
  if (state.t0 === null) return { state: { ...state, nt: true }, ok: true };
  if (state.nt) return { state, ok: true };
  if (failed(state, now)) return refuse(state, "La Jauge de l’Oubli est déjà à zéro.");
  return { state: { ...state, nt: true, frozen: Math.round(meter(state, now) * 100) / 100 }, ok: true };
}

/** The judges' shortcut: the three equipments solved, in this browser only, without a score. The door still wants its code. */
export function jury(puzzle: Puzzle, now: number): Outcome {
  const state = freshState();
  return {
    state: {
      ...state,
      t0: now,
      nt: true,
      jury: true,
      stage: { web: true, gate: true, forensics: true, network: true, exit: false },
      dock: { plugged: true, mounted: "ro", extracted: true, unzipped: true },
      fw: [puzzle.eraserIp],
    },
    ok: true,
  };
}

const unlocked = (state: State, id: ChallengeId) => (id === "web" ? true : id === "forensics" ? state.stage.web : state.stage.forensics);

export function hint(state: State, now: number, id: ChallengeId): Outcome {
  const why = blocked(state, now);
  if (why) return refuse(state, why);
  if (!unlocked(state, id)) return refuse(state, "Cet équipement est encore verrouillé.");
  if (state.stage[id]) return refuse(state, "Ce défi est déjà résolu.");
  if (state.hints[id] >= HINTS_PER_CHALLENGE) return refuse(state, "Les trois indices sont déjà affichés.");
  return { state: { ...state, hints: { ...state.hints, [id]: state.hints[id] + 1 } }, ok: true };
}

/** Web Security: the admin portal's login. */
export function login(state: State, now: number, p: Puzzle, user: string, password: string): Outcome {
  const why = blocked(state, now);
  if (why) return refuse(state, why);
  if (state.stage.web) return { state, ok: true };
  const userOk = same(user.trim().toLowerCase(), p.curatorLogin);
  const passOk = same(password.trim(), p.curatorPassword);
  if (!(userOk && passOk)) return wrong(state, "Identifiant ou mot de passe incorrect.");
  return { state: { ...state, stage: { ...state.stage, web: true } }, ok: true };
}

/** The archive lockers: is the USB key in locker n? Not a challenge, so a wrong locker costs nothing. */
export function brick(state: State, now: number, p: Puzzle, n: number): Outcome {
  const why = blocked(state, now);
  if (why) return refuse(state, why);
  if (!state.stage.web) return refuse(state, `Les casiers restent fermés tant que le portail des Archives n’est pas ouvert.`);
  if (state.stage.gate) return { state, ok: true };
  if (n !== p.brick) return { state, ok: false, message: `Pas de clé dans le casier n°${NB}${n}.` };
  return { state: { ...state, stage: { ...state.stage, gate: true } }, ok: true };
}

/** The USB key goes into the forensic station's dock. */
export function plug(state: State, now: number): Outcome<{ output: string }> {
  const why = blocked(state, now);
  if (why) return refuse(state, why);
  if (!state.stage.gate) return refuse(state, "Vous n’avez pas encore la clé de preuve.");
  if (state.dock.plugged) return { state, ok: true, output: "" };
  return { state: { ...state, dock: { ...state.dock, plugged: true } }, ok: true, output: PLUG_MESSAGES };
}

export function terminal(
  state: State,
  now: number,
  p: Puzzle,
  evidence: Evidence,
  line: string,
  password?: string,
  cwd?: string,
): Outcome<{ output: string; prompt: TerminalResult["prompt"]; cwd: string }> {
  const why = blocked(state, now);
  if (why) return refuse(state, why);
  if (!state.stage.gate) return refuse(state, "Vous n’avez pas encore la clé de preuve.");
  const result = run(line, { puzzle: p, evidence, dock: state.dock, elapsed: elapsed(state, now) }, password, cwd);
  const next = { ...state, dock: result.dock, wrong: state.wrong + (result.wrong ? 1 : 0) };
  return { state: next, ok: !result.wrong, output: result.output, prompt: result.prompt, cwd: result.cwd };
}

/** Tab at the forensic station: the candidates for the last word. Changes nothing. */
export function completeLine(state: State, now: number, p: Puzzle, evidence: Evidence, line: string, cwd?: string): Outcome<{ candidates: string[] }> {
  const why = blocked(state, now);
  if (why) return refuse(state, why);
  if (!state.stage.gate) return refuse(state, "Vous n’avez pas encore la clé de preuve.");
  return { state, ok: true, candidates: complete(line, { puzzle: p, evidence, dock: state.dock }, cwd) };
}

/** « SK-7c2a 9d41-b3e0 » and « sk7c2a9d41b3e0 » are the same key. */
export const sessionKeyDigits = (value: string) => value.toUpperCase().replace(/^\s*SK/, "").replace(/[^0-9A-F]/g, "");

/** Digital Forensics: The Eraser's session key, read in its own log. */
export function evidenceAnswer(state: State, now: number, p: Puzzle, key: string): Outcome {
  const why = blocked(state, now);
  if (why) return refuse(state, why);
  if (!state.stage.gate) return refuse(state, "Vous n’avez pas encore la clé de preuve.");
  if (state.stage.forensics) return { state, ok: true };
  if (!state.dock.unzipped) return refuse(state, "La clé de session se trouve dans un fichier que vous n’avez pas encore extrait de la preuve.");
  if (!same(sessionKeyDigits(key), sessionKeyDigits(p.sessionKey))) {
    return wrong(state, "Ce n’est pas la clé de session de L’Effaceur. Relisez son journal.");
  }
  return { state: { ...state, stage: { ...state.stage, forensics: true } }, ok: true };
}

/** Network Security: a DENY rule at the firewall. The right address cuts The Eraser's channel. */
export function block(state: State, now: number, p: Puzzle, ip: string): Outcome {
  const why = blocked(state, now);
  if (why) return refuse(state, why);
  if (!state.stage.forensics) return refuse(state, "Le pare-feu reste verrouillé tant que la preuve n’est pas analysée.");
  const address = ip.trim();
  if (!isIpv4(address)) return refuse(state, `«${NB}${address.slice(0, 20)}${NB}» n’est pas une adresse IPv4 (quatre nombres de 0 à 255).`, 400);
  if (state.fw.includes(address)) return { state, ok: state.stage.network, message: "Cette règle existe déjà." };
  if (same(address, p.eraserIp)) {
    return { state: { ...state, fw: [...state.fw, address], stage: { ...state.stage, network: true } }, ok: true };
  }
  if (legitimate(p).includes(address)) {
    return wrong(state, `Règle refusée\u00a0: ${address} est un service légitime du musée. Le bloquer couperait les visiteurs ou les sauvegardes.`);
  }
  if (state.fw.length >= FW_MAX) return refuse(state, "Trop de règles ajoutées cette nuit\u00a0: relisez le journal de L’Effaceur.");
  const known = connections(p).some((c) => c.source === address || c.destination === address);
  return {
    state: { ...state, fw: [...state.fw, address] },
    ok: false,
    message: known
      ? `Règle ajoutée : ${address} est bloquée… mais le canal de L’Effaceur reste ouvert. Ce n’était pas son adresse.`
      : `Règle ajoutée, mais aucune connexion de cette nuit ne passe par ${address}.`,
  };
}

/** The exit door: the shutdown code. */
export function exit(state: State, now: number, p: Puzzle, code: string): Outcome {
  const why = blocked(state, now);
  if (why) return refuse(state, why);
  if (!state.stage.network) return refuse(state, "La porte attend un code que vous n’avez pas encore.");
  if (!same(code.replace(/\D/g, ""), p.shutdownCode)) return wrong(state, "Code refusé. La porte reste verrouillée.");
  return { state: { ...state, stage: { ...state.stage, exit: true }, fin: now }, ok: true };
}
