// The camera scanner (PROTOCOL §11.6, informative): one camera image (RGBA) → the ScannedFrame of
// the Lumen Code grid in it, for the receiver core (scanned-frame.ts, receiver.ts).
//
//   const result = scanImage(rgba, width, height, { headerHint: receiver.headerHint(), timeMs });
//   if (result.found) receiver.pushFrame(result.frame);
//
// A faithful port of the reference scanner (lumen-code src/core/scan.js, same author, MIT): its
// algorithm and tuned constants, stage by stage, in the files named below. It is a pure
// synchronous function of the image and the options; it keeps no state between images (the
// last valid header is the receiver's headerHint, §11.1 item 1).
//
//   1 luma, block thresholds ............................ scan-image.ts
//   2 finder / corner-pattern candidates ................ scan-finders.ts
//   3 corner sets (any three of four, also mirrored) .... scan-corners.ts
//   4 corner refinement, cell size ...................... scan-refine.ts
//   5 header copies, soft majority, fit check ........... scan-header.ts
//   6 marker lattice, homographies ...................... scan-lattice.ts, homography.ts
//   7 cell sampling, local paper / ink .................. scan-sample.ts
//   8 k-means classification, local gain ................ scan-classify.ts

import { type FrameHeader, headerDerived } from "./header.ts";
import { gridLayout } from "./layout.ts";
import { classifyCells } from "./scan-classify.ts";
import { selectCornerSets } from "./scan-corners.ts";
import { findPatternCandidates } from "./scan-finders.ts";
import { type Corners, headerFitsCorners, tryCornerSet } from "./scan-header.ts";
import { type RgbaPixels, type ScanImage, prepareScanImage } from "./scan-image.ts";
import { cellVectors, locateLattice } from "./scan-lattice.ts";
import { sampleDataCells } from "./scan-sample.ts";
import { applyHomography } from "./homography.ts";
import type { ScannedFrame } from "./scanned-frame.ts";

export interface ScanOptions {
  /**
   * The receiver's last valid header (Receiver.headerHint()). Used only if no corner set gives a
   * valid header copy and a located grid agrees with its X and Y (§11.1 item 1, §11.6 step 7).
   */
  headerHint?: FrameHeader | null;
  /** Capture time of the image in ms (monotonic); passed on in the ScannedFrame (§11.5). */
  timeMs?: number;
  /**
   * The codewords that the receiver already decoded for the frame with this header
   * (Receiver.decodedCodewords(header, timeMs)). Their cells are not sampled; their symbols are
   * 0. Called only for headers read in this image, and only meaningful with `timeMs`.
   */
  decodedCodewords?: (header: FrameHeader) => ReadonlySet<number> | null;
}

/** Where the scan gave up: too few finder candidates, no grid-like corner set, no header, a degenerate fit. */
export type ScanStage = "finders" | "geometry" | "header" | "homography";

export interface ScanStats {
  /** Mean cell size in pixels. */
  cellPx: number;
  /** Image positions of the grid corners (0, 0), (X, 0), (X, Y), (0, Y) in cell coordinates. */
  corners: [number, number][];
  /** Share of the alignment markers found (NaN if the frame was skipped). */
  markers: number;
  cornerPatternFound: boolean;
  /** Codewords not sampled because the receiver had them (decodedCodewords). */
  skippedCodewords: number;
}

export type ScanResult = { found: true; frame: ScannedFrame; stats: ScanStats } | { found: false; stage: ScanStage; candidates: number };

/** At most this many geometries without a header are tried with the header hint. */
const REUSE_CANDIDATES = 4;

type DecodeResult = { ok: true; frame: ScannedFrame; stats: ScanStats } | { ok: false; reason: "lattice" | "homography" };

/** Scans one camera image (RGBA, width · height · 4 bytes). */
export function scanImage(rgba: RgbaPixels, width: number, height: number, options: ScanOptions = {}): ScanResult {
  const img = prepareScanImage(rgba, width, height);
  const candidates = findPatternCandidates(img);
  if (candidates.length < 3) {
    return { found: false, stage: "finders", candidates: candidates.length };
  }
  const sets = selectCornerSets(candidates);
  const headerless: Corners[] = [];
  for (const set of sets) {
    for (const mirrored of [false, true]) {
      const geometry = tryCornerSet(img, set, mirrored);
      if (geometry === null) {
        continue;
      }
      if (geometry.header === null) {
        headerless.push(geometry.corners);
        continue;
      }
      const result = decodeGrid(img, geometry.header, geometry.corners, "read", options);
      if (result.ok) {
        return { found: true, frame: result.frame, stats: result.stats };
      }
      if (result.reason !== "lattice") {
        return { found: false, stage: result.reason, candidates: candidates.length };
      }
    }
  }
  // Only after the normal search failed: the located grid with the receiver's last header. A
  // wrong reuse is caught by the size check, the marker lattice and the packet CRCs.
  const hint = options.headerHint;
  if (hint && headerless.length > 0) {
    for (const corners of headerless.slice(0, REUSE_CANDIDATES)) {
      if (!headerFitsCorners(hint, corners)) {
        continue;
      }
      const result = decodeGrid(img, hint, corners, "reused", options);
      if (result.ok) {
        return { found: true, frame: result.frame, stats: result.stats };
      }
    }
  }
  return { found: false, stage: sets.length > 0 ? "header" : "geometry", candidates: candidates.length };
}

/** Stages 6–8 for one located grid and its header. */
function decodeGrid(img: ScanImage, header: FrameHeader, R: Corners, headerSource: "read" | "reused", options: ScanOptions): DecodeResult {
  const { X, Y, mode } = header;
  const layout = gridLayout(X, Y);
  const { codewords, cellsPerCodeword } = headerDerived(header);
  const { du0, dv0, cellPx } = cellVectors(header, R);

  const done = headerSource === "read" && options.decodedCodewords ? options.decodedCodewords(header) : null;
  let doneCount = 0;
  if (done) {
    for (const j of done) {
      if (Number.isInteger(j) && j >= 0 && j < codewords) {
        doneCount++;
      }
    }
  }
  const frameOf = (symbols: Uint8Array, reliability: Float32Array): ScannedFrame => {
    const frame: ScannedFrame = { header: { ...header }, headerSource, symbols, reliability };
    if (options.timeMs !== undefined) {
      frame.timeMs = options.timeMs;
    }
    return frame;
  };
  if (doneCount >= codewords) {
    // Every codeword is known: no sampling. Corners from the cell vectors at one finder.
    const [F, gx, gy] = R.TL ? [R.TL, 3.5, 3.5] : R.TR ? [R.TR, X - 3.5, 3.5] : [R.BL!, 3.5, Y - 3.5];
    const corners = [
      [0, 0],
      [X, 0],
      [X, Y],
      [0, Y],
    ].map(([cx, cy]): [number, number] => [F.x + (cx! - gx) * du0[0] + (cy! - gy) * dv0[0], F.y + (cx! - gx) * du0[1] + (cy! - gy) * dv0[1]]);
    const D = layout.dataCells;
    return {
      ok: true,
      frame: frameOf(new Uint8Array(D), new Float32Array(D)),
      stats: { cellPx, corners, markers: NaN, cornerPatternFound: R.BR !== null, skippedCodewords: doneCount },
    };
  }

  const located = locateLattice(img, header, layout, R);
  if (!located.ok) {
    return located;
  }
  const lattice = located.lattice;
  const slotList: number[] = [];
  for (let j = 0; j < codewords; j++) {
    if (done && done.has(j)) {
      continue;
    }
    for (let c = j * cellsPerCodeword; c < (j + 1) * cellsPerCodeword; c++) {
      slotList.push(c);
    }
  }
  const slots = Int32Array.from(slotList);
  const norm = sampleDataCells(img, layout, lattice, slots);
  const { symbols, reliability } = classifyCells(norm, slots, layout, mode);
  const nl = layout.latticeX.length * layout.latticeY.length;
  const corners = [
    [0, 0],
    [X, 0],
    [X, Y],
    [0, Y],
  ].map(([cx, cy]) => applyHomography(lattice.global, cx!, cy!, [0, 0]));
  return {
    ok: true,
    frame: frameOf(symbols, reliability),
    stats: { cellPx, corners, markers: lattice.markersFound / Math.max(1, nl - 4), cornerPatternFound: lattice.cornerPatternFound, skippedCodewords: doneCount },
  };
}
