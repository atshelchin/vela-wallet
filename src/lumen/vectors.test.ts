// Lumen Code conformance (PROTOCOL §15) against the official vectors, every category.
//
// vectors/lumen/test-vectors.json is an unchanged copy of the MIT-licensed file
//   lumen-code/test/vectors/test-vectors.json  (format "lumen-code test vectors", version 2)
// copied from /Volumes/data/production2/airkeys/app-web/airkeys.app/node_modules/lumen-code/
// (byte-identical to /Volumes/data/production/qr/test/vectors/test-vectors.json),
// sha256 5ac1e18b18a285b5bc843e1f8afce20237d7a86bb379658cc85632e83e70a49f.
//
// The "differential" section holds digests of the reference decoders' outcomes on pseudo-random
// corpora. The corpus generators below follow lumen-code test/corpus.js call for call (they must,
// for the digests to be comparable); the decoders under test are this repository's.

import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { blockPlan, blockSeed } from "./blocks.ts";
import { crc16, crc16Bits, crc32 } from "./checksum.ts";
import { encodeDescriptor, parseDescriptor } from "./descriptor.ts";
import { FountainDecoder } from "./fountain-decoder.ts";
import { FountainEncoder, encodingTuple, fountainParams, ldpcRows, piRow } from "./fountain.ts";
import { encodeFrameCells } from "./frame.ts";
import { type FrameHeader, cellsPerCodeword, decodeHeaderBits, encodeHeaderBits, headerDerived } from "./header.ts";
import { inflate } from "./inflate.ts";
import { dataCellCount, gridLayout } from "./layout.ts";
import { Rng, mix32 } from "./mix.ts";
import { type ModeId, bitsPerCell } from "./modes.ts";
import { decodePacket, encodePacket } from "./packet.ts";
import { Receiver, type ReceiverLimits } from "./receiver.ts";
import { rsCorrect, rsEncode } from "./reed-solomon.ts";
import { type EccLevel, Sender, chooseCodeword } from "./sender.ts";
import { utf8Encode } from "./utf8.ts";

const VECTORS_PATH = join(import.meta.dir, "..", "..", "vectors", "lumen", "test-vectors.json");
const VECTORS_SHA256 = "5ac1e18b18a285b5bc843e1f8afce20237d7a86bb379658cc85632e83e70a49f";
const RAW = readFileSync(VECTORS_PATH);
// The vectors file is untyped JSON.
const V: any = JSON.parse(RAW.toString("utf8"));

function hex(bytes: Uint8Array): string {
  let out = "";
  for (const byte of bytes) {
    out += byte.toString(16).padStart(2, "0");
  }
  return out;
}

function unhex(text: string): Uint8Array {
  const out = new Uint8Array(text.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(text.slice(2 * i, 2 * i + 2), 16);
  }
  return out;
}

/** The vectors' "*Crc32 of an integer list": CRC-32 of the list as little-endian u32 values. */
function crcOfInts(values: ArrayLike<number>): number {
  const bytes = new Uint8Array(values.length * 4);
  for (let i = 0; i < values.length; i++) {
    const v = values[i]! >>> 0;
    bytes[4 * i] = v & 0xff;
    bytes[4 * i + 1] = (v >>> 8) & 0xff;
    bytes[4 * i + 2] = (v >>> 16) & 0xff;
    bytes[4 * i + 3] = v >>> 24;
  }
  return crc32(bytes);
}

function bytesOf(length: number, seed: number): Uint8Array {
  const rng = new Rng(seed);
  const out = new Uint8Array(length);
  for (let i = 0; i < length; i++) {
    out[i] = rng.next() & 255;
  }
  return out;
}

function bitString(bits: Uint8Array): string {
  return Array.from(bits).join("");
}

function bitsOf(text: string): Uint8Array {
  return Uint8Array.from(text, (c) => (c === "1" ? 1 : 0));
}

test("the vectors file is the pinned copy", () => {
  expect(createHash("sha256").update(RAW).digest("hex")).toBe(VECTORS_SHA256);
  expect(V.format).toBe("lumen-code test vectors");
  expect(V.version).toBe(2);
});

describe("primitives (Appendix A)", () => {
  for (const e of V.crc32) {
    test(`crc32 "${e.ascii}"`, () => expect(crc32(utf8Encode(e.ascii))).toBe(e.crc32));
  }
  for (const e of V.crc16) {
    test(`crc16 "${e.ascii}"`, () => expect(crc16(utf8Encode(e.ascii))).toBe(e.crc16));
  }
  for (const e of V.mix32) {
    test(`mix32 ${e.x}`, () => expect(mix32(e.x)).toBe(e.out));
  }
  for (const e of V.rng) {
    test(`rng ${e.seed}`, () => {
      const rng = new Rng(e.seed);
      expect(e.first8.map(() => rng.next())).toEqual(e.first8);
    });
  }
  test("check values of the spec text", () => {
    expect(mix32(1)).toBe(1753845952);
    expect(mix32(0x51ed)).toBe(1153879395);
    expect(crc32(utf8Encode("123456789"))).toBe(0xcbf43926);
    expect(crc16(utf8Encode("123456789"))).toBe(0x29b1);
  });
});

describe("Reed–Solomon (§7.1)", () => {
  for (const e of V.reedSolomon.encode) {
    test(`encode nsym=${e.nsym}`, () => expect(hex(rsEncode(unhex(e.message), e.nsym))).toBe(e.codeword));
  }
  for (const e of V.reedSolomon.decode) {
    test(`decode nsym=${e.nsym} errors=${e.errors} erasures=${e.erasures.length}`, () => {
      expect(2 * e.errors + e.erasures.length).toBeLessThanOrEqual(e.nsym);
      const word = unhex(e.received);
      expect(rsCorrect(word, e.nsym, e.erasures)).toBe(true);
      expect(hex(word)).toBe(e.codeword);
    });
  }
});

describe("grid layouts (§4)", () => {
  for (const e of V.layouts) {
    test(`${e.X} × ${e.Y}`, () => {
      const L = gridLayout(e.X, e.Y);
      expect(L.latticeX).toEqual(e.lx);
      expect(L.latticeY).toEqual(e.ly);
      expect(L.dataCells).toBe(e.dataCells);
      expect(dataCellCount(e.X, e.Y)).toBe(e.dataCells);
      expect(crc32(L.kind)).toBe(e.kindCrc32);
      expect(crc32(L.light)).toBe(e.fixedCrc32);
      expect(Array.from(L.dataOrder.subarray(0, 32))).toEqual(e.dataOrderFirst32);
      expect(crcOfInts(L.dataOrder)).toBe(e.dataOrderCrc32);
      expect(L.headerCells.map((h) => [h[0], h[1], h[69]])).toEqual(e.headerCells);
      expect(L.headerCells.map(crcOfInts)).toEqual(e.headerCellsCrc32);
      expect(Array.from(L.whitening.subarray(0, 32))).toEqual(e.whitenFirst32);
      expect(crc32(L.whitening)).toBe(e.whitenCrc32);
    });
  }
});

describe("frame headers (§6)", () => {
  for (const e of V.headers.encode) {
    test(`encode ${JSON.stringify(e.fields)}`, () => {
      for (let copy = 0; copy < 4; copy++) {
        expect(bitString(encodeHeaderBits(e.fields, copy))).toBe(e.copies[copy]);
      }
    });
  }
  for (const e of V.headers.decode) {
    test(`decode "${e.name}" (copy ${e.copy})`, () => {
      const result = decodeHeaderBits(bitsOf(e.bits), e.copy);
      if (e.error !== undefined) {
        expect(result.ok).toBe(false);
        expect(result.ok ? null : result.defect).toBe(e.error); // the name is informative; ours agree
      } else {
        expect(result.ok ? result.header : result.defect).toEqual(e.header);
      }
    });
  }
});

describe("frames from explicit packets (§7, §15 encoder)", () => {
  for (const e of V.frames) {
    test(`${e.X} × ${e.Y} mode ${e.mode} n=${e.n} nsym=${e.nsym} seq=${e.seq}`, () => {
      const header: FrameHeader = { mode: e.mode, X: e.X, Y: e.Y, n: e.n, nsym: e.nsym, seq: e.seq };
      const cells = encodeFrameCells(header, e.packets.map(unhex));
      expect(crc32(cells)).toBe(e.cellsCrc32);
      if (e.cells !== undefined) {
        expect(hex(cells)).toBe(e.cells);
      }
    });
  }
});

describe("packets (§8.1–8.3)", () => {
  for (const e of V.packets.encode) {
    test(`encode tid=${e.tid}`, () => {
      const bytes = encodePacket({ tid: e.tid, metadata: e.meta, sbn: e.sbn, esi: e.esi, payload: unhex(e.payload) });
      expect(hex(bytes)).toBe(e.bytes);
    });
  }
  for (const e of V.packets.decode) {
    test(`decode "${e.name}"`, () => {
      const bytes = unhex(e.bytes);
      const action = new Receiver().pushPacket(bytes);
      if (e.error !== undefined) {
        expect(action).toBe("discard");
        return;
      }
      const p = decodePacket(bytes)!;
      expect({ tid: p.tid, meta: p.metadata, sbn: p.sbn, esi: p.esi, T: p.payload.length }).toEqual(e.packet);
      if (!e.packet.meta) {
        expect(action).toBe("keep");
      }
    });
  }
});

describe("file descriptors (§8.4)", () => {
  for (const e of V.descriptors.encode) {
    test(`encode "${e.name}" T=${e.T}`, () => {
      const bytes = encodeDescriptor({ flags: e.flags, payloadLength: e.payloadLength, fileSize: e.fileSize, crc32: e.crc, name: e.name }, e.T);
      expect(hex(bytes)).toBe(e.bytes);
      if (e.decodedName !== undefined) {
        const parsed = parseDescriptor(unhex(e.bytes));
        expect(parsed.ok && parsed.descriptor.name).toBe(e.decodedName);
      }
    });
  }
  for (const e of V.descriptors.decode) {
    test(`decode "${e.name}"`, () => {
      const result = parseDescriptor(unhex(e.bytes));
      if (e.error !== undefined) {
        expect(result.ok ? "accepted" : result.defect).toBe(e.error);
        return;
      }
      expect(result.ok).toBe(true);
      const d = result.ok ? result.descriptor : null;
      expect({
        flags: d!.flags,
        payloadLength: d!.payloadLength,
        fileSize: d!.fileSize,
        crc: d!.crc32,
        name: d!.name,
        records: d!.records.map((r) => ({ type: r.type, value: hex(r.value) })),
      }).toEqual(e.descriptor);
    });
  }
});

describe("fountain code (§9)", () => {
  for (const e of V.fountainParams) {
    test(`params K=${e.K}`, () => {
      const p = fountainParams(e.K);
      expect([p.S, p.P, p.P1, p.W, p.L]).toEqual([e.S, e.P, e.P1, e.W, e.L]);
    });
  }
  for (const e of V.fountainSeed) {
    test(`seed tid=${e.tid} sbn=${e.sbn}`, () => expect(blockSeed(e.tid, e.sbn)).toBe(e.seed));
  }
  test("tuples", () => {
    const tv = V.fountainTuples;
    const params = fountainParams(tv.K);
    for (const t of tv.tuples) {
      expect(encodingTuple(params, tv.seed, t.esi)).toEqual({ lt: t.lt, pi: t.pi });
    }
  });
  test("LDPC row 0 and PI row 0", () => {
    const rv = V.fountainRows;
    expect(ldpcRows(rv.K, fountainParams(rv.K).S)[0]).toEqual(rv.ldpcRow0);
    const pi0 = piRow(rv.K, 0, rv.seed);
    expect(crcOfInts(pi0)).toBe(rv.piRow0Crc32);
    expect(pi0.slice(0, 16)).toEqual(rv.piRow0First16);
  });
  test("encoding symbols", () => {
    const sv = V.fountainSymbols;
    const payload = unhex(sv.payload);
    const block = new Uint8Array(Math.ceil(payload.length / sv.T) * sv.T); // §9.2: zero bytes after the payload
    block.set(payload);
    const encoder = new FountainEncoder(block, sv.T, sv.seed);
    for (const s of sv.symbols) {
      expect(hex(encoder.encode(s.esi))).toBe(s.data);
    }
  });
  for (const [index, e] of V.fountainDecode.entries()) {
    test(`decode #${index} K=${e.K} with ${e.symbols.length} symbols: ${e.decodable ? "decodable" : "not decodable"}`, () => {
      const decoder = new FountainDecoder(e.K, e.T, e.seed);
      for (const s of e.symbols) {
        decoder.add(s.esi, unhex(s.data));
      }
      const out = decoder.decode();
      if (e.decodable) {
        expect(out === null ? null : hex(out)).toBe(e.block);
      } else {
        expect(out).toBeNull();
      }
    });
  }
  for (const e of V.blockPlans) {
    test(`block plan L=${e.payloadLength} T=${e.T}`, () => {
      const p = blockPlan(e.payloadLength, e.T);
      expect([p.Kt, p.Z, p.sizes, p.starts]).toEqual([e.Kt, e.Z, e.sizes, e.starts]);
    });
  }
});

describe("packet streams through the receiver (§11.2, §11.3)", () => {
  for (const stream of V.streams) {
    test(stream.name, () => {
      const receiver = new Receiver(stream.limits as Partial<ReceiverLimits> | undefined);
      stream.steps.forEach((step: any, index: number) => {
        const where = `step ${index}`;
        if (step.push !== undefined) {
          expect(`${where}: ${receiver.pushPacket(unhex(step.push))}`).toBe(`${where}: ${step.result}`);
        } else if ("finish" in step) {
          const result = receiver.tryFinish();
          const normal =
            result === null ? null : result.kind === "file" ? { file: hex(result.file.bytes), name: result.file.name } : { error: "check" };
          expect([where, normal]).toEqual([where, step.finish]);
        } else if (step.state !== undefined) {
          expect(`${where}: ${receiver.progress()?.state ?? "new"}`).toBe(`${where}: ${step.state}`);
        }
      });
    });
  }
});

// ---------------------------------------------------------------- differential corpora

/** Header bits with any field values and a correct CRC, masked for `copy` (corpus.js rawHeaderBits). */
function rawHeaderBits(f: { version: number; mode: number; X: number; Y: number; n: number; nsym: number; seq: number; reserved: number }, copy: number): Uint8Array {
  const bits = new Uint8Array(70);
  let p = 0;
  const put = (v: number, w: number): void => {
    for (let i = w - 1; i >= 0; i--) {
      bits[p++] = (v >>> i) & 1;
    }
  };
  put(f.version, 4);
  put(f.mode, 2);
  put(f.X, 9);
  put(f.Y, 9);
  put(f.n, 8);
  put(f.nsym >>> 1, 7);
  put(f.seq, 8);
  put(f.reserved, 7);
  put(crc16Bits(bits, 54), 16);
  for (let i = 0; i < 70; i++) {
    bits[i]! ^= mix32(0x4c554d45 + i + 977 * copy) & 1;
  }
  return bits;
}

function u32be(v: number): number[] {
  return [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255];
}

describe("differential corpora (outcome digests of the reference decoders)", () => {
  const D = V.differential;

  test(`headers: ${D.header.count} random headers`, () => {
    const r = new Rng(D.header.seed);
    const record: number[] = [];
    for (let i = 0; i < D.header.count; i++) {
      const version = r.next() % 4 === 0 ? r.next() % 16 : 1;
      const mode = r.next() % 4;
      const X = r.next() % 2 === 0 ? 40 + (r.next() % 472) : r.next() % 512;
      const Y = r.next() % 2 === 0 ? 40 + (r.next() % 472) : r.next() % 512;
      const n = r.next() % 256;
      const nsym = 2 * (r.next() % 128);
      const seq = r.next() % 256;
      const reserved = r.next() % 128;
      const copy = i % 4;
      const bits = rawHeaderBits({ version, mode, X, Y, n, nsym, seq, reserved }, copy);
      if (r.next() % 8 === 0) {
        bits[r.next() % 70]! ^= 1;
      }
      const result = decodeHeaderBits(bits, copy);
      if (!result.ok) {
        record.push(0);
      } else {
        const h = result.header;
        record.push(1, h.mode, h.X >> 8, h.X & 255, h.Y >> 8, h.Y & 255, h.n, h.nsym, h.seq);
      }
    }
    expect(crc32(Uint8Array.from(record))).toBe(D.header.digest);
  });

  test(`descriptors: ${D.descriptor.count} random descriptors`, () => {
    const r = new Rng(D.descriptor.seed);
    const record: number[] = [];
    for (let i = 0; i < D.descriptor.count; i++) {
      const T = 16 + (r.next() % 240);
      const d = new Uint8Array(T);
      for (let j = 0; j < T; j++) {
        d[j] = r.next() & 255;
      }
      if (r.next() % 8 !== 0) d[0] = 1;
      if (r.next() % 8 !== 0) d[1]! &= 1;
      if (r.next() % 4 !== 0) d[14] = r.next() % (T - 14);
      if (r.next() % 4 !== 0) d[6] = d[7] = 0;
      if (r.next() % 4 !== 0) d.copyWithin(2, 6, 10);
      if (r.next() % 4 !== 0) {
        for (let j = 15; j < 15 + d[14]! && j < T; j++) {
          d[j] = 0x20 + (r.next() % 95);
        }
      }
      if (r.next() % 2 === 0) d.fill(0, Math.min(T, 15 + d[14]!));
      const result = parseDescriptor(d);
      if (!result.ok) {
        record.push(0);
        continue;
      }
      const x = result.descriptor;
      const name = utf8Encode(x.name);
      record.push(1, x.flags, ...u32be(x.payloadLength), ...u32be(x.fileSize), ...u32be(x.crc32), name.length, ...name, x.records.length);
      for (const rec of x.records) {
        record.push(rec.type, rec.value.length, ...rec.value);
      }
    }
    expect(crc32(Uint8Array.from(record))).toBe(D.descriptor.digest);
  });

  test(`inflate: ${D.inflate.count} mutated DEFLATE streams`, () => {
    const bases: Uint8Array[] = D.inflate.bases.map(unhex);
    const fileLen: number = D.inflate.fileLen;
    for (const base of bases) {
      expect(inflate(base, fileLen)?.length).toBe(fileLen);
    }
    const r = new Rng(D.inflate.seed);
    const record: number[] = [];
    for (let i = 0; i < D.inflate.count; i++) {
      let s = bases[r.next() % bases.length]!.slice();
      const op = r.next() % 4;
      if (op === 0) {
        const at = r.next() % s.length;
        s[at]! ^= 1 << (r.next() % 8);
      } else if (op === 1) {
        s = s.subarray(0, r.next() % s.length);
      } else if (op === 2) {
        const at = r.next() % s.length;
        s[at] = r.next() & 255;
      } else {
        s = Uint8Array.from([...s, r.next() & 255]);
      }
      const limit = r.next() % 2 === 0 ? fileLen : r.next() % (fileLen + 1);
      const out = inflate(s, limit);
      if (out === null) {
        record.push(0);
      } else {
        record.push(1, ...u32be(out.length), ...u32be(crc32(out)));
      }
    }
    expect(crc32(Uint8Array.from(record))).toBe(D.inflate.digest);
  });

  test(`fountain: ${D.fountain.count} random symbol sets (decodable or not)`, () => {
    const r = new Rng(D.fountain.seed);
    const record: number[] = [];
    for (let i = 0; i < D.fountain.count; i++) {
      const K = 1 + (r.next() % 60);
      const tid = r.next() & 0xffff;
      const block = new Uint8Array(K * 4);
      for (let j = 0; j < block.length; j++) {
        block[j] = r.next() & 255;
      }
      const count = K - 1 + (r.next() % 5);
      const esis: number[] = [];
      while (esis.length < count) {
        const e = r.next() & 0xffff;
        if (!esis.includes(e)) {
          esis.push(e);
        }
      }
      const seed = blockSeed(tid, 0);
      const encoder = new FountainEncoder(block, 4, seed);
      const decoder = new FountainDecoder(K, 4, seed);
      for (const e of esis) {
        decoder.add(e, encoder.encode(e));
      }
      const out = decoder.decode();
      if (out !== null) {
        expect(hex(out)).toBe(hex(block));
      }
      record.push(out === null ? 0 : 1);
    }
    expect(crc32(Uint8Array.from(record))).toBe(D.fountain.digest);
  });
});

describe("reference sender (§10.2, §10.3; informative)", () => {
  for (const e of V.referenceSender.codewordChoice) {
    test(`codeword choice ${e.X} × ${e.Y} mode ${e.mode} ECC ${e.eccLevel}`, () => {
      const L = gridLayout(e.X, e.Y);
      const bpc = bitsPerCell(e.mode as ModeId);
      const { n, nsym } = chooseCodeword(L.dataCells, bpc, e.eccLevel as EccLevel);
      const m = headerDerived({ mode: e.mode, X: e.X, Y: e.Y, n, nsym, seq: 0 }).codewords;
      expect([n, nsym, cellsPerCodeword(n, bpc), m]).toEqual([e.n, e.nsym, e.cellsPerCodeword, e.codewordsPerFrame]);
    });
  }
  test("frames 0 and 1", () => {
    const fv = V.referenceSender.frames;
    const sender = new Sender(fv.name, unhex(fv.file), { mode: fv.mode, eccLevel: fv.eccLevel, X: fv.X, Y: fv.Y, tid: fv.tid, firstSeq: fv.frame0.seq });
    expect([sender.n, sender.nsym]).toEqual([fv.n, fv.nsym]);
    const f0 = sender.nextFrame();
    const f1 = sender.nextFrame();
    expect([f0.header.seq, crc32(f0.cells)]).toEqual([fv.frame0.seq, fv.frame0.cellsCrc32]);
    expect([f1.header.seq, crc32(f1.cells)]).toEqual([fv.frame1.seq, fv.frame1.cellsCrc32]);
  });
  test("schedule: descriptor codewords and first (SBN, ESI)", () => {
    const sv = V.referenceSender.schedule;
    const sender = new Sender("big.bin", bytesOf(40000, 11), { mode: sv.mode, eccLevel: sv.eccLevel, X: sv.X, Y: sv.Y, tid: 0x0303, firstSeq: 0 });
    expect([sender.plan.Kt, sender.plan.Z, sender.codewordsPerFrame]).toEqual([sv.K, sv.blocks, sv.codewordsPerFrame]);
    const where: number[] = [];
    let first: number[][] = [];
    for (let f = 0; f < 12; f++) {
      const packets = sender.nextPackets();
      where.push(packets.findIndex((p) => (p[2]! & 0x80) !== 0));
      if (f === 0) {
        first = packets.slice(0, 6).map((p) => [p[2]! & 0x7f, (p[3]! << 8) | p[4]!]);
      }
    }
    expect(where).toEqual(sv.descriptorCodeword);
    expect(first).toEqual(sv.frame0FirstSbnEsi);
  });
});
