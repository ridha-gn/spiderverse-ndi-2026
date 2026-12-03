// The hidden « Casse-site » mode: the page being read becomes the wall. Its titles, paragraphs, links
// and pictures are the bricks; the ball knocks them off the page; then the museum rebuilds itself.
// Nothing is removed from the page: each element is only moved and faded with an inline style, and
// its original style is put back at the end. Loaded only when the mode starts (CasseSite.tsx).

import { advance, type Ball, type Target } from "./physics";
import { playSound } from "./sound";

const SELECTOR = [
  "header a", "header svg",
  "main h1", "main h2", "main h3", "main p", "main li", "main dt", "main dd", "main img", "main svg",
  "main a", "main button", "main summary", "main label", "main th", "main td", "main canvas",
  "footer a", "footer span",
].join(", ");
const MAX_BRICKS = 90;
const BAR = 56;
const LIVES = 3;

export type Box = { top: number; left: number; right: number; bottom: number; width: number; height: number };

/** Keeps only the innermost items: a link inside a paragraph is a brick, the paragraph around it is not. */
export function keepLeaves<T>(items: readonly T[], contains: (outer: T, inner: T) => boolean): T[] {
  return items.filter((a) => !items.some((b) => b !== a && contains(a, b)));
}

/** A brick must be big enough to hit, on screen, under the bar and above the paddle's zone. */
export function playable(box: Box, vw: number, vh: number): boolean {
  return box.width >= 12 && box.height >= 10 && box.bottom > BAR + 4 && box.top < vh - 110 && box.right > 0 && box.left < vw;
}

/** The part of a box that is on screen, as a brick. */
export function clipped(box: Box, vw: number, vh: number): { x: number; y: number; w: number; h: number } {
  const x = Math.max(0, box.left);
  const y = Math.max(BAR, box.top);
  return { x, y, w: Math.min(vw, box.right) - x, h: Math.min(vh - 110, box.bottom) - y };
}

type Brick = Target & { el: HTMLElement | SVGElement; style: string | null; inline: boolean };

let running = false;

export function startPageSmash(options: { sound: boolean; slow: boolean; reduced: boolean }): Promise<void> {
  if (running) return Promise.resolve();
  running = true;
  return new Promise((resolve) => {
    const root = document.documentElement;
    const sound = (name: Parameters<typeof playSound>[0]) => options.sound && playSound(name);
    let vw = window.innerWidth;
    let vh = window.innerHeight;

    const found = Array.from(document.querySelectorAll<HTMLElement | SVGElement>(SELECTOR)).filter((el) => {
      const style = getComputedStyle(el);
      return style.visibility !== "hidden" && style.display !== "none" && playable(el.getBoundingClientRect(), vw, vh);
    });
    const bricks: Brick[] = keepLeaves(found, (a, b) => a.contains(b))
      .slice(0, MAX_BRICKS)
      .map((el) => ({
        ...clipped(el.getBoundingClientRect(), vw, vh),
        alive: true,
        el,
        style: el.getAttribute("style"),
        inline: getComputedStyle(el).display === "inline",
      }));

    // ---- The overlay: a bar with the way out, the canvas, a live message for screen readers ----
    const before = document.activeElement as HTMLElement | null;
    const overflow = root.style.overflow;
    root.style.overflow = "hidden";
    root.dataset.casseSite = "on";

    const overlay = document.createElement("div");
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", "Mode Casse-site");
    overlay.className = "fixed inset-0 z-[2147483000] touch-none select-none outline-none";
    overlay.innerHTML = `
      <canvas class="absolute inset-0 h-full w-full"></canvas>
      <div class="absolute inset-x-0 top-0 flex h-14 items-center justify-between gap-3 bg-night px-4 text-white shadow-lg">
        <p class="text-sm sm:text-base"><strong>Mode Casse-site</strong><span class="hidden sm:inline"> · cassez la page&#8239;! Souris, doigt ou ← →, Espace pour lancer, Échap pour arrêter</span></p>
        <p data-live role="status" class="sr-only"></p>
        <button type="button" data-stop class="min-h-11 shrink-0 rounded-xl bg-warning px-4 font-bold text-ink hover:bg-white">Reconstruire le musée</button>
      </div>
      <p data-banner class="pointer-events-none absolute inset-x-0 bottom-24 mx-auto w-fit rounded-xl bg-night/90 px-4 py-2 text-center font-semibold text-white">Espace, clic ou toucher&#8239;: lancer la balle</p>`;
    document.body.appendChild(overlay);
    const canvas = overlay.querySelector("canvas")!;
    const ctx = canvas.getContext("2d")!;
    const live = overlay.querySelector<HTMLElement>("[data-live]")!;
    const banner = overlay.querySelector<HTMLElement>("[data-banner]")!;
    const stopButton = overlay.querySelector<HTMLButtonElement>("[data-stop]")!;
    // Focus on the dialog itself, so Space throws the ball instead of pressing the button.
    overlay.tabIndex = -1;
    overlay.style.outline = "none";
    overlay.focus();

    const say = (text: string, show = false) => {
      live.textContent = text;
      banner.textContent = text;
      banner.hidden = !show;
    };

    // ---- The game: the same physics as the wall, in screen pixels ----
    const paddle = { x: 0, y: 0, w: Math.min(170, Math.max(90, vw * 0.22)), h: 12 };
    const speed = Math.min(620, Math.max(300, vh * (options.slow ? 0.55 : 0.8)));
    let ball: Ball = { x: 0, y: 0, vx: 0, vy: 0, r: 9 };
    let phase: "pret" | "jeu" | "fin" = "pret";
    let lives = LIVES;
    const keys = { left: false, right: false };
    let aim: number | null = null;

    const layout = () => {
      vw = window.innerWidth;
      vh = window.innerHeight;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(vw * dpr);
      canvas.height = Math.round(vh * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      paddle.y = vh - 48;
      paddle.x = Math.min(Math.max(paddle.x, 0), vw - paddle.w);
      for (const b of bricks) if (b.alive) Object.assign(b, clipped(b.el.getBoundingClientRect(), vw, vh));
    };
    paddle.x = (vw - paddle.w) / 2;
    layout();
    const rest = () => {
      ball = { x: paddle.x + paddle.w / 2, y: paddle.y - 9, vx: 0, vy: 0, r: 9 };
      phase = "pret";
    };
    rest();

    const smash = (b: Brick, i: number) => {
      b.alive = false;
      const el = b.el as HTMLElement;
      if (options.reduced) {
        el.style.opacity = "0";
      } else {
        const dx = ((i * 53) % 80) - 40;
        const turn = ((i * 29) % 50) - 25;
        el.style.transition = "transform 700ms cubic-bezier(.5,0,.9,.6), opacity 700ms ease-in";
        if (!b.inline) el.style.transform = `translate(${dx}px, ${Math.round(vh * 0.6)}px) rotate(${turn}deg)`;
        el.style.opacity = "0";
      }
      sound("touche");
    };

    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 1 / 30);
      last = now;
      const move = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      const centre = aim ?? paddle.x + paddle.w / 2 + move * 800 * dt;
      paddle.x = Math.min(vw - paddle.w, Math.max(0, centre - paddle.w / 2));
      if (phase === "pret") {
        ball.x = paddle.x + paddle.w / 2;
        ball.y = paddle.y - ball.r;
      } else if (phase === "jeu") {
        const moved = advance(ball, dt, { w: vw, h: vh, top: BAR, paddle, targets: bricks }, (i) => smash(bricks[i], i));
        if (moved.paddle) sound("raquette");
        if (bricks.every((b) => !b.alive)) {
          phase = "fin";
          sound("gagne");
          say("Vous avez cassé le site ! Le musée se reconstruit…", true);
          window.setTimeout(rebuild, 1800);
        } else if (moved.lost) {
          lives -= 1;
          sound("perdue");
          if (lives <= 0) {
            phase = "fin";
            say("Le site a tenu bon. Le musée se reconstruit…", true);
            window.setTimeout(rebuild, 1800);
          } else {
            rest();
            say(`Balle perdue. Encore ${lives} balle${lives > 1 ? "s" : ""}. Espace, clic ou toucher pour relancer.`, true);
          }
        }
      }
      draw();
      frame = requestAnimationFrame(tick);
    };

    const draw = () => {
      ctx.clearRect(0, 0, vw, vh);
      ctx.save();
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = "rgba(79, 70, 229, 0.75)";
      for (const b of bricks) if (b.alive) ctx.strokeRect(b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1);
      ctx.setLineDash([]);
      ctx.fillStyle = "#f59e0b";
      ctx.beginPath();
      ctx.roundRect(paddle.x, paddle.y, paddle.w, paddle.h, 6);
      ctx.fill();
      ctx.fillStyle = "#14172b";
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.r + 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#f59e0b";
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const throwBall = () => {
      if (phase !== "pret") return;
      const angle = (-20 * Math.PI) / 180;
      ball.vx = -speed * Math.sin(angle);
      ball.vy = -speed * Math.cos(angle);
      phase = "jeu";
      banner.hidden = true;
      sound("page");
    };

    // ---- Controls ----
    const onKeyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      // Enter on « Reconstruire le musée » must still press it.
      if (key === "enter" && document.activeElement === stopButton) return;
      if (key === "escape") {
        rebuild();
      } else if (key === "arrowleft" || key === "q" || key === "a") {
        keys.left = true;
        aim = null;
      } else if (key === "arrowright" || key === "d") {
        keys.right = true;
        aim = null;
      } else if (key === " " || key === "arrowup" || key === "enter") {
        throwBall();
      } else if (key === "tab") {
        stopButton.focus();
      } else {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
    };
    const onKeyUp = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if (key === "arrowleft" || key === "q" || key === "a") keys.left = false;
      if (key === "arrowright" || key === "d") keys.right = false;
    };
    const onPointerMove = (event: PointerEvent) => (aim = event.clientX);
    const onPointerDown = (event: PointerEvent) => {
      aim = event.clientX;
      throwBall();
    };
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("keyup", onKeyUp, true);
    window.addEventListener("resize", layout);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerdown", onPointerDown);
    stopButton.addEventListener("click", () => rebuild());

    // ---- The end: every element comes back to its place, then the page is exactly as before ----
    let rebuilding = false;
    function rebuild() {
      if (rebuilding) return;
      rebuilding = true;
      phase = "fin";
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("keyup", onKeyUp, true);
      window.removeEventListener("resize", layout);
      say("Le musée se reconstruit…", true);
      const restore = (b: Brick) => (b.style === null ? b.el.removeAttribute("style") : b.el.setAttribute("style", b.style));
      const finish = () => {
        bricks.forEach(restore);
        overlay.remove();
        root.style.overflow = overflow;
        delete root.dataset.casseSite;
        before?.focus?.();
        running = false;
        resolve();
      };
      if (options.reduced) return finish();
      const broken = bricks.filter((b) => !b.alive);
      broken.forEach((b, i) =>
        window.setTimeout(() => {
          const el = b.el as HTMLElement;
          el.style.transition = "transform 500ms ease-out, opacity 500ms ease-out";
          el.style.transform = "none";
          el.style.opacity = "1";
        }, Math.min(i * 30, 900)),
      );
      window.setTimeout(finish, Math.min(broken.length * 30, 900) + 650);
    }

    say("Espace, clic ou toucher : lancer la balle", true);
    frame = requestAnimationFrame(tick);
  });
}
