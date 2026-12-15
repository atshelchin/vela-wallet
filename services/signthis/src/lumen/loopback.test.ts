// Sender → frames → cells (no camera) → Receiver, with lost, repeated and reordered frames and
// with cell errors inside and beyond the Reed–Solomon capacity.

import { describe, expect, test } from "bun:test";
import { deflateRawSync } from "node:zlib";
import { blockPlan, blockSeed } from "./blocks.ts";
import { crc32 } from "./checksum.ts";
import { decodeFramePackets } from "./codeword-decoder.ts";
import { encodeDescriptor } from "./descriptor.ts";
import { FountainEncoder } from "./fountain.ts";
import { encodePacket } from "./packet.ts";
import { type FrameHeader, headerDerived } from "./header.ts";
import { Rng } from "./mix.ts";
import type { ModeId } from "./modes.ts";
import { type FrameReport, type ReceivedFile, Receiver } from "./receiver.ts";
import { type ScannedFrame, scanCellGrid } from "./scanned-frame.ts";
import { Sender, type SenderFrame, type SenderOptions } from "./sender.ts";
import { utf8Encode } from "./utf8.ts";

function randomBytes(length: number, seed: number): Uint8Array {
  const rng = new Rng(seed);
  const out = new Uint8Array(length);
  for (let i = 0; i < length; i++) {
    out[i] = rng.next() & 255;
  }
  return out;
}

/** A JSON text of about `size` bytes, like a SignThis request. */
function jsonOf(size: number): Uint8Array {
  const items: string[] = [];
  let i = 0;
  while (items.join(",").length < size) {
    items.push(JSON.stringify({ to: `0x${(0xabcdef0123 + i * 7919).toString(16).padStart(40, "0")}`, value: String(i * 1000003), data: "0xa9059cbb" + "00".repeat(i % 40), nonce: i }));
    i++;
  }
  return utf8Encode(`{"kind":"request","calls":[${items.join(",")}]}`);
}

function scan(frame: SenderFrame, timeMs?: number): ScannedFrame {
  const scanned = scanCellGrid(frame.cells, frame.header.X, frame.header.Y, timeMs);
  if (scanned === null) {
    throw new Error("the perfect grid must have a valid header");
  }
  return scanned;
}

/** Feeds frames until the receiver delivers a file; returns it with the number of frames used. */
function receiveAll(frames: Iterable<ScannedFrame>, receiver: Receiver = new Receiver(), maxFrames = 100000): { file: ReceivedFile | null; frames: number; reports: FrameReport[] } {
  const reports: FrameReport[] = [];
  let count = 0;
  for (const frame of frames) {
    const report = receiver.pushFrame(frame);
    reports.push(report);
    count++;
    if (report.file !== null) {
      return { file: report.file, frames: count, reports };
    }
    if (count >= maxFrames) {
      break;
    }
  }
  return { file: null, frames: count, reports };
}

function* scannedFrames(sender: Sender, count: number): Generator<ScannedFrame> {
  for (let i = 0; i < count; i++) {
    yield scan(sender.nextFrame());
  }
}

const base = (tid: number, extra: Partial<SenderOptions> = {}): SenderOptions => ({ X: 86, Y: 152, mode: 1, eccLevel: 1, tid, firstSeq: (tid * 37) & 255, ...extra });

describe("loopback: payload sizes and modes", () => {
  const cases: [string, Uint8Array, Partial<SenderOptions>][] = [
    ["0 bytes", new Uint8Array(0), {}],
    ["1 byte", Uint8Array.of(0x7b), {}],
    ["300 bytes", randomBytes(300, 1), {}],
    ["1.5 KB answer, C2 40 × 40", jsonOf(1500), { X: 40, Y: 40, mode: 0 }],
    ["20 KB request, C8 120 × 200", jsonOf(20000), { X: 120, Y: 200, mode: 2, eccLevel: 2 }],
    ["20 KB request, C4 86 × 152 ECC very high", jsonOf(20000), { eccLevel: 3 }],
    ["256 KiB, C8 249 × 153", randomBytes(256 * 1024, 2), { X: 249, Y: 153, mode: 2 }],
  ];
  for (const [index, [label, file, options]] of cases.entries()) {
    test(label, () => {
      const sender = new Sender(`file-${index}.bin`, file, base(0x1000 + index, options));
      const { file: got, frames } = receiveAll(scannedFrames(sender, 5000));
      expect(got).not.toBeNull();
      expect(got!.name).toBe(`file-${index}.bin`);
      expect(got!.bytes).toEqual(file);
      expect(got!.tid).toBe(0x1000 + index);
      // A perfect channel needs about Kt / m frames plus a few for the fountain overhead.
      expect(frames).toBeLessThanOrEqual(Math.ceil((sender.plan.Kt + 30) / (sender.codewordsPerFrame - 1)) + 2);
    });
  }

  test("compressed payload (raw DEFLATE from zlib) is inflated and checked", () => {
    const file = jsonOf(20000);
    const deflated = new Uint8Array(deflateRawSync(file, { level: 9 }));
    const sender = new Sender("request.json", file, base(0x2001, { deflated }));
    expect(sender.flags).toBe(1);
    expect(sender.payload.length).toBe(deflated.length);
    const { file: got } = receiveAll(scannedFrames(sender, 1000));
    expect(got!.bytes).toEqual(file);
  });

  test("a DEFLATE stream that is not exactly the file is refused by the sender", () => {
    const file = jsonOf(2000);
    const deflated = new Uint8Array(deflateRawSync(file));
    const trailing = Uint8Array.from([...deflated, 0]);
    expect(() => new Sender("x", file, base(1, { deflated: trailing }))).toThrow(RangeError);
    expect(() => new Sender("x", file.subarray(1), base(1, { deflated }))).toThrow(RangeError);
  });

  test("a DEFLATE stream that is not smaller is not used", () => {
    const file = randomBytes(500, 9);
    const sender = new Sender("x", file, base(2, { deflated: new Uint8Array(deflateRawSync(file)) }));
    expect(sender.flags).toBe(0);
  });
});

describe("loopback: lost, repeated and reordered frames", () => {
  test("half the frames lost, some repeated, the rest shuffled", () => {
    const file = jsonOf(20000);
    const sender = new Sender("request.json", file, base(0x3001));
    const rng = new Rng(42);
    const frames: SenderFrame[] = [];
    for (let i = 0; i < 200; i++) {
      frames.push(sender.nextFrame());
    }
    const kept: SenderFrame[] = [];
    for (const frame of frames) {
      if (rng.next() % 2 === 0) {
        continue; // lost
      }
      kept.push(frame);
      if (rng.next() % 4 === 0) {
        kept.push(frame); // repeated
      }
    }
    for (let i = kept.length - 1; i > 0; i--) {
      const j = rng.next() % (i + 1);
      [kept[i], kept[j]] = [kept[j]!, kept[i]!];
    }
    const { file: got } = receiveAll(kept.map((frame) => scan(frame)));
    expect(got!.bytes).toEqual(file);
  });

  test("the receiver starts late: the first frames (with the first descriptor) are never seen", () => {
    const file = randomBytes(5000, 3);
    const sender = new Sender("late.bin", file, base(0x3002));
    for (let i = 0; i < 7; i++) {
      sender.nextFrame();
    }
    const { file: got } = receiveAll(scannedFrames(sender, 500));
    expect(got!.bytes).toEqual(file);
  });

  test("frame keys (§11.5): a repeated frame within 1 s is skipped, after 1 s decoded again", () => {
    const sender = new Sender("k.bin", randomBytes(30000, 4), base(0x3003));
    const frame = sender.nextFrame();
    const receiver = new Receiver();
    const first = receiver.pushFrame(scan(frame, 1000));
    expect(first.packets).toBe(first.codewords);
    expect(first.skipped).toBe(0);
    const again = receiver.pushFrame(scan(frame, 1500));
    expect(again.skipped).toBe(again.codewords);
    expect(again.packets).toBe(0);
    const late = receiver.pushFrame(scan(frame, 2001));
    expect(late.skipped).toBe(0);
    expect(late.packets).toBe(late.codewords);
    // Without a capture time there are no frame keys.
    expect(receiver.pushFrame(scan(frame)).skipped).toBe(0);
  });

  test("two senders in front of the camera: both files are delivered", () => {
    const a = randomBytes(4000, 5);
    const b = jsonOf(3000);
    const senderA = new Sender("a.bin", a, base(0x4001));
    const senderB = new Sender("b.json", b, base(0x4002, { X: 60, Y: 90, mode: 2 }));
    const receiver = new Receiver();
    const delivered = new Map<string, Uint8Array>();
    for (let i = 0; i < 400 && delivered.size < 2; i++) {
      for (const sender of [senderA, senderB]) {
        const report = receiver.pushFrame(scan(sender.nextFrame()));
        if (report.file !== null) {
          delivered.set(report.file.name, report.file.bytes);
        }
      }
    }
    expect(delivered.get("a.bin")).toEqual(a);
    expect(delivered.get("b.json")).toEqual(b);
  });

  test("a reused header (§11.1 item 1) decodes, and is forgotten after 3 frames without a codeword", () => {
    const sender = new Sender("r.bin", randomBytes(3000, 6), base(0x4003));
    const receiver = new Receiver();
    expect(receiver.headerHint()).toBeNull();
    receiver.pushFrame(scan(sender.nextFrame()));
    const hint = receiver.headerHint()!;
    const next = scan(sender.nextFrame());
    const reused: ScannedFrame = { header: { ...hint }, headerSource: "reused", symbols: next.symbols };
    expect(receiver.pushFrame(reused).packets).toBe(headerDerived(hint).codewords);
    const garbage: ScannedFrame = { header: hint, headerSource: "reused", symbols: randomBytes(next.symbols.length, 7).map((v) => v & 3) };
    for (let i = 0; i < 3; i++) {
      expect(receiver.pushFrame(garbage).packets).toBe(0);
    }
    expect(receiver.headerHint()).toBeNull();
  });
});

/**
 * In C4 (2 bits per cell, 8 / 2 = 4 slots per byte) slots 4i … 4i + 3 of a codeword carry exactly
 * byte i, so corrupting them makes exactly one byte error.
 */
function corruptBytes(scanned: ScannedFrame, j: number, bytes: number[], rng: Rng, reliability?: Float32Array): void {
  const { cellsPerCodeword } = headerDerived(scanned.header);
  for (const byte of bytes) {
    const slot = j * cellsPerCodeword + 4 * byte + (rng.next() % 4);
    scanned.symbols[slot] = scanned.symbols[slot]! ^ (1 + (rng.next() % 3)); // a different colour
    if (reliability !== undefined) {
      reliability[slot] = 0.1;
    }
  }
}

function firstBytes(count: number): number[] {
  return Array.from({ length: count }, (_, i) => 3 * i);
}

describe("loopback: cell errors and Reed–Solomon capacity", () => {
  const options = base(0x5001); // C4, 86 × 152: n = 253, nsym = 40, m = 12
  const header = (): FrameHeader => new Sender("x", new Uint8Array(1), options).nextFrame().header;

  test("the grid of these tests", () => {
    const h = header();
    expect([h.mode as ModeId, h.n, h.nsym, headerDerived(h).codewords]).toEqual([1, 253, 40, 12]);
  });

  test("nsym / 2 byte errors in every codeword: all codewords decode, the file is correct", () => {
    const file = jsonOf(8000);
    const sender = new Sender("e.json", file, options);
    const rng = new Rng(11);
    const frames: ScannedFrame[] = [];
    for (let f = 0; f < 200; f++) {
      const scanned = scan(sender.nextFrame());
      const { codewords } = headerDerived(scanned.header);
      for (let j = 0; j < codewords; j++) {
        corruptBytes(scanned, j, firstBytes(scanned.header.nsym / 2), rng);
      }
      frames.push(scanned);
    }
    const { file: got, reports } = receiveAll(frames);
    expect(got!.bytes).toEqual(file);
    for (const report of reports) {
      expect(report.packets).toBe(report.codewords);
    }
  });

  test("nsym / 2 + 1 byte errors: errors-only decoding loses the codeword, erasures from reliabilities recover it", () => {
    const sender = new Sender("e.bin", randomBytes(9000, 12), options);
    const frame = sender.nextFrame();
    const rng = new Rng(13);
    const plain = scan(frame);
    const withReliability = scan(frame);
    const reliability = new Float32Array(plain.symbols.length).fill(1);
    const bad = firstBytes(plain.header.nsym / 2 + 1);
    corruptBytes(plain, 0, bad, new Rng(13));
    corruptBytes(withReliability, 0, bad, rng, reliability);
    const noErasures = decodeFramePackets(plain.header, plain.symbols);
    expect(noErasures[0]).toBeNull();
    expect(noErasures.slice(1)).toEqual(frame.packets.slice(1));
    const erasures = decodeFramePackets(withReliability.header, withReliability.symbols, reliability);
    expect(erasures).toEqual(frame.packets);
  });

  test("far beyond capacity: the damaged codewords are discarded (never a wrong packet), the file still arrives", () => {
    const file = randomBytes(12000, 14);
    const sender = new Sender("big-errors.bin", file, options);
    const rng = new Rng(15);
    const frames: ScannedFrame[] = [];
    let destroyed = 0;
    for (let f = 0; f < 300; f++) {
      const sent = sender.nextFrame();
      const scanned = scan(sent);
      const reliability = new Float32Array(scanned.symbols.length).fill(1);
      const { codewords } = headerDerived(scanned.header);
      for (let j = 0; j < codewords; j++) {
        if (rng.next() % 3 === 0) {
          corruptBytes(scanned, j, Array.from({ length: 120 }, (_, i) => 2 * i), rng, reliability);
          destroyed++;
        }
      }
      scanned.reliability = reliability;
      // Every packet that decodes is exactly the packet that was sent.
      const packets = decodeFramePackets(scanned.header, scanned.symbols, reliability);
      for (let j = 0; j < packets.length; j++) {
        if (packets[j] !== null) {
          expect(packets[j]).toEqual(sent.packets[j]!);
        }
      }
      frames.push(scanned);
    }
    expect(destroyed).toBeGreaterThan(100);
    const { file: got, reports } = receiveAll(frames);
    expect(got!.bytes).toEqual(file);
    expect(reports.some((r) => r.packets < r.codewords)).toBe(true);
  });

  test("random noise cells in C8: as long as enough codewords survive, the file is correct", () => {
    const file = jsonOf(15000);
    const sender = new Sender("noise.json", file, base(0x5002, { X: 120, Y: 200, mode: 2 }));
    const rng = new Rng(16);
    const frames: ScannedFrame[] = [];
    for (let f = 0; f < 400; f++) {
      const scanned = scan(sender.nextFrame());
      for (let s = 0; s < scanned.symbols.length; s++) {
        if (rng.next() % 100 < 2) {
          scanned.symbols[s] = rng.next() & 7; // 2 % of the cells get a random colour
        }
      }
      frames.push(scanned);
    }
    const { file: got } = receiveAll(frames);
    expect(got!.bytes).toEqual(file);
  });
});

describe("receiver limits (§11.4)", () => {
  test("a transfer larger than maxSize is refused, and nothing is allocated for it", () => {
    const sender = new Sender("huge.bin", randomBytes(70000, 17), base(0x6001));
    const receiver = new Receiver({ maxSize: 65536 });
    const report = receiver.pushFrame(scan(sender.nextFrame()));
    expect(report.refusals).toBe(1);
    expect(receiver.progress()?.state).toBe("refused");
    for (let i = 0; i < 50; i++) {
      expect(receiver.pushFrame(scan(sender.nextFrame())).file).toBeNull();
    }
    expect(receiver.progress()?.state).toBe("refused");
  });

  test("progress: collecting before the descriptor, then receiving, then complete", () => {
    const file = randomBytes(20000, 18);
    const sender = new Sender("p.bin", file, base(0x6002));
    const receiver = new Receiver();
    sender.nextFrame(); // the frame with the descriptor is lost (frame counter 0)
    receiver.pushFrame(scan(sender.nextFrame()));
    expect(receiver.progress()).toMatchObject({ state: "collecting", name: null, needed: null });
    let done: ReceivedFile | null = null;
    for (let i = 0; i < 200 && done === null; i++) {
      done = receiver.pushFrame(scan(sender.nextFrame())).file;
      const progress = receiver.progress()!;
      if (done === null && progress.state === "receiving") {
        expect(progress).toMatchObject({ name: "p.bin", fileSize: 20000, needed: sender.plan.Kt, blocks: 1 });
      }
    }
    expect(done!.bytes).toEqual(file);
    expect(receiver.progress()).toMatchObject({ state: "complete", received: sender.plan.Kt, blocksDecoded: 1 });
  });
});

describe("sender schedule", () => {
  test("with one codeword per frame and Kt ≤ 2, data packets are still sent (the reference schedule sends none)", () => {
    for (const file of [new Uint8Array(0), Uint8Array.of(1), randomBytes(20, 19)]) {
      const sender = new Sender("tiny", file, { X: 40, Y: 40, mode: 0, eccLevel: 2, tid: 0x7001, firstSeq: 0 });
      expect(sender.codewordsPerFrame).toBe(1);
      const { file: got, frames } = receiveAll(scannedFrames(sender, 100));
      expect(got!.bytes).toEqual(file);
      expect(frames).toBeLessThan(12);
    }
  });
});

describe("several source blocks (§9.2)", () => {
  test("Z = 2 with T = 16: packets of both blocks, interleaved as in §10.2, give the file", () => {
    const T = 16;
    const file = randomBytes(16384 * T + 1000, 20); // Kt = 16447 > 16384
    const plan = blockPlan(file.length, T);
    expect(plan.Z).toBe(2);
    const tid = 0x8001;
    const padded = new Uint8Array(plan.Kt * T);
    padded.set(file);
    const encoders = plan.sizes.map((K, b) => new FountainEncoder(padded.subarray(plan.starts[b]! * T, (plan.starts[b]! + K) * T), T, blockSeed(tid, b)));
    const descriptor = encodeDescriptor({ flags: 0, payloadLength: file.length, fileSize: file.length, crc32: crc32(file), name: "two-blocks.bin" }, T);
    const receiver = new Receiver();
    expect(receiver.pushPacket(encodePacket({ tid, metadata: true, sbn: 0, esi: 0, payload: descriptor }))).toBe("accept");
    let got: ReceivedFile | null = null;
    for (let g = 0; got === null && g < 2 * plan.Kt; g++) {
      const sbn = g % plan.Z;
      const esi = Math.floor(g / plan.Z);
      const action = receiver.pushPacket(encodePacket({ tid, metadata: false, sbn, esi, payload: encoders[sbn]!.encode(esi) }));
      expect(["add", "discard"]).toContain(action); // "discard" once its block is decoded
      if (g >= plan.Kt && g % 16 === 0) {
        const result = receiver.tryFinish();
        if (result?.kind === "file") {
          got = result.file;
        }
      }
    }
    expect(got!.bytes).toEqual(file);
    expect(receiver.progress()).toMatchObject({ state: "complete", blocks: 2, blocksDecoded: 2 });
  });
});
