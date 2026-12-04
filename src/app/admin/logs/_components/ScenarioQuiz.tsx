"use client";

import { startTransition, useActionState, useState, type ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";
import { checkAnswers, type CheckResult } from "../_lib/scenario";
import type { Option } from "../_lib/scenario-data";
import { CoffeeTimer } from "./CoffeeTimer";

const initial: CheckResult = { results: null, solvedInMs: null, error: null };

type Question = { name: "time" | "component" | "action"; title: string; hint: string; options: Option[] };

function duration(ms: number) {
  const s = Math.round(ms / 1000);
  const m = Math.floor(s / 60);
  return m ? `${m} min ${String(s % 60).padStart(2, "0")} s` : `${s} s`;
}

/** Story card + timer + the three questions, sharing the "solved" state. */
export function ScenarioQuiz({
  startedAt,
  alreadySolvedMs,
  coffeeSeconds,
  questions,
  story,
}: {
  startedAt: string;
  alreadySolvedMs: number | null;
  coffeeSeconds: number;
  questions: Question[];
  story: ReactNode;
}) {
  const [state, formAction, pending] = useActionState(checkAnswers, initial);
  const [answers, setAnswers] = useState<Partial<Record<Question["name"], string>>>({});
  const solvedMs = state.solvedInMs ?? alreadySolvedMs;
  const hot = solvedMs != null && solvedMs <= coffeeSeconds * 1000;

  return (
    <div className="grid gap-6 lg:grid-cols-[2fr_3fr]">
      <section aria-label="L’histoire" className="self-start border-l-2 border-crema/70 pl-5">
        {story}
        <CoffeeTimer startedAt={startedAt} coffeeSeconds={coffeeSeconds} stoppedAfterMs={solvedMs} />
      </section>

      {/* onSubmit instead of action={…}: a form action makes React reset the
          form, which blanks the radio chips even though the answers are kept. */}
      <form
        className="divide-y divide-thread rounded-[12px] border border-thread bg-panel"
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          startTransition(() => formAction(data));
        }}
      >
        {questions.map((q, index) => {
          const ok = state.results?.[q.name];
          return (
            <fieldset key={q.name} className="p-4 sm:p-5">
              <legend className="float-left w-full font-semibold text-silk">
                {index + 1}. {q.title}
              </legend>
              <div className="clear-both flex flex-wrap gap-2 pt-3">
                {q.options.map((o) => (
                  <label
                    key={o.value}
                    className="inline-flex min-h-11 cursor-pointer items-center rounded-[6px] border border-thread bg-night px-3 py-2 text-silk transition-colors hover:border-glow has-[:checked]:border-glow has-[:checked]:bg-glow has-[:checked]:font-semibold has-[:checked]:text-night has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-glow"
                  >
                    {/* Controlled: React resets uncontrolled inputs after a form action. */}
                    <input
                      type="radio"
                      name={q.name}
                      value={o.value}
                      required
                      checked={answers[q.name] === o.value}
                      onChange={() => setAnswers((a) => ({ ...a, [q.name]: o.value }))}
                      className="sr-only"
                    />
                    {o.label}
                  </label>
                ))}
              </div>
              {ok === true && (
                <p className="mt-2 text-sm font-semibold text-success">
                  <Icon name="valide" className="mr-1" />
                  Exact
                </p>
              )}
              {ok === false && (
                <p className="mt-2 text-sm text-bug">
                  <Icon name="croix" className="mr-1" />
                  Pas encore. Indice&nbsp;: {q.hint}
                </p>
              )}
            </fieldset>
          );
        })}

        {state.error && (
          <p role="alert" className="px-4 py-3 text-bug sm:px-5">
            {state.error}
          </p>
        )}

        <div role="status" className="p-4 sm:p-5">
          {solvedMs != null ? (
            <div className="flex flex-wrap items-center justify-between gap-2 text-success">
              <p className="font-display text-xl font-extrabold">
                <Icon name="bravo" className="mr-2" />
                {hot ? "Le café est encore chaud !" : "Diagnostic juste… le café a refroidi !"}
              </p>
              <p className="font-semibold tabular-nums text-silk">Diagnostic en {duration(solvedMs)}</p>
            </div>
          ) : (
            <button
              type="submit"
              disabled={pending}
              data-track="Vérifier mes réponses"
              className="min-h-11 w-full rounded-[6px] bg-glow px-5 font-semibold text-night transition-colors hover:bg-silk disabled:opacity-60 sm:w-auto"
            >
              {pending ? "Vérification…" : "Vérifier mes réponses"}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
