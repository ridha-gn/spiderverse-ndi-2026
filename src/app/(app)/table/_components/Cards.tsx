"use client";

// The casino's cards: face down (title, room, drawing, nothing that gives the answer away), turned over in 3D
// (type, rarity, year, the « SCÉNARIO FICTIF » stamp on imagined ones), and the full sheet of a card.

import Link from "next/link";
import type { CSSProperties } from "react";
import { ExhibitIcon } from "../../_components/ExhibitIcon";
import { KindBadge } from "../../_components/KindBadge";
import { NATURE_LABEL, RARITY_LABEL, type Rarity } from "../_lib/data/cards";
import type { TableCard } from "../_lib/data/deck";
import styles from "./casino.module.css";

const NB = " ";

const delay = (i: number): CSSProperties => ({ animationDelay: `${0.25 + i * 0.12}s` });

/** The rarity, in words and with its mark (never by colour alone). */
export function RarityBadge({ rarity }: { rarity: Rarity }) {
  const mark = { commune: "●", rare: "◆", epique: "✦", legendaire: "★" }[rarity];
  const tone = {
    commune: "bg-slate-100 text-slate-700",
    rare: "bg-cyan-50 text-cyan-800",
    epique: "bg-violet-100 text-violet-800",
    legendaire: "bg-amber-100 text-amber-900",
  }[rarity];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${tone}`}>
      <span aria-hidden="true">{mark}</span>
      {RARITY_LABEL[rarity]}
    </span>
  );
}

export function NatureBadge({ card }: { card: TableCard }) {
  return <span className="inline-flex items-center rounded-full bg-ink px-2.5 py-0.5 text-xs font-bold text-white">{NATURE_LABEL[card.nature]}</span>;
}

/** The period a card belongs to, on the band at the foot of its face. */
export function classOf(card: { kind: "reel" | "futur" }): string {
  return card.kind === "reel" ? "Fait réel · 2006–2026" : "Souvenir du futur — imaginé · 2027–2046";
}

/** On every imagined card: it is a scenario, not a fact. */
export function FictionStamp() {
  return (
    <span className="inline-block -rotate-3 rounded border-2 border-dashed border-primary px-2 py-0.5 text-xs font-extrabold uppercase tracking-widest text-primary-700">
      Scénario fictif
    </span>
  );
}

type GameCardProps = {
  card: TableCard;
  revealed: boolean;
  /** The golden edition, won at the jackpot. */
  legendary?: boolean;
  /** Just dealt: it slides onto the table. */
  dealt?: boolean;
  /** Just won: a soft halo, once. */
  discovered?: boolean;
  small?: boolean;
};

/** A card that turns over in 3D. Its face is filled only once turned: before, the answer is nowhere in the page. */
export function GameCard({ card, revealed, legendary = false, dealt = false, discovered = false, small = false }: GameCardProps) {
  const rarity: Rarity = legendary ? "legendaire" : card.rarity;
  const size = small ? "w-44 h-64" : "w-56 h-80";
  return (
    <div className={`mx-auto ${size} [perspective:900px] ${dealt ? styles.dealt : ""} ${discovered ? styles.discovery : ""}`}>
      <div
        className={`relative h-full transition-transform duration-[800ms] ease-[cubic-bezier(.2,.7,.2,1)] [transform-style:preserve-3d] motion-reduce:transition-none ${revealed ? "[transform:rotateY(180deg)]" : ""}`}
      >
        <article
          aria-hidden={revealed}
          data-face="dos"
          className={`absolute inset-0 flex flex-col rounded-2xl border-4 border-warning p-4 text-ink [backface-visibility:hidden] ${styles.back} ${styles.edge}`}
        >
          <p className="text-sm font-semibold text-ink-muted">{card.roomName}</p>
          <ExhibitIcon name={card.icon} className="mx-auto my-auto size-20 text-primary" />
          <h3 className="font-display text-lg font-extrabold leading-tight">{card.title}</h3>
          <p className="mt-1 text-sm text-ink-muted">Année cachée</p>
        </article>
        <article
          aria-hidden={!revealed}
          className={`absolute inset-0 flex flex-col overflow-hidden rounded-2xl border-4 bg-white p-3 text-ink [backface-visibility:hidden] [transform:rotateY(180deg)] ${styles.edge} ${styles[rarity]}`}
        >
          {revealed && (
            <>
              <div className={`flex flex-wrap items-center gap-1.5 ${styles.line}`} style={delay(0)}>
                <NatureBadge card={card} />
                <RarityBadge rarity={rarity} />
              </div>
              <p className={`mt-2 font-display text-4xl font-extrabold leading-none ${styles.line}`} style={delay(1)}>
                {card.year}
              </p>
              <div className={`mt-2 ${styles.line}`} style={delay(2)}>
                {card.kind === "futur" ? <FictionStamp /> : <KindBadge kind="reel" />}
              </div>
              <span className={`mx-auto my-auto ${styles.line}`} style={delay(3)}>
                <ExhibitIcon name={card.icon} className="size-12 text-ink-muted" />
              </span>
              <h3 className={`font-display text-base font-extrabold leading-tight ${styles.line}`} style={delay(4)}>
                {card.title}
              </h3>
              <p className={`mt-1 text-xs leading-snug text-ink-muted ${styles.line}`} style={delay(5)}>
                {card.roomName} · {card.impact}
              </p>
              <p className={`-mx-3 -mb-3 mt-2 bg-ink px-2 py-1 text-center text-[11px] font-bold leading-tight text-white ${styles.line}`} style={delay(6)}>
                {classOf(card)}
              </p>
            </>
          )}
        </article>
      </div>
    </div>
  );
}

/** The source link: the proof for a real fact, what already exists for an imagined one. */
export function SourceLine({ card, dark = true }: { card: TableCard; dark?: boolean }) {
  return (
    <p className={`text-sm ${dark ? "text-mist" : "text-ink-muted"}`}>
      {card.kind === "reel" ? "Source" : "Source de ce qui existe déjà"}
      {NB}:{" "}
      <a href={card.source.url} target="_blank" rel="noopener noreferrer" className={`font-medium underline underline-offset-4 ${dark ? "text-glow" : "text-primary-700"}`}>
        {card.source.publisher} — {card.source.title}
        <span className="sr-only"> (nouvel onglet)</span>
      </a>
      {card.source.english && " (en anglais)"}
    </p>
  );
}

/** « Voir dans la salle »: the card's own exhibit, in its room of the museum. */
export function RoomLink({ card, dark = true }: { card: TableCard; dark?: boolean }) {
  return (
    <Link
      href={`/salles/${card.room}#${card.id}`}
      className={`inline-flex min-h-11 items-center font-semibold underline underline-offset-4 ${dark ? "text-glow" : "text-primary-700"}`}
    >
      Voir dans la {card.roomName}
    </Link>
  );
}

/** Everything about a card: name, year, room, type, rarity, description, impact, source, its room. */
export function CardSheet({ card, legendary = false, copies, dark = true }: { card: TableCard; legendary?: boolean; copies?: number; dark?: boolean }) {
  const muted = dark ? "text-mist" : "text-ink-muted";
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <NatureBadge card={card} />
        <RarityBadge rarity={legendary ? "legendaire" : card.rarity} />
        {card.kind === "futur" && <FictionStamp />}
      </div>
      <h3 className="mt-3 font-display text-2xl font-extrabold leading-tight">{card.title}</h3>
      <dl className={`mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm ${muted}`}>
        <dt className="font-semibold">Année</dt>
        <dd>
          {card.year}
          {card.kind === "futur" ? ` (imaginée)` : ""}
        </dd>
        <dt className="font-semibold">Catégorie</dt>
        <dd>{card.roomName}</dd>
        <dt className="font-semibold">Impact</dt>
        <dd>{card.impact}</dd>
        {copies !== undefined && (
          <>
            <dt className="font-semibold">Exemplaires</dt>
            <dd>{copies}</dd>
          </>
        )}
      </dl>
      <p className="mt-3 leading-relaxed">{card.cartel}</p>
      {card.seed && (
        <p className={`mt-2 leading-relaxed ${dark ? "text-lavender" : "text-primary-700"}`}>
          <span className="font-semibold">Ce qui existe déjà{NB}: </span>
          {card.seed}
        </p>
      )}
      <div className="mt-2">
        <SourceLine card={card} dark={dark} />
      </div>
      <RoomLink card={card} dark={dark} />
    </div>
  );
}
