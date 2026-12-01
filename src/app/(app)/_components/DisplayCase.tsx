"use client";

import { useRef, type PointerEvent } from "react";
import type { IconName } from "@/content/museum";
import { ExhibitIcon } from "./ExhibitIcon";

/**
 * A small 3D display case: the exhibit's object floats between a back wall
 * and a pane of glass, and the whole case tilts towards the pointer. On touch
 * screens it sways gently on its own (globals.css). Purely decorative.
 */
export function DisplayCase({
  icon,
  tone = "reel",
  dim = false,
  size = "md",
}: {
  icon: IconName;
  tone?: "reel" | "futur";
  /** A fading souvenir: the object is barely visible. */
  dim?: boolean;
  size?: "md" | "lg";
}) {
  const box = useRef<HTMLDivElement>(null);

  function tilt(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse" || !box.current) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    box.current.style.setProperty("--ry", `${(x * 44).toFixed(1)}deg`);
    box.current.style.setProperty("--rx", `${(-y * 36).toFixed(1)}deg`);
  }

  function rest() {
    box.current?.style.removeProperty("--rx");
    box.current?.style.removeProperty("--ry");
  }

  const colours =
    tone === "reel"
      ? { wall: "bg-accent-50 border-accent/50", object: "text-accent-700" }
      : { wall: "bg-primary-50 border-primary/50", object: "text-primary-700" };

  return (
    <div
      aria-hidden="true"
      onPointerMove={tilt}
      onPointerLeave={rest}
      className={`case shrink-0 ${size === "lg" ? "size-28 sm:size-32" : "size-20 sm:size-24"}`}
    >
      <div ref={box} className="case-box relative size-full">
        <div className={`case-back absolute inset-0 rounded-2xl border-2 ${colours.wall}`} />
        <ExhibitIcon
          name={icon}
          className={`case-object absolute inset-[14%] size-[72%] ${colours.object} ${dim ? "opacity-25" : ""}`}
        />
        <div className="case-glass absolute inset-0 rounded-2xl border border-ink/15" />
      </div>
    </div>
  );
}
