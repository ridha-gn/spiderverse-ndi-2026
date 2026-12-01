import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { logout, leaveScenario } from "../_lib/actions";
import { requireAdmin } from "../_lib/auth";
import { getScope } from "../_lib/scope";

export const metadata: Metadata = { robots: { index: false } };

const NAV = [
  { href: "/admin/logs", label: "Incidents" },
  { href: "/admin/logs/scenario", label: "Scénario jury" },
  { href: "/jury", label: "Espace jury" },
];

export default async function AdminLogsLayout({ children }: { children: ReactNode }) {
  await requireAdmin();
  const { scenarioId } = await getScope();

  return (
    <div className="min-h-dvh bg-surface md:flex">
      <aside className="bg-ink text-white md:sticky md:top-0 md:h-dvh md:w-60 md:shrink-0">
        <div className="flex items-center justify-between gap-4 px-4 py-4 md:block md:px-5 md:py-6">
          <p className="text-lg font-bold">
            <span aria-hidden="true">☕ </span>Logs
          </p>
          <nav aria-label="Administration des logs" className="md:mt-6">
            <ul className="flex flex-wrap gap-1 text-sm md:flex-col md:text-base">
              {NAV.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="block rounded-lg px-3 py-2 text-white/90 hover:bg-white/10 hover:text-white"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
              <li>
                <form action={logout}>
                  <button
                    type="submit"
                    className="block w-full rounded-lg px-3 py-2 text-left text-white/90 hover:bg-white/10 hover:text-white"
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
          <div role="status" className="border-b border-warning/40 bg-warning-50 px-4 py-3 text-sm md:px-8">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2">
              <p className="font-medium text-ink">
                <span aria-hidden="true">⏱ </span>Mode scénario&nbsp;: vous voyez les journaux simulés de votre
                partie.
              </p>
              <Link href="/admin/logs/scenario" className="font-semibold text-primary-700 underline underline-offset-4">
                Retour aux questions
              </Link>
              <form action={leaveScenario}>
                <button type="submit" className="font-semibold text-ink-muted underline underline-offset-4">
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
