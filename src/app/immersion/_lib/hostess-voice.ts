// The hostesses' own voices: their lines recorded once by the team (scripts/voice-hostesses.mjs, ElevenLabs, run
// by hand) and served by the museum from public/voix/hotesse-mur/ and public/voix/hotesse-casino/, with the shape
// of the mouth along each sentence. One file per speaker, like the guard's (guard-voice.ts). Until their lines
// are recorded, the files are empty and the device's voice says them.

import mur from "./voix-hotesse-mur.json";
import casino from "./voix-hotesse-casino.json";
import type { RecordingSet } from "./recorded-voice";

export const HOSTESS_RECORDINGS: readonly RecordingSet[] = [mur as unknown as RecordingSet, casino as unknown as RecordingSet];

/** One set of recordings for the narrator: `base` and the hostesses', each sentence its own file. */
export function withHostessVoices(base: RecordingSet, sets: readonly RecordingSet[] = HOSTESS_RECORDINGS): RecordingSet {
  return { voice: base.voice, sentences: Object.assign({}, base.sentences, ...sets.map((set) => set.sentences)) };
}
