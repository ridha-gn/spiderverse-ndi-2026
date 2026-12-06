"use client";

// « Les Dés du Futur » played on their table in the casino room: the page decides, the table shows. The server
// throws the dice (`play`); the table throws them in the tray so that they land on the server's faces, and only
// once they have landed do its screen and the words for screen readers tell the result (nothing is told before).

import { useEffect, useRef, useState } from "react";
import { clientLogger } from "@/lib/logger/client";
import type { CasinoHook } from "../../(app)/table/_components/useCasino";
import type { DiceCount, DiceRolls } from "../../(app)/table/_lib/games/dice";
import { GAME_SOUND } from "../../(app)/table/_lib/sound";
import type { TableView } from "../../(app)/table/_lib/store/view";
import { DICE_KEYS, DICE_START_FOCUS, controlIntent, diceControls, diceKey, diceRefusedScreen, diceScreen, diceWords, restingFaces, type DiceControlId, type DiceIntent } from "../_lib/casino-tables";
import { CASINO_OBJECTS } from "../_lib/casino";
import type { MuseumApi } from "../_three/engine";
import { CasinoTableBar, REFUSED, keyBelongsToPage } from "./CasinoTableBar";

const COMPONENT = "Musée · Casino des Souvenirs";
const NB = " ";

const isDiceControl = (id: string): id is DiceControlId => diceControls(2, false).some((c) => c.id === id);

/** A phone held upright: the table's screen is too small to read with the tray, so the camera rises to it after a throw. */
const PHONE_UPRIGHT = "(orientation: portrait) and (max-width: 639px)";

/** What the table shows of a game: its dice statistics and last throw (other changes, chips…, do not move it). */
const diceSign = (v: TableView | null) => (v ? JSON.stringify([v.dice, v.diceLast]) : null);

type Props = {
  casino: CasinoHook;
  api: MuseumApi | null;
  touch: boolean;
  /** Bumped by the page each time the dice of the table land. */
  landed: number;
  /** Gives the page the handler of the table's controls clicked or tapped in the room (null: none any more). */
  bindRoomControls(handler: ((control: string) => void) | null): void;
};

export function DiceTableBar({ casino, api, touch, landed, bindRoomControls }: Props) {
  const { view, busy, play, sound } = casino;
  const [dice, setDice] = useState<DiceCount>(view?.diceLast?.dice ?? 2);
  const [focus, setFocus] = useState<DiceControlId>(DICE_START_FOCUS);
  /** The game the table and its words show: the last one landed (not the server's newest, still in the air). */
  const [shown, setShown] = useState<TableView | null>(view);
  /** The server's answer to a throw, waiting for the dice to land. */
  const [pending, setPending] = useState<TableView | null>(null);
  const [status, setStatus] = useState("");
  const [alert, setAlert] = useState<string | null>(null);
  /** The message of a move the casino refused: the screen says it too, until the next choice or throw (spec §5.1). */
  const [refused, setRefused] = useState<string | null>(null);
  /** The game whose last throw the dice lie on, at rest (not after a throw of this bar: they landed there). */
  const [restOn, setRestOn] = useState<TableView | null>(view);
  /** A throw of this bar is on its way to the server. */
  const [asking, setAsking] = useState(false);
  /** How many results this bar has told (each one, on a phone, sends the camera up to the screen). */
  const [told, setTold] = useState(0);
  // Read by the throw itself and by a landing that comes back during `diceTable` (before React renders again).
  const pendingRef = useRef<TableView | null>(null);
  const throwing = useRef(false);
  /** The bar is still open: a server answer that comes back after it closed throws nothing. */
  const alive = useRef(true);
  /** What the bar's last cleanup needs: the table, the number of dice played and the game shown. */
  const leaving = useRef({ api, dice, shown });
  useEffect(() => {
    leaving.current = { api, dice, shown };
  });
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      // Left in the middle of a throw: the dice have landed at once (endInspect), so the screen shows that throw too.
      const left = pendingRef.current;
      const { api: table, dice: count, shown: game } = leaving.current;
      if (left) table?.diceTable({ type: "screen", screen: diceScreen(left.dice, count, left.diceLast) });
      // Nothing in the air: the screen leaves a refusal behind, and shows the game as it is.
      else if (game) table?.diceTable({ type: "screen", screen: diceScreen(game.dice, count, game.diceLast) });
    };
  }, []);

  // The game arrives, or changes, without a throw of this bar (the first visit; a throw sent by a bar closed
  // before its answer came): the table shows it at once, the dice at rest on its last throw.
  if (view && !pending && !asking && diceSign(view) !== diceSign(shown)) {
    if (!shown) setDice(view.diceLast?.dice ?? 2);
    setShown(view);
    setRestOn(view);
  }
  // The dice have landed: now the table tells the result.
  const [seenLanded, setSeenLanded] = useState(landed);
  if (landed !== seenLanded) {
    setSeenLanded(landed);
    if (pending) {
      setPending(null);
      setShown(pending);
      setStatus(diceWords(pending.dice, dice, pending.diceLast));
      setTold((n) => n + 1);
    }
  }
  useEffect(() => {
    pendingRef.current = pending;
  }, [pending]);

  /** Every control waits while a move is on its way or the dice are in the air (switching dice mid-throw would tilt one). */
  const locked = busy || pending !== null;
  const controls = diceControls(dice, locked);

  // The dice at rest on the last throw, when the table opens or shows a game it did not throw.
  useEffect(() => {
    if (restOn) api?.diceTable({ type: "rest", faces: restingFaces(restOn.diceLast) });
  }, [api, restOn]);
  // The number of dice, whether the controls wait, and the lit control; on leaving, nothing stays lit.
  useEffect(() => {
    api?.diceTable({ type: "set", dice, busy: locked, focus });
    return () => api?.diceTable({ type: "set", dice, busy: false, focus: null });
  }, [api, dice, locked, focus]);
  // The screen shows the game landed; a result just told fills its histogram from the one before (after the landing).
  const drawnTold = useRef(0);
  // A refused move shows on it instead, until the next choice or throw.
  useEffect(() => {
    if (!shown) return;
    const fill = told !== drawnTold.current;
    drawnTold.current = told;
    const screen = refused ? diceRefusedScreen(shown.dice, dice, shown.diceLast, refused) : diceScreen(shown.dice, dice, shown.diceLast);
    api?.diceTable({ type: "screen", screen, fill: fill && !refused });
  }, [api, shown, dice, told, refused]);
  // A result is in: on a phone held upright, the camera rises to the screen to read it (back to the table at the next throw).
  useEffect(() => {
    if (told > 0 && window.matchMedia(PHONE_UPRIGHT).matches) api?.tableFocus("screen");
  }, [api, told]);

  function land(next: TableView) {
    pendingRef.current = null;
    setPending(null);
    setShown(next);
    setStatus(diceWords(next.dice, dice, next.diceLast));
    setTold((n) => n + 1);
  }

  /** A refused move: the server's words in the live region, above the buttons and on the table's screen. */
  function refuse(message: string) {
    setStatus(message);
    setAlert(message);
    setRefused(message);
  }

  async function throwDice(rolls: DiceRolls) {
    throwing.current = true;
    setAsking(true);
    setAlert(null);
    // Emptied first: the next result or refusal is a change, so it is said even when it is the same words again.
    setStatus("");
    setRefused(null);
    /** The server's answer once it waits for the dice: told at once if the table fails while throwing them. */
    let inAir: TableView | null = null;
    try {
      sound("jeton");
      const result = await play({ type: "dice", dice, rolls });
      // The visitor left the table meanwhile: nothing is thrown in an empty room (a bar opened again shows the game).
      if (!alive.current) return;
      const faces = result.view?.diceLast?.faces;
      if (!result.ok || !result.view) {
        // Refused: the server's words; the dice stay where they are, and the screen says it.
        refuse(result.error ?? REFUSED);
        return;
      }
      if (!faces || !api) {
        land(result.view);
        return;
      }
      // Kept before the throw: with less motion, the dice land during `diceTable` itself.
      inAir = result.view;
      pendingRef.current = result.view;
      setPending(result.view);
      // The dice are thrown in the tray: the camera comes back down to it (a refused move leaves it where it is).
      api.tableFocus("table");
      api.diceTable({ type: "throw", faces });
      // A sound that fails is logged: it never tells the result while the dice are in the air.
      try {
        sound(GAME_SOUND.des);
      } catch (error) {
        clientLogger.error(COMPONENT, "Son des dés 3D impossible", { error: error instanceof Error ? error.message : String(error) });
      }
      // Faces the table cannot show, or a landing already told: nothing is in the air, so the result is told now.
      if (api.state().table.landed) land(result.view);
    } catch (error) {
      clientLogger.error(COMPONENT, "Lancer des dés sur la table 3D impossible", { error: error instanceof Error ? error.message : String(error), dice, rolls });
      if (!alive.current) return;
      // The server has thrown already: its result is told now, so the controls never stay locked on a throw that never lands.
      if (inAir) {
        if (pendingRef.current === inAir) land(inAir);
      } else refuse(`Les dés n’ont pas pu être lancés${NB}: réessayez.`);
    } finally {
      throwing.current = false;
      if (alive.current) setAsking(false);
    }
  }

  function run(intent: DiceIntent) {
    if (intent.type === "move") {
      const enabled = controls.filter((c) => !c.disabled);
      if (enabled.length === 0) return;
      const at = enabled.findIndex((c) => c.id === focus);
      const next = at < 0 ? (intent.by > 0 ? 0 : enabled.length - 1) : (at + intent.by + enabled.length) % enabled.length;
      setFocus(enabled[next].id as DiceControlId);
      return;
    }
    // Every control is refused while a move is on its way or the dice are in the air.
    if (busy || throwing.current || pendingRef.current) return;
    if (intent.type === "activate") run(controlIntent(focus));
    else if (intent.type === "dice") {
      // A new choice: the screen shows the game again, not the refusal.
      setRefused(null);
      setDice(intent.dice);
    }
    else void throwDice(intent.rolls);
  }

  // The keys and the room's clicks reach the latest `run` (it reads this render's state).
  const runRef = useRef(run);
  useEffect(() => {
    runRef.current = run;
  });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || keyBelongsToPage(event)) return;
      const intent = diceKey(event.code);
      if (!intent) return;
      event.preventDefault();
      runRef.current(intent);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => {
    bindRoomControls((id) => {
      if (isDiceControl(id)) runRef.current(controlIntent(id));
    });
    return () => bindRoomControls(null);
  }, [bindRoomControls]);

  return (
    <CasinoTableBar
      label={`${CASINO_OBJECTS.des.name}, sur leur table`}
      words={shown ? diceWords(shown.dice, dice, shown.diceLast) : "Les dés arrivent…"}
      status={status}
      controls={controls}
      focus={focus}
      keys={DICE_KEYS}
      touch={touch}
      onControl={(id) => {
        if (isDiceControl(id)) run(controlIntent(id));
      }}
      onFocusControl={(id) => {
        if (isDiceControl(id)) setFocus(id);
      }}
      onLeave={() => api?.endInspect()}
      alert={alert}
      lesson={shown ? diceScreen(shown.dice, dice, shown.diceLast).lesson : null}
    />
  );
}
