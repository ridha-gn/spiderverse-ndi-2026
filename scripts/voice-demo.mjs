// Records the French voice-over of the demo films with ElevenLabs: one film per challenge, its lines in
// scripts/voice-demo-lines.json (« principal » is the national subject's film: the 3D museum and its quest).
//
// Nothing here is used by the site: the clips are for the video editor, written OUTSIDE the repository
// (../demo-voix/<film>/ next to it, or --out <folder>), and are never committed. Run by hand, by a team member
// with an ElevenLabs account; the choices are automatic, so one command records everything.
//
// The key is read from the environment or from .env.elevenlabs (git-ignored), and never printed or written:
//   PowerShell:  $env:ELEVENLABS_API_KEY = "…"   (in your own terminal)
//
//   node scripts/voice-demo.mjs count [film]
//       No key needed: the lines and how many characters they use.
//   node scripts/voice-demo.mjs make [film] [--out <folder>] [--voice <voice_id>]
//       Records every line not recorded yet: <id>.mp3 and <id>.json (the time of each word, for the subtitles).
//       The voice: --voice if given; otherwise the narrator already in that folder's voix.json, then the team's
//       French narrator (Nicolas) if your account can use it, then the most used native French male narration
//       voice of the ElevenLabs library (added to your account, which is free).
//   node scripts/voice-demo.mjs make [film] again
//       Records every line again (after a change of voice or of text), replacing the old clips.

import { mkdir, readFile, writeFile, access } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const API = "https://api.elevenlabs.io";
const MODEL = "eleven_multilingual_v2";
const FORMAT = "mp3_44100_128";
const LINES = join(ROOT, "scripts", "voice-demo-lines.json");
/** The French narrator of the team's earlier demo films (« Nicolas »), tried first. */
const NARRATOR = "aQROLel5sQbj1vuIVi6B";
// A documentary narrator: calm and warm, clear diction, a little lively; never an advert.
const SETTINGS = { stability: 0.5, similarity_boost: 0.8, style: 0.2, use_speaker_boost: true, speed: 1.0 };

const args = process.argv.slice(2);
const option = (name) => {
  const i = args.indexOf(name);
  if (i < 0) return undefined;
  const value = args[i + 1];
  args.splice(i, 2);
  return value;
};
const outOption = option("--out");
const voiceOption = option("--voice");
const [mode, filmArg, extra] = args;
const again = filmArg === "again" || extra === "again";
const films = JSON.parse(await readFile(LINES, "utf8"));
const film = filmArg && filmArg !== "again" ? filmArg : "principal";
const usage = "Usage: node scripts/voice-demo.mjs count [film] | make [film] [again] [--out <folder>] [--voice <voice_id>]";

if (!films[film]) {
  console.error(`No film « ${film} » in scripts/voice-demo-lines.json (there is: ${Object.keys(films).join(", ")}).`);
  process.exit(1);
}
const lines = Object.entries(films[film].lines);
const out = resolve(outOption ?? join(ROOT, "..", "demo-voix", film));

if (mode === "count") {
  for (const [id, text] of lines) console.log(`${id}  ${String(text.length).padStart(4)}  ${text}`);
  const characters = lines.reduce((n, [, text]) => n + text.length, 0);
  console.log(`${films[film].title}: ${lines.length} lines, ${characters} characters.`);
  process.exit(0);
}
if (mode !== "make") {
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
    const error = new Error(`${init.method ?? "GET"} ${path} → ${response.status} ${text.slice(0, 300)}`);
    error.status = response.status;
    throw error;
  }
  return response.json();
}

const exists = (file) => access(file).then(() => true, () => false);

/** The voice to use, chosen without asking (see the header). */
async function chooseVoice(previous) {
  const mine = (await call("/v1/voices")).voices;
  const inAccount = (id) => mine.find((v) => v.voice_id === id);
  for (const id of [voiceOption, previous, NARRATOR].filter(Boolean)) {
    const found = inAccount(id);
    if (found) return { id, name: found.name };
    try {
      const voice = await call(`/v1/voices/${id}`);
      return { id, name: voice.name };
    } catch {
      if (id === voiceOption) throw new Error(`The voice ${id} cannot be used with this account.`);
    }
  }
  // The library: native French male narrators, most used first; a « standard » or « parisian » accent preferred.
  const query = "/v1/shared-voices?page_size=30&language=fr&gender=male&use_cases=narrative_story&sort=usage_character_count_1y";
  const shared = (await call(query)).voices ?? [];
  const native = shared.filter((v) => !/canad|qu[ée]b|belg|suisse|swiss|afric|english|american|british/i.test(`${v.accent} ${v.description}`));
  const pick = native.find((v) => /standard|parisi|france|french/i.test(v.accent ?? "")) ?? native[0] ?? shared[0];
  if (!pick) throw new Error("No French narration voice found in the ElevenLabs library.");
  const already = inAccount(pick.voice_id);
  if (already) return { id: pick.voice_id, name: already.name };
  const added = await call(`/v1/voices/add/${pick.public_owner_id}/${pick.voice_id}`, {
    method: "POST",
    body: JSON.stringify({ new_name: `Démo — narrateur (${pick.name})` }),
  });
  console.log(`Added the library voice « ${pick.name} » (${pick.accent ?? "?"}) to your account.`);
  return { id: added.voice_id, name: pick.name };
}

/** Characters with their times → words with their start and end (seconds). */
function wordsOf(align) {
  const words = [];
  let current = null;
  align.characters.forEach((c, i) => {
    if (/\s/.test(c)) {
      if (current) words.push(current);
      current = null;
      return;
    }
    if (!current) current = { text: "", start: align.character_start_times_seconds[i], end: 0 };
    current.text += c;
    current.end = align.character_end_times_seconds[i];
  });
  if (current) words.push(current);
  return words;
}

async function subscription() {
  try {
    const s = await call("/v1/user/subscription");
    console.log(`Plan: ${s.tier} · characters used ${s.character_count} / ${s.character_limit}`);
  } catch (error) {
    console.log(`(Could not read the plan: ${error.message})`);
  }
}

await mkdir(out, { recursive: true });
const manifestFile = join(out, "voix.json");
const before = JSON.parse(await readFile(manifestFile, "utf8").catch(() => "{}"));
const voice = await chooseVoice(again ? undefined : before.voice?.id);
const sameVoice = before.voice?.id === voice.id;
console.log(`Film « ${film} » · voice « ${voice.name} » (${voice.id}) · clips → ${out}`);
const todo = [];
for (const [i, [id, text]] of lines.entries()) {
  const done = sameVoice && !again && before.lines?.[id]?.text === text && (await exists(join(out, `${id}.mp3`)));
  if (!done) todo.push(i);
}
const characters = todo.reduce((n, i) => n + lines[i][1].length, 0);
console.log(`${todo.length} of ${lines.length} lines to record (${characters} characters).`);
const manifest = { voice: { ...voice, model: MODEL }, lines: sameVoice && !again ? { ...(before.lines ?? {}) } : {} };
for (const i of todo) {
  const [id, text] = lines[i];
  const body = {
    text,
    model_id: MODEL,
    voice_settings: SETTINGS,
    // The lines around it, so the voice keeps one tone through the film.
    previous_text: lines[i - 1]?.[1],
    next_text: lines[i + 1]?.[1],
  };
  const result = await call(`/v1/text-to-speech/${voice.id}/with-timestamps?output_format=${FORMAT}`, { method: "POST", body: JSON.stringify(body) });
  const align = result.alignment ?? result.normalized_alignment;
  await writeFile(join(out, `${id}.mp3`), Buffer.from(result.audio_base64, "base64"));
  const words = wordsOf(align);
  await writeFile(join(out, `${id}.json`), `${JSON.stringify({ voice: voice.id, text, words }, null, 1)}\n`);
  const seconds = words.at(-1)?.end ?? 0;
  manifest.lines[id] = { text, seconds: Math.round(seconds * 100) / 100 };
  await writeFile(manifestFile, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`${id}  ${seconds.toFixed(2)} s  ${text}`);
}
await writeFile(manifestFile, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`Done: ${Object.keys(manifest.lines).length} clips in ${out}`);
await subscription();
