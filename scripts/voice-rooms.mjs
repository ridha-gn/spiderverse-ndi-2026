// Records the voice of the museum's five rooms once, with ElevenLabs, as plain audio files served by the museum
// itself, the same way as the receptionist's lines (voice-receptionist.mjs).
//
// The visit never calls ElevenLabs: no key in the site, no paid service at run time, nothing sent anywhere
// while visiting. This script is run by hand, by a team member who has an ElevenLabs account, and its
// results are committed: public/voix/salles/*.mp3 and src/app/immersion/_lib/voix-salles.json (which file
// says which sentence). A sentence without a recording is still said by the device's voice.
//
// What it records is read from the museum's own texts (src/app/immersion/_lib/narration.ts), sentence by
// sentence, exactly as the narrator cuts them:
//   welcomes   the welcome said when the visitor walks into each of the five rooms (about 520 characters)
//   all        those, and every exhibit's « Écouter la description », each souvenir du futur both still
//              fading and saved (about 29 000 characters: check your plan with `count` first)
//
// The key is read from the environment or from .env.elevenlabs (git-ignored), and never printed or written:
//   PowerShell:  $env:ELEVENLABS_API_KEY = "…"   (in your own terminal)
//
//   node scripts/voice-rooms.mjs count [welcomes|all]
//       Free, no key needed: how many sentences and characters, and how many are still to record.
//   node scripts/voice-rooms.mjs sample [<voice_id>]
//       One room welcome (about 100 characters), to hear the voice before recording everything.
//   node scripts/voice-rooms.mjs make welcomes|all [<voice_id> [<public_owner_id>]]
//       Records what is missing. The voice is the receptionist's (voix-accueil.json) unless another is given.
//       The manifest is saved after every sentence: if the plan's characters run out, run it again later
//       and it carries on where it stopped. Another voice starts again from the beginning.

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { registerHooks } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const API = "https://api.elevenlabs.io";
const MODEL = "eleven_multilingual_v2";
const FORMAT = "mp3_44100_96";
const AUDIO_DIR = join(ROOT, "public", "voix", "salles");
const MANIFEST = join(ROOT, "src", "app", "immersion", "_lib", "voix-salles.json");
const HOST_MANIFEST = join(ROOT, "src", "app", "immersion", "_lib", "voix-accueil.json");
// A guide who takes their time: steadier than the receptionist, so long descriptions stay easy to follow.
const SETTINGS = { stability: 0.55, similarity_boost: 0.8, style: 0.15, use_speaker_boost: true, speed: 0.95 };

// The museum's texts are TypeScript: Node reads them directly, once "@/…" points at src/.
registerHooks({
  resolve: (specifier, context, next) =>
    next(specifier.startsWith("@/") ? pathToFileURL(join(ROOT, "src", `${specifier.slice(2)}.ts`)).href : specifier, context),
});
const source = (path) => import(pathToFileURL(join(ROOT, "src", path)).href);

/** Every sentence the rooms' voice says, once each, with the file it is recorded in. */
async function roomSentences(scope) {
  const { ROOM_WELCOMES, exhibitNarration, sentences } = await source("app/immersion/_lib/narration.ts");
  const { EXHIBITS, QUESTIONS } = await source("content/museum.ts");
  const list = [];
  const seen = new Set();
  const add = (owner, said) =>
    said.forEach((sentence, i) => {
      if (seen.has(sentence)) return; // « Fait réel. », « Année 2014. »…: one file for all who say it
      seen.add(sentence);
      list.push({ sentence, file: `${owner}-${i + 1}.mp3` });
    });
  for (const [room, text] of Object.entries(ROOM_WELCOMES)) add(`${room}-bienvenue`, sentences(text));
  if (scope === "all") {
    for (const exhibit of EXHIBITS) {
      const question = QUESTIONS.find((q) => q.restores === exhibit.id);
      add(exhibit.id, exhibitNarration(exhibit, { saved: true, question }));
      add(`${exhibit.id}-efface`, exhibitNarration(exhibit, { saved: false, question }));
    }
  }
  return list;
}

async function readJson(path, fallback) {
  try {
    return JSON.parse(await readFile(path, "utf8"));
  } catch {
    return fallback;
  }
}

const [mode, arg1, arg2, arg3] = process.argv.slice(2);
const scopeOf = (word) => (word === "all" ? "all" : "welcomes");

if (mode === "count") {
  const list = await roomSentences(scopeOf(arg1));
  const done = (await readJson(MANIFEST, { sentences: {} })).sentences;
  const missing = list.filter((s) => !done[s.sentence]);
  const chars = (l) => l.reduce((n, s) => n + s.sentence.length, 0);
  console.log(`${scopeOf(arg1)}: ${list.length} sentences, ${chars(list)} characters; still to record: ${missing.length} sentences, ${chars(missing)} characters.`);
  process.exit(0);
}

/** The key: from the environment, or from a line `ELEVENLABS_API_KEY=…` in `.env.elevenlabs` (git-ignored, like every .env file). */
async function readKey() {
  if (process.env.ELEVENLABS_API_KEY?.trim()) return process.env.ELEVENLABS_API_KEY.trim();
  try {
    const file = await readFile(join(ROOT, ".env.elevenlabs"), "utf8");
    return file.match(/^\s*ELEVENLABS_API_KEY\s*=\s*"?([^"\r\n]+)"?/m)?.[1]?.trim();
  } catch {
    return undefined;
  }
}
const key = await readKey();
if (!key) {
  console.error("No ElevenLabs key: set ELEVENLABS_API_KEY in this terminal, or put the line ELEVENLABS_API_KEY=… in .env.elevenlabs.");
  process.exit(1);
}

async function call(path, init = {}) {
  const response = await fetch(API + path, { ...init, headers: { "xi-api-key": key, "content-type": "application/json", ...(init.headers ?? {}) } });
  if (!response.ok) throw new Error(`${init.method ?? "GET"} ${path} → ${response.status} ${(await response.text()).slice(0, 300)}`);
  return response.json();
}

async function subscription() {
  try {
    const s = await call("/v1/user/subscription");
    console.log(`Plan: ${s.tier} · characters used ${s.character_count} / ${s.character_limit}`);
  } catch (error) {
    console.log(`(Could not read the plan: ${error.message})`);
  }
}

async function ensureVoice(voiceId, ownerId) {
  const found = (await call("/v1/voices")).voices.find((v) => v.voice_id === voiceId);
  if (found) return found.name;
  if (!ownerId) throw new Error("This voice is not in your account: give its public_owner_id too (see `voice-receptionist.mjs voices`).");
  const added = await call(`/v1/voices/add/${ownerId}/${voiceId}`, { method: "POST", body: JSON.stringify({ new_name: "Musée — salles" }) });
  console.log(`Added the library voice to your account (${added.voice_id}).`);
  return "Musée — salles";
}

async function speak(voiceId, text, previous, next) {
  const body = { text, model_id: MODEL, voice_settings: SETTINGS, previous_text: previous || undefined, next_text: next || undefined };
  const result = await call(`/v1/text-to-speech/${voiceId}/with-timestamps?output_format=${FORMAT}`, { method: "POST", body: JSON.stringify(body) });
  const align = result.alignment ?? result.normalized_alignment;
  return { audio: Buffer.from(result.audio_base64, "base64"), seconds: align.character_end_times_seconds.at(-1) ?? 0 };
}

const hostVoice = (await readJson(HOST_MANIFEST, { voice: null })).voice?.id;

if (mode === "sample") {
  const voiceId = arg1 ?? hostVoice;
  await ensureVoice(voiceId, arg2);
  const [first] = await roomSentences("welcomes");
  const { audio } = await speak(voiceId, first.sentence);
  const out = resolve(ROOT, "..", "..", `voix-salles-essai-${voiceId}.mp3`);
  await writeFile(out, audio);
  console.log(`Sample « ${first.sentence} » → ${out}`);
  await subscription();
} else if (mode === "make" && (arg1 === "welcomes" || arg1 === "all")) {
  const voiceId = arg2 ?? hostVoice;
  if (!voiceId) throw new Error("No voice: give a voice_id (the receptionist's could not be read).");
  const name = await ensureVoice(voiceId, arg3);
  const list = await roomSentences(arg1);
  const before = await readJson(MANIFEST, { voice: null, sentences: {} });
  // Same voice: keep what is already recorded. Another voice: everything is recorded again.
  const manifest = before.voice?.id === voiceId ? before : { voice: null, sentences: {} };
  manifest.voice = { name, id: voiceId, model: MODEL, recorded: new Date().toISOString().slice(0, 10) };
  await mkdir(AUDIO_DIR, { recursive: true });
  const all = list.map((s) => s.sentence);
  let n = 0;
  for (const [at, { sentence, file }] of list.entries()) {
    if (manifest.sentences[sentence]) continue;
    const { audio, seconds } = await speak(voiceId, sentence, all[at - 1], all[at + 1]);
    await writeFile(join(AUDIO_DIR, file), audio);
    manifest.sentences[sentence] = { file: `/voix/salles/${file}`, seconds: Math.round(seconds * 100) / 100 };
    await writeFile(MANIFEST, `${JSON.stringify(manifest, null, 2)}\n`);
    n += 1;
    console.log(`${file}  ${seconds.toFixed(2)} s  « ${sentence} »`);
  }
  console.log(`${n} new sentences → public/voix/salles/, manifest → src/app/immersion/_lib/voix-salles.json`);
  await subscription();
} else {
  console.log("Usage: node scripts/voice-rooms.mjs count [welcomes|all] | sample [<voice_id>] | make welcomes|all [<voice_id> [<public_owner_id>]]");
}
