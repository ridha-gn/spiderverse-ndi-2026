import { sources, type SourceId } from "@/content/sources";

/** « Source : ESO — titre (en anglais) », opening in a new tab. */
export function SourceLink({ id, label = "Source" }: { id: SourceId; label?: string }) {
  const source = sources[id];
  return (
    <p className="text-sm text-ink-muted">
      {label}&nbsp;:{" "}
      <a
        href={source.url}
        target="_blank"
        rel="noopener noreferrer"
        className="font-medium text-primary-700 underline underline-offset-4"
      >
        {source.publisher} — {source.title}
        <span className="sr-only"> (nouvel onglet)</span>
      </a>
      {source.lang === "en" && " (en anglais)"}
    </p>
  );
}
