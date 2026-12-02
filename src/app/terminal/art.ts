// Drawings for the terminal museum, made of characters (drawn by the team).
// Only block elements (█ ▓ ▒ ░ ▄ ▀) and plain ASCII: every terminal font has them.

/** A fixed pseudo-random number in [0, 1): the same drawing or title always fades the same way. */
export function noise(a: number, b: number): number {
  const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

// ---- The big title ------------------------------------------------------------

// Each letter: 6 rows (the first one for accents), « # » = a full block.
const LETTERS: Record<string, string[]> = {
  L: ["    ", "#   ", "#   ", "#   ", "#   ", "####"],
  E: ["    ", "####", "#   ", "### ", "#   ", "####"],
  É: ["  ▄▀", "####", "#   ", "### ", "#   ", "####"],
  M: ["     ", "#   #", "## ##", "# # #", "#   #", "#   #"],
  U: ["    ", "#  #", "#  #", "#  #", "#  #", " ## "],
  S: ["    ", " ###", "#   ", " ## ", "   #", "### "],
  Q: ["    ", " ## ", "#  #", "#  #", "# ##", " ###"],
  I: ["   ", "###", " # ", " # ", " # ", "###"],
  "’": ["  ", " #", "# ", "  ", "  ", "  "],
  F: ["    ", "####", "#   ", "### ", "#   ", "#   "],
  A: ["    ", " ## ", "#  #", "####", "#  #", "#  #"],
  C: ["    ", " ###", "#   ", "#   ", "#   ", " ###"],
  " ": ["  ", "  ", "  ", "  ", "  ", "  "],
};

/** Big letters, one space between them. Drops the accent row when no letter uses it. */
function letters(text: string): string[] {
  const glyphs = Array.from(text).map((c) => LETTERS[c] ?? LETTERS[" "]);
  const rows = Array.from({ length: 6 }, (_, row) => glyphs.map((g) => g[row]).join(" ").replace(/#/g, "█"));
  return rows[0].trim() ? rows : rows.slice(1);
}

/** The blocks dissolve from left to right: █ → ▓ → ▒ → ░ → gone, with a little dust. */
function dissolve(rows: string[]): string[] {
  const width = Math.max(...rows.map((r) => Array.from(r).length));
  return rows.map((row, y) =>
    Array.from(row)
      .map((c, x) => {
        const t = x / (width - 1);
        if (c !== "█") return c === " " && t > 0.75 && noise(x, y + 7) < 0.06 ? "░" : c;
        const v = t * 1.12 - noise(x, y) * 0.35;
        return v < 0.45 ? "█" : v < 0.7 ? "▓" : v < 0.88 ? "▒" : v < 1.02 ? "░" : " ";
      })
      .join("")
      .trimEnd(),
  );
}

/** « LE MUSÉE » / « QUI S’EFFACE » in big letters, the second line fading away; `note` sits on the right. */
export function bigTitle(note: string): string[] {
  const top = letters("LE MUSÉE");
  const bottom = dissolve(letters("QUI S’EFFACE"));
  const middle = Math.floor(top.length / 2);
  const width = Math.max(...bottom.map((r) => Array.from(r).length));
  const withNote = top.map((row, i) => (i === middle ? row.padEnd(width - Array.from(note).length) + note : row).trimEnd());
  return [...withNote, "", ...bottom];
}

// ---- One drawing per room -------------------------------------------------------

export const ROOM_ART: Record<string, string[]> = {
  espace: String.raw`
     /\
    /  \
   | () |
   |    |
   |    |
  /| || |\
 /_|_||_|_\
    ' '' '`.split("\n").slice(1),
  sante: String.raw`
  .-"-.   .-"-.
 /     '-'     \
|       +       |
 \     +++     /
  '.    +    .'
    '.     .'
      '. .'
        V`.split("\n").slice(1),
  planete: String.raw`
     .-~~~-.
   .' ~  ~  '.
  /  ~~~   ~  \
 |  ~   ~~~  ~ |
  \   ~~   ~  /
   '.  ~  ~ .'
     '-...-'`.split("\n").slice(1),
  numerique: String.raw`
 .-------------.
 | > curl -sL_ |
 | 01001101    |
 | 01100101    |
 '------.------'
     ___|___`.split("\n").slice(1),
  societe: String.raw`
   o     o     o
  /|\___/|\___/|\
  / \   / \   / \

   o     o
  /|\___/|\
  / \   / \
`.split("\n").slice(1, -1),
};
