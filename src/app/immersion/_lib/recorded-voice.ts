// The museum's recorded voices: the receptionist's lines (scripts/voice-receptionist.mjs, public/voix/accueil/)
// and the voice of the five rooms (scripts/voice-rooms.mjs, public/voix/salles/), recorded once by the team and
// served by the museum like any picture. Nothing is generated or sent anywhere while visiting. A sentence that
// has no recording is said by the engine underneath (the device's voice).
//
// Each of the receptionist's recordings comes with the shape of the mouth along it (the time each letter is
// said), so her lips follow what she says instead of a mere rhythm.

import { clientLogger } from "@/lib/logger/client";
import recordings from "./voix-accueil.json";
import roomRecordings from "./voix-salles.json";
import type { VoiceEngine } from "./narrator";

/** P lips closed (p, b, m) · A open · E spread · O round · U small and round · _ a consonant · . closed. */
export type MouthShape = "P" | "A" | "E" | "O" | "U" | "_" | ".";
/** `mouth` only for the receptionist, whose lips follow it. */
export type Recording = { file: string; seconds: number; mouth?: [number, string][] };
export type RecordingSet = { voice: { name: string; id: string; model: string; recorded: string } | null; sentences: Record<string, Recording> };

// JSON gives the mouth tracks as plain arrays: recorded-voice.test.ts checks their shape.
export const RECORDINGS = recordings as unknown as RecordingSet;
/** The rooms' voice: their welcomes and the exhibits' descriptions, as far as they have been recorded. */
export const ROOM_RECORDINGS = roomRecordings as unknown as RecordingSet;
/** Every recording the visit can play. */
export const ALL_RECORDINGS: RecordingSet = { voice: RECORDINGS.voice, sentences: { ...ROOM_RECORDINGS.sentences, ...RECORDINGS.sentences } };

const SHAPES = new Set<string>(["P", "A", "E", "O", "U", "_", "."]);

/** The shape of the mouth `ms` milliseconds into a recording: the last change at or before that moment. */
export function mouthAt(track: readonly [number, string][], ms: number): MouthShape {
  let shape = ".";
  for (const [at, next] of track) {
    if (at > ms) break;
    shape = next;
  }
  return (SHAPES.has(shape) ? shape : ".") as MouthShape;
}

/** A voice engine that plays the recordings it has, and hands any other sentence to `fallback`. */
export type RecordedVoice = VoiceEngine & {
  /** The shape of the mouth right now, while a recording is heard; null otherwise. */
  mouth(): MouthShape | null;
};

export function recordedVoice(fallback: VoiceEngine, set: RecordingSet = ALL_RECORDINGS): RecordedVoice {
  const available = typeof window !== "undefined" && typeof Audio !== "undefined";
  /** One player per recording, made on first use and kept, so a line said again starts at once. */
  const players = new Map<string, HTMLAudioElement>();
  let playing: { audio: HTMLAudioElement; track: [number, string][] } | null = null;

  const player = (recording: Recording) => {
    let audio = players.get(recording.file);
    if (!audio) {
      audio = new Audio(recording.file);
      audio.preload = "auto";
      players.set(recording.file, audio);
    }
    return audio;
  };

  return {
    ready: () => fallback.ready() || (available && Object.keys(set.sentences).length > 0),
    say(sentence, volume, done) {
      const recording = available ? set.sentences[sentence] : undefined;
      if (!recording) return fallback.say(sentence, volume, done);
      const audio = player(recording);
      let over = false;
      let cutFallback: (() => void) | null = null;
      const finish = (said: boolean) => {
        if (over) return;
        over = true;
        audio.onended = null;
        audio.onerror = null;
        if (playing?.audio === audio) playing = null;
        done(said);
      };
      // A file that cannot be played (offline, blocked) gives the sentence to the device's voice.
      const instead = (error: unknown) => {
        if (over) return;
        audio.onended = null;
        audio.onerror = null;
        if (playing?.audio === audio) playing = null;
        clientLogger.warn("Musée · Immersion", "Voix enregistrée indisponible : la voix de l’appareil prend le relais", {
          fichier: recording.file,
          raison: error instanceof Error ? error.message : String(error),
        });
        cutFallback = fallback.say(sentence, volume, (said) => finish(said));
      };
      audio.currentTime = 0;
      audio.volume = Math.min(1, Math.max(0, volume));
      audio.onended = () => finish(true);
      audio.onerror = () => instead(audio.error?.message ?? "erreur de lecture");
      playing = { audio, track: recording.mouth ?? [] };
      audio.play().catch(instead);
      return () => {
        over = true;
        audio.onended = null;
        audio.onerror = null;
        audio.pause();
        cutFallback?.();
        if (playing?.audio === audio) playing = null;
      };
    },
    mouth() {
      if (!playing || playing.audio.paused) return null;
      return mouthAt(playing.track, playing.audio.currentTime * 1000);
    },
  };
}
