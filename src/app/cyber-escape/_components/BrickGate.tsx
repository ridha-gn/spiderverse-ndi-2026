"use client";

// The brick wall: the short access step before the forensics challenge (it is not a challenge). The museum's
// own brick-breaker engine (« Le Mur de l'Oubli », src/app/(app)/mur/_lib/wall.ts) plays a wall of 24
// numbered bricks; the admin panel gave the number of the one hiding the USB key. When a brick breaks,
// the server is asked whether the key was behind it. Those who cannot play can name the brick instead.

import { useEffect, useRef, useState, type FormEvent } from "react";
import { FIELD, LIVES, createMur, launch, step, type Mur, type MurEvent } from "@/app/(app)/mur/_lib/wall";
import { EVIDENCE_LABEL, type EquipmentState, type EscapeView } from "../_lib/game";
import { send } from "../_lib/client";
import { play } from "../_lib/sound";
import { EquipmentShell, button, field, primaryButton } from "./EquipmentShell";

const ROWS = 3;
const COLUMNS = 8;
const NB = " ";

/** Bricks 1 to 24, row by row: the wall engine sorts each row by « year », so the number is the year. */
const SPECS = Array.from({ length: ROWS * COLUMNS }, (_, i) => ({ id: String(i + 1), room: `r${Math.floor(i / COLUMNS)}`, kind: "reel" as const, year: i + 1 }));
const ROW_IDS = ["r0", "r1", "r2"];

type Props = { view: EscapeView; state: EquipmentState; onClose: () => void; onKey: () => void; reduced: boolean };

export function BrickGate({ view, state, onClose, onKey, reduced }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const mur = useRef<Mur | null>(null);
  const keys = useRef({ left: false, right: false, aim: null as number | null });
  const asked = useRef(new Set<string>());
  const [phase, setPhase] = useState<Mur["phase"]>("pret");
  const [lives, setLives] = useState(LIVES);
  const [message, setMessage] = useState("");
  const [typed, setTyped] = useState("");
  const found = view.stage.gate;

  async function check(n: number) {
    const reply = await send("brick", { brick: n });
    if (reply.ok) {
      play("success");
      setMessage(`La brique n°${NB}${n} cède\u00a0: la clé ${EVIDENCE_LABEL} était derrière.`);
      if (mur.current) mur.current.phase = "gagne";
    } else if (reply.message) {
      setMessage(reply.message);
    }
  }

  function handle(events: MurEvent[], m: Mur) {
    for (const e of events) {
      if (e.type === "touche") play("key");
      if (e.type === "casse" && !asked.current.has(e.id)) {
        asked.current.add(e.id);
        void check(Number(e.id));
      }
      if (e.type === "balle-perdue") {
        setLives(e.lives);
        if (e.lives > 0) setMessage(`Balle perdue. Encore ${e.lives}.`);
      }
      if (e.type === "perdu") setMessage("Plus de balle. Le mur tient bon\u00a0: rejouez, rien n’est perdu.");
    }
    setPhase(m.phase);
  }

  useEffect(() => {
    if (found) return;
    mur.current = createMur(SPECS, ROW_IDS, { slow: true });
    const el = canvas.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx) return;
    let frame = 0;
    let last = performance.now();
    const resize = () => {
      const css = el.getBoundingClientRect().width;
      const dpr = window.devicePixelRatio || 1;
      el.width = Math.round(css * dpr);
      el.height = Math.round(((css * FIELD.h) / FIELD.w) * dpr);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(el);

    const draw = (m: Mur) => {
      const scale = el.width / FIELD.w;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.fillStyle = "#0b0f14";
      ctx.fillRect(0, 0, FIELD.w, FIELD.h);
      for (const b of m.bricks) {
        if (!b.alive) {
          ctx.fillStyle = "#020304";
          ctx.fillRect(b.x, b.y, b.w, b.h);
          continue;
        }
        ctx.fillStyle = b.left < b.max ? "#8a4a30" : "#b0603c";
        ctx.fillRect(b.x, b.y, b.w, b.h);
        ctx.strokeStyle = "#5c3020";
        ctx.lineWidth = 2;
        ctx.strokeRect(b.x + 1, b.y + 1, b.w - 2, b.h - 2);
        ctx.fillStyle = "#fff4e6";
        ctx.font = "bold 20px ui-monospace, monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(b.id, b.x + b.w / 2, b.y + b.h / 2 + 1);
      }
      ctx.fillStyle = "#2dd4bf";
      ctx.fillRect(m.paddle.x, m.paddle.y, m.paddle.w, m.paddle.h);
      ctx.fillStyle = "#e6fffb";
      for (const ball of m.balls) {
        ctx.beginPath();
        ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
        ctx.fill();
      }
      if (m.phase === "pret") {
        ctx.fillStyle = "#9cc4bc";
        ctx.font = "18px ui-monospace, monospace";
        ctx.fillText("Espace ou clic\u00a0: lancer la balle", FIELD.w / 2, FIELD.h - 90);
      }
    };

    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 1 / 30);
      last = now;
      const m = mur.current;
      if (m) {
        const move = (keys.current.right ? 1 : 0) - (keys.current.left ? 1 : 0);
        const events = step(m, dt, { move, aim: keys.current.aim });
        if (events.length) handle(events, m);
        draw(m);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "q") keys.current.left = true;
      if (e.key === "ArrowRight" || e.key === "d") keys.current.right = true;
      if (e.key === " " && mur.current) {
        e.preventDefault();
        launch(mur.current);
        setPhase(mur.current.phase);
      }
      keys.current.aim = null;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "q") keys.current.left = false;
      if (e.key === "ArrowRight" || e.key === "d") keys.current.right = false;
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
    // The game is built once per opening of the wall.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [found]);

  const aim = (clientX: number) => {
    const el = canvas.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    keys.current.aim = ((clientX - rect.left) / rect.width) * FIELD.w;
  };

  const again = () => {
    mur.current = createMur(SPECS, ROW_IDS, { slow: true });
    asked.current.clear();
    setLives(LIVES);
    setPhase("pret");
    setMessage("");
  };

  const byNumber = (event: FormEvent) => {
    event.preventDefault();
    const n = Number(typed);
    if (Number.isInteger(n) && n >= 1 && n <= ROWS * COLUMNS) void check(n);
    else setMessage(`Un numéro de 1 à ${ROWS * COLUMNS}.`);
  };

  return (
    <EquipmentShell
      title="Le mur de l’Oubli"
      host="mur nord · briques 1 à 24"
      state={state}
      view={view}
      onClose={onClose}
      intro={
        <p className="mt-4 max-w-3xl text-[#9cc4bc]">
          Un pan du vieux mur du musée, aux briques numérotées. Le message de la conservatrice dit derrière laquelle elle a caché la clé de preuve. Cassez la bonne
          brique avec la balle (ou nommez-la, plus bas). Ce n’est pas un défi&nbsp;: aucune erreur ici ne coûte de temps.
        </p>
      }
    >
      {found ? (
        <div className="rounded-xl border border-[#3ee08f]/60 bg-[#06251a] p-5">
          <p className="font-display text-2xl font-extrabold text-[#3ee08f]">Clé récupérée&nbsp;: {EVIDENCE_LABEL}</p>
          <p className="mt-2">Une clé USB sous scellé, étiquetée «{NB}{EVIDENCE_LABEL}{NB}». Elle s’analyse sur la station isolée forensic-01.</p>
          <button type="button" className={`${primaryButton} mt-4`} onClick={onKey} autoFocus>
            Aller à la station d’analyse
          </button>
        </div>
      ) : (
        <>
          <canvas
            ref={canvas}
            className="block w-full max-w-3xl touch-none rounded-lg border border-[#1c3a44]"
            role="img"
            aria-label={`Mur de 24 briques numérotées, une raquette et une balle. Balles restantes${NB}: ${lives}.`}
            onPointerMove={(e) => aim(e.clientX)}
            onPointerDown={(e) => {
              aim(e.clientX);
              if (mur.current) {
                launch(mur.current);
                setPhase(mur.current.phase);
              }
            }}
          />
          <p className="mt-2 text-sm text-[#9cc4bc]">
            Flèches ou souris pour la raquette, Espace pour lancer. Balles{NB}: {lives}. {reduced ? "Balle lente (mouvements réduits)." : ""}
          </p>
          <p role="status" aria-live="polite" className="mt-2 min-h-6 font-bold text-[#fbbf24]">
            {message}
          </p>
          {phase === "perdu" && (
            <button type="button" className={`${button} mt-2`} onClick={again}>
              Rejouer
            </button>
          )}
          <form onSubmit={byNumber} className="mt-5 flex max-w-md flex-wrap items-end gap-2 rounded-xl border border-[#1c3a44] p-3">
            <label htmlFor="brique" className="w-full text-sm font-bold">
              Sans jouer&nbsp;: desceller une brique par son numéro
            </label>
            <input id="brique" inputMode="numeric" value={typed} onChange={(e) => setTyped(e.target.value.replace(/\D/g, "").slice(0, 2))} className={`${field} max-w-32`} />
            <button type="submit" className={button}>
              Desceller
            </button>
          </form>
        </>
      )}
    </EquipmentShell>
  );
}
