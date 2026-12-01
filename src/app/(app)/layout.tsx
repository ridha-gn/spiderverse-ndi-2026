import Link from "next/link";
import type { ReactNode } from "react";

// Shell of the national-subject app. The core experience is built on Thursday.
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-4">
          <span aria-hidden="true" className="size-8 rounded-[10px] bg-gradient-to-br from-primary to-accent" />
          <Link href="/" className="inline-flex min-h-11 items-center text-lg font-bold">
            Spiderverse
          </Link>
        </div>
      </header>
      {children}
      <footer className="mt-auto border-t border-line bg-surface">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-6 text-sm text-ink-muted">
          <span>Nuit de l’Info 2026 · équipe Spiderverse</span>
          <Link href="/jury" className="inline-flex min-h-11 items-center font-medium text-primary-700 underline underline-offset-4">
            Espace jury
          </Link>
          <a
            href="https://github.com/ridha-gn/spiderverse-ndi-2026"
            className="inline-flex min-h-11 items-center font-medium text-primary-700 underline underline-offset-4"
          >
            Code source (licence MIT)
          </a>
        </div>
      </footer>
    </div>
  );
}
