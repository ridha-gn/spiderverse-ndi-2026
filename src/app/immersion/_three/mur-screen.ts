// What the museum screen of the Mur room shows (docs/MUSEUM_SPEC.md §14.1), drawn with the canvas 2D
// API on a 1280 × 720 picture that three.js puts on the screen. The game field (800 × 600 units) sits
// in the middle; the bands on each side give the room, the balls, the score, the record and the combo.
// The bricks are the museum's display cases: clear glass for real facts, lavender glass for souvenirs.

import { FIELD, POWER_TEXT, type MurBrick } from "../../(app)/mur/_lib/wall";
import { countdown, freed, type ArcadeEvent, type Game } from "./arcade-game";

export const CANVAS = { w: 1280, h: 720 } as const;
/** Where the field is drawn on the screen: from (x, y), `s` pixels per field unit. */
export const FIELD_RECT = { x: 200, y: 36, s: 1.1 } as const;

export type Exhibit = { title: string; year: number; kind: "reel" | "futur" };
export type View = { time: number; dt: number; best: number; touch: boolean };
export type Painter = {
  /** What happened in the game: shards, points and cards start from it. */
  feed(events: readonly ArcadeEvent[], game: Game): void;
  draw(game: Game, view: View): void;
};

const FONT = 'Inter, "Segoe UI", system-ui, sans-serif';
const NB = " ";
const COLOURS = {
  reel: { glass: "rgba(170, 245, 235, 0.16)", edge: "#5eead4", glow: "20, 184, 166", object: "#99f6e4" },
  futur: { glass: "rgba(190, 180, 255, 0.24)", edge: "#b4adff", glow: "139, 132, 245", object: "#ddd6fe" },
};
const POWER_COLOURS = { large: "#7dd3fc", ciseaux: "#f0abfc", fusee: "#fcd34d" } as const;

type Shard = { x: number; y: number; vx: number; vy: number; spin: number; angle: number; size: number; life: number; colour: string };
type Float = { x: number; y: number; text: string; life: number; colour: string; big: boolean };
type Card = { x: number; y: number; title: string; year: number; futur: boolean; life: number };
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
  const cards: Card[] = [];
  const orbs: Orb[] = [];
  const hit = new Map<string, number>();
  const trails: { x: number; y: number }[][] = [];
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

  // ---- The display cases ------------------------------------------------------------
  function drawCase(b: MurBrick, time: number) {
    const c = COLOURS[b.kind];
    const x = fx(b.x);
    const y = fy(b.y);
    const w = b.w * FIELD_RECT.s;
    const h = b.h * FIELD_RECT.s;
    const plinth = h * 0.26;
    const flashLeft = hit.get(b.id) ?? 0;
    // The light of the object inside, a little stronger just after a hit.
    glow(x + w / 2, y + (h - plinth) / 2, w * 0.75, c.glow, 0.22 + flashLeft * 0.5);
    // The plinth, with the year engraved on it.
    ctx.fillStyle = "#1a1f38";
    round(x, y + h - plinth, w, plinth, 4);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.08)";
    ctx.fillRect(x, y + h - plinth, w, 2);
    const info = exhibits.get(b.id);
    if (info) text(String(info.year), x + w / 2, y + h - plinth / 2 + 1, Math.min(15, plinth * 0.62), "rgba(230, 232, 255, 0.82)", 600);
    // The glass box.
    const body = h - plinth - 2;
    const g = ctx.createLinearGradient(x, y, x, y + body);
    g.addColorStop(0, c.glass.replace(/[\d.]+\)$/, "0.34)"));
    g.addColorStop(1, c.glass);
    ctx.fillStyle = g;
    round(x + 3, y, w - 6, body, 5);
    ctx.fill();
    ctx.strokeStyle = c.edge;
    ctx.globalAlpha = 0.75 + flashLeft * 0.25;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.globalAlpha = 1;
    // The object inside: an orb for a real success, a turning crystal for an imagined souvenir.
    const ox = x + w / 2;
    const oy = y + body * 0.55;
    const r = Math.min(w, body) * 0.2;
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    ctx.fillRect(ox - r * 0.9, y + body - 6, r * 1.8, 4);
    if (b.kind === "reel") {
      const orb = ctx.createRadialGradient(ox - r * 0.3, oy - r * 0.3, 1, ox, oy, r);
      orb.addColorStop(0, "#ffffff");
      orb.addColorStop(0.4, c.object);
      orb.addColorStop(1, `rgba(${c.glow}, 0.9)`);
      ctx.fillStyle = orb;
      ctx.beginPath();
      ctx.arc(ox, oy, r, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const turn = Math.sin(time * 1.6 + seeded(b.id, 1) * 6) * 0.45 + 0.55;
      ctx.fillStyle = c.object;
      ctx.beginPath();
      ctx.moveTo(ox, oy - r * 1.2);
      ctx.lineTo(ox + r * turn, oy);
      ctx.lineTo(ox, oy + r * 1.2);
      ctx.lineTo(ox - r * turn, oy);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.55)";
      ctx.beginPath();
      ctx.moveTo(ox, oy - r * 1.2);
      ctx.lineTo(ox + r * turn * 0.4, oy);
      ctx.lineTo(ox, oy + r * 0.3);
      ctx.closePath();
      ctx.fill();
    }
    // The shine of the glass.
    ctx.strokeStyle = "rgba(255,255,255,0.28)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 10, y + body - 8);
    ctx.lineTo(x + w * 0.42, y + 6);
    ctx.stroke();
    // Cracks: more of them after each hit, always in the same places for the same case.
    const damage = (b.max - b.left) / b.max;
    if (damage > 0) {
      ctx.strokeStyle = "rgba(255,255,255,0.78)";
      ctx.lineWidth = 1.4;
      const cx = x + w * (0.3 + seeded(b.id, 2) * 0.4);
      const cy = y + body * (0.3 + seeded(b.id, 3) * 0.4);
      const lines = Math.round(3 + damage * 6);
      for (let i = 0; i < lines; i += 1) {
        const a = seeded(b.id, 10 + i) * Math.PI * 2;
        const len = (0.3 + seeded(b.id, 30 + i) * 0.7) * Math.min(w, body) * (0.45 + damage * 0.5);
        const bend = (seeded(b.id, 50 + i) - 0.5) * 0.8;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a + bend) * len * 0.5, cy + Math.sin(a + bend) * len * 0.5);
        ctx.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len);
        ctx.stroke();
      }
    }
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

  // ---- The bands on each side ---------------------------------------------------------
  function bands(game: Game, view: View) {
    const room = game.levels[game.level];
    text("SALLE", 100, 70, 15, "rgba(200, 205, 255, 0.7)", 700);
    text(`${game.level + 1} / ${game.levels.length}`, 100, 102, 34, "#ffffff", 800);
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
    if (game.mur.net) text("Fusée prête", 100, 440, 15, POWER_COLOURS.fusee, 700);
    if (game.mur.wide > 0) text(`Vue large ${Math.ceil(game.mur.wide)}${NB}s`, 100, 466, 15, POWER_COLOURS.large, 700);

    text("SCORE", 1180, 70, 15, "rgba(200, 205, 255, 0.7)", 700);
    text(String(game.mur.score), 1180, 104, 36, "#ffffff", 800);
    text("RECORD", 1180, 160, 15, "rgba(200, 205, 255, 0.7)", 700);
    text(String(Math.max(view.best, game.mur.score)), 1180, 188, 24, "rgba(255,255,255,0.85)", 700);
    if (game.chain >= 2 && game.screen === "jeu") {
      const times = Math.min(game.chain, 5);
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
      text(`SALLE ${game.level + 1} / ${game.levels.length}`, 640, 270 - (1 - k) * 30, 22, "#fcd34d", 800);
      text(game.levels[game.level].name, 640, 330, 46, "#ffffff", 800);
      text(`${game.mur.bricks.length} vitrines à ouvrir`, 640, 392, 22, "rgba(230, 232, 255, 0.85)", 500);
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
      title(110, 44, time);
      text(won ? `Le musée est revenu${NB}!` : "Le mur tient bon… pour cette fois.", 640, 170, 30, won ? "#5eead4" : "#ffb27a", 800);
      const rows: [string, string][] = [
        ["Score", String(game.mur.score)],
        ["Record", String(Math.max(view.best, game.mur.score))],
        ["Vitrines ouvertes", `${game.opened} / ${game.total}`],
        ["Salles libérées", `${freed(game).length} / ${game.levels.length}`],
        ["Meilleur combo", game.bestChain >= 2 ? `×${Math.min(game.bestChain, 5)}` : "—"],
      ];
      rows.forEach(([label, value], i) => {
        const y = 240 + i * 52;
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
    feed(events, game) {
      for (const e of events) {
        if (e.type === "touche") hit.set(e.id, 1);
        if (e.type === "casse") {
          const b = game.mur.bricks.find((brick) => brick.id === e.id);
          const info = exhibits.get(e.id);
          if (!b) continue;
          burst(b);
          floats.push({ x: fx(b.x + b.w / 2), y: fy(b.y), text: "+50", life: 1, colour: "#ffffff", big: false });
          if (info) cards.splice(0, cards.length, { x: fx(b.x + b.w / 2), y: fy(b.y + b.h), title: info.title, year: info.year, futur: info.kind === "futur", life: 1.7 });
          shake = Math.max(shake, 4);
        }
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
        if (game.screen === "salle") trails.length = 0;
        lastScreen = game.screen;
      }
      awake += dt;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);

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
      if (game.mur.net) {
        ctx.fillStyle = POWER_COLOURS.fusee;
        ctx.fillRect(left, bottom - 6, right - left, 3);
      }

      // The memories set free rise from their open case and fade.
      for (let i = orbs.length - 1; i >= 0; i -= 1) {
        const o = orbs[i];
        o.life -= dt;
        o.y -= dt * 60;
        if (o.life <= 0) orbs.splice(i, 1);
        else glow(o.x, o.y, 60, o.glow, 0.5 * (o.life / 1.4));
      }
      for (const b of game.mur.bricks) if (b.alive) drawCase(b, time);
      for (const [id, v] of hit) {
        const next = v - dt * 4;
        if (next <= 0) hit.delete(id);
        else hit.set(id, next);
      }

      // Between rooms and on the results, the ball and the bonuses are gone from the field.
      const inPlay = game.screen !== "salle-finie" && game.screen !== "resultats";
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

      // The paddle, and the ball(s) with their trail.
      const p = game.mur.paddle;
      const px = fx(p.x);
      const py = fy(p.y);
      const pw = p.w * FIELD_RECT.s;
      const ph = p.h * FIELD_RECT.s;
      glow(px + pw / 2, py + ph / 2, pw * 0.7, "245, 158, 11", 0.25);
      const pg = ctx.createLinearGradient(0, py, 0, py + ph);
      pg.addColorStop(0, "#fde68a");
      pg.addColorStop(1, "#f59e0b");
      ctx.fillStyle = pg;
      round(px, py, pw, ph, ph / 2);
      ctx.fill();
      (inPlay ? game.mur.balls : []).forEach((ball, i) => {
        const bx = fx(ball.x);
        const by = fy(ball.y);
        const trail = (trails[i] ??= []);
        if (!reducedMotion && game.screen === "jeu" && !game.paused && game.mur.phase === "jeu") {
          trail.push({ x: bx, y: by });
          if (trail.length > 12) trail.shift();
        } else trail.length = 0;
        trail.forEach((pt, k) => {
          ctx.fillStyle = `rgba(255, 236, 200, ${(k / trail.length) * 0.35})`;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, ball.r * FIELD_RECT.s * (0.4 + (k / trail.length) * 0.5), 0, Math.PI * 2);
          ctx.fill();
        });
        glow(bx, by, 34, "255, 244, 224", 0.55);
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(bx, by, ball.r * FIELD_RECT.s, 0, Math.PI * 2);
        ctx.fill();
      });
      trails.length = Math.min(trails.length, game.mur.balls.length);

      // Shards of glass, points, and the card of the memory just found.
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
      for (let i = cards.length - 1; i >= 0; i -= 1) {
        const c = cards[i];
        c.life -= dt;
        if (c.life <= 0) {
          cards.splice(i, 1);
          continue;
        }
        const k = Math.min(1, (1.7 - c.life) / 0.2, c.life / 0.3);
        ctx.globalAlpha = k;
        // As wide as its longer line: the title (cut if very long), or the line under it.
        const under = c.futur ? `${c.year} · Souvenir du futur — imaginé` : `Retrouvé · ${c.year}`;
        ctx.font = `600 18px ${FONT}`;
        const underW = ctx.measureText(under).width;
        ctx.font = `700 23px ${FONT}`;
        const name = fit(c.title, 420);
        const w2 = Math.max(ctx.measureText(name).width, underW) + 44;
        const h = c.futur ? 82 : 62;
        const x = Math.min(Math.max(c.x - w2 / 2, left + 6), right - w2 - 6);
        const y = Math.min(c.y + 14 + (1 - k) * 12, bottom - 150);
        ctx.fillStyle = "rgba(10, 12, 30, 0.88)";
        round(x, y, w2, h, 12);
        ctx.fill();
        ctx.strokeStyle = c.futur ? COLOURS.futur.edge : COLOURS.reel.edge;
        ctx.lineWidth = 2.5;
        ctx.stroke();
        text(name, x + w2 / 2, y + 23, 23, "#ffffff", 700);
        text(under, x + w2 / 2, y + (c.futur ? 54 : 46), 18, c.futur ? "#ddd6fe" : "#99f6e4", 600);
        ctx.globalAlpha = 1;
      }
      if (game.screen === "jeu" && game.mur.phase === "pret" && !game.paused) {
        blink(view.touch ? "Touchez « Lancer »" : "Espace pour lancer la balle", bottom - 90, time);
      }
      ctx.restore();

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
