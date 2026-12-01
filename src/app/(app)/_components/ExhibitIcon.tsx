import type { IconName } from "@/content/museum";

// Exhibit illustrations drawn in code (original artwork, see CREDITS.md).
// Decorative: every exhibit is fully described by its text.

const PATHS: Record<IconName, React.ReactNode> = {
  comete: (
    <>
      <path d="M8 10l20 14M6 22l16 9M18 6l14 12" strokeOpacity=".45" />
      <path d="M30 34c2-8 12-10 19-5c7 5 8 15 1 20c-6 4-16 2-19-4c-2-4-2-7-1-11z" />
      <path d="M38 46c2 1 5 1 7 0" strokeOpacity=".6" />
      <rect x="36" y="20" width="8" height="6" rx="1" fill="currentColor" stroke="none" />
      <path d="M37 26l-3 5M40 26v5M43 26l3 5" />
    </>
  ),
  onde: (
    <>
      <circle cx="26" cy="32" r="4" fill="currentColor" stroke="none" />
      <circle cx="38" cy="32" r="4" fill="currentColor" stroke="none" />
      <path d="M32 18a14 14 0 0 1 0 28a14 14 0 0 1 0-28" strokeOpacity=".8" />
      <path d="M32 9a23 23 0 0 1 0 46a23 23 0 0 1 0-46" strokeOpacity=".45" strokeDasharray="5 5" />
    </>
  ),
  fusee: (
    <>
      <path d="M32 8c7 6 9 16 9 26H23c0-10 2-20 9-26z" />
      <path d="M23 30l-6 8h6m18-8l6 8h-6" />
      <circle cx="32" cy="24" r="3" />
      <path d="M28 40v6m8-6v6" />
      <path d="M14 54h36" />
      <path d="M32 46v5" strokeDasharray="2 3" />
    </>
  ),
  "trou-noir": (
    <>
      <circle cx="32" cy="32" r="9" fill="currentColor" stroke="none" />
      <path d="M12 32a20 20 0 0 1 40 0" strokeWidth="5" strokeOpacity=".5" />
      <path d="M52 32a20 20 0 0 1-40 0" strokeWidth="3" />
    </>
  ),
  telescope: (
    <>
      <path d="M32 12l9 5.2v10.4L32 32.8l-9-5.2V17.2z" />
      <path d="M41 27.6l9 5.2v10.4l-9 5.2-9-5.2V32.8zM23 27.6l9 5.2v10.4l-9 5.2-9-5.2V32.8z" />
      <path d="M12 54h40" />
    </>
  ),
  pousse: (
    <>
      <path d="M8 50c8-6 40-6 48 0" />
      <path d="M32 48V28" />
      <path d="M32 34c-10 0-13-6-13-12c9 0 13 5 13 12zM32 28c0-8 4-12 12-12c0 8-4 12-12 12z" />
      <circle cx="16" cy="14" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="50" cy="26" r="1.2" fill="currentColor" stroke="none" />
    </>
  ),
  antenne: (
    <>
      <path d="M8 52c8-5 40-5 48 0" />
      <path d="M16 30a16 16 0 0 0 32 0z" />
      <path d="M32 30V16m0 30v-0.01M32 46v4" />
      <circle cx="32" cy="14" r="2.5" />
      <path d="M22 10a14 14 0 0 1 20 0" strokeOpacity=".5" strokeDasharray="3 4" />
    </>
  ),
};

export function ExhibitIcon({ name, className = "" }: { name: IconName; className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {PATHS[name]}
    </svg>
  );
}
