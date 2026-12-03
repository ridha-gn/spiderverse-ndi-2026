// What the browser sees of the visitor's state: everything, except the answers still hidden. The card waiting
// for a bet comes without its kind, and Nova's statement at the poker without telling whether it bluffs; both
// arrive only once the visitor has answered.

import type { Kind, Mode } from "../ai/croupier";
import type { TableCard } from "../data/deck";
import { claimsImagined, statement, type PokerCall, type PokerOutcome, type PokerVariant } from "../games/poker";
import type { Round } from "../games/table";
import { whyText } from "./actions";
import type { Table } from "./state";

export type CurrentView = {
  card: string;
  room: string;
  mode: Mode;
  /** Known once the card is turned over. */
  kind: Kind | null;
  /** « Pourquoi cette carte ? », once the card is turned over. */
  why: string | null;
};

export type PokerView = {
  id: string;
  card: string;
  claim: number;
  statement: string;
  /** Nova says the card is imagined (the wording shows it; whether it is true does not). */
  imagined: boolean;
  phase: "annonce" | "revele";
  call: PokerCall | null;
  outcome: PokerOutcome | null;
  /** Known once the visitor has answered. */
  variant: PokerVariant | null;
};

export type TableView = Omit<Table, "round" | "poker" | "spent" | "pokerRecent"> & {
  round: Omit<Round, "current"> & { current: CurrentView | null };
  poker: PokerView | null;
};

export function viewOf(table: Table, deck: readonly TableCard[]): TableView {
  // `spent` and `pokerRecent` stay on the server: they would tell which cards the poker avoids.
  const { round, poker, spent, pokerRecent, ...rest } = table;
  void spent;
  void pokerRecent;
  const revealed = round.phase === "revele";
  const current: CurrentView | null = round.current
    ? { card: round.current.card.id, room: round.current.card.room, mode: round.current.mode, kind: revealed ? round.current.card.kind : null, why: whyText(table, deck) }
    : null;
  const pokerCard = poker ? deck.find((card) => card.id === poker.card) : undefined;
  return {
    ...rest,
    round: { ...round, current },
    poker:
      poker && pokerCard
        ? {
            id: poker.id,
            card: poker.card,
            claim: poker.claim,
            statement: statement(poker, pokerCard.title),
            imagined: claimsImagined(poker.variant),
            phase: poker.phase,
            call: poker.call,
            outcome: poker.outcome,
            variant: poker.phase === "revele" ? poker.variant : null,
          }
        : null,
  };
}
