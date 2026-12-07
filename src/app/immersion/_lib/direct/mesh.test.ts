import { describe, expect, it } from "vitest";
import type { Said, SignalHeard, SignalPost } from "../visite";
import { signalFor } from "../visite";
import { MESH, createMesh, newPeerId, type Channel, type Mesh, type Peer, type PeerEvents } from "./mesh";

/** Fake connections: an offer names its maker; whoever answers it is wired to it. `blocked` networks never open. */
function world() {
  const offers = new Map<string, FakePeer>();
  let made = 0;
  let blocked = false;
  class FakePeer implements Peer {
    other: FakePeer | null = null;
    closedByMe = false;
    mic: unknown = null;
    constructor(readonly events: PeerEvents) {}
    async offer() {
      made += 1;
      const sdp = `offer-${made}`;
      offers.set(sdp, this);
      return sdp;
    }
    async answer(offer: string) {
      const maker = offers.get(offer);
      if (!maker) throw new Error("unknown offer");
      this.other = maker;
      return `answer-to-${offer}`;
    }
    async accept(answer: string) {
      const maker = this;
      const answerer = all.find((p) => p.other === maker);
      if (!answerer || !answer.startsWith("answer-to-")) throw new Error("unknown answer");
      if (blocked) return;
      maker.other = answerer;
      maker.events.open();
      answerer.events.open();
      if (maker.mic) answerer.events.track(maker.mic);
      if (answerer.mic) maker.events.track(answerer.mic);
    }
    send(channel: Channel, data: string) {
      if (!this.other || this.other.closedByMe) return false;
      this.other.events.message(channel, data);
      return true;
    }
    setMic(track: unknown) {
      this.mic = track;
    }
    close() {
      if (this.closedByMe) return;
      this.closedByMe = true;
      const other = this.other;
      if (other && !other.closedByMe && other.other === this) other.events.closed();
    }
  }
  const all: FakePeer[] = [];
  return {
    factory: (events: PeerEvents) => {
      const peer = new FakePeer(events);
      all.push(peer);
      return peer;
    },
    block(value: boolean) {
      blocked = value;
    },
    peers: all,
  };
}

type Heard = { messages: [number, Channel, unknown][]; said: [number, Said][]; voices: [number, unknown][]; signals: number };

function visit(seats: number[]) {
  const net = world();
  let clock = 1000;
  const posts = new Map<number, SignalPost | null>();
  const heard = new Map<number, Heard>();
  const meshes = new Map<number, Mesh>();
  const join = (seat: number, id = `peer${seat}aaaaaaa`) => {
    const h: Heard = { messages: [], said: [], voices: [], signals: 0 };
    heard.set(seat, h);
    meshes.get(seat)?.close();
    meshes.set(
      seat,
      createMesh({
        me: seat,
        id,
        factory: net.factory,
        now: () => clock,
        events: {
          change() {},
          message: (from, channel, message) => h.messages.push([from, channel, message]),
          said: (from, said) => h.said.push([from, said]),
          voice: (from, stream) => h.voices.push([from, stream]),
          signal: () => (h.signals += 1),
          trouble() {},
        },
      }),
    );
  };
  for (const seat of seats) join(seat);
  /** One presence round for everyone: post, then read the others' posts as the server hands them out. */
  const round = async (direct = true) => {
    for (const [seat, mesh] of meshes) posts.set(seat, direct ? mesh.outgoing() : null);
    for (const [seat, mesh] of meshes) {
      const companions = [...meshes.keys()]
        .filter((other) => other !== seat)
        .map((other) => {
          const post = posts.get(other);
          return { seat: other, ...(post ? { signal: signalFor(post, seat) as SignalHeard } : {}) };
        });
      mesh.hear(companions, direct);
    }
    // Let the promises of offers and answers settle.
    for (let i = 0; i < 5; i += 1) await Promise.resolve();
  };
  const rounds = async (n: number, direct = true) => {
    for (let i = 0; i < n; i += 1) await round(direct);
  };
  return { net, meshes, heard, posts, join, round, rounds, wait: (ms: number) => (clock += ms), leave: (seat: number) => (meshes.get(seat)?.close(), meshes.delete(seat)) };
}

describe("the direct link between visitors", () => {
  it("links two visitors with one offer and one answer, the lower seat offering", async () => {
    const v = visit([0, 1]);
    const [lea, sami] = [v.meshes.get(0)!, v.meshes.get(1)!];
    expect(lea.outgoing()).toBeNull();
    await v.round();
    expect(lea.outgoing()).toMatchObject({ v: 1, id: "peer0aaaaaaa", to: {}, said: [] });
    await v.round();
    // Léa has met Sami's id: she offers. Sami does not.
    expect(lea.outgoing()?.to["1"]).toMatchObject({ for: "peer1aaaaaaa", kind: "offer", n: 0 });
    expect(lea.state(1)).toBe("connecting");
    expect(lea.busy()).toBe(true);
    expect(sami.outgoing()?.to).toEqual({});
    await v.round();
    expect(sami.outgoing()?.to["0"]).toMatchObject({ for: "peer0aaaaaaa", kind: "answer", n: 0 });
    await v.round();
    expect(lea.state(1)).toBe("direct");
    expect(sami.state(0)).toBe("direct");
    expect(lea.busy()).toBe(false);
    // Once open, nothing more to post but the id.
    expect(lea.outgoing()?.to).toEqual({});
    expect(sami.outgoing()?.to).toEqual({});
    expect(v.net.peers).toHaveLength(2);
    // Each was told to post at once when its description was ready.
    expect(v.heard.get(0)!.signals).toBe(1);
    expect(v.heard.get(1)!.signals).toBe(1);
  });

  it("carries messages both ways over an open link, and none without one", async () => {
    const v = visit([0, 1]);
    const [lea, sami] = [v.meshes.get(0)!, v.meshes.get(1)!];
    expect(lea.send(1, "etat", { k: "p" })).toBe(false);
    await v.rounds(5);
    expect(lea.send(1, "etat", { k: "p", x: 3 })).toBe(true);
    expect(sami.send(null, "texte", { k: "v", on: true })).toBe(true);
    expect(v.heard.get(1)!.messages).toEqual([[0, "etat", { k: "p", x: 3 }]]);
    expect(v.heard.get(0)!.messages).toEqual([[1, "texte", { k: "v", on: true }]]);
  });

  it("links every pair of a visit of four", async () => {
    const v = visit([0, 1, 2, 3]);
    await v.rounds(6);
    for (const [seat, mesh] of v.meshes) for (const other of v.meshes.keys()) if (other !== seat) expect(mesh.state(other)).toBe("direct");
    expect(v.net.peers).toHaveLength(12);
  });

  it("gives up a link that never opens, tries again, then leaves the pair on the server path for a while", async () => {
    const v = visit([0, 1]);
    const lea = v.meshes.get(0)!;
    v.net.block(true);
    await v.rounds(5);
    expect(lea.state(1)).toBe("connecting");
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      v.wait(MESH.timeout + 1);
      await v.round();
      expect(lea.state(1)).toBe("relay");
      if (attempt < 3) {
        v.wait(MESH.retry + 1);
        await v.rounds(4);
        expect(lea.outgoing()?.to["1"]?.n ?? attempt).toBe(attempt);
        expect(lea.state(1)).toBe("connecting");
      }
    }
    // Three failures in a row: no new try for a minute.
    v.wait(MESH.retry + 1);
    await v.rounds(3);
    expect(lea.state(1)).toBe("relay");
    v.net.block(false);
    v.wait(MESH.retryLong);
    await v.rounds(5);
    expect(lea.state(1)).toBe("direct");
  });

  it("starts again when a companion's page is reloaded (a new id), and when a link drops", async () => {
    const v = visit([0, 1]);
    await v.rounds(5);
    v.join(1, "peer1bbbbbbb");
    await v.rounds(6);
    expect(v.meshes.get(0)!.state(1)).toBe("direct");
    expect(v.meshes.get(1)!.state(0)).toBe("direct");
    // Sami's side closes (his network changed): Léa hears it, waits a little, offers again.
    v.net.peers.at(-1)!.close();
    expect(v.meshes.get(0)!.state(1)).toBe("relay");
    v.wait(MESH.retry + 1);
    await v.rounds(5);
    expect(v.meshes.get(0)!.state(1)).toBe("direct");
    expect(v.meshes.get(1)!.state(0)).toBe("direct");
  });

  it("closes the link of a visitor who left, and everything when the server turns signals off", async () => {
    const v = visit([0, 1, 2]);
    await v.rounds(6);
    v.leave(2);
    await v.round();
    expect(v.meshes.get(0)!.state(2)).toBe("relay");
    expect(v.meshes.get(0)!.state(1)).toBe("direct");
    await v.round(false);
    expect(v.meshes.get(0)!.state(1)).toBe("relay");
    expect(v.meshes.get(0)!.outgoing()).toBeNull();
    expect(v.meshes.get(0)!.available()).toBe(false);
  });

  it("shows a chat message once, whether it came over the link, by the server, or both", async () => {
    const v = visit([0, 1, 2]);
    await v.rounds(6);
    const sent = v.meshes.get(0)!.say("  Salut   tout le monde !  ");
    expect(sent).toMatchObject({ text: "Salut tout le monde !" });
    // Over the links at once.
    expect(v.heard.get(1)!.said).toEqual([[0, sent]]);
    // And in the presence post: read again by the server path, shown no second time.
    expect(v.meshes.get(0)!.outgoing()?.said).toEqual([sent]);
    await v.rounds(2);
    expect(v.heard.get(1)!.said).toHaveLength(1);
    expect(v.heard.get(2)!.said).toHaveLength(1);
    // The copy leaves the post after 20 s.
    v.wait(MESH.saidFor + 1);
    await v.round();
    expect(v.meshes.get(0)!.outgoing()?.said).toEqual([]);
  });

  it("carries the chat through the server for a pair that cannot link", async () => {
    const v = visit([0, 1]);
    v.net.block(true);
    await v.rounds(4);
    v.meshes.get(1)!.say("Tu m’entends ?");
    await v.round();
    expect(v.heard.get(0)!.said.map(([seat, m]) => [seat, m.text])).toEqual([[1, "Tu m’entends ?"]]);
  });

  it("cuts a long message, refuses an empty one, and keeps the last five in the post", async () => {
    const v = visit([0, 1]);
    await v.rounds(5);
    const lea = v.meshes.get(0)!;
    expect(lea.say("   ")).toBeNull();
    expect(lea.say("x".repeat(500))?.text).toHaveLength(240);
    for (let i = 0; i < 7; i += 1) lea.say(`message ${i}`);
    expect(lea.outgoing()?.said.map((m) => m.text)).toEqual(["message 2", "message 3", "message 4", "message 5", "message 6"]);
    expect(v.heard.get(1)!.said).toHaveLength(8);
  });

  it("gives the microphone to every link, the open ones and the next", async () => {
    const v = visit([0, 1]);
    v.meshes.get(0)!.setMic("léa's voice");
    await v.rounds(5);
    expect(v.heard.get(1)!.voices).toEqual([[0, "léa's voice"]]);
    // The link closes: the voice goes.
    v.leave(0);
    await v.round();
    expect(v.heard.get(1)!.voices.at(-1)).toEqual([0, null]);
  });

  it("makes peer ids the server accepts", () => {
    for (let i = 0; i < 20; i += 1) expect(newPeerId()).toMatch(/^[a-z0-9]{12}$/);
  });
});
