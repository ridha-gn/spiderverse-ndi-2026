// The casino's API (`POST /api/casino`, src/app/api/casino/route.ts), without the HTTP: a sealed state and an
// action in, a new sealed state and what the browser may see out.
//
// Replays: each token is used once. Sending the same token with the same action again (a retry after a lost
// answer) gives back the very same answer, so nothing is paid twice; sending it with another action is refused,
// so an old save cannot be replayed to try a different bet. This memory is kept per server instance for a few
// minutes: an honest limit of a casino with no database, written down in the README.

import { randomInt, randomUUID } from "node:crypto";
import { tableCards, type TableCard } from "../data/deck";
import type { AchievementId } from "../games/progress";
import { seeded } from "../rng";
import { act, parseAction, type Action } from "../store/actions";
import { parseTable, initialTable } from "../store/state";
import { viewOf, type TableView } from "../store/view";
import { fingerprint, open, seal } from "./token";

const NB = " ";

export type CasinoReply = { status: number; body: { token?: string; view?: TableView; unlocked?: AchievementId[]; notice?: string; error?: string } };

const REPLAY_MS = 10 * 60_000;
const REPLAY_MAX = 2000;
const used = new Map<string, { action: string; reply: CasinoReply; at: number }>();

function remember(token: string, action: string, reply: CasinoReply) {
  const now = Date.now();
  if (used.size >= REPLAY_MAX) {
    for (const [k, v] of used) if (now - v.at > REPLAY_MS || used.size >= REPLAY_MAX) used.delete(k);
  }
  used.set(token, { action, reply, at: now });
}

let deckCache: TableCard[] | null = null;
const deck = () => (deckCache ??= tableCards());

export type HandleOptions = { key: Buffer; rngSeed?: number; newId?: () => string };

/** One request: `{ token, action }`. */
export function handleCasino(body: unknown, options: HandleOptions): CasinoReply {
  const input = body && typeof body === "object" ? (body as { token?: unknown; action?: unknown }) : {};
  const action: Action | null = parseAction(input.action);
  if (!action) return { status: 400, body: { error: "Demande incomplète." } };
  const token = typeof input.token === "string" && input.token.length > 0 ? input.token : null;
  const cards = deck();

  const print = token ? fingerprint(token) : null;
  const actionKey = JSON.stringify(action);
  if (print) {
    const seen = used.get(print);
    if (seen && Date.now() - seen.at <= REPLAY_MS) {
      if (seen.action === actionKey) return seen.reply;
      return { status: 409, body: { error: `Cette partie a déjà continué${NB}: rechargez la page pour la retrouver.` } };
    }
  }

  const opened = token ? open(token, options.key) : null;
  const unreadable = token !== null && opened === null;
  const before = opened ? parseTable(opened, cards) : initialTable();
  const rng = seeded(options.rngSeed ?? randomInt(2 ** 31));
  const result = act(before, action, { deck: cards, rng, newId: options.newId ?? (() => randomUUID()), fresh: token === null || unreadable });

  const notice = unreadable ? `Votre partie n’a pas pu être relue${NB}: une nouvelle partie commence, avec ${before.chips} jetons.` : undefined;
  if (result.error) {
    // Nothing changed: the same token stays valid.
    return { status: result.error.status, body: { error: result.error.message, view: viewOf(before, cards), ...(token && !unreadable ? { token } : {}) } };
  }
  // A plain look changes nothing: the token is sent back as it is, and is not used up.
  if (action.type === "hello" && token && !unreadable) return { status: 200, body: { token, view: viewOf(before, cards) } };

  const reply: CasinoReply = {
    status: 200,
    body: { token: seal(result.table, options.key), view: viewOf(result.table, cards), unlocked: result.unlocked, ...(notice ? { notice } : {}) },
  };
  if (print && !unreadable) remember(print, actionKey, reply);
  return reply;
}

/** For tests: forget the tokens already used. */
export function forgetReplays() {
  used.clear();
}
