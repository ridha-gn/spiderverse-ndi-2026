import type { Exhibit } from "@/content/museum";
import { ExhibitIcon } from "./ExhibitIcon";
import { KindBadge } from "./KindBadge";
import { SourceLink } from "./SourceLink";

/** A real exhibit, presented like a museum label: big year, title, cartel, proof. */
export function ExhibitCard({ exhibit }: { exhibit: Exhibit }) {
  return (
    <article
      id={exhibit.id}
      aria-labelledby={`${exhibit.id}-title`}
      className="scroll-mt-24 border-l-4 border-accent bg-white py-2 pl-5 sm:pl-7"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="font-display text-5xl font-extrabold leading-none tracking-tight text-ink sm:text-6xl">
            {exhibit.year}
          </p>
          <div className="mt-3">
            <KindBadge kind="reel" />
          </div>
        </div>
        <ExhibitIcon name={exhibit.icon} className="size-16 shrink-0 text-accent-700 sm:size-20" />
      </div>
      <h3 id={`${exhibit.id}-title`} className="mt-4 font-display text-2xl font-extrabold leading-tight">
        {exhibit.title}
      </h3>
      <p className="mt-2 max-w-prose text-lg leading-relaxed">{exhibit.cartel}</p>
      {exhibit.story && (
        <details className="mt-2 max-w-prose">
          <summary
            data-track={`En savoir plus : ${exhibit.title}`}
            className="flex min-h-11 cursor-pointer items-center font-semibold text-primary-700"
          >
            En savoir plus
          </summary>
          <p className="pb-2 leading-relaxed text-ink-muted">{exhibit.story}</p>
        </details>
      )}
      <div className="mt-2">
        <SourceLink id={exhibit.source} />
      </div>
    </article>
  );
}
