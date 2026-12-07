// The real connections of the direct link: one RTCPeerConnection per companion (browser only). One negotiation
// sets up everything a link will ever carry: two data channels and one audio line. The microphone is switched
// on and off on that line later (replaceTrack), without negotiating again.

import type { Channel, Peer, PeerEvents, PeerFactory } from "./mesh";

/**
 * Where a browser asks « what is my address seen from outside? » so that two visitors behind home routers can
 * reach each other. Cloudflare's public STUN server: free, no account; it sees the visitor's IP address and
 * nothing of the visit. Declared in conforme/_lib/legal.ts.
 */
export const STUN_SERVER = "stun:stun.cloudflare.com:3478";

/** How long a browser may take to list its addresses before its description is posted as it is (ms). */
const GATHER = 2000;
/** An `etat` message is skipped rather than queued behind this much unsent data (bytes). */
const BUSY = 64_000;

export function directLinkSupported(): boolean {
  return typeof RTCPeerConnection === "function";
}

export const rtcFactory: PeerFactory = (events: PeerEvents): Peer => {
  const pc = new RTCPeerConnection({ iceServers: [{ urls: STUN_SERVER }] });
  const channels: Partial<Record<Channel, RTCDataChannel>> = {};
  let mic: MediaStreamTrack | null = null;
  let opened = false;
  let over = false;

  const end = () => {
    if (over) return;
    over = true;
    events.closed();
  };
  const wire = (channel: RTCDataChannel) => {
    if (channel.label !== "etat" && channel.label !== "texte") return;
    channels[channel.label] = channel;
    channel.onopen = () => {
      if (!opened && channels.etat?.readyState === "open" && channels.texte?.readyState === "open") {
        opened = true;
        events.open();
      }
    };
    channel.onclose = end;
    channel.onmessage = (event) => {
      if (typeof event.data === "string") events.message(channel.label as Channel, event.data);
    };
  };
  pc.ondatachannel = (event) => wire(event.channel);
  pc.onconnectionstatechange = () => {
    if (pc.connectionState === "failed" || pc.connectionState === "closed") end();
  };
  pc.ontrack = (event) => events.track(event.streams[0] ?? new MediaStream([event.track]));

  const audioSender = () => pc.getTransceivers().find((t) => t.receiver.track.kind === "audio")?.sender ?? null;
  const giveMic = () => {
    // A refusal here only means no voice on this link: the rest of the link goes on.
    void audioSender()?.replaceTrack(mic).catch(() => {});
  };
  /** Its addresses listed (or the time is up): the description can be posted whole, in one message. */
  const gathered = () =>
    new Promise<void>((resolve) => {
      if (pc.iceGatheringState === "complete") return resolve();
      const timer = setTimeout(resolve, GATHER);
      pc.addEventListener("icegatheringstatechange", () => {
        if (pc.iceGatheringState !== "complete") return;
        clearTimeout(timer);
        resolve();
      });
    });

  return {
    async offer() {
      wire(pc.createDataChannel("etat", { ordered: false, maxRetransmits: 0 }));
      wire(pc.createDataChannel("texte"));
      pc.addTransceiver("audio", { direction: "sendrecv" });
      giveMic();
      await pc.setLocalDescription(await pc.createOffer());
      await gathered();
      return pc.localDescription?.sdp ?? "";
    },
    async answer(offer) {
      await pc.setRemoteDescription({ type: "offer", sdp: offer });
      // Both ways, even with the microphone off for now: it can then be turned on without a new negotiation.
      for (const t of pc.getTransceivers()) if (t.receiver.track.kind === "audio") t.direction = "sendrecv";
      giveMic();
      await pc.setLocalDescription(await pc.createAnswer());
      await gathered();
      return pc.localDescription?.sdp ?? "";
    },
    async accept(answer) {
      await pc.setRemoteDescription({ type: "answer", sdp: answer });
    },
    send(channel, data) {
      const c = channels[channel];
      if (!c || c.readyState !== "open") return false;
      if (channel === "etat" && c.bufferedAmount > BUSY) return false;
      try {
        c.send(data);
        return true;
      } catch {
        // Closing under our feet: the mesh hears `closed` and takes the server path.
        return false;
      }
    },
    setMic(track) {
      mic = (track as MediaStreamTrack | null) ?? null;
      giveMic();
    },
    close() {
      over = true;
      pc.close();
    },
  };
};

/** Asks for the microphone (the browser shows its own question). Echo and noise are the browser's to remove. */
export async function openMicrophone(): Promise<MediaStream> {
  return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false });
}
