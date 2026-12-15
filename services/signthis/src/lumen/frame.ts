// The cells of one frame (PROTOCOL §4–§7) from (X, Y, mode, n, nsym, seq, packets), as the
// encoder conformance of §15 defines them.
//
// The cell values are the ones of the test vectors: a data cell holds its palette index
// 0 … 2^bpc − 1; finder, corner, separator, marker and header cells hold CELL_INK (8) or
// CELL_PAPER (9).

import { writeCodeword, writeFiller } from "./codewords.ts";
import { type FrameHeader, type HeaderDerived, encodeHeaderBits, headerDerived, isValidHeader } from "./header.ts";
import { CELL_FIXED, CELL_MARKER, type GridLayout, HEADER_COPIES, gridLayout } from "./layout.ts";
import { rsEncode } from "./reed-solomon.ts";

export const CELL_INK = 8;
export const CELL_PAPER = 9;

/**
 * The value of each data slot (data order, §4.6) of a frame: the m codewords of the packets
 * (§7.3), then the filler (§7.4). `packets` are the k-byte messages; the parity is added here.
 */
export function encodeSlots(header: FrameHeader, packets: readonly Uint8Array[]): Uint8Array {
  const derived = checkFrame(header, packets);
  const layout = gridLayout(header.X, header.Y);
  const slotValues = new Uint8Array(layout.dataCells);
  for (let j = 0; j < packets.length; j++) {
    const codeword = rsEncode(packets[j]!, header.nsym);
    writeCodeword(codeword, j, derived.bitsPerCell, derived.cellsPerCodeword, layout.whitening, slotValues);
  }
  writeFiller(header.seq, derived.codewords * derived.cellsPerCodeword, derived.bitsPerCell, slotValues);
  return slotValues;
}

/** All X · Y cells of a frame (cell i = y · X + x). */
export function encodeFrameCells(header: FrameHeader, packets: readonly Uint8Array[]): Uint8Array {
  const slotValues = encodeSlots(header, packets);
  const layout = gridLayout(header.X, header.Y);
  return cellsFromSlots(layout, header, slotValues);
}

/** Puts the fixed cells, the markers, the four header copies and the data slots into one grid. */
export function cellsFromSlots(layout: GridLayout, header: FrameHeader, slotValues: Uint8Array): Uint8Array {
  const cells = new Uint8Array(layout.X * layout.Y);
  for (let i = 0; i < cells.length; i++) {
    const kind = layout.kind[i];
    if (kind === CELL_FIXED || kind === CELL_MARKER) {
      cells[i] = layout.light[i] === 1 ? CELL_PAPER : CELL_INK;
    }
  }
  for (let copy = 0; copy < HEADER_COPIES; copy++) {
    const bits = encodeHeaderBits(header, copy);
    const positions = layout.headerCells[copy]!;
    for (let b = 0; b < bits.length; b++) {
      cells[positions[b]!] = bits[b] === 1 ? CELL_PAPER : CELL_INK; // §4.4: bit 1 is paper
    }
  }
  for (let s = 0; s < layout.dataCells; s++) {
    cells[layout.dataOrder[s]!] = slotValues[s]!;
  }
  return cells;
}

function checkFrame(header: FrameHeader, packets: readonly Uint8Array[]): HeaderDerived {
  if (!isValidHeader(header)) {
    throw new RangeError("not a valid frame header (§6.3)");
  }
  const derived = headerDerived(header);
  if (packets.length !== derived.codewords) {
    throw new RangeError(`a frame carries exactly m = ${derived.codewords} packets (§7.2)`);
  }
  for (const packet of packets) {
    if (packet.length !== derived.k) {
      throw new RangeError(`a packet has k = ${derived.k} bytes (§8.1)`);
    }
  }
  return derived;
}
