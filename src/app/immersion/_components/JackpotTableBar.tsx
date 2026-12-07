"use client";

// « Le Jackpot Souvenir » played on its slot machine in the casino room: the page decides, the machine shows. The
// visitor pulls the lever; the server pulls the reels (`play`), the machine turns its three reels onto the server's
// values (each reel's landing slot repainted unseen, casino-jackpot.ts), and only once the third reel has stopped do the
// screen, the words for screen readers and the chip count in the visit's bar tell the result (nothing is told before).

import { useCallback, useEffect, useRef, useState } from "react";
import { clientLogger } from "@/lib/logger/client";
import type { CasinoHook } from "../../(app)/table/_components/useCasino";
import type { TableCard, TableRoom } from "../../(app)/table/_lib/data/deck";
import { GAME_SOUND } from "../../(app)/table/_lib/sound";
import type { TableView } from "../../(app)/table/_lib/store/view";
import {
  JACKPOT_CREDIT,
  JACKPOT_KEYS,
  JACKPOT_START_FOCUS,
  PULL_SECONDS,
  REEL_STOPS,
  jackpotControls,
  jackpotKey,
  jackpotRefusedScreen,
  jackpotScreen,
  jackpotWords,
  reelValuesOf,
  type JackpotState,
} from "../_lib/casino-jackpot";
import { CASINO_OBJECTS } from "../_lib/casino";
import { seedOf } from "../_lib/casino-roulette";
import type { MuseumApi } from "../_three/engine";
import { CasinoTableBar, REFUSED, keyBelongsToPage } from "./CasinoTableBar";

const COMPONENT = "Musée · Casino des Souvenirs";
const NB = " ";

/** A phone held upright: the machine's screen is too small to read with the reels, so the camera rises to it after a pull. */
const PHONE_UPRIGHT = "(orientation: portrait) and (max-width: 639px)";

/** What the machine shows of a game: its last pull. Chips and cards owned do not move it. */
const jackpotSign = (v: TableView | null) => (v ? JSON.stringify(v.jackpot) : null);

type Props = {
  casino: CasinoHook;
  api: MuseumApi | null;
  touch: boolean;
  /** The deck and the rooms: the reels' values and what each pull meant. */
  cards: readonly TableCard[];
  rooms: readonly TableRoom[];
  /** Bumped by the page each time the reels of the machine stop. */
  landed: number;
  /** Gives the page the handler of the machine's lever clicked or tapped in the room (null: none any more). */
  bindRoomControls(handler: ((control: string) => void) | null): void;
  /**
   * Holds what the visit shows of the game (the chip count in its bar, the room's case and board) on the game before a
   * pull, until the reels stop (null: the game as the server last sent it).
   */
  holdView(view: TableView | null): void;
};

export function JackpotTableBar({ casino, api, touch, cards, rooms, landed, bindRoomControls, holdView }: Props) {
  const { view, busy, play, sound } = casino;
  const roomName = useCallback((slug: string) => rooms.find((r) => r.slug === slug)?.name ?? slug, [rooms]);
  /** The game the machine and its words show: the last one landed (not the server's newest, the reels still turning). */
  const [shown, setShown] = useState<TableView | null>(view);
  /** The server's answer to a pull, waiting for the reels to stop. */
  const [pending, setPending] = useState<TableView | null>(null);
  const [status, setStatus] = useState("");
  const [alert, setAlert] = useState<string | null>(null);
  /** The message of a pull the casino refused: the screen says it too, until the next pull (spec §5.1). */
  const [refused, setRefused] = useState<string | null>(null);
  /** The game whose last pull the reels rest on (not after a pull of this bar: the reels stopped there themselves). */
  const [restOn, setRestOn] = useState<TableView | null>(view);
  /** A pull of this bar is on its way to the server. */
  const [asking, setAsking] = useState(false);
  /** How many results this bar has told (each one, on a phone, sends the camera up to the screen). */
  const [told, setTold] = useState(0);
  // Read by the pull itself and by a landing that comes back during `jackpotTable` (before React renders again).
  const pendingRef = useRef<TableView | null>(null);
  const launching = useRef(false);
  /** The bar is still open: a server answer that comes back after it closed pulls nothing. */
  const alive = useRef(true);
  /** Each reel's « arret », waiting for its time: never heard after the bar has closed (left mid-pull) or a result told early. */
  const stops = useRef<number[]>([]);

  const stateOf = (game: TableView | null): JackpotState => ({ cards, roomName, result: game?.jackpot ?? null });

  /** The last pull's result shows only once it is in: never while a pull is asked for or the reels turn. */
  const hideResult = asking || pending !== null;
  const shownState: JackpotState = { ...stateOf(shown), result: hideResult ? null : (shown?.jackpot ?? null) };
  /** The screen as the machine shows it when no pull is refused. */
  const normalScreen = jackpotScreen(shownState);

  /** What the bar's last cleanup needs: the machine, the deck, the rooms and the screen it shows. */
  const leaving = useRef({ api, cards, roomName, holdView, normalScreen });
  useEffect(() => {
    leaving.current = { api, cards, roomName, holdView, normalScreen };
  });
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      clearStops();
      // Left while the reels turned: they have stopped at once (endInspect), so the screen shows that pull's result too.
      const left = pendingRef.current;
      const { api: machine, cards: deck, roomName: nameOf, holdView: hold, normalScreen: screenNow } = leaving.current;
      if (left?.jackpot) machine?.jackpotTable({ type: "screen", screen: jackpotScreen({ cards: deck, roomName: nameOf, result: left.jackpot }) });
      // Nothing ran: the screen leaves a refusal behind, and shows the game (the chance, or the last pull) as it is.
      else machine?.jackpotTable({ type: "screen", screen: screenNow });
      // ... and the visit shows the game as it is now.
      hold(null);
    };
  }, []);

  // The game arrives, or changes, without a pull of this bar (the first visit; a pull sent by a bar closed before its
  // answer came): the machine shows it at once, the reels at rest on that pull's values.
  if (view && !pending && !asking && jackpotSign(view) !== jackpotSign(shown)) {
    if (view.jackpot?.id !== shown?.jackpot?.id) setRestOn(view);
    setShown(view);
  }
  // The reels have stopped: now the machine tells the result.
  const [seenLanded, setSeenLanded] = useState(landed);
  if (landed !== seenLanded) {
    setSeenLanded(landed);
    if (pending) {
      setPending(null);
      setShown(pending);
      setStatus(jackpotWords(stateOf(pending)));
      setTold((n) => n + 1);
    }
  }
  useEffect(() => {
    pendingRef.current = pending;
  }, [pending]);

  /** The lever waits while a pull is on its way or the reels turn: never a second pull mid-pull. Chips do not lock it. */
  const locked = busy || asking || pending !== null;
  const controls = jackpotControls(locked);

  // Once nothing is on its way and the reels rest, the visit shows the game as it is (the chip count after the pull).
  useEffect(() => {
    if (!asking && !pending) holdView(null);
  }, [asking, pending, holdView]);
  // The reels at rest on the last pull's values, when the machine opens or shows a game it did not pull.
  useEffect(() => {
    if (restOn) api?.jackpotTable({ type: "rest", values: restOn.jackpot ? reelValuesOf(restOn.jackpot.reels, roomName) : null });
  }, [api, restOn, roomName]);
  // Whether the lever waits, and its light (the only control: always the one lit); on leaving, nothing stays lit.
  useEffect(() => {
    api?.jackpotTable({ type: "set", busy: locked, focus: JACKPOT_START_FOCUS });
    return () => api?.jackpotTable({ type: "set", busy: false, focus: null });
  }, [api, locked]);
  // The screen: the chance and the cost, or the last pull (once the reels have stopped); a refused pull, until the next one.
  const screen = refused ? jackpotRefusedScreen(refused) : normalScreen;
  const screenKey = JSON.stringify(screen);
  useEffect(() => {
    api?.jackpotTable({ type: "screen", screen: JSON.parse(screenKey) });
  }, [api, screenKey]);

  /** The casino's sounds never stop a pull: a sound that fails is logged, and the reels turn on. */
  const soundRef = useRef(sound);
  /** The pull the last result told: a card won (« jackpot ») or not (« perdu »). */
  const wonRef = useRef(shown?.jackpot?.card ?? null);
  useEffect(() => {
    soundRef.current = sound;
    wonRef.current = shown?.jackpot?.card ?? null;
  });
  const soundSafely = useCallback((name: Parameters<typeof sound>[0], seconds?: number) => {
    try {
      soundRef.current(name, seconds);
    } catch (error) {
      clientLogger.error(COMPONENT, "Son du jackpot 3D impossible", { error: error instanceof Error ? error.message : String(error), sound: name });
    }
  }, []);
  function clearStops() {
    for (const timer of stops.current) window.clearTimeout(timer);
    stops.current = [];
  }

  // A result is in: the camera leaves the reels for the machine and its screen; on a phone held upright, it rises to the
  // screen alone to read it (back down to the reels at the next pull). And the casino's sound for it: « jackpot » for a
  // card won, « perdu » otherwise.
  useEffect(() => {
    if (told === 0) return;
    api?.tableFocus(window.matchMedia(PHONE_UPRIGHT).matches ? "screen" : "table");
    soundSafely(wonRef.current ? "jackpot" : "perdu");
  }, [api, told, soundSafely]);

  function land(next: TableView) {
    // Told before the reels' own stop (the machine missing or failing): no « arret » after the result.
    clearStops();
    pendingRef.current = null;
    setPending(null);
    setShown(next);
    setStatus(jackpotWords(stateOf(next)));
    setTold((n) => n + 1);
  }

  /** A refused pull: the server's words in the live region, above the button and on the machine's screen. */
  function refuse(message: string) {
    setStatus(message);
    setAlert(message);
    setRefused(message);
  }

  async function pull() {
    launching.current = true;
    setAsking(true);
    setAlert(null);
    // Emptied first: the next result or refusal is a change, so it is said even when it is the same words again.
    setStatus("");
    setRefused(null);
    /** The server's answer once it waits for the reels: told at once if the machine fails while pulling. */
    let running: TableView | null = null;
    // The chip count in the visit's bar waits for the reels, as the screen does.
    holdView(view);
    try {
      sound("jeton");
      const result = await play({ type: "jackpot" });
      // The visitor left the machine meanwhile: no reel turns in an empty room (a bar opened again shows the game).
      if (!alive.current) return;
      const pulled = result.view?.jackpot;
      if (!result.ok || !result.view || !pulled) {
        // Refused (too few chips…): the server's words, on the screen too; the reels stay where they are.
        refuse(result.error ?? REFUSED);
        return;
      }
      if (!api) {
        land(result.view);
        return;
      }
      // Kept before the pull: with less motion, the reels stop during `jackpotTable` itself.
      running = result.view;
      pendingRef.current = result.view;
      setPending(result.view);
      // The motion is seeded by the pull's id: the same pull always turns the same way.
      api.jackpotTable({ type: "pull", values: reelValuesOf(pulled.reels, roomName), seed: seedOf(pulled.id) });
      // Stopped already (less motion) or a pull the machine did not take: nothing turns, the result is told now.
      if (api.state().table.landed) land(result.view);
      else {
        // The reels turn: the camera comes close to them and the lever, and back to the machine and its screen at the landing.
        api.tableFocus("pull");
        soundSafely(GAME_SOUND.jackpot, PULL_SECONDS);
        stops.current = REEL_STOPS.map((at) => window.setTimeout(() => soundSafely("arret"), at * 1000));
      }
    } catch (error) {
      clientLogger.error(COMPONENT, "Tirer le levier du jackpot 3D impossible", { error: error instanceof Error ? error.message : String(error) });
      if (!alive.current) return;
      // The server has pulled the reels already: the result is told now, so the lever never stays locked on reels that never stop.
      if (running) {
        if (pendingRef.current === running) land(running);
      } else refuse(`Le levier n’a pas pu être tiré${NB}: réessayez.`);
    } finally {
      launching.current = false;
      if (alive.current) setAsking(false);
    }
  }

  function run() {
    // The lever is refused while a move is on its way or the reels turn.
    if (busy || launching.current || pendingRef.current) return;
    void pull();
  }

  // The keys and the room's clicks reach the latest `run` (it reads this render's state).
  const runRef = useRef(run);
  useEffect(() => {
    runRef.current = run;
  });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || keyBelongsToPage(event)) return;
      if (!jackpotKey(event.code)) return;
      event.preventDefault();
      runRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => {
    bindRoomControls((id) => {
      if (id === JACKPOT_START_FOCUS) runRef.current();
    });
    return () => bindRoomControls(null);
  }, [bindRoomControls]);

  const words = shown || cards.length > 0 ? jackpotWords(shownState) : "Le jackpot s’allume…";
  return (
    <CasinoTableBar
      label={`${CASINO_OBJECTS.jackpot.name}, sur sa machine`}
      words={words}
      status={status}
      controls={controls}
      focus={JACKPOT_START_FOCUS}
      keys={JACKPOT_KEYS}
      touch={touch}
      onControl={(id) => {
        if (id === JACKPOT_START_FOCUS) run();
      }}
      onLeave={() => api?.endInspect()}
      alert={alert}
      // On a phone held upright, the screen in words: the chance and the cost, or the reels' values and what they meant.
      lesson={words}
      credit={JACKPOT_CREDIT}
    />
  );
}
