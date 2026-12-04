"use client";

// The casino's sound controls: the music and the sound effects, each with its own switch and volume. Saved with
// the visitor's game (store/state.ts, the casino's existing sealed save): no new cookie or storage key. A volume
// is heard at once while its slider moves, and saved when it is let go.

import { useId, useState } from "react";
import { setMusicVolume } from "../_lib/music";
import { playSound } from "../_lib/sound";
import type { CasinoHook } from "./useCasino";

type Settings = { music: boolean; musicVolume: number; sound: boolean; sfxVolume: number };
type Patch = Partial<Settings>;

const box = "size-4 accent-warning";
const row = "flex min-h-11 cursor-pointer items-center gap-2";

/** The controls as plain inputs (the tests render this one). `onChange` gets the setting changed; `commit` is true when it should be saved. */
export function AudioControlsView({ disabled, onChange, ...s }: Settings & { disabled: boolean; onChange: (patch: Patch, commit: boolean) => void }) {
  const id = useId();
  const slider = (key: "musicVolume" | "sfxVolume", label: string, on: boolean) => (
    <label htmlFor={`${id}-${key}`} className="flex min-h-11 flex-col justify-center text-sm">
      <span className={on ? "" : "text-mist"}>{label}</span>
      <input
        id={`${id}-${key}`}
        type="range"
        min={0}
        max={100}
        step={5}
        value={s[key]}
        disabled={disabled || !on}
        aria-valuetext={`${s[key]} sur 100`}
        onChange={(e) => onChange({ [key]: Number(e.target.value) }, false)}
        onPointerUp={(e) => onChange({ [key]: Number(e.currentTarget.value) }, true)}
        onKeyUp={(e) => onChange({ [key]: Number(e.currentTarget.value) }, true)}
        onBlur={(e) => onChange({ [key]: Number(e.currentTarget.value) }, true)}
        className="w-36 accent-warning"
      />
    </label>
  );
  return (
    <fieldset className="flex flex-wrap items-center gap-x-5 gap-y-1">
      <legend className="sr-only">Son du casino</legend>
      <label className={row}>
        <input type="checkbox" checked={s.music} disabled={disabled} onChange={(e) => onChange({ music: e.target.checked }, true)} className={box} />
        Musique
      </label>
      {slider("musicVolume", "Volume de la musique", s.music)}
      <label className={row}>
        <input type="checkbox" checked={s.sound} disabled={disabled} onChange={(e) => onChange({ sound: e.target.checked }, true)} className={box} />
        Effets sonores
      </label>
      {slider("sfxVolume", "Volume des effets", s.sound)}
    </fieldset>
  );
}

/** The controls bound to the visitor's game. */
export function AudioControls({ casino }: { casino: CasinoHook }) {
  // Never disabled while a move is on its way: moves are sent one at a time anyway, and a slider disabled under
  // a keyboard user's arrow keys would lose their keystrokes and their place in the page.
  const { view, play } = casino;
  const [draft, setDraft] = useState<Patch>({});
  if (!view) return null;
  const now: Settings = { music: view.music, musicVolume: view.musicVolume, sound: view.sound, sfxVolume: view.sfxVolume, ...draft };

  function change(patch: Patch, commit: boolean) {
    if (patch.musicVolume !== undefined) setMusicVolume(patch.musicVolume);
    if (!commit) {
      setDraft((d) => ({ ...d, ...patch }));
      return;
    }
    // A slider let go where it was saved already: nothing to send.
    const same = (Object.keys(patch) as (keyof Settings)[]).every((key) => patch[key] === view![key]);
    if (same) {
      setDraft({});
      return;
    }
    if (patch.sfxVolume !== undefined && now.sound) playSound("jeton", patch.sfxVolume);
    const saved = patch.sound !== undefined ? play({ type: "sound", on: patch.sound }) : play({ type: "audio", ...patch });
    void saved.then(() => setDraft({}));
  }

  return <AudioControlsView {...now} disabled={false} onChange={change} />;
}
