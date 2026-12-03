import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/ui/Logo";
import { displayFont } from "@/lib/fonts";
import { CasseSite } from "./mur/_components/CasseSite";
import { ShareBar } from "../conforme/_components/ShareBar";

// Shell of the museum (national subject): header, visitor navigation, footer.
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div className={`${displayFont.variable} flex min-h-dvh flex-col`}>
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-6 px-4 py-2">
          <Link href="/" className="flex min-h-11 items-center gap-3 font-display text-lg font-extrabold">
            <Logo />
            Le Musée qui s’efface
          </Link>
          <nav aria-label="Navigation du musée">
            <ul className="flex flex-wrap gap-x-1 text-sm font-medium sm:text-base">
              <li>
                <Link href="/salles" className="flex min-h-11 items-center rounded-lg px-3 hover:bg-surface">
                  Plan du musée
                </Link>
              </li>
              <li>
                <Link href="/table" className="flex min-h-11 items-center rounded-lg px-3 hover:bg-surface">
                  Casino des Souvenirs
                </Link>
              </li>
              <li>
                <Link href="/mur" className="flex min-h-11 items-center rounded-lg px-3 hover:bg-surface">
                  Mur de l’Oubli
                </Link>
              </li>
              <li>
                <Link href="/billet" className="flex min-h-11 items-center rounded-lg px-3 hover:bg-surface">
                  Votre billet
                </Link>
              </li>
            </ul>
          </nav>
        </div>
      </header>
      {children}
      <CasseSite />
      <footer className="mt-auto border-t border-line bg-surface">
        <div className="mx-auto max-w-5xl px-4 pt-6">
          <ShareBar />
        </div>
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-6 text-sm text-ink-muted">
          <span>Nuit de l’Info 2026 · équipe Spiderverse</span>
          <Link href="/jury" className="inline-flex min-h-11 items-center font-medium text-primary-700 underline underline-offset-4">
            Espace jury
          </Link>
          <a
            href="https://un-cafe-deux-sucres.spiderverse-ndi.xyz"
            className="inline-flex min-h-11 items-center font-medium text-primary-700 underline underline-offset-4"
          >
            Coulisses&nbsp;: nos logs
          </a>
          <a
            href="https://github.com/ridha-gn/spiderverse-ndi-2026"
            className="inline-flex min-h-11 items-center font-medium text-primary-700 underline underline-offset-4"
          >
            Code source (licence MIT)
          </a>
          <Link href="/mentions-legales" className="inline-flex min-h-11 items-center font-medium text-primary-700 underline underline-offset-4">
            Mentions légales
          </Link>
          <Link href="/confidentialite" className="inline-flex min-h-11 items-center font-medium text-primary-700 underline underline-offset-4">
            Confidentialité
          </Link>
          <Link href="/statistiques" className="inline-flex min-h-11 items-center font-medium text-primary-700 underline underline-offset-4">
            Statistiques
          </Link>
        </div>
      </footer>
    </div>
  );
}
