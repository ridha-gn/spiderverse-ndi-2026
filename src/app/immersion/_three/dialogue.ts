// The check-in's choices, drawn in the reception hall between the visitor and the desk, as a video game
// would: glass panels, one per answer (« 1 », « 2 »...), the selected one lit in teal, and, when the
// receptionist asks for a name or a visitor ID, a field above them with what has been typed so far.
//
// The page decides what is shown (`show`); the panels are also what the visitor points at and clicks
// (`proxies`, each carrying a `choice` target; the field's index is -1: tapped, it opens the phone's keyboard).

import * as THREE from "three";
import { DIALOGUE, dialogueField, dialogueSlots } from "./reception-plan";
import { canvas, finish, fontFamily, wrap } from "./textures";
import type { Target } from "./world";

export type DialogueView = {
  choices: string[];
  selected: number;
  field: { label: string; value: string; error: string | null; hint: string } | null;
};

export type Dialogue = {
  group: THREE.Group;
  /** One per choice shown, in order: what can be pointed at. */
  proxies: THREE.Mesh[];
  show(view: DialogueView | null): void;
  tick(dt: number): void;
};

/** At most this many answers at once (the check-in never offers more than two). */
const MAX = 3;
/** Canvas pixels per metre of panel. */
const PX = 2200;
const FADE = 0.22;

const INK = "#14172B";
const TEAL = "#14B8A6";

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}

/** Shrinks the font until `text` fits in `width`. */
function fit(g: CanvasRenderingContext2D, text: string, weight: number, size: number, width: number, min = 26) {
  for (; size > min; size -= 2) {
    g.font = `${weight} ${size}px ${fontFamily()}`;
    if (g.measureText(text).width <= width) return;
  }
  g.font = `${weight} ${min}px ${fontFamily()}`;
}

function drawChoice(g: CanvasRenderingContext2D, w: number, h: number, number: number, label: string, selected: boolean) {
  g.clearRect(0, 0, w, h);
  roundRect(g, 4, 4, w - 8, h - 8, 34);
  g.fillStyle = selected ? "rgba(20,184,166,0.94)" : "rgba(20,23,43,0.82)";
  g.fill();
  g.lineWidth = selected ? 6 : 3;
  g.strokeStyle = selected ? "#e8fffb" : "rgba(160,200,255,0.55)";
  g.stroke();
  // The number, in a disc: the key that chooses it.
  const r = h * 0.3;
  g.beginPath();
  g.arc(h * 0.5, h / 2, r, 0, Math.PI * 2);
  g.fillStyle = selected ? INK : "rgba(111,232,255,0.16)";
  g.fill();
  g.font = `800 ${Math.round(r * 1.15)}px ${fontFamily()}`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = selected ? "#e8fffb" : "#6fe8ff";
  g.fillText(String(number), h * 0.5, h / 2 + 2);
  // The answer: dark on teal when selected (white on teal is too faint), white on the dark glass otherwise.
  g.textAlign = "left";
  fit(g, label, 700, 64, w - h * 1.05 - 40);
  g.fillStyle = selected ? INK : "#ffffff";
  g.fillText(label, h * 1.05, h / 2 + 2);
}

function drawField(g: CanvasRenderingContext2D, w: number, h: number, field: NonNullable<DialogueView["field"]>, caret: boolean) {
  g.clearRect(0, 0, w, h);
  roundRect(g, 4, 4, w - 8, h - 8, 34);
  g.fillStyle = "rgba(20,23,43,0.86)";
  g.fill();
  g.lineWidth = 3;
  g.strokeStyle = field.error ? "rgba(245,158,11,0.9)" : "rgba(160,200,255,0.55)";
  g.stroke();
  g.textAlign = "left";
  g.textBaseline = "middle";
  g.fillStyle = "#c9d4ff";
  fit(g, field.label, 600, 40, w - 80);
  g.fillText(field.label, 40, h * 0.13);
  // The box where the typing appears.
  const box = { x: 32, y: h * 0.23, w: w - 64, h: h * 0.33 };
  roundRect(g, box.x, box.y, box.w, box.h, 20);
  g.fillStyle = "rgba(255,255,255,0.95)";
  g.fill();
  g.lineWidth = 5;
  g.strokeStyle = TEAL;
  g.stroke();
  g.fillStyle = INK;
  fit(g, field.value || "M", 700, 62, box.w - 60);
  const text = field.value;
  g.fillText(text, box.x + 26, box.y + box.h / 2 + 2);
  if (caret) {
    const x = box.x + 30 + g.measureText(text).width;
    g.fillRect(x, box.y + box.h * 0.2, 5, box.h * 0.6);
  }
  // Below, on two lines at most: what went wrong, or how to answer.
  const note = field.error ?? field.hint;
  g.fillStyle = field.error ? "#ffc65c" : "#aab4d8";
  g.font = `${field.error ? 700 : 500} 30px ${fontFamily()}`;
  const lines = wrap(g, note, w - 80);
  if (lines.length > 2) {
    g.font = `${field.error ? 700 : 500} 24px ${fontFamily()}`;
    lines.splice(0, lines.length, ...wrap(g, note, w - 80).slice(0, 3));
  }
  const top = h * (lines.length > 2 ? 0.66 : 0.7);
  const step = lines.length > 2 ? h * 0.11 : h * 0.14;
  lines.forEach((line, i) => g.fillText(line, 40, top + i * step));
}

type Panel = { mesh: THREE.Mesh; material: THREE.MeshBasicMaterial; g: CanvasRenderingContext2D; texture: THREE.Texture; key: string; w: number; h: number };

function panel(width: number, height: number): Panel {
  const w = Math.round(width * PX);
  const h = Math.round(height * PX);
  const { element, g } = canvas(w, h);
  const texture = finish(element);
  const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
  // Turned towards the visitor, who faces the desk (+x).
  mesh.rotation.y = -Math.PI / 2;
  mesh.renderOrder = 5;
  mesh.visible = false;
  return { mesh, material, g, texture, key: "", w, h };
}

export function buildDialogue(reducedMotion: boolean): Dialogue {
  const group = new THREE.Group();
  group.name = "dialogue";
  const choices = Array.from({ length: MAX }, () => panel(DIALOGUE.width, DIALOGUE.height));
  const field = panel(DIALOGUE.field.width, DIALOGUE.field.height);
  for (const { mesh } of [...choices, field]) group.add(mesh);
  const at = dialogueField();
  field.mesh.position.set(at.x, at.y, at.z);

  const proxies: THREE.Mesh[] = [];
  let view: DialogueView | null = null;
  /** 0: hidden, 1: fully shown. */
  let shown = 0;
  let clock = 0;

  const redraw = (p: Panel, key: string, draw: () => void) => {
    if (p.key === key) return;
    p.key = key;
    draw();
    p.texture.needsUpdate = true;
  };

  const paintField = () => {
    if (!view?.field) return;
    const f = view.field;
    const caret = reducedMotion || Math.floor(clock * 1.8) % 2 === 0;
    redraw(field, JSON.stringify([f, caret]), () => drawField(field.g, field.w, field.h, f, caret));
  };

  return {
    group,
    proxies,
    show(next) {
      if (!view && next) {
        shown = reducedMotion ? 1 : 0;
        clock = 0;
      }
      view = next;
      proxies.length = 0;
      const count = Math.min(MAX, next?.choices.length ?? 0);
      const slots = dialogueSlots(count);
      choices.forEach((p, i) => {
        p.mesh.visible = i < count;
        if (i >= count || !next) return;
        p.mesh.position.set(slots[i].x, slots[i].y, slots[i].z);
        const label = next.choices[i];
        const selected = i === next.selected;
        redraw(p, JSON.stringify([label, selected]), () => drawChoice(p.g, p.w, p.h, i + 1, label, selected));
        const target: Target = { kind: "choice", index: i, name: label };
        p.mesh.userData.target = target;
        proxies.push(p.mesh);
      });
      field.mesh.visible = Boolean(next?.field);
      if (next?.field) {
        const target: Target = { kind: "choice", index: -1, name: next.field.label };
        field.mesh.userData.target = target;
        proxies.push(field.mesh);
      }
      paintField();
    },
    tick(dt) {
      if (!view) return;
      clock += dt;
      shown = Math.min(1, shown + dt / FADE);
      const k = THREE.MathUtils.smootherstep(shown, 0, 1);
      group.position.y = (1 - k) * -0.03;
      for (const p of [...choices, field]) p.material.opacity = k;
      paintField();
    },
  };
}
