"use client";

// « Poker des Souvenirs » played at its big oval table in the casino room, on a computer: the page decides, the table
// shows. Nova's card slides out of the shoe (`poker-deal`); the visitor bets (1 2 3, the stack, or the chips dragged
// onto a zone) and answers (C / B, a zone clicked, or the card dropped on « Je te crois » or « Je détecte un bluff »).
// The server judges (`poker-answer`); the card turns over on its zone, the chips go to the house or come back with the
// gain, and only then do the screen, the words for screen readers and the chip count in the visit's bar tell the result
// (nothing is told before).

import { useCallback, useEffect, useRef, useState } from "react";
import { clientLogger } from "@/lib/logger/client";
import type { CasinoHook } from "../../(app)/table/_components/useCasino";
import type { TableCard } from "../../(app)/table/_lib/data/deck";
import type { PokerCall } from "../../(app)/table/_lib/games/poker";
import { maxBet } from "../../(app)/table/_lib/games/table";
import { GAME_SOUND } from "../../(app)/table/_lib/sound";
import type { TableView } from "../../(app)/table/_lib/store/view";
import {
  POKER_KEYS,
  nextBet,
  pokerControlIntent,
  pokerControls,
  pokerFace,
  pokerKey,
  pokerIdleScreen,
  pokerRefusedScreen,
  pokerScreen,
  pokerStartFocus,
  pokerWords,
  type PokerCardInfo,
  type PokerControlId,
  type PokerIntent,
  type PokerPhase,
  type PokerPiece,
  type PokerState,
} from "../_lib/casino-poker";
import { CASINO_OBJECTS } from "../_lib/casino";
import type { MuseumApi } from "../_three/engine";
import { CasinoTableBar, REFUSED, keyBelongsToPage } from "./CasinoTableBar";

const COMPONENT = "Musée · Casino des Souvenirs";
const NB = " ";

const CONTROL_IDS: readonly string[] = pokerControls("aucune", 1, 3, false).map((c) => c.id);
const isPokerControl = (id: string): id is PokerControlId => CONTROL_IDS.includes(id);

/** What the table shows of a game: its hand (Nova's statement, the answer). Chips and cards owned do not move it. */
const pokerSign = (v: TableView | null) => (v ? JSON.stringify(v.poker) : null);

/** What the table needs of a card of the deck. */
const infoOf = (card: TableCard): PokerCardInfo => ({ title: card.title, roomName: card.roomName, year: card.year, kind: card.kind, rarity: card.rarity, seed: card.seed });

type Props = {
  casino: CasinoHook;
  api: MuseumApi | null;
  touch: boolean;
  /** Bumped by the page each time the card of the table has turned over and the chips have moved. */
  landed: number;
  /** Gives the page the handler of the table's controls clicked in the room (null: none any more). */
  bindRoomControls(handler: ((control: string) => void) | null): void;
  /** Gives the page the handler of a piece put down on the felt after a drag (null: none any more). */
  bindDrops(handler: ((piece: PokerPiece, zone: PokerCall | null) => void) | null): void;
  /**
   * Holds what the visit shows of the game (the chip count in its bar, the room's case and board) on the game before an
   * answer, until the card has turned and the chips have moved (null: the game as the server last sent it).
   */
  holdView(view: TableView | null): void;
};

export function PokerTableBar({ casino, api, touch, landed, bindRoomControls, bindDrops, holdView }: Props) {
  const { view, busy, byId, play, sound } = casino;
  /** The game the table and its words show: the last one landed (not the server's newest, the card still turning). */
  const [shown, setShown] = useState<TableView | null>(view);
  /** The server's answer, waiting for the card to turn and the chips to move. */
  const [pending, setPending] = useState<TableView | null>(null);
  const [status, setStatus] = useState("");
  const [alert, setAlert] = useState<string | null>(null);
  /** The message of a move the casino refused: the screen says it too, until the next move (spec §5.1). */
  const [refused, setRefused] = useState<string | null>(null);
  /** The game whose hand the table rests on (not after a deal or an answer of this bar: the table moved there itself). */
  const [restOn, setRestOn] = useState<TableView | null>(view);
  /** A deal or an answer of this bar is on its way to the server. */
  const [asking, setAsking] = useState(false);
  /** How many results this bar has told (each one is heard: « gagne » or « perdu »). */
  const [told, setTold] = useState(0);
  /** The bet chosen (1 2 3, the stack); what is staked never goes above what the chips allow. */
  const [bet, setBet] = useState(1);
  /** Nova's hint asked for this hand. */
  const [hint, setHint] = useState(false);
  const [focus, setFocus] = useState<PokerControlId>(pokerStartFocus(view?.poker?.phase === "annonce" ? "annonce" : "aucune"));
  // Read by the answer itself and by a landing that comes back during `pokerTable` (before React renders again).
  const pendingRef = useRef<TableView | null>(null);
  const launching = useRef(false);
  /** The bar is still open: a server answer that comes back after it closed moves nothing. */
  const alive = useRef(true);

  const stateOf = useCallback(
    (game: TableView | null, chosen: number, asked: boolean): PokerState => {
      const hand = game?.poker ?? null;
      const card = hand ? byId.get(hand.card) : undefined;
      return { hand: hand && card ? hand : null, card: card ? infoOf(card) : null, bet: chosen, hint: asked };
    },
    [byId],
  );

  const maxStake = maxBet(shown?.chips ?? 1);
  const stake = Math.min(bet, maxStake);
  const shownState = stateOf(shown, stake, hint);
  /** The hand as the table plays it: none, announced, or revealed (the answer shows only once it has landed). */
  const phase: PokerPhase = shownState.hand?.phase ?? "aucune";
  /** The screen as the table shows it when no move is refused. */
  const normalScreen = pokerScreen(shownState);

  /** What the bar's last cleanup needs: the table, the hand's state and the screen it leaves (no hand: the idle screen, which
   *  names no key, since the keys leave with the bar). */
  const leftScreen = shownState.hand ? normalScreen : pokerIdleScreen();
  const leaving = useRef({ api, stateOf, holdView, leftScreen });
  useEffect(() => {
    leaving.current = { api, stateOf, holdView, leftScreen };
  });
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      // Left while the card turned: it has landed at once (endInspect), so the screen shows that answer's result too.
      const left = pendingRef.current;
      const { api: table, stateOf: state, holdView: hold, leftScreen: screenNow } = leaving.current;
      if (left?.poker) table?.pokerTable({ type: "screen", screen: pokerScreen(state(left, left.poker.outcome?.bet ?? 1, false)) });
      // Nothing ran: the screen leaves a refusal behind, and shows the hand as it is.
      else table?.pokerTable({ type: "screen", screen: screenNow });
      // ... and the visit shows the game as it is now.
      hold(null);
    };
  }, []);

  // The game arrives, or changes, without a move of this bar (the first visit; an answer sent by a bar closed before it
  // came back; the web page played meanwhile): the table shows it at once, the card where that hand leaves it.
  if (view && !pending && !asking && pokerSign(view) !== pokerSign(shown)) {
    if (view.poker?.id !== shown?.poker?.id) setHint(false);
    setRestOn(view);
    setShown(view);
  }
  // The card has turned and the chips have moved: now the table tells the result.
  const [seenLanded, setSeenLanded] = useState(landed);
  if (landed !== seenLanded) {
    setSeenLanded(landed);
    if (pending) {
      setPending(null);
      setShown(pending);
      setStatus(pokerWords(stateOf(pending, stake, hint)));
      setFocus("donner");
      setTold((n) => n + 1);
    }
  }
  useEffect(() => {
    pendingRef.current = pending;
  }, [pending]);

  /** Every control waits while a move is on its way or the card turns: never a second answer mid-answer. */
  const locked = busy || asking || pending !== null;
  const controls = pokerControls(phase, stake, maxStake, locked);

  // Once nothing is on its way and the card rests, the visit shows the game as it is (the chip count after the answer).
  useEffect(() => {
    if (!asking && !pending) holdView(null);
  }, [asking, pending, holdView]);
  // The bet the table shows (read when it rests on a hand it did not deal).
  const stakeRef = useRef(stake);
  useEffect(() => {
    stakeRef.current = stake;
  });
  // The card where its hand leaves it, when the table opens or shows a hand it did not deal: in the shoe (no hand), on
  // the felt face up (announced), or turned over on the zone answered (revealed).
  useEffect(() => {
    if (!restOn) return;
    const hand = restOn.poker;
    const card = hand ? byId.get(hand.card) : undefined;
    const face = hand && card ? pokerFace(infoOf(card), hand.phase === "revele") : null;
    api?.pokerTable({ type: "rest", face, bet: stakeRef.current, call: hand?.phase === "revele" ? hand.call : null });
  }, [api, restOn, byId]);
  // The chips bet slide from the stack (the table keeps them where they are while held or while the card turns).
  useEffect(() => {
    api?.pokerTable({ type: "bet", bet: stake });
  }, [api, stake]);
  // Whether the controls wait, and the lit control; on leaving, nothing stays lit.
  useEffect(() => {
    api?.pokerTable({ type: "set", busy: locked, focus });
    return () => api?.pokerTable({ type: "set", busy: false, focus: null });
  }, [api, locked, focus]);
  // The screen: Nova's statement and the bet, or the verdict (once the card has turned); a refused move, until the next one.
  const screen = refused ? pokerRefusedScreen(refused) : normalScreen;
  const screenKey = JSON.stringify(screen);
  useEffect(() => {
    api?.pokerTable({ type: "screen", screen: JSON.parse(screenKey) });
  }, [api, screenKey]);

  /** The casino's sounds never stop a move: a sound that fails is logged, and the table plays on. */
  const soundRef = useRef(sound);
  /** The answer the last result told: right (« gagne ») or not (« perdu »). */
  const rightRef = useRef(shown?.poker?.outcome?.right ?? false);
  useEffect(() => {
    soundRef.current = sound;
    rightRef.current = shown?.poker?.outcome?.right ?? false;
  });
  const soundSafely = useCallback((name: Parameters<typeof sound>[0], seconds?: number) => {
    try {
      soundRef.current(name, seconds);
    } catch (error) {
      clientLogger.error(COMPONENT, "Son du poker 3D impossible", { error: error instanceof Error ? error.message : String(error), sound: name });
    }
  }, []);
  // A result is in: the casino's sound for it, as on the poker's page.
  useEffect(() => {
    if (told > 0) soundSafely(rightRef.current ? "gagne" : "perdu");
  }, [told, soundSafely]);

  function land(next: TableView) {
    pendingRef.current = null;
    setPending(null);
    setShown(next);
    setStatus(pokerWords(stateOf(next, stake, hint)));
    setFocus("donner");
    setTold((n) => n + 1);
  }

  /** A refused move: the server's words in the live region, above the buttons and on the table's screen. */
  function refuse(message: string) {
    setStatus(message);
    setAlert(message);
    setRefused(message);
  }

  /** Before a move: the last refusal goes, and the status is emptied (the next words are a change, even the same ones). */
  function begin() {
    launching.current = true;
    setAsking(true);
    setAlert(null);
    setStatus("");
    setRefused(null);
  }

  async function deal() {
    begin();
    try {
      sound("jeton");
      const result = await play({ type: "poker-deal" });
      // The visitor left the table meanwhile: nothing is dealt in an empty room (a bar opened again shows the hand).
      if (!alive.current) return;
      const hand = result.view?.poker;
      const card = hand ? byId.get(hand.card) : undefined;
      if (!result.ok || !result.view || !hand || !card || hand.phase !== "annonce") {
        refuse(result.error ?? REFUSED);
        return;
      }
      // The card slides out of the shoe, face up: its title and its room, never its year nor its kind.
      setShown(result.view);
      setHint(false);
      setFocus(pokerStartFocus("annonce"));
      api?.pokerTable({ type: "deal", face: pokerFace(infoOf(card), false) });
      setStatus(pokerWords(stateOf(result.view, stake, false)));
      soundSafely(GAME_SOUND.poker);
    } catch (error) {
      clientLogger.error(COMPONENT, "Donner une main du poker 3D impossible", { error: error instanceof Error ? error.message : String(error) });
      if (alive.current) refuse(`Nova n’a pas pu donner de carte${NB}: réessayez.`);
    } finally {
      launching.current = false;
      if (alive.current) setAsking(false);
    }
  }

  async function answer(call: PokerCall) {
    const hand = shown?.poker;
    const card = hand ? byId.get(hand.card) : undefined;
    if (!hand || !card || hand.phase !== "annonce") return;
    const info = infoOf(card);
    begin();
    /** The server's answer once it waits for the card: told at once if the table fails while turning it. */
    let running: TableView | null = null;
    // The chip count in the visit's bar waits for the card and the chips, as the screen does.
    holdView(view);
    try {
      sound("carte");
      const result = await play({ type: "poker-answer", game: hand.id, call, bet: stake });
      // The visitor left the table meanwhile: no card turns in an empty room (a bar opened again shows the answer).
      if (!alive.current) return;
      const after = result.view?.poker;
      if (!result.ok || !result.view || !after?.outcome || after.phase !== "revele") {
        // Refused (a bet above the maximum, a stale hand…): the server's words, on the screen too; the card and the
        // chips go back where the hand left them.
        refuse(result.error ?? REFUSED);
        api?.pokerTable({ type: "rest", face: pokerFace(info, false), bet: stake, call: null });
        return;
      }
      if (!api) {
        land(result.view);
        return;
      }
      // Kept before the answer: with less motion, the card lands during `pokerTable` itself.
      running = result.view;
      pendingRef.current = result.view;
      setPending(result.view);
      const { right, bet: staked } = after.outcome;
      api.pokerTable({ type: "answer", call, face: pokerFace(info, true), right, gain: right ? staked : 0 });
      // Landed already (less motion) or an answer the table did not take: nothing turns, the result is told now.
      if (api.state().table.landed) land(result.view);
    } catch (error) {
      clientLogger.error(COMPONENT, "Répondre au poker 3D impossible", { error: error instanceof Error ? error.message : String(error), call });
      if (!alive.current) return;
      // The server has judged already: the result is told now, so the controls never stay locked on a card that never lands.
      if (running) {
        if (pendingRef.current === running) land(running);
      } else {
        refuse(`La réponse n’a pas pu être envoyée${NB}: réessayez.`);
        api?.pokerTable({ type: "rest", face: pokerFace(info, false), bet: stake, call: null });
      }
    } finally {
      launching.current = false;
      if (alive.current) setAsking(false);
    }
  }

  /** A bet chosen: the chips slide, the screen says it; the last refusal goes. */
  function chooseBet(k: number) {
    setRefused(null);
    setAlert(null);
    setBet(k);
    if (k !== stake) soundSafely("jeton");
  }

  function run(intent: PokerIntent) {
    if (intent.type === "move") {
      const enabled = controls.filter((c) => !c.disabled);
      if (enabled.length === 0) return;
      const at = enabled.findIndex((c) => c.id === focus);
      const next = at < 0 ? (intent.by > 0 ? 0 : enabled.length - 1) : (at + intent.by + enabled.length) % enabled.length;
      setFocus(enabled[next].id as PokerControlId);
      return;
    }
    // Every control is refused while a move is on its way or the card turns.
    if (busy || launching.current || pendingRef.current) return;
    if (intent.type === "activate") {
      if (controls.find((c) => c.id === focus)?.disabled === false) run(pokerControlIntent(focus));
    } else if (intent.type === "deal") {
      if (phase !== "annonce") void deal();
    } else if (phase !== "annonce") {
      return;
    } else if (intent.type === "bet") {
      if (intent.bet <= maxStake) chooseBet(intent.bet);
    } else if (intent.type === "hint") {
      setRefused(null);
      setAlert(null);
      setHint(true);
    } else {
      void answer(intent.call);
    }
  }

  /** A click on the visitor's stack: one chip more, back to one past the maximum. */
  function cycleBet() {
    if (busy || launching.current || pendingRef.current || phase !== "annonce") return;
    chooseBet(nextBet(stake, maxStake));
  }

  /** A piece put down on the felt: the card on a zone answers; the chips stay where they were put (the bet unchanged). */
  function dropped(piece: PokerPiece, zone: PokerCall | null) {
    if (piece === "chips") {
      soundSafely("jeton");
      return;
    }
    if (zone) run({ type: "answer", call: zone });
  }

  // A hand is always waiting when the visitor sits down (asked once: a refusal is shown, not retried in a loop).
  const needsHand = view !== null && (!view.poker || !byId.get(view.poker.card));
  const dealt = useRef(false);

  // The keys, the room's clicks and the drops reach the latest handlers (they read this render's state).
  const handlers = useRef({ run, cycleBet, dropped, deal });
  useEffect(() => {
    handlers.current = { run, cycleBet, dropped, deal };
  });
  useEffect(() => {
    if (!needsHand || dealt.current) return;
    dealt.current = true;
    void handlers.current.deal();
  }, [needsHand]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || keyBelongsToPage(event)) return;
      const intent = pokerKey(event.code);
      if (!intent) return;
      event.preventDefault();
      handlers.current.run(intent);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => {
    bindRoomControls((id) => {
      if (id === "mise") handlers.current.cycleBet();
      else if (isPokerControl(id)) handlers.current.run(pokerControlIntent(id));
    });
    return () => bindRoomControls(null);
  }, [bindRoomControls]);
  useEffect(() => {
    bindDrops((piece, zone) => handlers.current.dropped(piece, zone));
    return () => bindDrops(null);
  }, [bindDrops]);

  const words = shown ? pokerWords(shownState) : "Nova mélange ses souvenirs…";
  return (
    <CasinoTableBar
      label={`${CASINO_OBJECTS.poker.name}, à sa table`}
      words={words}
      status={status}
      controls={controls}
      focus={focus}
      keys={POKER_KEYS}
      touch={touch}
      onControl={(id) => {
        if (isPokerControl(id)) run(pokerControlIntent(id));
      }}
      onFocusControl={(id) => {
        if (isPokerControl(id)) setFocus(id);
      }}
      onLeave={() => api?.endInspect()}
      alert={alert}
    />
  );
}
