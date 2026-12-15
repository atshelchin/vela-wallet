// From the data slots of a scanned frame to packets (PROTOCOL §7.3, §8.1, §11.1 item 2,
// §11.6 step 6).
//
// Each codeword is decoded for errors first. If that fails and the scanner gave reliabilities,
// the decoder tries again with the nsym/4 and then the nsym/2 least reliable bytes as erasures.
// It never uses more than nsym/2 erasures, so that at least nsym/2 bytes of redundancy are left
// (the residual error rates of Appendix C.1 are for exactly these three tries). Only codewords
// that decode and whose packet CRC is correct are used.

import { readCodeword } from "./codewords.ts";
import { type FrameHeader, headerDerived } from "./header.ts";
import { gridLayout } from "./layout.ts";
import { packetCrcIsCorrect } from "./packet.ts";
import { rsCorrect } from "./reed-solomon.ts";

/**
 * The packet of each codeword j = 0 … m − 1 of a frame, or null where the codeword does not
 * decode or its packet CRC is wrong. Codewords in `skip` are not decoded (null).
 */
export function decodeFramePackets(
  header: FrameHeader,
  symbols: Uint8Array,
  reliability?: Float32Array,
  skip?: ReadonlySet<number>,
): (Uint8Array | null)[] {
  const layout = gridLayout(header.X, header.Y);
  const { bitsPerCell, cellsPerCodeword, codewords, k } = headerDerived(header);
  if (symbols.length !== layout.dataCells || (reliability !== undefined && reliability.length !== layout.dataCells)) {
    throw new RangeError("a scanned frame has one symbol (and reliability) per data slot");
  }
  const { n, nsym } = header;
  const byteReliability = reliability === undefined ? undefined : new Float32Array(n);
  const packets: (Uint8Array | null)[] = [];
  for (let j = 0; j < codewords; j++) {
    if (skip !== undefined && skip.has(j)) {
      packets.push(null);
      continue;
    }
    const received = readCodeword(symbols, j, n, bitsPerCell, cellsPerCodeword, layout.whitening, reliability, byteReliability);
    const codeword = correct(received, nsym, byteReliability);
    const packet = codeword === null ? null : codeword.slice(0, k);
    packets.push(packet !== null && packetCrcIsCorrect(packet) ? packet : null);
  }
  return packets;
}

function correct(received: Uint8Array, nsym: number, byteReliability: Float32Array | undefined): Uint8Array | null {
  const word = received.slice();
  if (rsCorrect(word, nsym)) {
    return word;
  }
  if (byteReliability === undefined) {
    return null;
  }
  // Byte positions from the least to the most reliable (ties: lower position first).
  const positions: number[] = [];
  for (let i = 0; i < received.length; i++) {
    positions.push(i);
  }
  positions.sort((a, b) => byteReliability[a]! - byteReliability[b]! || a - b);
  for (const erasureCount of [nsym >> 2, nsym >> 1]) {
    if (erasureCount <= 0) {
      continue;
    }
    const retry = received.slice();
    if (rsCorrect(retry, nsym, positions.slice(0, erasureCount))) {
      return retry;
    }
  }
  return null;
}
