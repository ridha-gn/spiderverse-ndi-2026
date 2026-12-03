"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { refresh as refreshCyber, useEscape } from "@/app/cyber-escape/_lib/client";
import { ARCHIVE_MEMORY, CHALLENGE as CYBER_ROOM, ROOM_PATH as CYBER_PATH } from "@/app/cyber-escape/_lib/game";
import { clientLogger } from "@/lib/logger/client";
import { LAST_MEMORY, QUEST, archiveStatus } from "../_lib/quest";
import { useQuestSteps } from "../_lib/quest-store";
import { resetVisit, useOrigin, useSavedSouvenirs } from "../_lib/visit-store";
import { billetLine } from "../table/_lib/games/progress";
import { useCasinoOwned } from "../table/_lib/store/client";

type SouvenirSummary = { id: string; title: string; year: number; room: string; roomName: string };

/**
 * « Votre billet »: what the visitor saved, a link to share it, and « Rejouer ».
 * With `sharedIds` it shows someone else's visit instead (read from the link).
 * `tableTotal` is the number of cards at the « Casino des Souvenirs » (every exhibit).
 */
export function Ticket({ souvenirs, sharedIds, tableTotal }: { souvenirs: SouvenirSummary[]; sharedIds: string[] | null; tableTotal: number }) {
  const router = useRouter();
  const mine = useSavedSouvenirs();
  const origin = useOrigin();
  // The secret quest is only on the visitor's own ticket: a shared link carries the saved souvenirs and nothing else.
  const secret = archiveStatus(useQuestSteps());
  const tableCards = useCasinoOwned().length;
  const [copyState, setCopyState] = useState<"idle" | "done" | "failed">("idle");

  // The 11th souvenir, « L’Archive inviolable », is saved in the Cyber Escape Challenge: the game's server says whether its door is open.
  const cyber = useEscape();
  useEffect(() => {
    if (!sharedIds) void refreshCyber();
  }, [sharedIds]);
  const archive = { id: ARCHIVE_MEMORY.id, title: ARCHIVE_MEMORY.title, year: ARCHIVE_MEMORY.year, room: CYBER_PATH, roomName: CYBER_ROOM };
  const mineAll = cyber.view.stage.exit ? [...mine, archive.id] : mine;
  const savedIds = sharedIds ?? mineAll;
  const all = [...souvenirs, archive];
  const savedCount = all.filter((s) => savedIds.includes(s.id)).length;
  const total = all.length;
  const sharePath = `/billet?s=${all.filter((s) => mineAll.includes(s.id)).map((s) => s.id).join(",")}`;
  const shareUrl = `${origin}${sharePath}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopyState("done");
    } catch (error) {
      clientLogger.exception("Musée · Billet", error, { step: "copie du lien" });
      setCopyState("failed");
    }
  }

  function replay() {
    resetVisit();
    router.push("/");
  }

  return (
    <div data-component="Musée · Billet">
      <div className="rounded-2xl border-2 border-ink bg-white">
        <div className="border-b-2 border-dashed border-ink px-5 py-5 sm:px-7">
          <p className="text-ink-muted">{sharedIds ? "Billet partagé par un visiteur" : "Votre visite"}</p>
          <p className="mt-1 font-display text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl" role="status">
            {savedCount} souvenir{savedCount > 1 ? "s" : ""} sauvé{savedCount > 1 ? "s" : ""} sur {total}
          </p>
          <p className="mt-2 text-lg">
            {savedCount === total
              ? "Tous les souvenirs sont à l’abri. Merci !"
              : savedCount === 0
                ? "Les souvenirs du futur attendent encore d’être sauvés."
                : "Encore un petit effort : il reste des souvenirs à sauver."}
          </p>
        </div>
        <ul className="divide-y divide-line px-5 sm:px-7">
          {all.map((s) => {
            const ok = savedIds.includes(s.id);
            return (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3">
                <span>
                  <span className="font-semibold">{s.title}</span>
                  <span className="text-ink-muted">
                    {" "}
                    · {s.year} · {s.roomName}
                  </span>
                </span>
                {ok ? (
                  <span className="font-semibold text-success-700">
                    <Icon name="valide" className="mr-1" />
                    Sauvé
                  </span>
                ) : sharedIds ? (
                  <span className="text-ink-muted">Pas encore sauvé</span>
                ) : (
                  <Link
                    href={s.id === archive.id ? CYBER_PATH : `/salles/${s.room}#${s.id}`}
                    className="inline-flex min-h-11 items-center font-semibold text-primary-700 underline underline-offset-4"
                  >
                    Aller le sauver
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
        {!sharedIds && secret !== "hidden" && (
          <section aria-labelledby="secret-title" className="border-t-2 border-dashed border-ink px-5 py-5 sm:px-7">
            <h2 id="secret-title" className="font-display text-xl font-extrabold">
              Découverte secrète&nbsp;: {QUEST.name}
            </h2>
            <p className="text-ink-muted">Une salle cachée sous le musée, hors de la visite. Tout y est imaginé pour le jeu.</p>
            <ul className="mt-2 divide-y divide-line">
              <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3">
                <span className="font-semibold">La salle des Archives</span>
                <span className="font-semibold text-success-700">
                  <Icon name="valide" className="mr-1" />
                  Découverte
                </span>
              </li>
              <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3">
                <span>
                  <span className="font-semibold">{LAST_MEMORY.title}</span>
                  <span className="text-ink-muted">
                    {" "}
                    · {LAST_MEMORY.year} · {LAST_MEMORY.label}
                  </span>
                </span>
                {secret === "restored" ? (
                  <span className="font-semibold text-success-700">
                    <Icon name="valide" className="mr-1" />
                    Restauré
                  </span>
                ) : (
                  <span className="text-ink-muted">Pas encore restauré&nbsp;: il attend au centre de la salle</span>
                )}
              </li>
            </ul>
          </section>
        )}
        {!sharedIds && tableCards > 0 && (
          <section aria-labelledby="table-title" className="border-t-2 border-dashed border-ink px-5 py-5 sm:px-7">
            <h2 id="table-title" className="font-display text-xl font-extrabold">
              Casino des Souvenirs — 2046
            </h2>
            <p className="mt-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
              <span>
                <span className="font-semibold">{billetLine(tableCards, tableTotal)}</span>
                <span className="text-ink-muted"> · faits réels et souvenirs du futur reconnus</span>
              </span>
              <Link href="/table" className="inline-flex min-h-11 items-center font-semibold text-primary-700 underline underline-offset-4">
                Retourner au casino
              </Link>
            </p>
          </section>
        )}
      </div>

      {sharedIds ? (
        <p className="mt-6">
          <Link
            href="/"
            data-track="Faire ma propre visite"
            className="inline-flex min-h-11 items-center rounded-xl bg-primary px-5 py-3 font-semibold text-white hover:bg-primary-700"
          >
            Faire ma propre visite
          </Link>
        </p>
      ) : (
        <div className="mt-6 space-y-6">
          <section aria-labelledby="share-title">
            <h2 id="share-title" className="font-display text-xl font-extrabold">
              Partager votre billet
            </h2>
            <p className="text-ink-muted">Le lien contient seulement les souvenirs sauvés. Aucun nom, aucun compte.</p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <label htmlFor="share-link" className="sr-only">
                Lien de votre billet
              </label>
              <input
                id="share-link"
                readOnly
                value={shareUrl}
                onFocus={(event) => event.currentTarget.select()}
                className="min-h-11 min-w-0 flex-1 rounded-xl border border-line bg-surface px-3 py-2 text-sm"
              />
              <button
                type="button"
                onClick={copy}
                data-track="Copier le lien du billet"
                className="min-h-11 rounded-xl bg-ink px-5 py-2.5 font-semibold text-white hover:bg-ink/85"
              >
                Copier le lien
              </button>
            </div>
            <p role="status" className="mt-2 text-sm empty:hidden">
              {copyState === "done" && <span className="text-success-700">Lien copié.</span>}
              {copyState === "failed" && (
                <span className="text-danger-700">Copie impossible&nbsp;: sélectionnez le lien et copiez-le.</span>
              )}
            </p>
          </section>
          <button
            type="button"
            onClick={replay}
            data-track="Rejouer"
            className="min-h-11 rounded-xl border-2 border-ink px-5 py-2.5 font-semibold hover:bg-surface"
          >
            Rejouer
          </button>
        </div>
      )}
    </div>
  );
}
