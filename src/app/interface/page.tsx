import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/ui/Logo";
import { displayFont } from "@/lib/fonts";

// The « Interface » section, empty for now and to be filled later (README.md).
// Served at the root of interface.spiderverse-ndi.xyz (src/lib/subdomains.ts)
// and at /interface on every other address.

const MUSEUM = "https://spiderverse-ndi.xyz";
const LINK = "inline-flex min-h-11 items-center font-medium text-primary-700 underline underline-offset-4";

export const metadata: Metadata = {
  title: "Interface",
};

export default function InterfacePage() {
  return (
    <div className={`${displayFont.variable} flex min-h-dvh flex-col`}>
      <main id="contenu" className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:py-16">
        <Logo size={44} />
        <h1 className="mt-6 font-display text-4xl font-extrabold tracking-tight sm:text-6xl">Interface</h1>
      </main>
      <footer className="border-t border-line bg-surface">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-6 text-sm text-ink-muted">
          <span>Nuit de l’Info 2026 · équipe Spiderverse</span>
          <a href={MUSEUM} className={LINK}>
            Le musée
          </a>
          <Link href="/mentions-legales" className={LINK}>
            Mentions légales
          </Link>
        </div>
      </footer>
    </div>
  );
}
