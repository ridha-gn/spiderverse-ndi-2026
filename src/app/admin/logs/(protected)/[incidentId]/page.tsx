import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Breadcrumb, LogEvent } from "@/db/schema";
import { diagnose, type Diagnosis } from "@/lib/logger/diagnose";
import { CopyButton } from "../../_components/CopyButton";
import { LevelBadge } from "../../_components/LevelBadge";
import { LEVEL_LABEL, formatDateTime, formatTime, formatTimeSec, shortId } from "../../_lib/format";
import { getIncident, getPrecedingSignals, type IncidentDetail } from "../../_lib/queries";
import { getScope } from "../../_lib/scope";

export const metadata: Metadata = { title: "Diagnostic — Logs" };
export const dynamic = "force-dynamic";

export default async function IncidentPage({ params }: { params: Promise<{ incidentId: string }> }) {
  const { incidentId } = await params;
  if (!/^[0-9a-f]{16}$/.test(incidentId)) notFound();

  const scope = await getScope();
  const incident = await getIncident(scope, incidentId);
  if (!incident) notFound();

  const latest = incident.events[0];
  const diagnosis = diagnose(incident.message, latest?.context);
  const crumbs = incident.events.find((e) => e.breadcrumbs?.length)?.breadcrumbs ?? [];
  const signals = await getPrecedingSignals(scope, incident.fingerprint, incident.firstSeen);
  const markdown = devSummary(incident, diagnosis, crumbs);

  return (
    <main id="contenu" className="mx-auto max-w-5xl px-4 py-6 md:px-8 md:py-8">
      <Link href="/admin/logs" className="inline-flex min-h-11 items-center text-sm font-semibold text-glow underline underline-offset-4">
        ← Tous les incidents
      </Link>

      <header className="mt-4">
        <div className="flex flex-wrap items-center gap-3">
          <LevelBadge level={incident.level} />
          <span className="text-sm text-mist">Incident {shortId(incident.fingerprint)}</span>
        </div>
        <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">{incident.component}</h1>
        <p className="mt-1 text-lg text-lavender">{incident.message}</p>
      </header>

      <dl className="mt-6 grid grid-cols-2 overflow-hidden rounded-2xl border border-thread bg-panel lg:grid-cols-4">
        <Fact label="Première occurrence" value={formatDateTime(incident.firstSeen)} />
        <Fact label="Dernière occurrence" value={formatDateTime(incident.lastSeen)} />
        <Fact label="Occurrences" value={String(incident.count)} />
        <Fact label="Sessions touchées" value={String(incident.sessions)} />
      </dl>

      <section aria-labelledby="diag-title" className="mt-6 rounded-2xl border-2 border-glow/50 bg-[#22265a] p-5">
        <h2 id="diag-title" className="font-display text-xl font-extrabold">Diagnostic</h2>
        <dl className="mt-3 space-y-3">
          <div>
            <dt className="text-sm font-semibold text-glow">Cause probable</dt>
            <dd className="mt-0.5">{diagnosis.cause}</dd>
          </div>
          <div>
            <dt className="text-sm font-semibold text-glow">Action suggérée</dt>
            <dd className="mt-0.5 font-semibold">{diagnosis.action}</dd>
          </div>
          <div>
            <dt className="text-sm font-semibold text-glow">Où</dt>
            <dd className="mt-0.5">
              Composant <strong>{incident.component}</strong>
              {incident.routes.length > 0 && <> · {incident.routes.join(", ")}</>}
            </dd>
          </div>
        </dl>
      </section>

      {signals.length > 0 && (
        <section aria-labelledby="signals-title" className="mt-6">
          <h2 id="signals-title" className="font-display text-lg font-extrabold">Signaux juste avant</h2>
          <p className="text-sm text-mist">Autres incidents apparus dans les 10 minutes précédentes&nbsp;: souvent la vraie origine.</p>
          <ul className="mt-3 space-y-2">
            {signals.map((s) => (
              <li key={s.fingerprint} className="flex flex-wrap items-center gap-2 rounded-lg border border-thread bg-panel px-4 py-3">
                <span className="text-sm tabular-nums text-lavender">{formatTime(s.firstSeen)}</span>
                <LevelBadge level={s.level} />
                <Link href={`/admin/logs/${s.fingerprint}`} className="font-medium text-glow underline underline-offset-4">
                  {s.component}
                </Link>
                <span className="text-mist">
                  {s.message} ({s.count}&nbsp;×)
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="path-title" className="rounded-2xl border border-thread bg-panel p-5">
          <h2 id="path-title" className="font-display text-lg font-extrabold">Ce que faisait l’utilisateur</h2>
          {crumbs.length ? (
            <ol className="mt-3 space-y-2">
              {crumbs.map((c, index) => (
                <li key={`${c.at}-${index}`} className="flex gap-3 text-sm">
                  <span className="w-16 shrink-0 tabular-nums text-mist">{formatTimeSec(new Date(c.at))}</span>
                  <span>
                    {c.type === "page" ? "Page " : c.type === "click" ? "Clic sur " : ""}
                    <strong>{c.type === "click" ? `« ${c.label} »` : c.label}</strong>
                  </span>
                </li>
              ))}
              <li className="flex gap-3 text-sm font-bold text-bug">
                <span className="w-16 shrink-0 tabular-nums">{latest ? formatTimeSec(latest.timestamp) : ""}</span>
                <span>Plantage</span>
              </li>
            </ol>
          ) : (
            <p className="mt-3 text-sm text-mist">
              Pas de parcours enregistré (erreur côté serveur sans navigateur associé).
            </p>
          )}
        </section>

        <section aria-labelledby="timeline-title" className="rounded-2xl border border-thread bg-panel p-5">
          <h2 id="timeline-title" className="font-display text-lg font-extrabold">Chronologie</h2>
          <Timeline events={incident.events} />
        </section>
      </div>

      <section aria-labelledby="dev-title" className="mt-6 rounded-2xl border border-thread bg-panel p-5">
        <h2 id="dev-title" className="font-display text-lg font-extrabold">Transmettre à l’équipe dev</h2>
        <p className="mb-3 mt-1 text-sm text-mist">Un résumé prêt à coller dans un message ou un ticket.</p>
        <CopyButton text={markdown} label="Copier pour l’équipe dev" />
        <details className="mt-3">
          <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-glow">Voir le résumé</summary>
          <pre className="mt-2 overflow-x-auto whitespace-pre-wrap rounded-lg bg-night-deep p-3 font-mono text-xs text-lavender">{markdown}</pre>
        </details>
      </section>

      {latest && (
        <details className="mt-6 rounded-2xl border border-thread bg-panel p-5">
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold">Détails techniques (dernière occurrence)</summary>
          <pre className="mt-3 overflow-x-auto rounded-lg bg-night-deep p-4 font-mono text-xs text-lavender">
            {JSON.stringify(
              {
                id: latest.id,
                horodatage: latest.timestamp.toISOString(),
                niveau: latest.level,
                source: latest.source,
                route: latest.route,
                actionUtilisateur: latest.userAction,
                requestId: latest.requestId,
                navigateur: latest.userAgent,
                contexte: latest.context,
              },
              null,
              2,
            )}
          </pre>
        </details>
      )}
    </main>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-b border-r border-thread p-4">
      <dt className="text-sm text-mist">{label}</dt>
      <dd className="mt-1 font-display text-xl font-extrabold">{value}</dd>
    </div>
  );
}

/** Occurrences grouped per minute (or per hour when spread over > 3 h). */
function Timeline({ events }: { events: LogEvent[] }) {
  if (!events.length) return null;
  const span = events[0].timestamp.getTime() - events[events.length - 1].timestamp.getTime();
  const perHour = span > 3 * 3_600_000;
  const buckets = new Map<string, number>();
  for (const e of [...events].reverse()) {
    const label = perHour ? `${formatDateTime(e.timestamp).slice(0, -3)}h` : formatTime(e.timestamp);
    buckets.set(label, (buckets.get(label) ?? 0) + 1);
  }
  const rows = [...buckets.entries()].slice(-20);
  const max = Math.max(...rows.map(([, n]) => n));
  return (
    <ol className="mt-3 space-y-1.5">
      {rows.map(([label, n]) => (
        <li key={label} className="flex items-center gap-3 text-sm">
          <span className="w-28 shrink-0 tabular-nums text-mist">{label}</span>
          <span aria-hidden="true" className="h-3 rounded bg-bug" style={{ width: `${Math.max(6, (n / max) * 100)}%` }} />
          <span className="shrink-0">
            {n}&nbsp;<span className="sr-only">occurrence{n > 1 ? "s" : ""}</span>
            <span aria-hidden="true">×</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

function devSummary(incident: IncidentDetail, d: Diagnosis, crumbs: Breadcrumb[]): string {
  const steps = crumbs.length
    ? crumbs.map((c, i) => `${i + 1}. ${c.type === "page" ? `Ouvrir ${c.label}` : `Cliquer sur « ${c.label} »`}`).join("\n")
    : "1. Non disponible (erreur serveur) : voir la route ci-dessus.";
  return [
    `## Incident ${shortId(incident.fingerprint)} — ${incident.component}`,
    "",
    `**Quoi :** ${incident.message} (${LEVEL_LABEL[incident.level].toLowerCase()})`,
    `**Quand :** première fois ${formatDateTime(incident.firstSeen)}, dernière fois ${formatDateTime(incident.lastSeen)} (heure de Paris)`,
    `**Où :** composant ${incident.component}${incident.routes.length ? ` · ${incident.routes.join(", ")}` : ""}`,
    `**Combien :** ${incident.count} occurrence(s) · ${incident.sessions} session(s) touchée(s)`,
    "",
    "**Étapes pour reproduire :**",
    steps,
    "",
    `**Cause probable :** ${d.cause}`,
    `**Correctif suggéré :** ${d.action}`,
    `**ID incident :** ${incident.fingerprint}`,
  ].join("\n");
}
