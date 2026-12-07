// Records the lines of the two hostesses of the games' rooms once, with ElevenLabs, as plain audio files served
// by the museum itself (the same way as the guard's, scripts/voice-guard.mjs): the hostess of « Le Mur de
// l'Oubli » (mur) and the one of the « Casino des Souvenirs » (casino), each in her own native French voice.
//
// The visit never calls ElevenLabs: no key in the site, no paid service at run time, nothing sent anywhere
// while visiting. This script is run by hand, by a team member who has an ElevenLabs account, and its
// results are committed: public/voix/hotesse-<room>/*.mp3 and src/app/immersion/_lib/voix-hotesse-<room>.json
// (which file says which sentence, how long it lasts, and the shape of the mouth along it, for her lips).
// The lines are read from src/app/immersion/_lib/hostess-lines.json and cut into sentences exactly as the
// narrator does, so each recording matches the sentence shown as a subtitle.
//
// The key is read from the environment or from .env.elevenlabs (git-ignored), and never printed or written:
//   PowerShell:  $env:ELEVENLABS_API_KEY = "…"   (in your own terminal)
//
//   node scripts/voice-hostesses.mjs count
//       No key needed: lists the sentences to record and how many characters they use.
//   node scripts/voice-hostesses.mjs voices
//       Free (uses no characters): lists the most used native French female voices of the ElevenLabs library and
//       your account's voices, and writes voix-hotesses-candidates.html (next to the repository) to hear them.
//   node scripts/voice-hostesses.mjs sample <mur|casino> <voice_id> [<public_owner_id>]
//       That hostess's greeting with that voice, to hear it before recording everything.
//   node scripts/voice-hostesses.mjs make <mur|casino> <voice_id> [<public_owner_id>]
//       Records every sentence of that hostess. With the voice already recorded in her manifest, only the
//       missing sentences are recorded, and the recordings of sentences she no longer says are dropped.
//   node scripts/voice-hostesses.mjs make <mur|casino> auto
//       Picks the voice itself: the most used native French female voice of the library that suits a hostess
//       and that neither the receptionist nor the other hostess speaks with, then records everything.
//   node scripts/voice-hostesses.mjs make <mur|casino> same
//       The missing sentences only, with the voice already in her manifest (after a line has changed).
//
// A voice of the shared library is first added to your account ("public_owner_id" comes from `voices`).

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const API = "https://api.elevenlabs.io";
const MODEL = "eleven_multilingual_v2";
const FORMAT = "mp3_44100_96";
const LINES = join(ROOT, "src", "app", "immersion", "_lib", "hostess-lines.json");
const ROOMS = {
  mur: { name: "Musée — hôtesse du Mur de l’Oubli", folder: "hotesse-mur" },
  casino: { name: "Musée — hôtesse du Casino des Souvenirs", folder: "hotesse-casino" },
};
const audioDir = (room) => join(ROOT, "public", "voix", ROOMS[room].folder);
const manifestOf = (room) => join(ROOT, "src", "app", "immersion", "_lib", `voix-${ROOMS[room].folder}.json`);
// A welcoming hostess: warm and clear, smiling, a little lively; never an announcer.
const SETTINGS = { stability: 0.45, similarity_boost: 0.8, style: 0.3, use_speaker_boost: true, speed: 0.98 };

/** The sentences of a line, cut exactly as the narrator does (narration.ts, `sentences`). */
const cut = (text) =>
  (text.match(/[^.!?…]+(?:[.!?…]+[")\]]*(?:[\s ]*[»”])?|$)/g) ?? []).map((s) => s.trim()).filter((s) => /[\p{L}\p{N}]/u.test(s));

/** A hostess's lines, as sentences. */
async function hostessSentences(room) {
  const lines = JSON.parse(await readFile(LINES, "utf8"))[room];
  return Object.entries(lines).map(([name, text]) => ({ name, sentences: cut(text) }));
}

/**
 * The mouth along a sentence, from the time each letter is said: P (lips closed: p, b, m), A (open: a),
 * E (spread: e, é, è, i), O (round: o, au, eau, on), U (rounded, small: u, ou), _ (a consonant, half open),
 * . (closed: a pause). Returned as [milliseconds, shape] pairs, only where the shape changes.
 * (The same as the receptionist's and the guard's scripts.)
 */
function mouthTrack(characters, starts) {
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

const [mode, room, voiceId, ownerId] = process.argv.slice(2);
const usage = "Usage: node scripts/voice-hostesses.mjs count | voices | sample <mur|casino> <voice_id> [<public_owner_id>] | make <mur|casino> <voice_id> [<public_owner_id>] | make <mur|casino> auto | make <mur|casino> same";

if (mode === "count") {
  let all = 0;
  for (const who of Object.keys(ROOMS)) {
    const lines = await hostessSentences(who);
    const unique = new Set(lines.flatMap((l) => l.sentences));
    for (const line of lines) for (const sentence of line.sentences) console.log(`${who.padEnd(7)} ${line.name.padEnd(6)} ${String(sentence.length).padStart(4)}  « ${sentence} »`);
    const characters = [...unique].reduce((n, sentence) => n + sentence.length, 0);
    console.log(`${who}: ${unique.size} sentences, ${characters} characters.`);
    all += characters;
  }
  console.log(`Both hostesses: ${all} characters (a sample uses one greeting).`);
  process.exit(0);
}

if (mode !== "voices" && (!["sample", "make"].includes(mode) || !ROOMS[room] || !voiceId)) {
  console.log(usage);
  process.exit(mode ? 1 : 0);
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

async function ensureVoice(id, owner, name) {
  const mine = await call("/v1/voices");
  const found = mine.voices.find((v) => v.voice_id === id);
  if (found) return { id, name: found.name };
  if (!owner) throw new Error("This voice is not in your account: give its public_owner_id too (see `voices`).");
  const added = await call(`/v1/voices/add/${owner}/${id}`, { method: "POST", body: JSON.stringify({ new_name: name }) });
  console.log(`Added the library voice to your account (${added.voice_id}).`);
  return { id: added.voice_id, name };
}

async function speak(id, text, previous, next) {
  const body = { text, model_id: MODEL, voice_settings: SETTINGS, previous_text: previous || undefined, next_text: next || undefined };
  const result = await call(`/v1/text-to-speech/${id}/with-timestamps?output_format=${FORMAT}`, { method: "POST", body: JSON.stringify(body) });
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

if (mode === "voices") {
  await subscription();
  const mine = (await call("/v1/voices")).voices;
  const shared = (await call("/v1/shared-voices?page_size=30&language=fr&gender=female&sort=usage_character_count_1y")).voices ?? [];
  const escape = (text) => String(text ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const row = (v, owner) =>
    `<tr><td>${escape(v.name)}</td><td>${escape([v.accent ?? v.labels?.accent, v.age ?? v.labels?.age, v.descriptive ?? v.labels?.description, v.use_case ?? v.labels?.use_case].filter(Boolean).join(" · "))}</td>` +
    `<td>${v.preview_url ? `<audio controls preload="none" src="${escape(v.preview_url)}"></audio>` : "—"}</td>` +
    `<td><code>node scripts/voice-hostesses.mjs sample mur ${escape(v.voice_id)}${owner ? ` ${escape(owner)}` : ""}</code></td></tr>`;
  const html = `<!doctype html><meta charset="utf-8"><title>Voix des hôtesses</title>
<style>body{font:14px system-ui;margin:24px;background:#14172b;color:#eee}table{border-collapse:collapse}td{padding:6px 10px;border-bottom:1px solid #333;vertical-align:middle}code{font-size:12px;color:#8ff}</style>
<h1>Voix candidates pour les hôtesses (Mur de l’Oubli, Casino des Souvenirs)</h1><p>Écouter les extraits (gratuit), puis lancer la commande d'une voix pour un essai (remplacer « mur » par « casino » pour l’autre hôtesse).</p>
<h2>Bibliothèque ElevenLabs : voix françaises féminines les plus utilisées</h2><table>${shared.map((v) => row(v, v.public_owner_id)).join("")}</table>
<h2>Voix de votre compte</h2><table>${mine.map((v) => row(v)).join("")}</table>`;
  const out = resolve(ROOT, "..", "voix-hotesses-candidates.html");
  await writeFile(out, html);
  console.log(`${shared.length} library voices and ${mine.length} of yours → ${out}`);
} else if (mode === "sample") {
  const { id } = await ensureVoice(voiceId, ownerId, ROOMS[room].name);
  const greet = (await hostessSentences(room)).find((l) => l.name === "greet").sentences.join(" ");
  const { audio } = await speak(id, greet);
  const out = resolve(ROOT, "..", `voix-hotesse-${room}-essai-${id}.mp3`);
  await writeFile(out, audio);
  console.log(`Sample → ${out}`);
  await subscription();
} else if (mode === "make") {
  const manifestFile = manifestOf(room);
  const before = JSON.parse(await readFile(manifestFile, "utf8").catch(() => '{"voice":null,"sentences":{}}'));
  let asked = voiceId === "same" ? before.voice?.id : voiceId;
  let owner = ownerId;
  if (voiceId === "auto") {
    // The most used native French woman's voice of the library that suits a welcoming hostess, and that no
    // other character of the museum already speaks with (the receptionist, the other hostess).
    const voiceOf = async (file) => JSON.parse(await readFile(file, "utf8").catch(() => "{}")).voice?.id;
    const others = Object.keys(ROOMS).filter((r) => r !== room).map((r) => manifestOf(r));
    const taken = new Set((await Promise.all([join(ROOT, "src", "app", "immersion", "_lib", "voix-accueil.json"), ...others].map(voiceOf))).filter(Boolean));
    const shared = (await call("/v1/shared-voices?page_size=40&language=fr&gender=female&sort=usage_character_count_1y")).voices ?? [];
    const free = shared.filter((v) => !taken.has(v.voice_id));
    const suits = (v) => /conversational|informative|narrative|social|entertainment/i.test(v.use_case ?? "") && !/old/i.test(v.age ?? "");
    const chosen = free.find(suits) ?? free[0];
    if (!chosen) throw new Error("No free French female voice found in the library.");
    asked = chosen.voice_id;
    owner = chosen.public_owner_id;
    console.log(`Chosen voice for ${room}: ${chosen.name} (${[chosen.accent, chosen.age, chosen.use_case].filter(Boolean).join(", ")})`);
  }
  if (!asked) throw new Error(`No voice recorded yet in voix-${ROOMS[room].folder}.json: give a voice_id.`);
  const { id, name } = await ensureVoice(asked, owner, ROOMS[room].name);
  const lines = await hostessSentences(room);
  const all = lines.flatMap((l) => l.sentences);
  const dir = audioDir(room);
  await mkdir(dir, { recursive: true });
  // Same voice: the recordings of sentences she still says are kept. Another voice: everything is recorded again.
  const kept = before.voice?.id === id ? Object.fromEntries(Object.entries(before.sentences).filter(([sentence]) => all.includes(sentence))) : {};
  const manifest = { voice: { name, id, model: MODEL, recorded: new Date().toISOString().slice(0, 10) }, sentences: kept };
  let n = 0;
  for (const line of lines) {
    for (const [i, sentence] of line.sentences.entries()) {
      if (manifest.sentences[sentence]) continue;
      // The sentences of the same line around it, so the voice keeps one tone through the line.
      const { audio, seconds, mouth } = await speak(id, sentence, line.sentences[i - 1], line.sentences[i + 1]);
      const file = `${line.name}-${i + 1}.mp3`;
      await writeFile(join(dir, file), audio);
      manifest.sentences[sentence] = { file: `/voix/${ROOMS[room].folder}/${file}`, seconds: Math.round(seconds * 100) / 100, mouth };
      n += 1;
      console.log(`${file}  ${seconds.toFixed(2)} s  « ${sentence} »`);
    }
  }
  // One line per mouth track, so the file stays readable.
  const text = JSON.stringify(manifest, null, 2).replace(/"mouth": \[[\s\S]*?\n {6}\]/g, (block) =>
    `"mouth": ${JSON.stringify(JSON.parse(block.slice(block.indexOf("["))))}`,
  );
  await writeFile(manifestFile, `${text}\n`);
  console.log(`${n} sentences (${new Set(all).size} different) → public/voix/${ROOMS[room].folder}/, manifest → src/app/immersion/_lib/voix-${ROOMS[room].folder}.json`);
  await subscription();
}
