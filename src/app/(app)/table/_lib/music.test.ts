import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AudioControlsView } from "../_components/AudioControls";
import { HIJAZ, MUSIC_BPM, ROOT_HZ, bar } from "./music";

const inScale = (hz: number) => {
  const semis = Math.round(12 * Math.log2(hz / ROOT_HZ));
  return (HIJAZ as readonly number[]).includes(((semis % 12) + 12) % 12);
};

describe("the casino's music", () => {
  it("is slow, in a Hijaz scale on D", () => {
    expect(MUSIC_BPM).toBe(90);
    expect(HIJAZ).toEqual([0, 1, 4, 5, 7, 8, 10]);
  });

  it("beats a darbuka pattern of eight steps, « doum » first", () => {
    const b = bar(0);
    expect(b.drum).toHaveLength(8);
    expect(b.drum[0]).toBe("doum");
    expect(b.drum.filter((s) => s === "tek").length).toBeGreaterThan(0);
  });

  it("plays its pad chords and phrases inside the scale", () => {
    for (let n = 0; n < 16; n += 1) {
      const b = bar(n);
      for (const hz of b.pad) expect(inScale(hz), `pad ${hz} in bar ${n}`).toBe(true);
      for (const hz of b.phrase ?? []) expect(inScale(hz), `phrase ${hz} in bar ${n}`).toBe(true);
    }
  });

  it("adds a short phrase every fourth bar only", () => {
    expect(bar(3).phrase).not.toBeNull();
    expect(bar(7).phrase).not.toBeNull();
    expect(bar(1).phrase).toBeNull();
    expect(bar(4).phrase).toBeNull();
  });
});

describe("the sound controls", () => {
  it("have two switches and two volumes, each labelled", () => {
    const html = renderToStaticMarkup(createElement(AudioControlsView, { music: false, musicVolume: 40, sound: true, sfxVolume: 80, disabled: false, onChange: () => {} }));
    expect(html.match(/type="checkbox"/g)).toHaveLength(2);
    expect(html.match(/type="range"/g)).toHaveLength(2);
    for (const label of ["Musique", "Volume de la musique", "Effets sonores", "Volume des effets"]) expect(html).toContain(label);
  });
});
