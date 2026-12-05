// The guard's own voice: his lines recorded once by the team (scripts/voice-guard.mjs, ElevenLabs, run by hand)
// and served by the museum from public/voix/garde/, with the shape of the mouth along each sentence. Kept apart
// from the receptionist's recordings (voix-accueil.json): one file per speaker. Until his lines are recorded,
// voix-garde.json is empty and the device's voice says them.

import guard from "./voix-garde.json";
import type { RecordingSet } from "./recorded-voice";

export const GUARD_RECORDINGS = guard as unknown as RecordingSet;

/** One set of recordings for the narrator: `base` (the receptionist's) and the guard's, each sentence its own file. */
export function withGuardVoice(base: RecordingSet, guardSet: RecordingSet = GUARD_RECORDINGS): RecordingSet {
  return { voice: base.voice, sentences: { ...base.sentences, ...guardSet.sentences } };
}
