// « Le Mur à deux » over the shared visit: the presence loop (visite-client.ts) carries this player's post to the
// server and brings back the others'. This keeps what was heard, the server's clock (on which both PCs set the
// match), and what to send next. No window, no network here: the page feeds it each reply.

import { VISIT_TIMES, type Companion } from "../visite";
import type { DuoLink } from "./duo-match";
import type { DuoPost, Seat } from "./duo-rules";

/** How many replies the clock remembers. */
const CLOCK_SAMPLES = 20;

/**
 * The server's time, from the page's own clock: each reply says when the server answered; the reply that came
 * back quickest says it best (its half round trip is the smallest error).
 */
export class ServerClock {
  private samples: { rtt: number; offset: number }[] = [];

  /** A reply: sent and received on the page's clock (ms), `server` the server's time in it. */
  sample(sentAt: number, receivedAt: number, server: number): void {
    const rtt = Math.max(0, receivedAt - sentAt);
    this.samples.push({ rtt, offset: server - (sentAt + rtt / 2) });
    if (this.samples.length > CLOCK_SAMPLES) this.samples.shift();
  }

  ready(): boolean {
    return this.samples.length > 0;
  }

  /** The server's time when the page's clock says `local`. */
  now(local: number): number {
    const best = this.samples.reduce<{ rtt: number; offset: number } | null>((b, s) => (!b || s.rtt < b.rtt ? s : b), null);
    return local + (best?.offset ?? 0);
  }
}

/** One presence reply, as the loop saw it. */
export type DuoReply = { sentAt: number; receivedAt: number; now: number; duo: boolean };

export type DuoChannel = DuoLink & {
  /** Feeds a presence reply. */
  hear(companions: readonly Companion[], reply: DuoReply): void;
  /** What the loop sends with the next update (null: no game). */
  outgoing(): DuoPost | null;
  /** A match is on: the loop sends every 150 ms. */
  fast(): boolean;
  /** The server carries the game (its switch is on, its column exists). */
  available(): boolean;
  /** The others in the visit now (heard from within the last 8 s), and the area each is in. */
  present(): { seat: Seat; name: string; area: string }[];
  /** The visitors inviting this one to a match now. */
  invitations(): { seat: Seat; name: string; post: DuoPost }[];
  /** The loop's « send now ». */
  onUrgent(send: () => void): void;
};

export function createDuoLink(options: { me: Seat; myName: string; local: () => number }): DuoChannel {
  const clock = new ServerClock();
  const heard = new Map<Seat, { post: DuoPost; at: number }>();
  const names = new Map<Seat, string>([[options.me, options.myName]]);
  let present: { seat: Seat; name: string; area: string }[] = [];
  let outgoing: DuoPost | null = null;
  let reached = 0;
  let available = false;
  let send: () => void = () => {};

  return {
    me: options.me,
    name: (seat) => names.get(seat) ?? "?",
    now: () => clock.now(options.local()),
    reached: () => reached,
    heard: (seat) => heard.get(seat) ?? null,
    publish(post) {
      outgoing = post;
    },
    urgent: () => send(),
    onUrgent(next) {
      send = next;
    },
    outgoing: () => outgoing,
    fast: () => outgoing !== null,
    available: () => available,
    present: () => present,
    invitations: () =>
      [...heard.entries()]
        .filter(([seat, h]) => h.post.phase === "invite" && h.post.header.guest === options.me && present.some((p) => p.seat === seat))
        .map(([seat, h]) => ({ seat, name: names.get(seat) ?? "?", post: h.post })),
    hear(companions, reply) {
      clock.sample(reply.sentAt, reply.receivedAt, reply.now);
      reached = Math.max(reached, reply.now);
      available = reply.duo;
      for (const c of companions) {
        names.set(c.seat, c.name);
        if (!c.game) continue;
        const at = reply.now - c.age;
        const had = heard.get(c.seat);
        if (!had || had.at < at) heard.set(c.seat, { post: c.game, at });
      }
      present = companions.filter((c) => c.age < VISIT_TIMES.fadeTo).map((c) => ({ seat: c.seat, name: c.name, area: c.area }));
    },
  };
}
