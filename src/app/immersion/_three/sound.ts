// The museum's few sounds, synthesised with the Web Audio API: no audio files
// to download or credit. Everything is quiet, and can be switched off.

type Sound = {
  /** Browsers only allow sound after a click or a key press: call this from one. */
  unlock(): void;
  setEnabled(on: boolean): void;
  /** One footstep. `effort` is 0 when walking and 1 when running. */
  step(effort: number, foot: number): void;
  /** A soft two-note chime, when a souvenir is saved. */
  chime(): void;
  /** A short breath of sound when an examination starts or ends. */
  swell(up: boolean): void;
  dispose(): void;
};

export function createSound(): Sound {
  let context: AudioContext | null = null;
  let noise: AudioBuffer | null = null;
  let enabled = true;
  let failed = false;

  function ready(): AudioContext | null {
    if (failed || !enabled) return null;
    if (!context) {
      try {
        const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctor) throw new Error("Web Audio indisponible");
        context = new Ctor();
        noise = context.createBuffer(1, Math.floor(context.sampleRate * 0.15), context.sampleRate);
        const data = noise.getChannelData(0);
        for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
      } catch {
        // No sound on this device: the visit works exactly the same without it.
        failed = true;
        return null;
      }
    }
    return context.state === "running" ? context : null;
  }

  function tone(audio: AudioContext, from: number, to: number, duration: number, volume: number, delay = 0) {
    const start = audio.currentTime + delay;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(from, start);
    oscillator.frequency.exponentialRampToValueAtTime(to, start + duration);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + Math.min(0.03, duration / 4));
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.02);
  }

  return {
    unlock() {
      if (failed || !enabled) return;
      ready();
      if (context && context.state === "suspended") context.resume().catch(() => {});
    },
    setEnabled(on) {
      enabled = on;
    },
    step(effort, foot) {
      const audio = ready();
      if (!audio || !noise) return;
      // A shoe on stone: a short filtered hiss for the sole and a low thud for the heel.
      const source = audio.createBufferSource();
      source.buffer = noise;
      const filter = audio.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 620 + foot * 140 + Math.random() * 120;
      const gain = audio.createGain();
      const now = audio.currentTime;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.05 + 0.035 * effort, now + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
      source.connect(filter).connect(gain).connect(audio.destination);
      source.start(now);
      source.stop(now + 0.13);
      tone(audio, 105 - foot * 8, 52, 0.08, 0.05 + 0.03 * effort);
    },
    chime() {
      const audio = ready();
      if (!audio) return;
      tone(audio, 660, 660, 0.9, 0.035);
      tone(audio, 990, 990, 1.1, 0.03, 0.14);
    },
    swell(up) {
      const audio = ready();
      if (!audio) return;
      tone(audio, up ? 196 : 294, up ? 294 : 196, 0.45, 0.018);
    },
    dispose() {
      context?.close().catch(() => {});
      context = null;
    },
  };
}
