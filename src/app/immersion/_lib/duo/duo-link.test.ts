import { describe, expect, it, vi } from "vitest";
import { VISIT_TIMES, nextDelay, type Companion } from "../visite";
import { ServerClock, createDuoLink } from "./duo-link";
import type { DuoPost } from "./duo-rules";

const post = (phase: DuoPost["phase"], guest = 1): DuoPost => ({
  v: 1,
  header: { match: "a1b2c3d4e5f6", host: 0, guest, slow: false, startAt: 0 },
  phase,
  paddle: { x: 400, w: 120 },
  balls: [],
  facts: [],
  pauses: [],
  slow: false,
});
const companion = (seat: number, name: string, age: number, game?: DuoPost): Companion => ({
  seat,
  name,
  age,
  area: "mur",
  x: 0,
  y: 0,
  z: 0,
  yaw: 0,
  walking: false,
  running: false,
  sliding: false,
  light: "off",
  ...(game ? { game } : {}),
});

describe("the server's clock", () => {
  it("uses the reply with the shortest round trip", () => {
    const clock = new ServerClock();
    // Sent at 0, back at 400 (slow): the server said 10 000 → offset ≈ 9 800.
    clock.sample(0, 400, 10_000);
    // Sent at 1000, back at 1040: the server said 11_220 → offset 10_200, and this one is trusted.
    clock.sample(1000, 1040, 11_220);
    clock.sample(2000, 2300, 12_000);
    expect(clock.now(3000)).toBe(13_200);
  });
  it("forgets samples older than the last 20", () => {
    const clock = new ServerClock();
    clock.sample(0, 2, 1000);
    for (let i = 1; i <= 20; i += 1) clock.sample(i * 100, i * 100 + 50, i * 100 + 25 + 5000);
    expect(clock.now(10_000)).toBe(15_000);
  });
  it("knows nothing before the first reply", () => {
    expect(new ServerClock().ready()).toBe(false);
  });
});

describe("the duo link", () => {
  it("is fast only while a match is published, and the presence loop then waits 150 ms", () => {
    const link = createDuoLink({ me: 0, myName: "Léa", local: () => 0 });
    expect(link.fast()).toBe(false);
    link.publish(post("invite"));
    expect(link.fast()).toBe(true);
    expect(link.outgoing()).toEqual(post("invite"));
    expect(nextDelay(false, false, true)).toBe(VISIT_TIMES.duo);
    expect(VISIT_TIMES.duo).toBe(150);
    // A hidden tab stays slow: its match is paused anyway.
    expect(nextDelay(true, true, true)).toBe(VISIT_TIMES.hidden);
    link.publish(null);
    expect(link.fast()).toBe(false);
  });

  it("urgent asks the loop to send at once", () => {
    const link = createDuoLink({ me: 0, myName: "Léa", local: () => 0 });
    const send = vi.fn();
    const direct = vi.fn();
    const off = link.onUrgent(send);
    link.onUrgent(direct);
    link.urgent();
    expect(send).toHaveBeenCalledTimes(1);
    expect(direct).toHaveBeenCalledTimes(1);
    off();
    link.urgent();
    expect(send).toHaveBeenCalledTimes(1);
    expect(direct).toHaveBeenCalledTimes(2);
  });

  it("with the partner on the direct link, hears their posts at once and no longer hurries the server", () => {
    let local = 1000;
    const link = createDuoLink({ me: 0, myName: "Léa", local: () => local });
    link.hear([companion(1, "Sami", 100)], { sentAt: 950, receivedAt: 1000, now: 50_000, duo: true });
    link.publish(post("play"));
    expect(link.fast()).toBe(true);
    link.setDirect((seat) => seat === 1);
    expect(link.fast()).toBe(false);
    link.hearDirect(1, post("play"), 50_400);
    expect(link.heard(1)).toEqual({ post: post("play"), at: 50_400 });
    expect(link.reached()).toBe(50_400);
    // An older copy by the server does not replace it; an older direct one neither.
    link.hear([companion(1, "Sami", 300, post("invite"))], { sentAt: 1000, receivedAt: 1040, now: 50_500, duo: true });
    link.hearDirect(1, post("over"), 50_300);
    expect(link.heard(1)?.post?.phase).toBe("play");
    // Nor does a copy the server stamped later: it left Sami's browser before the direct post did.
    link.hear([companion(1, "Sami", 10, post("invite"))], { sentAt: 1000, receivedAt: 1040, now: 50_600, duo: true });
    expect(link.heard(1)?.post?.phase).toBe("play");
    // The direct link gone quiet for a second: the server is followed again, and then the direct link again.
    local = 2100;
    link.hear([companion(1, "Sami", 10, post("over"))], { sentAt: 2050, receivedAt: 2100, now: 51_700, duo: true });
    expect(link.heard(1)).toEqual({ post: post("over"), at: 51_690 });
    link.hearDirect(1, post("leave"), 51_650);
    expect(link.heard(1)?.post?.phase).toBe("leave");
    // A match with someone else (seat 2) still goes by the server.
    link.publish(post("play", 2));
    expect(link.fast()).toBe(true);
  });

  it("gives each partner's post with when it was sent, in server time", () => {
    let local = 1000;
    const link = createDuoLink({ me: 1, myName: "Sami", local: () => local });
    link.hear([companion(0, "Léa", 120, post("invite"))], { sentAt: 950, receivedAt: 1000, now: 50_000, duo: true });
    expect(link.heard(0)).toEqual({ post: post("invite"), at: 49_880 });
    expect(link.name(0)).toBe("Léa");
    expect(link.name(1)).toBe("Sami");
    expect(link.available()).toBe(true);
    expect(link.now()).toBe(50_025);
    expect(link.reached()).toBe(50_000);
    // An older copy (more age) does not replace a newer one; a reply without a game keeps the last one heard.
    local = 1200;
    link.hear([companion(0, "Léa", 400, post("play"))], { sentAt: 1150, receivedAt: 1200, now: 50_200, duo: true });
    expect(link.heard(0)?.post?.phase).toBe("invite");
    link.hear([companion(0, "Léa", 30)], { sentAt: 1350, receivedAt: 1400, now: 50_400, duo: true });
    expect(link.heard(0)?.at).toBe(49_880);
    expect(link.heard(2)).toBeNull();
  });

  it("lists the invitations meant for this visitor", () => {
    const link = createDuoLink({ me: 1, myName: "Sami", local: () => 0 });
    link.hear([companion(0, "Léa", 0, post("invite", 1)), companion(2, "Inès", 0, post("invite", 3))], { sentAt: 0, receivedAt: 10, now: 1000, duo: true });
    expect(link.invitations().map((i) => i.seat)).toEqual([0]);
    expect(link.present().map((p) => p.name)).toEqual(["Léa", "Inès"]);
  });

  it("says the duo is off when the server does", () => {
    const link = createDuoLink({ me: 1, myName: "Sami", local: () => 0 });
    link.hear([], { sentAt: 0, receivedAt: 10, now: 1000, duo: false });
    expect(link.available()).toBe(false);
  });
});
