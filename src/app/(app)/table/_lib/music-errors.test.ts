import { afterEach, describe, expect, it, vi } from "vitest";

const exception = vi.fn();
vi.mock("@/lib/logger/client", () => ({ clientLogger: { exception } }));

// A stand-in for the Web Audio API: every node method returns another stand-in, and the context's resume and
// suspend fail, as they can when the browser refuses audio.
const node = (): unknown =>
  new Proxy(function () {}, {
    get: (_t, key) => (key === "then" ? undefined : key === "value" ? 0 : node()),
    apply: () => node(),
  });
class FailingContext {
  currentTime = 0;
  sampleRate = 44100;
  destination = node();
  createGain = () => node();
  createOscillator = () => node();
  createBiquadFilter = () => node();
  createBufferSource = () => node();
  createConvolver = () => node();
  createBuffer = (_channels: number, length: number) => ({ getChannelData: () => new Float32Array(length) });
  resume = () => Promise.reject(new Error("resume refused"));
  suspend = () => Promise.reject(new Error("suspend refused"));
  close = () => Promise.resolve();
}

afterEach(() => vi.unstubAllGlobals());

describe("the casino's music, when the browser refuses", () => {
  it("logs a refused resume instead of swallowing it", async () => {
    vi.stubGlobal("AudioContext", FailingContext);
    vi.stubGlobal("document", { hidden: false, addEventListener: () => {}, removeEventListener: () => {} });
    vi.stubGlobal("window", { addEventListener: () => {}, removeEventListener: () => {}, setInterval: () => 1, clearInterval: () => {}, setTimeout: () => 1 });
    const { createMusic } = await import("./music");
    createMusic().start(40);
    await new Promise((r) => setTimeout(r, 0));
    expect(exception).toHaveBeenCalledWith("Casino · musique", expect.any(Error), expect.objectContaining({ step: "resume" }));
  });
});
