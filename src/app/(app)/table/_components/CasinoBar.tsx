"use client";

// What stays on screen in every game of the casino: chips, title, the ticket's line, sound (off until turned on),
// « Comment jouer » (open on the first visit), the server's messages, achievements just earned, and the games.

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { ACHIEVEMENTS, billetLine, titleOf } from "../_lib/games/progress";
import { LevelLine } from "./Level";
import { ownedCount } from "../_lib/games/collection";
import { clearAnnouncements } from "../_lib/store/client";
import { Jeton } from "./Jeton";
import type { CasinoHook } from "./useCasino";

const NB = " ";

export const GAMES = [
  { href: "/table", label: "Roue et Table du Temps" },
  { href: "/table/poker", label: "Poker des Souvenirs" },
  { href: "/table/des", label: "Dés du Futur" },
  { href: "/table/roulette", label: "Roulette Souvenir" },
  { href: "/table/jackpot", label: "Jackpot Souvenir" },
  { href: "/table/collection", label: "Vitrine de collection" },
  { href: "/table/progression", label: "Votre progression" },
] as const;

export function CasinoNav() {
  const path = usePathname();
  return (
    <nav aria-label="Les jeux du casino" className="mt-4">
      <ul className="flex gap-2 overflow-x-auto pb-1">
        {GAMES.map((game) => {
          const here = path === game.href;
          return (
            <li key={game.href} className="shrink-0">
              <Link
                href={game.href}
                aria-current={here ? "page" : undefined}
                className={`flex min-h-11 items-center rounded-xl px-3 text-sm font-bold ${
                  here ? "bg-warning text-ink" : "border-2 border-thread text-white hover:border-warning"
                }`}
              >
                {game.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function HowToPlay({ casino, open }: { casino: CasinoHook; open: boolean }) {
  const { play } = casino;
  return (
    <details
      open={open}
      onToggle={(event) => {
        if (!event.currentTarget.open && open) void play({ type: "guide" });
      }}
      className="rounded-xl bg-raised p-3 text-sm"
    >
      <summary className="min-h-11 cursor-pointer content-center font-semibold">Comment jouer</summary>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-lavender">
        <li>Vous commencez avec 10 jetons virtuels. Ils n’ont aucune valeur et ne s’achètent pas.</li>
        <li>
          À la Table du Temps, la Roue des Connaissances tire une carte du musée{NB}: misez 1 à 3 jetons sur «{NB}Fait réel{NB}» ou «{NB}Souvenir du
          futur{NB}». Bonne réponse{NB}: vous gagnez votre mise et la carte.
        </li>
        <li>Au Poker des Souvenirs, Nova dit vrai ou bluffe. À vous de la démasquer.</li>
        <li>Aux Dés du Futur, comparez le hasard observé à la théorie.</li>
        <li>La Roulette et le Jackpot coûtent 2 jetons et donnent des cartes, jusqu’à l’édition légendaire.</li>
        <li>Plus de jetons{NB}? La maison vous en prête 3. Vous ne perdez jamais vos cartes.</li>
        <li>C’est le serveur du musée qui tire et qui compte{NB}: un coup ne peut pas être joué ou payé deux fois.</li>
      </ul>
    </details>
  );
}

export function CasinoBar({ casino, total }: { casino: CasinoHook; total: number }) {
  const { view, status, busy, play } = casino;
  const unlocked = status.unlocked;

  // Achievements just earned, the server's notice: announced, then forgotten after a while.
  useEffect(() => {
    if (unlocked.length === 0 && !status.notice) return;
    const timer = window.setTimeout(() => clearAnnouncements(), 9000);
    return () => window.clearTimeout(timer);
  }, [unlocked, status.notice]);

  if (!view) {
    return (
      <div className="rounded-3xl bg-panel p-4 text-white" aria-busy="true">
        <p className="text-mist">{status.error ?? "Le casino ouvre ses portes…"}</p>
        {status.error && (
          <button type="button" onClick={() => void play({ type: "hello" })} className="mt-2 min-h-11 rounded-xl bg-warning px-4 font-bold text-ink">
            Réessayer
          </button>
        )}
      </div>
    );
  }

  const owned = ownedCount(view.collection);
  const { title } = titleOf(owned);
  const earned = ACHIEVEMENTS.filter((a) => view.achievements.includes(a.id));

  return (
    <div className="rounded-3xl bg-panel p-4 text-white sm:p-5" aria-busy={busy}>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <p className="flex items-center gap-2 text-2xl font-extrabold" aria-live="polite">
          <Jeton className="size-8" />
          {view.chips} jeton{view.chips > 1 ? "s" : ""}
        </p>
        <p>
          <span className="block text-sm text-mist">Votre titre</span>
          <span className="font-bold">{title}</span>
        </p>
        <p>
          <span className="block text-sm text-mist">Votre niveau</span>
          <LevelLine memory={view.memory} />
        </p>
        <p className="font-semibold">{billetLine(owned, total)}</p>
        <label className="flex min-h-11 cursor-pointer items-center gap-2">
          <input type="checkbox" checked={view.sound} disabled={busy} onChange={(e) => void play({ type: "sound", on: e.target.checked })} className="size-4 accent-warning" />
          Sons
        </label>
      </div>

      <div role="status" aria-live="polite" className="empty:hidden">
        {unlocked.length > 0 && (
          <p className="mt-3 rounded-xl border-2 border-warning bg-[#2a1f10] p-3 font-semibold">
            Succès débloqué{NB}: {unlocked.map((id) => ACHIEVEMENTS.find((a) => a.id === id)?.name).join(", ")}{NB}!
          </p>
        )}
        {status.notice && <p className="mt-3 rounded-xl bg-raised p-3">{status.notice}</p>}
      </div>
      {status.error && (
        <p role="alert" className="mt-3 rounded-xl border-2 border-bug bg-danger-50 p-3 font-semibold text-danger-700">
          {status.error}
        </p>
      )}

      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <HowToPlay casino={casino} open={!view.guideSeen} />
        <details className="rounded-xl bg-raised p-3 text-sm">
          <summary className="min-h-11 cursor-pointer content-center font-semibold">
            Succès{NB}: {earned.length} sur {ACHIEVEMENTS.length}
          </summary>
          <ul className="mt-2 space-y-1">
            {ACHIEVEMENTS.map((a) => {
              const done = view.achievements.includes(a.id);
              return (
                <li key={a.id} className={done ? "text-white" : "text-mist"}>
                  <span className="font-semibold">
                    {done ? "Obtenu" : "À faire"}
                    {NB}: {a.name}
                  </span>{" "}
                  — {a.what}
                </li>
              );
            })}
          </ul>
        </details>
      </div>
      <CasinoNav />
    </div>
  );
}
