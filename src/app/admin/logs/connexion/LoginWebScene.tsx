"use client";

// The login page's 3D web (connexion/_three/web-scene.ts), loaded on demand. Until it is ready, and for
// good when it cannot run (no WebGL, Save-Data) or fails, the entry page's flat web shows in its place.
// Reduced motion gets one still 3D frame. Decorative: hidden from assistive technology.

import { useEffect, useRef, useState } from "react";
import { WebMark } from "@/app/un-cafe-deux-sucres/WebMark";
import { clientLogger } from "@/lib/logger/client";
import { sceneMode } from "../_lib/login-scene";
import type { WebScene } from "./_three/web-scene";

const COMPONENT = "Logs · Scène de connexion";

/** "waiting" also covers the flat mode for good: the flat web simply stays. */
type Phase = "waiting" | "ready" | "failed";

function hasWebGL(): boolean {
  try {
    const probe = document.createElement("canvas");
    return Boolean(probe.getContext("webgl2") ?? probe.getContext("webgl"));
  } catch {
    return false;
  }
}

function savesData(): boolean {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return connection?.saveData === true;
}

export function LoginWebScene() {
  const host = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<Phase>("waiting");

  useEffect(() => {
    const box = host.current;
    if (!box) return;
    const chosen = sceneMode({
      webgl: hasWebGL(),
      saveData: savesData(),
      reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    });
    if (chosen === "flat") return;

    let cancelled = false;
    let scene: WebScene | null = null;
    let observer: IntersectionObserver | null = null;
    const fallBack = (message: string, error?: unknown) => {
      if (cancelled) return;
      clientLogger.warn(COMPONENT, message, {
        mode: chosen,
        ...(error instanceof Error ? { error: error.message } : {}),
      });
      observer?.disconnect();
      scene?.dispose();
      setPhase("failed");
    };

    import("./_three/web-scene")
      .then(({ createWebScene }) => {
        if (cancelled) return;
        const compact = box.clientWidth < 640 || window.matchMedia("(pointer: coarse)").matches;
        let broke = false;
        try {
          scene = createWebScene(box, {
            mode: chosen,
            compact,
            onFailure: (message, error) => {
              broke = true;
              fallBack(message, error);
            },
          });
        } catch (error) {
          fallBack("Scène 3D impossible à démarrer", error);
          return;
        }
        if (broke) return;
        observer = new IntersectionObserver(([entry]) => scene?.setVisible(entry.isIntersecting));
        observer.observe(box);
        setPhase("ready");
      })
      .catch((error: unknown) => fallBack("Scène 3D non chargée", error));

    return () => {
      cancelled = true;
      observer?.disconnect();
      scene?.dispose();
    };
  }, []);

  const showFlat = phase !== "ready";
  return (
    <div ref={host} className="absolute inset-0" aria-hidden="true">
      <WebMark
        className={`absolute inset-0 m-auto h-4/5 w-4/5 motion-safe:transition-opacity motion-safe:duration-300 ${
          showFlat ? "opacity-100" : "opacity-0"
        }`}
      />
    </div>
  );
}
