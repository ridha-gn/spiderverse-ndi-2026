// How fast the visitor moves, and the slide, as plain numbers: when a slide
// may start, how friction slows it down, when it ends. No 3D and no browser
// here, so the rules can be tested on their own (motion.test.ts).

export const WALK = 2.8; // metres per second: an unhurried museum walk
export const SPRINT = 5.6;

export const SLIDE = {
  /** You must already be running: a walk (2.8 m/s) cannot start a slide. */
  minSpeed: 4.3,
  /** The push at the start, and the speed it can never exceed. */
  boost: 1.2,
  top: 7,
  /** Friction: a part proportional to the speed, and a constant part. */
  drag: 0.9,
  friction: 1,
  /** The slide ends below this speed, or after this long, whichever comes first. */
  endSpeed: 2.4,
  maxSeconds: 1.2,
  /** Seconds before another slide may start. */
  cooldown: 0.4,
  /** How far the eyes come down, in metres. */
  drop: 0.62,
};

/** `reach` stretches a slide (1 = the usual one): less friction, a longer time limit (snacks, room-life.ts). */
export type Slide = { on: boolean; x: number; z: number; speed: number; time: number; blocked: number; cooldown: number; reach: number };

export const newSlide = (): Slide => ({ on: false, x: 0, z: 0, speed: 0, time: 0, blocked: 0, cooldown: 0, reach: 1 });

/**
 * Starts a slide in the direction the visitor is already moving (forwards, sideways or backwards).
 * Returns false, and changes nothing, when they are too slow or have just slid. `reach` (1 or more) makes it
 * go further: the friction is divided by it and the time limit multiplied by it.
 */
export function startSlide(slide: Slide, velocityX: number, velocityZ: number, reach = 1): boolean {
  const speed = Math.hypot(velocityX, velocityZ);
  if (slide.on || slide.cooldown > 0 || speed < SLIDE.minSpeed) return false;
  slide.on = true;
  slide.x = velocityX / speed;
  slide.z = velocityZ / speed;
  slide.speed = Math.min(SLIDE.top, speed * SLIDE.boost);
  slide.time = 0;
  slide.blocked = 0;
  slide.reach = Math.max(1, reach);
  return true;
}

/**
 * Advances the slide by `dt` seconds. `progress` is the share of the intended distance that was really
 * covered during this step (1 = free, 0 = against a wall or a display case).
 */
export function stepSlide(slide: Slide, dt: number, progress: number): "idle" | "sliding" | "ended" | "blocked" {
  if (!slide.on) {
    slide.cooldown = Math.max(0, slide.cooldown - dt);
    return "idle";
  }
  slide.time += dt;
  slide.speed = slide.speed * Math.exp((-SLIDE.drag / slide.reach) * dt) - (SLIDE.friction / slide.reach) * dt;
  slide.blocked = progress < 0.35 ? slide.blocked + dt : 0;
  const blocked = slide.blocked > 0.08;
  if (!blocked && slide.speed > SLIDE.endSpeed && slide.time < SLIDE.maxSeconds * slide.reach) return "sliding";
  slide.on = false;
  slide.cooldown = SLIDE.cooldown;
  slide.speed = Math.max(0, slide.speed);
  return blocked ? "blocked" : "ended";
}

/** Ends a slide at once (the visitor jumps out of it); the usual pause before the next one applies. */
export function stopSlide(slide: Slide): void {
  if (!slide.on) return;
  slide.on = false;
  slide.cooldown = SLIDE.cooldown;
}

// ---- Height: steps, jumping, falling, landing -------------------------------
// The visitor's feet follow the floor. A rise no taller than a step is climbed
// without thinking; anything taller is a wall. A drop taller than a step is a fall.
// A jump is the same fall, started upwards.

/** The tallest rise (or drop) the visitor walks over as if it were a step, in metres. */
export const STEP_UP = 0.3;
/** Stronger than on Earth, as in most first-person games: falls feel crisp instead of floaty. */
export const GRAVITY = 20;

export const JUMP = {
  /** Take-off speed: with this gravity the feet rise 55 cm and are back in under half a second. */
  speed: 4.7,
  /** A press this long before touching the ground still counts: the jump starts on landing. */
  buffer: 0.12,
  /** How much the visitor can still steer in the air, compared with on the ground. */
  airControl: 0.25,
};
/** From the feet to the top of the head, in metres: what must fit under a ceiling. */
export const HEAD = 1.85;

export type Body = { y: number; vy: number; grounded: boolean };

export const newBody = (y = 0): Body => ({ y, vy: 0, grounded: true });

/** May the visitor move onto ground of this height from where their feet are? */
export const canStepOnto = (body: Body, ground: number) => ground - body.y <= STEP_UP;

/**
 * Starts a jump. Only from the ground: returns false, and changes nothing, in the air
 * (so there is no second jump before landing).
 */
export function jump(body: Body): boolean {
  if (!body.grounded) return false;
  body.grounded = false;
  body.vy = JUMP.speed;
  return true;
}

/**
 * Advances the feet by `dt` seconds over ground of the given height, under a ceiling if there is one.
 * Returns the speed of the landing (m/s) on the step where a fall ends, and 0 the rest of the time.
 */
export function stepBody(body: Body, ground: number, dt: number, ceiling = Infinity): number {
  if (body.grounded) {
    if (Math.abs(ground - body.y) <= STEP_UP) {
      body.y = ground;
      body.vy = 0;
      return 0;
    }
    if (ground > body.y) return 0; // a wall: the engine has already refused the move
    body.grounded = false; // the floor is gone: fall
  }
  body.vy -= GRAVITY * dt;
  body.y += body.vy * dt;
  if (body.vy > 0 && body.y + HEAD > ceiling) {
    // The head meets the ceiling: the rise stops there, the fall begins.
    body.y = Math.max(ground, ceiling - HEAD);
    body.vy = 0;
  }
  if (body.y > ground) return 0;
  const impact = -body.vy;
  body.y = ground;
  body.vy = 0;
  body.grounded = true;
  return Math.max(0, impact);
}
