import type { Metadata } from "next";

export const metadata: Metadata = { title: "Espace jury" };

// Placeholder — the full Jury Hub is built from docs/JURY_HUB_SPEC.md.
export default function JuryPage() {
  return (
    <main id="contenu" className="mx-auto w-full max-w-5xl px-4 py-16">
      <h1 className="text-4xl font-extrabold tracking-tight">Espace jury</h1>
      <p className="mt-4 text-lg text-ink-muted">Bientôt disponible.</p>
    </main>
  );
}
