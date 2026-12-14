// The boundary between a scanner (a camera image → the cells of one frame, PROTOCOL §11.6) and
// the receiver core (codewords → packets → transfer → file, §11.1–11.5).
//
// A scanner finds the grid in a camera image, reads a header copy (decodeHeaderBits, with the
// cell bits of gridLayout(X, Y).headerCells), samples every data cell, and delivers a
// ScannedFrame. Everything after that is the receiver core's work: Reed–Solomon decoding with
// erasures, packet CRCs, frame keys, the transfer state machine and the file check.

import { CELL_PAPER } from "./frame.ts";
import { type FrameHeader, decodeHeaderBits } from "./header.ts";
import { HEADER_BITS, HEADER_COPIES, gridLayout } from "./layout.ts";
import { bitsPerCell } from "./modes.ts";

export interface ScannedFrame {
  /** A header that passed the validity rules of §6.3. */
  header: FrameHeader;
  /**
   * "read": the scanner read `header` from a valid copy in this image.
   * "reused": no copy was valid; the scanner used the receiver's last valid header
   * (Receiver.headerHint) because the grid it found agrees with X and Y (§11.1 item 1).
   * A reused header is never used for a frame key (§11.5).
   */
  headerSource: "read" | "reused";
  /**
   * One value per data slot, in data order (§4.6): symbols[s] is the palette index
   * (0 … 2^bpc − 1) that the scanner classified for the cell gridLayout(X, Y).dataOrder[s].
   * Whitening is not removed. Its length is D.
   */
  symbols: Uint8Array;
  /**
   * Optional, one value per data slot: how reliable the classification is (larger is more
   * reliable; any scale). When a codeword does not decode, its least reliable bytes are tried as
   * erasures (§11.6 step 6). Without it, codewords are decoded for errors only.
   */
  reliability?: Float32Array;
  /**
   * Optional capture time of the image in milliseconds, from a monotonic clock. With it the
   * receiver skips codewords that it decoded before in the same frame (§11.5); without it every
   * codeword is decoded.
   */
  timeMs?: number;
}

/**
 * The ScannedFrame of a perfect cell grid: the cells exactly as encodeFrameCells makes them
 * (header cells CELL_INK or CELL_PAPER, data cells palette indexes). Returns null if no header
 * copy is valid for an X × Y grid. This is the "scanner" of loopback tests, and the reference for
 * what a camera scanner must deliver.
 */
export function scanCellGrid(cells: Uint8Array, X: number, Y: number, timeMs?: number): ScannedFrame | null {
  if (cells.length !== X * Y) {
    throw new RangeError("a grid has X · Y cells");
  }
  const layout = gridLayout(X, Y);
  for (let copy = 0; copy < HEADER_COPIES; copy++) {
    const bits = new Uint8Array(HEADER_BITS);
    const positions = layout.headerCells[copy]!;
    for (let b = 0; b < HEADER_BITS; b++) {
      bits[b] = cells[positions[b]!] === CELL_PAPER ? 1 : 0;
    }
    const result = decodeHeaderBits(bits, copy);
    if (!result.ok || result.header.X !== X || result.header.Y !== Y) {
      continue;
    }
    const mask = (1 << bitsPerCell(result.header.mode)) - 1;
    const symbols = new Uint8Array(layout.dataCells);
    for (let s = 0; s < layout.dataCells; s++) {
      symbols[s] = cells[layout.dataOrder[s]!]! & mask;
    }
    const frame: ScannedFrame = { header: result.header, headerSource: "read", symbols };
    if (timeMs !== undefined) {
      frame.timeMs = timeMs;
    }
    return frame;
  }
  return null;
}
