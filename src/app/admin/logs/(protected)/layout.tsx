import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";
import { Logo } from "@/components/ui/Logo";
import { logout, leaveScenario } from "../_lib/actions";
import { requireAdmin } from "../_lib/auth";
import { displayFont } from "../_lib/fonts";
import { getScope } from "../_lib/scope";

export const metadata: Metadata = { robots: { index: false } };

const NAV = [
  { href: "/admin/logs", label: "Incidents" },
  { href: "/admin/logs/scenario", label: "Scénario jury" },
  { href: "/jury", label: "Espace jury" },
];

// « La Toile » night theme wraps every admin page (see globals.css).
export default async function AdminLogsLayout({ children }: { children: ReactNode }) {
  await requireAdmin();
  const { scenarioId } = await getScope();

  return (
    <div className={`theme-toile ${displayFont.variable} min-h-dvh bg-night text-white md:flex`}>
      <aside className="border-b border-thread bg-night-deep md:sticky md:top-0 md:h-dvh md:w-60 md:shrink-0 md:border-b-0 md:border-r">
        <div className="px-4 py-3 md:px-5 md:py-6">
          <p className="flex items-center gap-2 whitespace-nowrap font-display text-lg font-extrabold">
            <Logo size={28} />
            Spiderverse · Logs
          </p>
          <nav aria-label="Administration des logs" className="mt-2 md:mt-8">
            <ul className="-mx-1 flex gap-1 overflow-x-auto text-sm md:mx-0 md:flex-col md:overflow-visible md:text-base">
              {NAV.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="flex min-h-11 items-center whitespace-nowrap rounded-lg px-3 text-mist hover:bg-raised hover:text-white"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
              <li>
                <form action={logout}>
                  <button
                    type="submit"
                    className="flex min-h-11 w-full items-center whitespace-nowrap rounded-lg px-3 text-left text-mist hover:bg-raised hover:text-white"
                  >
                    Déconnexion
                  </button>
                </form>
              </li>
            </ul>
          </nav>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        {scenarioId && (
          <div role="status" className="border-b border-warning/40 bg-[#3a2e14] px-4 py-2 text-sm md:px-8">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4">
              <p className="font-medium text-white">
                <Icon name="chrono" className="mr-1.5 text-warning" />
                Mode scénario&nbsp;: vous voyez les journaux simulés de votre
                partie.
              </p>
              <Link href="/admin/logs/scenario" className="inline-flex min-h-11 items-center font-semibold text-glow underline underline-offset-4">
                Retour aux questions
              </Link>
              <form action={leaveScenario}>
                <button type="submit" className="inline-flex min-h-11 items-center font-semibold text-mist underline underline-offset-4">
                  Quitter le scénario
                </button>
              </form>
            </div>
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
