"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { saveSouvenir, useSavedSouvenirs } from "../../_lib/visit-store";
import { isSmashing, startCasseSite } from "../_lib/casse-event";
import { COMPONENT, updatePrefs, useMurPrefs } from "../_lib/prefs";
import { playSound, type MurSound } from "../_lib/sound";
import { FIELD, LIVES, createMur, fadeTitle, launch, rowProgress, step, type Mur, type MurEvent, type Power } from "../_lib/wall";
import { clientLogger } from "@/lib/logger/client";

export type WallBrick = { id: string; room: string; kind: "reel" | "futur"; year: number; title: string };
export type WallRoom = { slug: string; name: string; souvenirs: { id: string; title: string }[] };
export type PowerFact = {
  id: string;
  power: Power;
  room: string;
  title: string;
  year: number;
  cartel: string;
  source: { publisher: string; title: string; url: string; english: boolean };
};

const POWER_TEXT: Record<Power, { name: string; label: string; effect: string }> = {
  large: { name: "Vue large", label: "Webb", effect: "la raquette s’élargit pendant 15 secondes" },
  ciseaux: { name: "Les ciseaux", label: "CRISPR", effect: "chaque balle se coupe en deux" },
  fusee: { name: "Fusée réutilisable", label: "Fusée", effect: "la prochaine balle perdue revient en jeu, une fois" },
};

// Canvas colours: the design tokens (globals.css), drawn on the night background.
const C = {
  field: "#0f1224",
  reel: "#14b8a6",
  reelBack: "#0c3d39",
  futur: "#8b84f5",
  futurBack: "#262b52",
  outline: "#cecbf6",
  paddle: "#f59e0b",
  ball: "#ffffff",
  text: "#b8bce0",
};
const GLYPH = ["", "▒", "▓", "█"];

type Snapshot = { score: number; lives: number; phase: Mur["phase"]; cleared: string[]; progress: Record<string, number>; net: boolean };
type Particle = { x: number; y: number; vy: number; life: number; color: string };

const snapshot = (mur: Mur, rooms: WallRoom[]): Snapshot => ({
  score: mur.score,
  lives: mur.lives,
  phase: mur.phase,
  cleared: [...mur.cleared],
  progress: Object.fromEntries(rooms.map((r) => [r.slug, rowProgress(mur, r.slug).broken])),
  net: mur.net,
});

export function MurDeLOubli({ bricks, rooms, powers }: { bricks: WallBrick[]; rooms: WallRoom[]; powers: PowerFact[] }) {
  const prefs = useMurPrefs();
  const saved = useSavedSouvenirs();
  const specs = useMemo(() => bricks.map(({ id, room, kind, year }) => ({ id, room, kind, year })), [bricks]);
  const order = useMemo(() => rooms.map((r) => r.slug), [rooms]);
  const byId = useMemo(() => new Map(bricks.map((b) => [b.id, b])), [bricks]);
  const roomName = useMemo(() => new Map(rooms.map((r) => [r.slug, r.name])), [rooms]);

  const canvas = useRef<HTMLCanvasElement>(null);
  const murRef = useRef<Mur | null>(null);
  const input = useRef({ left: false, right: false, aim: null as number | null });
  const paused = useRef(false);
  const particles = useRef<Particle[]>([]);
  const settings = useRef({ sound: prefs.sound, reduced: false });
  const guideTitle = useRef<HTMLHeadingElement>(null);
  const guideButton = useRef<HTMLButtonElement>(null);

  const [hud, setHud] = useState<Snapshot>(() => ({ score: 0, lives: LIVES, phase: "pret", cleared: [], progress: {}, net: false }));
  const [isPaused, setPaused] = useState(false);
  const [message, setMessage] = useState("");
  const [found, setFound] = useState<WallBrick | null>(null);
  const [fact, setFact] = useState<PowerFact | null>(null);
  const [guideAgain, setGuideAgain] = useState(false);
  const guideOpen = !prefs.guideSeen || guideAgain;

  useEffect(() => {
    settings.current.sound = prefs.sound;
  }, [prefs.sound]);

  const sound = (name: MurSound) => settings.current.sound && playSound(name);

  function newGame(slow = prefs.slow) {
    murRef.current = createMur(specs, order, { slow });
    particles.current = [];
    paused.current = false;
    setPaused(false);
    setFound(null);
    setHud(snapshot(murRef.current, rooms));
  }

  function handle(events: MurEvent[], mur: Mur) {
    let changed = false;
    for (const e of events) {
      switch (e.type) {
        case "raquette":
          sound("raquette");
          break;
        case "bord":
          break;
        case "touche":
          sound("touche");
          changed = true;
          break;
        case "casse": {
          sound("casse");
          const brick = mur.bricks.find((b) => b.id === e.id);
          if (brick && !settings.current.reduced) {
            for (let i = 0; i < 7; i += 1) {
              particles.current.push({
                x: brick.x + (brick.w * (i + 0.5)) / 7,
                y: brick.y + brick.h / 2,
                vy: 60 + ((i * 37) % 80),
                life: 0.7,
                color: brick.kind === "futur" ? C.futur : C.reel,
              });
            }
          }
          setFound(byId.get(e.id) ?? null);
          changed = true;
          break;
        }
        case "rangee": {
          sound("rangee");
          const room = rooms.find((r) => r.slug === e.room);
          room?.souvenirs.forEach((s) => saveSouvenir(s.id));
          setMessage(`${room?.name ?? "Une salle"} : le mur est tombé, ses souvenirs du futur sont sauvés.`);
          changed = true;
          break;
        }
        case "bonus-tombe":
          setMessage(`Un bonus tombe : « ${POWER_TEXT[e.power].name} ». Attrapez-le avec la raquette.`);
          break;
        case "bonus":
          sound("bonus");
          setFact(powers.find((p) => p.id === e.from) ?? null);
          setMessage(`« ${POWER_TEXT[e.power].name} » : ${POWER_TEXT[e.power].effect}.`);
          changed = true;
          break;
        case "filet":
          sound("bonus");
          setMessage("La fusée réutilisable renvoie la balle en jeu.");
          changed = true;
          break;
        case "balle-perdue":
          sound("perdue");
          if (e.lives > 0) setMessage(`Balle perdue. Il vous reste ${e.lives} balle${e.lives > 1 ? "s" : ""}.`);
          changed = true;
          break;
        case "perdu":
          setMessage(`Le mur tient bon. ${mur.cleared.length} salle${mur.cleared.length > 1 ? "s" : ""} libérée${mur.cleared.length > 1 ? "s" : ""}, et vos souvenirs sauvés le restent.`);
          updatePrefs((p) => (mur.score > p.best ? { ...p, best: mur.score } : p));
          changed = true;
          break;
        case "gagne":
          sound("gagne");
          setMessage("Le mur est tombé. Tout le musée est revenu.");
          updatePrefs((p) => (mur.score > p.best ? { ...p, best: mur.score } : p));
          changed = true;
          break;
      }
    }
    if (changed) setHud(snapshot(mur, rooms));
  }

  // The game loop: one step and one drawing per frame. The game is created here, in the browser only.
  useEffect(() => {
    settings.current.reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!murRef.current) newGame();
    // Test hook, like the 3D visit's: /mur?debug=1 gives the game state to a test or a demo recording.
    if (new URLSearchParams(window.location.search).has("debug")) {
      (window as unknown as { __mur?: () => Mur | null }).__mur = () => murRef.current;
    }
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
    const onHidden = () => {
      if (document.hidden && murRef.current?.phase === "jeu") {
        paused.current = true;
        setPaused(true);
      }
    };
    document.addEventListener("visibilitychange", onHidden);

    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 1 / 30);
      last = now;
      const mur = murRef.current;
      try {
        if (mur && !paused.current && !isSmashing()) {
          const { left, right, aim } = input.current;
          handle(step(mur, dt, { move: (right ? 1 : 0) - (left ? 1 : 0), aim }), mur);
        }
        particles.current = particles.current.filter((p) => (p.life -= dt) > 0);
        for (const p of particles.current) p.y += p.vy * dt;
        if (mur) draw(ctx, mur, el.width / FIELD.w, particles.current, paused.current);
      } catch (error) {
        clientLogger.exception(COMPONENT, error, { step: "boucle de jeu" });
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener("visibilitychange", onHidden);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the loop runs once; it reads the latest values through refs
  }, []);

  function togglePause() {
    const mur = murRef.current;
    if (!mur || mur.phase === "perdu" || mur.phase === "gagne") return;
    paused.current = !paused.current;
    setPaused(paused.current);
  }

  function go() {
    const mur = murRef.current;
    if (!mur) return;
    if (paused.current) return togglePause();
    if (mur.phase === "pret") {
      launch(mur);
      sound("raquette");
      setMessage("");
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLCanvasElement>) {
    const key = event.key.toLowerCase();
    if (key === "arrowleft" || key === "q" || key === "a") input.current = { ...input.current, left: true, aim: null };
    else if (key === "arrowright" || key === "d") input.current = { ...input.current, right: true, aim: null };
    else if (key === " " || key === "enter" || key === "arrowup") go();
    else if (key === "p" || key === "escape") togglePause();
    else return;
    event.preventDefault();
  }

  function onKeyUp(event: KeyboardEvent<HTMLCanvasElement>) {
    const key = event.key.toLowerCase();
    if (key === "arrowleft" || key === "q" || key === "a") input.current = { ...input.current, left: false };
    if (key === "arrowright" || key === "d") input.current = { ...input.current, right: false };
  }

  function aimAt(event: PointerEvent<HTMLCanvasElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    input.current = { ...input.current, aim: ((event.clientX - rect.left) / rect.width) * FIELD.w };
  }

  function closeGuide() {
    const wasReopened = guideAgain;
    setGuideAgain(false);
    updatePrefs((p) => (p.guideSeen ? p : { ...p, guideSeen: true }));
    window.setTimeout(() => (wasReopened ? guideButton.current : canvas.current)?.focus(), 0);
  }

  function openGuide() {
    setGuideAgain(true);
    window.setTimeout(() => guideTitle.current?.focus(), 0);
  }

  const over = hud.phase === "perdu" || hud.phase === "gagne";

  return (
    <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
      {guideOpen && <HowToPlay titleRef={guideTitle} onClose={closeGuide} />}

      <section aria-labelledby="mur-titre" className="min-w-0">
        <h2 id="mur-titre" className="sr-only">
          Le mur
        </h2>
        <dl className="flex flex-wrap items-center gap-x-6 gap-y-1 rounded-t-2xl bg-night px-4 py-3 text-white">
          <div className="flex items-center gap-2">
            <dt className="text-mist">Balles</dt>
            <dd className="flex items-center gap-1 font-bold">
              {Array.from({ length: LIVES }, (_, i) => (
                <span key={i} aria-hidden="true" className={`inline-block size-3 rounded-full ${i < hud.lives ? "bg-white" : "border border-mist"}`} />
              ))}
              <span className="sr-only">{hud.lives} sur {LIVES}</span>
            </dd>
          </div>
          <div className="flex gap-2">
            <dt className="text-mist">Score</dt>
            <dd className="font-bold tabular-nums">{hud.score}</dd>
          </div>
          <div className="flex gap-2">
            <dt className="text-mist">Record</dt>
            <dd className="font-bold tabular-nums">{Math.max(prefs.best, hud.score)}</dd>
          </div>
          <div className="flex gap-2">
            <dt className="text-mist">Salles libérées</dt>
            <dd className="font-bold">
              {hud.cleared.length} sur {rooms.length}
            </dd>
          </div>
        </dl>

        <div className="relative">
          <canvas
            ref={canvas}
            tabIndex={0}
            role="application"
            aria-roledescription="jeu de casse-briques"
            aria-label="Le Mur de l’Oubli"
            aria-describedby="mur-touches"
            onKeyDown={onKeyDown}
            onKeyUp={onKeyUp}
            onBlur={() => (input.current = { ...input.current, left: false, right: false })}
            onPointerMove={aimAt}
            onPointerDown={(event) => {
              aimAt(event);
              event.currentTarget.focus();
              go();
            }}
            className="block aspect-[4/3] w-full touch-none rounded-b-2xl bg-night-deep"
          />
          {over && (
            <div className="absolute inset-0 flex items-center justify-center rounded-b-2xl bg-night-deep/85 p-4 text-center text-white">
              <div>
                <p className="font-display text-3xl font-extrabold sm:text-4xl">{hud.phase === "gagne" ? "Le mur est tombé" : "Le mur tient bon"}</p>
                <p className="mt-2 text-mist">
                  Score&nbsp;: {hud.score} · {hud.cleared.length} salle{hud.cleared.length > 1 ? "s" : ""} libérée{hud.cleared.length > 1 ? "s" : ""}
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-3">
                  <button type="button" onClick={() => newGame()} data-track="Mur : rejouer" className="min-h-11 rounded-xl bg-warning px-5 font-bold text-ink hover:bg-white">
                    Rejouer
                  </button>
                  {hud.phase === "gagne" && (
                    <button
                      type="button"
                      onClick={startCasseSite}
                      data-track="Mur : casser le site"
                      className="min-h-11 rounded-xl border-2 border-white px-5 font-bold text-white hover:bg-white hover:text-ink"
                    >
                      Et maintenant, cassez le site
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        <p role="status" className="mt-3 min-h-6 font-semibold text-primary-700">
          {message}
        </p>

        <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
          <button
            type="button"
            onClick={togglePause}
            disabled={over}
            className="min-h-11 rounded-xl border-2 border-line px-4 font-semibold hover:border-primary disabled:opacity-50"
          >
            {isPaused ? "Reprendre" : "Pause"}
          </button>
          <button type="button" onClick={() => newGame()} className="min-h-11 rounded-xl border-2 border-line px-4 font-semibold hover:border-primary">
            Recommencer
          </button>
          <label className="flex min-h-11 cursor-pointer items-center gap-2">
            <input type="checkbox" checked={prefs.sound} onChange={(e) => updatePrefs((p) => ({ ...p, sound: e.target.checked }))} className="size-4 accent-primary" />
            Sons
          </label>
          <label className="flex min-h-11 cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={prefs.slow}
              onChange={(e) => {
                const slow = e.target.checked;
                updatePrefs((p) => ({ ...p, slow }));
                if (murRef.current?.phase === "pret" && murRef.current.score === 0) newGame(slow);
              }}
              className="size-4 accent-primary"
            />
            Balle lente et raquette large
          </label>
          {!guideOpen && (
            <button ref={guideButton} type="button" onClick={openGuide} className="min-h-11 font-semibold text-primary-700 underline underline-offset-4">
              Comment jouer&nbsp;?
            </button>
          )}
        </div>
        <p id="mur-touches" className="mt-2 text-sm text-ink-muted">
          Souris ou doigt sur le mur pour bouger la raquette, un clic ou une touche pour lancer. Au clavier, placez-vous sur le mur
          (touche Tab)&nbsp;: flèches ← → (ou Q et D), Espace pour lancer, P pour la pause. «&nbsp;Balle lente&nbsp;» vaut pour la
          partie suivante si celle-ci a commencé.
        </p>

        {found && (
          <p className="mt-4 rounded-xl bg-surface p-3">
            <span className="font-semibold">Dernier objet retrouvé&nbsp;:</span> {found.title} ({found.year}) ·{" "}
            {found.kind === "reel" ? "Fait réel" : "Souvenir du futur — imaginé"} ·{" "}
            <Link href={`/salles/${found.room}#${found.id}`} className="font-medium text-primary-700 underline underline-offset-4">
              voir dans la {roomName.get(found.room)}
            </Link>
          </p>
        )}

        <Bonuses powers={powers} fact={fact} />
      </section>

      <aside aria-labelledby="derriere-titre">
        <h2 id="derriere-titre" className="font-display text-xl font-extrabold">
          Derrière le mur
        </h2>
        <p className="mt-1 text-sm text-ink-muted">Chaque rangée cache les souvenirs du futur d’une salle. Plus elle s’effrite, plus ils reviennent.</p>
        <ul className="mt-4 space-y-4">
          {rooms.map((room) => {
            const broken = hud.progress[room.slug] ?? 0;
            const total = bricks.filter((b) => b.room === room.slug).length;
            return (
              <li key={room.slug} className="rounded-xl border border-line p-3">
                <p className="flex items-baseline justify-between gap-2 font-semibold">
                  {room.name}
                  <span className="text-sm font-normal text-ink-muted">
                    {broken}/{total} briques
                  </span>
                </p>
                <ul className="mt-2 space-y-1 text-sm">
                  {room.souvenirs.map((s) =>
                    saved.includes(s.id) ? (
                      <li key={s.id}>
                        <Link href={`/salles/${room.slug}#${s.id}`} className="font-medium text-primary-700 underline underline-offset-4">
                          {s.title}
                        </Link>{" "}
                        <span className="text-success-700">· sauvé</span>
                      </li>
                    ) : (
                      <li key={s.id}>
                        <span aria-hidden="true" className="font-mono text-ink-muted">
                          {fadeTitle(s.title, broken / Math.max(total, 1))}
                        </span>
                        <span className="sr-only">Souvenir encore effacé&nbsp;: cassez la rangée de la {room.name}.</span>
                      </li>
                    ),
                  )}
                </ul>
              </li>
            );
          })}
        </ul>
        <p className="mt-4 text-sm text-ink-muted">
          Les souvenirs sauvés ici comptent sur{" "}
          <Link href="/billet" className="font-medium text-primary-700 underline underline-offset-4">
            votre billet
          </Link>
          , comme pendant la visite.
        </p>
      </aside>
    </div>
  );
}

/** Draws one frame: the wall, the falling bonuses, the paddle, the balls. */
function draw(ctx: CanvasRenderingContext2D, mur: Mur, scale: number, particles: Particle[], paused: boolean) {
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.fillStyle = C.field;
  ctx.fillRect(0, 0, FIELD.w, FIELD.h);

  ctx.font = "17px ui-monospace, Consolas, monospace";
  ctx.textBaseline = "top";
  for (const b of mur.bricks) {
    if (!b.alive) continue;
    const futur = b.kind === "futur";
    ctx.fillStyle = futur ? C.futurBack : C.reelBack;
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.save();
    ctx.beginPath();
    ctx.rect(b.x, b.y, b.w, b.h);
    ctx.clip();
    ctx.fillStyle = futur ? C.futur : C.reel;
    const row = GLYPH[Math.min(b.left, 3)].repeat(14);
    for (let y = b.y - 2; y < b.y + b.h; y += 15) ctx.fillText(row, b.x, y);
    ctx.restore();
    if (futur) {
      ctx.setLineDash([6, 4]);
      ctx.strokeStyle = C.outline;
      ctx.lineWidth = 2;
      ctx.strokeRect(b.x + 1, b.y + 1, b.w - 2, b.h - 2);
      ctx.setLineDash([]);
    }
  }

  ctx.font = "16px ui-monospace, Consolas, monospace";
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / 0.7);
    ctx.fillStyle = p.color;
    ctx.fillText("░", p.x, p.y);
  }
  ctx.globalAlpha = 1;

  ctx.font = "bold 13px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const f of mur.falling) {
    ctx.fillStyle = C.paddle;
    ctx.beginPath();
    ctx.roundRect(f.x, f.y, f.w, f.h, 10);
    ctx.fill();
    ctx.fillStyle = "#14172b";
    ctx.fillText(POWER_TEXT[f.power].label, f.x + f.w / 2, f.y + f.h / 2 + 1);
  }

  if (mur.net) {
    ctx.setLineDash([10, 6]);
    ctx.strokeStyle = C.paddle;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, FIELD.h - 6);
    ctx.lineTo(FIELD.w, FIELD.h - 6);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  const p = mur.paddle;
  ctx.fillStyle = C.paddle;
  ctx.beginPath();
  ctx.roundRect(p.x, p.y, p.w, p.h, 7);
  ctx.fill();

  ctx.fillStyle = C.ball;
  for (const ball of mur.balls) {
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = C.text;
  ctx.font = "600 20px system-ui, sans-serif";
  if (paused) ctx.fillText("Pause", FIELD.w / 2, FIELD.h * 0.62);
  else if (mur.phase === "pret") ctx.fillText("Espace, clic ou toucher : lancer la balle", FIELD.w / 2, FIELD.h * 0.62);
  ctx.textAlign = "start";
}

/** The three bonuses: what they do, and once caught, the real success they come from. */
function Bonuses({ powers, fact }: { powers: PowerFact[]; fact: PowerFact | null }) {
  return (
    <section aria-labelledby="bonus-titre" className="mt-6">
      <h2 id="bonus-titre" className="font-display text-xl font-extrabold">
        Les bonus sont de vraies réussites
      </h2>
      <p className="mt-1 text-sm text-ink-muted">Trois briques cachent un bonus. Il tombe quand la brique casse&nbsp;: attrapez-le avec la raquette.</p>
      <ul className="mt-3 grid gap-3 sm:grid-cols-3">
        {powers.map((p) => (
          <li key={p.id} className="rounded-xl border-2 border-warning p-3 text-sm">
            <p className="font-bold">{POWER_TEXT[p.power].name}</p>
            <p className="mt-1 text-ink-muted">Effet&nbsp;: {POWER_TEXT[p.power].effect}.</p>
          </li>
        ))}
      </ul>
      {fact && (
        <article aria-labelledby="fait-titre" className="mt-4 rounded-2xl bg-accent-50 p-4">
          <p className="text-sm font-bold uppercase tracking-widest text-accent-700">Bonus attrapé · Fait réel</p>
          <h3 id="fait-titre" className="mt-1 font-display text-xl font-extrabold">
            {fact.title} ({fact.year})
          </h3>
          <p className="mt-2 leading-relaxed">{fact.cartel}</p>
          <p className="mt-2 text-sm text-ink-muted">
            Source&nbsp;:{" "}
            <a href={fact.source.url} target="_blank" rel="noopener noreferrer" className="font-medium text-primary-700 underline underline-offset-4">
              {fact.source.publisher} — {fact.source.title}
              <span className="sr-only"> (nouvel onglet)</span>
            </a>
            {fact.source.english && " (en anglais)"}
          </p>
        </article>
      )}
    </section>
  );
}

/** « Comment jouer », open on the first visit until the player closes it. */
function HowToPlay({ titleRef, onClose }: { titleRef: React.RefObject<HTMLHeadingElement | null>; onClose: () => void }) {
  return (
    <section aria-labelledby="mur-regles" className="rounded-2xl border-2 border-primary bg-surface p-4 sm:p-6 lg:col-span-2">
      <h2 id="mur-regles" ref={titleRef} tabIndex={-1} className="font-display text-2xl font-extrabold">
        Comment jouer
      </h2>
      <ol className="mt-3 grid gap-4 sm:grid-cols-3">
        {[
          "Bougez la raquette avec la souris, le doigt ou les flèches, et lancez la balle (Espace, clic ou toucher). Vous avez trois balles.",
          "Chaque brique est un objet du musée, une rangée par salle. Un fait réel cède en deux coups, un souvenir du futur (bordure en pointillés) en trois.",
          "Videz une rangée : la salle retrouve ses deux souvenirs du futur, qui comptent sur votre billet. Trois briques cachent un bonus.",
        ].map((text, i) => (
          <li key={i} className="flex gap-3">
            <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary font-extrabold text-white">
              {i + 1}
            </span>
            <p>{text}</p>
          </li>
        ))}
      </ol>
      <button type="button" onClick={onClose} className="mt-4 min-h-11 rounded-xl bg-ink px-5 font-bold text-white hover:bg-primary">
        J’ai compris
      </button>
    </section>
  );
}
