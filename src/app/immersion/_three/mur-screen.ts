// What the museum screen of the Mur room shows (docs/MUSEUM_SPEC.md §14.1), drawn with the canvas 2D
// API on a 1280 × 720 picture that three.js puts on the screen. The game field (800 × 600 units) sits
// in the middle; the bands on each side give the room, the balls, the score, the record and the combo.
// The bricks are museum pieces on their plinths, the ball a small moon whose light leaves the years
// 2006 → 2046 behind it, and a broken piece lets the photo of its memory fall, to be caught; the last level
// is the fight with L'Effaceur: the same drawings as the /mur page (mur/_lib/art.ts).

import {
  createTrail,
  drawEffaceur,
  drawEraser,
  drawFallingPhoto,
  drawFog,
  drawHealth,
  drawMoon,
  drawPhoto,
  drawPiece,
  drawTimeScale,
  drawTrail,
  drawYearLabel,
  followBall,
  pieceFor,
  type Trail,
} from "../../(app)/mur/_lib/art";
import { loadPictures } from "../../(app)/mur/_lib/pictures";
import { blows } from "../../(app)/mur/_lib/words";
import { FIELD, POINTS, POWERS, POWER_TEXT, type Effaceur, type MurBrick, type Power } from "../../(app)/mur/_lib/wall";
import type { IconName } from "@/content/museum";
import type { DuoEvent, DuoView } from "../_lib/duo/duo-match";
import { countdown, freed, type ArcadeEvent, type Game } from "./arcade-game";

export const CANVAS = { w: 1280, h: 720 } as const;
/** Where the field is drawn on the screen: from (x, y), `s` pixels per field unit. */
export const FIELD_RECT = { x: 200, y: 36, s: 1.1 } as const;

export type Exhibit = { title: string; year: number; kind: "reel" | "futur"; icon?: IconName };
/** `slow`: time is slowed for a room's last case; `album`: photos in the visitor's album. */
export type View = { time: number; dt: number; best: number; touch: boolean; slow?: boolean; album?: number };
export type Painter = {
  /** What happened in the game: shards, points and photos start from it. */
  feed(events: readonly ArcadeEvent[], game: Game): void;
  draw(game: Game, view: View): void;
  /** « Le Mur à deux »: what happened in the match, and the match as this PC sees it. */
  feedDuo(events: readonly DuoEvent[], match: DuoView): void;
  drawDuo(match: DuoView, view: View): void;
};

const FONT = 'Inter, "Segoe UI", system-ui, sans-serif';
const NB = " ";
const COLOURS = {
  reel: { edge: "#5eead4", glow: "20, 184, 166" },
  futur: { edge: "#b4adff", glow: "139, 132, 245" },
};
const POWER_COLOURS = { large: "#7dd3fc", ciseaux: "#f0abfc", fusee: "#fcd34d" } as const;

type Shard = { x: number; y: number; vx: number; vy: number; spin: number; angle: number; size: number; life: number; colour: string };
type Float = { x: number; y: number; text: string; life: number; colour: string; big: boolean };
/** A photo nobody caught, greyed at the foot of the field for a moment. */
type Forgotten = { id: string; x: number; year: number; futur: boolean; life: number };
type Orb = { x: number; y: number; life: number; glow: string };

/** A fixed pseudo-random number in [0, 1) from a string and an index: the cracks of a case are always the same. */
function seeded(id: string, i: number): number {
  let h = 2166136261 ^ i;
  for (let k = 0; k < id.length; k += 1) h = Math.imul(h ^ id.charCodeAt(k), 16777619);
  return ((h >>> 0) % 10000) / 10000;
}

export function createPainter(
  ctx: CanvasRenderingContext2D,
  scale: number,
  exhibits: ReadonlyMap<string, Exhibit>,
  reducedMotion: boolean,
): Painter {
  const shards: Shard[] = [];
  const floats: Float[] = [];
  const forgotten: Forgotten[] = [];
  const pictures = loadPictures(exhibits.keys());
  const orbs: Orb[] = [];
  const hit = new Map<string, number>();
  const trails: Trail[] = [];
  let shake = 0;
  let flash = 0;
  let lastScreen: Game["screen"] = "veille";
  /** Seconds since the screen woke up: the picture fades in from black. */
  let awake = 99;

  const fx = (x: number) => FIELD_RECT.x + x * FIELD_RECT.s;
  const fy = (y: number) => FIELD_RECT.y + y * FIELD_RECT.s;

  function text(value: string, x: number, y: number, size: number, colour: string, weight = 600, align: CanvasTextAlign = "center") {
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.textAlign = align;
    ctx.textBaseline = "middle";
    ctx.fillStyle = colour;
    ctx.fillText(value, x, y);
  }
  function fit(value: string, width: number): string {
    if (ctx.measureText(value).width <= width) return value;
    let out = value;
    while (out.length > 1 && ctx.measureText(`${out}…`).width > width) out = out.slice(0, -1);
    return `${out.trimEnd()}…`;
  }
  /** Words over several lines, at most `lines`. */
  function wrap(value: string, width: number, lines: number): string[] {
    const out: string[] = [];
    let line = "";
    for (const word of value.split(" ")) {
      const next = line ? `${line} ${word}` : word;
      if (ctx.measureText(next).width > width && line) {
        out.push(line);
        line = word;
      } else line = next;
    }
    if (line) out.push(line);
    if (out.length > lines) {
      const kept = out.slice(0, lines);
      kept[lines - 1] = fit(`${kept[lines - 1]} ${out.slice(lines).join(" ")}`, width);
      return kept;
    }
    return out;
  }
  function round(x: number, y: number, w: number, h: number, r: number) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  }
  function glow(x: number, y: number, r: number, rgb: string, alpha: number) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${rgb}, ${alpha})`);
    g.addColorStop(1, `rgba(${rgb}, 0)`);
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // ---- The museum pieces ------------------------------------------------------------
  /** Runs a drawing in field units, where the field is on the screen. */
  function inField(paint: () => void) {
    ctx.save();
    ctx.translate(FIELD_RECT.x, FIELD_RECT.y);
    ctx.scale(FIELD_RECT.s, FIELD_RECT.s);
    paint();
    ctx.restore();
  }
  function drawCase(b: MurBrick, time: number) {
    const c = COLOURS[b.kind];
    const flashLeft = hit.get(b.id) ?? 0;
    const info = exhibits.get(b.id);
    // The light of the piece, a little stronger just after a hit.
    glow(fx(b.x + b.w / 2), fy(b.y + b.h * 0.4), b.w * FIELD_RECT.s * 0.7, c.glow, 0.2 + flashLeft * 0.5);
    inField(() => drawPiece(ctx, info?.icon ? pieceFor(info.icon) : "vase", b, { time, flash: flashLeft, year: info?.year }));
  }

  function burst(b: MurBrick) {
    const c = COLOURS[b.kind];
    const x = fx(b.x + b.w / 2);
    const y = fy(b.y + b.h * 0.4);
    orbs.push({ x, y, life: 1.4, glow: c.glow });
    if (reducedMotion) return;
    for (let i = 0; i < 16; i += 1) {
      const a = seeded(b.id, 70 + i) * Math.PI * 2;
      const speed = 120 + seeded(b.id, 90 + i) * 260;
      shards.push({
        x: x + Math.cos(a) * 10,
        y: y + Math.sin(a) * 8,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed - 160,
        spin: (seeded(b.id, 110 + i) - 0.5) * 14,
        angle: a,
        size: 5 + seeded(b.id, 130 + i) * 9,
        life: 1.1 + seeded(b.id, 150 + i) * 0.6,
        colour: i % 3 === 0 ? "#ffffff" : c.edge,
      });
    }
  }

  // ---- The field: the picture's background, the grid, the frame, the losing edge, the scale of years ----
  function backdrop(dt: number, net: boolean) {
    // The picture: a deep blue, lighter towards the middle, and a faint grid like a gallery floor.
    const bg = ctx.createRadialGradient(640, 330, 60, 640, 360, 760);
    bg.addColorStop(0, "#151b45");
    bg.addColorStop(1, "#05070f");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, CANVAS.w, CANVAS.h);

    ctx.save();
    if (!reducedMotion && shake > 0.2) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    shake *= Math.exp(-dt * 9);

    const left = fx(0);
    const top = fy(0);
    const right = fx(FIELD.w);
    const bottom = fy(FIELD.h);
    ctx.strokeStyle = "rgba(140, 150, 255, 0.06)";
    ctx.lineWidth = 1;
    for (let x = left; x <= right; x += 55) {
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.lineTo(x, bottom);
      ctx.stroke();
    }
    for (let y = top; y <= bottom; y += 55) {
      ctx.beginPath();
      ctx.moveTo(left, y);
      ctx.lineTo(right, y);
      ctx.stroke();
    }
    ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
    ctx.lineWidth = 2;
    round(left - 4, top - 4, right - left + 8, bottom - top + 8, 10);
    ctx.stroke();
    // The edge below which a ball is lost.
    ctx.fillStyle = "rgba(255, 90, 95, 0.85)";
    ctx.fillRect(left, bottom - 2, right - left, 3);
    ctx.fillStyle = "rgba(255, 90, 95, 0.12)";
    ctx.fillRect(left, bottom - 16, right - left, 14);
    if (net) {
      ctx.fillStyle = POWER_COLOURS.fusee;
      ctx.fillRect(left, bottom - 6, right - left, 3);
    }
    // The room's wall of years: its scale on the left, and the line of today.
    inField(() => drawTimeScale(ctx, { x: 22, size: 13 }));
    return { left, top, right, bottom };
  }

  function particles(dt: number) {
    // Shards of glass and points.
    for (let i = shards.length - 1; i >= 0; i -= 1) {
      const s = shards[i];
      s.life -= dt;
      if (s.life <= 0) {
        shards.splice(i, 1);
        continue;
      }
      s.vy += 620 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.angle += s.spin * dt;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.angle);
      ctx.globalAlpha = Math.min(1, s.life * 1.5);
      ctx.fillStyle = s.colour;
      ctx.beginPath();
      ctx.moveTo(0, -s.size / 2);
      ctx.lineTo(s.size / 2, s.size / 2);
      ctx.lineTo(-s.size / 2, s.size / 3);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    for (let i = floats.length - 1; i >= 0; i -= 1) {
      const f = floats[i];
      f.life -= dt;
      if (f.life <= 0) {
        floats.splice(i, 1);
        continue;
      }
      f.y -= dt * 46;
      ctx.globalAlpha = Math.min(1, f.life * 2);
      text(f.text, f.x, f.y, f.big ? 30 : 24, f.colour, 900);
      ctx.globalAlpha = 1;
    }
  }


  // ---- « Le Mur à deux » ----------------------------------------------------------------
  const duoTrails = new Map<string, Trail>();
  let duoHurt = 0;
  let duoPaddle: { x: number; y: number } = { x: 640, y: 600 };
  const asBrick = (b: DuoView["bricks"][number]): MurBrick => ({ ...b, alive: b.left > 0 });

  function duoBands(m: DuoView) {
    const players = [...m.paddles].sort((a, b) => a.seat - b.seat);
    text("À DEUX", 100, 70, 26, "#fcd34d", 900);
    players.forEach((p, i) => {
      const y = 112 + i * 30;
      ctx.globalAlpha = p.greyed ? 0.45 : 1;
      ctx.fillStyle = p.colour;
      ctx.beginPath();
      ctx.arc(34, y, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = `700 18px ${FONT}`;
      text(fit(p.name, 130), 50, y, 18, "#ffffff", 700, "left");
      ctx.globalAlpha = 1;
    });
    text("BALLES", 100, 262, 15, "rgba(200, 205, 255, 0.7)", 700);
    for (let i = 0; i < 3; i += 1) {
      const on = i < m.tally.lives;
      ctx.fillStyle = on ? "#ffffff" : "rgba(255,255,255,0.15)";
      ctx.beginPath();
      ctx.arc(70 + i * 30, 294, 9, 0, Math.PI * 2);
      ctx.fill();
      if (on) glow(70 + i * 30, 294, 22, "255, 244, 224", 0.35);
    }
    text("VITRINES", 100, 352, 15, "rgba(200, 205, 255, 0.7)", 700);
    text(`${m.tally.breaks.length} / ${m.bricks.length}`, 100, 382, 26, "#ffffff", 700);
    text("SALLES", 100, 430, 15, "rgba(200, 205, 255, 0.7)", 700);
    text(String(m.tally.cleared.length), 100, 460, 26, "#ffe9c2", 700);
    if (m.tally.nets > 0) text("Fusée prête", 100, 510, 15, POWER_COLOURS.fusee, 700);

    text("SCORE", 1180, 70, 15, "rgba(200, 205, 255, 0.7)", 700);
    text("d’équipe", 1180, 90, 13, "rgba(200, 205, 255, 0.7)", 600);
    text(String(m.tally.score), 1180, 124, 36, "#ffffff", 800);
    text("COMBOS À DEUX", 1180, 186, 14, "#fcd34d", 800);
    text(String(m.tally.duoCombos), 1180, 216, 26, "#fcd34d", 800);
    if (m.partner?.gone) {
      ctx.font = `600 15px ${FONT}`;
      wrap(`${m.partner.name} est parti${NB}: vous jouez seul.`, 168, 3).forEach((line, i) => text(line, 1180, 300 + i * 20, 15, "#f9a8d4", 600));
    } else if (m.partner?.quiet) {
      ctx.font = `600 15px ${FONT}`;
      wrap(`${m.partner.name} ne répond plus…`, 168, 3).forEach((line, i) => text(line, 1180, 300 + i * 20, 15, "#f9a8d4", 600));
    }
  }

  function duoScreens(m: DuoView, view: View) {
    const { time, touch } = view;
    const partner = m.partner?.name ?? "votre partenaire";
    if (m.screen === "invite") {
      veil(0.84);
      title(170, 50, time);
      text("À DEUX", 640, 230, 24, "#fcd34d", 900);
      const host = m.paddles.find((p) => !p.me)?.name ?? partner;
      text(`${host} vous invite à jouer ensemble.`, 640, 300, 30, "#ffffff", 700);
      text("Une raquette chacun, deux balles, un mur plus solide.", 640, 350, 22, "rgba(230, 232, 255, 0.85)", 500);
      blink(touch ? "« Accepter » ou « Refuser »" : `Espace${NB}: accepter · Échap${NB}: refuser`, 450, time);
    } else if (m.screen === "attente") {
      veil(0.84);
      title(170, 50, time);
      text("À DEUX", 640, 230, 24, "#fcd34d", 900);
      text(`En attente de ${partner}…`, 640, 310, 32, "#ffffff", 700);
      text(`${partner} accepte l’invitation sur son écran.`, 640, 360, 22, "rgba(230, 232, 255, 0.85)", 500);
    } else if (m.screen === "compte" && m.countdown !== null) {
      text(String(m.countdown), 640, 330, 150, "#ffffff", 900);
      text("Chacun sa raquette, chacun sa balle", 640, 430, 24, "#fcd34d", 700);
    } else if (m.screen === "pause") {
      veil(0.6);
      text("Pause", 640, 300, 64, "#ffffff", 900);
      if (m.pausedBy) text(`Mise en pause par ${m.pausedBy}`, 640, 360, 24, "#fcd34d", 700);
      text(touch ? "Touchez « Reprendre »" : `Espace ou P${NB}: reprendre`, 640, 410, 22, "rgba(230, 232, 255, 0.85)", 500);
    } else if (m.screen === "resultats") {
      veil(0.84);
      title(100, 44, time);
      const won = m.tally.result === "gagne";
      text(won ? `L’Effaceur vaincu ensemble${NB}! Le musée est sauvé.` : "Le mur tient bon… pour cette fois.", 640, 156, 30, won ? "#5eead4" : "#ffb27a", 800);
      const rows: [string, string][] = [
        ["Score d’équipe", String(m.tally.score)],
        ["Vitrines ouvertes", `${m.tally.breaks.length} / ${m.bricks.length}`],
        ["Salles libérées", String(m.tally.cleared.length)],
        ["Combos à deux", String(m.tally.duoCombos)],
        ["Souvenirs retrouvés", String([...m.tally.caught.keys()].filter((k) => k.startsWith("photo:") || k.startsWith("power:")).length)],
      ];
      rows.forEach(([label, value], i) => {
        const y = 224 + i * 52;
        text(label, 470, y, 24, "rgba(220, 224, 255, 0.8)", 500, "left");
        text(value, 810, y, 28, "#ffffff", 800, "right");
      });
      blink(touch ? "« Rejouer à deux » ou « Quitter le mur »" : `Espace${NB}: rejouer à deux · Échap${NB}: quitter`, 560, time);
    } else if (m.screen === "fini") {
      veil(0.84);
      title(200, 48, time);
      text(m.droppedMe ? "La partie a continué sans vous." : "La partie à deux est terminée.", 640, 290, 30, "#ffffff", 700);
      if (m.droppedMe) text("La connexion s’est perdue trop longtemps.", 640, 340, 22, "rgba(230, 232, 255, 0.85)", 500);
      blink(touch ? "« Quitter le mur » ou « Jouer seul »" : `Échap${NB}: quitter`, 450, time);
    }
    if (m.screen === "jeu" && m.partner?.quiet && !m.partner.gone) {
      ctx.fillStyle = "rgba(5, 7, 18, 0.75)";
      round(390, 640, 500, 44, 22);
      ctx.fill();
      text(`${m.partner.name} a perdu la connexion…`, 640, 662, 20, "#f9a8d4", 700);
    }
  }

  // ---- The bands on each side ---------------------------------------------------------
  /** The rooms of the game, without the finale. */
  const roomsOf = (game: Game) => game.levels.filter((l) => !l.boss);
  function bands(game: Game, view: View) {
    const room = game.levels[game.level];
    if (room?.boss) text("FINALE", 100, 86, 30, "#f9a8d4", 900);
    else {
      text("SALLE", 100, 70, 15, "rgba(200, 205, 255, 0.7)", 700);
      text(`${game.level + 1} / ${roomsOf(game).length}`, 100, 102, 34, "#ffffff", 800);
    }
    ctx.font = `600 17px ${FONT}`;
    wrap(room?.name ?? "", 168, 3).forEach((line, i) => text(line, 100, 146 + i * 22, 17, "#ffb27a", 600));
    text("BALLES", 100, 262, 15, "rgba(200, 205, 255, 0.7)", 700);
    for (let i = 0; i < 3; i += 1) {
      const on = i < game.mur.lives;
      ctx.fillStyle = on ? "#ffffff" : "rgba(255,255,255,0.15)";
      ctx.beginPath();
      ctx.arc(70 + i * 30, 294, 9, 0, Math.PI * 2);
      ctx.fill();
      if (on) glow(70 + i * 30, 294, 22, "255, 244, 224", 0.35);
    }
    const left = game.mur.bricks.filter((b) => b.alive).length;
    text("VITRINES", 100, 352, 15, "rgba(200, 205, 255, 0.7)", 700);
    text(`${game.mur.bricks.length - left} / ${game.mur.bricks.length}`, 100, 382, 26, "#ffffff", 700);
    text("ALBUM", 100, 430, 15, "rgba(200, 205, 255, 0.7)", 700);
    text(`${view.album ?? 0} / ${game.total}`, 100, 460, 26, "#ffe9c2", 700);
    if (game.mur.net) text("Fusée prête", 100, 510, 15, POWER_COLOURS.fusee, 700);
    if (game.mur.wide > 0) text(`Vue large ${Math.ceil(game.mur.wide)}${NB}s`, 100, 536, 15, POWER_COLOURS.large, 700);
    if (game.mur.shrink > 0) text(`Gomme ${Math.ceil(game.mur.shrink)}${NB}s`, 100, 562, 15, "#f9a8d4", 700);

    text("SCORE", 1180, 70, 15, "rgba(200, 205, 255, 0.7)", 700);
    text(String(game.mur.score), 1180, 104, 36, "#ffffff", 800);
    text("RECORD", 1180, 160, 15, "rgba(200, 205, 255, 0.7)", 700);
    text(String(Math.max(view.best, game.mur.score)), 1180, 188, 24, "rgba(255,255,255,0.85)", 700);
    if (game.mur.chain >= 2 && game.screen === "jeu") {
      const times = Math.min(game.mur.chain, 5);
      const pulse = 1 + 0.08 * Math.sin(view.time * 10);
      text("COMBO", 1180, 262, 15, "#fcd34d", 800);
      ctx.save();
      ctx.translate(1180, 304);
      ctx.scale(pulse, pulse);
      text(`×${times}`, 0, 0, 46, "#fcd34d", 900);
      ctx.restore();
      glow(1180, 304, 70, "252, 211, 77", 0.18);
    }
  }

  // ---- The screens around a game --------------------------------------------------------
  function veil(alpha: number) {
    ctx.fillStyle = `rgba(5, 7, 18, ${alpha})`;
    ctx.fillRect(0, 0, CANVAS.w, CANVAS.h);
  }
  function title(y: number, size: number, time: number) {
    glow(640, y, size * 5, "255, 178, 122", 0.12 + 0.04 * Math.sin(time * 1.5));
    text("Le Mur de l’Oubli", 640, y, size, "#ffffff", 800);
  }
  function blink(value: string, y: number, time: number) {
    ctx.globalAlpha = 0.55 + 0.45 * Math.sin(time * 4);
    text(value, 640, y, 24, "#fcd34d", 700);
    ctx.globalAlpha = 1;
  }
  function screens(game: Game, view: View) {
    const t = game.clock;
    const { time, touch } = view;
    if (game.screen === "veille") {
      veil(0.62);
      title(300, 64, time);
      text("Libérez les souvenirs du musée, salle après salle.", 640, 372, 24, "rgba(230, 232, 255, 0.85)", 500);
      blink(`Approchez-vous de la console pour jouer`, 450, time * 0.6);
    } else if (game.screen === "accueil") {
      veil(0.82);
      title(130, 58, time);
      text("Libérez les souvenirs du musée, salle après salle.", 640, 190, 22, "rgba(230, 232, 255, 0.9)", 500);
      // The two kinds of cases, as on the field.
      const legend: [MurBrick["kind"], string][] = [
        ["reel", "Une réussite réelle, sourcée · 2 coups"],
        ["futur", "Un souvenir du futur, imaginé · 3 coups"],
      ];
      legend.forEach(([kind, label], i) => {
        const y = 250 + i * 74;
        drawCase({ id: `legende-${kind}`, room: "", kind, x: (395 - FIELD_RECT.x) / FIELD_RECT.s, y: (y - FIELD_RECT.y) / FIELD_RECT.s, w: 64, h: 54, alive: true, left: 1, max: 1 } as MurBrick, time);
        text(label, 480, y + 30, 21, "#ffffff", 500, "left");
      });
      const lines = touch
        ? ["Glissez le doigt pour déplacer la raquette", "Touchez « Lancer » pour envoyer la balle", "Enchaînez les vitrines sans toucher la raquette : combo !"]
        : ["← → ou la souris : la raquette · Espace ou un clic : lancer", "P : pause · Échap : quitter", "Enchaînez les vitrines sans toucher la raquette : combo !"];
      lines.forEach((line, i) => text(line.replace(/ ([:!?])/g, `${NB}$1`), 640, 436 + i * 36, 20, "rgba(220, 224, 255, 0.86)", 500));
      blink(touch ? "Touchez « Commencer »" : "Appuyez sur Espace pour commencer", 600, time);
    } else if (game.screen === "salle") {
      const k = Math.min(1, t / 0.4);
      veil(0.7 * k);
      ctx.globalAlpha = k;
      const boss = game.levels[game.level].boss;
      text(boss ? "FINALE" : `SALLE ${game.level + 1} / ${roomsOf(game).length}`, 640, 270 - (1 - k) * 30, 22, boss ? "#f9a8d4" : "#fcd34d", 800);
      text(game.levels[game.level].name, 640, 330, 46, "#ffffff", 800);
      text(
        boss ? `Il efface le passé. Touchez-le ${blows(game.slow)} fois.` : `${game.mur.bricks.length} vitrines à ouvrir`,
        640,
        392,
        22,
        "rgba(230, 232, 255, 0.85)",
        500,
      );
      ctx.globalAlpha = 1;
    } else if (game.screen === "compte") {
      const n = countdown(game);
      const part = (t % (0.8)) / 0.8;
      ctx.globalAlpha = 1 - part * 0.6;
      text(String(n), 640, 330, 150 * (1.2 - part * 0.35), "#ffffff", 900);
      ctx.globalAlpha = 1;
    } else if (game.screen === "salle-finie") {
      veil(0.55);
      const k = Math.min(1, t / 0.35);
      ctx.save();
      ctx.translate(640, 290);
      ctx.scale(0.7 + 0.3 * k, 0.7 + 0.3 * k);
      text(`Salle libérée${NB}!`, 0, 0, 58, "#5eead4", 900);
      ctx.restore();
      glow(640, 290, 320, "94, 234, 212", 0.14);
      text(game.levels[game.level].name, 640, 360, 28, "#ffffff", 700);
      const souvenirs = game.mur.bricks.filter((b) => b.kind === "futur").length;
      text(`${souvenirs} souvenir${souvenirs > 1 ? "s" : ""} du futur sauvé${souvenirs > 1 ? "s" : ""} · votre billet les garde`, 640, 410, 21, "#ddd6fe", 500);
    } else if (game.screen === "resultats") {
      veil(0.84);
      const won = game.mur.phase === "gagne";
      const beaten = won && game.levels[game.level]?.boss === true;
      title(100, 44, time);
      const verdict = beaten ? `L’Effaceur vaincu${NB}! Le musée est sauvé.` : won ? `Le musée est revenu${NB}!` : "Le mur tient bon… pour cette fois.";
      text(verdict, 640, 156, 30, won ? "#5eead4" : "#ffb27a", 800);
      const rows: [string, string][] = [
        ["Score", String(game.mur.score)],
        ["Record", String(Math.max(view.best, game.mur.score))],
        ["Vitrines ouvertes", `${game.opened} / ${game.total}`],
        ["Souvenirs retrouvés", String(game.caught)],
        ["Salles libérées", `${freed(game).length} / ${roomsOf(game).length}`],
        ["Meilleur combo", game.mur.bestChain >= 2 ? `×${Math.min(game.mur.bestChain, 5)}` : "—"],
      ];
      rows.forEach(([label, value], i) => {
        const y = 214 + i * 50;
        text(label, 470, y, 24, "rgba(220, 224, 255, 0.8)", 500, "left");
        text(value, 810, y, 28, "#ffffff", 800, "right");
      });
      if (game.mur.score > game.bestBefore && game.mur.score > 0) {
        ctx.save();
        ctx.translate(900, 292);
        ctx.rotate(-0.12);
        text(`Nouveau record${NB}!`, 0, 0, 22, "#fcd34d", 900, "left");
        ctx.restore();
      }
      blink(touch ? "« Rejouer » ou « Quitter le mur »" : `Espace${NB}: rejouer · Échap${NB}: quitter`, 560, time);
    }
    if (game.paused) {
      veil(0.6);
      text("Pause", 640, 320, 64, "#ffffff", 900);
      text(touch ? "Touchez « Reprendre »" : `Espace ou P${NB}: reprendre`, 640, 390, 24, "rgba(230, 232, 255, 0.85)", 500);
    }
  }

  return {
    feedDuo(events, m) {
      for (const e of events) {
        if (e.type === "casse") {
          const b = m.bricks.find((brick) => brick.id === e.id);
          if (!b) continue;
          burst(asBrick(b));
          floats.push({ x: fx(b.x + b.w / 2), y: fy(b.y), text: "+50", life: 1, colour: "#ffffff", big: false });
          shake = Math.max(shake, 4);
        }
        if (e.type === "souvenir") floats.push({ x: duoPaddle.x, y: duoPaddle.y - 40, text: "Souvenir retrouvé", life: 1.3, colour: "#ffe9c2", big: true });
        if (e.type === "bonus") floats.push({ x: duoPaddle.x, y: duoPaddle.y - 70, text: POWER_TEXT[e.power].name, life: 1.4, colour: POWER_COLOURS[e.power], big: true });
        if (e.type === "combo") {
          floats.push({ x: 640, y: 420, text: `COMBO ×${Math.min(e.n, 5)}`, life: 1.3, colour: "#fcd34d", big: true });
          shake = Math.max(shake, 6);
        }
        if (e.type === "duo-combo") {
          floats.push({ x: 640, y: 380, text: "COMBO À DEUX", life: 1.5, colour: "#5eead4", big: true });
          flash = Math.max(flash, 0.2);
        }
        if (e.type === "effaceur-touche") {
          duoHurt = 0.25;
          shake = Math.max(shake, 10);
          flash = Math.max(flash, 0.12);
        }
        if (e.type === "balle-perdue") flash = Math.max(flash, 0.18);
        if (e.type === "rangee" || e.type === "gagne") flash = Math.max(flash, 0.35);
      }
    },
    drawDuo(m, view) {
      const { time, dt } = view;
      awake = Math.max(awake, 1);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      const { bottom } = backdrop(dt, m.tally.nets > 0);
      for (let i = orbs.length - 1; i >= 0; i -= 1) {
        const o = orbs[i];
        o.life -= dt;
        o.y -= dt * 60;
        if (o.life <= 0) orbs.splice(i, 1);
        else glow(o.x, o.y, 60, o.glow, 0.5 * (o.life / 1.4));
      }
      for (const b of m.bricks) {
        if (b.left <= 0) continue;
        const brick = asBrick(b);
        if (b.fog) inField(() => drawFog(ctx, brick));
        else drawCase(brick, time);
      }
      for (const [id, v] of hit) {
        const next = v - dt * 4;
        if (next <= 0) hit.delete(id);
        else hit.set(id, next);
      }
      const playing = m.screen === "jeu" || m.screen === "pause" || m.screen === "compte";
      for (const item of playing ? m.items : []) {
        if (item.kind === "photo") {
          const info = exhibits.get(item.brick);
          const memory = { ...item, id: item.brick, x0: item.x, age: 0, seed: 0 };
          inField(() => drawFallingPhoto(ctx, pictures.get(item.brick) ?? null, memory, { year: info?.year ?? 2026, futur: info?.kind === "futur" }, { time, reduced: reducedMotion }));
        } else if (item.kind === "eraser") inField(() => drawEraser(ctx, item));
        else {
          const power = item.kind as Power;
          const x = fx(item.x);
          const y = fy(item.y);
          const w = item.w * FIELD_RECT.s;
          const h = item.h * FIELD_RECT.s + 4;
          glow(x + w / 2, y + h / 2, 50, "255,255,255", 0.15);
          ctx.fillStyle = POWER_COLOURS[power];
          round(x - 8, y, w + 16, h, h / 2);
          ctx.fill();
          text(POWER_TEXT[power].label, x + w / 2, y + h / 2 + 1, 14, "#14172b", 800);
        }
      }
      if (m.boss) {
        duoHurt = Math.max(0, duoHurt - dt);
        const boss: Effaceur = { ...m.boss, alive: true, t: 0, fog: 0, eraser: 0, hurt: duoHurt, fogs: 0 };
        inField(() => {
          if (boss.hp > 0) drawEffaceur(ctx, boss, { time, reduced: reducedMotion });
          drawHealth(ctx, boss, { x: 52, y: 14 });
        });
      }
      // The two paddles in their seat's colour, each with its player's first name above (stacked when the paddles
      // meet, so that the names never cover each other).
      const labels: { x: number; y: number }[] = [];
      for (const p of m.paddles) {
        const px = fx(p.x);
        const py = fy(p.y);
        const pw = p.w * FIELD_RECT.s;
        const ph = p.h * FIELD_RECT.s;
        if (p.me) duoPaddle = { x: px + pw / 2, y: py };
        ctx.globalAlpha = p.greyed ? 0.4 : 1;
        glow(px + pw / 2, py + ph / 2, pw * 0.7, "255, 255, 255", p.me ? 0.22 : 0.12);
        ctx.fillStyle = p.colour;
        round(px, py, pw, ph, ph / 2);
        ctx.fill();
        if (p.me) {
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 2;
          round(px, py, pw, ph, ph / 2);
          ctx.stroke();
        }
        ctx.font = `700 16px ${FONT}`;
        const label = fit(p.name, Math.max(80, pw));
        let ly = py - 16;
        const half = ctx.measureText(label).width / 2 + 6;
        while (labels.some((l) => Math.abs(l.x - (px + pw / 2)) < half * 2 && Math.abs(l.y - ly) < 18)) ly -= 20;
        labels.push({ x: px + pw / 2, y: ly });
        text(label, px + pw / 2, ly, 16, p.colour, 800);
        ctx.globalAlpha = 1;
      }
      const moving = !reducedMotion && m.screen === "jeu";
      for (const ball of playing ? m.balls : []) {
        let trail = duoTrails.get(ball.id);
        if (!trail) duoTrails.set(ball.id, (trail = createTrail()));
        if (moving) followBall(trail, ball.x, ball.y, dt);
        const owner = m.paddles.find((p) => p.seat === ball.owner);
        glow(fx(ball.x), fy(ball.y), 34, "255, 244, 224", 0.55);
        inField(() => {
          if (moving) drawTrail(ctx, trail!, ball.r);
          drawMoon(ctx, ball.x, ball.y, ball.r);
          // A thin ring in its owner's colour: whose ball it is.
          if (owner) {
            ctx.strokeStyle = owner.colour;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(ball.x, ball.y, ball.r + 3, 0, Math.PI * 2);
            ctx.stroke();
          }
        });
      }
      for (const id of duoTrails.keys()) if (!m.balls.some((b) => b.id === id)) duoTrails.delete(id);
      particles(dt);
      if (m.screen === "jeu" && m.tally.wallDoneAt !== null && !m.boss) blink(`Attrapez les dernières photos${NB}!`, bottom - 90, time);
      ctx.restore();
      duoBands(m);
      duoScreens(m, view);
      if (!reducedMotion && flash > 0.01) {
        ctx.fillStyle = `rgba(255, 255, 255, ${flash})`;
        ctx.fillRect(0, 0, CANVAS.w, CANVAS.h);
      }
      flash *= Math.exp(-dt * 6);
    },
    feed(events, game) {
      for (const e of events) {
        if (e.type === "touche") hit.set(e.id, 1);
        if (e.type === "casse") {
          const b = game.mur.bricks.find((brick) => brick.id === e.id);
          if (!b) continue;
          burst(b);
          floats.push({ x: fx(b.x + b.w / 2), y: fy(b.y), text: "+50", life: 1, colour: "#ffffff", big: false });
          shake = Math.max(shake, 4);
        }
        if (e.type === "souvenir") {
          const p = game.mur.paddle;
          // A bonus capsule counts in the album, but only a photo is worth the points.
          const words = POWERS[e.id] ? "Souvenir retrouvé" : `Souvenir retrouvé +${POINTS.souvenir}`;
          floats.push({ x: fx(p.x + p.w / 2), y: fy(p.y) - 40, text: words, life: 1.3, colour: "#ffe9c2", big: true });
        }
        if (e.type === "oublie") {
          const b = game.mur.bricks.find((brick) => brick.id === e.id);
          const info = exhibits.get(e.id);
          if (b && info) forgotten.push({ id: e.id, x: b.x + b.w / 2, year: info.year, futur: info.kind === "futur", life: 2 });
        }
        if (e.type === "effaceur-touche") {
          shake = Math.max(shake, 10);
          flash = Math.max(flash, 0.12);
        }
        if (e.type === "effaceur-vaincu") flash = Math.max(flash, 0.5);
        if (e.type === "combo") {
          const b = game.mur.bricks.find((brick) => brick.id === e.id);
          if (b) floats.push({ x: fx(b.x + b.w / 2), y: fy(b.y) - 26, text: `COMBO ×${Math.min(e.n, 5)} +${e.points}`, life: 1.3, colour: "#fcd34d", big: true });
          shake = Math.max(shake, 4 + Math.min(e.n, 5) * 2);
          if (e.n >= 3) flash = Math.max(flash, 0.12 + Math.min(e.n, 5) * 0.03);
        }
        if (e.type === "bonus") floats.push({ x: fx(game.mur.paddle.x + game.mur.paddle.w / 2), y: fy(game.mur.paddle.y) - 30, text: POWER_TEXT[e.power].name, life: 1.4, colour: POWER_COLOURS[e.power], big: true });
        if (e.type === "balle-perdue") flash = Math.max(flash, 0.18);
        if (e.type === "salle-libre" || e.type === "gagne") flash = Math.max(flash, 0.35);
      }
    },
    draw(game, view) {
      const { time, dt } = view;
      if (game.screen !== lastScreen) {
        if (lastScreen === "veille") awake = 0;
        if (game.screen === "salle") {
          trails.length = 0;
          forgotten.length = 0;
        }
        lastScreen = game.screen;
      }
      awake += dt;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);

      const { left, top, right, bottom } = backdrop(dt, game.mur.net);

      // The memories set free rise from their open case and fade.
      for (let i = orbs.length - 1; i >= 0; i -= 1) {
        const o = orbs[i];
        o.life -= dt;
        o.y -= dt * 60;
        if (o.life <= 0) orbs.splice(i, 1);
        else glow(o.x, o.y, 60, o.glow, 0.5 * (o.life / 1.4));
      }
      for (const b of game.mur.bricks) {
        if (!b.alive) continue;
        if (b.fog) inField(() => drawFog(ctx, b));
        else drawCase(b, time);
      }
      for (const [id, v] of hit) {
        const next = v - dt * 4;
        if (next <= 0) hit.delete(id);
        else hit.set(id, next);
      }

      // Between rooms and on the results, the ball and the bonuses are gone from the field.
      const inPlay = game.screen !== "salle-finie" && game.screen !== "resultats";
      // Photos nobody caught grey out at the foot of the field; the falling ones are under the bonuses, the
      // paddle and the moon(s), so they never hide the play.
      for (let i = forgotten.length - 1; i >= 0; i -= 1) {
        const f = forgotten[i];
        if (!game.paused) f.life -= dt;
        if (f.life <= 0) {
          forgotten.splice(i, 1);
          continue;
        }
        const at = { x: Math.min(FIELD.w - 30, Math.max(30, f.x)), y: FIELD.h - 62, size: 40 };
        inField(() => drawPhoto(ctx, pictures.get(f.id) ?? null, at, { year: f.year, futur: f.futur, forgotten: true }, Math.min(1, f.life)));
      }
      for (const m of inPlay ? game.mur.memories : []) {
        const info = exhibits.get(m.id);
        const print = { year: info?.year ?? 2026, futur: info?.kind === "futur" };
        inField(() => drawFallingPhoto(ctx, pictures.get(m.id) ?? null, m, print, { time, reduced: reducedMotion }));
      }
      // The bonuses falling towards the paddle.
      for (const item of inPlay ? game.mur.falling : []) {
        const x = fx(item.x);
        const y = fy(item.y);
        const w = item.w * FIELD_RECT.s;
        const h = item.h * FIELD_RECT.s + 4;
        glow(x + w / 2, y + h / 2, 50, "255,255,255", 0.15);
        ctx.fillStyle = POWER_COLOURS[item.power];
        round(x - 8, y, w + 16, h, h / 2);
        ctx.fill();
        text(POWER_TEXT[item.power].label, x + w / 2, y + h / 2 + 1, 14, "#14172b", 800);
      }

      for (const eraser of inPlay ? game.mur.erasers : []) inField(() => drawEraser(ctx, eraser));
      const boss = game.mur.stage === "effaceur" ? game.mur.effaceur : null;
      if (boss) {
        inField(() => {
          if (boss.hp > 0) drawEffaceur(ctx, boss, { time, reduced: reducedMotion });
          drawHealth(ctx, boss, { x: 52, y: 14 });
        });
      }

      // The paddle, and the ball(s) with their trail.
      const p = game.mur.paddle;
      const px = fx(p.x);
      const py = fy(p.y);
      const pw = p.w * FIELD_RECT.s;
      const ph = p.h * FIELD_RECT.s;
      glow(px + pw / 2, py + ph / 2, pw * 0.7, "245, 158, 11", 0.25);
      const pg = ctx.createLinearGradient(0, py, 0, py + ph);
      // Pink while an eraser keeps it small.
      pg.addColorStop(0, game.mur.shrink > 0 ? "#fce7f3" : "#fde68a");
      pg.addColorStop(1, game.mur.shrink > 0 ? "#f9a8d4" : "#f59e0b");
      ctx.fillStyle = pg;
      round(px, py, pw, ph, ph / 2);
      ctx.fill();
      const moving = !reducedMotion && game.screen === "jeu" && !game.paused && game.mur.phase === "jeu";
      (inPlay ? game.mur.balls : []).forEach((ball, i) => {
        const trail = (trails[i] ??= createTrail());
        if (moving) followBall(trail, ball.x, ball.y, dt);
        else Object.assign(trail, createTrail());
        glow(fx(ball.x), fy(ball.y), 34, "255, 244, 224", 0.55);
        inField(() => {
          if (moving) drawTrail(ctx, trail, ball.r);
          else if (game.screen === "jeu") drawYearLabel(ctx, ball.x, ball.y, ball.r);
          drawMoon(ctx, ball.x, ball.y, ball.r);
        });
      });
      trails.length = Math.min(trails.length, game.mur.balls.length);

      particles(dt);
      if (game.screen === "jeu" && game.mur.phase === "pret" && !game.paused) {
        blink(view.touch ? "Touchez « Lancer »" : "Espace pour lancer la balle", bottom - 90, time);
      } else if (game.screen === "jeu" && game.mur.stage === "vide" && !game.paused) {
        blink(`Attrapez les dernières photos${NB}!`, bottom - 90, time);
      }
      ctx.restore();
      // The last showcase: the field's edges darken while time slows for a room's last case.
      if (view.slow && game.screen === "jeu") {
        const v = ctx.createRadialGradient(640, 360, 200, 640, 360, 560);
        v.addColorStop(0, "rgba(5, 7, 18, 0)");
        v.addColorStop(1, "rgba(5, 7, 18, 0.7)");
        ctx.fillStyle = v;
        ctx.fillRect(left, top, right - left, bottom - top);
        text("DERNIÈRE VITRINE", 640, bottom - 40, 26, "#ffe9c2", 900);
      }

      bands(game, view);
      screens(game, view);

      if (!reducedMotion && flash > 0.01) {
        ctx.fillStyle = `rgba(255, 255, 255, ${flash})`;
        ctx.fillRect(0, 0, CANVAS.w, CANVAS.h);
      }
      flash *= Math.exp(-dt * 6);
      // Waking up: from black, a brief white bloom, then the picture.
      if (awake < 0.7) {
        const k = awake / 0.7;
        ctx.fillStyle = k < 0.25 ? `rgba(255,255,255,${(k / 0.25) * 0.5})` : `rgba(5,7,18,${(1 - k) * 0.9})`;
        ctx.fillRect(0, 0, CANVAS.w, CANVAS.h);
      }
    },
  };
}
