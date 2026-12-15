// BUILD ONLY — a ZIP archive (APPNOTE 6.3) of the extension package for upload, reproducible:
// entries in name order, stored without compression, every date 1980-01-01 00:00, no extra
// fields, no attributes. Same files, same bytes.

import { crc32 } from "./icons.ts";

const DOS_DATE = (0 << 9) | (1 << 5) | 1; // 1980-01-01
const DOS_TIME = 0;

function le16(n: number): number[] {
  return [n & 0xff, (n >>> 8) & 0xff];
}

function le32(n: number): number[] {
  return [n & 0xff, (n >>> 8) & 0xff, (n >>> 16) & 0xff, (n >>> 24) & 0xff];
}

/** The archive of `files` (name → bytes). Names are plain relative paths with "/". */
export function zip(files: Map<string, Uint8Array>): Uint8Array {
  const encoder = new TextEncoder();
  const parts: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  const names = [...files.keys()].sort();
  for (const name of names) {
    if (!/^[A-Za-z0-9._-]+(\/[A-Za-z0-9._-]+)*$/.test(name) || name.split("/").some((part) => part === "." || part === "..")) {
      throw new Error(`zip: unexpected file name ${name}`);
    }
    const data = files.get(name)!;
    const nameBytes = encoder.encode(name);
    const crc = crc32(data);
    const common = [...le16(10), ...le16(0), ...le16(0), ...le16(DOS_TIME), ...le16(DOS_DATE), ...le32(crc), ...le32(data.length), ...le32(data.length), ...le16(nameBytes.length), ...le16(0)];
    const local = Uint8Array.from([...le32(0x04034b50), ...common]);
    parts.push(local, nameBytes, data);
    central.push(Uint8Array.from([...le32(0x02014b50), ...le16(10), ...common, ...le16(0), ...le16(0), ...le16(0), ...le32(0), ...le32(offset)]), nameBytes);
    offset += local.length + nameBytes.length + data.length;
  }
  const centralSize = central.reduce((n, p) => n + p.length, 0);
  const end = Uint8Array.from([...le32(0x06054b50), ...le16(0), ...le16(0), ...le16(names.length), ...le16(names.length), ...le32(centralSize), ...le32(offset), ...le16(0)]);
  const all = [...parts, ...central, end];
  const out = new Uint8Array(all.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of all) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}
