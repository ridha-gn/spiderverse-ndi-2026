// Server only. The evidence on the USB key « Evidence #0417 »: a real file, built the way an attacker
// would (`cat image.png archive.zip > photo.png`):
//   - a PNG picture (a night shot of the rotunda) whose text chunks carry metadata, one of them the hint
//     to the archive's password;
//   - after the PNG's end (IEND), a ZIP archive protected by a password (traditional PKWARE encryption,
//     « ZipCrypto »), holding journal_effaceur.log with The Eraser's address and session key.
// Real tools read it as they would any file (exiftool, binwalk -e, unzip -P), and so does the simulated
// terminal of the forensic station, which parses these very bytes.
//
// Built at build time by scripts/escape-evidence.ts (and again in memory if that file is missing or was
// made with another key). Self-contained (node:zlib only) so that the script can import it without Next.js.

import { deflateRawSync, deflateSync, inflateRawSync } from "node:zlib";
import type { Puzzle } from "./secrets";

// ---- CRC-32 (PNG and ZIP both use it) ---------------------------------------------------------

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

const crcByte = (crc: number, byte: number) => (CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8)) >>> 0;

export function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = crcByte(crc, byte);
  return (crc ^ 0xffffffff) >>> 0;
}

// ---- The picture --------------------------------------------------------------------------------

export const PICTURE = { width: 640, height: 400 } as const;

/** The metadata of the picture, as PNG text chunks (Latin-1, as the format wants). */
export function pictureText(): [string, string][] {
  return [
    ["Title", "Rotonde - camera CAM-03"],
    ["Author", "effaceur"],
    ["Description", "Archive scellée. Clé : le mot de passe de c.verdier, écrit à l'envers (comme lu dans un miroir)."],
    ["Software", "eraser-toolkit 0.9.3"],
    ["Creation Time", "2046:12:03 02:09:51"],
  ];
}

function chunk(type: string, data: Buffer): Buffer {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, "latin1");
  const tail = Buffer.alloc(4);
  tail.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])), 0);
  return Buffer.concat([head, data, tail]);
}

/** A dim security-camera shot of the rotunda: dome, columns, floor, scan lines. No randomness. */
function pixels(): Buffer {
  const { width: w, height: h } = PICTURE;
  const rows = Buffer.alloc((w * 3 + 1) * h);
  const cx = w / 2;
  for (let y = 0; y < h; y += 1) {
    const row = y * (w * 3 + 1);
    rows[row] = 0; // filter: none
    for (let x = 0; x < w; x += 1) {
      let r = 14 + (y * 30) / h;
      let g = 20 + (y * 26) / h;
      let b = 34 + (y * 18) / h;
      // The dome, a lighter arch.
      const dx = (x - cx) / 300;
      const dy = (y - 210) / 190;
      const arch = dx * dx + dy * dy;
      if (arch < 1 && y < 210) {
        r += 18;
        g += 24;
        b += 30;
      }
      // Eight columns.
      const column = Math.abs(((x - 40) % 70) - 35) < 9 && y > 120 && y < 330 && x > 40 && x < 600;
      if (column) {
        r += 40;
        g += 44;
        b += 48;
      }
      // Empty frames between the columns: the souvenirs already erased.
      const frame = ((x - 40) % 70 > 47 || (x - 40) % 70 < 23) && y > 170 && y < 240 && x > 60 && x < 580;
      if (frame && ((x - 40) % 70 === 48 || (x - 40) % 70 === 22 || y === 171 || y === 239)) {
        r += 70;
        g += 60;
        b += 30;
      }
      // The floor's tiles.
      if (y > 330) {
        const tile = (Math.floor(x / 40) + Math.floor(y / 14)) % 2;
        r += tile * 10;
        g += tile * 10;
        b += tile * 12;
      }
      // The camera's stamp, top left.
      if (y > 12 && y < 30 && x > 12 && x < 230) {
        r = 200;
        g = 210;
        b = 205;
      }
      // Scan lines.
      const dim = y % 3 === 0 ? 0.8 : 1;
      const i = row + 1 + x * 3;
      rows[i] = Math.min(255, Math.round(r * dim));
      rows[i + 1] = Math.min(255, Math.round(g * dim));
      rows[i + 2] = Math.min(255, Math.round(b * dim));
    }
  }
  return rows;
}

export function buildPng(): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(PICTURE.width, 0);
  ihdr.writeUInt32BE(PICTURE.height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type: RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const texts = pictureText().map(([key, value]) => chunk("tEXt", Buffer.concat([Buffer.from(key, "latin1"), Buffer.from([0]), Buffer.from(value, "latin1")])));
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    ...texts,
    chunk("IDAT", deflateSync(pixels(), { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

export type PngInfo = {
  width: number;
  height: number;
  bitDepth: number;
  colourType: number;
  interlace: number;
  text: [string, string][];
  /** Where the image data starts (binwalk reports it as zlib data). */
  idatData: number;
  /** The first byte after IEND: anything from there on is not part of the picture. */
  end: number;
};

/** Reads a PNG's chunks. Null if the bytes are not a PNG. */
export function readPng(bytes: Buffer): PngInfo | null {
  if (bytes.length < 33 || bytes.readUInt32BE(0) !== 0x89504e47) return null;
  const info: PngInfo = { width: 0, height: 0, bitDepth: 0, colourType: 0, interlace: 0, text: [], idatData: -1, end: -1 };
  let at = 8;
  while (at + 12 <= bytes.length) {
    const length = bytes.readUInt32BE(at);
    const type = bytes.toString("latin1", at + 4, at + 8);
    const data = bytes.subarray(at + 8, at + 8 + length);
    if (type === "IHDR") {
      info.width = data.readUInt32BE(0);
      info.height = data.readUInt32BE(4);
      info.bitDepth = data[8];
      info.colourType = data[9];
      info.interlace = data[12];
    } else if (type === "tEXt") {
      const zero = data.indexOf(0);
      info.text.push([data.toString("latin1", 0, zero), data.toString("latin1", zero + 1)]);
    } else if (type === "IDAT" && info.idatData < 0) {
      info.idatData = at + 8;
    }
    at += 12 + length;
    if (type === "IEND") {
      info.end = at;
      break;
    }
  }
  return info.end > 0 ? info : null;
}

// ---- The archive --------------------------------------------------------------------------------

export const ARCHIVE_ENTRY = "journal_effaceur.log";
/** 2046-12-03 02:09:51, as ZIP stores it (MS-DOS date and time, years from 1980). */
const DOS_DATE = ((2046 - 1980) << 9) | (12 << 5) | 3;
const DOS_TIME = (2 << 11) | (9 << 5) | (51 >> 1);

export function journal(p: Puzzle): string {
  const line = (time: string, text: string) => `2046-12-03T${time}+01:00 srv-memoire-01 effaceur[4046]: ${text}`;
  return [
    "# journal_effaceur.log — eraser-toolkit 0.9.3",
    line("01:52:08", "implant démarré sous le compte svc-effaceur"),
    line("01:58:40", `identifiants récupérés\u00a0: ${p.curatorLogin} sur http://archives.musee.interne/archives-admin`),
    line("02:03:11", `canal de commande ouvert vers ${p.eraserIp}:8443 (TLS)`),
    line("02:03:12", `session_key=${p.sessionKey}`),
    line("02:09:51", "copie de travail déposée sur EVIDENCE_0417 (photo.png)"),
    line("02:14:00", "effacement lancé : 1 souvenir toutes les 4 minutes"),
    line("02:14:00", `arrêt d'urgence impossible tant que le canal vers ${p.eraserIp} reste ouvert`),
    "",
  ].join("\n");
}

/** Traditional PKWARE encryption: three keys stirred by each plain byte. Weak by today's standards (a lesson in itself). */
class ZipCrypto {
  private k0 = 0x12345678;
  private k1 = 0x23456789;
  private k2 = 0x34567890;
  constructor(password: string) {
    for (const byte of Buffer.from(password, "utf8")) this.update(byte);
  }
  private update(byte: number) {
    this.k0 = crcByte(this.k0, byte);
    this.k1 = (this.k1 + (this.k0 & 0xff)) >>> 0;
    this.k1 = (Math.imul(this.k1, 134775813) + 1) >>> 0;
    this.k2 = crcByte(this.k2, this.k1 >>> 24);
  }
  private stream(): number {
    const t = (this.k2 | 2) & 0xffff;
    return ((t * (t ^ 1)) >>> 8) & 0xff;
  }
  encrypt(plain: Uint8Array): Buffer {
    const out = Buffer.alloc(plain.length);
    plain.forEach((byte, i) => {
      out[i] = byte ^ this.stream();
      this.update(byte);
    });
    return out;
  }
  decrypt(cipher: Uint8Array): Buffer {
    const out = Buffer.alloc(cipher.length);
    cipher.forEach((byte, i) => {
      const plain = byte ^ this.stream();
      out[i] = plain;
      this.update(plain);
    });
    return out;
  }
}

/** The password-protected archive. `salt` makes its 12-byte encryption header (normally random) reproducible. */
export function buildZip(p: Puzzle, salt: Buffer): Buffer {
  const name = Buffer.from(ARCHIVE_ENTRY, "latin1");
  const plain = Buffer.from(journal(p), "utf8");
  const crc = crc32(plain);
  const deflated = deflateRawSync(plain, { level: 9 });
  const header = Buffer.alloc(12);
  salt.copy(header, 0, 0, 11);
  header[11] = crc >>> 24; // the check byte: lets a reader tell a wrong password at once
  const cipher = new ZipCrypto(p.zipPassword).encrypt(Buffer.concat([header, deflated]));

  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(20, 4); // version needed: 2.0
  local.writeUInt16LE(0x0001, 6); // flags: encrypted
  local.writeUInt16LE(8, 8); // method: deflate
  local.writeUInt16LE(DOS_TIME, 10);
  local.writeUInt16LE(DOS_DATE, 12);
  local.writeUInt32LE(crc, 14);
  local.writeUInt32LE(cipher.length, 18);
  local.writeUInt32LE(plain.length, 22);
  local.writeUInt16LE(name.length, 26);
  local.writeUInt16LE(0, 28);

  const central = Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50, 0);
  central.writeUInt16LE((3 << 8) | 30, 4); // made by: Unix, 3.0
  central.writeUInt16LE(20, 6);
  central.writeUInt16LE(0x0001, 8);
  central.writeUInt16LE(8, 10);
  central.writeUInt16LE(DOS_TIME, 12);
  central.writeUInt16LE(DOS_DATE, 14);
  central.writeUInt32LE(crc, 16);
  central.writeUInt32LE(cipher.length, 20);
  central.writeUInt32LE(plain.length, 24);
  central.writeUInt16LE(name.length, 28);
  central.writeUInt32LE(((0o100644 << 16) >>> 0) as number, 38); // a regular file, rw-r--r--
  central.writeUInt32LE(0, 42); // local header at 0

  const centralStart = local.length + name.length + cipher.length;
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(1, 8);
  end.writeUInt16LE(1, 10);
  end.writeUInt32LE(central.length + name.length, 12);
  end.writeUInt32LE(centralStart, 16);
  return Buffer.concat([local, name, cipher, central, name, end]);
}

export type ZipEntry = {
  name: string;
  encrypted: boolean;
  method: number;
  crc: number;
  compressed: number;
  size: number;
  /** Where the encrypted data starts, from the archive's first byte. */
  data: number;
};

/** The first entry of a ZIP archive (ours has one). Null if these bytes are not one. */
export function readZip(zip: Buffer): ZipEntry | null {
  if (zip.length < 30 || zip.readUInt32LE(0) !== 0x04034b50) return null;
  const nameLength = zip.readUInt16LE(26);
  const extra = zip.readUInt16LE(28);
  return {
    name: zip.toString("latin1", 30, 30 + nameLength),
    encrypted: (zip.readUInt16LE(6) & 1) === 1,
    method: zip.readUInt16LE(8),
    crc: zip.readUInt32LE(14),
    compressed: zip.readUInt32LE(18),
    size: zip.readUInt32LE(22),
    data: 30 + nameLength + extra,
  };
}

/** Opens the archive's entry with this password, as unzip would: the text, or null when the password is wrong. */
export function unzipEntry(zip: Buffer, password: string): string | null {
  const entry = readZip(zip);
  if (!entry || !entry.encrypted || entry.method !== 8) return null;
  const plain = new ZipCrypto(password).decrypt(zip.subarray(entry.data, entry.data + entry.compressed));
  if (plain[11] !== entry.crc >>> 24) return null;
  try {
    const text = inflateRawSync(plain.subarray(12));
    return crc32(text) === entry.crc ? text.toString("utf8") : null;
  } catch {
    // A password that passes the one-byte check by chance (1 in 256) but does not decrypt: still wrong.
    return null;
  }
}

/** Where the archive starts inside a file: the first ZIP local header. */
export const zipOffset = (bytes: Buffer) => bytes.indexOf(Buffer.from([0x50, 0x4b, 0x03, 0x04]));

export type Evidence = { file: Buffer; png: PngInfo; zipAt: number; zip: Buffer; entry: ZipEntry };

/** photo.png: the picture, then the archive, end to end. */
export function buildEvidence(p: Puzzle, salt: Buffer): Buffer {
  return Buffer.concat([buildPng(), buildZip(p, salt)]);
}

/** Reads the evidence back the way the tools do. Throws if it is not what it should be. */
export function inspectEvidence(file: Buffer): Evidence {
  const png = readPng(file);
  if (!png) throw new Error("evidence: not a PNG");
  const zipAt = zipOffset(file);
  if (zipAt !== png.end) throw new Error("evidence: no archive after the picture");
  const zip = file.subarray(zipAt);
  const entry = readZip(zip);
  if (!entry) throw new Error("evidence: unreadable archive");
  return { file, png, zipAt, zip, entry };
}
