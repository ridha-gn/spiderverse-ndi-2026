"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { saveSouvenir, useSavedSouvenirs } from "../../_lib/visit-store";
import { isSmashing, startCasseSite } from "../_lib/casse-event";
import type { IconName } from "@/content/museum";
import {
  PHOTO_SECONDS,
  TRAIL,
  YEAR_SIZE,
  createTrail,
  drawMoon,
  drawPhoto,
  drawPiece,
  drawTrail,
  drawYearLabel,
  followBall,
  photoPlace,
  pieceFor,
  type Piece,
  type Trail,
} from "../_lib/art";
import { loadPictures, pictureUrl } from "../_lib/pictures";
import { COMPONENT, toggleSound, updatePrefs, useMurPrefs } from "../_lib/prefs";
import { playSound, soundOn, type MurSound } from "../_lib/sound";
import { FIELD, LIVES, POWER_TEXT, createMur, fadeTitle, launch, rowProgress, step, type Mur, type MurEvent, type Power } from "../_lib/wall";
import { clientLogger } from "@/lib/logger/client";

export type WallBrick = { id: string; room: string; kind: "reel" | "futur"; year: number; title: string; icon: IconName };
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

// Canvas colours: the design tokens (globals.css), drawn on the night background.
const C = {
  field: "#0f1224",
  reel: "#14b8a6",
  futur: "#8b84f5",
  paddle: "#f59e0b",
  text: "#b8bce0",
};

type Snapshot = { score: number; lives: number; phase: Mur["phase"]; cleared: string[]; progress: Record<string, number>; net: boolean };
type Particle = { x: number; y: number; vy: number; life: number; color: string };
/** The photo of the memory just found, popping under its brick. */
type Photo = { id: string; at: { x: number; y: number; size: number }; year: number; futur: boolean; life: number };
/** What a frame needs besides the game: the pieces, the trails, the photo, the pictures. */
type Look = {
  pieces: ReadonlyMap<string, Piece>;
  hits: Map<string, number>;
  trails: Trail[];
  photo: Photo | null;
  pictures: ReadonlyMap<string, HTMLImageElement>;
  reduced: boolean;
  time: number;
  /** Size of the years, in field units. */
  years: number;
};

/** The photo's width in field units: larger on a phone, where the field is drawn small. */
const photoSize = (cssScale: number) => (cssScale < 0.6 ? 260 : 190);
/** The years at least 11 CSS pixels high, whatever the size of the field. */
const yearSize = (cssScale: number) => Math.max(YEAR_SIZE, 11 / cssScale);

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
  const trails = useRef<Trail[]>([]);
  const hits = useRef(new Map<string, number>());
  const photo = useRef<Photo | null>(null);
  const pictures = useRef<ReadonlyMap<string, HTMLImageElement>>(new Map());
  /** CSS pixels per field unit: the field is drawn smaller on a phone. */
  const cssScale = useRef(1);
  const pieces = useMemo(() => new Map(bricks.map((b) => [b.id, pieceFor(b.icon)])), [bricks]);
  const settings = useRef({ sound: prefs.sound, reduced: false });
  const guideTitle = useRef<HTMLHeadingElement>(null);
  const guideButton = useRef<HTMLButtonElement>(null);

  const [hud, setHud] = useState<Snapshot>(() => ({ score: 0, lives: LIVES, phase: "pret", cleared: [], progress: {}, net: false }));
  const [isPaused, setPaused] = useState(false);
  const [message, setMessage] = useState("");
  const [found, setFound] = useState<WallBrick | null>(null);
  const [caption, setCaption] = useState("");
  const [fact, setFact] = useState<PowerFact | null>(null);
  const [guideAgain, setGuideAgain] = useState(false);
  const guideOpen = !prefs.guideSeen || guideAgain;

  useEffect(() => {
    settings.current.sound = prefs.sound;
  }, [prefs.sound]);

  const sound = (name: MurSound) => soundOn(settings.current) && playSound(name);

  function newGame(slow = prefs.slow) {
    murRef.current = createMur(specs, order, { slow });
    particles.current = [];
    trails.current = [];
    hits.current.clear();
    photo.current = null;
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
          sound("bord");
          break;
        case "touche":
          sound("touche");
          hits.current.set(e.id, 1);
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
          const info = byId.get(e.id);
          setFound(info ?? null);
          if (brick && info) {
            // Not a sentence: the memory's photo pops under its brick, with only its year.
            const futur = info.kind === "futur";
            photo.current = { id: e.id, at: photoPlace(brick, photoSize(cssScale.current), futur), year: info.year, futur, life: PHOTO_SECONDS };
            sound("photo");
            setCaption(`Photo : ${info.title} (${info.year})${futur ? " · Souvenir du futur — imaginé" : ""}`);
          }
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
          sound("fin");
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
    pictures.current = loadPictures(bricks.map((b) => b.id));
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
      cssScale.current = css / FIELD.w || 1;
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
        for (const [id, v] of hits.current) {
          if (v - dt * 4 <= 0) hits.current.delete(id);
          else hits.current.set(id, v - dt * 4);
        }
        if (photo.current && !paused.current && (photo.current.life -= dt) <= 0) photo.current = null;
        if (mur) {
          // The light behind each ball, and the years it leaves on its way (none with reduced motion).
          const moving = mur.phase === "jeu" && !paused.current && !settings.current.reduced;
          trails.current.length = Math.min(trails.current.length, mur.balls.length);
          mur.balls.forEach((ball, i) => {
            const trail = (trails.current[i] ??= createTrail());
            if (moving) followBall(trail, ball.x, ball.y, dt, (TRAIL.spacing * yearSize(cssScale.current)) / YEAR_SIZE);
            else Object.assign(trail, createTrail());
          });
          const look: Look = {
            pieces,
            hits: hits.current,
            trails: trails.current,
            photo: photo.current,
            pictures: pictures.current,
            reduced: settings.current.reduced,
            time: now / 1000,
            years: yearSize(cssScale.current),
          };
          draw(ctx, mur, el.width / FIELD.w, particles.current, paused.current, look);
        }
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
          <button
            type="button"
            onClick={() => updatePrefs(toggleSound)}
            data-track={prefs.sound ? "Mur : couper le son" : "Mur : activer le son"}
            className="flex min-h-11 items-center gap-2 rounded-xl border-2 border-line px-4 font-semibold hover:border-primary"
          >
            <SoundIcon on={prefs.sound} />
            {prefs.sound ? "Couper le son" : "Activer le son"}
          </button>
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

        <p aria-live="polite" className="sr-only">
          {caption}
        </p>

        {found && (
          <p className="mt-4 flex items-center gap-3 rounded-xl bg-surface p-3">
            {/* eslint-disable-next-line @next/next/no-img-element -- a 240 px picture from public/, already small */}
            <img src={pictureUrl(found.id)} alt="" width={56} height={56} className="size-14 shrink-0 rounded-lg object-cover" />
            <span>
            <span className="font-semibold">Dernier objet retrouvé&nbsp;:</span> {found.title} ({found.year}) ·{" "}
            {found.kind === "reel" ? "Fait réel" : "Souvenir du futur — imaginé"} ·{" "}
            <Link href={`/salles/${found.room}#${found.id}`} className="font-medium text-primary-700 underline underline-offset-4">
              voir dans la {roomName.get(found.room)}
            </Link>
            </span>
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

/** Draws one frame: the museum pieces, the falling bonuses, the paddle, the photo, the moon(s) and their years. */
function draw(ctx: CanvasRenderingContext2D, mur: Mur, scale: number, particles: Particle[], paused: boolean, look: Look) {
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.fillStyle = C.field;
  ctx.fillRect(0, 0, FIELD.w, FIELD.h);

  for (const b of mur.bricks) {
    if (!b.alive) continue;
    drawPiece(ctx, look.pieces.get(b.id) ?? "vase", b, { time: look.time, flash: look.hits.get(b.id) ?? 0 });
  }

  // The photo of the memory just found: it fades in (and grows a little, unless motion is reduced), then out.
  const photo = look.photo;
  if (photo) {
    const k = Math.min(1, (PHOTO_SECONDS - photo.life) / 0.2, photo.life / 0.3);
    const size = photo.at.size * (look.reduced ? 1 : 0.85 + 0.15 * Math.min(1, (PHOTO_SECONDS - photo.life) / 0.2));
    drawPhoto(ctx, look.pictures.get(photo.id) ?? null, { ...photo.at, size }, { year: photo.year, futur: photo.futur }, k);
  }

  // Shards of the broken piece, falling.
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / 0.7);
    ctx.fillStyle = p.color;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.y * 0.05);
    ctx.fillRect(-3, -3, 6, 6);
    ctx.restore();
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

  // The moon(s), over the photo so the ball is never hidden (the bonuses and the paddle are over it too), with the years along their light.
  mur.balls.forEach((ball, i) => {
    const trail = look.trails[i];
    if (look.reduced || mur.phase === "pret" || !trail) drawYearLabel(ctx, ball.x, ball.y, ball.r, look.years);
    else drawTrail(ctx, trail, ball.r, look.years);
    const glow = ctx.createRadialGradient(ball.x, ball.y, 0, ball.x, ball.y, ball.r * 3);
    glow.addColorStop(0, "rgba(255, 244, 224, 0.45)");
    glow.addColorStop(1, "rgba(255, 244, 224, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(ball.x - ball.r * 3, ball.y - ball.r * 3, ball.r * 6, ball.r * 6);
    drawMoon(ctx, ball.x, ball.y, ball.r);
  });

  ctx.fillStyle = C.text;
  ctx.font = "600 20px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  if (paused) ctx.fillText("Pause", FIELD.w / 2, FIELD.h * 0.62);
  else if (mur.phase === "pret") ctx.fillText("Espace, clic ou toucher : lancer la balle", FIELD.w / 2, FIELD.h * 0.62);
  ctx.textAlign = "start";
}

/** A loudspeaker, with its waves when the sound is on, crossed out when it is off. Decorative: the button says it. */
function SoundIcon({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" />
      {on ? <path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11" /> : <path d="M16 9l5 6M21 9l-5 6" />}
    </svg>
  );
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
