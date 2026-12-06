import { describe, expect, it } from "vitest";
import { GUARD_LINES, guardLine, type GuardLine } from "./guard-lines";
import { HOSTESS_LINES, hostessLine, type HostessLineKey, type HostessRoom } from "./hostess-lines";
import { HOSTESS_RECORDINGS, withHostessVoices } from "./hostess-voice";
import { RECORDINGS } from "./recorded-voice";

const ROOMS = Object.keys(HOSTESS_LINES) as HostessRoom[];
const said = (room: HostessRoom) => new Set((Object.keys(HOSTESS_LINES[room]) as HostessLineKey[]).flatMap((key) => hostessLine(room, key).sentences));

describe("the hostesses' recorded voices", () => {
  it("record only each hostess's own sentences, each with its file, length and mouth", () => {
    ROOMS.forEach((room, i) => {
      const own = said(room);
      for (const [sentence, recording] of Object.entries(HOSTESS_RECORDINGS[i].sentences)) {
        expect(own.has(sentence)).toBe(true);
        expect(recording.file).toMatch(new RegExp(`^/voix/hotesse-${room}/[\\w-]+\\.mp3$`));
        expect(recording.seconds).toBeGreaterThan(0);
        expect(Array.isArray(recording.mouth)).toBe(true);
      }
    });
  });

  it("never say a sentence the receptionist or the guard says: each one is heard in its speaker's voice", () => {
    const others = new Set([...Object.keys(RECORDINGS.sentences), ...(Object.keys(GUARD_LINES) as GuardLine[]).flatMap((key) => guardLine(key).sentences)]);
    for (const room of ROOMS) for (const sentence of said(room)) expect(others.has(sentence)).toBe(false);
  });

  it("are added to the others, which are all still heard", () => {
    const all = withHostessVoices(RECORDINGS, [
      { voice: null, sentences: { "Bonne partie !": { file: "/voix/hotesse-mur/tip-2.mp3", seconds: 0.9, mouth: [[0, "P"]] } } },
    ]);
    for (const sentence of Object.keys(RECORDINGS.sentences)) expect(all.sentences[sentence]).toBe(RECORDINGS.sentences[sentence]);
    expect(all.sentences["Bonne partie !"].file).toBe("/voix/hotesse-mur/tip-2.mp3");
    expect(all.voice).toBe(RECORDINGS.voice);
  });
});
