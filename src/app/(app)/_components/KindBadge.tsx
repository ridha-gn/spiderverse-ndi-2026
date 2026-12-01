// The two labels of the museum (docs/MUSEUM_SPEC.md §3). They differ by text
// and by icon, never by colour alone.

export function KindBadge({ kind }: { kind: "reel" | "futur" }) {
  if (kind === "reel") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-50 px-3 py-1 text-sm font-semibold text-accent-700">
        <svg viewBox="0 0 16 16" aria-hidden="true" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 8.5l3.2 3.2L13 5" />
        </svg>
        Fait réel
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-primary bg-primary-50 px-3 py-1 text-sm font-semibold text-primary-700">
      <svg viewBox="0 0 16 16" aria-hidden="true" className="size-3.5" fill="currentColor">
        <path d="M8 1l1.6 4.4L14 7l-4.4 1.6L8 13l-1.6-4.4L2 7l4.4-1.6z" />
      </svg>
      Souvenir du futur — imaginé
    </span>
  );
}
