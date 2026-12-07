// « Le Mur à deux »: one match as one PC lives it. Each frame it reads the partner's latest post, merges it with
// its own facts, moves this player's paddle, judges this paddle alone (claims), records what this player's balls
// hit, declares the balls it owns lost when nobody saved them, launches balls when they are due, and publishes
// its own post. Everything shown comes from the merged facts and the predicted balls, so two PCs that heard the
// same posts show the same match. A watcher (a third visitor in the room) only reads.
//
// No drawing, no three.js, no network: the page gives it a `DuoLink` (the shared visit's presence loop).

import type { Rect } from "../../../(app)/mur/_lib/physics";
import { BALL_R, FIELD, MAX_BALLS, PADDLE_H, PADDLE_SPEED, PADDLE_Y, POWERS, type Input, type Kind, type Power } from "../../../(app)/mur/_lib/wall";
import { seatColour } from "../visite";
import { afterHit, claimAt, duoLayout, duoTargets, mightReach, predict, shouldDeclareLost, type PaddleSeen } from "./duo-balls";
import { bossAt, catchable, effaceurStart, erasersAt, fogsAt, itemsAt, paddleWidth, type BrokenAt, type Item } from "./duo-items";
import { DUO, figures, mergeBalls, mergeFacts, tally, trimFacts, type DuoHeader, type DuoPhase, type DuoPost, type DuoWall, type Fact, type Seat, type Tally, type Trajectory } from "./duo-rules";

/** What the match needs from the shared visit. Times are the server's (ms). */
export type DuoLink = {
  me: Seat;
  name(seat: Seat): string;
  now(): number;
  /** When this PC last got an answer from the server (server ms): a PC cut off cannot judge its partner. */
  reached(): number;
  /** That visitor's latest post and when they sent it; null when they are not in the visit or sent no game. */
  heard(seat: Seat): { post: DuoPost | null; at: number } | null;
  /** This player's post, sent with the next presence update (null: none). */
  publish(post: DuoPost | null): void;
  /** Send now: something happened that the partner must hear quickly (a save, a hit, a loss). */
  urgent(): void;
};

export type DuoRole = "host" | "guest" | "watch";
export type DuoScreen = "invite" | "attente" | "compte" | "jeu" | "pause" | "resultats" | "fini";

export type DuoEvent =
  | { type: "casse"; id: string; note: number }
  | { type: "rangee"; room: string }
  | { type: "combo"; n: number }
  | { type: "duo-combo" }
  | { type: "raquette" }
  | { type: "souvenir"; id: string }
  | { type: "bonus"; power: Power }
  | { type: "balle-perdue"; lives: number }
  | { type: "effaceur-arrive" }
  | { type: "effaceur-touche"; hp: number }
  | { type: "gagne" }
  | { type: "perdu" }
  | { type: "compte"; n: number }
  | { type: "partenaire-silence" }
  | { type: "partenaire-retour" }
  | { type: "partenaire-parti" }
  | { type: "sans-vous" }
  | { type: "invitation-acceptee" }
  | { type: "invitation-refusee" }
  | { type: "invitation-expiree" };

export type DuoView = {
  screen: DuoScreen;
  role: DuoRole;
  /** Seconds before the balls leave (during « compte »). */
  countdown: number | null;
  paddles: { seat: Seat; x: number; w: number; y: number; h: number; name: string; colour: string; me: boolean; greyed: boolean }[];
  balls: { id: string; x: number; y: number; r: number; owner: Seat }[];
  bricks: (Rect & { id: string; room: string; kind: Kind; year: number; left: number; max: number; fog: boolean })[];
  items: Item[];
  boss: (Rect & { hp: number; max: number }) | null;
  tally: Tally;
  partner: { seat: Seat; name: string; quiet: boolean; gone: boolean } | null;
  pausedBy: string | null;
  /** The match went on without this PC (it was silent too long). */
  droppedMe: boolean;
};

/** A new match: the inviter's seat, the friend's, and whether the inviter plays slowly. */
/** The walls of a match, built once per pace. */
export function wallsFrom(build: (slow: boolean) => DuoWall): (slow: boolean) => DuoWall {
  const kept = new Map<boolean, DuoWall>();
  return (slow) => {
    let wall = kept.get(slow);
    if (!wall) kept.set(slow, (wall = build(slow)));
    return wall;
  };
}

/** What a friend who declines sends back: the invitation, refused (the page clears it a few seconds later). */
export function refusal(invite: DuoPost): DuoPost {
  return { v: 1, header: invite.header, phase: "refuse", paddle: { x: FIELD.w / 2, w: 0 }, balls: [], facts: [], pauses: [], slow: false };
}

export function newHeader(host: Seat, guest: Seat, slow: boolean): DuoHeader {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return { match: Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join(""), host, guest, slow, startAt: 0 };
}

/** A trajectory as sent: to the hundredth (the receiving PC predicts from these, the owner re-sends at each bounce). */
const roundBall = (b: Trajectory): Trajectory => {
  const r = (v: number) => Math.round(v * 100) / 100;
  return { ...b, t: r(b.t), x: r(b.x), y: r(b.y), vx: r(b.vx), vy: r(b.vy), contact: r(b.contact) };
};

const LAUNCH_ANGLE = (20 * Math.PI) / 180;
/** How far a ball's drawn place may lag behind a correction before it jumps (field units). */
const SNAP = 80;

export class DuoMatch {
  readonly role: DuoRole;
  header: DuoHeader;
  private readonly link: DuoLink;
  /** The wall for a pace (normal or slow): the pace is settled only when the friend accepts. */
  private readonly walls: (slow: boolean) => DuoWall;
  private readonly layout: Map<string, Rect>;
  private readonly still: boolean;
  private readonly slowMine: boolean;
  private readonly createdAt: number;
  private phase: DuoPhase;
  private answered = false;
  private ended: DuoScreen | null = null;
  private facts: Fact[] = [];
  private balls = new Map<string, Trajectory>();
  private pauses: [number, number | null][] = [];
  private paddleX = FIELD.w / 2;
  private readonly base: number;
  private rallies = new Map<string, number>();
  private checked = new Set<string>();
  private prevNow = -Infinity;
  private last: Tally | null = null;
  private bossOn = false;
  private quiet = false;
  private dropped = false;
  /** The partner's last posts when they were dropped: their hits, balls and pauses still count (pauses closed). */
  private frozen: DuoPost[] = [];
  /** Where the partners' paddles are drawn: they glide between two posts. */
  private glide = new Map<Seat, number>();
  private frameDt = 0;
  private droppedMe = false;
  private shown = new Map<string, { x: number; y: number }>();
  private lastCount: number | null = null;
  private urgent = false;
  private view_: DuoView;

  constructor(link: DuoLink, walls: (slow: boolean) => DuoWall, header: DuoHeader, role: DuoRole, options: { still: boolean; slow: boolean }) {
    this.link = link;
    this.walls = walls;
    this.layout = duoLayout(walls(false));
    this.header = header;
    this.role = role;
    this.still = options.still;
    this.slowMine = options.slow;
    this.base = header.slow ? 150 : 120;
    this.createdAt = link.now();
    this.phase = role === "host" ? "invite" : "accept";
    this.view_ = this.compose(tally([], this.wall, header), -Infinity, null, []);
    if (role === "host") this.publish();
  }

  private get wall(): DuoWall {
    return this.walls(this.header.slow);
  }

  /** The partner (for a player) or the two players (for a watcher). */
  private others(): Seat[] {
    const { host, guest } = this.header;
    if (this.role === "watch") return [host, guest];
    return [this.role === "host" ? guest : host];
  }

  private partnerSeat(): Seat {
    return this.role === "host" ? this.header.guest : this.header.host;
  }

  /** A post of this match from `seat`, if any. */
  private postOf(seat: Seat): { post: DuoPost; at: number } | null {
    const heard = this.link.heard(seat);
    if (!heard?.post || heard.post.header.match !== this.header.match) return null;
    return { post: heard.post, at: heard.at };
  }

  /** Paused time (server ms) between the start and `server`: the union of every player's pauses. */
  private pausedMs(server: number, posts: DuoPost[]): number {
    const spans = [...this.pauses, ...posts.flatMap((p) => p.pauses)]
      .map(([a, b]) => [Math.max(a, this.header.startAt), Math.min(b ?? server, server)] as const)
      .filter(([a, b]) => b > a)
      .sort((x, y) => x[0] - y[0]);
    let total = 0;
    let end = -Infinity;
    for (const [a, b] of spans) {
      if (b <= end) continue;
      total += b - Math.max(a, end);
      end = b;
    }
    return total;
  }

  /** Space, a click, a tap: the invited friend accepts. */
  press(): DuoEvent[] {
    if (this.role === "guest" && !this.answered) return this.answer(true);
    return [];
  }

  /** The invited friend's answer. */
  answer(accept: boolean): DuoEvent[] {
    if (this.role !== "guest" || this.answered) return [];
    this.answered = true;
    this.phase = accept ? "accept" : "refuse";
    if (!accept) this.ended = "fini";
    this.publish();
    this.link.urgent();
    return [];
  }

  /** Pauses (or resumes) the match for both players. */
  setPaused(paused: boolean): void {
    if (this.role === "watch" || this.phase !== "play") return;
    const open = this.pauses.find((p) => p[1] === null);
    const now = this.link.now();
    if (paused && !open) this.pauses.push([now, null]);
    if (!paused && open) open[1] = now;
    this.publish();
    this.link.urgent();
  }

  paused(): boolean {
    return this.pauses.some((p) => p[1] === null);
  }

  /** This player leaves the match: the partner plays on alone. */
  leave(): void {
    if (this.role === "watch") return;
    this.phase = "leave";
    this.ended = "fini";
    this.publish();
    this.link.urgent();
  }

  over(): boolean {
    return this.ended !== null;
  }

  view(): DuoView {
    return this.view_;
  }

  /** One frame. `input`: this player's keys or pointer (ignored for a watcher). */
  step(dt: number, input: Input): DuoEvent[] {
    const events: DuoEvent[] = [];
    const server = this.link.now();
    const mine = this.role !== "watch";
    const others = this.others().map((s) => ({ seat: s, heard: this.postOf(s) }));

    // Before the match: the invitation and its answer.
    if (this.ended === null && this.header.startAt === 0) this.beforeStart(server, others, events);
    else if (this.role === "watch") {
      const host = others.find((o) => o.seat === this.header.host)?.heard?.post;
      if (host) this.header = host.header;
    }

    const heardPosts = others.map((o) => o.heard?.post).filter((p): p is DuoPost => Boolean(p));
    this.frameDt = dt;
    // A partner who went quiet, came back, or left.
    if (mine && this.header.startAt > 0 && this.ended === null) this.watchPartner(server, others, events);
    // Once the partner is out, their last post stays as it was: what they did still counts, and their balls are
    // this player's to play.
    const posts = this.dropped ? this.frozen : heardPosts;

    const started = this.header.startAt > 0;
    const now = started ? server - this.header.startAt - this.pausedMs(server, posts) : -Infinity;
    const pausedNow = this.paused() || posts.some((p) => p.pauses.some((q) => q[1] === null));

    // This player's paddle (it moves even before the start, to get ready).
    if (mine) this.movePaddle(dt, input, now);

    const merged = mergeFacts(this.facts, posts.flatMap((p) => p.facts));
    const first = tally(merged, this.wall, this.header);
    const broken: BrokenAt[] = first.breaks.map((b) => ({ brick: b.brick, t: b.t, rect: this.layout.get(b.brick) ?? { x: 0, y: 0, w: 0, h: 0 } }));
    const bossFrom = effaceurStart(first, broken);
    const t = tally(merged, this.wall, this.header, bossFrom);
    const balls = mergeBalls([...this.balls.values()], posts.flatMap((p) => p.balls));

    const playing = started && this.ended === null && t.result === "jeu" && now >= 0 && !pausedNow;
    const bossOn = bossFrom !== null && now >= bossFrom && t.bossHp > 0;
    const hits = new Map<string, number[]>();
    for (const f of merged) if (f[0] === "h") hits.set(f[1], [...(hits.get(f[1]) ?? []), f[2]]);
    const fogs = bossFrom !== null && now >= bossFrom ? fogsAt(bossFrom, now, this.header.slow, this.wall.bricks.map((b) => b.id), hits) : new Set<string>();
    const targets = duoTargets(this.wall, this.layout, t.left, fogs);
    const boss = bossOn && bossFrom !== null ? bossAt(bossFrom, now) : null;
    if (boss) targets.push({ ...boss, alive: true });

    if (mine && playing) {
      this.playBalls(t, balls, targets, boss, now, others, events);
      this.catchItems(t, broken, bossFrom, now, balls, targets, events);
      this.launchDue(t, bossFrom, now, merged);
    }
    if (this.prevNow < 0 && now >= 0 && started) this.lastCount = null;
    this.prevNow = now;

    // What changed, for the sounds and the words.
    this.diff(t, bossOn, events);
    if (started && now < 0) {
      const n = Math.ceil(-now / 1000);
      if (n !== this.lastCount && n <= 3) events.push({ type: "compte", n });
      this.lastCount = n;
    }
    if ((t.result === "gagne" || t.result === "perdu") && this.phase === "play") this.phase = "over";

    // The invited friend says nothing before answering; a refusal was sent once and stays sent.
    if (mine && (this.role === "host" || this.answered) && this.phase !== "refuse") this.publish(merged);
    if (this.urgent) {
      this.urgent = false;
      this.link.urgent();
    }
    this.view_ = this.compose(t, now, boss ? { ...boss, hp: t.bossHp, max: figures(this.header.slow).bossHp } : null, [...itemsAt(broken, new Set(t.caught.keys()), now, this.still), ...(bossFrom !== null && boss ? erasersAt(bossFrom, now, this.header.slow, new Set(t.caught.keys())) : [])], balls, targets, others, pausedNow);
    this.last = t;
    return events;
  }

  private beforeStart(server: number, others: { seat: Seat; heard: { post: DuoPost; at: number } | null }[], events: DuoEvent[]): void {
    const other = others[0]?.heard?.post;
    if (this.role === "host") {
      if (other?.phase === "accept") {
        this.header = { ...this.header, slow: this.header.slow || other.slow, startAt: server + DUO.countdown };
        this.phase = "play";
        this.urgent = true;
        events.push({ type: "invitation-acceptee" });
      } else if (other?.phase === "refuse") {
        this.ended = "fini";
        this.phase = "over";
        events.push({ type: "invitation-refusee" });
      } else if (server - this.createdAt > DUO.inviteFor) {
        this.ended = "fini";
        this.phase = "over";
        events.push({ type: "invitation-expiree" });
      }
      return;
    }
    if (other && other.phase === "play" && other.header.startAt > 0 && (this.answered || this.role === "watch")) {
      this.header = other.header;
      if (this.role === "guest") this.phase = "play";
    } else if (other && (other.phase === "over" || other.phase === "leave")) {
      this.ended = "fini";
    } else if (this.role === "guest" && !this.answered && server - this.createdAt > DUO.inviteFor) {
      this.ended = "fini";
      events.push({ type: "invitation-expiree" });
    }
  }

  private watchPartner(server: number, others: { seat: Seat; heard: { post: DuoPost; at: number } | null }[], events: DuoEvent[]): void {
    const heard = others[0]?.heard;
    if (heard?.post.gone === this.link.me) {
      this.droppedMe = true;
      this.ended = "fini";
      events.push({ type: "sans-vous" });
      return;
    }
    if (this.dropped) return;
    if (heard?.post.phase === "leave") {
      this.drop(heard.post, server);
      events.push({ type: "partenaire-parti" });
      return;
    }
    // The partner's silence only counts while this PC itself reaches the server.
    const silent = Math.min(server, this.link.reached()) - (heard?.at ?? this.header.startAt);
    if (silent > DUO.dropAfter) {
      this.drop(heard?.post ?? null, server);
      events.push({ type: "partenaire-parti" });
    } else if (silent > DUO.quiet && !this.quiet) {
      this.quiet = true;
      events.push({ type: "partenaire-silence" });
    } else if (silent <= DUO.quiet && this.quiet) {
      this.quiet = false;
      events.push({ type: "partenaire-retour" });
    }
  }

  /** The partner is out: their last post is kept, an open pause of theirs closed now. */
  private drop(last: DuoPost | null, server: number): void {
    this.dropped = true;
    this.frozen = last ? [{ ...last, pauses: last.pauses.map(([a, b]) => [a, b ?? server] as [number, number]) }] : [];
  }

  private movePaddle(dt: number, input: Input, now: number): void {
    const w = this.width(this.link.me, now);
    let x = input.aim !== null ? input.aim : this.paddleX + input.move * PADDLE_SPEED * dt;
    x = Math.min(FIELD.w - w / 2, Math.max(w / 2, x));
    this.paddleX = x;
  }

  private width(seat: Seat, now: number): number {
    return this.last ? paddleWidth(this.base, seat, this.last.caught, now) : this.base;
  }

  private myRect(now: number): Rect {
    const w = this.width(this.link.me, now);
    return { x: this.paddleX - w / 2, y: PADDLE_Y, w, h: PADDLE_H };
  }

  /** A fact of this player's, its time to the millisecond (the post stays small; both PCs merge the same value). */
  private record(fact: Fact): void {
    const at = fact[0] === "b" ? 1 : 2;
    const rounded = [...fact] as Fact;
    rounded[at] = Math.round(fact[at] as number);
    this.facts.push(rounded);
    this.urgent = true;
  }

  /** Every ball in play: the hits of the balls this player owns, saves by this paddle, losses it must declare. */
  private playBalls(
    t: Tally,
    balls: Map<string, Trajectory>,
    targets: ReturnType<typeof duoTargets>,
    boss: Rect | null,
    now: number,
    others: { seat: Seat; heard: { post: DuoPost; at: number } | null }[],
    events: DuoEvent[],
  ): void {
    const me = this.link.me;
    const partner = others[0]?.heard ?? null;
    const away = this.dropped || this.quiet || !partner;
    const seen: PaddleSeen | null = partner ? { seat: this.partnerSeat(), x: partner.post.paddle.x, w: partner.post.paddle.w, at: this.toMatch(partner.at) } : null;
    const brickCount = this.wall.bricks.length;
    for (const id of t.inPlay) {
      let traj = balls.get(id);
      if (!traj) continue;
      // The balls this player owns (and the partner's, once the partner is out): their hits, one bounce after
      // another (a few per frame at most).
      const owns = (b: Trajectory) => b.by === me || this.dropped;
      for (let guard = 0; guard < 4 && owns(traj); guard += 1) {
        const p = predict(traj, now, targets);
        const hit = p.hits.find((h) => !p.crossing || h.t <= p.crossing.t);
        if (!hit) break;
        if (hit.index < brickCount) {
          const brick = this.wall.bricks[hit.index].id;
          const breaking = (t.left.get(brick) ?? 0) === 1;
          const rally = breaking ? (this.rallies.get(id) ?? 0) + 1 : 0;
          if (breaking) this.rallies.set(id, rally);
          this.record(["h", brick, hit.t, me, rally]);
          t.left.set(brick, Math.max(0, (t.left.get(brick) ?? 0) - 1));
          targets[hit.index] = { ...targets[hit.index], alive: (t.left.get(brick) ?? 0) > 0 };
        } else if (boss && hit.y >= boss.y + boss.h / 2) {
          this.record(["b", hit.t, me]);
        }
        traj = afterHit(traj, hit, me);
        this.balls.set(id, traj);
        balls.set(id, traj);
      }
      const p = predict(traj, now, targets);
      if (!p.crossing || p.crossing.t > now) continue;
      const key = `${id}:${traj.seq}`;
      if (!this.checked.has(key)) {
        this.checked.add(key);
        // This paddle judges itself, at once, where the ball reached the line.
        const fresh = p.crossing.t >= this.prevNow - 100;
        const claim = fresh ? claimAt(p.crossing, this.myRect(now), me, traj) : null;
        if (claim) {
          this.balls.set(id, claim);
          balls.set(id, claim);
          this.rallies.set(id, 0);
          this.record(["t", id, p.crossing.t, me]);
          events.push({ type: "raquette" });
          continue;
        }
      }
      if (!owns(traj)) continue;
      // Not saved here: the owner waits for the partner's claim, then calls it lost (or the rocket saves it).
      const wait = !away && seen !== null && mightReach(seen, p.crossing.x, p.crossing.t) && !shouldDeclareLost(p.crossing.t, seen.at, now);
      if (wait) continue;
      if (t.nets > 0) {
        this.record(["n", id, p.crossing.t, me]);
        t.nets -= 1;
        const back: Trajectory = { ...traj, seq: traj.seq + 1, t: now, x: p.crossing.x, y: PADDLE_Y - 60, vx: p.crossing.vx, vy: -Math.abs(p.crossing.vy), contact: p.crossing.t };
        this.balls.set(id, back);
        balls.set(id, back);
      } else {
        this.record(["l", id, p.crossing.t, me]);
      }
    }
  }

  /** The photos, bonuses and erasers this paddle touches; « Les ciseaux » splits every ball. */
  private catchItems(
    t: Tally,
    broken: BrokenAt[],
    bossFrom: number | null,
    now: number,
    balls: Map<string, Trajectory>,
    targets: ReturnType<typeof duoTargets>,
    events: DuoEvent[],
  ): void {
    const me = this.link.me;
    const caught = new Set(t.caught.keys());
    const items = [...itemsAt(broken, caught, now, this.still), ...(bossFrom !== null && now >= bossFrom ? erasersAt(bossFrom, now, this.header.slow, caught) : [])];
    for (const item of catchable(items, this.myRect(now))) {
      if (this.facts.some((f) => f[0] === "c" && f[1] === item.id)) continue;
      this.record(["c", item.id, now, me]);
      if (item.kind === "photo") events.push({ type: "souvenir", id: item.brick });
      else if (item.kind !== "eraser") {
        events.push({ type: "bonus", power: item.kind });
        events.push({ type: "souvenir", id: item.brick });
        if (POWERS[item.brick] === "ciseaux") this.split(t, balls, targets, now);
      }
    }
  }

  private split(t: Tally, balls: Map<string, Trajectory>, targets: ReturnType<typeof duoTargets>, now: number): void {
    const me = this.link.me;
    let n = this.facts.filter((f) => f[0] === "s" && f[1].startsWith(`C${me}-`)).length;
    for (const id of [...t.inPlay].slice(0, Math.max(0, MAX_BALLS - t.inPlay.size))) {
      const traj = balls.get(id);
      if (!traj) continue;
      const at = predict(traj, now, targets).ball;
      n += 1;
      const copy = `C${me}-${n}`;
      this.balls.set(copy, { ball: copy, seq: 0, by: me, t: now, x: at.x, y: at.y, vx: -at.vx || 120, vy: at.vy || -300, contact: now });
      this.record(["s", copy, now, me]);
    }
  }

  /** The balls due now: the first ones, after a lost life, a rescue, L'Effaceur's arrival. */
  private launchDue(t: Tally, bossFrom: number | null, now: number, merged: Fact[]): void {
    const me = this.link.me;
    const launched = new Set(merged.filter((f) => f[0] === "s").map((f) => f[1]));
    const emptyWall = t.wallDoneAt !== null && (bossFrom === null || now < bossFrom);
    if (emptyWall) return;
    const act = bossFrom !== null && now >= bossFrom ? "E" : "L";
    const due = Math.max(act === "E" ? (bossFrom ?? 0) : 0, t.lifeLostAt !== null ? t.lifeLostAt + DUO.countdown : 0);
    const own = `${act}${t.lifeLost}-${me}`;
    if (now >= due && !launched.has(own)) this.launch(own, now, t);
    for (const r of t.rescues) {
      const id = `R${r.n}`;
      if (r.launched || launched.has(id) || t.breaks.length < r.after) continue;
      if (r.from === me || this.dropped) this.launch(id, now, t);
    }
  }

  private launch(id: string, now: number, t: Tally): void {
    const me = this.link.me;
    const speed = Math.min(figures(this.header.slow).speed * 1.04 ** t.cleared.length, 560);
    const side = me === this.header.host ? 1 : -1;
    this.balls.set(id, {
      ball: id,
      seq: 0,
      by: me,
      t: now,
      x: this.paddleX,
      y: PADDLE_Y - BALL_R,
      vx: side * speed * Math.sin(LAUNCH_ANGLE),
      vy: -speed * Math.cos(LAUNCH_ANGLE),
      contact: now,
    });
    this.record(["s", id, now, me]);
  }

  private diff(t: Tally, bossOn: boolean, events: DuoEvent[]): void {
    const before = this.last;
    if (!before) return;
    for (const b of t.breaks.slice(before.breaks.length)) events.push({ type: "casse", id: b.brick, note: t.breaks.indexOf(b) });
    for (const room of t.cleared.slice(before.cleared.length)) events.push({ type: "rangee", room });
    if (t.combos > before.combos) events.push({ type: "combo", n: t.combos });
    if (t.duoCombos > before.duoCombos) events.push({ type: "duo-combo" });
    if (t.lifeLost > before.lifeLost) events.push({ type: "balle-perdue", lives: t.lives });
    if (bossOn && !this.bossOn) events.push({ type: "effaceur-arrive" });
    this.bossOn = bossOn;
    if (t.bossHp < before.bossHp) events.push({ type: "effaceur-touche", hp: t.bossHp });
    if (t.result !== before.result && t.result !== "jeu") events.push({ type: t.result });
  }

  private toMatch(server: number): number {
    return server - this.header.startAt;
  }

  private publish(merged: Fact[] = this.facts): void {
    if (this.role === "watch") return;
    const now = this.header.startAt > 0 ? this.link.now() - this.header.startAt : 0;
    const me = this.link.me;
    // Only the balls this player still owns travel: the others are the partner's to send.
    const won = mergeBalls([...this.balls.values()], []);
    const post: DuoPost = {
      v: 1,
      header: this.header,
      phase: this.phase,
      paddle: { x: Math.round(this.paddleX * 10) / 10, w: this.width(me, now) },
      balls: [...won.values()].filter((b) => b.by === me && !(this.last?.lost.has(b.ball) ?? false)).map(roundBall),
      facts: trimFacts(this.facts, merged, now),
      pauses: this.pauses,
      slow: this.slowMine,
      ...(this.dropped ? { gone: this.partnerSeat() } : {}),
    };
    this.link.publish(post);
  }

  private compose(
    t: Tally,
    now: number,
    boss: DuoView["boss"],
    items: Item[],
    balls: Map<string, Trajectory> = new Map(),
    targets: ReturnType<typeof duoTargets> = [],
    others: { seat: Seat; heard: { post: DuoPost; at: number } | null }[] = [],
    pausedNow = false,
  ): DuoView {
    const me = this.link.me;
    const started = this.header.startAt > 0;
    const screen: DuoScreen =
      this.ended ??
      (t.result !== "jeu"
        ? "resultats"
        : !started
          ? this.role === "guest" && !this.answered
            ? "invite"
            : "attente"
          : now < 0
            ? "compte"
            : pausedNow
              ? "pause"
              : "jeu");
    const paddles: DuoView["paddles"] = [];
    if (this.role !== "watch") {
      const w = this.width(me, now);
      paddles.push({ seat: me, x: this.paddleX - w / 2, w, y: PADDLE_Y, h: PADDLE_H, name: this.link.name(me), colour: seatColour(me).hex, me: true, greyed: false });
    }
    for (const o of others) {
      if (!o.heard) continue;
      const { x: to, w } = o.heard.post.paddle;
      const was = this.glide.get(o.seat);
      const x = was === undefined || Math.abs(to - was) > FIELD.w / 2 ? to : was + (to - was) * (1 - Math.exp(-this.frameDt * 14));
      this.glide.set(o.seat, x);
      paddles.push({ seat: o.seat, x: x - w / 2, w, y: PADDLE_Y, h: PADDLE_H, name: this.link.name(o.seat), colour: seatColour(o.seat).hex, me: false, greyed: this.quiet || this.dropped });
    }
    const shown: DuoView["balls"] = [];
    if (started && now >= 0 && t.result === "jeu") {
      const reach = others
        .filter((o) => o.heard && !this.dropped)
        .map((o) => ({ seat: o.seat, x: o.heard!.post.paddle.x, w: o.heard!.post.paddle.w, at: this.toMatch(o.heard!.at) }));
      for (const id of t.inPlay) {
        const traj = balls.get(id);
        if (!traj) continue;
        const p = predict(traj, now, targets);
        let { x, y } = p.ball;
        // A ball at a paddle this PC cannot judge sticks to the line for a blink, waiting for the claim.
        if (p.crossing && p.crossing.t <= now && reach.some((r) => mightReach(r, p.crossing!.x, p.crossing!.t)) && now - p.crossing.t < DUO.holdMax) {
          x = p.crossing.x;
          y = p.crossing.y;
        }
        if (y - BALL_R > FIELD.h) continue;
        const was = this.shown.get(id);
        if (was && Math.hypot(was.x - x, was.y - y) < SNAP) {
          x = was.x + (x - was.x) * 0.5;
          y = was.y + (y - was.y) * 0.5;
        }
        this.shown.set(id, { x, y });
        shown.push({ id, x, y, r: BALL_R, owner: traj.by });
      }
    }
    const partnerSeat = this.role === "watch" ? null : this.partnerSeat();
    const pauser = [...(this.paused() ? [me] : []), ...others.filter((o) => o.heard?.post.pauses.some((q) => q[1] === null)).map((o) => o.seat)][0];
    return {
      screen,
      role: this.role,
      countdown: started && now < 0 ? Math.ceil(-now / 1000) : null,
      paddles,
      balls: shown,
      bricks: this.wall.bricks.map((b, i) => {
        const r = this.layout.get(b.id) ?? { x: 0, y: 0, w: 0, h: 0 };
        const fog = (targets[i]?.alive ?? false) && (t.left.get(b.id) ?? 0) <= 0;
        return { ...r, id: b.id, room: b.room, kind: b.kind, year: b.year, left: fog ? 1 : (t.left.get(b.id) ?? 0), max: fog ? 1 : b.max, fog };
      }),
      items,
      boss,
      tally: t,
      partner: partnerSeat === null ? null : { seat: partnerSeat, name: this.link.name(partnerSeat), quiet: this.quiet, gone: this.dropped },
      pausedBy: pausedNow && pauser !== undefined ? this.link.name(pauser) : null,
      droppedMe: this.droppedMe,
    };
  }
}
