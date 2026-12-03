"use client";

import { MAX_BET, maxBet } from "../_lib/games/table";
import { Jeton } from "./Jeton";

/** The bet: 1, 2 or 3 « jetons de mémoire », never more than the visitor has. */
export function Bet({ name, chips, value, onChange, disabled = false }: { name: string; chips: number; value: number; onChange: (bet: number) => void; disabled?: boolean }) {
  const allowed = maxBet(chips);
  const stake = Math.min(value, allowed);
  return (
    <fieldset disabled={disabled}>
      <legend className="text-mist">Votre mise</legend>
      <div className="mt-2 flex gap-2">
        {Array.from({ length: MAX_BET }, (_, i) => i + 1).map((bet) => (
          <label
            key={bet}
            className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-full border-2 px-4 font-semibold has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-glow ${
              stake === bet ? "border-warning bg-warning text-ink" : "border-thread text-white"
            } ${bet > allowed ? "cursor-not-allowed opacity-50" : ""}`}
          >
            <input type="radio" name={name} value={bet} checked={stake === bet} disabled={bet > allowed} onChange={() => onChange(bet)} className="sr-only" />
            <Jeton className="size-5" />
            {bet}
            <span className="sr-only"> jeton{bet > 1 ? "s" : ""}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
