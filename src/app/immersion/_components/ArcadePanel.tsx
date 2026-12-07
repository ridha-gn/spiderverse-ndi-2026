"use client";

// Over the view while « Le Mur de l'Oubli » is played on the museum screen of its room: the score,
// the room and the combo are on the screen itself; here are the buttons a phone needs (a computer has
// keys), the keys' reminder, and for screen readers the game in words. In a shared visit, the welcome
// screen also offers « Le Mur à deux » with a companion standing in the room.

import { toggleSound, updatePrefs, useMurPrefs } from "../../(app)/mur/_lib/prefs";
import type { MuseumApi } from "../_three/engine";
import type { ArcadeState } from "../_three/mur-3d";

type Props = {
  state: ArcadeState;
  note: string | null;
  touch: boolean;
  api: MuseumApi | null;
  /** The visit's own « couper le son »: the wall is silent too. */
  visitMuted: boolean;
  /** « Le Mur à deux » (null: no shared visit): who can be invited, or why nobody can. */
  duo: { partners: { seat: number; name: string }[]; reason: string | null } | null;
};

const KEY = "rounded bg-white/15 px-1.5 py-0.5 font-sans text-white";
const BUTTON = "min-h-11 rounded-full border-2 border-white/80 bg-black/60 px-4 font-semibold";

/** What the main button does on each screen (a phone only; a computer presses Space). */
function mainAction(state: ArcadeState): string | null {
  if (state.paused) return null;
  if (state.screen === "accueil") return "Commencer";
  if (state.screen === "resultats") return "Rejouer";
  if (state.screen === "salle" || state.screen === "salle-finie") return "Continuer";
  if (state.waiting) return "Lancer";
  return null;
}

export function ArcadePanel({ state, note, touch, api, visitMuted, duo }: Props) {
  const match = state.duo;
  const watching = match?.role === "watch";
  // With « Jouer seul » and « Jouer à deux » on the welcome screen, no « Commencer » beside them.
  const main = touch && !match && !(duo && state.screen === "accueil") ? mainAction(state) : null;
  const { sound } = useMurPrefs();
  const playing = !watching && (state.screen === "jeu" || state.screen === "compte") && match?.screen !== "fini";
  const welcome = !match && state.screen === "accueil";

  return (
    <section aria-label="Le Mur de l’Oubli, sur le grand écran de la salle" className="pointer-events-none absolute inset-0 text-center">
      {/* The screen in words, for screen readers. */}
      <div className="sr-only">
        {match ? (
          <p>
            {watching ? `${match.players.join(" et ")} jouent au Mur à deux.` : `À deux avec ${match.partner}.`} Score d’équipe {state.score},{" "}
            {state.lives} balle{state.lives > 1 ? "s" : ""}, {state.cleared.length} salle{state.cleared.length > 1 ? "s" : ""} libérée
            {state.cleared.length > 1 ? "s" : ""}.
          </p>
        ) : (
          <p>
            Salle {state.level + 1} sur {state.levels}, score {state.score}, {state.lives} balle{state.lives > 1 ? "s" : ""}.
          </p>
        )}
        <p role="status">{state.paused ? "Partie en pause." : note}</p>
      </div>

      <div className="pointer-events-auto absolute inset-x-0 bottom-2 flex flex-wrap items-center justify-center gap-2 px-3">
        {welcome && duo && (
          <>
            <button type="button" onClick={() => api?.arcade("launch")} data-track="3D : mur, jouer seul" className="min-h-11 rounded-full bg-primary px-5 font-semibold shadow-lg">
              Jouer seul
            </button>
            {duo.partners.map((p) => (
              <button
                key={p.seat}
                type="button"
                onClick={() => api?.duo({ invite: p.seat })}
                data-track="3D : mur, jouer à deux"
                className="min-h-11 rounded-full bg-accent px-5 font-semibold text-ink shadow-lg"
              >
                Jouer à deux avec {p.name}
              </button>
            ))}
            {duo.reason && <p className="rounded-lg bg-black/70 px-3 py-1.5 text-xs text-lavender">{duo.reason}</p>}
          </>
        )}
        {match?.screen === "attente" && (
          <button type="button" onClick={() => api?.duo("solo")} data-track="3D : mur, annuler l’invitation" className={BUTTON}>
            Annuler l’invitation
          </button>
        )}
        {match?.screen === "resultats" && !watching && (
          <button type="button" onClick={() => api?.duo("again")} data-track="3D : mur, rejouer à deux" className="min-h-11 rounded-full bg-accent px-5 font-semibold text-ink shadow-lg">
            Rejouer à deux
          </button>
        )}
        {match && !watching && (match.screen === "resultats" || match.screen === "fini") && (
          <button type="button" onClick={() => api?.duo("solo")} data-track="3D : mur, jouer seul après le duo" className={BUTTON}>
            Jouer seul
          </button>
        )}
        {watching && <p className="rounded-lg bg-black/70 px-3 py-1.5 text-sm">{match.players.join(" et ")} jouent à deux&nbsp;: le mur est à eux pour l’instant.</p>}
        {main && (
          <button
            type="button"
            onClick={() => api?.arcade("launch")}
            data-track={`3D : mur, ${main.toLowerCase()}`}
            className="min-h-11 rounded-full bg-primary px-5 font-semibold shadow-lg"
          >
            {main}
          </button>
        )}
        {match && state.paused && match.pausedBy && <p className="rounded-lg bg-black/70 px-3 py-1.5 text-sm">Mise en pause par {match.pausedBy}</p>}
        {playing && (
          <button
            type="button"
            onClick={() => api?.arcade(state.paused ? "resume" : "pause")}
            aria-pressed={state.paused}
            data-track={`3D : mur, ${state.paused ? "reprendre" : "pause"}`}
            className={BUTTON}
          >
            {state.paused ? "Reprendre" : "Pause"}
          </button>
        )}
        <button type="button" onClick={() => api?.arcade("stop")} data-track="3D : quitter le mur" className={BUTTON}>
          Quitter le mur
        </button>
        {/* The wall's sound: the same setting as on the /mur page. */}
        <button
          type="button"
          onClick={() => updatePrefs(toggleSound)}
          data-track={sound ? "3D : mur, couper le son" : "3D : mur, activer le son"}
          className={BUTTON}
        >
          {sound ? "Couper le son du mur" : "Activer le son du mur"}
        </button>
        {visitMuted && sound && <p className="rounded-lg bg-black/60 px-3 py-1.5 text-xs text-lavender">Son de la visite coupé&nbsp;: le mur se tait aussi.</p>}
        {!touch && (
          <p className="rounded-lg bg-black/60 px-3 py-1.5 text-xs text-lavender max-sm:hidden">
            <kbd className={KEY}>← →</kbd> ou la souris&nbsp;: raquette · <kbd className={KEY}>Espace</kbd>&nbsp;: lancer, continuer ·{" "}
            <kbd className={KEY}>P</kbd>&nbsp;: pause · <kbd className={KEY}>Échap</kbd>&nbsp;: quitter
          </p>
        )}
      </div>
    </section>
  );
}
