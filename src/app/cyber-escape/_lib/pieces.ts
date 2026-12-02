// What the player is given for locks 2 to 5: an intercepted message, a file,
// a network log and a small program. All of it is invented for the game.
//
// Each piece holds what is needed to find its answer, as a real puzzle does:
// finding it is the game. The answers themselves are checked on the server
// (answers.ts), and _lib/locks.test.ts checks that every lock can be solved
// from its piece alone.

// ── Lock 2 · Cryptography: a Caesar cipher ──────────────────────────────────

/** The intruder's message, each letter moved a few places along the alphabet. */
export const CIPHER = "PJP U. SLZ HYJOPCLZ ZLYVUA CPKLZ HCHUA S’HBIL. NHYKL SH WVYAL VBCLYAL. TVA KL WHZZL WVBY SH ZBPAL : SBJPVSL.";

/** Reads the message with a shift of `back` letters: what the cipher wheel shows. */
export function unshift(text: string, back: number): string {
  const by = ((back % 26) + 26) % 26;
  return text.replace(/[A-Z]/g, (char) => String.fromCharCode(((char.charCodeAt(0) - 65 - by + 26) % 26) + 65));
}

// ── Lock 3 · Digital forensics: a file that says more than it shows ─────────

export const FILE_NAME = "expo-2046.jpg";

/** What the file's properties show: the intruder wiped the author. */
export const FILE_PROPERTIES: readonly { label: string; value: string }[] = [
  { label: "Nom", value: FILE_NAME },
  { label: "Type", value: "Image JPEG" },
  { label: "Taille", value: "412 Ko" },
  { label: "Créé le", value: "4 décembre 2026 à 02 h 09" },
  { label: "Appareil", value: "ArchiCam 2" },
  { label: "Auteur", value: "(effacé)" },
];

/** The first bytes of the file: a JPEG header, then its metadata, where the original path survives. */
export const FILE_BYTES: readonly number[] = [
  ...[0xff, 0xd8, 0xff, 0xe1, 0x00, 0x9a],
  ...ascii("Exif"),
  ...[0x00, 0x00, 0x4d, 0x4d, 0x00, 0x2a, 0x00, 0x00, 0x00, 0x08],
  ...ascii("ArchiCam 2"),
  0x00,
  ...ascii("2026:12:04 02:09:41"),
  0x00,
  ...ascii("C:\\Users\\neant\\Bureau\\expo-2046.jpg"),
  0x00,
  ...ascii("Auteur="),
  ...[0x00, 0x00, 0x00, 0xff, 0xdb, 0x00, 0x43, 0x00, 0x08, 0x06, 0x06, 0x07, 0x06, 0x05, 0x08],
];

function ascii(text: string): number[] {
  return [...text].map((char) => char.charCodeAt(0));
}

/** One line of a hex viewer: where it starts, its bytes in hexadecimal, and the same bytes as text. */
export type HexRow = { offset: string; hex: readonly string[]; text: string };

export function hexRows(bytes: readonly number[], width = 8): HexRow[] {
  const rows: HexRow[] = [];
  for (let start = 0; start < bytes.length; start += width) {
    const slice = bytes.slice(start, start + width);
    rows.push({
      offset: start.toString(16).padStart(4, "0"),
      hex: slice.map((byte) => byte.toString(16).padStart(2, "0")),
      // What cannot be shown as a letter is shown as a dot, as every hex viewer does.
      text: slice.map((byte) => (byte >= 0x20 && byte < 0x7f ? String.fromCharCode(byte) : ".")).join(""),
    });
  }
  return rows;
}

// ── Lock 4 · Network security: the Archives' network log ────────────────────

export type Exchange = { time: string; from: string; fromName: string; to: string; toName: string; port: number; kb: number };

/** Every machine of the museum has an address starting with 10. (a private network). The others are outside. */
export const isOutside = (address: string): boolean => !address.startsWith("10.");

// Outside addresses are from the ranges set aside for documentation (RFC 5737): they belong to nobody.
export const NETWORK_LOG: readonly Exchange[] = [
  { time: "02:00:05", from: "10.0.2.12", fromName: "borne-accueil-1", to: "10.0.1.2", toName: "serveur-musee", port: 443, kb: 12 },
  { time: "02:00:40", from: "10.0.1.5", fromName: "serveur-archives", to: "10.0.1.9", toName: "sauvegarde", port: 445, kb: 512_000 },
  { time: "02:01:13", from: "10.0.3.7", fromName: "poste-gardien", to: "203.0.113.10", toName: "mises-a-jour", port: 443, kb: 85 },
  { time: "02:02:31", from: "10.0.2.31", fromName: "borne-accueil-3", to: "10.0.1.2", toName: "serveur-musee", port: 443, kb: 9 },
  { time: "02:03:02", from: "10.0.1.2", fromName: "serveur-musee", to: "10.0.1.5", toName: "serveur-archives", port: 5432, kb: 140 },
  { time: "02:04:47", from: "10.0.2.12", fromName: "borne-accueil-1", to: "10.0.1.2", toName: "serveur-musee", port: 443, kb: 14 },
  { time: "02:05:10", from: "10.0.2.31", fromName: "borne-accueil-3", to: "10.0.1.5", toName: "serveur-archives", port: 5432, kb: 2_300 },
  { time: "02:06:55", from: "10.0.3.7", fromName: "poste-gardien", to: "10.0.1.2", toName: "serveur-musee", port: 443, kb: 6 },
  { time: "02:07:20", from: "10.0.4.2", fromName: "camera-hall", to: "10.0.1.20", toName: "enregistreur", port: 554, kb: 48_000 },
  { time: "02:08:03", from: "10.0.2.31", fromName: "borne-accueil-3", to: "198.51.100.66", toName: "inconnu", port: 8080, kb: 1_200 },
  { time: "02:10:12", from: "10.0.2.31", fromName: "borne-accueil-3", to: "198.51.100.66", toName: "inconnu", port: 8080, kb: 96_000 },
  { time: "02:11:30", from: "10.0.3.7", fromName: "poste-gardien", to: "203.0.113.10", toName: "mises-a-jour", port: 443, kb: 40 },
  { time: "02:12:02", from: "10.0.2.12", fromName: "borne-accueil-1", to: "10.0.1.2", toName: "serveur-musee", port: 443, kb: 11 },
  { time: "02:13:44", from: "10.0.2.31", fromName: "borne-accueil-3", to: "198.51.100.66", toName: "inconnu", port: 8080, kb: 154_000 },
  { time: "02:14:00", from: "10.0.1.2", fromName: "serveur-musee", to: "203.0.113.53", toName: "annuaire-dns", port: 53, kb: 1 },
];

/** « 12 Ko », « 2,3 Mo », « 512 Mo ». */
export function volume(kb: number): string {
  if (kb < 1000) return `${kb}\u00a0Ko`;
  const mb = kb / 1000;
  return `${mb.toLocaleString("fr-FR", { maximumFractionDigits: mb < 10 ? 1 : 0 })}\u00a0Mo`;
}

// ── Lock 5 · Reverse engineering: the intruder's password checker ───────────

/** The program as the player reads it. Variable names are kept French: it is shown to French players. */
export const CHECKER = `function verifier(mot) {
  const cle = [104, 117, 114, 117, 120, 100];
  if (mot.length !== cle.length) return false;
  for (let i = 0; i < mot.length; i++) {
    const attendu = cle[cle.length - 1 - i] - 3;
    if (mot.charCodeAt(i) !== attendu) return false;
  }
  return true;
}`;

/** The table of letter codes the player is given, as a programmer would look it up. */
export const LETTER_CODES: readonly { letter: string; code: number }[] = Array.from({ length: 26 }, (_, index) => ({
  letter: String.fromCharCode(97 + index),
  code: 97 + index,
}));
