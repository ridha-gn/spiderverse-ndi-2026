// The direct link between the visitors of a shared visit: who links with whom, when to try again, what is said.
// Two visitors link up with one WebRTC offer and one answer, carried by the presence request (`signal`); the
// lower seat offers. Once a link is open, poses, the Mur à deux, the chat and the voice go straight from one
// browser to the other; a pair that cannot link stays on the server path. No window and no network here: the
// real connections come from a factory (rtc.ts), and the page feeds each presence reply.

import { CHAT_MAX, SAID_MAX, SDP_MAX, type Said, type SignalHeard, type SignalMessage, type SignalPost } from "../visite";

/** The two channels of a link: `etat` may lose a message (the next one replaces it), `texte` never does. */
export type Channel = "etat" | "texte";

/** What a connection tells the mesh. */
export type PeerEvents = {
  /** Both channels are open. */
  open(): void;
  /** The connection failed or was closed by the other side. */
  closed(): void;
  message(channel: Channel, data: string): void;
  /** The other visitor's voice (a MediaStream in the browser). */
  track(stream: unknown): void;
};

/** One connection to one visitor (an RTCPeerConnection in the browser). */
export type Peer = {
  /** The offering side: its session description, once its addresses are gathered. */
  offer(): Promise<string>;
  /** The answering side: takes the offer, gives its answer. */
  answer(offer: string): Promise<string>;
  /** The offering side takes the answer. */
  accept(answer: string): Promise<void>;
  /** False when the channel is not open (or too busy for one more `etat` message). */
  send(channel: Channel, data: string): boolean;
  /** This visitor's microphone track (null: off). */
  setMic(track: unknown): void;
  close(): void;
};
export type PeerFactory = (events: PeerEvents) => Peer;

/** `direct`: linked; `connecting`: being set up; `relay`: through the server (no link, or not possible). */
export type LinkState = "direct" | "connecting" | "relay";

export const MESH = {
  /** A link not open after this long is given up (ms). */
  timeout: 20_000,
  /** Before the offering side tries again: after a failure, then after three failures in a row. */
  retry: 2000,
  retryLong: 60_000,
  /** A chat message stays in the presence post this long, for the visitors without a direct link. */
  saidFor: 20_000,
} as const;

type Link = {
  seat: number;
  peerId: string;
  n: number;
  peer: Peer;
  open: boolean;
  since: number;
  /** The offer or the answer to post until the link opens. */
  out: SignalMessage | null;
  accepted: boolean;
};

export type Mesh = {
  /** This page's peer id. */
  id: string;
  /** A presence reply: the companions' signals, and whether the server carries signals at all. */
  hear(companions: readonly { seat: number; signal?: SignalHeard }[], direct: boolean): void;
  /** What the next presence request carries (null: the direct link is off). */
  outgoing(): SignalPost | null;
  /** A link is being set up: the presence loop hurries. */
  busy(): boolean;
  /** Whether the server carries signals (the chat needs it). */
  available(): boolean;
  state(seat: number): LinkState;
  /** Sends to one visitor, or to all (`seat` null). True when at least one link took it. */
  send(seat: number | null, channel: Channel, message: unknown): boolean;
  /** A chat message from this visitor: over the links, and in the presence post for the others. */
  say(text: string): Said | null;
  setMic(track: unknown): void;
  close(): void;
};

export type MeshEvents = {
  /** A link opened, closed or started: the page redraws who is linked. */
  change(): void;
  message(seat: number, channel: Channel, message: unknown): void;
  /** A chat message from a companion, once (it may arrive by both paths). */
  said(seat: number, said: Said): void;
  /** A companion's voice, or null when their link is gone. */
  voice(seat: number, stream: unknown): void;
  /** Something to post now. */
  signal(): void;
  trouble(step: string, error: unknown): void;
};

export function createMesh(options: { me: number; id: string; factory: PeerFactory; now: () => number; events: MeshEvents }): Mesh {
  const { me, id, factory, now, events } = options;
  const links = new Map<number, Link>();
  /** Offers already answered (`peer id:n`): the same offer is never answered twice. */
  const answered = new Set<string>();
  /** The offering side's memory of a seat: its last generation, its failures in a row, when to try again. */
  const tries = new Map<number, { n: number; failed: number; retryAt: number }>();
  /** Chat messages already shown (`peer id:message id`). */
  const seen = new Set<string>();
  const peerIds = new Map<number, string>();
  let said: Said[] = [];
  let count = 0;
  let on = false;
  let mic: unknown = null;
  let closed = false;

  function drop(link: Link, failed: boolean) {
    if (links.get(link.seat) !== link) return;
    links.delete(link.seat);
    link.peer.close();
    if (link.open) events.voice(link.seat, null);
    if (me < link.seat) {
      const t = tries.get(link.seat) ?? { n: link.n, failed: 0, retryAt: 0 };
      t.failed = failed ? t.failed + 1 : 0;
      t.retryAt = now() + (t.failed >= 3 ? MESH.retryLong : MESH.retry);
      tries.set(link.seat, t);
    }
    events.change();
  }

  function start(seat: number, peerId: string, n: number): Link {
    const link: Link = {
      seat,
      peerId,
      n,
      open: false,
      since: now(),
      out: null,
      accepted: false,
      peer: factory({
        open() {
          if (links.get(seat) !== link) return;
          link.open = true;
          link.out = null;
          const t = tries.get(seat);
          if (t) t.failed = 0;
          events.change();
        },
        closed: () => drop(link, !link.open),
        message(channel, data) {
          if (links.get(seat) !== link) return;
          let message: unknown;
          try {
            message = JSON.parse(data);
          } catch (error) {
            events.trouble("message illisible", error);
            return;
          }
          const chat = channel === "texte" ? chatOf(message) : null;
          if (chat) hearSaid(seat, peerId, chat);
          else events.message(seat, channel, message);
        },
        track: (stream) => {
          if (links.get(seat) === link) events.voice(seat, stream);
        },
      }),
    };
    links.set(seat, link);
    link.peer.setMic(mic);
    events.change();
    return link;
  }

  /** The description to post, unless it is too big for the server to take (the link is then given up). */
  function post(link: Link, kind: "offer" | "answer", sdp: string) {
    if (links.get(link.seat) !== link) return;
    if (sdp.length > SDP_MAX) {
      events.trouble("description trop longue", new Error(`${sdp.length} caractères`));
      drop(link, true);
      return;
    }
    link.out = { for: link.peerId, kind, n: link.n, sdp };
    events.signal();
  }

  function hearSaid(seat: number, peerId: string, message: Said) {
    const key = `${peerId}:${message.id}`;
    if (seen.has(key)) return;
    seen.add(key);
    if (seen.size > 400) seen.delete(seen.values().next().value as string);
    events.said(seat, message);
  }

  return {
    id,
    hear(companions, direct) {
      if (closed) return;
      on = direct;
      const t = now();
      const here = new Set<number>();
      for (const c of direct ? companions : []) {
        const signal = c.signal;
        if (!signal) continue;
        here.add(c.seat);
        // A new page on that seat (someone else, or a reload): what was tried with the old one no longer counts.
        if (peerIds.get(c.seat) !== signal.id) tries.delete(c.seat);
        peerIds.set(c.seat, signal.id);
        for (const message of signal.said) hearSaid(c.seat, signal.id, message);
        let link = links.get(c.seat);
        // The seat changed hands, or its page was reloaded: the old link is of no use.
        if (link && link.peerId !== signal.id) {
          drop(link, false);
          tries.delete(c.seat);
          link = undefined;
        }
        const msg = signal.msg && signal.msg.for === id ? signal.msg : null;
        if (me < c.seat) {
          if (!link) {
            const memory = tries.get(c.seat) ?? { n: -1, failed: 0, retryAt: 0 };
            if (t < memory.retryAt) continue;
            memory.n += 1;
            tries.set(c.seat, memory);
            const made = start(c.seat, signal.id, memory.n);
            made.peer.offer().then(
              (sdp) => post(made, "offer", sdp),
              (error) => {
                events.trouble("offre", error);
                drop(made, true);
              },
            );
          } else if (!link.accepted && msg && msg.kind === "answer" && msg.n === link.n) {
            link.accepted = true;
            const waiting = link;
            link.peer.accept(msg.sdp).catch((error) => {
              events.trouble("réponse reçue", error);
              drop(waiting, true);
            });
          }
        } else if (msg && msg.kind === "offer" && !answered.has(`${signal.id}:${msg.n}`)) {
          answered.add(`${signal.id}:${msg.n}`);
          if (link) drop(link, false);
          const made = start(c.seat, signal.id, msg.n);
          made.peer.answer(msg.sdp).then(
            (sdp) => post(made, "answer", sdp),
            (error) => {
              events.trouble("réponse", error);
              drop(made, true);
            },
          );
        }
      }
      for (const link of [...links.values()]) {
        // Gone from the visit (or signals turned off), or never opened.
        if (!here.has(link.seat)) drop(link, false);
        else if (!link.open && t - link.since > MESH.timeout) drop(link, true);
      }
      said = said.filter((m) => t - m.t < MESH.saidFor);
    },
    outgoing() {
      if (!on || closed) return null;
      const to: Record<string, SignalMessage> = {};
      for (const link of links.values()) if (link.out) to[String(link.seat)] = link.out;
      return { v: 1, id, to, said };
    },
    busy: () => [...links.values()].some((l) => !l.open),
    available: () => on,
    state(seat) {
      const link = links.get(seat);
      return link ? (link.open ? "direct" : "connecting") : "relay";
    },
    send(seat, channel, message) {
      const data = JSON.stringify(message);
      let sent = false;
      for (const link of links.values()) {
        if ((seat === null || link.seat === seat) && link.open && link.peer.send(channel, data)) sent = true;
      }
      return sent;
    },
    say(text) {
      const clean = text.replace(/\s+/g, " ").trim().slice(0, CHAT_MAX);
      if (!clean || !on) return null;
      count += 1;
      const message: Said = { id: `m${count.toString(36)}`, t: Math.round(now()), text: clean };
      said = [...said, message].slice(-SAID_MAX);
      const data = JSON.stringify({ k: "c", ...message });
      for (const link of links.values()) if (link.open) link.peer.send("texte", data);
      events.signal();
      return message;
    },
    setMic(track) {
      mic = track;
      for (const link of links.values()) link.peer.setMic(track);
    },
    close() {
      closed = true;
      for (const link of [...links.values()]) {
        links.delete(link.seat);
        link.peer.close();
      }
    },
  };
}

/** A chat message received over a link, when it is one. */
function chatOf(message: unknown): Said | null {
  if (!message || typeof message !== "object") return null;
  const m = message as Record<string, unknown>;
  if (m.k !== "c" || typeof m.id !== "string" || !/^[a-z0-9]{1,12}$/.test(m.id) || typeof m.t !== "number" || !Number.isFinite(m.t)) return null;
  if (typeof m.text !== "string" || m.text.length === 0 || m.text.length > CHAT_MAX) return null;
  return { id: m.id, t: m.t, text: m.text };
}

/** A peer id for this page: random, never tied to the visitor. */
export function newPeerId(random: (bytes: Uint8Array) => void = (b) => crypto.getRandomValues(b)): string {
  const bytes = new Uint8Array(12);
  random(bytes);
  return [...bytes].map((b) => (b % 36).toString(36)).join("");
}
