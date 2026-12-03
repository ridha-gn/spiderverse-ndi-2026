"use client";

import { useEffect, useRef } from "react";

type Props = {
  /** Shown first: the visitor's own device. */
  touch: boolean;
  onClose: () => void;
};

/**
 * « Aide et commandes »: how to walk, look and examine, on a computer and on a phone, and what the
 * sounds, the voice and the objects are. Opened from the entrance screen and from « Réglages ».
 */
export function Aide({ touch, onClose }: Props) {
  const close = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    // Whoever opened the panel gets the focus back when it closes.
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    close.current?.focus({ preventScroll: true });
    return () => opener?.focus({ preventScroll: true });
  }, []);

  const computer = (
    <section key="ordinateur">
      <h3 className="font-display text-lg font-extrabold">Sur ordinateur</h3>
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
        {[
          ["Souris", "regarder autour de vous, après un clic dans la scène ; Échap libère la souris"],
          ["Z Q S D", "marcher (ou W A S D, ou les flèches)"],
          ["Maj", "courir ; puis Ctrl ou C pour glisser en pleine course"],
          ["Espace", "sauter"],
          ["E", "examiner une œuvre, passer une porte ; Échap ou E pour revenir"],
          ["Molette", "s’approcher d’une œuvre examinée ; glisser pour tourner autour"],
          ["M", "ouvrir le plan du musée, une fois dans la rotonde"],
          ["F", "lampe torche (lumière blanche)"],
          ["V", "lumière ultraviolette (UV) : révèle certaines traces ; F revient à la lumière blanche"],
          ["X", "arrêter la voix"],
          ["N", "couper ou rétablir le son"],
          ["P", "mode immersif"],
          ["H", "masquer ou afficher l’interface"],
        ].map(([key, action]) => (
          <div key={key} className="contents">
            <dt className="font-semibold text-white">{key}</dt>
            <dd className="text-lavender">{action}</dd>
          </div>
        ))}
      </dl>
    </section>
  );

  const phone = (
    <section key="telephone">
      <h3 className="font-display text-lg font-extrabold">Sur téléphone ou tablette</h3>
      <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-lavender">
        <li>La manette, en bas à gauche, pour marcher.</li>
        <li>Un doigt glissé sur la scène pour regarder autour de vous.</li>
        <li>Les boutons «&nbsp;Courir&nbsp;», «&nbsp;Sauter&nbsp;», «&nbsp;Glisser&nbsp;» et «&nbsp;Lampe&nbsp;», en bas à droite.</li>
        <li>Touchez une vitrine ou une porte pour l’examiner ou la passer&nbsp;; pincez pour vous approcher d’une œuvre.</li>
        <li>«&nbsp;Plan&nbsp;» et «&nbsp;Mode immersif&nbsp;», en haut de l’écran.</li>
      </ul>
    </section>
  );

  return (
    <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#06070d]/80 p-3 sm:p-6">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="aide-titre"
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.stopPropagation();
            onClose();
          }
        }}
        className="max-h-full w-full max-w-2xl overflow-y-auto rounded-2xl border border-white/15 bg-[#10132a] p-5 text-white shadow-2xl sm:p-7"
      >
        <div className="flex items-start justify-between gap-4">
          <h2 id="aide-titre" className="font-display text-2xl font-extrabold">
            Aide et commandes
          </h2>
          <button
            ref={close}
            type="button"
            onClick={onClose}
            data-track="3D : fermer l’aide"
            className="min-h-11 shrink-0 rounded-lg border-2 border-white/40 px-4 text-sm font-semibold hover:bg-white/10"
          >
            Fermer
          </button>
        </div>

        <div className="mt-4 space-y-6">
          {touch ? [phone, computer] : [computer, phone]}

          <section>
            <h3 className="font-display text-lg font-extrabold">À l’accueil</h3>
            <p className="mt-2 text-sm leading-relaxed text-lavender">
              L’hôtesse d’accueil vous demande votre badge : prenez-le, puis présentez-le au lecteur posé sur le comptoir. Il
              passe ensuite autour de votre cou et les portes de la rotonde s’ouvrent. Ce badge fait partie du jeu : aucune
              information personnelle ne vous est demandée. Lors d’une nouvelle visite, le bouton « Passer l’accueil »
              vous mène droit aux portes.
            </p>
          </section>

          <section>
            <h3 className="font-display text-lg font-extrabold">Le son et la voix</h3>
            <p className="mt-2 text-sm leading-relaxed text-lavender">
              Chaque salle a son ambiance sonore et chaque vitrine son propre son. Tous sont fabriqués par l’équipe avec un
              synthétiseur&nbsp;: ce ne sont ni des enregistrements réels, ni des données scientifiques. Une voix vous accueille
              dans chaque salle et peut lire la description de chaque œuvre («&nbsp;Écouter la description&nbsp;»)&nbsp;: c’est
              celle de votre appareil, et tout ce qu’elle dit s’affiche aussi en sous-titres. Le bouton «&nbsp;Réglages&nbsp;»
              ajuste les volumes, coupe le son ou désactive l’accueil parlé.
            </p>
          </section>

          <section>
            <h3 className="font-display text-lg font-extrabold">Les objets exposés</h3>
            <p className="mt-2 text-sm leading-relaxed text-lavender">
              Les objets sont des maquettes réalisées par l’équipe&nbsp;; près de la moitié montrent aussi de vrais modèles ou
              de vraies images sous licence libre (NASA, ESA, NIH, Smithsonian…), crédités dans chaque fiche.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
