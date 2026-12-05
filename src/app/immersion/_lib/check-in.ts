// The check-in at the reception desk of the 3D visit, step by step: a first visit gives a name and gets a
// badge, a returning visitor is recognised (from the visitor ID this device remembers, or the one they type).
// Pure: no 3D, no browser, no server. The visit (Immersion.tsx) runs it, calls the register when a step asks
// for it, and shows the step: the choices drawn in the hall, the receptionist's line, the field being typed.

import { checkName, normaliseCode, type Visitor } from "./visitor";
import type { CheckInLine } from "./narration";

export type CheckIn =
  | { step: "idle" }
  /** This device remembers a visitor ID: the register is being asked. */
  | { step: "lookup"; code: string }
  /** « Est-ce votre première visite ? » */
  | { step: "ask" }
  | { step: "name"; value: string; error: string | null }
  | { step: "creating"; name: string }
  | { step: "code"; value: string; error: string | null }
  | { step: "finding"; code: string }
  | { step: "not-found" }
  /** Done: the visitor's badge, and how it was found. */
  | { step: "badge"; visitor: Visitor; how: "new" | "saved" | "typed" }
  /** Done: the register did not answer, a guest badge is lent for today. */
  | { step: "guest" }
  /** Done: « Passer l’accueil »; nothing is asked any more, even if the welcome ends afterwards. */
  | { step: "skipped" };

export type ChoiceId = "first" | "badge" | "retry" | "validate" | "back";

export type CheckInEvent =
  | { type: "greet"; saved: string | null }
  | { type: "choose"; id: ChoiceId }
  | { type: "type"; value: string }
  | { type: "submit" }
  | { type: "back" }
  /** « Passer l’accueil »: whatever was asked is put away. */
  | { type: "skip" }
  | { type: "found"; visitor: Visitor }
  | { type: "created"; visitor: Visitor }
  | { type: "not-found" }
  /** The register refused what was sent (its reason in French). */
  | { type: "invalid"; error: string }
  /** Too many tries from here: wait a little. */
  | { type: "busy"; error: string }
  /** The register did not answer. */
  | { type: "down" };

const NAME: CheckIn = { step: "name", value: "", error: null };
const CODE: CheckIn = { step: "code", value: "", error: null };

const LABELS: Record<ChoiceId, string> = {
  first: "C’est ma première visite.",
  badge: "J’ai déjà un badge visiteur.",
  retry: "Réessayer",
  validate: "Valider",
  back: "Retour",
};

function submit(state: Extract<CheckIn, { step: "name" | "code" }>): CheckIn {
  if (state.step === "name") {
    const name = checkName(state.value);
    return name.ok ? { step: "creating", name: name.name } : { ...state, error: name.error };
  }
  const code = normaliseCode(state.value);
  return code.ok ? { step: "finding", code: code.code } : { ...state, error: code.error };
}

/** The next step. An event that does not fit the step changes nothing (the same object comes back). */
export function checkIn(state: CheckIn, event: CheckInEvent): CheckIn {
  if (event.type === "skip") return state.step === "skipped" ? state : { step: "skipped" };
  switch (state.step) {
    case "idle":
      if (event.type === "greet") return event.saved ? { step: "lookup", code: event.saved } : { step: "ask" };
      return state;
    case "lookup":
      if (event.type === "found") return { step: "badge", visitor: event.visitor, how: "saved" };
      if (event.type === "not-found") return { step: "ask" };
      if (event.type === "down" || event.type === "busy" || event.type === "invalid") return { step: "guest" };
      return state;
    case "ask":
      if (event.type === "choose" && event.id === "first") return NAME;
      if (event.type === "choose" && event.id === "badge") return CODE;
      return state;
    case "name":
    case "code":
      if (event.type === "type") return { ...state, value: event.value, error: null };
      if (event.type === "submit" || (event.type === "choose" && event.id === "validate")) return submit(state);
      if (event.type === "back" || (event.type === "choose" && event.id === "back")) return { step: "ask" };
      return state;
    case "creating":
      if (event.type === "created") return { step: "badge", visitor: event.visitor, how: "new" };
      if (event.type === "invalid") return { step: "name", value: state.name, error: event.error };
      // Too many badges made from here (a venue's shared connection): a guest badge rather than a wait at the desk.
      if (event.type === "busy" || event.type === "down") return { step: "guest" };
      return state;
    case "finding":
      if (event.type === "found") return { step: "badge", visitor: event.visitor, how: "typed" };
      if (event.type === "not-found") return { step: "not-found" };
      if (event.type === "invalid" || event.type === "busy") return { step: "code", value: state.code, error: event.error };
      if (event.type === "down") return { step: "guest" };
      return state;
    case "not-found":
      if (event.type === "choose" && event.id === "retry") return CODE;
      if (event.type === "choose" && event.id === "first") return NAME;
      return state;
    default:
      return state;
  }
}

/** The choices drawn in the hall for this step, in order (the first is « 1 »). */
export function choicesOf(state: CheckIn): { id: ChoiceId; label: string }[] {
  const ids: ChoiceId[] =
    state.step === "ask" ? ["first", "badge"] : state.step === "not-found" ? ["retry", "first"] : state.step === "name" || state.step === "code" ? ["validate", "back"] : [];
  return ids.map((id) => ({ id, label: LABELS[id] }));
}

/** What the receptionist says as `state` starts, coming from `previous`; null when nothing new starts. */
export function lineOf(state: CheckIn, previous: CheckIn): CheckInLine | null {
  if (state.step === previous.step) return null;
  switch (state.step) {
    case "ask":
      return "first";
    case "name":
      return previous.step === "creating" ? null : "askName";
    case "code":
      return previous.step === "finding" ? null : "askCode";
    case "not-found":
      return "notFound";
    case "guest":
      return "guest";
    case "badge":
      return state.how === "new" ? "created" : state.how === "saved" ? "welcomeBack" : "found";
    default:
      return null;
  }
}

/** True when the visitor ID kept on this device must be forgotten: the register has no such badge any more. */
export function forgetsSaved(previous: CheckIn, next: CheckIn): boolean {
  return previous.step === "lookup" && next.step === "ask";
}
