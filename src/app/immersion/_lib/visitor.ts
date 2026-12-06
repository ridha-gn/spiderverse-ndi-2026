// The visitor's badge at the reception of the 3D visit: the visitor ID printed on it and the name the
// visitor chose. Plain rules, shared by the page and the server (src/app/api/visiteurs/), so both refuse
// the same things with the same words.

/** 32 characters, none of which can be misread for another: no 0, 1, I or O. */
export const VISITOR_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
export const NAME_MAX = 24;

/**
 * A visitor as the museum knows them: `rooms` are the counted rooms visited (_lib/progress.ts), `level` is
 * always `levelFor(rooms)`, and `mvp` is the gold card earned in the Archives Oubliées.
 */
export type Visitor = { code: string; name: string; level: number; rooms: string[]; mvp: boolean };

type Checked<K extends string> = ({ ok: true } & Record<K, string>) | { ok: false; error: string };

const randomBytes = (n: number) => crypto.getRandomValues(new Uint8Array(n));

/** A new visitor ID, `V-7K4Q-2P9X`: 8 characters drawn at random, 5 bits each (40 bits). */
export function newVisitorCode(random: (n: number) => Uint8Array = randomBytes): string {
  // 256 is a multiple of 32: keeping the low 5 bits of a random byte draws every character evenly.
  const chars = Array.from(random(8), (byte) => VISITOR_ALPHABET[byte & 31]).join("");
  return `V-${chars.slice(0, 4)}-${chars.slice(4)}`;
}

/** What a visitor typed, made into a visitor ID: case, spaces, dashes and a missing « V- » do not matter. */
export function normaliseCode(input: string): Checked<"code"> {
  let chars = input.toUpperCase().replace(/[\s\-‐–—]/g, "");
  if (chars.length === 9 && chars.startsWith("V")) chars = chars.slice(1);
  if (chars.length === 8 && /[01IO]/.test(chars) && /^[0-9A-Z]+$/.test(chars)) {
    return { ok: false, error: "Les numéros ne contiennent ni 0, ni 1, ni I, ni O." };
  }
  if (chars.length !== 8 || [...chars].some((c) => !VISITOR_ALPHABET.includes(c))) {
    return { ok: false, error: "Un numéro de visiteur s’écrit comme V-7K4Q-2P9X." };
  }
  return { ok: true, code: `V-${chars.slice(0, 4)}-${chars.slice(4)}` };
}

/** The name the visitor chose: a first name or a nickname, letters only, kept as typed. */
export function checkName(input: string): Checked<"name"> {
  const name = input.trim().replace(/\s+/g, " ");
  if (!name) return { ok: false, error: "Écrivez un prénom ou un pseudonyme." };
  if ([...name].length > NAME_MAX) return { ok: false, error: `${NAME_MAX} caractères au plus, s’il vous plaît.` };
  if (!/^[\p{L}\p{M}][\p{L}\p{M} .'’-]*$/u.test(name)) {
    return { ok: false, error: "Seulement des lettres, des espaces, des tirets et des apostrophes." };
  }
  return { ok: true, name };
}
