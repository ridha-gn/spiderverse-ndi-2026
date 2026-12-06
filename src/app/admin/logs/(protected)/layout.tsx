import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";
import { Logo } from "@/components/ui/Logo";
import { NavLink } from "../_components/NavLink";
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

// « La Toile » night theme wraps every admin page (palette: _lib/theme.ts, values in globals.css).
export default async function AdminLogsLayout({ children }: { children: ReactNode }) {
  await requireAdmin();
  const { scenarioId } = await getScope();

  return (
    <div className={`theme-toile theme-logs ${displayFont.variable} logs-backdrop min-h-dvh text-silk md:flex`}>
      <aside className="border-b border-thread md:sticky md:top-0 md:flex md:h-dvh md:w-56 md:shrink-0 md:flex-col md:border-b-0 md:border-r">
        <div className="logs-solid flex flex-1 flex-col px-3 py-3 md:px-4 md:py-6">
          <p className="flex items-center gap-2.5 px-1 font-display text-lg font-extrabold whitespace-nowrap text-silk">
            <Logo size={26} />
            Spiderverse Logs
          </p>
          <nav aria-label="Administration des logs" className="mt-2 flex flex-1 flex-col md:mt-8">
            <ul className="-mx-1 flex gap-1 overflow-x-auto text-sm md:mx-0 md:flex-col md:overflow-visible">
              {NAV.map((item) => (
                <li key={item.href}>
                  <NavLink href={item.href}>{item.label}</NavLink>
                </li>
              ))}
              <li className="md:hidden">
                <LogoutButton />
              </li>
            </ul>
            <div className="mt-auto hidden border-t border-thread pt-3 text-sm md:block">
              <LogoutButton />
            </div>
          </nav>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        {scenarioId && (
          <div role="status" className="border-b border-warning/50 px-4 py-2 text-sm md:px-8">
            <div className="logs-solid mx-auto flex max-w-6xl flex-wrap items-center gap-x-5">
              <p className="text-silk">
                <Icon name="chrono" className="mr-1.5 text-warning" />
                Mode scénario&nbsp;: vous voyez les journaux simulés de votre partie.
              </p>
              <Link href="/admin/logs/scenario" className="inline-flex min-h-11 items-center font-semibold text-glow underline underline-offset-4">
                Retour aux questions
              </Link>
              <form action={leaveScenario}>
                <button type="submit" className="inline-flex min-h-11 items-center text-mist underline underline-offset-4 hover:text-silk">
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

function LogoutButton() {
  return (
    <form action={logout}>
      <button
        type="submit"
        className="flex min-h-11 w-full items-center whitespace-nowrap rounded-[6px] px-3 text-left text-mist transition-colors hover:bg-raised hover:text-silk"
      >
        Déconnexion
      </button>
    </form>
  );
}
