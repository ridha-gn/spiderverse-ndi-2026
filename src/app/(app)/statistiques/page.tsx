import type { Metadata } from "next";
import Link from "next/link";
import { RETENTION_MONTHS, siteName } from "@/app/conforme/_lib/audience";
import { TIME_ZONE, readStats } from "@/app/conforme/_lib/server/store";

const NB = " ";

export const metadata: Metadata = { title: "Statistiques de visite" };

// « Conforme by design »: the site's audience, public, so anyone (the jury first) can check that a visit
// is counted. Always read fresh: a visit made a few seconds ago must already be here.
export const dynamic = "force-dynamic";

const number = new Intl.NumberFormat("fr-FR");
const time = new Intl.DateTimeFormat("fr-FR", { timeZone: TIME_ZONE, day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
const dayLabel = (day: string) =>
  new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" }).format(new Date(`${day}T12:00:00Z`));

export default async function StatisticsPage() {
  const stats = await readStats();
  const peak = Math.max(1, ...(stats?.days.map((d) => d.count) ?? []));

  return (
    <main id="contenu" data-component="Conforme · Statistiques" className="mx-auto w-full max-w-5xl px-4 pb-16 pt-10">
      <h1 className="font-display text-4xl font-extrabold tracking-tight sm:text-5xl">Statistiques de visite</h1>
      <p className="mt-3 max-w-prose text-lg text-ink-muted">
        Notre propre compteur, sans cookie et sans pistage{NB}: pour chaque page vue, nous gardons la date et l’heure, le site et la
        page. Rien d’autre, ni adresse IP, ni identifiant, ni navigateur. Ces chiffres sont publics.
      </p>
      <p className="mt-2 text-sm text-ink-muted">
        Heure de Paris. Conservation{NB}: {RETENTION_MONTHS}{NB}mois. Le détail est expliqué dans notre{" "}
        <Link href="/confidentialite#audience" className="font-medium text-primary-700 underline underline-offset-4">
          politique de confidentialité
        </Link>
        .
      </p>

      {!stats ? (
        <p role="alert" className="mt-8 rounded-xl border border-line bg-surface p-4 font-semibold">
          Les statistiques ne répondent pas pour le moment. Réessayez dans un instant.
        </p>
      ) : (
        <>
          <dl className="mt-8 grid gap-4 sm:grid-cols-3">
            {[
              { label: "Pages vues aujourd’hui", value: stats.today },
              { label: "Ces 7 derniers jours", value: stats.week },
              { label: "Depuis le début", value: stats.total },
            ].map((item) => (
              <div key={item.label} className="rounded-xl border border-line bg-surface p-4">
                <dt className="text-sm font-medium text-ink-muted">{item.label}</dt>
                <dd className="mt-1 font-display text-4xl font-extrabold">{number.format(item.value)}</dd>
              </div>
            ))}
          </dl>

          <section aria-labelledby="dernieres" className="mt-10">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h2 id="dernieres" className="font-display text-2xl font-extrabold">
                Dernières pages vues
              </h2>
              <Link href="/statistiques" prefetch={false} className="inline-flex min-h-11 items-center rounded-lg border border-line px-4 font-medium hover:bg-surface">
                Actualiser
              </Link>
            </div>
            <p className="mt-1 text-sm text-ink-muted">Une visite apparaît ici quelques secondes après avoir été faite. La plus récente est en haut.</p>
            {stats.latest.length === 0 ? (
              <p className="mt-4 text-ink-muted">Aucune visite pour l’instant.</p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[22rem] border-collapse text-left text-sm">
                  <caption className="sr-only">Les {stats.latest.length} dernières pages vues</caption>
                  <thead>
                    <tr className="border-b border-line text-ink-muted">
                      <th scope="col" className="py-2 pr-4 font-medium">Date et heure</th>
                      <th scope="col" className="py-2 pr-4 font-medium">Site</th>
                      <th scope="col" className="py-2 font-medium">Page</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.latest.map((hit, i) => (
                      <tr key={`${hit.at.getTime()}-${i}`} className="border-b border-line/60">
                        <td className="py-2 pr-4 tabular-nums">{time.format(hit.at)}</td>
                        <td className="py-2 pr-4">{siteName(hit.site)}</td>
                        <td className="py-2 font-mono">{hit.path}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section aria-labelledby="jours" className="mt-10">
            <h2 id="jours" className="font-display text-2xl font-extrabold">
              Les 14 derniers jours
            </h2>
            <table className="mt-4 w-full border-collapse text-sm">
              <caption className="sr-only">Pages vues par jour, sur les 14 derniers jours</caption>
              <thead className="sr-only">
                <tr>
                  <th scope="col">Jour</th>
                  <th scope="col">Pages vues</th>
                </tr>
              </thead>
              <tbody>
                {stats.days.map((d) => (
                  <tr key={d.day}>
                    <th scope="row" className="w-28 py-1 pr-3 text-left font-normal text-ink-muted">
                      {dayLabel(d.day)}
                    </th>
                    <td className="py-1">
                      <span className="flex items-center gap-2">
                        <span aria-hidden="true" className="block h-3 rounded-full bg-primary" style={{ width: `${(d.count / peak) * 80}%`, minWidth: d.count ? "0.5rem" : 0 }} />
                        <span className="tabular-nums">{number.format(d.count)}</span>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section aria-labelledby="pages" className="mt-10">
            <h2 id="pages" className="font-display text-2xl font-extrabold">
              Pages les plus vues
            </h2>
            {stats.pages.length === 0 ? (
              <p className="mt-4 text-ink-muted">Aucune page vue pour l’instant.</p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[22rem] border-collapse text-left text-sm">
                  <caption className="sr-only">Pages les plus vues depuis le début</caption>
                  <thead>
                    <tr className="border-b border-line text-ink-muted">
                      <th scope="col" className="py-2 pr-4 font-medium">Page</th>
                      <th scope="col" className="py-2 pr-4 font-medium">Site</th>
                      <th scope="col" className="py-2 text-right font-medium">Vues</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.pages.map((page) => (
                      <tr key={`${page.site} ${page.path}`} className="border-b border-line/60">
                        <td className="py-2 pr-4 font-mono">{page.path}</td>
                        <td className="py-2 pr-4">{siteName(page.site)}</td>
                        <td className="py-2 text-right tabular-nums">{number.format(page.count)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </main>
  );
}
