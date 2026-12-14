// The camera scanner (scanner.ts and its stages) on frames drawn by the repo's own renderer:
// each stage alone on perfect renders, the whole scan on rotated, mirrored and embedded renders
// and through a simple camera model, and Sender → render → scanner → Receiver round trips.
//
// The differential measurement against the reference scanner on its camera simulator is done
// outside the repo (the reference is not a dependency).

import { describe, expect, test } from "bun:test";
import { decodeFramePackets } from "./codeword-decoder.ts";
import { type FrameHeader, encodeHeaderBits, headerDerived, headerMask } from "./header.ts";
import { homographyFrom4, applyHomography } from "./homography.ts";
import { camera, type Picture } from "./test-camera.ts";
import { gridLayout } from "./layout.ts";
import { Rng } from "./mix.ts";
import type { ModeId } from "./modes.ts";
import { Receiver } from "./receiver.ts";
import { FrameRenderer } from "./render.ts";
import { classifyCells } from "./scan-classify.ts";
import { selectCornerSets } from "./scan-corners.ts";
import { findPatternCandidates } from "./scan-finders.ts";
import { combineHeaderCopies, cornerAxes, headerFitsCorners, readHeaderCopy, tryCornerSet } from "./scan-header.ts";
import { isBright, lumaAt, prepareScanImage } from "./scan-image.ts";
import { locateLattice } from "./scan-lattice.ts";
import { sampleDataCells } from "./scan-sample.ts";
import type { ScannedFrame } from "./scanned-frame.ts";
import { type ScanOptions, type ScanResult, scanImage } from "./scanner.ts";
import { Sender, type SenderFrame } from "./sender.ts";
import { utf8Encode } from "./utf8.ts";

// ---------------------------------------------------------------- images


function randomBytes(length: number, seed: number): Uint8Array {
  const rng = new Rng(seed);
  return Uint8Array.from({ length }, () => rng.next() & 255);
}

/** An AirKeys-like JSON reply of `size` bytes. */
function jsonReply(size: number): Uint8Array {
  let text = '{"airkeys":1,"kind":"reply","sigs":[';
  for (let i = 0; text.length < size; i++) {
    text += `${i ? "," : ""}"${(Math.imul(i + 1, 0x9e3779b9) >>> 0).toString(16).padStart(8, "0").repeat(16)}"`;
  }
  return utf8Encode(`${text.slice(0, size - 2)}]}`);
}

function senderFrame(X: number, Y: number, mode: ModeId, seed = 1): SenderFrame {
  return new Sender("test.bin", randomBytes(3000, seed), { X, Y, mode, tid: 77, firstSeq: 9 }).nextFrame();
}

function draw(frame: SenderFrame, cellSize: number, quiet = 2): Picture {
  const renderer = new FrameRenderer(frame.layout, frame.header.mode, cellSize, quiet);
  const rgba = new Uint8ClampedArray(renderer.width * renderer.height * 4);
  renderer.draw(frame.cells, rgba);
  return { width: renderer.width, height: renderer.height, rgba };
}

/** Rotated clockwise by 90° `turns` times. */
function rotate(p: Picture, turns: number): Picture {
  let out = p;
  for (let t = 0; t < turns; t++) {
    const { width: w, height: h, rgba } = out;
    const next = new Uint8ClampedArray(rgba.length);
    for (let y = 0; y < w; y++) {
      for (let x = 0; x < h; x++) {
        // destination (x, y) of a h-wide, w-high picture ← source (y, h − 1 − x)
        next.set(rgba.subarray(((h - 1 - x) * w + y) * 4, ((h - 1 - x) * w + y) * 4 + 4), (y * h + x) * 4);
      }
    }
    out = { width: h, height: w, rgba: next };
  }
  return out;
}

/** Mirrored left to right (a screen filmed in a mirror). */
function mirror(p: Picture): Picture {
  const { width: w, height: h, rgba } = p;
  const next = new Uint8ClampedArray(rgba.length);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      next.set(rgba.subarray((y * w + w - 1 - x) * 4, (y * w + w - x) * 4), (y * w + x) * 4);
    }
  }
  return { width: w, height: h, rgba: next };
}

/** `p` at (left, top) in a W × H picture of grey noise. */
function embed(p: Picture, W: number, H: number, left: number, top: number, seed: number): Picture {
  const rng = new Rng(seed);
  const rgba = new Uint8ClampedArray(W * H * 4);
  for (let i = 0; i < W * H; i++) {
    const v = 70 + (rng.next() % 60);
    rgba[i * 4] = v;
    rgba[i * 4 + 1] = v + ((rng.next() % 9) - 4);
    rgba[i * 4 + 2] = v + ((rng.next() % 9) - 4);
    rgba[i * 4 + 3] = 255;
  }
  for (let y = 0; y < p.height; y++) {
    rgba.set(p.rgba.subarray(y * p.width * 4, (y + 1) * p.width * 4), ((top + y) * W + left) * 4);
  }
  return { width: W, height: H, rgba };
}

function scan(p: Picture, options: ScanOptions = {}): ScanResult {
  return scanImage(p.rgba, p.width, p.height, options);
}

function slotValues(frame: SenderFrame): Uint8Array {
  return Uint8Array.from(frame.layout.dataOrder, (cell) => frame.cells[cell]!);
}

/** The codeword slots 0 … m · cpc − 1 (the filler after them is not sampled). */
function codewordSlots(frame: SenderFrame, values: Uint8Array): Uint8Array {
  const { codewords, cellsPerCodeword } = headerDerived(frame.header);
  return values.slice(0, codewords * cellsPerCodeword);
}

/** The scan delivers the header and exactly the sent symbols. */
function expectExactScan(result: ScanResult, frame: SenderFrame): void {
  expect(result.found).toBe(true);
  if (!result.found) {
    return;
  }
  expect(result.frame.header).toEqual(frame.header);
  expect(result.frame.headerSource).toBe("read");
  expect(codewordSlots(frame, result.frame.symbols)).toEqual(codewordSlots(frame, slotValues(frame)));
  expect(result.frame.symbols.length).toBe(frame.layout.dataCells);
  expect(result.frame.reliability!.length).toBe(frame.layout.dataCells);
  const packets = decodeFramePackets(result.frame.header, result.frame.symbols, result.frame.reliability);
  expect(packets).toEqual(frame.packets);
}

/** The three finder centres and the corner-pattern centre of an upright render, in pixels. */
function expectedCorners(X: number, Y: number, cellSize: number, quiet: number): { TL: [number, number]; TR: [number, number]; BL: [number, number]; BR: [number, number] } {
  const at = (cx: number, cy: number): [number, number] => [(quiet + cx) * cellSize, (quiet + cy) * cellSize];
  return { TL: at(3.5, 3.5), TR: at(X - 3.5, 3.5), BL: at(3.5, Y - 3.5), BR: at(X - 3.5, Y - 3.5) };
}

// ---------------------------------------------------------------- stages

describe("stage 1: luma and thresholds", () => {
  test("luma is (77 R + 150 G + 29 B) >> 8; a flat image is never bright", () => {
    const one = new Uint8ClampedArray(4 * 4 * 4).fill(200);
    one.set([255, 0, 10], 0);
    expect(prepareScanImage(one, 4, 4).luma[0]).toBe((255 * 77 + 0 * 150 + 10 * 29) >> 8);
    // Flat up to sensor noise (a range below 40 levels): no threshold anywhere.
    const rng = new Rng(2);
    const flat = new Uint8ClampedArray(64 * 64 * 4).map(() => 180 + (rng.next() % 30));
    const img = prepareScanImage(flat, 64, 64);
    expect(img.threshold.every((t) => t === 255)).toBe(true);
    expect(isBright(img, 10, 10)).toBe(false);
  });

  test("paper is bright and ink is dark in a render; bilinear luma between pixels", () => {
    const frame = senderFrame(40, 40, 1);
    const p = draw(frame, 6);
    const img = prepareScanImage(p.rgba, p.width, p.height);
    const { TL } = expectedCorners(40, 40, 6, 2);
    expect(isBright(img, Math.floor(TL[0]), Math.floor(TL[1]))).toBe(true); // finder centre: paper
    expect(isBright(img, Math.floor(TL[0] + 2 * 6), Math.floor(TL[1]))).toBe(false); // its ink ring
    expect(isBright(img, 2, 2)).toBe(false); // quiet zone
    expect(lumaAt(img, 0.5, 0.5)).toBe(img.luma[0]!);
  });

  test("rejects a buffer that is too small", () => {
    expect(() => prepareScanImage(new Uint8Array(10), 4, 4)).toThrow(RangeError);
  });
});

const GRIDS: [number, number, ModeId, number][] = [
  [40, 40, 0, 6],
  [64, 64, 1, 5],
  [86, 152, 1, 8],
  [86, 152, 2, 4],
  [100, 170, 2, 6],
  [150, 90, 0, 7],
];

describe("stages 2–5 on perfect renders", () => {
  for (const [X, Y, mode, cellSize] of GRIDS) {
    test(`${X} × ${Y}, mode ${mode}, ${cellSize} px cells`, () => {
      const frame = senderFrame(X, Y, mode);
      const p = draw(frame, cellSize);
      const img = prepareScanImage(p.rgba, p.width, p.height);
      const expected = expectedCorners(X, Y, cellSize, 2);

      // Stage 2: finder candidates at the three finders, a corner candidate at BR.
      const candidates = findPatternCandidates(img);
      for (const key of ["TL", "TR", "BL"] as const) {
        const near = candidates.filter((c) => c.type === "finder" && Math.hypot(c.x - expected[key][0], c.y - expected[key][1]) < 1.5);
        expect(near.length).toBe(1);
        expect(Math.abs(near[0]!.m - cellSize)).toBeLessThan(0.5);
      }
      expect(candidates.some((c) => c.type === "corner" && Math.hypot(c.x - expected.BR[0], c.y - expected.BR[1]) < 1.5)).toBe(true);

      // Stage 3: the best set is the three finders in place.
      const sets = selectCornerSets(candidates);
      expect(sets.length).toBeGreaterThan(0);
      const best = sets[0]!;
      for (const key of ["TL", "TR", "BL"] as const) {
        expect(Math.hypot(best[key]!.x - expected[key][0], best[key]!.y - expected[key][1])).toBeLessThan(1.5);
      }

      // Stages 4–5: refined centres and modules, and the header.
      const geometry = tryCornerSet(img, best, false)!;
      expect(geometry.header).toEqual(frame.header);
      for (const key of ["TL", "TR", "BL"] as const) {
        const r = geometry.corners[key]!;
        expect(Math.hypot(r.x - expected[key][0], r.y - expected[key][1])).toBeLessThan(0.3);
        expect(Math.abs(r.mu / cellSize - 1)).toBeLessThan(0.04);
        expect(Math.abs(r.mv / cellSize - 1)).toBeLessThan(0.04);
      }
      // Each copy alone reads the header.
      const R = geometry.corners;
      const axes = cornerAxes(R);
      const copies: ["TL" | "TR" | "BL", number][] = [
        ["TL", 0],
        ["TL", 1],
        ["TR", 2],
        ["BL", 3],
      ];
      for (const [key, which] of copies) {
        const read = readHeaderCopy(img, R[key]!, axes[key][0], axes[key][1], which);
        expect("header" in read && read.header).toEqual(frame.header);
      }
      expect(headerFitsCorners(frame.header, R)).toBe(true);
      expect(headerFitsCorners({ ...frame.header, X: Math.round(X * 1.5) > 511 ? 40 : Math.round(X * 1.5) }, R)).toBe(false);
    });
  }

  test("the mirrored try of a corner set reads no header", () => {
    const frame = senderFrame(86, 152, 1);
    const p = draw(frame, 6);
    const img = prepareScanImage(p.rgba, p.width, p.height);
    const best = selectCornerSets(findPatternCandidates(img))[0]!;
    const mirrored = tryCornerSet(img, best, true);
    expect(mirrored === null || mirrored.header === null).toBe(true);
  });
});

describe("stage 5: soft majority of header copies", () => {
  const header: FrameHeader = { mode: 1, X: 86, Y: 152, n: 253, nsym: 40, seq: 99 };
  /** Confident soft bits (±0.8, unmasked) of the header, with weak wrong values at `flips`. */
  const softOf = (copy: number, flips: number[]): Float32Array => {
    const cellBits = encodeHeaderBits(header, copy);
    const mask = headerMask(copy);
    const soft = new Float32Array(70);
    for (let b = 0; b < 70; b++) {
      soft[b] = (cellBits[b]! ^ mask[b]!) === 1 ? 0.8 : -0.8;
    }
    for (const b of flips) {
      soft[b] = -soft[b]! * 0.5;
    }
    return soft;
  };

  test("copies with a few wrong bits each, at different places, combine to the header", () => {
    expect(combineHeaderCopies([softOf(0, [3, 40]), softOf(1, [10, 55]), softOf(2, [22, 61, 69])])).toEqual(header);
  });

  test("two copies: the stronger value of a disagreeing bit wins", () => {
    expect(combineHeaderCopies([softOf(0, [5]), softOf(3, [30])])).toEqual(header);
  });

  test("a copy that disagrees on more than a quarter of the bits is left out", () => {
    const garbage = new Float32Array(70).map((_, b) => (softOf(0, [])[b]! > 0 === (b % 2 === 0) ? 1 : -1));
    expect(combineHeaderCopies([softOf(0, [3]), softOf(1, [50]), softOf(2, [12]), garbage])).toEqual(header);
    // With three copies, one of them garbage, the good ones disagree with "the sum of the others"
    // too, and fewer than two copies are left: no header (as the reference does).
    expect(combineHeaderCopies([softOf(0, [3]), softOf(1, [50]), garbage])).toBeNull();
    // Without the filter the garbage copy (|1| > |0.8|) would win the bits it disagrees on.
    expect(combineHeaderCopies([softOf(0, [3]), garbage])).toBeNull();
  });

  test("one copy is not a vote", () => {
    expect(combineHeaderCopies([softOf(0, [])])).toBeNull();
  });
});

describe("stages 6–8 on perfect renders", () => {
  for (const [X, Y, mode, cellSize] of GRIDS) {
    test(`${X} × ${Y}, mode ${mode}: every marker, every cell`, () => {
      const frame = senderFrame(X, Y, mode, 5);
      const quiet = 3;
      const p = draw(frame, cellSize, quiet);
      const img = prepareScanImage(p.rgba, p.width, p.height);
      const geometry = tryCornerSet(img, selectCornerSets(findPatternCandidates(img))[0]!, false)!;
      const layout = gridLayout(X, Y);
      const located = locateLattice(img, frame.header, layout, geometry.corners);
      expect(located.ok).toBe(true);
      if (!located.ok) {
        return;
      }
      const { lattice } = located;
      const nx = layout.latticeX.length;
      expect(lattice.markersFound).toBe(nx * layout.latticeY.length - 4);
      for (let k = 0; k < nx * layout.latticeY.length; k++) {
        const ex = (quiet + layout.latticeX[k % nx]! + 0.5) * cellSize;
        const ey = (quiet + layout.latticeY[Math.floor(k / nx)]! + 0.5) * cellSize;
        expect(Math.hypot(lattice.points[k * 2]! - ex, lattice.points[k * 2 + 1]! - ey)).toBeLessThan(0.35);
      }
      const slots = Int32Array.from({ length: layout.dataCells }, (_, s) => s);
      const norm = sampleDataCells(img, layout, lattice, slots);
      const { symbols, reliability } = classifyCells(norm, slots, layout, mode);
      expect(symbols).toEqual(slotValues(frame));
      expect(Math.min(...reliability)).toBeGreaterThan(0.2);
    });
  }
});

// ---------------------------------------------------------------- whole scans

describe("scanImage", () => {
  const frame = senderFrame(86, 152, 1, 3);
  const upright = draw(frame, 5);

  test("upright, three quiet-zone sizes and three cell sizes", () => {
    for (const quiet of [2, 4, 8]) {
      expectExactScan(scan(draw(frame, 5, quiet)), frame);
    }
    for (const cellSize of [3, 7, 11]) {
      expectExactScan(scan(draw(frame, cellSize)), frame);
    }
  });

  test("all modes and several grids", () => {
    for (const [X, Y, mode, cellSize] of GRIDS) {
      const f = senderFrame(X, Y, mode, 8);
      expectExactScan(scan(draw(f, cellSize)), f);
    }
  });

  test("rotated by 90°, 180° and 270°", () => {
    for (const turns of [1, 2, 3]) {
      expectExactScan(scan(rotate(upright, turns)), frame);
    }
  });

  test("mirrored, and mirrored and rotated", () => {
    expectExactScan(scan(mirror(upright)), frame);
    expectExactScan(scan(rotate(mirror(upright), 1)), frame);
  });

  test("off-centre in a larger noisy picture", () => {
    expectExactScan(scan(embed(upright, 1280, 900, 700, 61, 4)), frame);
    expectExactScan(scan(embed(rotate(upright, 3), 1100, 800, 23, 300, 5)), frame);
  });

  test("through a camera: perspective, blur, colour gains and noise", () => {
    for (const [X, Y, mode] of [
      [86, 152, 1],
      [86, 152, 2],
      [64, 64, 0],
    ] as const) {
      const f = senderFrame(X, Y, mode, 11);
      const p = draw(f, 6);
      const quad: [number, number][] = [
        [260, 40],
        [690, 75],
        [720, 690],
        [230, 700],
      ];
      const img = camera(p, 960, 740, quad, [1.05, 0.95, 0.85], 6, X + mode);
      const result = scan(img);
      expect(result.found).toBe(true);
      if (!result.found) {
        continue;
      }
      expect(result.frame.header).toEqual(f.header);
      const packets = decodeFramePackets(result.frame.header, result.frame.symbols, result.frame.reliability);
      expect(packets).toEqual(f.packets);
      expect(result.stats.markers).toBe(1);
      // The grid corners land on the camera quad of the render's grid area.
      const toCamera = homographyFrom4(
        [
          [0, 0],
          [p.width, 0],
          [p.width, p.height],
          [0, p.height],
        ],
        quad,
      )!;
      const gridCorner = applyHomography(toCamera, 2 * 6, 2 * 6, [0, 0]);
      expect(Math.hypot(result.stats.corners[0]![0] - gridCorner[0], result.stats.corners[0]![1] - gridCorner[1])).toBeLessThan(1.5);
    }
  });

  test("the stage where it gives up", () => {
    const blank = new Uint8ClampedArray(320 * 240 * 4).fill(128);
    expect(scanImage(blank, 320, 240)).toEqual({ found: false, stage: "finders", candidates: 0 });
    const noise = embed({ width: 1, height: 1, rgba: new Uint8ClampedArray(4) }, 640, 480, 0, 0, 3);
    const result = scan(noise);
    expect(result.found).toBe(false);
    // Half the code cut off: two finders, no third corner.
    const half: Picture = { width: upright.width, height: Math.floor(upright.height / 2), rgba: upright.rgba.slice(0, upright.width * Math.floor(upright.height / 2) * 4) };
    const cut = scan(embed(half, upright.width + 40, half.height + 40, 20, 20, 6));
    expect(cut.found).toBe(false);
    expect(cut.found ? "" : cut.stage).not.toBe("homography");
  });
});

/**
 * The two-layer drawing of the page (lumen-code.ts): the one-pixel-per-cell image scaled up with
 * nearest-neighbour sampling, then the mask drawn over it (source-over, alpha 0 or 255).
 */
function composite(renderer: FrameRenderer, frame: SenderFrame, quiet = 2): Picture {
  const W = frame.layout.X + 2 * quiet;
  const small = new Uint8ClampedArray(W * (frame.layout.Y + 2 * quiet) * 4);
  renderer.cellPixels(frame.cells, small);
  const mask = renderer.maskLayer();
  const s = renderer.width / W;
  const rgba = new Uint8ClampedArray(renderer.width * renderer.height * 4);
  let partial = 0;
  for (let y = 0; y < renderer.height; y++) {
    for (let x = 0; x < renderer.width; x++) {
      const o = (y * renderer.width + x) * 4;
      const alpha = mask[o + 3]!;
      if (alpha !== 0 && alpha !== 255) partial++;
      const from = alpha === 255 ? mask : small;
      const at = alpha === 255 ? o : (Math.floor(y / s) * W + Math.floor(x / s)) * 4;
      rgba[o] = from[at]!;
      rgba[o + 1] = from[at + 1]!;
      rgba[o + 2] = from[at + 2]!;
      rgba[o + 3] = 255;
    }
  }
  expect(partial).toBe(0);
  return { width: renderer.width, height: renderer.height, rgba };
}

describe("two layers: cell pixels under the mask", () => {
  test("give exactly the pixels of draw(), for every mode and the cell sizes of every corner style", () => {
    for (const [X, Y, mode] of [
      [40, 40, 1],
      [64, 52, 0],
      [86, 152, 2],
    ] as const) {
      const f = senderFrame(X, Y, mode, 5);
      for (const cellSize of [2, 3, 4, 5, 6, 7, 8, 11]) {
        for (const quiet of [2, 3]) {
          const renderer = new FrameRenderer(f.layout, mode, cellSize, quiet);
          const direct = new Uint8ClampedArray(renderer.width * renderer.height * 4);
          renderer.draw(f.cells, direct);
          const layered = composite(renderer, f, quiet);
          expect(`${X}×${Y} m${mode} ${cellSize}px q${quiet}: ${Buffer.compare(Buffer.from(layered.rgba), Buffer.from(direct)) === 0 ? "same" : "differs"}`).toBe(`${X}×${Y} m${mode} ${cellSize}px q${quiet}: same`);
        }
      }
    }
  });

  test("the cell image is one pixel per cell, ink in the quiet zone", () => {
    const f = senderFrame(40, 40, 1, 2);
    const renderer = new FrameRenderer(f.layout, 1, 5);
    const small = new Uint8ClampedArray(44 * 44 * 4);
    renderer.cellPixels(f.cells, small);
    expect([...small.subarray(0, 4)]).toEqual([10, 13, 20, 255]);
    expect(() => renderer.cellPixels(f.cells, new Uint8ClampedArray(40 * 40 * 4))).toThrow(RangeError);
  });
});

describe("header hint (§11.1 item 1) and known codewords (§11.5)", () => {
  const frame = senderFrame(86, 152, 1, 4);
  /** The frame with every header copy overwritten (no copy can be read). */
  const headerless = (): Picture => {
    const cells = frame.cells.slice();
    const rng = new Rng(12);
    for (const copy of frame.layout.headerCells) {
      for (const cell of copy) {
        cells[cell] = rng.next() & 1 ? 9 : 8;
      }
    }
    return draw({ ...frame, cells }, 6);
  };

  test("without a hint no header; with the hint the grid decodes as 'reused'", () => {
    const p = headerless();
    const none = scan(p);
    expect(none.found).toBe(false);
    expect(none.found ? "" : none.stage).toBe("header");
    const hint: FrameHeader = { ...frame.header, seq: (frame.header.seq + 5) & 255 };
    const reused = scan(p, { headerHint: hint, timeMs: 10 });
    expect(reused.found).toBe(true);
    if (!reused.found) {
      return;
    }
    expect(reused.frame.headerSource).toBe("reused");
    expect(reused.frame.header).toEqual(hint);
    expect(codewordSlots(frame, reused.frame.symbols)).toEqual(codewordSlots(frame, slotValues(frame)));
    expect(reused.frame.timeMs).toBe(10);
  });

  test("a hint for another grid size is not used", () => {
    const hint: FrameHeader = { ...frame.header, X: 120, Y: 200 };
    expect(scan(headerless(), { headerHint: hint }).found).toBe(false);
  });

  test("a hint does not replace a header that can be read", () => {
    const hint: FrameHeader = { ...frame.header, seq: 1 };
    const result = scan(draw(frame, 6), { headerHint: hint });
    expect(result.found && result.frame.headerSource).toBe("read");
    expect(result.found && result.frame.header.seq).toBe(frame.header.seq);
  });

  test("codewords the receiver has are not sampled, and the receiver skips them", () => {
    const p = draw(frame, 6);
    const receiver = new Receiver();
    const first = scan(p, { timeMs: 0, decodedCodewords: (h) => receiver.decodedCodewords(h, 0) });
    expect(first.found && first.stats.skippedCodewords).toBe(0);
    const report = receiver.pushFrame((first as { frame: ScannedFrame }).frame);
    const m = report.codewords;
    expect(report.packets).toBe(m);
    expect(receiver.decodedCodewords(frame.header, 0)!.size).toBe(m);
    // The same frame again: nothing sampled, every codeword skipped.
    const again = scan(p, { timeMs: 30, decodedCodewords: (h) => receiver.decodedCodewords(h, 30) });
    expect(again.found).toBe(true);
    if (!again.found) {
      return;
    }
    expect(again.stats.skippedCodewords).toBe(m);
    expect(again.frame.symbols.every((v) => v === 0)).toBe(true);
    const report2 = receiver.pushFrame(again.frame);
    expect(report2.skipped).toBe(m);
    expect(report2.packets).toBe(0);
    // A partial set: only the other codewords' cells are sampled.
    const partial = scan(p, { decodedCodewords: () => new Set([0, 2]) });
    expect(partial.found).toBe(true);
    if (!partial.found) {
      return;
    }
    expect(partial.stats.skippedCodewords).toBe(2);
    const packets = decodeFramePackets(partial.frame.header, partial.frame.symbols, partial.frame.reliability);
    expect(packets[0]).toBeNull();
    expect(packets[2]).toBeNull();
    expect(packets[1]).toEqual(frame.packets[1]!);
    expect(packets.filter((x) => x !== null).length).toBe(m - 2);
  });

  test("Receiver.decodedCodewords: unknown, live and expired keys", () => {
    const receiver = new Receiver();
    expect(receiver.decodedCodewords(frame.header, 0)).toBeNull();
    const result = scan(draw(frame, 6), { timeMs: 1000 });
    receiver.pushFrame((result as { frame: ScannedFrame }).frame);
    expect(receiver.decodedCodewords(frame.header, 1500)!.size).toBeGreaterThan(0);
    expect(receiver.decodedCodewords(frame.header, 2001)).toBeNull(); // more than 1 s later
    expect(receiver.decodedCodewords(frame.header, 999)).toBeNull(); // before it was recorded
    expect(receiver.decodedCodewords({ ...frame.header, seq: (frame.header.seq + 1) & 255 }, 1500)).toBeNull();
  });
});

// ---------------------------------------------------------------- round trips

/** Sender → render (→ camera) → scanImage → Receiver until the file arrives. */
function roundTrip(file: Uint8Array, X: number, Y: number, mode: ModeId, cellSize: number, viaCamera: boolean): { frames: number; bytes: Uint8Array | null } {
  const sender = new Sender("reply.json", file, { X, Y, mode, tid: 4242, firstSeq: 200 });
  const receiver = new Receiver();
  for (let f = 0; f < 400; f++) {
    const frame = sender.nextFrame();
    let p = draw(frame, cellSize);
    if (viaCamera) {
      const W = Math.round(p.width * 1.25);
      const H = Math.round(p.height * 1.1);
      const quad: [number, number][] = [
        [W * 0.08, H * 0.03],
        [W * 0.9, H * 0.06],
        [W * 0.94, H * 0.97],
        [W * 0.05, H * 0.95],
      ];
      p = camera(p, W, H, quad, [1.04, 1, 0.9], 5, f);
    }
    const timeMs = f * 100;
    const result = scan(p, { headerHint: receiver.headerHint(), timeMs, decodedCodewords: (h) => receiver.decodedCodewords(h, timeMs) });
    if (!result.found) {
      continue;
    }
    const report = receiver.pushFrame(result.frame);
    if (report.file !== null) {
      return { frames: f + 1, bytes: report.file.bytes };
    }
  }
  return { frames: 400, bytes: null };
}

describe("Sender → render → scanner → Receiver", () => {
  const cases: [number, number, number, ModeId, number][] = [
    [300, 86, 152, 1, 5],
    [1000, 86, 152, 2, 5],
    [1500, 86, 152, 1, 5],
    [2000, 86, 152, 0, 5],
    [2000, 64, 64, 1, 6],
    [1200, 40, 40, 2, 6],
    [16384, 86, 152, 1, 4],
    [16384, 100, 170, 2, 4],
  ];
  for (const [size, X, Y, mode, cellSize] of cases) {
    test(`${size} B JSON, ${X} × ${Y}, mode ${mode}`, () => {
      const file = jsonReply(size);
      const { bytes } = roundTrip(file, X, Y, mode, cellSize, false);
      expect(bytes).toEqual(file);
    });
  }

  test("20 000 random bytes, 100 × 170, mode 2", () => {
    const file = randomBytes(20000, 21);
    expect(roundTrip(file, 100, 170, 2, 4, false).bytes).toEqual(file);
  });

  for (const [size, mode] of [
    [1500, 1],
    [1500, 2],
    [16384, 1],
  ] as const) {
    test(`through the camera model: ${size} B JSON, 86 × 152, mode ${mode}`, () => {
      const file = jsonReply(size);
      expect(roundTrip(file, 86, 152, mode, 6, true).bytes).toEqual(file);
    });
  }
});

