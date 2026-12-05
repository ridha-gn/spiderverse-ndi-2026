// Records the receptionist's lines once, with ElevenLabs, as plain audio files served by the museum itself.
//
// The visit never calls ElevenLabs: no key in the site, no paid service at run time, nothing sent anywhere
// while visiting. This script is run by hand, by a team member who has an ElevenLabs account, and its
// results are committed: public/voix/accueil/*.mp3 and src/app/immersion/_lib/voix-accueil.json (which
// file says which sentence, how long it lasts, and the shape of the mouth along it, for the lip-sync).
//
// The key is read from the environment or from .env.elevenlabs (git-ignored), and never printed or written:
//   PowerShell:  $env:ELEVENLABS_API_KEY = "…"   (in your own terminal)
//
//   node scripts/voice-receptionist.mjs voices
//       Free (uses no characters): lists your account's voices and the most used native French female
//       voices of the ElevenLabs library, and writes voix-candidates.html to listen to their previews.
//   node scripts/voice-receptionist.mjs sample <voice_id> [<public_owner_id>]
//       One short sentence with that voice (about 60 characters), to hear it before recording everything.
//   node scripts/voice-receptionist.mjs make <voice_id> [<public_owner_id>]
//       Records the sentences of HOST_LINES and CHECK_IN_LINES (about 900 characters). With the voice already
//       recorded in voix-accueil.json, only the missing sentences are recorded.
//   node scripts/voice-receptionist.mjs make same
//       The missing sentences only, with the voice already in voix-accueil.json (the new check-in lines).
//   node scripts/voice-receptionist.mjs make auto
//       The same, with the most used native French female voice of the library that suits a welcome desk.
//
// A voice of the shared library is first added to your account ("public_owner_id" comes from `voices`).

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const API = "https://api.elevenlabs.io";
const MODEL = "eleven_multilingual_v2";
const FORMAT = "mp3_44100_96";
const AUDIO_DIR = join(ROOT, "public", "voix", "accueil");
const MANIFEST = join(ROOT, "src", "app", "immersion", "_lib", "voix-accueil.json");
// Calm and warm, a little expressive: a receptionist who is glad to see you, never a radio announcer.
const SETTINGS = { stability: 0.45, similarity_boost: 0.8, style: 0.25, use_speaker_boost: true, speed: 0.95 };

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
  const response = await fetch(API + path, {
    ...init,
    headers: { "xi-api-key": key, "content-type": "application/json", ...(init.headers ?? {}) },
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`${init.method ?? "GET"} ${path} → ${response.status} ${text.slice(0, 300)}`);
  }
  return response.json();
}

/** The receptionist's lines, read from narration.ts and cut into sentences exactly as the narrator does. */
async function hostSentences() {
  const source = await readFile(join(ROOT, "src", "app", "immersion", "_lib", "narration.ts"), "utf8");
  const read = (name, count) => {
    const start = source.indexOf(`export const ${name}`);
    const block = source.slice(start, source.indexOf("} as const;", start));
    const found = [...block.matchAll(/^\s*(\w+): "(.*)",\r?$/gm)].map(([, key, text]) => ({ name: key, text }));
    if (found.length !== count) throw new Error(`Expected ${count} ${name}, found ${found.length}`);
    return found;
  };
  const lines = [...read("HOST_LINES", 5), ...read("CHECK_IN_LINES", 9)];
  const cut = (text) =>
    (text.match(/[^.!?…]+(?:[.!?…]+[")\]]*(?:[\s ]*[»”])?|$)/g) ?? []).map((s) => s.trim()).filter((s) => /[\p{L}\p{N}]/u.test(s));
  return lines.map(({ name, text }) => ({ name, sentences: cut(text) }));
}

/**
 * The mouth along a sentence, from the time each letter is said: P (lips closed: p, b, m), A (open: a),
 * E (spread: e, é, è, i), O (round: o, au, eau, on), U (rounded, small: u, ou), _ (a consonant, half open),
 * . (closed: a pause). Returned as [milliseconds, shape] pairs, only where the shape changes.
 */
export function mouthTrack(characters, starts) {
  const track = [];
  const text = characters.join("").toLowerCase();
  for (let i = 0; i < characters.length; i += 1) {
    const c = text[i];
    const next = text[i + 1] ?? "";
    let shape;
    if (/[pbm]/.test(c)) shape = "P";
    else if (c === "o" && next === "u") shape = "U";
    else if (c === "a" && next === "u") shape = "O";
    else if (/[aàâ]/.test(c)) shape = "A";
    else if (/[oôœ]/.test(c)) shape = "O";
    else if (/[uùûü]/.test(c)) shape = "U";
    else if (/[eéèêëiîïy]/.test(c)) shape = "E";
    else if (/\p{L}/u.test(c)) shape = "_";
    else shape = ".";
    const ms = Math.round(starts[i] * 1000);
    if (track.length === 0 || track[track.length - 1][1] !== shape) track.push([ms, shape]);
  }
  return track;
}

async function ensureVoice(voiceId, ownerId) {
  const mine = await call("/v1/voices");
  const found = mine.voices.find((v) => v.voice_id === voiceId);
  if (found) return found.name;
  if (!ownerId) throw new Error("This voice is not in your account: give its public_owner_id too (see `voices`).");
  const added = await call(`/v1/voices/add/${ownerId}/${voiceId}`, { method: "POST", body: JSON.stringify({ new_name: "Musée — accueil" }) });
  console.log(`Added the library voice to your account (${added.voice_id}).`);
  const again = await call("/v1/voices");
  return again.voices.find((v) => v.voice_id === added.voice_id)?.name ?? "Musée — accueil";
}

async function speak(voiceId, text, previous, next) {
  const body = { text, model_id: MODEL, voice_settings: SETTINGS, previous_text: previous || undefined, next_text: next || undefined };
  const result = await call(`/v1/text-to-speech/${voiceId}/with-timestamps?output_format=${FORMAT}`, { method: "POST", body: JSON.stringify(body) });
  const align = result.alignment ?? result.normalized_alignment;
  const audio = Buffer.from(result.audio_base64, "base64");
  const seconds = align.character_end_times_seconds.at(-1) ?? 0;
  return { audio, seconds, mouth: mouthTrack(align.characters, align.character_start_times_seconds) };
}

async function subscription() {
  try {
    const s = await call("/v1/user/subscription");
    console.log(`Plan: ${s.tier} · characters used ${s.character_count} / ${s.character_limit}`);
  } catch (error) {
    console.log(`(Could not read the plan: ${error.message})`);
  }
}

const [mode, voiceId, ownerId] = process.argv.slice(2);

if (mode === "voices") {
  await subscription();
  const mine = (await call("/v1/voices")).voices;
  const shared = (await call("/v1/shared-voices?page_size=30&language=fr&gender=female&sort=usage_character_count_1y")).voices ?? [];
  const row = (v, owner) =>
    `<tr><td>${v.name}</td><td>${[v.accent ?? v.labels?.accent, v.age ?? v.labels?.age, v.descriptive ?? v.labels?.description, v.use_case ?? v.labels?.use_case].filter(Boolean).join(" · ")}</td>` +
    `<td>${v.preview_url ? `<audio controls preload="none" src="${v.preview_url}"></audio>` : "—"}</td>` +
    `<td><code>node scripts/voice-receptionist.mjs sample ${v.voice_id}${owner ? ` ${owner}` : ""}</code></td></tr>`;
  const html = `<!doctype html><meta charset="utf-8"><title>Voix de l'accueil</title>
<style>body{font:14px system-ui;margin:24px;background:#14172b;color:#eee}table{border-collapse:collapse}td{padding:6px 10px;border-bottom:1px solid #333;vertical-align:middle}code{font-size:12px;color:#8ff}</style>
<h1>Voix candidates pour l'accueil</h1><p>Écouter les extraits (gratuit), puis lancer la commande d'une voix pour un essai.</p>
<h2>Bibliothèque ElevenLabs : voix françaises féminines les plus utilisées</h2><table>${shared.map((v) => row(v, v.public_owner_id)).join("")}</table>
<h2>Voix de votre compte</h2><table>${mine.map((v) => row(v)).join("")}</table>`;
  const out = resolve(ROOT, "..", "..", "voix-candidates.html");
  await writeFile(out, html);
  console.log(`${shared.length} library voices and ${mine.length} of yours → ${out}`);
} else if (mode === "sample" && voiceId) {
  await ensureVoice(voiceId, ownerId);
  const { audio } = await speak(voiceId, "Bonjour et bienvenue au musée ! Nous sommes ravis de vous accueillir.");
  const out = resolve(ROOT, "..", "..", `voix-essai-${voiceId}.mp3`);
  await writeFile(out, audio);
  console.log(`Sample → ${out}`);
  await subscription();
} else if (mode === "make" && voiceId) {
  let id = voiceId;
  let owner = ownerId;
  const before = JSON.parse(await readFile(MANIFEST, "utf8").catch(() => '{"voice":null,"sentences":{}}'));
  if (voiceId === "same") {
    id = before.voice?.id;
    if (!id) throw new Error("No voice recorded yet in voix-accueil.json: give a voice_id.");
  } else if (voiceId === "auto") {
    // The most used native French woman's voice of the library that suits a welcome desk.
    const shared = (await call("/v1/shared-voices?page_size=40&language=fr&gender=female&sort=usage_character_count_1y")).voices ?? [];
    const suits = (v) => /conversational|informative|narrative|social|entertainment/i.test(v.use_case ?? "") && !/old/i.test(v.age ?? "");
    const chosen = shared.find(suits) ?? shared[0];
    if (!chosen) throw new Error("No French female voice found in the library.");
    id = chosen.voice_id;
    owner = chosen.public_owner_id;
    console.log(`Chosen voice: ${chosen.name} (${[chosen.accent, chosen.age, chosen.use_case].filter(Boolean).join(", ")})`);
  }
  const name = await ensureVoice(id, owner);
  const voiceIdUsed = id;
  const lines = await hostSentences();
  const all = lines.flatMap((l) => l.sentences);
  await mkdir(AUDIO_DIR, { recursive: true });
  // Same voice: what is already recorded is kept. Another voice: everything is recorded again.
  const kept = before.voice?.id === voiceIdUsed ? before.sentences : {};
  const manifest = { voice: { name, id: voiceIdUsed, model: MODEL, recorded: new Date().toISOString().slice(0, 10) }, sentences: { ...kept } };
  let n = 0;
  for (const line of lines) {
    for (const [i, sentence] of line.sentences.entries()) {
      if (manifest.sentences[sentence]) continue;
      const at = all.indexOf(sentence);
      const { audio, seconds, mouth } = await speak(voiceIdUsed, sentence, all[at - 1], all[at + 1]);
      const file = `${line.name}-${i + 1}.mp3`;
      await writeFile(join(AUDIO_DIR, file), audio);
      manifest.sentences[sentence] = { file: `/voix/accueil/${file}`, seconds: Math.round(seconds * 100) / 100, mouth };
      n += 1;
      console.log(`${file}  ${seconds.toFixed(2)} s  « ${sentence} »`);
    }
  }
  // One line per mouth track, so the file stays readable.
  const text = JSON.stringify(manifest, null, 2).replace(/"mouth": \[[\s\S]*?\n {6}\]/g, (block) =>
    `"mouth": ${JSON.stringify(JSON.parse(block.slice(block.indexOf("["))))}`,
  );
  await writeFile(MANIFEST, `${text}\n`);
  console.log(`${n} sentences → public/voix/accueil/, manifest → src/app/immersion/_lib/voix-accueil.json`);
  await subscription();
} else {
  console.log("Usage: node scripts/voice-receptionist.mjs voices | sample <voice_id> [<public_owner_id>] | make <voice_id> [<public_owner_id>] | make auto | make same");
}
