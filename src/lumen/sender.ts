// The sender (PROTOCOL §10): a file → an endless sequence of frames.
//
//   const sender = new Sender("request.json", bytes, { X: 86, Y: 152, tid, firstSeq });
//   const frame = sender.nextFrame();       // or: for (const frame of sender) …
//   renderer.draw(frame.cells, rgba);       // render.ts
//
// It obeys §10.1 and follows the reference choices: the parameter selection of §10.3 and the
// packet schedule of §10.2 (the `referenceSender` vectors check both).
// The caller supplies the randomness (TID, first seq) so that this module stays deterministic.

import { blockPlan, blockSeed, type BlockPlan } from "./blocks.ts";
import { bytesEqual } from "./bytes.ts";
import { crc32 } from "./checksum.ts";
import { FLAG_DEFLATE, encodeDescriptor } from "./descriptor.ts";
import { FountainEncoder } from "./fountain.ts";
import { cellsFromSlots, encodeSlots } from "./frame.ts";
import { type FrameHeader, cellsPerCodeword, headerDerived, isValidHeader } from "./header.ts";
import { inflate } from "./inflate.ts";
import { type GridLayout, gridLayout } from "./layout.ts";
import { mix32 } from "./mix.ts";
import { type ModeId, bitsPerCell, isModeId } from "./modes.ts";
import { DESCRIPTOR_INDEX, encodePacket } from "./packet.ts";

/** Parity share of the ECC levels low, medium, high, very high, in percent (§10.3). */
export const ECC_PERCENT: readonly number[] = [10, 16, 22, 30];
export type EccLevel = 0 | 1 | 2 | 3;

export interface SenderOptions {
  /** Grid size, 40 … 511 each (§4.1). */
  X: number;
  Y: number;
  /** Colour mode (§5). Default 1 (C4), the recommended default. */
  mode?: ModeId;
  /** ECC level of §10.3. Default 1 (medium). */
  eccLevel?: EccLevel;
  /** Transfer ID, 0 … 65535: a new uniformly random value for each transfer (§10.1 item 2). */
  tid: number;
  /** seq of the first frame, 0 … 255; a random value is recommended (§6.4). */
  firstSeq: number;
  /**
   * Optional: the file as one raw DEFLATE stream (for example made by the browser's "deflate-raw" compression stream).
   * The sender checks that it inflates to exactly the file (§9.1) and uses it if it is smaller.
   */
  deflated?: Uint8Array;
}

export interface SenderFrame {
  header: FrameHeader;
  /** The m packets of the frame (k bytes each), in codeword order. */
  packets: Uint8Array[];
  /** All X · Y cells (frame.ts: palette index, or CELL_INK / CELL_PAPER). */
  cells: Uint8Array;
  layout: GridLayout;
}

/** n and nsym of the reference sender (§10.3) for D data cells. */
export function chooseCodeword(dataCells: number, bpc: number, eccLevel: EccLevel): { n: number; nsym: number } {
  const pct = ECC_PERCENT[eccLevel];
  if (pct === undefined) {
    throw new RangeError("ECC level is 0 … 3");
  }
  const m0 = Math.max(1, Math.ceil(dataCells / cellsPerCodeword(255, bpc)));
  let n = 255;
  while (n > 24 && m0 * cellsPerCodeword(n, bpc) > dataCells) {
    n--;
  }
  const nsym = Math.max(4, 2 * Math.floor((n * pct + 100) / 200));
  return { n, nsym };
}

export class Sender implements Iterable<SenderFrame> {
  readonly name: string;
  readonly fileSize: number;
  readonly flags: number;
  /** The payload (§9.1): the file, or its DEFLATE stream. */
  readonly payload: Uint8Array;
  readonly tid: number;
  readonly mode: ModeId;
  readonly n: number;
  readonly nsym: number;
  /** T, the symbol size; fixed for the transfer (§8.1). */
  readonly T: number;
  /** m, the packets per frame. */
  readonly codewordsPerFrame: number;
  readonly plan: BlockPlan;
  readonly layout: GridLayout;
  private readonly encoders: FountainEncoder[];
  private readonly descriptor: Uint8Array;
  private seq: number;
  /** Frames made so far (the frame counter of §10.2). */
  private frameCount = 0;
  /** Descriptors sent so far: the next one goes in codeword mix32(count) mod m (§10.2). */
  private descriptorCount = 0;
  /** The global packet counter g of §10.2. */
  private packetCount = 0;

  constructor(fileName: string, file: Uint8Array, options: SenderOptions) {
    const mode = options.mode ?? 1;
    const eccLevel = options.eccLevel ?? 1;
    if (!isModeId(mode)) {
      throw new RangeError("mode is 0, 1 or 2");
    }
    if (!Number.isInteger(options.tid) || options.tid < 0 || options.tid > 0xffff) {
      throw new RangeError("tid is 0 … 65535");
    }
    if (!Number.isInteger(options.firstSeq) || options.firstSeq < 0 || options.firstSeq > 255) {
      throw new RangeError("firstSeq is 0 … 255");
    }
    if (file.length > 0xffffffff) {
      throw new RangeError("the file size does not fit the descriptor");
    }
    this.name = fileName;
    this.fileSize = file.length;
    this.tid = options.tid;
    this.mode = mode;
    this.seq = options.firstSeq;

    // §9.1: compress only with a stream that is exactly one DEFLATE stream of this file.
    let payload = file;
    let flags = 0;
    if (options.deflated !== undefined) {
      const check = inflate(options.deflated, file.length);
      if (check === null || !bytesEqual(check, file)) {
        throw new RangeError("`deflated` is not one raw DEFLATE stream of the file");
      }
      if (options.deflated.length < file.length) {
        payload = options.deflated.slice();
        flags = FLAG_DEFLATE;
      }
    }
    this.payload = payload;
    this.flags = flags;

    // §10.3: n and nsym from the grid; then T, m and the block plan.
    this.layout = gridLayout(options.X, options.Y);
    const { n, nsym } = chooseCodeword(this.layout.dataCells, bitsPerCell(mode), eccLevel);
    this.n = n;
    this.nsym = nsym;
    const header: FrameHeader = { mode, X: options.X, Y: options.Y, n, nsym, seq: 0 };
    if (!isValidHeader(header)) {
      throw new RangeError("the grid is too small for a packet with T ≥ 16 (§6.3)");
    }
    const derived = headerDerived(header);
    this.T = derived.T;
    this.codewordsPerFrame = derived.codewords;
    this.plan = blockPlan(payload.length, this.T); // throws if Z > 128

    // §9.2: source symbol i is payload bytes i · T … i · T + T − 1, zero bytes after the end.
    const padded = new Uint8Array(this.plan.Kt * this.T);
    padded.set(payload);
    this.encoders = [];
    for (let b = 0; b < this.plan.Z; b++) {
      const start = this.plan.starts[b]! * this.T;
      const block = padded.subarray(start, start + this.plan.sizes[b]! * this.T);
      this.encoders.push(new FountainEncoder(block, this.T, blockSeed(this.tid, b)));
    }
    this.descriptor = encodeDescriptor({ flags, payloadLength: payload.length, fileSize: file.length, crc32: crc32(file), name: fileName }, this.T);
  }

  /** The packets of the next frame (§10.2), without the cells. */
  nextPackets(): Uint8Array[] {
    const m = this.codewordsPerFrame;
    const Z = this.plan.Z;
    // §10.2 item 1–2: the descriptor in every frame if Kt ≤ 2m, otherwise in every 4th frame;
    // its codeword moves.
    // One difference from the reference schedule: with m = 1, "every frame" would fill the only
    // codeword with the descriptor in every frame, and no data packet would ever be sent (the
    // reference sender has this defect for Kt ≤ 2 on a grid with m = 1). Here, with m = 1, the
    // every-4th-frame rule applies. The schedule is the sender's choice (§10.1, §15).
    let descriptorAt = -1;
    const everyFrame = m >= 2 && this.plan.Kt <= 2 * m;
    if (everyFrame || this.frameCount % 4 === 0) {
      descriptorAt = mix32(this.descriptorCount) % m;
      this.descriptorCount++;
    }
    const packets: Uint8Array[] = [];
    for (let j = 0; j < m; j++) {
      if (j === descriptorAt) {
        packets.push(encodePacket({ tid: this.tid, metadata: true, sbn: 0, esi: DESCRIPTOR_INDEX, payload: this.descriptor }));
        continue;
      }
      // §10.2 item 3: packet g is in block g mod Z with ESI floor(g / Z) mod 65536.
      const g = this.packetCount;
      const sbn = g % Z;
      const esi = Math.floor(g / Z) % 65536;
      const symbol = this.encoders[sbn]!.encode(esi);
      packets.push(encodePacket({ tid: this.tid, metadata: false, sbn, esi, payload: symbol }));
      this.packetCount++;
    }
    this.frameCount++;
    return packets;
  }

  /** The next frame: seq increases by 1 mod 256 for each frame (§6.4). */
  nextFrame(): SenderFrame {
    const packets = this.nextPackets();
    const header: FrameHeader = { mode: this.mode, X: this.layout.X, Y: this.layout.Y, n: this.n, nsym: this.nsym, seq: this.seq };
    this.seq = (this.seq + 1) % 256;
    const slots = encodeSlots(header, packets);
    return { header, packets, cells: cellsFromSlots(this.layout, header, slots), layout: this.layout };
  }

  /** An endless sequence of frames. */
  *[Symbol.iterator](): Iterator<SenderFrame> {
    for (;;) {
      yield this.nextFrame();
    }
  }
}
