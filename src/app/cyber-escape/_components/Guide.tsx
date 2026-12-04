// What makes the mission easy to follow: the « Objectif » line (one plain sentence for the step in
// progress) and « Preuves trouvées » (the values the player has earned, as the server sent them). Used in
// the game's header, in every equipment's view, and in the museum's panel (src/app/immersion/).

import { objective, type EscapeView, type Evidence } from "../_lib/game";

const NB = " ";

export function Objective({ view, className = "" }: { view: EscapeView; className?: string }) {
  return (
    <p role="status" aria-live="polite" className={`text-sm text-[#cdeee8] ${className}`}>
      <strong className="text-[#2dd4bf]">Objectif{NB}:</strong> {objective(view.stage, view.evidence)}
    </p>
  );
}

export function EvidenceList({ evidence }: { evidence: readonly Evidence[] }) {
  if (evidence.length === 0) {
    return <p className="text-sm text-[#9cc4bc]">Rien pour l’instant{NB}: vos découvertes s’afficheront ici.</p>;
  }
  return (
    <dl className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[auto_1fr]">
      {evidence.map((item) => (
        <div key={item.id} className="contents">
          <dt className="text-[#9cc4bc]">{item.label}</dt>
          <dd className="mb-1 sm:mb-0">
            <code className="break-all rounded bg-[#132030] px-1.5 py-0.5 font-mono text-[#e6fffb]">{item.value}</code>
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** « Preuves trouvées », folded: a summary with the count, the list inside. */
export function EvidencePanel({ evidence, open = false, className = "" }: { evidence: readonly Evidence[]; open?: boolean; className?: string }) {
  return (
    <details open={open} className={`rounded-xl border border-[#1c3a44] bg-[#0b141b] p-3 ${className}`}>
      <summary className="cursor-pointer font-bold text-[#2dd4bf] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#5eead4]">
        Preuves trouvées ({evidence.length})
      </summary>
      <div className="mt-2">
        <EvidenceList evidence={evidence} />
      </div>
    </details>
  );
}
