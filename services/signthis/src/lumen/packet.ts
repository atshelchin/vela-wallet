// Packets (PROTOCOL §8.1–8.3): the k = n − nsym message bytes of one codeword.
//
//   bytes 0–1       transfer ID (TID), big-endian
//   byte  2         bit 7: M (metadata flag); bits 6–0: SBN (source block number)
//   bytes 3–4       ESI (encoding symbol ID), big-endian
//   bytes 5 … k−3   payload, T = k − 7 bytes
//   bytes k−2, k−1  CRC-16/CCITT-FALSE of bytes 0 … k − 3

import { crc16 } from "./checksum.ts";
import { MIN_SYMBOL_SIZE, PACKET_OVERHEAD } from "./header.ts";

export const PACKET_HEADER_SIZE = 5;
export const MAX_SBN = 127;
export const MAX_ESI = 0xffff;
/** Metadata index 0 is the file descriptor (§8.3). */
export const DESCRIPTOR_INDEX = 0;

export interface Packet {
  tid: number;
  /** M = 1: a metadata packet (§8.3); M = 0: a data packet (§8.2). */
  metadata: boolean;
  sbn: number;
  /** For a data packet the fountain symbol ID; for a metadata packet the metadata index. */
  esi: number;
  /** T bytes. In a decoded packet, a view into the packet bytes. */
  payload: Uint8Array;
}

/** The packet bytes of §8.1, with the CRC. */
export function encodePacket(packet: Packet): Uint8Array {
  const { tid, metadata, sbn, esi, payload } = packet;
  if (!isInteger(tid, 0xffff) || !isInteger(sbn, MAX_SBN) || !isInteger(esi, MAX_ESI)) {
    throw new RangeError("TID, SBN or ESI does not fit its field");
  }
  const bytes = new Uint8Array(payload.length + PACKET_OVERHEAD);
  bytes[0] = tid >>> 8;
  bytes[1] = tid & 0xff;
  bytes[2] = (metadata ? 0x80 : 0) | sbn;
  bytes[3] = esi >>> 8;
  bytes[4] = esi & 0xff;
  bytes.set(payload, PACKET_HEADER_SIZE);
  const crc = crc16(bytes, bytes.length - 2);
  bytes[bytes.length - 2] = crc >>> 8;
  bytes[bytes.length - 1] = crc & 0xff;
  return bytes;
}

function isInteger(value: number, max: number): boolean {
  return Number.isInteger(value) && value >= 0 && value <= max;
}

/** True if the last two bytes are the CRC-16 of the others (§8.1). */
export function packetCrcIsCorrect(bytes: Uint8Array): boolean {
  if (bytes.length < 2) {
    return false;
  }
  const stored = (bytes[bytes.length - 2]! << 8) | bytes[bytes.length - 1]!;
  return crc16(bytes, bytes.length - 2) === stored;
}

/**
 * The fields of a packet, or null if it must be discarded at this level: its CRC is wrong
 * (§8.1), or it is shorter than a packet with T = 16 (§6.3, §8.1).
 */
export function decodePacket(bytes: Uint8Array): Packet | null {
  if (bytes.length < MIN_SYMBOL_SIZE + PACKET_OVERHEAD || !packetCrcIsCorrect(bytes)) {
    return null;
  }
  return {
    tid: (bytes[0]! << 8) | bytes[1]!,
    metadata: (bytes[2]! & 0x80) !== 0,
    sbn: bytes[2]! & 0x7f,
    esi: (bytes[3]! << 8) | bytes[4]!,
    payload: bytes.subarray(PACKET_HEADER_SIZE, bytes.length - 2),
  };
}
