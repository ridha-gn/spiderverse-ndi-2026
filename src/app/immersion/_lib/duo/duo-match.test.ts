import { describe, expect, it } from "vitest";
import { EXHIBITS, openRooms } from "@/content/museum";
import { DuoMatch, newHeader, refusal, wallsFrom, type DuoEvent, type DuoLink } from "./duo-match";
import { DUO, duoWall, figures, type DuoPost, type Fact, type Seat } from "./duo-rules";

const ROOMS = openRooms().map((r) => r.slug);
const SPECS = EXHIBITS.filter((e) => ROOMS.includes(e.room)).map(({ id, room, kind, year }) => ({ id, room, kind, year }));
const NAMES: Record<number, string> = { 0: "Léa", 1: "Sami", 2: "Inès" };

/**
 * A fake shared visit: a server clock, and posts that reach the other PCs `latency` ms (± `jitter`) after they
 * were sent, every `every` ms, some of them lost. Deterministic (its own random numbers).
 */
class Net {
  time = 1_000_000;
  latency = 300;
  jitter = 0;
  lossRate = 0;
  every = 150;
  private seed = 7;
  private outbox = new Map<Seat, DuoPost | null>();
  private lastSent = new Map<Seat, number>();
  private flight: { from: Seat; post: DuoPost | null; sentAt: number; arrives: number }[] = [];
  /** What each PC has heard from each other PC: an offline PC neither sends nor hears. */
  private got = new Map<Seat, Map<Seat, { post: DuoPost | null; at: number }>>();
  private seats = new Set<Seat>();
  private reachedAt = new Map<Seat, number>();
  offline = new Set<Seat>();

  private random() {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }

  link(me: Seat): DuoLink {
    this.seats.add(me);
    this.got.set(me, new Map());
    return {
      me,
      name: (s) => NAMES[s] ?? "?",
      now: () => this.time,
      reached: () => this.reachedAt.get(me) ?? this.time,
      heard: (seat) => this.got.get(me)!.get(seat) ?? null,
      publish: (post) => this.outbox.set(me, post),
      urgent: () => this.lastSent.set(me, -Infinity),
    };
  }

  /** The last post this PC published. */
  sent(seat: Seat) {
    return this.outbox.get(seat) ?? null;
  }

  /** Advances the clock: sends what is due, delivers what has arrived. */
  tick(ms: number) {
    this.time += ms;
    for (const seat of this.seats) if (!this.offline.has(seat)) this.reachedAt.set(seat, this.time);
    for (const [seat, post] of this.outbox) {
      if (this.offline.has(seat) || this.time - (this.lastSent.get(seat) ?? -Infinity) < this.every) continue;
      this.lastSent.set(seat, this.time);
      if (this.random() < this.lossRate) continue;
      const delay = this.latency + (this.random() * 2 - 1) * this.jitter;
      this.flight.push({ from: seat, post: post ? structuredClone(post) : null, sentAt: this.time + this.latency / 2, arrives: this.time + delay });
    }
    const arrived = this.flight.filter((f) => f.arrives <= this.time).sort((a, b) => a.sentAt - b.sentAt);
    this.flight = this.flight.filter((f) => f.arrives > this.time);
    for (const f of arrived) {
      for (const to of this.seats) {
        if (to === f.from || this.offline.has(to)) continue;
        const inbox = this.got.get(to)!;
        const had = inbox.get(f.from);
        // The server keeps the latest post: an older one arriving late never replaces it.
        if (!had || had.at <= f.sentAt) inbox.set(f.from, { post: f.post, at: f.sentAt });
      }
    }
  }
}

const still = { move: 0, aim: null };

/** Léa (seat 0) invites Sami (seat 1); both run until `until` (server ms from now). */
function pair(net: Net) {
  const wall = wallsFrom((slow) => duoWall(SPECS, ROOMS, slow));
  const header = newHeader(0, 1, false);
  const lea = new DuoMatch(net.link(0), wall, header, "host", { still: true, slow: false });
  const sami = new DuoMatch(net.link(1), wall, header, "guest", { still: true, slow: false });
  return { wall, lea, sami };
}

/** Runs both PCs frame by frame; `aim` places each paddle (null: still). */
function run(net: Net, players: DuoMatch[], ms: number, aim?: (m: DuoMatch) => number | null, frame = 1000 / 60) {
  const events = new Map<DuoMatch, DuoEvent[]>(players.map((p) => [p, []]));
  for (let t = 0; t < ms; t += frame) {
    net.tick(frame);
    for (const p of players) events.get(p)!.push(...p.step(frame / 1000, { ...still, aim: aim ? aim(p) : null }));
  }
  return events;
}

/** A player who chases the lowest ball coming down on their side of the field (or anywhere if none). */
const chaser = (m: DuoMatch) => {
  const v = m.view();
  const me = v.paddles.find((p) => p.me);
  if (!me) return null;
  const left = me.seat === 0;
  const mineSide = v.balls.filter((b) => (left ? b.x < 400 : b.x >= 400));
  const pool = mineSide.length > 0 ? mineSide : v.balls;
  const target = pool.reduce<(typeof pool)[number] | null>((low, b) => (!low || b.y > low.y ? b : low), null);
  return target ? target.x : null;
};

describe("a duo match", () => {
  it("invite → accept → countdown → play on both", () => {
    const net = new Net();
    const { lea, sami } = pair(net);
    run(net, [lea, sami], 500);
    expect(lea.view().screen).toBe("attente");
    expect(sami.view().screen).toBe("invite");
    sami.answer(true);
    const ev = run(net, [lea, sami], 1500);
    expect(ev.get(lea)!.some((e) => e.type === "invitation-acceptee")).toBe(true);
    expect(lea.view().screen).toBe("compte");
    expect(sami.view().screen).toBe("compte");
    run(net, [lea, sami], DUO.countdown + 500, ownBall);
    expect(lea.view().screen).toBe("jeu");
    expect(sami.view().screen).toBe("jeu");
    expect(lea.header.startAt).toBe(sami.header.startAt);
    // Each launched a ball from their own paddle; both see both.
    run(net, [lea, sami], 600, ownBall);
    expect(lea.view().tally.inPlay.size).toBe(2);
    expect(sami.view().tally.inPlay.size).toBe(2);
  });

  it("invitation lapses after 20 s", () => {
    const net = new Net();
    const { lea, sami } = pair(net);
    const ev = run(net, [lea, sami], DUO.inviteFor + 500);
    expect(ev.get(lea)!.some((e) => e.type === "invitation-expiree")).toBe(true);
    expect(lea.view().screen).toBe("fini");
    expect(sami.view().screen).toBe("fini");
  });

  it("refuse tells the host", () => {
    const net = new Net();
    const { lea, sami } = pair(net);
    run(net, [lea, sami], 300);
    sami.answer(false);
    const ev = run(net, [lea, sami], 1000);
    expect(ev.get(lea)!.some((e) => e.type === "invitation-refusee")).toBe(true);
  });

  function started(net: Net) {
    const p = pair(net);
    run(net, [p.lea, p.sami], 300);
    p.sami.answer(true);
    run(net, [p.lea, p.sami], 1200 + DUO.countdown);
    return p;
  }

  it("pause by one pauses both and names who", () => {
    const net = new Net();
    const { lea, sami } = started(net);
    lea.setPaused(true);
    run(net, [lea, sami], 1000);
    expect(sami.view().screen).toBe("pause");
    expect(sami.view().pausedBy).toBe("Léa");
    const at = sami.view().balls.map((b) => b.y);
    run(net, [lea, sami], 1000);
    // Still (to rounding: the drawn place eases toward the frozen one).
    sami.view().balls.forEach((b, i) => expect(b.y).toBeCloseTo(at[i], 6));
    lea.setPaused(false);
    run(net, [lea, sami], 1000);
    expect(sami.view().screen).toBe("jeu");
  });

  it("relay match converges", () => {
    const net = new Net();
    net.jitter = 80;
    net.lossRate = 0.1;
    const { lea, sami } = started(net);
    const ev = run(net, [lea, sami], 40_000, chaser);
    // Quiet down: pause, let every post arrive, then compare.
    lea.setPaused(true);
    net.jitter = 0;
    net.lossRate = 0;
    run(net, [lea, sami], 2000);
    const a = lea.view().tally;
    const b = sami.view().tally;
    expect(a.score).toBe(b.score);
    expect(a.lives).toBe(b.lives);
    expect([...a.left]).toEqual([...b.left]);
    expect(a.cleared).toEqual(b.cleared);
    expect(a.breaks.length).toBeGreaterThan(3);
    // What each sends stays well under the server's 8 KB.
    expect(JSON.stringify(net.sent(0)).length).toBeLessThan(DUO.maxBytes / 2);
    // Both saved balls with their own paddle.
    expect(ev.get(lea)!.filter((e) => e.type === "raquette").length).toBeGreaterThan(0);
    expect(ev.get(sami)!.filter((e) => e.type === "raquette").length).toBeGreaterThan(0);
  });

  it("a save under one's own paddle is never lost, even with the partner's ball", () => {
    const net = new Net();
    const { lea, sami } = started(net);
    // Léa holds her paddle under every ball; Sami stands still in a corner.
    run(net, [lea, sami], 20_000, (m) => (m === lea ? chaserAll(m) : 40));
    lea.setPaused(true);
    run(net, [lea, sami], 1500);
    expect(lea.view().tally.lifeLost).toBe(sami.view().tally.lifeLost);
  });

  it("a partner silent for 10 s comes back and converges", () => {
    const net = new Net();
    const { lea, sami } = started(net);
    run(net, [lea, sami], 3000, chaser);
    net.offline.add(1);
    const ev = run(net, [lea, sami], 10_000, chaser);
    expect(ev.get(lea)!.some((e) => e.type === "partenaire-silence")).toBe(true);
    expect(lea.view().partner?.quiet).toBe(true);
    net.offline.delete(1);
    const back = run(net, [lea, sami], 2000, chaser);
    expect(back.get(lea)!.some((e) => e.type === "partenaire-retour")).toBe(true);
    lea.setPaused(true);
    run(net, [lea, sami], 2000);
    expect(lea.view().tally.score).toBe(sami.view().tally.score);
  });

  it("after 30 s the partner is out and the other plays on", () => {
    const net = new Net();
    const { lea, sami } = started(net);
    net.offline.add(1);
    const ev = run(net, [lea, sami], DUO.dropAfter + 1000, chaser);
    expect(ev.get(lea)!.some((e) => e.type === "partenaire-parti")).toBe(true);
    expect(lea.view().partner?.gone).toBe(true);
    // Sami's PC comes back: it learns the match went on without it.
    net.offline.delete(1);
    const late = run(net, [lea, sami], 1500);
    expect(late.get(sami)!.some((e) => e.type === "sans-vous")).toBe(true);
    expect(sami.view().droppedMe).toBe(true);
  });

  it("leaving lets the partner play on alone", () => {
    const net = new Net();
    const { lea, sami } = started(net);
    run(net, [lea, sami], 6000, chaser);
    const before = lea.view().tally;
    const samiHits = before.breaks.length;
    expect(samiHits).toBeGreaterThan(0);
    sami.leave();
    const ev = run(net, [lea, sami], 1500, chaser);
    expect(ev.get(lea)!.some((e) => e.type === "partenaire-parti")).toBe(true);
    expect(lea.view().screen).toBe("jeu");
    // What Sami did still counts, and his ball is Léa's to play.
    const after = lea.view().tally;
    expect(after.score).toBeGreaterThanOrEqual(before.score);
    expect(after.breaks.length).toBeGreaterThanOrEqual(before.breaks.length);
    expect(after.inPlay.size).toBeGreaterThanOrEqual(1);
    expect(sami.view().screen).toBe("fini");
  });

  it("the pace is slow when either player plays slowly, and both play the same wall", () => {
    const net = new Net();
    const walls = wallsFrom((slow) => duoWall(SPECS, ROOMS, slow));
    const lea = new DuoMatch(net.link(0), walls, newHeader(0, 1, false), "host", { still: true, slow: false });
    const sami = new DuoMatch(net.link(1), walls, lea.header, "guest", { still: true, slow: true });
    run(net, [lea, sami], 400);
    sami.answer(true);
    run(net, [lea, sami], 1500);
    expect(lea.header.slow).toBe(true);
    expect(sami.header.slow).toBe(true);
    expect(lea.view().bricks.map((b) => b.max)).toEqual(sami.view().bricks.map((b) => b.max));
    expect(lea.view().bricks[0].max).toBe(duoWall(SPECS, ROOMS, true).bricks[0].max);
  });

  it("a refusal answers the invitation it was sent", () => {
    const invite = { v: 1, header: newHeader(0, 1, false), phase: "invite", paddle: { x: 1, w: 1 }, balls: [], facts: [], pauses: [], slow: false } as DuoPost;
    expect(refusal(invite)).toMatchObject({ header: invite.header, phase: "refuse" });
  });

  it("a whole match played by one player still fits in a post", () => {
    const wall = duoWall(SPECS, ROOMS, false);
    const t = 1_234_567;
    const facts: Fact[] = [
      ...wall.bricks.flatMap((b) => Array.from({ length: b.max }, (): Fact => ["h", b.id, t, 1, 3])),
      ...Array.from({ length: figures(false).bossHp }, (): Fact => ["b", t, 1]),
      ...wall.bricks.map((b): Fact => ["c", `photo:${b.id}`, t, 1]),
      ...Array.from({ length: 12 }, (_, i): Fact => ["s", `L${i}-1`, t, 1]),
      ...Array.from({ length: 30 }, (_, i): Fact => ["t", `R${i}`, t, 1]),
    ];
    const ball = { ball: "C1-12", seq: 999, by: 1, t: 123456.78, x: 123.45, y: 123.45, vx: -123.45, vy: -123.45, contact: 123456.78 };
    const post: DuoPost = {
      v: 1,
      header: newHeader(0, 1, false),
      phase: "play",
      paddle: { x: 400.5, w: 192 },
      balls: Array.from({ length: 6 }, () => ball),
      facts,
      pauses: Array.from({ length: 10 }, () => [t, t] as [number, number]),
      slow: false,
    };
    expect(JSON.stringify(post).length).toBeLessThan(DUO.maxBytes);
  });

  it("a watcher sees the same match", () => {
    const net = new Net();
    const { wall, lea, sami } = started(net);
    const ines = new DuoMatch(net.link(2), wall, lea.header, "watch", { still: true, slow: false });
    run(net, [lea, sami, ines], 6000, chaser);
    lea.setPaused(true);
    run(net, [lea, sami, ines], 2000);
    expect(ines.view().tally.score).toBe(lea.view().tally.score);
    expect(ines.view().paddles.map((p) => p.name).sort()).toEqual(["Léa", "Sami"]);
  });
});

/** A player who chases the lowest ball anywhere. */
function chaserAll(m: DuoMatch) {
  const balls = m.view().balls;
  const low = balls.reduce<(typeof balls)[number] | null>((l, b) => (!l || b.y > l.y ? b : l), null);
  return low ? low.x : null;
}

/** A player who keeps their paddle under the lowest of their own balls. */
function ownBall(m: DuoMatch) {
  const v = m.view();
  const me = v.paddles.find((p) => p.me)?.seat;
  const balls = v.balls.filter((b) => b.owner === me);
  const low = balls.reduce<(typeof balls)[number] | null>((l, b) => (!l || b.y > l.y ? b : l), null);
  return low ? low.x : null;
}
