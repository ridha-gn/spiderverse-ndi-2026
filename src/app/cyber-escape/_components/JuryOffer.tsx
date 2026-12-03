"use client";

// The judges' shortcut, offered when the mission is opened from the solution
// guide of the Jury Hub (/mission?parcours=jury). Nothing happens without a
// click: the judge chooses to open the six locks or to play normally.

import { useSearchParams } from "next/navigation";
import { Icon } from "@/components/ui/Icon";
import { JURY_QUERY } from "../_lib/mission";

/** The address without the query, so a reload does not offer the shortcut again. */
function forget() {
  const url = new URL(window.location.href);
  url.searchParams.delete(JURY_QUERY.name);
  window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
}

export function JuryOffer({ onTake }: { onTake: () => void }) {
  const params = useSearchParams();
  if (params.get(JURY_QUERY.name) !== JURY_QUERY.value) return null;

  return (
    <section aria-labelledby="jury-title" className="mt-6 rounded-2xl border-2 border-glow bg-raised p-4 sm:p-6">
      <h2 id="jury-title" className="font-display text-xl font-extrabold">
        <Icon name="cle" className="mr-2 text-glow" />
        Parcours jury
      </h2>
      <p className="mt-2 max-w-3xl text-lavender">
        Vous venez du guide de résolution. Ce raccourci ouvre les six verrous dans ce navigateur seulement&nbsp;: vous pourrez
        regarder chaque énigme et ce qu’elle enseigne, puis remplir le rapport d’incident, la dernière étape. La progression déjà
        enregistrée ici sera remplacée.
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => {
            forget();
            onTake();
          }}
          data-track="Cyber : raccourci jury"
          className="inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-5 font-semibold text-white hover:bg-primary-700"
        >
          Ouvrir les six verrous
        </button>
        <button
          type="button"
          onClick={forget}
          data-track="Cyber : raccourci jury, non"
          className="inline-flex min-h-11 items-center justify-center rounded-xl border-2 border-thread px-4 font-semibold text-white hover:bg-thread"
        >
          Non, jouer normalement
        </button>
      </div>
    </section>
  );
}
