// Server only. The forensic station's terminal: a SIMULATION, never a shell. A command line is split into
// words and matched against a whitelist (the analysis tools lsblk, mount, ls, cat, file, exiftool, binwalk,
// unzip, and the everyday ones cd, pwd, tree, grep, head, tail, wc, strings, whoami…); anything else is
// refused, shell operators are refused, nothing is evaluated or executed, and the « files » are entries of
// the table below. The outputs are computed from the real evidence file's bytes (evidence.ts): the PNG's
// chunks, the archive's headers, the archive opened with the password typed. The working folder is sent by
// the page with every line and checked here: a folder that is not in the table means ~/cas-0417.

import { DOMAIN, EVIDENCE_LABEL, HOSTS, wallClock, type DockState } from "../game";
import { ARCHIVE_ENTRY, unzipEntry, type Evidence } from "./evidence";
import type { Puzzle } from "./secrets";

/** The analysis tools: the station's purpose. */
export const TOOLS = ["lsblk", "mount", "ls", "cat", "file", "exiftool", "binwalk", "unzip"] as const;
/** Everything the station answers, for help and Tab completion (clear, history and exit are the page's own). */
export const COMMANDS = [
  ...TOOLS,
  "cd",
  "pwd",
  "tree",
  "grep",
  "head",
  "tail",
  "less",
  "wc",
  "strings",
  "whoami",
  "id",
  "hostname",
  "uname",
  "date",
  "echo",
  "man",
  "help",
  "neofetch",
  "clear",
  "history",
  "exit",
] as const;
export const HOME = "/home/archiviste";
export const CASE = `${HOME}/cas-0417`;
export const PROMPT_HOST = `archiviste@${HOSTS.forensic.name}`;
const MOUNT = "/mnt/usb";
const LINE_MAX = 200;

export type TerminalResult = {
  output: string;
  dock: DockState;
  /** A wrong password: it costs meter. */
  wrong?: boolean;
  /** unzip asks for the password: the page asks for it without echoing it, then sends the command again with it. */
  prompt?: { kind: "password"; command: string; file: string };
  /** The working folder after the line (cd changes it). */
  cwd: string;
};

/** `elapsed`: seconds since the night started, for date (the room's clock). */
type Context = { puzzle: Puzzle; evidence: Evidence; dock: DockState; elapsed?: number };

const LISEZMOI = `Clé de preuve ${EVIDENCE_LABEL} — saisie au mur de l'Oubli, ${DOMAIN}
Scellé n° 0417 · 2046-12-03 02:14

Procédure\u00a0: monter en lecture seule, ne rien écrire sur la clé,
travailler sur des copies dans ~/cas-0417.
`;

const PROCEDURE = `PROCÉDURE — station d'analyse ${HOSTS.forensic.name} (hors réseau)

1. Identifier le support\u00a0: lsblk
2. Le monter en LECTURE SEULE\u00a0: mount -o ro /dev/sdb1 /mnt/usb
3. Ne jamais écrire sur la preuve\u00a0: extraire et décompresser ici, dans ~/cas-0417
4. Noter chaque constat avec son heure
`;

const HELP = `Station d'analyse ${HOSTS.forensic.name} — commandes autorisées (liste blanche) :

  Analyse de la preuve
  lsblk [-f]                 lister les supports branchés
  mount [-o ro] DEV DIR      monter un support (lecture seule : -o ro)
  ls [-la] [CHEMIN]          lister un dossier
  cat FICHIER                afficher un fichier texte
  file FICHIER               deviner le type d'un fichier
  exiftool FICHIER           lire les métadonnées
  binwalk [-e] FICHIER       chercher (et extraire) des fichiers cachés
  unzip [-l] [-P MDP] ZIP    lister ou extraire une archive

  Au quotidien
  cd [DOSSIER]  pwd  tree    se déplacer, savoir où l'on est, voir l'arbre
  grep [-inr] MOTIF FICHIER  chercher un mot dans des fichiers
  head / tail [-n N] FICHIER le début ou la fin d'un fichier
  wc  strings  man COMMANDE  compter, lire le texte d'un binaire, l'aide
  whoami  id  hostname  uname -a  date  echo  neofetch
  clear  history  exit       effacer, revoir ses commandes, quitter

Clavier : Tab complète, ↑ ↓ l'historique, Ctrl+C annule, Ctrl+L efface,
Ctrl+R cherche dans l'historique.

Exemples, dans l'ordre d'une analyse :

  lsblk
  mount -o ro /dev/sdb1 /mnt/usb
  ls /mnt/usb
  exiftool /mnt/usb/photo.png
  binwalk -e /mnt/usb/photo.png
  ls _photo.png.extracted
  unzip -P MOT_DE_PASSE _photo.png.extracted/FICHIER.zip
  cat journal_effaceur.log

Pas de shell : ni ; ni | ni & ni $ ni redirections. Le dossier de travail est ~/cas-0417 :
binwalk et unzip y extraient toujours.`;

// ---- The files -------------------------------------------------------------------------------

type Node =
  | { kind: "dir"; entries: () => string[] }
  | { kind: "file"; bytes: () => Buffer; type: "png" | "zip" | "text" | "zlib" | "data"; time: string; mode: string };

const hex = (n: number) => n.toString(16).toUpperCase();

function filesystem(ctx: Context): Map<string, Node> {
  const { evidence, dock } = ctx;
  const extracted = `${CASE}/_photo.png.extracted`;
  const zipName = `${hex(evidence.zipAt)}.zip`;
  const zlibName = hex(evidence.png.idatData);
  const tree = new Map<string, Node>();
  const dir = (path: string, entries: () => string[]) => tree.set(path, { kind: "dir", entries });
  const file = (path: string, bytes: () => Buffer, type: Extract<Node, { kind: "file" }>["type"], time: string, mode = "-rw-r--r--") =>
    tree.set(path, { kind: "file", bytes, type, time, mode });

  dir("/", () => ["bin", "boot", "dev", "etc", "home", "mnt", "tmp", "usr", "var"]);
  for (const d of ["/bin", "/boot", "/etc", "/tmp", "/usr", "/var"]) dir(d, () => []);
  dir("/dev", () => ["sda", "sda1", "sda2", ...(dock.plugged ? ["sdb", "sdb1"] : [])]);
  dir("/home", () => ["archiviste"]);
  dir(HOME, () => ["cas-0417"]);
  dir(CASE, () => [
    "PROCEDURE.txt",
    ...(dock.extracted ? ["_photo.png.extracted"] : []),
    ...(dock.unzipped ? [ARCHIVE_ENTRY] : []),
  ]);
  file(`${CASE}/PROCEDURE.txt`, () => Buffer.from(PROCEDURE), "text", "déc.   1 18:30");
  dir("/mnt", () => ["usb"]);
  dir(MOUNT, () => (dock.mounted ? [".Trash-1000", "LISEZMOI.txt", "photo.png"] : []));
  if (dock.mounted) {
    const mode = "-rwxr-xr-x";
    dir(`${MOUNT}/.Trash-1000`, () => []);
    file(`${MOUNT}/photo.png`, () => evidence.file, "png", "déc.   3 02:09", mode);
    file(`${MOUNT}/LISEZMOI.txt`, () => Buffer.from(LISEZMOI), "text", "déc.   3 02:14", mode);
  }
  if (dock.extracted) {
    dir(extracted, () => [zlibName, `${zlibName}.zlib`, zipName]);
    file(`${extracted}/${zipName}`, () => evidence.zip, "zip", "déc.   3 02:21");
    file(`${extracted}/${zlibName}`, () => Buffer.alloc(evidence.png.width * evidence.png.height * 3 + evidence.png.height), "data", "déc.   3 02:21");
    file(`${extracted}/${zlibName}.zlib`, () => evidence.file.subarray(evidence.png.idatData, evidence.zipAt - 16), "zlib", "déc.   3 02:21");
  }
  if (dock.unzipped) {
    file(`${CASE}/${ARCHIVE_ENTRY}`, () => Buffer.from(unzipEntry(evidence.zip, ctx.puzzle.zipPassword) ?? ""), "text", "déc.   3 02:09");
  }
  return tree;
}

/** A path as typed, made absolute from the working folder (~ is the home folder). */
export function resolve(path: string, cwd: string = CASE): string {
  let full = path === "~" ? HOME : path.startsWith("~/") ? `${HOME}/${path.slice(2)}` : path.startsWith("/") ? path : `${cwd}/${path}`;
  const parts: string[] = [];
  for (const part of full.split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") parts.pop();
    else parts.push(part);
  }
  full = `/${parts.join("/")}`;
  return full;
}

const base = (path: string) => path.split("/").filter(Boolean).pop() ?? "/";

/** The folder as the prompt shows it: ~ for the home folder. */
export const tilde = (path: string) => (path === HOME ? "~" : path.startsWith(`${HOME}/`) ? `~${path.slice(HOME.length)}` : path);

/** The working folder the page sent, if it is a folder of the station; ~/cas-0417 otherwise. */
export function workingFolder(cwd: unknown, tree: Map<string, Node>): string {
  if (typeof cwd !== "string" || !cwd.startsWith("/") || cwd.length > LINE_MAX) return CASE;
  const path = resolve(cwd);
  return tree.get(path)?.kind === "dir" ? path : CASE;
}

/** Words of a command line; quotes group words, nothing else is interpreted. */
export function words(line: string): string[] | null {
  const out: string[] = [];
  let current = "";
  let quote: string | null = null;
  let started = false;
  for (const ch of line) {
    if (quote) {
      if (ch === quote) quote = null;
      else current += ch;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
      started = true;
    } else if (/\s/.test(ch)) {
      if (started || current) out.push(current);
      current = "";
      started = false;
    } else {
      current += ch;
      started = true;
    }
  }
  if (quote) return null;
  if (started || current) out.push(current);
  return out;
}

// ---- The commands ------------------------------------------------------------------------------

function lsblk(args: string[], dock: DockState): string {
  const full = args.includes("-f");
  if (args.some((a) => a !== "-f")) return `lsblk: option invalide -- '${args.find((a) => a !== "-f")}'`;
  if (full) {
    return [
      "NAME   FSTYPE FSVER LABEL         UUID                                 FSAVAIL FSUSE% MOUNTPOINTS",
      "sda",
      "├─sda1 vfat   FAT32               4E2B-1C07                             505.9M     1% /boot/efi",
      "└─sda2 ext4   1.0                 6f0c2a51-9d1e-4c3a-8a7e-2046a0417c01  398.2G    10% /",
      ...(dock.plugged ? ["sdb", `└─sdb1 vfat   FAT32 EVIDENCE_0417 0417-2046                               ${dock.mounted ? "  7.5G     1% /mnt/usb" : ""}`] : []),
    ].join("\n");
  }
  return [
    "NAME   MAJ:MIN RM   SIZE RO TYPE MOUNTPOINTS",
    "sda      8:0    0 476.9G  0 disk ",
    "├─sda1   8:1    0   512M  0 part /boot/efi",
    "└─sda2   8:2    0 476.4G  0 part /",
    ...(dock.plugged ? ["sdb      8:16   1   7.5G  0 disk ", `└─sdb1   8:17   1   7.5G  ${dock.mounted === "ro" ? "1" : "0"} part ${dock.mounted ? MOUNT : ""}`] : []),
  ].join("\n");
}

function mount(args: string[], dock: DockState, cwd: string): { output: string; dock: DockState } {
  const mounts = [
    "/dev/sda2 on / type ext4 (rw,relatime)",
    "/dev/sda1 on /boot/efi type vfat (rw,relatime,fmask=0077,dmask=0077)",
    "tmpfs on /tmp type tmpfs (rw,nosuid,nodev)",
    ...(dock.mounted ? [`/dev/sdb1 on ${MOUNT} type vfat (${dock.mounted},nosuid,nodev,relatime,uid=1000,gid=1000)`] : []),
  ];
  if (args.length === 0) return { output: mounts.join("\n"), dock };
  let options: string[] = [];
  const rest: string[] = [];
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === "-o") options = (args[++i] ?? "").split(",");
    else if (args[i] === "-r" || args[i] === "--read-only") options.push("ro");
    else if (args[i] === "-w" || args[i] === "--rw") options.push("rw");
    else if (args[i].startsWith("-")) return { output: `mount: option invalide -- '${args[i].replace(/^-+/, "")}'`, dock };
    else rest.push(args[i]);
  }
  const readOnly = options.includes("ro");
  const remount = options.includes("remount");
  if (remount) {
    const target = rest[0] ? resolve(rest[0], cwd) : "";
    if (!dock.mounted || (target !== MOUNT && target !== "/dev/sdb1")) return { output: `mount: ${rest[0] ?? ""}: pas monté.`, dock };
    const mounted = readOnly ? "ro" : "rw";
    return { output: mounted === "ro" ? "" : "mount: /mnt/usb: remonté en lecture-écriture.", dock: { ...dock, mounted } };
  }
  if (rest.length !== 2) return { output: "Usage\u00a0: mount [-o ro] PÉRIPHÉRIQUE DOSSIER", dock };
  const [device, point] = [rest[0], resolve(rest[1], cwd)];
  if (!dock.plugged || !/^\/dev\/sdb1$/.test(device)) {
    if (device === "/dev/sdb" && dock.plugged) return { output: `mount: ${point}: wrong fs type, bad option, bad superblock on /dev/sdb, missing codepage or helper program, or other error.\n       (indice\u00a0: c'est la partition /dev/sdb1 qui contient les fichiers)`, dock };
    return { output: `mount: ${point}: special device ${device} does not exist.`, dock };
  }
  if (point !== MOUNT) return { output: `mount: ${point}: mount point does not exist.`, dock };
  if (dock.mounted) return { output: `mount: ${MOUNT}: /dev/sdb1 already mounted on ${MOUNT}.`, dock };
  const mounted = readOnly ? "ro" : "rw";
  const warning =
    mounted === "rw"
      ? `\n⚠ Preuve montée en LECTURE-ÉCRITURE : le moindre accès peut modifier ses dates et la rendre contestable.\n  Pour corriger : mount -o remount,ro ${MOUNT}`
      : "";
  return { output: warning.trimStart(), dock: { ...dock, mounted } };
}

function listing(path: string, name: string, node: Node, long: boolean): string {
  if (!long) return name;
  if (node.kind === "dir") return `drwxr-xr-x 2 archiviste archiviste  4096 déc.   3 02:14 ${name}`;
  const size = String(node.bytes().length).padStart(5);
  return `${node.mode} 1 archiviste archiviste ${size} ${node.time} ${name}`;
}

function ls(args: string[], tree: Map<string, Node>, cwd: string): string {
  const flags = args.filter((a) => a.startsWith("-")).join("");
  const bad = flags.replace(/-/g, "").replace(/[lahL1]/g, "");
  if (bad) return `ls: option invalide -- '${bad[0]}'`;
  const long = flags.includes("l");
  const all = flags.includes("a");
  const targets = args.filter((a) => !a.startsWith("-"));
  const blocks: string[] = [];
  for (const typed of targets.length ? targets : ["."]) {
    const path = resolve(typed, cwd);
    const node = tree.get(path);
    if (!node) {
      blocks.push(`ls: impossible d'accéder à '${typed}': Aucun fichier ou dossier de ce type`);
      continue;
    }
    if (node.kind === "file") {
      blocks.push(listing(path, typed, node, long));
      continue;
    }
    const names = node.entries().filter((n) => all || !n.startsWith(".")).sort((a, b) => a.replace(/^[._]/, "").localeCompare(b.replace(/^[._]/, "")));
    const shown = all ? [".", "..", ...names] : names;
    const lines = shown.map((n) => {
      const child = n === "." || n === ".." ? ({ kind: "dir", entries: () => [] } as Node) : tree.get(`${path === "/" ? "" : path}/${n}`);
      return child ? listing(`${path}/${n}`, n, child, long) : n;
    });
    const header = targets.length > 1 ? `${typed}:\n` : "";
    blocks.push(header + (long ? [`total ${Math.max(4, lines.length * 4)}`, ...lines].join("\n") : lines.join("  ")));
  }
  return blocks.join("\n\n");
}

function cat(args: string[], tree: Map<string, Node>, cwd: string): string {
  if (args.length === 0) return "cat\u00a0: il manque un fichier (cette station n'a pas d'entrée standard).";
  return args
    .map((typed) => {
      const node = tree.get(resolve(typed, cwd));
      if (!node) return `cat: ${typed}: Aucun fichier ou dossier de ce type`;
      if (node.kind === "dir") return `cat: ${typed}: est un dossier`;
      if (node.type !== "text") {
        const head = node
          .bytes()
          .subarray(0, 48)
          .toString("latin1")
          .replace(/[^\x20-\x7e]/g, "·");
        return `${head}…\n[fichier binaire\u00a0: affichage abrégé — utilisez file, exiftool ou binwalk]`;
      }
      return node.bytes().toString("utf8").replace(/\n$/, "");
    })
    .join("\n");
}

function describe(node: Node, ev: Evidence): string {
  if (node.kind === "dir") return "directory";
  switch (node.type) {
    case "png":
      return `PNG image data, ${ev.png.width} x ${ev.png.height}, 8-bit/color RGB, non-interlaced`;
    case "zip":
      return "Zip archive data, at least v2.0 to extract, compression method=deflate";
    case "zlib":
      return "zlib compressed data";
    case "data":
      return "data";
    case "text":
      return /[^\x00-\x7f]/.test(node.bytes().toString("utf8")) ? "Unicode text, UTF-8 text" : "ASCII text";
  }
}

function fileCommand(args: string[], tree: Map<string, Node>, ev: Evidence, cwd: string): string {
  if (args.length === 0) return "Usage: file [-bchikLlNnprsSvzZ0] [--apple] [--extension] [--mime-encoding] [--mime-type] FILE...";
  return args
    .map((typed) => {
      if (typed === "/dev/sdb1" || typed === "/dev/sdb") return `${typed}: block special (8/${typed.endsWith("1") ? 17 : 16})`;
      const node = tree.get(resolve(typed, cwd));
      return node ? `${typed}: ${describe(node, ev)}` : `${typed}: cannot open \`${typed}' (No such file or directory)`;
    })
    .join("\n");
}

/** binwalk and unzip always write into ~/cas-0417: said plainly when the player stands elsewhere. */
const elsewhere = (cwd: string, name: string) => (cwd === CASE ? "" : `\n(écrit dans ~/cas-0417/${name} : la station extrait toujours dans le dossier du cas)`);

const kB = (n: number) => (n < 1000 ? `${n} bytes` : `${(n / 1000).toFixed(1)} kB`);
const field = (label: string, value: string | number) => `${label.padEnd(32)}: ${value}`;

function exiftool(args: string[], tree: Map<string, Node>, ev: Evidence, cwd: string): string {
  const targets = args.filter((a) => !a.startsWith("-"));
  if (targets.length === 0) return "Syntax:  exiftool [OPTIONS] FILE\n\nConsult the exiftool documentation for a full list of options.";
  return targets
    .map((typed) => {
      const path = resolve(typed, cwd);
      const node = tree.get(path);
      if (!node || node.kind === "dir") return `Error: File not found - ${typed}`;
      const bytes = node.bytes();
      const dir = path.slice(0, path.lastIndexOf("/")) || "/";
      const common = [
        field("ExifTool Version Number", "13.10"),
        field("File Name", base(path)),
        field("Directory", dir),
        field("File Size", kB(bytes.length)),
        field("File Modification Date/Time", "2046:12:03 02:09:51+01:00"),
        field("File Permissions", node.mode),
      ];
      if (node.type === "png") {
        return [
          ...common,
          field("File Type", "PNG"),
          field("File Type Extension", "png"),
          field("MIME Type", "image/png"),
          field("Image Width", ev.png.width),
          field("Image Height", ev.png.height),
          field("Bit Depth", ev.png.bitDepth),
          field("Color Type", "RGB"),
          field("Compression", "Deflate/Inflate"),
          field("Filter", "Adaptive"),
          field("Interlace", ev.png.interlace ? "Adam7 Interlace" : "Noninterlaced"),
          ...ev.png.text.map(([key, value]) => field(key, value)),
          ...(ev.png.end < bytes.length ? [field("Warning", "[minor] Trailer data after PNG IEND chunk")] : []),
          field("Image Size", `${ev.png.width}x${ev.png.height}`),
          field("Megapixels", ((ev.png.width * ev.png.height) / 1e6).toFixed(3)),
        ].join("\n");
      }
      if (node.type === "zip") {
        return [
          ...common,
          field("File Type", "ZIP"),
          field("File Type Extension", "zip"),
          field("MIME Type", "application/zip"),
          field("Zip Required Version", 20),
          field("Zip Bit Flag", "0x0001"),
          field("Zip Compression", "Deflated"),
          field("Zip Modify Date", "2046:12:03 02:09:50"),
          field("Zip CRC", `0x${ev.entry.crc.toString(16).padStart(8, "0")}`),
          field("Zip Compressed Size", ev.entry.compressed),
          field("Zip Uncompressed Size", ev.entry.size),
          field("Zip File Name", ev.entry.name),
        ].join("\n");
      }
      if (node.type === "text") {
        const text = bytes.toString("utf8");
        return [
          ...common,
          field("File Type", "TXT"),
          field("File Type Extension", "txt"),
          field("MIME Type", "text/plain"),
          field("MIME Encoding", "utf-8"),
          field("Newlines", "Unix LF"),
          field("Line Count", text.split("\n").length - 1),
          field("Word Count", text.split(/\s+/).filter(Boolean).length),
        ].join("\n");
      }
      return [...common, field("Error", "Unknown file type")].join("\n");
    })
    .join("\n========\n");
}

function binwalk(args: string[], tree: Map<string, Node>, ev: Evidence, dock: DockState, cwd: string): { output: string; dock: DockState } {
  const extract = args.includes("-e") || args.includes("--extract");
  const unknown = args.find((a) => a.startsWith("-") && a !== "-e" && a !== "--extract");
  if (unknown) return { output: `binwalk: option non disponible sur cette station\u00a0: ${unknown}`, dock };
  const targets = args.filter((a) => !a.startsWith("-"));
  if (targets.length !== 1) return { output: "Usage: binwalk [-e] FILE", dock };
  const node = tree.get(resolve(targets[0], cwd));
  if (!node) return { output: `General Error: Cannot open file ${targets[0]} (CWD: ${cwd}) : [Errno 2] No such file or directory: '${targets[0]}'`, dock };
  if (node.kind === "dir") return { output: `General Error: Cannot open file ${targets[0]} : [Errno 21] Is a directory`, dock };
  const row = (offset: number, text: string) => `${String(offset).padEnd(14)}${`0x${hex(offset)}`.padEnd(16)}${text}`;
  const header = ["", "DECIMAL       HEXADECIMAL     DESCRIPTION", "-".repeat(80)];
  if (node.type === "png") {
    const end = ev.zipAt + ev.zip.length - 22;
    const table = [
      ...header,
      row(0, `PNG image, ${ev.png.width} x ${ev.png.height}, 8-bit/color RGB, non-interlaced`),
      row(ev.png.idatData, "Zlib compressed data, best compression"),
      row(ev.zipAt, `Zip archive data, encrypted at least v2.0 to extract, compressed size: ${ev.entry.compressed}, uncompressed size: ${ev.entry.size}, name: ${ev.entry.name}`),
      row(end, "End of Zip archive, footer length: 22"),
      "",
    ];
    if (!extract) return { output: table.join("\n"), dock };
    return { output: table.join("\n") + elsewhere(cwd, "_photo.png.extracted"), dock: { ...dock, extracted: true } };
  }
  if (node.type === "zip") {
    return {
      output: [...header, row(0, `Zip archive data, encrypted at least v2.0 to extract, compressed size: ${ev.entry.compressed}, uncompressed size: ${ev.entry.size}, name: ${ev.entry.name}`), row(ev.zip.length - 22, "End of Zip archive, footer length: 22"), ""].join("\n"),
      dock,
    };
  }
  return { output: [...header, ""].join("\n"), dock };
}

function unzip(args: string[], tree: Map<string, Node>, ctx: Context, password: string | undefined, cwd: string): Omit<TerminalResult, "cwd"> {
  const { dock, evidence } = ctx;
  let list = false;
  let pass = password;
  const files: string[] = [];
  for (let i = 0; i < args.length; i += 1) {
    const a = args[i];
    if (a === "-l") list = true;
    else if (a === "-o" || a === "-q") continue;
    else if (a === "-P") pass = args[++i] ?? "";
    else if (a === "-d") return { output: "unzip: l'option -d est désactivée sur cette station\u00a0: l'extraction se fait dans ~/cas-0417.", dock };
    else if (a.startsWith("-")) return { output: `unzip: option non disponible sur cette station\u00a0: ${a}`, dock };
    else files.push(a);
  }
  if (files.length !== 1) return { output: "UnZip 6.00 of 20 April 2009.\nUsage: unzip [-l] [-P MOT_DE_PASSE] ARCHIVE.zip", dock };
  const typed = files[0];
  const node = tree.get(resolve(typed, cwd));
  if (!node || node.kind === "dir") return { output: `unzip:  cannot find or open ${typed}, ${typed}.zip or ${typed}.ZIP.`, dock };
  const isPhoto = node.kind === "file" && node.type === "png";
  if (node.type !== "zip" && !isPhoto) {
    return { output: `Archive:  ${typed}\n  End-of-central-directory signature not found.  Either this file is not\n  a zipfile, or it constitutes one disk of a multi-part archive.`, dock };
  }
  const offsetNote = isPhoto ? `warning [${typed}]:  ${evidence.zipAt} extra bytes at beginning or within zipfile\n  (attempting to process anyway)\n` : "";
  if (list) {
    return {
      output: `Archive:  ${typed}\n${offsetNote}  Length      Date    Time    Name\n---------  ---------- -----   ----\n${String(evidence.entry.size).padStart(9)}  2046-12-03 02:09   ${ARCHIVE_ENTRY}\n---------                     -------\n${String(evidence.entry.size).padStart(9)}                     1 file`,
      dock,
    };
  }
  if (pass === undefined) return { output: `Archive:  ${typed}\n${offsetNote}`.trimEnd(), dock, prompt: { kind: "password", command: `unzip ${typed}`, file: typed } };
  if (unzipEntry(evidence.zip, pass) === null) {
    return { output: `Archive:  ${typed}\n${offsetNote}   skipping: ${ARCHIVE_ENTRY}    incorrect password\n(indice\u00a0: le mot de passe est celui de c.verdier, écrit à l'envers, de la dernière lettre à la première)`, dock, wrong: true };
  }
  const replaced = dock.unzipped ? "replace journal_effaceur.log? [y]es: y\n" : "";
  return { output: `Archive:  ${typed}\n${offsetNote}${replaced}  inflating: ${ARCHIVE_ENTRY}${elsewhere(cwd, ARCHIVE_ENTRY)}`, dock: { ...dock, unzipped: true } };
}

/** The lines printed when the key is plugged into the dock (the kernel's messages). */
export const PLUG_MESSAGES = [
  "[ 8042.117302] usb 1-2: new high-speed USB device number 7 using xhci_hcd",
  "[ 8042.268551] usb 1-2: New USB device found, idVendor=abcd, idProduct=1234, bcdDevice= 1.00",
  "[ 8042.268559] usb 1-2: Product: EVIDENCE_0417",
  "[ 8042.270113] usb-storage 1-2:1.0: USB Mass Storage device detected",
  "[ 8043.301877] sd 6:0:0:0: [sdb] 15728640 512-byte logical blocks: (8.05 GB/7.50 GiB)",
  "[ 8043.302941] sd 6:0:0:0: [sdb] Write Protect is off",
  "[ 8043.318820]  sdb: sdb1",
  "[ 8043.319906] sd 6:0:0:0: [sdb] Attached SCSI removable disk",
].join("\n");


// ---- The everyday commands --------------------------------------------------------------------

const MISSING = "Aucun fichier ou dossier de ce type";
type FileNode = Extract<Node, { kind: "file" }>;

const childPath = (dir: string, name: string) => `${dir === "/" ? "" : dir}/${name}`;
const byName = (a: string, b: string) => a.replace(/^[._]/, "").localeCompare(b.replace(/^[._]/, ""));

function cd(args: string[], tree: Map<string, Node>, cwd: string): { output: string; cwd: string } {
  if (args.length > 1) return { output: "cd: trop d'arguments", cwd };
  const typed = args[0] ?? "~";
  const path = resolve(typed, cwd);
  const node = tree.get(path);
  if (!node) return { output: `cd: ${typed}: ${MISSING}`, cwd };
  if (node.kind !== "dir") return { output: `cd: ${typed}: N'est pas un dossier`, cwd };
  return { output: "", cwd: path };
}

function treeCommand(args: string[], tree: Map<string, Node>, cwd: string): string {
  const unknown = args.find((a) => a.startsWith("-") && a !== "-a");
  if (unknown) return `tree: option non disponible sur cette station : ${unknown}`;
  const all = args.includes("-a");
  const typed = args.find((a) => !a.startsWith("-")) ?? ".";
  const root = resolve(typed, cwd);
  if (tree.get(root)?.kind !== "dir") return `${typed}  [error opening dir]\n\n0 directories, 0 files`;
  const lines = [typed];
  let dirs = 0;
  let files = 0;
  const walk = (path: string, prefix: string, depth: number) => {
    const node = tree.get(path);
    if (node?.kind !== "dir") return;
    const names = node.entries().filter((n) => all || !n.startsWith(".")).sort(byName);
    names.forEach((name, i) => {
      const last = i === names.length - 1;
      const child = childPath(path, name);
      lines.push(`${prefix}${last ? "└── " : "├── "}${name}`);
      if (tree.get(child)?.kind === "dir") {
        dirs += 1;
        if (depth < 8) walk(child, `${prefix}${last ? "    " : "│   "}`, depth + 1);
      } else files += 1;
    });
  };
  walk(root, "", 1);
  return [...lines, "", `${dirs} directories, ${files} files`].join("\n");
}

/** The files under a folder, with the name grep shows for each. */
function filesUnder(tree: Map<string, Node>, path: string, shown: string): { shown: string; node: FileNode }[] {
  const node = tree.get(path);
  if (!node) return [];
  if (node.kind === "file") return [{ shown, node }];
  return node
    .entries()
    .sort(byName)
    .flatMap((name) => filesUnder(tree, childPath(path, name), shown === "." ? name : `${shown.replace(/\/$/, "")}/${name}`));
}

function grep(args: string[], tree: Map<string, Node>, cwd: string): string {
  let ignore = false;
  let numbers = false;
  let recursive = false;
  let invert = false;
  const rest: string[] = [];
  for (const a of args) {
    if (/^-[inrRv]+$/.test(a)) {
      for (const flag of a.slice(1)) {
        if (flag === "i") ignore = true;
        else if (flag === "n") numbers = true;
        else if (flag === "v") invert = true;
        else recursive = true;
      }
    } else if (a.startsWith("-") && a.length > 1) return `grep: option non disponible sur cette station : ${a}`;
    else rest.push(a);
  }
  const [pattern, ...typed] = rest;
  if (pattern === undefined) return "Usage : grep [-inrv] MOTIF FICHIER…";
  if (typed.length === 0 && !recursive) return "grep : il manque un fichier (cette station n'a pas d'entrée standard).";
  const needle = ignore ? pattern.toLowerCase() : pattern;
  const has = (text: string) => (ignore ? text.toLowerCase() : text).includes(needle);
  const errors: string[] = [];
  const found: { shown: string; node: FileNode }[] = [];
  for (const t of typed.length ? typed : ["."]) {
    const path = resolve(t, cwd);
    const node = tree.get(path);
    if (!node) errors.push(`grep: ${t}: ${MISSING}`);
    else if (node.kind === "dir" && !recursive) errors.push(`grep: ${t}: est un dossier`);
    else found.push(...filesUnder(tree, path, t));
  }
  const named = found.length > 1 || recursive;
  const out: string[] = [];
  for (const { shown, node } of found) {
    if (node.type !== "text") {
      if (has(node.bytes().toString("latin1"))) out.push(`grep: ${shown} : fichiers binaires correspondent`);
      continue;
    }
    node
      .bytes()
      .toString("utf8")
      .replace(/\n$/, "")
      .split("\n")
      .forEach((line, i) => {
        if (has(line) !== invert) out.push(`${named ? `${shown}:` : ""}${numbers ? `${i + 1}:` : ""}${line}`);
      });
  }
  return [...errors, ...out].join("\n");
}

function headTail(which: "head" | "tail", args: string[], tree: Map<string, Node>, cwd: string): string {
  let n = 10;
  const files: string[] = [];
  for (let i = 0; i < args.length; i += 1) {
    const a = args[i];
    if (a === "-n") n = Number(args[++i]);
    else if (/^-n\d+$/.test(a)) n = Number(a.slice(2));
    else if (/^-\d+$/.test(a)) n = Number(a.slice(1));
    else if (a.startsWith("-") && a.length > 1) return `${which}: option non disponible sur cette station : ${a}`;
    else files.push(a);
  }
  if (!Number.isInteger(n) || n < 0) return `${which}: nombre de lignes incorrect`;
  if (files.length === 0) return `${which} : il manque un fichier (cette station n'a pas d'entrée standard).`;
  return files
    .map((t) => {
      const node = tree.get(resolve(t, cwd));
      const header = files.length > 1 ? `==> ${t} <==\n` : "";
      if (!node) return `${which}: impossible d'ouvrir '${t}' en lecture: ${MISSING}`;
      if (node.kind === "dir") return `${which}: erreur de lecture de '${t}': est un dossier`;
      if (node.type !== "text") return `${header}[${t} : fichier binaire — utilisez file, exiftool, binwalk ou strings]`;
      const lines = node.bytes().toString("utf8").replace(/\n$/, "").split("\n");
      const picked = which === "head" ? lines.slice(0, n) : n === 0 ? [] : lines.slice(-n);
      return header + picked.join("\n");
    })
    .join("\n\n");
}

function wc(args: string[], tree: Map<string, Node>, cwd: string): string {
  const flags = args.filter((a) => a.startsWith("-") && a.length > 1).join("").replace(/-/g, "");
  const bad = flags.replace(/[lwc]/g, "");
  if (bad) return `wc: option non disponible sur cette station : -${bad[0]}`;
  const files = args.filter((a) => !a.startsWith("-") || a === "-");
  if (files.length === 0) return "wc : il manque un fichier (cette station n'a pas d'entrée standard).";
  const pick = flags ? [flags.includes("l"), flags.includes("w"), flags.includes("c")] : [true, true, true];
  const totals = [0, 0, 0];
  const rows: string[] = [];
  for (const t of files) {
    const node = tree.get(resolve(t, cwd));
    if (!node) {
      rows.push(`wc: ${t}: ${MISSING}`);
      continue;
    }
    if (node.kind === "dir") {
      rows.push(`wc: ${t}: est un dossier`);
      continue;
    }
    const bytes = node.bytes();
    const text = bytes.toString(node.type === "text" ? "utf8" : "latin1");
    const counts = [text.split("\n").length - 1, text.split(/\s+/).filter(Boolean).length, bytes.length];
    counts.forEach((c, i) => (totals[i] += c));
    rows.push(`${counts.filter((_, i) => pick[i]).map((c) => String(c).padStart(7)).join(" ")} ${t}`);
  }
  if (files.length > 1) rows.push(`${totals.filter((_, i) => pick[i]).map((c) => String(c).padStart(7)).join(" ")} total`);
  return rows.join("\n");
}

function strings(args: string[], tree: Map<string, Node>, cwd: string): string {
  let min = 4;
  const files: string[] = [];
  for (let i = 0; i < args.length; i += 1) {
    const a = args[i];
    if (a === "-n") min = Number(args[++i]);
    else if (/^-n?\d+$/.test(a)) min = Number(a.replace(/^-n?/, ""));
    else if (a.startsWith("-") && a.length > 1) return `strings: option non disponible sur cette station : ${a}`;
    else files.push(a);
  }
  if (!Number.isInteger(min) || min < 1) return "strings: longueur minimale incorrecte";
  min = Math.min(Math.max(min, 2), 64);
  if (files.length === 0) return "strings : il manque un fichier (cette station n'a pas d'entrée standard).";
  return files
    .map((t) => {
      const node = tree.get(resolve(t, cwd));
      if (!node) return `strings: '${t}': ${MISSING}`;
      if (node.kind === "dir") return `strings: Avertissement : '${t}' est un dossier`;
      const runs = node.bytes().toString("latin1").match(new RegExp(`[\\x20-\\x7e\\t]{${min},}`, "g")) ?? [];
      if (runs.length <= 80) return runs.join("\n");
      return [...runs.slice(0, 40), `[… ${runs.length - 80} lignes masquées : essayez strings -n 8 ${t}]`, ...runs.slice(-40)].join("\n");
    })
    .join("\n");
}

/** man's pages: the synopsis and one sentence each. */
const MANUAL: Record<string, [string, string]> = {
  lsblk: ["lsblk [-f]", "liste les supports de stockage branchés et leurs partitions. -f ajoute le système de fichiers et l'étiquette."],
  mount: ["mount [-o ro] PÉRIPHÉRIQUE DOSSIER", "rattache une partition à un dossier. Avec -o ro, en lecture seule : la règle d'or pour une preuve."],
  ls: ["ls [-la] [CHEMIN…]", "liste un dossier. -l en détail, -a avec les fichiers cachés (ceux dont le nom commence par un point)."],
  cat: ["cat FICHIER…", "affiche un fichier texte en entier."],
  less: ["less FICHIER…", "sur cette station, affiche le fichier en entier, comme cat."],
  file: ["file FICHIER…", "devine le type d'un fichier d'après son contenu, pas d'après son extension."],
  exiftool: ["exiftool FICHIER", "lit les métadonnées d'un fichier : dimensions, dates, auteur, description…"],
  binwalk: ["binwalk [-e] FICHIER", "cherche des signatures de fichiers à l'intérieur d'un fichier. -e extrait ce qu'il trouve dans ~/cas-0417."],
  unzip: ["unzip [-l] [-P MOT_DE_PASSE] ARCHIVE", "liste (-l) ou extrait une archive ZIP dans ~/cas-0417. Sans -P, le mot de passe est demandé sans écho."],
  cd: ["cd [DOSSIER]", "change de dossier. Seul, revient au dossier personnel (~). cd .. remonte d'un cran, cd - revient au dossier précédent."],
  pwd: ["pwd", "affiche le chemin du dossier courant."],
  tree: ["tree [-a] [DOSSIER]", "dessine l'arbre des dossiers et des fichiers."],
  grep: ["grep [-i] [-n] [-r] [-v] MOTIF FICHIER…", "affiche les lignes qui contiennent le motif. -i ignore les majuscules, -n numérote, -r fouille tout un dossier, -v garde les autres lignes."],
  head: ["head [-n N] FICHIER…", "affiche les N premières lignes (10 par défaut)."],
  tail: ["tail [-n N] FICHIER…", "affiche les N dernières lignes (10 par défaut)."],
  wc: ["wc [-l] [-w] [-c] FICHIER…", "compte les lignes, les mots et les octets."],
  strings: ["strings [-n N] FICHIER", "extrait les suites de caractères lisibles d'un fichier binaire (4 au moins, ou N)."],
  whoami: ["whoami", "affiche le nom de l'utilisateur connecté."],
  id: ["id", "affiche l'utilisateur, son groupe principal et ses groupes."],
  hostname: ["hostname", "affiche le nom de la machine."],
  uname: ["uname [-a]", "affiche le système. -a ajoute la machine, le noyau et l'architecture."],
  date: ["date", "affiche la date et l'heure de la station."],
  echo: ["echo TEXTE…", "affiche le texte."],
  man: ["man COMMANDE", "affiche la page d'aide d'une commande."],
  help: ["help", "liste toutes les commandes autorisées."],
  neofetch: ["neofetch", "présente la station."],
  clear: ["clear", "efface l'écran (aussi Ctrl+L)."],
  history: ["history", "liste les commandes déjà tapées. ↑ et ↓ les rappellent, Ctrl+R les cherche."],
  exit: ["exit", "quitte la station et revient dans la salle."],
};

function man(args: string[]): string {
  const name = args.find((a) => !a.startsWith("-"));
  if (!name) return "Quelle page de manuel voulez-vous ? Par exemple : man binwalk";
  const page = MANUAL[name];
  if (!page) return `Il n'y a pas de page de manuel pour ${name.slice(0, 40)}.`;
  const title = `${name.toUpperCase()}(1)`;
  const middle = `Station ${HOSTS.forensic.name}`;
  const gap = Math.max(2, Math.floor((72 - title.length * 2 - middle.length) / 2));
  return [
    `${title}${" ".repeat(gap)}${middle}${" ".repeat(gap)}${title}`,
    "",
    "NOM",
    `       ${name} — ${page[1]}`,
    "",
    "SYNOPSIS",
    `       ${page[0]}`,
    "",
    "VOIR AUSSI",
    "       help",
  ].join("\n");
}

/** neofetch: our own drawing, an archive box of the museum. */
function neofetch(dock: DockState, elapsed: number): string {
  const art = [
    "    .-------------.   ",
    "   /  ARCHIVES   /|   ",
    "  +-------------+ |   ",
    "  | [] [] [] [] | |   ",
    "  | [] [] [] [] | |   ",
    "  | [] [] [] [] | +   ",
    "  |   MUSÉE     |/    ",
    "  +-------------+     ",
    "                      ",
    "                      ",
  ];
  const user = `archiviste@${HOSTS.forensic.name}`;
  const info = [
    user,
    "-".repeat(user.length),
    "OS : archiviste-os 46.04 LTS x86_64",
    `Hôte : ${HOSTS.forensic.role}`,
    "Noyau : 9.2.0-soc",
    "Shell : zsh 5.9 (simulé, liste blanche)",
    "Réseau : aucun — station isolée",
    `Preuve : ${dock.plugged ? `${EVIDENCE_LABEL} (sdb${dock.mounted ? `, montée ${dock.mounted === "ro" ? "en lecture seule" : "en LECTURE-ÉCRITURE"}` : ""})` : "dock USB vide"}`,
    `Heure : ${wallClock(elapsed)}, nuit du 3 décembre 2046`,
    `Domaine : ${DOMAIN}`,
  ];
  return art.map((line, i) => `${line}${info[i] ?? ""}`.trimEnd()).join("\n");
}

const UNREACHABLE = (command: string) =>
  `${command}: connect: Network is unreachable\n(${HOSTS.forensic.name} n'a aucune interface réseau, et c'est voulu : une preuve s'analyse sur une machine isolée, pour que rien ne la modifie ni ne la fasse fuir.)`;
const NETWORK = new Set(["ping", "ssh", "nmap", "curl", "wget", "nc", "netcat", "telnet", "ftp", "scp", "traceroute", "ip", "ifconfig"]);
const WRITERS = new Set(["rm", "shred", "dd", "mv", "cp", "touch", "mkdir", "rmdir", "chmod", "chown", "truncate"]);
const EDITORS = new Set(["vim", "vi", "nano", "emacs", "nvim"]);
const SHELLS = new Set(["bash", "sh", "zsh", "python", "python3", "perl", "node", "php", "ruby"]);

/** Runs one line. `password` is the answer to unzip's question, sent apart so the page never echoes it. */
export function run(line: string, ctx: Context, password?: string, cwd?: string): TerminalResult {
  const { dock } = ctx;
  const tree = filesystem(ctx);
  const here = workingFolder(cwd, tree);
  const say = (output: string): TerminalResult => ({ output, dock, cwd: here });
  const trimmed = line.trim();
  if (!trimmed) return say("");
  if (trimmed.length > LINE_MAX) return say("zsh: ligne trop longue");
  if (/[;&|`$<>\\(){}]|\n/.test(trimmed)) {
    return say("Opérateurs de shell désactivés sur cette station d'analyse (; | & $ > < `). Une commande à la fois.");
  }
  const parts = words(trimmed);
  if (!parts || parts.length === 0) return say("zsh: guillemet non fermé");
  const [command, ...args] = parts;
  const elapsed = ctx.elapsed ?? 0;
  switch (command) {
    case "help":
      return say(HELP);
    case "lsblk":
      return say(lsblk(args, dock));
    case "mount":
      return { ...mount(args, dock, here), cwd: here };
    case "ls":
      return say(ls(args, tree, here));
    case "cat":
    case "less":
    case "more":
      return say(cat(args, tree, here));
    case "file":
      return say(fileCommand(args, tree, ctx.evidence, here));
    case "exiftool":
      return say(exiftool(args, tree, ctx.evidence, here));
    case "binwalk":
      return { ...binwalk(args, tree, ctx.evidence, dock, here), cwd: here };
    case "unzip":
      return { ...unzip(args, tree, ctx, password, here), cwd: here };
    case "cd": {
      const moved = cd(args, tree, here);
      return { output: moved.output, dock, cwd: moved.cwd };
    }
    case "pwd":
      return say(here);
    case "tree":
      return say(treeCommand(args, tree, here));
    case "grep":
      return say(grep(args, tree, here));
    case "head":
    case "tail":
      return say(headTail(command, args, tree, here));
    case "wc":
      return say(wc(args, tree, here));
    case "strings":
      return say(strings(args, tree, here));
    case "whoami":
      return say("archiviste");
    case "id":
      return say("uid=1000(archiviste) gid=1000(archiviste) groupes=1000(archiviste),24(cdrom),46(plugdev),100(users)");
    case "hostname":
      return say(HOSTS.forensic.name);
    case "uname":
      return say(args.includes("-a") ? `Linux ${HOSTS.forensic.name} 9.2.0-soc #1 SMP PREEMPT_DYNAMIC archiviste-os 46.04 x86_64 GNU/Linux` : "Linux");
    case "date":
      return say(`lun. 03 déc. 2046 ${wallClock(elapsed)} CET`);
    case "echo":
      return say(args.join(" "));
    case "man":
      return say(man(args));
    case "neofetch":
      return say(neofetch(dock, elapsed));
    case "clear":
    case "history":
    case "exit":
      return say("");
    case "sudo":
      return say("archiviste n'est pas dans le fichier sudoers. Cet incident sera signalé. (Et aucune commande n'en a besoin ici.)");
    case "apt":
    case "apt-get":
    case "pip":
      return say(`E: Impossible de joindre le dépôt : ${HOSTS.forensic.name} est hors réseau. Tous les outils utiles sont déjà installés (tapez help).`);
    default:
      if (NETWORK.has(command)) return say(UNREACHABLE(command));
      if (WRITERS.has(command)) {
        return say(`${command}: refusé. Sur une station d'analyse, on ne modifie ni ne supprime rien : la preuve doit rester intacte pour valoir quelque chose.`);
      }
      if (EDITORS.has(command)) return say(`${command}: pas d'éditeur sur cette station : une preuve ne se modifie pas. Pour lire : cat, less, head, tail.`);
      if (SHELLS.has(command)) return say(`${command}: pas d'interpréteur sur cette station d'analyse, seulement une liste blanche de commandes. Tapez help.`);
      return say(`zsh: commande introuvable : ${command.slice(0, 40)} (cette station n'accepte qu'une liste blanche de commandes, tapez help)`);
  }
}

/** Tab: what the last word can become. Command names first; then the entries of the folder the word points to. */
export function complete(line: string, ctx: Context, cwd?: string): string[] {
  if (!line.trim() || line.length > LINE_MAX || /[;&|`$<>\\(){}]|\n/.test(line)) return [];
  const parts = words(line);
  if (!parts || parts.length === 0) return [];
  const fresh = /\s$/.test(line);
  const word = fresh ? "" : parts[parts.length - 1];
  const position = fresh ? parts.length : parts.length - 1;
  const commands = (prefix: string) => [...new Set<string>(COMMANDS)].filter((c) => c.startsWith(prefix)).sort();
  if (position === 0) return commands(word);
  if (position === 1 && (parts[0] === "man" || parts[0] === "sudo")) return commands(word);
  const tree = filesystem(ctx);
  const here = workingFolder(cwd, tree);
  const slash = word.lastIndexOf("/");
  const folderPart = slash >= 0 ? word.slice(0, slash + 1) : "";
  const prefix = word.slice(slash + 1);
  const folder = resolve(folderPart || ".", here);
  const node = tree.get(folder);
  if (node?.kind !== "dir") return [];
  return node
    .entries()
    .filter((name) => name.startsWith(prefix) && (prefix.startsWith(".") || !name.startsWith(".")))
    .sort(byName)
    .slice(0, 60)
    .map((name) => `${folderPart}${name}${tree.get(childPath(folder, name))?.kind === "dir" ? "/" : ""}`);
}
