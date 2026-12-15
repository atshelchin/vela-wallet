// The receiver core (PROTOCOL §11.1–11.5, §12): scanned frames → packets → the transfer state
// machine → the file check → the file.
//
//   const receiver = new Receiver({ maxSize: 1 << 20 });
//   for each camera image: const report = receiver.pushFrame(scannedFrame);
//                          receiver.progress() for display; report.file once the file is complete.
//
// Packets can also be given one at a time (pushPacket, tryFinish), as the `streams` vectors do.

import { FLAG_DEFLATE, type FileDescriptor, parseDescriptor } from "./descriptor.ts";
import { type BlockPlan, blockPlan, blockSeed } from "./blocks.ts";
import { bytesEqual } from "./bytes.ts";
import { crc32 } from "./checksum.ts";
import { decodeFramePackets } from "./codeword-decoder.ts";
import { FountainDecoder } from "./fountain-decoder.ts";
import { type FrameHeader, headerDerived, headerFieldDefect, headerFieldsFit } from "./header.ts";
import { inflate } from "./inflate.ts";
import { DESCRIPTOR_INDEX, decodePacket } from "./packet.ts";
import type { ScannedFrame } from "./scanned-frame.ts";

/** The limits of §11.4. */
export interface ReceiverLimits {
  /** A transfer whose L or F is larger is refused (bytes). */
  maxSize: number;
  /** Data packets kept for one key before its descriptor arrives. */
  maxKept: number;
  /** Transfer keys kept at the same time. */
  maxTransfers: number;
}

/** The values of the reference receivers (§11.4). */
export const REFERENCE_LIMITS: Readonly<ReceiverLimits> = {
  maxSize: 256 * 1024 * 1024,
  maxKept: 4096,
  maxTransfers: 4,
};

/** §11.2. "new" means that the receiver has no state for the key. */
export type TransferState = "new" | "collecting" | "receiving" | "refused" | "complete";

/** What §11.2 did with a packet (the names of the `streams` vectors). */
export type PacketAction = "discard" | "keep" | "add" | "accept" | "refuse";

export interface ReceivedFile {
  tid: number;
  /** From the sender, not trusted (§13): never a path; see displayName(). */
  name: string;
  bytes: Uint8Array;
}

/** The result of the file check (§11.3). After "check-failed" the key starts again from COLLECTING. */
export type FinishResult = { kind: "file"; file: ReceivedFile } | { kind: "check-failed"; tid: number; name: string };

export interface TransferProgress {
  tid: number;
  T: number;
  state: TransferState;
  /** From the descriptor, once one is accepted. */
  name: string | null;
  fileSize: number | null;
  payloadLength: number | null;
  /** Kept packets (COLLECTING), or symbols in the decoders and decoded blocks (RECEIVING). */
  received: number;
  /** Kt, the number of source symbols, once a descriptor is accepted. */
  needed: number | null;
  blocks: number | null;
  blocksDecoded: number;
}

export interface FrameReport {
  /** m, the codewords of the frame. */
  codewords: number;
  /** Codewords not decoded again because of the frame key (§11.5). */
  skipped: number;
  /** Codewords that decoded and whose packet CRC is correct. */
  packets: number;
  /** The file, if this frame completed one. */
  file: ReceivedFile | null;
  /** File checks that failed in this frame (§11.3; the receiver should tell the user). */
  checkFailures: number;
  /** Transfers refused in this frame (§11.4; the receiver should tell the user). */
  refusals: number;
}

/** A frame key is used for at most 1 s after it is first recorded (§11.5). */
const FRAME_KEY_LIFETIME_MS = 1000;
const MAX_FRAME_KEYS = 512;
/** §11.6 step 7: forget the last header after 3 frames in a row that reuse it and give no codeword. */
const MAX_REUSED_WITHOUT_CODEWORD = 3;

/** The frame key (seq, X, Y, mode, n, nsym) of §11.5 as a map key. */
function frameKeyOf(header: FrameHeader): string {
  return `${header.seq},${header.X},${header.Y},${header.mode},${header.n},${header.nsym}`;
}

/** The state of one transfer key (TID, T). */
class Transfer {
  state: TransferState = "collecting";
  /** The accepted descriptor: all its T bytes (§11.2 compares descriptors byte for byte). */
  descriptorBytes: Uint8Array | null = null;
  descriptor: FileDescriptor | null = null;
  plan: BlockPlan | null = null;
  /** COLLECTING: data packets by sbn · 65536 + esi. */
  readonly kept = new Map<number, Uint8Array>();
  /** RECEIVING: one decoder per block, null once the block is decoded. */
  decoders: (FountainDecoder | null)[] = [];
  decoded: (Uint8Array | null)[] = [];
  /** The symbol count of the last failed decode of each block (§11.4 "Decoding"). */
  lastTry: number[] = [];
  /** The receiver's clock value of the last packet (for the limit on keys). */
  touched = 0;

  constructor(
    readonly tid: number,
    readonly T: number,
  ) {}

  /** "Reset": discard all state of the key; it continues from COLLECTING. */
  reset(): void {
    this.state = "collecting";
    this.descriptorBytes = null;
    this.descriptor = null;
    this.plan = null;
    this.kept.clear();
    this.decoders = [];
    this.decoded = [];
    this.lastTry = [];
  }
}

export class Receiver {
  readonly limits: Readonly<ReceiverLimits>;
  private readonly transfers = new Map<string, Transfer>();
  /** The key of the newest packet. */
  private active: Transfer | null = null;
  private clock = 0;
  private readonly frameKeys = new Map<string, { firstMs: number; decoded: Set<number> }>();
  private lastHeader: FrameHeader | null = null;
  private reusedWithoutCodeword = 0;

  constructor(limits: Partial<ReceiverLimits> = {}) {
    this.limits = { ...REFERENCE_LIMITS, ...limits };
  }

  /**
   * The last valid header that the receiver got from a scanner. A scanner may use it for an image
   * in which no header copy is valid, if the grid it finds agrees with X and Y (§11.1 item 1).
   */
  headerHint(): FrameHeader | null {
    return this.lastHeader;
  }

  // ---------------------------------------------------------------- frames (§11.1)

  /** Decodes the codewords of one scanned frame and gives the packets to the state machine. */
  pushFrame(frame: ScannedFrame): FrameReport {
    const { header } = frame;
    if (!headerFieldsFit(header) || headerFieldDefect(header) !== null) {
      throw new RangeError("a scanned frame must have a valid header (§6.3)");
    }
    const report: FrameReport = { codewords: headerDerived(header).codewords, skipped: 0, packets: 0, file: null, checkFailures: 0, refusals: 0 };

    // §11.5: frame keys, only for headers read in this image and with a capture time.
    let decodedBefore: Set<number> | null = null;
    if (frame.headerSource === "read") {
      this.lastHeader = { ...header };
      this.reusedWithoutCodeword = 0;
      if (frame.timeMs !== undefined) {
        decodedBefore = this.frameKey(header, frame.timeMs);
      }
    }

    const packets = decodeFramePackets(header, frame.symbols, frame.reliability, decodedBefore ?? undefined);
    const toFinish = new Set<Transfer>();
    for (let j = 0; j < packets.length; j++) {
      const packet = packets[j]!;
      if (decodedBefore !== null && decodedBefore.has(j)) {
        report.skipped++;
        continue;
      }
      if (packet === null) {
        continue;
      }
      report.packets++;
      decodedBefore?.add(j);
      const action = this.pushPacket(packet);
      if (action === "add" || action === "accept") {
        toFinish.add(this.active!);
      } else if (action === "refuse") {
        report.refusals++;
      }
    }

    if (frame.headerSource === "reused") {
      if (report.packets === 0 && report.skipped === 0) {
        this.reusedWithoutCodeword++;
        if (this.reusedWithoutCodeword >= MAX_REUSED_WITHOUT_CODEWORD) {
          this.lastHeader = null;
          this.reusedWithoutCodeword = 0;
        }
      } else {
        this.reusedWithoutCodeword = 0;
      }
    }

    for (const transfer of toFinish) {
      const result = this.finish(transfer);
      if (result?.kind === "file") {
        report.file = result.file;
      } else if (result?.kind === "check-failed") {
        report.checkFailures++;
      }
    }
    return report;
  }

  /**
   * The codewords that pushFrame has already decoded for the frame with this header's key, as
   * pushFrame would see them for a frame captured at `timeMs` (§11.5); null if the key is not
   * known or has expired. A scanner can skip sampling them (ScanOptions.decodedCodewords).
   * Changes nothing. The set is live: do not modify it.
   */
  decodedCodewords(header: FrameHeader, timeMs: number): ReadonlySet<number> | null {
    const entry = this.frameKeys.get(frameKeyOf(header));
    if (entry === undefined) {
      return null;
    }
    const age = timeMs - entry.firstMs;
    return age > FRAME_KEY_LIFETIME_MS || age < 0 ? null : entry.decoded;
  }

  /** The set of codewords decoded before in the frame with this key, after expiring old keys. */
  private frameKey(header: FrameHeader, timeMs: number): Set<number> {
    for (const [key, entry] of this.frameKeys) {
      const age = timeMs - entry.firstMs;
      if (age > FRAME_KEY_LIFETIME_MS || age < 0) {
        this.frameKeys.delete(key);
      }
    }
    const key = frameKeyOf(header);
    let entry = this.frameKeys.get(key);
    if (entry === undefined) {
      if (this.frameKeys.size >= MAX_FRAME_KEYS) {
        this.frameKeys.clear();
      }
      entry = { firstMs: timeMs, decoded: new Set() };
      this.frameKeys.set(key, entry);
    }
    return entry.decoded;
  }

  // ---------------------------------------------------------------- packets (§11.2)

  /** Gives one packet (the k message bytes of a codeword) to the transfer state machine. */
  pushPacket(bytes: Uint8Array): PacketAction {
    const packet = decodePacket(bytes);
    if (packet === null) {
      return "discard"; // wrong CRC, or shorter than T = 16 (§8.1)
    }
    let descriptor: FileDescriptor | null = null;
    if (packet.metadata) {
      if (packet.sbn !== 0 || packet.esi !== DESCRIPTOR_INDEX) {
        return "discard"; // §8.3; does not change the state
      }
      const parsed = parseDescriptor(packet.payload);
      if (!parsed.ok) {
        return "discard"; // §8.4; does not change the state
      }
      descriptor = parsed.descriptor;
    }

    const transfer = this.transferFor(packet.tid, packet.payload.length);
    transfer.touched = ++this.clock;
    this.active = transfer;

    if (descriptor !== null) {
      if (transfer.descriptorBytes !== null) {
        if (bytesEqual(transfer.descriptorBytes, packet.payload)) {
          return "discard";
        }
        transfer.reset(); // a different descriptor for this key: the newest one wins (§11.2)
      }
      return this.accept(transfer, descriptor, packet.payload.slice());
    }

    if (transfer.state === "collecting") {
      const id = packet.sbn * 65536 + packet.esi;
      if (transfer.kept.has(id) || transfer.kept.size >= this.limits.maxKept) {
        return "discard";
      }
      transfer.kept.set(id, packet.payload.slice());
      return "keep";
    }
    if (transfer.state !== "receiving" || packet.sbn >= transfer.plan!.Z || transfer.decoded[packet.sbn] !== null) {
      return "discard";
    }
    return transfer.decoders[packet.sbn]!.add(packet.esi, packet.payload) ? "add" : "discard";
  }

  /** The state of the key (TID, T); NEW makes it COLLECTING. Resets the least recent key if needed (§11.4). */
  private transferFor(tid: number, T: number): Transfer {
    const key = `${tid}:${T}`;
    let transfer = this.transfers.get(key);
    if (transfer !== undefined) {
      return transfer;
    }
    if (this.transfers.size >= this.limits.maxTransfers) {
      let oldestKey: string | null = null;
      let oldestTouched = Infinity;
      for (const [otherKey, other] of this.transfers) {
        if (other.touched < oldestTouched) {
          oldestTouched = other.touched;
          oldestKey = otherKey;
        }
      }
      if (oldestKey !== null) {
        if (this.active === this.transfers.get(oldestKey)) {
          this.active = null;
        }
        this.transfers.delete(oldestKey);
      }
    }
    transfer = new Transfer(tid, T);
    this.transfers.set(key, transfer);
    return transfer;
  }

  /** "Accept D" (§11.2). Allocates nothing in proportion to L or F before the size check (§11.4). */
  private accept(transfer: Transfer, descriptor: FileDescriptor, bytes: Uint8Array): PacketAction {
    transfer.descriptorBytes = bytes;
    transfer.descriptor = descriptor;
    const plan = blockPlan(descriptor.payloadLength, transfer.T); // Z ≤ 128: checked by parseDescriptor
    transfer.plan = plan;
    if (Math.max(descriptor.payloadLength, descriptor.fileSize) > this.limits.maxSize) {
      transfer.state = "refused";
      transfer.kept.clear();
      return "refuse";
    }
    transfer.decoders = plan.sizes.map((K, b) => new FountainDecoder(K, transfer.T, blockSeed(transfer.tid, b)));
    transfer.decoded = plan.sizes.map(() => null);
    transfer.lastTry = plan.sizes.map(() => -1);
    for (const [id, payload] of transfer.kept) {
      const sbn = Math.floor(id / 65536);
      if (sbn < plan.Z) {
        transfer.decoders[sbn]!.add(id % 65536, payload);
      } // kept packets with SBN ≥ Z are discarded
    }
    transfer.kept.clear();
    transfer.state = "receiving";
    return "accept";
  }

  // ---------------------------------------------------------------- decoding and the file check

  /**
   * Decodes what can be decoded for the key of the newest packet and, when all its blocks are
   * decoded, does the file check (§11.3). Returns null while the transfer is not complete.
   */
  tryFinish(): FinishResult | null {
    return this.active === null ? null : this.finish(this.active);
  }

  private finish(transfer: Transfer): FinishResult | null {
    if (transfer.state !== "receiving") {
      return null;
    }
    const plan = transfer.plan!;
    for (let b = 0; b < plan.Z; b++) {
      const decoder = transfer.decoders[b];
      // §11.4: try a block again only with more symbols than at the last failed try.
      if (decoder === null || decoder === undefined || decoder.count < plan.sizes[b]! || decoder.count === transfer.lastTry[b]) {
        continue;
      }
      transfer.lastTry[b] = decoder.count;
      const block = decoder.decode();
      if (block !== null) {
        transfer.decoded[b] = block;
        transfer.decoders[b] = null;
      }
    }
    if (transfer.decoded.some((block) => block === null)) {
      return null;
    }

    // §11.3: join the blocks, keep L bytes, inflate if flagged, check F and the CRC-32.
    const descriptor = transfer.descriptor!;
    const joined = new Uint8Array(plan.Kt * transfer.T);
    for (let b = 0; b < plan.Z; b++) {
      joined.set(transfer.decoded[b]!, plan.starts[b]! * transfer.T);
    }
    const payload = joined.subarray(0, descriptor.payloadLength);
    const file = (descriptor.flags & FLAG_DEFLATE) !== 0 ? inflate(payload, descriptor.fileSize) : payload;
    if (file === null || file.length !== descriptor.fileSize || crc32(file) !== descriptor.crc32) {
      transfer.reset(); // the descriptor is discarded too: it can be the wrong packet
      return { kind: "check-failed", tid: transfer.tid, name: descriptor.name };
    }
    transfer.state = "complete";
    transfer.decoders = [];
    transfer.decoded = [];
    return { kind: "file", file: { tid: transfer.tid, name: descriptor.name, bytes: file.slice() } };
  }

  // ---------------------------------------------------------------- progress

  /** The progress of the key of the newest packet, or null if there is none. */
  progress(): TransferProgress | null {
    const transfer = this.active;
    if (transfer === null) {
      return null;
    }
    const plan = transfer.plan;
    let received = 0;
    let blocksDecoded = 0;
    if (transfer.state === "collecting") {
      received = transfer.kept.size;
    } else if (transfer.state === "receiving" && plan !== null) {
      for (let b = 0; b < plan.Z; b++) {
        if (transfer.decoded[b] !== null) {
          received += plan.sizes[b]!;
          blocksDecoded++;
        } else {
          received += transfer.decoders[b]!.count;
        }
      }
    } else if (transfer.state === "complete" && plan !== null) {
      received = plan.Kt;
      blocksDecoded = plan.Z;
    }
    const descriptor = transfer.descriptor;
    return {
      tid: transfer.tid,
      T: transfer.T,
      state: transfer.state,
      name: descriptor?.name ?? null,
      fileSize: descriptor?.fileSize ?? null,
      payloadLength: descriptor?.payloadLength ?? null,
      received,
      needed: plan?.Kt ?? null,
      blocks: plan?.Z ?? null,
      blocksDecoded,
    };
  }
}
