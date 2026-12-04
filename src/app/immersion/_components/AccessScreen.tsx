"use client";

// Over the view while an access badge of the reception desk leads to its challenge (_three/access-badges.ts):
// « ACCÈS AUTORISÉ » once the reader has said yes, « Passer l’animation » for the whole way there and
// back, then the receptionist's screen, which fills the view: it starts up in the challenge's colour,
// then shows the challenge.
//
// The challenge itself is not shown inside the screen: every page of the site forbids being shown inside
// another page (frame-ancestors 'none', X-Frame-Options DENY, src/lib/security-headers.ts), ours included.
// So the screen says so and opens it in a new tab.

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { accessBadge, type AccessBadgeId, type AccessPhase } from "../_three/access-badges";

type Props = {
  phase: AccessPhase;
  badge: AccessBadgeId | null;
  onSkip(): void;
  onBack(): void;
};

const NBSP = " ";
/** The steps during which an animation plays, towards the challenge or back. */
const ANIMATED: readonly AccessPhase[] = ["scan", "granted", "wide", "screen", "boot", "unzoom", "return", "fade-in", "fade-out"];

export function AccessScreen({ phase, badge: id, onSkip, onBack }: Props) {
  const badge = id ? accessBadge(id) : null;
  const skip = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLAnchorElement>(null);
  const animated = ANIMATED.includes(phase);
  const towards = phase === "scan" || phase === "granted" || phase === "wide" || phase === "screen" || phase === "fade-in";

  // Keyboard: the focus goes to « Passer l’animation » while it plays, then to the challenge's link. Escape skips, or goes back.
  useEffect(() => {
    if (phase === "open") opener.current?.focus({ preventScroll: true });
  }, [phase]);
  useEffect(() => {
    if (animated) skip.current?.focus({ preventScroll: true });
  }, [animated]);
  useEffect(() => {
    if (phase === "idle") return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      if (phase === "open") onBack();
      else onSkip();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, onBack, onSkip]);

  if (phase === "idle" || !badge) return null;
  const granted = phase === "granted" || phase === "wide" || phase === "screen";

  return (
    <section aria-label={`Accès au défi «${NBSP}${badge.name}${NBSP}»`} className="absolute inset-0 z-40 text-white">
      {(phase === "boot" || phase === "open") && <Screen key={badge.id} phase={phase} badge={badge} opener={opener} onBack={onBack} />}

      <div role="status" className="pointer-events-none absolute inset-x-0 top-16 flex justify-center px-4 text-center sm:top-20">
        {phase === "scan" && <p className="rounded-xl bg-black/75 px-4 py-2 font-semibold">Lecture du badge…</p>}
        {granted && (
          <p className="max-w-xl rounded-xl border-2 bg-black/80 px-4 py-2 text-lg font-extrabold tracking-wide" style={{ borderColor: badge.colour }}>
            <span style={{ color: badge.colour }}>ACCÈS AUTORISÉ</span> – {badge.name}
          </p>
        )}
        {(phase === "unzoom" || phase === "return" || phase === "fade-out") && (
          <p className="rounded-xl bg-black/75 px-4 py-2 font-semibold">Retour à l’accueil…</p>
        )}
      </div>

      {animated && (
        <button
          ref={skip}
          type="button"
          onClick={onSkip}
          data-track={towards || phase === "boot" ? "3D : passer l’animation (défi)" : "3D : passer l’animation (retour)"}
          className="absolute bottom-6 right-4 min-h-12 rounded-full border-2 border-white/80 bg-black/70 px-5 font-semibold shadow-lg hover:bg-black/90 sm:bottom-8 sm:right-8"
        >
          Passer l’animation
        </button>
      )}
    </section>
  );
}

type Badge = NonNullable<ReturnType<typeof accessBadge>>;

/** The receptionist's screen, filling the view: it starts up, then shows the challenge. */
function Screen({ phase, badge, opener, onBack }: { phase: "boot" | "open"; badge: Badge; opener: React.RefObject<HTMLAnchorElement | null>; onBack(): void }) {
  // The screen lights up and the loading bar fills (a transition: with reduced motion, at once).
  const [lit, setLit] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setLit(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  const external = badge.href.startsWith("http");

  return (
    <div
      className="absolute inset-0 flex items-center justify-center overflow-y-auto bg-[#0b1020] p-4"
      style={{
        opacity: lit ? 1 : 0,
        transition: "opacity 0.25s ease-out",
        backgroundImage: `radial-gradient(ellipse at center, ${badge.colour}33 0%, transparent 70%), repeating-linear-gradient(0deg, rgba(255,255,255,0.03) 0 1px, transparent 1px 3px)`,
        boxShadow: `inset 0 0 0 3px ${badge.colour}66, inset 0 0 80px ${badge.colour}33`,
      }}
    >
      {phase === "boot" ? (
        <div className="w-full max-w-sm text-center">
          <span className="mx-auto block w-fit" style={{ color: badge.colour }}>
            <Icon name={badge.icon} size="3rem" />
          </span>
          <p className="mt-4 text-lg font-semibold">Chargement de {badge.name}…</p>
          <div className="mx-auto mt-4 h-2 w-full overflow-hidden rounded-full bg-white/15">
            <div className="h-full rounded-full" style={{ width: lit ? "100%" : "0%", transition: "width 0.7s linear", background: badge.colour }} />
          </div>
        </div>
      ) : (
        <div className="w-full max-w-md rounded-2xl border-2 bg-[#14172b]/95 p-5 shadow-2xl sm:p-6" style={{ borderColor: badge.colour }}>
          <p className="flex items-center gap-2 text-sm font-bold tracking-wide" style={{ color: badge.colour }}>
            <Icon name={badge.icon} size="1.4rem" />
            ACCÈS DÉFI · {badge.number}
          </p>
          <h2 className="mt-3 text-2xl font-extrabold leading-tight">{badge.name}</h2>
          <p className="mt-3 text-white/85">
            Ce défi s’ouvre dans son propre onglet{NBSP}: pour votre sécurité, les pages du site refusent d’être affichées à l’intérieur d’une autre page.
          </p>
          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <a
              ref={opener}
              href={badge.href}
              target="_blank"
              rel={external ? "noopener noreferrer" : "noopener"}
              data-track={`3D : ouvrir le défi ${badge.id}`}
              className="flex min-h-12 items-center justify-center gap-2 rounded-full px-5 font-semibold text-[#14172b] shadow-lg"
              style={{ background: badge.colour }}
            >
              Ouvrir dans un nouvel onglet
              <span aria-hidden="true">↗</span>
            </a>
            <button
              type="button"
              onClick={onBack}
              data-track="3D : retour à l’accueil (défi)"
              className="min-h-12 rounded-full border-2 border-white/80 px-5 font-semibold hover:bg-white/10"
            >
              Retour à l’accueil
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
