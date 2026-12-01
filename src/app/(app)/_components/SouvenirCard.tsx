"use client";

import { useState, type FormEvent } from "react";
import type { Exhibit, Question } from "@/content/museum";
import { saveSouvenir, useSavedSouvenirs } from "../_lib/visit-store";
import { DisplayCase } from "./DisplayCase";
import { KindBadge } from "./KindBadge";
import { SourceLink } from "./SourceLink";

/**
 * A « souvenir du futur ». It starts fading: its text is hidden until the
 * visitor answers a question about a real exhibit of the room. No timer, as
 * many tries as needed (docs/MUSEUM_SPEC.md §5).
 */
export function SouvenirCard({
  exhibit,
  question,
  aboutTitle,
  reviewHint,
}: {
  exhibit: Exhibit;
  question: Question;
  aboutTitle: string;
  /** Shown after a wrong answer instead of the link back to the exhibit (used in the 3D visit). */
  reviewHint?: string;
}) {
  const saved = useSavedSouvenirs().includes(exhibit.id);
  const [choice, setChoice] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (choice === null) return;
    const option = question.options[choice];
    setFeedback({ ok: option.correct, text: option.feedback });
    if (option.correct) saveSouvenir(exhibit.id);
  }

  return (
    <article
      id={exhibit.id}
      data-component="Musée · Souvenirs"
      aria-labelledby={`${exhibit.id}-title`}
      className={`scroll-mt-24 rounded-2xl border-2 p-5 sm:p-7 ${
        saved ? "border-primary bg-primary-50" : "border-dashed border-primary/60 bg-white"
      } ${saved && feedback?.ok ? "souvenir-flip" : ""}`}
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="font-display text-5xl font-extrabold leading-none tracking-tight text-primary-700 sm:text-6xl">
            {exhibit.year}
          </p>
          <div className="mt-3">
            <KindBadge kind="futur" />
          </div>
        </div>
        <DisplayCase icon={exhibit.icon} tone="futur" dim={!saved} />
      </div>

      <h3 id={`${exhibit.id}-title`} className="mt-4 font-display text-2xl font-extrabold leading-tight">
        {exhibit.title}
      </h3>

      {/* Always present so screen readers announce the result of an answer. */}
      <p role="status" className={`mt-2 font-semibold empty:hidden ${feedback?.ok ? "text-success-700" : "text-danger-700"}`}>
        {feedback && (feedback.ok ? `${feedback.text} Souvenir sauvé.` : feedback.text)}
      </p>

      {saved ? (
        <div className="mt-2 max-w-prose space-y-3">
          <p className="text-lg leading-relaxed">{exhibit.cartel}</p>
          <p className="leading-relaxed">{question.link}</p>
          <div className="rounded-xl bg-white p-4">
            <p>
              <strong className="font-semibold">Ce qui existe déjà&nbsp;:</strong> {exhibit.seed}
            </p>
            <div className="mt-1">
              <SourceLink id={exhibit.source} label="Source du fait réel" />
            </div>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} className="mt-2 max-w-prose">
          <p className="text-ink-muted">
            Ce souvenir s’efface… Pour le sauver, répondez à une question sur ce que vous venez de voir dans cette
            salle. Prenez votre temps, vous pouvez réessayer.
          </p>
          <fieldset className="mt-4">
            <legend className="text-lg font-semibold">{question.prompt}</legend>
            <div className="mt-3 space-y-2">
              {question.options.map((option, index) => (
                <label
                  key={option.label}
                  className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-line px-4 py-2.5 has-[:checked]:border-primary has-[:checked]:bg-primary-50 has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-primary"
                >
                  <input
                    type="radio"
                    name={question.id}
                    required
                    checked={choice === index}
                    onChange={() => {
                      setChoice(index);
                      setFeedback(null);
                    }}
                    className="size-4 shrink-0 accent-primary"
                  />
                  {option.label}
                </label>
              ))}
            </div>
          </fieldset>
          {feedback && !feedback.ok && (
            <p className="mt-3">
              {reviewHint ?? (
                <a href={`#${question.about}`} className="font-semibold text-primary-700 underline underline-offset-4">
                  Revoir «&nbsp;{aboutTitle}&nbsp;»
                </a>
              )}
            </p>
          )}
          <button
            type="submit"
            data-track={`Sauver ce souvenir : ${exhibit.title}`}
            className="mt-4 min-h-11 rounded-xl bg-primary px-5 py-3 font-semibold text-white hover:bg-primary-700"
          >
            Sauver ce souvenir
          </button>
        </form>
      )}
    </article>
  );
}
