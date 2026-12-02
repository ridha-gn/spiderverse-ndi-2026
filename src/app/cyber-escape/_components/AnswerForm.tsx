"use client";

// The answer field shared by locks 2 to 5: the player types what they found,
// the server says whether it opens the lock.

import { useId, useState, type FormEvent } from "react";
import { Icon } from "@/components/ui/Icon";
import { VERDICT_TEXT, checkAnswer } from "../_lib/check";
import type { LockId } from "../_lib/mission";

type Props = {
  lock: LockId;
  label: string;
  /** One line under the field: what form the answer takes. */
  help: string;
  solved: boolean;
  onSolved: () => void;
  /** Shown instead of the form once the lock is open. */
  done: string;
};

export function AnswerForm({ lock, label, help, solved, onSolved, done }: Props) {
  const id = useId();
  const [answer, setAnswer] = useState("");
  const [checking, setChecking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!answer.trim()) {
      setMessage("Écrivez d’abord une réponse.");
      return;
    }
    setChecking(true);
    setMessage(null);
    const verdict = await checkAnswer(lock, answer);
    setChecking(false);
    if (verdict === "right") onSolved();
    else setMessage(VERDICT_TEXT[verdict]);
  }

  if (solved) {
    return (
      <p role="status" className="mt-5 rounded-xl bg-success-50 p-4 font-semibold text-success-700">
        <Icon name="valide" className="mr-2" />
        {done}
      </p>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="mt-5 rounded-xl border border-thread bg-night p-4">
      <label htmlFor={id} className="block font-semibold">
        {label}
      </label>
      <p id={`${id}-aide`} className="mt-1 text-sm text-mist">
        {help}
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        <input
          id={id}
          value={answer}
          onChange={(event) => setAnswer(event.target.value)}
          aria-describedby={`${id}-aide ${id}-message`}
          autoCapitalize="none"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
          className="min-h-11 min-w-0 flex-1 basis-48 rounded-lg border-2 border-thread bg-night-deep px-3 font-mono text-white focus:border-glow focus:outline-none"
        />
        <button
          type="submit"
          disabled={checking}
          className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-5 font-semibold text-white hover:bg-primary-700 disabled:opacity-60"
          data-track={`Cyber : réponse ${lock}`}
        >
          {checking ? "Vérification…" : "Valider"}
        </button>
      </div>
      <p id={`${id}-message`} role="status" className="mt-2 min-h-6 text-sm font-semibold text-bug">
        {message}
      </p>
    </form>
  );
}
