"use client";

// Nova, the casino's AI guide, on the page: its line (chosen from the game, never generated), what it learned
// about the visitor, how it chooses, and the switch between Nova and pure chance with the real comparison.

import Link from "next/link";
import { errorEstimate, seen } from "../_lib/ai/croupier";
import { novaLine } from "../_lib/ai/nova";
import { byMode, calibration } from "../_lib/games/table";
import type { TableView } from "../_lib/store/view";
import type { CasinoHook } from "./useCasino";

const NB = " ";
const percent = (n: number) => `${Math.round(n * 100)}${NB}%`;

const GAME_PATH = { poker: "/table/poker", des: "/table/des", roulette: "/table/roulette", jackpot: "/table/jackpot", collection: "/table/collection" } as const;
const GAME_TO = { poker: "au Poker des Souvenirs", des: "aux Dés du Futur", roulette: "à la Roulette Souvenir", jackpot: "au Jackpot Souvenir", collection: "à la vitrine de collection" } as const;

/** Nova's face: a small hologram, drawn. Decorative. */
export function NovaFace({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className={className}>
      <defs>
        <radialGradient id="nova-glow" cx="50%" cy="45%" r="55%">
          <stop offset="0%" stopColor="#67e8f9" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#0e7490" stopOpacity="0.2" />
        </radialGradient>
      </defs>
      <circle cx="24" cy="24" r="23" fill="#082f49" stroke="#22d3ee" strokeWidth="1.5" />
      <path d="M12 44c1-9 6-13 12-13s11 4 12 13" fill="url(#nova-glow)" />
      <circle cx="24" cy="20" r="8.5" fill="url(#nova-glow)" />
      <path d="M15.5 17c0-6 4-9 8.5-9s8.5 3 8.5 8c-2-2-4-3-8.5-3s-6.5 2-8.5 4z" fill="#0f172a" />
      <path d="M21 41l3-5 3 5" fill="none" stroke="#f5d27a" strokeWidth="1.5" />
    </svg>
  );
}

/** Nova's line for where the visitor stands, with a link to the game it recommends. */
export function NovaSays({ view, roomName, links = true }: { view: TableView; roomName: (slug: string) => string; links?: boolean }) {
  const line = novaLine({ ...view, owned: Object.keys(view.collection).length }, roomName);
  return (
    <div className="flex items-start gap-3">
      <NovaFace className="size-12 shrink-0" />
      <div>
        <p className="rounded-2xl rounded-tl-none border border-glow/40 bg-[#0b2a3a] p-3 leading-relaxed text-white" aria-live="polite">
          {line.text}
        </p>
        {links && line.game && (
          <Link href={GAME_PATH[line.game]} className="mt-1 inline-flex min-h-11 items-center font-semibold text-glow underline underline-offset-4">
            Aller {GAME_TO[line.game]}
          </Link>
        )}
      </div>
    </div>
  );
}

/** « Ce que Nova a appris de vous »: answers, success rate and confidence for each of the ten kinds of card. */
export function Learned({ view, rooms }: { view: TableView; rooms: readonly { slug: string; name: string }[] }) {
  const cell = (arm: string) => {
    const n = seen(view.memory, arm);
    if (n === 0) return <span className="text-ink-muted">pas encore vu</span>;
    const record = view.memory[arm];
    const confidence = n >= 8 ? "élevée" : n >= 3 ? "moyenne" : "faible";
    return (
      <>
        <span className="font-semibold">{percent(record.right / n)}</span>
        <span className="text-ink-muted">
          {" "}
          · {n} rép. · confiance {confidence}
        </span>
      </>
    );
  };
  const weak = rooms.flatMap((room) =>
    (["reel", "futur"] as const)
      .filter((kind) => seen(view.memory, `${room.slug}:${kind}`) >= 2 && errorEstimate(view.memory, `${room.slug}:${kind}`) >= 0.4)
      .map((kind) => `${kind === "reel" ? "faits réels" : "souvenirs du futur"} de la ${room.name}`),
  );
  return (
    <section aria-labelledby="appris-titre">
      <h2 id="appris-titre" className="font-display text-xl font-extrabold">
        Ce que Nova a appris de vous
      </h2>
      <p className="mt-1 text-sm text-ink-muted">
        Pour chaque genre de carte{NB}: votre taux de réussite, le nombre de réponses, et la confiance de Nova dans cette estimation (faible sous 3 réponses,
        élevée à partir de 8).
      </p>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left">
              <th scope="col" className="py-1 pr-2 font-semibold">
                Salle
              </th>
              <th scope="col" className="py-1 pr-2 font-semibold">
                Faits réels
              </th>
              <th scope="col" className="py-1 font-semibold">
                Souvenirs du futur
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rooms.map((room) => (
              <tr key={room.slug}>
                <th scope="row" className="py-2 pr-2 text-left font-medium">
                  {room.name.replace("Salle ", "")}
                </th>
                <td className="py-2 pr-2">{cell(`${room.slug}:reel`)}</td>
                <td className="py-2">{cell(`${room.slug}:futur`)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-sm">
        <span className="font-semibold">À renforcer{NB}: </span>
        {weak.length > 0 ? weak.join(", ") : "rien pour l’instant. Nova continue d’essayer chaque genre de carte."}
      </p>
    </section>
  );
}

/** « Qui choisit les cartes ? »: Nova or chance, and the success rates really measured in each mode. */
export function ModeSwitch({ casino, name }: { casino: CasinoHook; name: string }) {
  const { view, play, busy } = casino;
  if (!view) return null;
  const modes = byMode(view.history);
  const share = (m: { count: number; right: number }) => percent(m.right / m.count);
  return (
    <fieldset disabled={busy}>
      <legend className="font-semibold">Qui choisit les cartes{NB}?</legend>
      <div className="mt-1 flex flex-wrap gap-x-6 gap-y-1">
        {(["ia", "hasard"] as const).map((mode) => (
          <label key={mode} className="flex min-h-11 cursor-pointer items-center gap-2">
            <input type="radio" name={name} checked={view.mode === mode} onChange={() => void play({ type: "mode", mode })} className="size-4 accent-warning" />
            {mode === "ia" ? "Mode IA (Nova)" : "Mode hasard"}
          </label>
        ))}
      </div>
      <p className="mt-1 text-sm opacity-90">
        {modes.ia.count >= 5 && modes.hasard.count >= 5
          ? `Mesuré sur vos parties${NB}: ${share(modes.ia)} de bonnes réponses en mode IA (${modes.ia.count} cartes), ${share(modes.hasard)} en mode hasard (${modes.hasard.count} cartes). En mode IA, Nova vous sert ce qui vous fait hésiter${NB}: un taux plus bas veut dire qu’on travaille vos points faibles.`
          : `Jouez au moins cinq cartes dans chaque mode pour comparer (${modes.ia.count} en mode IA, ${modes.hasard.count} en mode hasard pour l’instant). Aucun chiffre n’est inventé${NB}: seulement vos réponses.`}
      </p>
    </fieldset>
  );
}

/** « Votre flair »: are big bets placed when the visitor is right? */
export function Flair({ view }: { view: TableView }) {
  const flair = calibration(view.history);
  if (flair.every((f) => f.count === 0)) return null;
  const low = flair[0];
  const high = flair[2];
  const verdict =
    high.count >= 3 && low.count >= 3
      ? high.right / high.count > low.right / low.count
        ? `Bien joué${NB}: vos grosses mises tombent plus souvent juste que les petites. Votre confiance est bien placée.`
        : `Vos grosses mises ne tombent pas plus juste que les petites${NB}: misez gros seulement quand vous êtes sûr.`
      : "Jouez encore quelques cartes à 1 et à 3 jetons pour voir si votre confiance est bien placée.";
  return (
    <section aria-labelledby="flair-titre">
      <h2 id="flair-titre" className="font-display text-xl font-extrabold">
        Votre flair
      </h2>
      <ul className="mt-2 space-y-1 text-sm">
        {flair.map((f) => (
          <li key={f.bet}>
            Mise de {f.bet} jeton{f.bet > 1 ? "s" : ""}
            {NB}: {f.count === 0 ? "pas encore jouée" : `${f.right} juste${f.right > 1 ? "s" : ""} sur ${f.count}`}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-sm text-ink-muted">{verdict}</p>
    </section>
  );
}

export function HowItWorks() {
  return (
    <details className="rounded-xl border border-line p-4 text-sm">
      <summary className="min-h-11 cursor-pointer content-center font-semibold">Comment Nova choisit les cartes</summary>
      <div className="mt-2 space-y-2 text-ink-muted">
        <p>
          C’est une petite intelligence artificielle qui apprend en jouant avec vous. Elle distingue dix genres de cartes{NB}: chaque salle du
          musée, en fait réel ou en souvenir du futur. Pour chacun, elle compte vos bonnes et vos mauvaises réponses.
        </p>
        <p>
          Avant chaque carte, Nova imagine pour chaque genre un risque d’erreur plausible, tiré au sort selon ce qu’elle a vu, et sert le genre où ce
          risque est le plus haut. Ce qui vous fait hésiter revient donc plus souvent, et ce que Nova connaît mal est quand même essayé.
        </p>
        <p>
          Cette méthode s’appelle un «{NB}bandit manchot{NB}» (échantillonnage de Thompson), du surnom des machines à sous{NB}: chaque genre de carte
          est une machine dont on ignore le gain. Le calcul se fait sur le serveur du musée, à partir de vos seules réponses{NB}: aucune donnée
          personnelle, aucun compte.
        </p>
      </div>
    </details>
  );
}

/** For the 3D panel: the same pieces, on a light box. */
export function NovaPanelBody({ casino, rooms }: { casino: CasinoHook; rooms: readonly { slug: string; name: string }[] }) {
  const { view } = casino;
  if (!view) return null;
  return (
    <div className="space-y-4">
      <Learned view={view} rooms={rooms} />
      <Flair view={view} />
      <HowItWorks />
    </div>
  );
}
