"use client";

// The incident report, once the six locks are open: what happened, part by part,
// as an analyst writes it after a real attack. The server says which parts to
// look at again, never which option is right.

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Icon } from "@/components/ui/Icon";
import { VERDICT_TEXT, checkReport } from "../_lib/check";
import { LOCKS } from "../_lib/mission";
import { REPORT, type OptionId } from "../_lib/report";

type Mark = "right" | "wrong" | null;

export function Rapport({ onFiled, focus }: { onFiled: () => void; focus: boolean }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const [answers, setAnswers] = useState<(OptionId | null)[]>(() => REPORT.map(() => null));
  const [marks, setMarks] = useState<Mark[]>(() => REPORT.map(() => null));
  const [checking, setChecking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (focus) heading.current?.focus();
  }, [focus]);

  /** Puts the keyboard on a question: its chosen option, or its first one. */
  function goTo(index: number) {
    const group = form.current?.querySelectorAll("fieldset")[index];
    const radio = group?.querySelector<HTMLInputElement>("input:checked") ?? group?.querySelector<HTMLInputElement>("input");
    radio?.focus();
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const missing = answers.indexOf(null);
    if (missing !== -1) {
      setMessage(`Répondez d’abord à la question ${missing + 1}.`);
      goTo(missing);
      return;
    }
    setChecking(true);
    setMessage(null);
    const { verdict, wrong } = await checkReport(answers as OptionId[]);
    setChecking(false);
    if (verdict === "right") return onFiled();
    if (verdict !== "wrong") return setMessage(VERDICT_TEXT[verdict]);
    setMarks(REPORT.map((_, index) => (wrong.includes(index) ? "wrong" : "right")));
    const count = wrong.length;
    setMessage(
      `${count} partie${count > 1 ? "s" : ""} sur ${REPORT.length} à revoir : ${count > 1 ? "elles sont marquées" : "elle est marquée"} « À revoir ». Le reste est juste.`,
    );
    if (count > 0) goTo(wrong[0]);
  }

  return (
    <section aria-labelledby="report-title" className="mt-6 rounded-2xl border border-thread bg-panel p-4 sm:p-6">
      <p className="text-xs font-bold uppercase tracking-widest text-glow">Dernière étape · les six verrous sont ouverts</p>
      <h2 id="report-title" ref={heading} tabIndex={-1} className="mt-1 font-display text-2xl font-extrabold focus:outline-none sm:text-3xl">
        Le rapport d’incident
      </h2>
      <p className="mt-3 max-w-3xl text-lavender">
        La console de restauration attend votre rapport avant de relancer les Archives. Après une attaque, l’analyste raconte ce qui
        s’est passé et ce qu’il faut changer, pour que cela n’arrive plus. Choisissez, pour chaque partie, ce que vous avez constaté.
      </p>

      <form ref={form} onSubmit={submit} noValidate className="mt-5 space-y-4">
        {REPORT.map((item, index) => {
          const mark = marks[index];
          const lock = item.lock ? LOCKS.findIndex((candidate) => candidate.id === item.lock) : -1;
          return (
            <fieldset key={item.part} className="rounded-xl border border-thread bg-night p-4">
              <legend className="sr-only">
                {index + 1}. {item.part}&nbsp;: {item.question}
                {mark && (mark === "right" ? " (juste)" : " (à revoir)")}
              </legend>
              <p aria-hidden="true" className="text-xs font-bold uppercase tracking-widest text-mist">
                {index + 1}. {item.part}
                {lock >= 0 && ` · verrou ${lock + 1}`}
              </p>
              <p aria-hidden="true" className="mt-1 font-semibold">
                {item.question}
              </p>
              {mark && (
                <p aria-hidden="true" className={`mt-2 text-sm font-semibold ${mark === "right" ? "text-mint" : "text-bug"}`}>
                  <Icon name={mark === "right" ? "valide" : "croix"} className="mr-1" />
                  {mark === "right" ? "Juste" : "À revoir"}
                </p>
              )}
              <div className="mt-3 grid gap-2">
                {item.options.map((option) => (
                  <label
                    key={option.id}
                    className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border-2 border-thread px-3 py-2 text-sm text-lavender hover:bg-raised has-[:checked]:border-glow has-[:checked]:text-white has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-glow"
                  >
                    <input
                      type="radio"
                      name={`rapport-${index}`}
                      value={option.id}
                      checked={answers[index] === option.id}
                      onChange={() => {
                        setAnswers((all) => all.map((value, at) => (at === index ? option.id : value)));
                        setMarks((all) => all.map((value, at) => (at === index ? null : value)));
                      }}
                      className="mt-0.5 size-4 shrink-0 accent-[#a5b4fc]"
                    />
                    <span>{option.text}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          );
        })}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={checking}
            className="inline-flex min-h-12 items-center justify-center rounded-xl bg-primary px-6 text-lg font-semibold text-white hover:bg-primary-700 disabled:opacity-60"
            data-track="Cyber : envoyer le rapport"
          >
            {checking ? "Vérification…" : "Envoyer le rapport"}
          </button>
          <p className="text-sm text-mist">Autant d’essais que vous voulez&nbsp;: un rapport se corrige.</p>
        </div>
        <p role="status" className="min-h-6 font-semibold text-bug">
          {message}
        </p>
      </form>
    </section>
  );
}
