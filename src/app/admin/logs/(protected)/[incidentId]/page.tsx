import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Breadcrumb, LogEvent } from "@/db/schema";
import { diagnose, type Diagnosis } from "@/lib/logger/diagnose";
import { CopyButton } from "../../_components/CopyButton";
import { LevelBadge } from "../../_components/LevelBadge";
import { LEVEL_LABEL, formatDateTime, formatDateTimeSec, formatTime, formatTimeSec } from "../../_lib/format";
import { getIncident, getPrecedingSignals, type IncidentDetail } from "../../_lib/queries";
import { getScope } from "../../_lib/scope";
import { LEVEL_COLOR } from "../../_lib/theme";
import { timelineBuckets, timelineNote } from "../../_lib/timeline";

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
    <main id="contenu" className="logs-solid mx-auto max-w-5xl px-4 py-6 md:px-8 md:py-8">
      <Link href="/admin/logs" className="inline-flex min-h-11 items-center text-sm font-semibold text-glow underline underline-offset-4">
        ← Tous les incidents
      </Link>

      <header className="mt-4">
        <div className="flex flex-wrap items-center gap-3">
          <LevelBadge level={incident.level} />
          <span className="text-sm text-mist">Premier signalement&nbsp;: {formatDateTime(incident.firstSeen)}</span>
        </div>
        <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-silk sm:text-4xl">{incident.component}</h1>
        <p className="mt-1 max-w-[70ch] text-lg text-mist">{incident.message}</p>
      </header>

      <dl className="mt-5 flex flex-wrap gap-x-10 gap-y-3 border-y border-thread py-4">
        <Fact label="Première occurrence" value={formatDateTime(incident.firstSeen)} />
        <Fact label="Dernière occurrence" value={formatDateTime(incident.lastSeen)} />
        <Fact label="Occurrences" value={String(incident.count)} />
        <Fact label="Sessions touchées" value={String(incident.sessions)} />
      </dl>

      <section aria-labelledby="diag-title" className="mt-6 rounded-[12px] border border-glow/60 bg-panel p-5 sm:p-6">
        <h2 id="diag-title" className="font-display text-xl font-extrabold text-silk">Diagnostic</h2>
        <dl className="mt-3 space-y-3">
          <div>
            <dt className="text-sm font-semibold text-glow">Cause probable</dt>
            <dd className="mt-0.5 text-silk">{diagnosis.cause}</dd>
          </div>
          <div>
            <dt className="text-sm font-semibold text-glow">Action suggérée</dt>
            <dd className="mt-0.5 font-semibold text-silk">{diagnosis.action}</dd>
          </div>
          <div>
            <dt className="text-sm font-semibold text-glow">Où</dt>
            <dd className="mt-0.5 text-silk">
              Composant <strong>{incident.component}</strong>
              {incident.routes.length > 0 && <>, sur {incident.routes.join(", ")}</>}
            </dd>
          </div>
        </dl>
      </section>

      {signals.length > 0 && (
        <section aria-labelledby="signals-title" className="mt-6">
          <h2 id="signals-title" className="font-display text-lg font-extrabold text-silk">Signaux juste avant</h2>
          <p className="text-sm text-mist">Autres incidents apparus dans les 10 minutes précédentes&nbsp;: souvent la vraie origine.</p>
          <ul className="mt-3 divide-y divide-thread overflow-hidden rounded-[12px] border border-thread bg-panel">
            {signals.map((s) => (
              <li key={s.fingerprint} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3">
                <span className="text-sm tabular-nums text-silk">{formatTime(s.firstSeen)}</span>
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
        <section aria-labelledby="path-title" className="rounded-[12px] border border-thread bg-panel p-5">
          <h2 id="path-title" className="font-display text-lg font-extrabold text-silk">Ce que faisait l’utilisateur</h2>
          {crumbs.length ? (
            <ol className="relative mt-4 space-y-3 before:absolute before:bottom-2 before:left-[5rem] before:top-2 before:w-px before:bg-thread">
              {crumbs.map((c, index) => (
                <li key={`${c.at}-${index}`} className="relative flex gap-8 text-sm">
                  <span className="w-16 shrink-0 tabular-nums text-mist">{formatTimeSec(new Date(c.at))}</span>
                  <span aria-hidden="true" className="absolute left-[4.75rem] top-1.5 h-2 w-2 rounded-full border border-glow bg-panel" />
                  <span className="text-silk">
                    {c.type === "page" ? "Page " : c.type === "click" ? "Clic sur " : ""}
                    <strong>{c.type === "click" ? `« ${c.label} »` : c.label}</strong>
                  </span>
                </li>
              ))}
              <li className="relative flex gap-8 text-sm font-bold text-bug">
                <span className="w-16 shrink-0 tabular-nums">{latest ? formatTimeSec(latest.timestamp) : ""}</span>
                <span aria-hidden="true" className="absolute left-[4.75rem] top-1.5 h-2 w-2 rounded-full bg-bug" />
                <span>Plantage</span>
              </li>
            </ol>
          ) : (
            <p className="mt-3 text-sm text-mist">
              Pas de parcours enregistré (erreur côté serveur sans navigateur associé).
            </p>
          )}
        </section>

        <section aria-labelledby="timeline-title" className="rounded-[12px] border border-thread bg-panel p-5">
          <h2 id="timeline-title" className="font-display text-lg font-extrabold text-silk">Chronologie</h2>
          <Timeline times={incident.events.map((e) => e.timestamp)} color={LEVEL_COLOR[incident.level]} />
          {timelineNote(incident.count, incident.events.length) && (
            <p className="mt-2 text-sm text-mist">{timelineNote(incident.count, incident.events.length)}</p>
          )}
        </section>
      </div>

      <Occurrences events={incident.events} total={incident.count} message={incident.message} />

      <section aria-labelledby="dev-title" className="mt-6 rounded-[12px] border border-thread bg-panel p-5">
        <h2 id="dev-title" className="font-display text-lg font-extrabold text-silk">Transmettre à l’équipe dev</h2>
        <p className="mb-3 mt-1 text-sm text-mist">Un résumé prêt à coller dans un message ou un ticket.</p>
        <CopyButton text={markdown} label="Copier pour l’équipe dev" />
        <details className="mt-3">
          <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-glow">Voir le résumé</summary>
          <pre className="mt-2 overflow-x-auto whitespace-pre-wrap rounded-[6px] bg-night p-3 font-mono text-xs text-silk">{markdown}</pre>
        </details>
      </section>

      {latest && (
        <details className="mt-6 rounded-[12px] border border-thread bg-panel p-5">
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-silk">Détails techniques (dernière occurrence)</summary>
          <pre className="mt-3 overflow-x-auto rounded-[6px] bg-night p-4 font-mono text-xs text-silk">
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
    <div>
      <dt className="text-sm text-mist">{label}</dt>
      <dd className="mt-0.5 font-semibold tabular-nums text-silk">{value}</dd>
    </div>
  );
}

/** Occurrences as columns, per minute (or per hour when spread over > 3 h); the list is read by screen readers. */
function Timeline({ times, color }: { times: Date[]; color: string }) {
  const buckets = timelineBuckets(times);
  if (!buckets.length) return null;
  const max = Math.max(...buckets.map((b) => b.n));
  return (
    <div className="mt-4">
      <ol className="flex h-32 items-end gap-1.5 border-b border-thread">
        {buckets.map((b) => (
          <li key={b.label} className="flex h-full min-w-0 max-w-6 flex-1 flex-col justify-end" title={`${b.label} : ${b.n}`}>
            <span className="sr-only">
              {b.label}&nbsp;: {b.n}&nbsp;occurrence{b.n > 1 ? "s" : ""}
            </span>
            <span aria-hidden="true" className="block rounded-t-[2px]" style={{ height: `${Math.max(4, (b.n / max) * 100)}%`, backgroundColor: color }} />
          </li>
        ))}
      </ol>
      <p aria-hidden="true" className="mt-1.5 flex justify-between gap-4 text-xs tabular-nums text-mist">
        <span>{buckets[0].label}</span>
        <span>
          max {max}&nbsp;×
        </span>
        <span>{buckets[buckets.length - 1].label}</span>
      </p>
    </div>
  );
}

/** Every stored occurrence, newest first: when to the second, where, what the user had just done. */
function Occurrences({ events, total, message }: { events: LogEvent[]; total: number; message: string }) {
  if (!events.length) return null;
  const note = timelineNote(total, events.length);
  return (
    <section aria-labelledby="occurrences-title" className="mt-6 rounded-[12px] border border-thread bg-panel p-5">
      <h2 id="occurrences-title" className="font-display text-lg font-extrabold text-silk">
        Toutes les occurrences <span className="font-sans text-base font-normal tabular-nums text-mist">({total})</span>
      </h2>
      <p className="mt-1 text-sm text-mist">
        Chaque erreur enregistrée, la plus récente en premier{note ? ` (${note.charAt(0).toLowerCase()}${note.slice(1)})` : ""}.
      </p>
      <div
        role="region"
        aria-labelledby="occurrences-title"
        tabIndex={0}
        className="mt-3 max-h-96 overflow-y-auto rounded-[6px] border border-thread focus-visible:outline-2 focus-visible:outline-glow"
      >
        <ol className="divide-y divide-thread">
          {events.map((e) => (
            <li key={e.id} className="grid gap-x-4 gap-y-0.5 px-3 py-2.5 text-sm sm:grid-cols-[13rem_1fr]">
              <time dateTime={e.timestamp.toISOString()} className="font-semibold tabular-nums text-silk">
                {formatDateTimeSec(e.timestamp)}
              </time>
              <span className="min-w-0 text-mist">
                <span className="text-silk">{e.route ?? "Route inconnue"}</span>
                {" · "}
                {e.source === "client" ? "navigateur" : "serveur"}
                {e.userAction && <> · {e.userAction}</>}
                {e.message !== message && <span className="block break-words text-silk">{e.message}</span>}
              </span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function devSummary(incident: IncidentDetail, d: Diagnosis, crumbs: Breadcrumb[]): string {
  const steps = crumbs.length
    ? crumbs.map((c, i) => `${i + 1}. ${c.type === "page" ? `Ouvrir ${c.label}` : `Cliquer sur « ${c.label} »`}`).join("\n")
    : "1. Non disponible (erreur serveur) : voir la route ci-dessus.";
  return [
    `## Incident — ${incident.component}`,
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
