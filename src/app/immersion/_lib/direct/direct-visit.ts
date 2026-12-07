// The direct link at work in a shared visit: what goes over it and what is done with what comes back. Poses
// (15 a second while moving), this player's side of « Le Mur à deux » (30 a second, and at once on a save),
// the chat, and who has their microphone open. Browser only: the page starts it with the visit.

import { clientLogger } from "@/lib/logger/client";
import type { DuoChannel } from "../duo/duo-link";
import type { DirectSignals } from "../visite-client";
import { checkGame, checkPose, type Companion, type Pose, type Said } from "../visite";
import { createMesh, newPeerId, type LinkState, type PeerFactory } from "./mesh";
import { directLinkSupported, openMicrophone, rtcFactory } from "./rtc";

const COMPONENT = "Musée · Lien direct";
/** Between two poses while moving, and while standing still (ms). */
const POSE_EVERY = 66;
const POSE_STILL = 1000;
/** Between two game posts while it changes, and while it does not (ms). */
const GAME_EVERY = 33;
const GAME_SAME = 250;

export type MicAnswer = "on" | "off" | "refused" | "unavailable";

export type DirectVisit = {
  signals: DirectSignals;
  /** The server carries signals and this browser can link: the chat and the voice are offered. */
  available(): boolean;
  state(seat: number): LinkState;
  micOf(seat: number): boolean;
  /** Opens or closes this visitor's microphone (the browser asks them the first time). */
  setMic(on: boolean): Promise<MicAnswer>;
  say(text: string): Said | null;
  stop(): void;
};

const same = (a: Pose | null, b: Pose) =>
  a !== null && a.area === b.area && Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < 0.005 && Math.abs(a.yaw - b.yaw) < 0.005 && a.light === b.light && a.sliding === b.sliding && a.walking === b.walking;

export function startDirectVisit(options: {
  me: number;
  duo: DuoChannel;
  pose: () => Pose | null;
  /** A companion's pose, straight from their browser. */
  posed: (seat: number, pose: Pose, receivedAt: number) => void;
  events: {
    /** A link, a microphone or the availability changed. */
    change(): void;
    said(seat: number, said: Said): void;
    /** A companion's voice (a MediaStream), or null when it is gone. */
    voice(seat: number, stream: MediaStream | null): void;
  };
  factory?: PeerFactory;
}): DirectVisit {
  const { duo, events } = options;
  const supported = options.factory !== undefined || directLinkSupported();
  const mics = new Map<number, boolean>();
  /** The number of the last pose taken from each seat: the channel may deliver two out of order. */
  const posesSeen = new Map<number, number>();
  let posesSent = 0;
  const listeners = new Set<() => void>();
  let present: number[] = [];
  let stream: MediaStream | null = null;
  let stopped = false;

  const mesh = createMesh({
    me: options.me,
    id: newPeerId(),
    factory: options.factory ?? rtcFactory,
    now: () => performance.now(),
    events: {
      change() {
        // Whoever just linked up learns at once whether this microphone is open, and where this visitor stands.
        mesh.send(null, "texte", { k: "v", on: stream !== null });
        lastPose = null;
        // A link that is no longer there: its next one (a page reloaded) counts its poses from the start again.
        for (const seat of [...posesSeen.keys()]) if (mesh.state(seat) !== "direct") posesSeen.delete(seat);
        events.change();
      },
      message(seat, channel, message) {
        if (!message || typeof message !== "object") return;
        const m = message as Record<string, unknown>;
        if (m.k === "p") {
          const pose = checkPose(m.pose);
          if (!pose) return;
          if (typeof m.n === "number") {
            if (m.n <= (posesSeen.get(seat) ?? 0)) return;
            posesSeen.set(seat, m.n);
          }
          options.posed(seat, pose, performance.now());
        } else if (m.k === "g" && typeof m.at === "number" && Number.isFinite(m.at)) {
          const post = checkGame(m.post);
          if (post && post !== "invalid") duo.hearDirect(seat, post, m.at);
        } else if (m.k === "v" && channel === "texte") {
          mics.set(seat, m.on === true);
          events.change();
        }
      },
      said: (seat, said) => events.said(seat, said),
      voice(seat, voice) {
        if (!voice) mics.delete(seat);
        events.voice(seat, (voice as MediaStream | null) ?? null);
      },
      signal() {
        for (const send of listeners) send();
      },
      trouble: (step, error) => clientLogger.warn(COMPONENT, "Lien direct impossible avec un visiteur", { step, error: error instanceof Error ? error.message : String(error) }),
    },
  });
  duo.setDirect((seat) => mesh.state(seat) === "direct");

  let lastPose: Pose | null = null;
  let lastPoseAt = 0;
  const poseTimer = window.setInterval(() => {
    const pose = options.pose();
    if (!pose) return;
    const now = performance.now();
    if (same(lastPose, pose) && now - lastPoseAt < POSE_STILL) return;
    if (mesh.send(null, "etat", { k: "p", n: (posesSent += 1), pose })) {
      lastPose = pose;
      lastPoseAt = now;
    }
  }, POSE_EVERY);

  let lastGame = "";
  let lastGameAt = 0;
  const sendGame = (force: boolean) => {
    const post = duo.outgoing();
    if (!post) return;
    const data = JSON.stringify(post);
    const now = performance.now();
    if (!force && data === lastGame && now - lastGameAt < GAME_SAME) return;
    if (mesh.send(null, "etat", { k: "g", post, at: duo.now() })) {
      lastGame = data;
      lastGameAt = now;
    }
  };
  const gameTimer = window.setInterval(() => sendGame(false), GAME_EVERY);
  const offUrgent = duo.onUrgent(() => sendGame(true));

  const closeMic = () => {
    for (const track of stream?.getTracks() ?? []) track.stop();
    stream = null;
    mesh.setMic(null);
  };

  return {
    signals: {
      outgoing: () => (supported ? mesh.outgoing() : null),
      hear(companions: Companion[], on) {
        const was = mesh.available();
        present = companions.filter((c) => c.age < 8000).map((c) => c.seat);
        mesh.hear(companions, on && supported);
        if (was !== mesh.available()) events.change();
      },
      hurry: () => mesh.busy(),
      relaxed: () => present.length > 0 && present.every((seat) => mesh.state(seat) === "direct"),
      onSignal(send) {
        listeners.add(send);
        return () => listeners.delete(send);
      },
    },
    available: () => supported && mesh.available(),
    state: (seat) => mesh.state(seat),
    micOf: (seat) => mics.get(seat) === true,
    async setMic(on) {
      if (!on) {
        closeMic();
        mesh.send(null, "texte", { k: "v", on: false });
        return "off";
      }
      if (stream) return "on";
      if (!navigator.mediaDevices?.getUserMedia) return "unavailable";
      try {
        const opened = await openMicrophone();
        if (stopped) {
          for (const track of opened.getTracks()) track.stop();
          return "off";
        }
        stream = opened;
        mesh.setMic(opened.getAudioTracks()[0] ?? null);
        mesh.send(null, "texte", { k: "v", on: true });
        return "on";
      } catch (error) {
        // Refused by the visitor or by the device: said in the page, and kept for the team.
        clientLogger.warn(COMPONENT, "Microphone refusé ou indisponible", { error: error instanceof Error ? error.name : String(error) });
        return "refused";
      }
    },
    say: (text) => mesh.say(text),
    stop() {
      stopped = true;
      window.clearInterval(poseTimer);
      window.clearInterval(gameTimer);
      offUrgent();
      closeMic();
      duo.setDirect(() => false);
      mesh.close();
    },
  };
}
