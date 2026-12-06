"use client";

// « La Roulette Souvenir » played on its table in the casino room: the page decides, the table shows. The visitor
// chooses a period (the two chips slide onto its zone of the felt), then launches the ball; the server draws the card
// (`play`), the table spins the ball into a pocket of that period (spinSlot), and only once it has settled do the
// screen, the words for screen readers and the chip count in the visit's bar tell the result (nothing is told before).

import { useEffect, useMemo, useRef, useState } from "react";
import { clientLogger } from "@/lib/logger/client";
import type { CasinoHook } from "../../(app)/table/_components/useCasino";
import type { TableCard, TableRoom } from "../../(app)/table/_lib/data/deck";
import type { PeriodId } from "../../(app)/table/_lib/games/roulette";
import { GAME_SOUND } from "../../(app)/table/_lib/sound";
import type { TableView } from "../../(app)/table/_lib/store/view";
import {
  ROULETTE_CREDIT,
  ROULETTE_KEYS,
  ROULETTE_START_FOCUS,
  SPIN_SECONDS,
  rouletteControlIntent,
  rouletteControls,
  rouletteKey,
  rouletteRefusedScreen,
  rouletteScreen,
  rouletteWords,
  spinSlot,
  type RouletteControlId,
  type RouletteIntent,
  type RouletteState,
} from "../_lib/casino-roulette";
import { CASINO_OBJECTS } from "../_lib/casino";
import type { MuseumApi } from "../_three/engine";
import { CasinoTableBar, REFUSED, keyBelongsToPage } from "./CasinoTableBar";

const COMPONENT = "Musée · Casino des Souvenirs";
/** A launch with no period chosen yet. */
const CHOOSE_FIRST = "Choisissez d’abord une période.";
const NB = " ";

const CONTROL_IDS: readonly string[] = rouletteControls(null, false).map((c) => c.id);
const isRouletteControl = (id: string): id is RouletteControlId => CONTROL_IDS.includes(id);

/** A phone held upright: the table's screen is too small to read with the wheel, so the camera rises to it after a spin. */
const PHONE_UPRIGHT = "(orientation: portrait) and (max-width: 639px)";

/** What the table shows of a game: its last spin and the cards owned (the odds of a new card). Chips do not move it. */
const rouletteSign = (v: TableView | null) => (v ? JSON.stringify([v.roulette, Object.keys(v.collection)]) : null);

type Props = {
  casino: CasinoHook;
  api: MuseumApi | null;
  touch: boolean;
  /** The deck and the rooms: the odds of each period. */
  cards: readonly TableCard[];
  rooms: readonly TableRoom[];
  /** Bumped by the page each time the ball of the table lands. */
  landed: number;
  /** Gives the page the handler of the table's controls clicked or tapped in the room (null: none any more). */
  bindRoomControls(handler: ((control: string) => void) | null): void;
  /**
   * Holds what the visit shows of the game (the chip count in its bar, the room's case and board) on the game before a
   * spin, until the ball lands (null: the game as the server last sent it).
   */
  holdView(view: TableView | null): void;
};

export function RouletteTableBar({ casino, api, touch, cards, rooms, landed, bindRoomControls, holdView }: Props) {
  const { view, busy, play, sound } = casino;
  const slugs = useMemo(() => rooms.map((r) => r.slug), [rooms]);
  /** The period the chips lie on: the last one played when the table opens, or none yet. */
  const [period, setPeriod] = useState<PeriodId | null>(view?.roulette?.period ?? null);
  /** With a period already chosen, « Entrée » launches again at once. */
  const [focus, setFocus] = useState<RouletteControlId>(view?.roulette ? "lancer" : ROULETTE_START_FOCUS);
  /** The game the table and its words show: the last one landed (not the server's newest, the ball still running). */
  const [shown, setShown] = useState<TableView | null>(view);
  /** The server's answer to a launch, waiting for the ball to land. */
  const [pending, setPending] = useState<TableView | null>(null);
  const [status, setStatus] = useState("");
  const [alert, setAlert] = useState<string | null>(null);
  /** The message of a spin the casino refused: the screen says it too, until the next choice or launch (spec §5.1). */
  const [refused, setRefused] = useState<string | null>(null);
  /** The game whose last spin the ball rests on (not after a spin of this bar: the ball landed there itself). */
  const [restOn, setRestOn] = useState<TableView | null>(view);
  /** A launch of this bar is on its way to the server. */
  const [asking, setAsking] = useState(false);
  /** How many results this bar has told (each one, on a phone, sends the camera up to the screen). */
  const [told, setTold] = useState(0);
  /** A period chosen since the last result (even the same one): the screen shows its odds, not that result's card (§5.6). */
  const [choosing, setChoosing] = useState(false);
  // Read by the launch itself and by a landing that comes back during `rouletteTable` (before React renders again).
  const pendingRef = useRef<TableView | null>(null);
  const launching = useRef(false);
  /** The bar is still open: a server answer that comes back after it closed spins nothing. */
  const alive = useRef(true);

  const stateOf = (game: TableView | null, chosen: PeriodId | null): RouletteState => ({
    cards,
    rooms: slugs,
    owned: game ? Object.keys(game.collection) : [],
    period: chosen,
    result: game?.roulette ?? null,
  });

  /** The card of the last result shows only once it is in, and until a period is chosen again: never during a spin. */
  const hideResult = choosing || asking || pending !== null;
  const shownState: RouletteState = { ...stateOf(shown, period), result: hideResult ? null : (shown?.roulette ?? null) };
  /** The screen as the table shows it when no spin is refused. */
  const normalScreen = rouletteScreen(shownState);

  /** What the bar's last cleanup needs: the table, the deck, the rooms and the screen it shows. */
  const leaving = useRef({ api, cards, slugs, holdView, normalScreen });
  useEffect(() => {
    leaving.current = { api, cards, slugs, holdView, normalScreen };
  });
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      // Left while the ball ran: it has settled at once (endInspect), so the screen shows that spin's card too.
      const left = pendingRef.current;
      const { api: table, cards: deck, slugs: roomSlugs, holdView: hold, normalScreen: screenNow } = leaving.current;
      if (left?.roulette) {
        const state: RouletteState = { cards: deck, rooms: roomSlugs, owned: Object.keys(left.collection), period: left.roulette.period, result: left.roulette };
        table?.rouletteTable({ type: "screen", screen: rouletteScreen(state) });
      } else {
        // Nothing ran: the screen leaves a refusal behind, and shows the game (the odds, or the last card) as it is.
        table?.rouletteTable({ type: "screen", screen: screenNow });
      }
      // ... and the visit shows the game as it is now.
      hold(null);
    };
  }, []);

  // The game arrives, or changes, without a spin of this bar (the first visit; a spin sent by a bar closed before its
  // answer came): the table shows it at once, the ball at rest in that spin's pocket.
  if (view && !pending && !asking && rouletteSign(view) !== rouletteSign(shown)) {
    if (!shown && view.roulette) {
      const last = view.roulette.period;
      setPeriod((p) => p ?? last);
    }
    if (view.roulette?.id !== shown?.roulette?.id) {
      setRestOn(view);
      setChoosing(false);
    }
    setShown(view);
  }
  // The ball has landed: now the table tells the result.
  const [seenLanded, setSeenLanded] = useState(landed);
  if (landed !== seenLanded) {
    setSeenLanded(landed);
    if (pending) {
      setPending(null);
      setShown(pending);
      setChoosing(false);
      setStatus(rouletteWords(stateOf(pending, pending.roulette?.period ?? period)));
      setTold((n) => n + 1);
    }
  }
  useEffect(() => {
    pendingRef.current = pending;
  }, [pending]);

  /** Every control waits while a move is on its way or the ball runs: no period change mid-spin, no second launch. */
  const locked = busy || asking || pending !== null;
  const controls = rouletteControls(period, locked);

  // Once nothing is on its way and the ball rests, the visit shows the game as it is (the chip count after the spin).
  useEffect(() => {
    if (!asking && !pending) holdView(null);
  }, [asking, pending, holdView]);
  // The ball at rest in its last pocket, when the table opens or shows a game it did not spin.
  useEffect(() => {
    if (restOn) api?.rouletteTable({ type: "rest", slot: restOn.roulette ? spinSlot(restOn.roulette) : null });
  }, [api, restOn]);
  // The chips on the period chosen (the table keeps them where they are while the ball runs).
  useEffect(() => {
    api?.rouletteTable({ type: "choose", period });
  }, [api, period]);
  // Whether the controls wait, and the lit control; on leaving, nothing stays lit.
  useEffect(() => {
    api?.rouletteTable({ type: "set", busy: locked, focus });
    return () => api?.rouletteTable({ type: "set", busy: false, focus: null });
  }, [api, locked, focus]);
  // The screen: the period's odds, or the card the ball landed on (once it has); a refused spin, until the next move.
  const screen = refused ? rouletteRefusedScreen(period, refused) : normalScreen;
  const screenKey = JSON.stringify(screen);
  useEffect(() => {
    api?.rouletteTable({ type: "screen", screen: JSON.parse(screenKey) });
  }, [api, screenKey]);
  // A result is in: the camera leaves the wheel for the table and its screen; on a phone held upright, it rises to the
  // screen alone to read it (back down to the wheel at the next launch).
  useEffect(() => {
    if (told > 0) api?.tableFocus(window.matchMedia(PHONE_UPRIGHT).matches ? "screen" : "table");
  }, [api, told]);
  // ... and the casino's sound for it, as on the roulette's page: a new card, or a card won again.
  const soundRef = useRef(sound);
  const wonRef = useRef(shown?.roulette?.won);
  useEffect(() => {
    soundRef.current = sound;
    wonRef.current = shown?.roulette?.won;
  });
  useEffect(() => {
    if (told === 0 || !wonRef.current) return;
    soundRef.current(wonRef.current.isNew ? "decouverte" : "gagne");
  }, [told]);

  function land(next: TableView) {
    pendingRef.current = null;
    setPending(null);
    setShown(next);
    setChoosing(false);
    setStatus(rouletteWords(stateOf(next, next.roulette?.period ?? period)));
    setTold((n) => n + 1);
  }

  /** The casino's sounds never stop a spin: a sound that fails is logged, and the ball runs on. */
  function soundSafely(name: Parameters<typeof sound>[0], seconds?: number) {
    try {
      sound(name, seconds);
    } catch (error) {
      clientLogger.error(COMPONENT, "Son de la roulette 3D impossible", { error: error instanceof Error ? error.message : String(error), sound: name });
    }
  }

  /** A refused spin: the server's words in the live region, above the buttons and on the table's screen. */
  function refuse(message: string) {
    setStatus(message);
    setAlert(message);
    setRefused(message);
  }

  async function launch(chosen: PeriodId) {
    launching.current = true;
    setAsking(true);
    setAlert(null);
    // Emptied first: the next result or refusal is a change, so it is said even when it is the same words again.
    setStatus("");
    setRefused(null);
    /** The server's answer once it waits for the ball: told at once if the table fails while launching it. */
    let running: TableView | null = null;
    // The chip count in the visit's bar waits for the ball, as the screen does.
    holdView(view);
    try {
      sound("jeton");
      const result = await play({ type: "roulette", period: chosen });
      // The visitor left the table meanwhile: no ball runs in an empty room (a bar opened again shows the game).
      if (!alive.current) return;
      const spun = result.view?.roulette;
      if (!result.ok || !result.view || !spun) {
        // Refused (too few chips…): the server's words, on the screen too; the ball stays where it is.
        refuse(result.error ?? REFUSED);
        return;
      }
      if (!api) {
        land(result.view);
        return;
      }
      // Kept before the spin: with less motion, the ball lands during `rouletteTable` itself.
      running = result.view;
      pendingRef.current = result.view;
      setPending(result.view);
      api.rouletteTable({ type: "spin", slot: spinSlot(spun) });
      // A pocket the table cannot land in, or a landing already told (less motion): nothing runs, the result is told now.
      if (api.state().table.landed) land(result.view);
      else {
        // The ball runs: the camera comes down to the wheel, and back to the table and its screen at the landing.
        api.tableFocus("spin");
        soundSafely(GAME_SOUND.roulette, SPIN_SECONDS);
      }
    } catch (error) {
      clientLogger.error(COMPONENT, "Lancer la bille de la roulette 3D impossible", { error: error instanceof Error ? error.message : String(error), period: chosen });
      if (!alive.current) return;
      // The server has drawn the card already: it is told now, so the controls never stay locked on a ball that never lands.
      if (running) {
        if (pendingRef.current === running) land(running);
      } else refuse(`La bille n’a pas pu être lancée${NB}: réessayez.`);
    } finally {
      launching.current = false;
      if (alive.current) setAsking(false);
    }
  }

  function run(intent: RouletteIntent) {
    if (intent.type === "move") {
      const enabled = controls.filter((c) => !c.disabled);
      if (enabled.length === 0) return;
      const at = enabled.findIndex((c) => c.id === focus);
      const next = at < 0 ? (intent.by > 0 ? 0 : enabled.length - 1) : (at + intent.by + enabled.length) % enabled.length;
      setFocus(enabled[next].id as RouletteControlId);
      return;
    }
    // Every control is refused while a move is on its way or the ball runs.
    if (busy || launching.current || pendingRef.current) return;
    if (intent.type === "activate") {
      if (controls.find((c) => c.id === focus)?.disabled === false) run(rouletteControlIntent(focus));
    } else if (intent.type === "period") {
      // The chips go to that zone, and the highlight to « Lancer la bille »: « 2, then Entrée » launches. The screen
      // shows the period's odds again, not a refusal.
      setRefused(null);
      setAlert(null);
      setPeriod(intent.period);
      setChoosing(true);
      setFocus("lancer");
    } else if (period) {
      void launch(period);
    } else {
      // The wheel or « Lancer la bille » clicked before any period: the table says what to do first.
      setStatus(CHOOSE_FIRST);
      setAlert(CHOOSE_FIRST);
    }
  }

  // The keys and the room's clicks reach the latest `run` (it reads this render's state).
  const runRef = useRef(run);
  useEffect(() => {
    runRef.current = run;
  });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || keyBelongsToPage(event)) return;
      const intent = rouletteKey(event.code);
      if (!intent) return;
      event.preventDefault();
      runRef.current(intent);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => {
    bindRoomControls((id) => {
      if (isRouletteControl(id)) runRef.current(rouletteControlIntent(id));
    });
    return () => bindRoomControls(null);
  }, [bindRoomControls]);

  const words = shown || cards.length > 0 ? rouletteWords(shownState) : "La roulette s’installe…";
  return (
    <CasinoTableBar
      label={`${CASINO_OBJECTS.roulette.name}, sur sa table`}
      words={words}
      status={status}
      controls={controls}
      focus={focus}
      keys={ROULETTE_KEYS}
      touch={touch}
      onControl={(id) => {
        if (isRouletteControl(id)) run(rouletteControlIntent(id));
      }}
      onFocusControl={(id) => {
        if (isRouletteControl(id)) setFocus(id);
      }}
      onLeave={() => api?.endInspect()}
      alert={alert}
      // On a phone held upright, the screen in words: the period's odds, or the card the ball landed on.
      lesson={words}
      credit={ROULETTE_CREDIT}
    />
  );
}
