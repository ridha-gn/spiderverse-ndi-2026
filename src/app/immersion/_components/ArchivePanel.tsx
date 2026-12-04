"use client";

import type { Ref } from "react";
import { DisplayCase } from "../../(app)/_components/DisplayCase";
import { KindBadge } from "../../(app)/_components/KindBadge";
import { SourceLink } from "../../(app)/_components/SourceLink";
import { drawerSummary, type ArchiveCard } from "../_lib/archive-drawer";

type Props = {
  /** The museum room whose drawer is open. */
  roomName: string;
  cards: ArchiveCard[];
  onClose: () => void;
  ref?: Ref<HTMLElement>;
};

/** The open drawer of an archive cabinet in the Mur de l'Oubli's room: that room's file cards, in date order. */
export function ArchivePanel({ roomName, cards, onClose, ref }: Props) {
  return (
    <aside
      ref={ref}
      aria-labelledby="archive-title"
      className="panel-in absolute bottom-0 right-0 max-h-[56dvh] w-full overflow-y-auto rounded-t-2xl bg-[#f7f1e3] p-5 text-ink shadow-2xl sm:top-0 sm:max-h-none sm:max-w-md sm:rounded-none sm:p-6"
    >
      <button
        type="button"
        onClick={onClose}
        data-track="3D : archives, refermer le tiroir"
        className="mb-4 min-h-11 rounded-xl border-2 border-ink px-4 font-semibold hover:bg-white"
      >
        <span aria-hidden="true">← </span>Refermer le tiroir
      </button>
      <h2 id="archive-title" className="font-display text-2xl font-extrabold leading-tight">
        Archives — {roomName}
      </h2>
      <p className="mt-1 text-ink-muted">{drawerSummary(cards)}</p>
      <ol className="mt-5 space-y-4">
        {cards.map(({ exhibit, faded }) => (
          <li key={exhibit.id}>
            {faded ? (
              <article aria-label={`Fiche effacée, ${exhibit.year}`} className="rounded-lg border-2 border-dashed border-ink/30 bg-white/50 p-4">
                <p className="font-display text-3xl font-extrabold leading-none text-ink/60">{exhibit.year}</p>
                <p className="mt-2 font-semibold">Fiche effacée</p>
                <p className="mt-1 text-sm text-ink-muted">
                  Un souvenir du futur à sauver : répondez à sa question dans la salle, ou libérez sa rangée sur le mur. Sa fiche reviendra ici.
                </p>
              </article>
            ) : (
              <article
                aria-labelledby={`archive-${exhibit.id}`}
                className={`rounded-lg bg-white p-4 shadow-sm ${exhibit.kind === "reel" ? "border-l-4 border-accent" : "border-l-4 border-dashed border-primary"}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-display text-3xl font-extrabold leading-none">{exhibit.year}</p>
                    <div className="mt-2">
                      <KindBadge kind={exhibit.kind} />
                    </div>
                  </div>
                  <DisplayCase icon={exhibit.icon} tone={exhibit.kind} />
                </div>
                <h3 id={`archive-${exhibit.id}`} className="mt-3 font-display text-lg font-extrabold leading-tight">
                  {exhibit.title}
                </h3>
                <p className="mt-1 leading-relaxed">{exhibit.cartel}</p>
                <div className="mt-2">
                  <SourceLink id={exhibit.source} label={exhibit.kind === "futur" ? "Source du fait réel" : "Source"} />
                </div>
              </article>
            )}
          </li>
        ))}
      </ol>
    </aside>
  );
}
