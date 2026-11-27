// Frame cells → RGBA pixels at an integer cell size (PROTOCOL §10.1 item 7, §10.4).
//
// The protocol requires only that each cell shows the colour of its value; rounded corners and an
// ink gap between cells are permitted if the colour fills at least the centre half of the cell in
// each direction. The shapes here are the ones of the reference sender (lumen-code render.js), so
// that the frames look the same to the existing receivers:
//   - a quiet zone of `quiet` ink cells around the grid (§10.4: at least 2);
//   - finders, corner pattern and markers as rounded rings, anti-aliased with 2 × 2 samples per
//     pixel; separators are ink;
//   - data and header cells as rounded squares with an ink gap on their right and bottom sides.
//
// The output is RGBA bytes (canvas ImageData order), independent of the byte order of the machine.
//
// The same frame can also be composed in two layers, as the reference sender does on a GPU:
// cellPixels() gives one pixel per cell, and maskLayer() the full-size fixed parts with the
// coloured interior of every data and header cell transparent. The cell image scaled up by the
// cell size with nearest-neighbour sampling, with the mask drawn over it, is pixel for pixel the
// image of draw().

import { CELL_INK, CELL_PAPER } from "./frame.ts";
import { CELL_DATA, CELL_HEADER, type GridLayout } from "./layout.ts";
import { INK, MODES, type ModeId, PAPER, type Rgb } from "./modes.ts";

export const DEFAULT_QUIET_CELLS = 2;

/** Gap (ink, at the right and bottom of the cell) and corner radius of a data cell, in pixels. */
export function cellStyle(cellSize: number): { gap: number; radius: number } {
  if (cellSize <= 4) {
    return { gap: 0, radius: 0 };
  }
  if (cellSize <= 7) {
    return { gap: 1, radius: 1 };
  }
  return { gap: Math.max(1, Math.round(cellSize * 0.11)), radius: Math.round(cellSize * 0.24) };
}

/** Width and height in pixels of a rendered frame. */
export function frameImageSize(X: number, Y: number, cellSize: number, quiet: number = DEFAULT_QUIET_CELLS): { width: number; height: number } {
  return { width: (X + 2 * quiet) * cellSize, height: (Y + 2 * quiet) * cellSize };
}

/** True if (px, py) is inside the square of centre (cx, cy), half side `half`, corner radius `radius`. */
function insideRoundedSquare(px: number, py: number, cx: number, cy: number, half: number, radius: number): boolean {
  const dx = Math.max(Math.abs(px - cx) - (half - radius), 0);
  const dy = Math.max(Math.abs(py - cy) - (half - radius), 0);
  return dx * dx + dy * dy <= radius * radius;
}

// The pattern shapes, in cell units relative to the top-left corner of the pattern: 1 = paper.
function finderShape(x: number, y: number): number {
  if (insideRoundedSquare(x, y, 3.5, 3.5, 1.5, 0.55)) {
    return 1;
  }
  if (insideRoundedSquare(x, y, 3.5, 3.5, 2.5, 0.95)) {
    return 0;
  }
  return insideRoundedSquare(x, y, 3.5, 3.5, 3.5, 1.5) ? 1 : 0;
}

function cornerShape(x: number, y: number): number {
  if (insideRoundedSquare(x, y, 3.5, 3.5, 0.5, 0.5)) {
    return 1;
  }
  if (insideRoundedSquare(x, y, 3.5, 3.5, 2.5, 0.95)) {
    return 0;
  }
  return insideRoundedSquare(x, y, 3.5, 3.5, 3.5, 1.5) ? 1 : 0;
}

function markerShape(x: number, y: number): number {
  return insideRoundedSquare(x, y, 1.5, 1.5, 0.5, 0.32) ? 1 : 0;
}

/**
 * Draws frames of one grid, mode and cell size. The fixed parts are drawn once, in the
 * constructor; draw() then costs one pass over the data and header cells.
 */
export class FrameRenderer {
  readonly width: number;
  readonly height: number;
  private readonly layout: GridLayout;
  private readonly cellSize: number;
  private readonly quiet: number;
  /** RGB of each cell value 0 … 9 (frame.ts). */
  private readonly colours: Rgb[];
  /** For each pixel row of a cell, the span [start, end) of its colour, or null for a gap row. */
  private readonly spans: ([number, number] | null)[];
  private readonly fixedLayer: Uint8ClampedArray;

  constructor(layout: GridLayout, mode: ModeId, cellSize: number, quiet: number = DEFAULT_QUIET_CELLS) {
    if (!Number.isInteger(cellSize) || cellSize < 1 || !Number.isInteger(quiet) || quiet < 0) {
      throw new RangeError("cell size and quiet zone are integers (≥ 1, ≥ 0)");
    }
    this.layout = layout;
    this.cellSize = cellSize;
    this.quiet = quiet;
    const size = frameImageSize(layout.X, layout.Y, cellSize, quiet);
    this.width = size.width;
    this.height = size.height;

    const palette = MODES[mode]!.palette;
    this.colours = [];
    for (let value = 0; value < 8; value++) {
      this.colours.push(palette[value % palette.length]!);
    }
    this.colours[CELL_INK] = INK;
    this.colours[CELL_PAPER] = PAPER;

    const { gap, radius } = cellStyle(cellSize);
    const inner = cellSize - gap;
    this.spans = [];
    for (let y = 0; y < cellSize; y++) {
      if (y >= inner) {
        this.spans.push(null);
        continue;
      }
      let start = 0;
      let end = inner;
      if (radius > 0) {
        const centre = y + 0.5;
        const fromCorner = centre < radius ? radius - centre : centre > inner - radius ? centre - (inner - radius) : 0;
        if (fromCorner > 0) {
          start = Math.round(radius - Math.sqrt(Math.max(0, radius * radius - fromCorner * fromCorner)));
          end = inner - start;
        }
      }
      this.spans.push([start, end]);
    }
    this.fixedLayer = this.drawFixedLayer();
  }

  private drawFixedLayer(): Uint8ClampedArray {
    const { X, Y, latticeX, latticeY } = this.layout;
    const pixels = new Uint8ClampedArray(this.width * this.height * 4);
    fillPixels(pixels, 0, this.width * this.height, INK);
    const s = this.cellSize;
    // A shape of size × size cells at grid cell (ox, oy), with 2 × 2 samples per pixel.
    const paint = (ox: number, oy: number, size: number, shape: (x: number, y: number) => number): void => {
      const left = (ox + this.quiet) * s;
      const top = (oy + this.quiet) * s;
      for (let y = 0; y < size * s; y++) {
        for (let x = 0; x < size * s; x++) {
          let paper = 0;
          for (let sy = 0; sy < 2; sy++) {
            for (let sx = 0; sx < 2; sx++) {
              paper += shape((x + 0.25 + sx * 0.5) / s, (y + 0.25 + sy * 0.5) / s);
            }
          }
          const a = paper / 4;
          const o = ((top + y) * this.width + left + x) * 4;
          pixels[o] = Math.round(INK[0] + (PAPER[0] - INK[0]) * a);
          pixels[o + 1] = Math.round(INK[1] + (PAPER[1] - INK[1]) * a);
          pixels[o + 2] = Math.round(INK[2] + (PAPER[2] - INK[2]) * a);
          pixels[o + 3] = 255;
        }
      }
    };
    paint(0, 0, 7, finderShape);
    paint(X - 7, 0, 7, finderShape);
    paint(0, Y - 7, 7, finderShape);
    paint(X - 7, Y - 7, 7, cornerShape);
    for (let j = 0; j < latticeY.length; j++) {
      for (let i = 0; i < latticeX.length; i++) {
        const isCornerPoint = (i === 0 || i === latticeX.length - 1) && (j === 0 || j === latticeY.length - 1);
        if (!isCornerPoint) {
          paint(latticeX[i]! - 1, latticeY[j]! - 1, 3, markerShape);
        }
      }
    }
    return pixels;
  }

  /**
   * The fixed layer with the coloured part (the spans) of every data and header cell transparent:
   * width · height RGBA pixels, alpha 0 or 255 only. Drawn once over the cell image of
   * cellPixels() scaled up `cellSize` times, it gives the image of draw().
   */
  maskLayer(): Uint8ClampedArray {
    const { X, Y, kind } = this.layout;
    const pixels = this.fixedLayer.slice();
    const s = this.cellSize;
    for (let cy = 0; cy < Y; cy++) {
      for (let cx = 0; cx < X; cx++) {
        const i = cy * X + cx;
        if (kind[i] !== CELL_DATA && kind[i] !== CELL_HEADER) {
          continue;
        }
        const left = (cx + this.quiet) * s;
        const top = (cy + this.quiet) * s;
        for (let y = 0; y < s; y++) {
          const span = this.spans[y]!;
          if (span !== null) {
            const rowStart = (top + y) * this.width + left;
            pixels.fill(0, (rowStart + span[0]) * 4, (rowStart + span[1]) * 4);
          }
        }
      }
    }
    return pixels;
  }

  /**
   * One pixel per cell, the quiet zone included: (X + 2 · quiet) × (Y + 2 · quiet) RGBA pixels in
   * `out`. The quiet zone is ink; under the mask only the data and header cells show.
   */
  cellPixels(cells: Uint8Array, out: Uint8ClampedArray): void {
    const { X, Y } = this.layout;
    const W = X + 2 * this.quiet;
    if (cells.length !== X * Y || out.length !== W * (Y + 2 * this.quiet) * 4) {
      throw new RangeError("cells or output buffer of the wrong size");
    }
    fillPixels(out, 0, W * this.quiet, INK);
    fillPixels(out, W * (Y + this.quiet), W * (Y + 2 * this.quiet), INK);
    for (let cy = 0; cy < Y; cy++) {
      const row = (cy + this.quiet) * W;
      fillPixels(out, row, row + this.quiet, INK);
      fillPixels(out, row + this.quiet + X, row + W, INK);
      for (let cx = 0; cx < X; cx++) {
        const colour = this.colours[cells[cy * X + cx]!];
        if (colour === undefined) {
          throw new RangeError("a cell value is 0 … 9");
        }
        const o = (row + this.quiet + cx) * 4;
        out[o] = colour[0];
        out[o + 1] = colour[1];
        out[o + 2] = colour[2];
        out[o + 3] = 255;
      }
    }
  }

  /** Draws `cells` (X · Y values, as encodeFrameCells makes them) into `out` (width · height · 4 bytes). */
  draw(cells: Uint8Array, out: Uint8ClampedArray): void {
    const { X, Y, kind } = this.layout;
    if (cells.length !== X * Y || out.length !== this.width * this.height * 4) {
      throw new RangeError("cells or output buffer of the wrong size");
    }
    out.set(this.fixedLayer);
    const s = this.cellSize;
    for (let cy = 0; cy < Y; cy++) {
      for (let cx = 0; cx < X; cx++) {
        const i = cy * X + cx;
        if (kind[i] !== CELL_DATA && kind[i] !== CELL_HEADER) {
          continue; // drawn in the fixed layer
        }
        const colour = this.colours[cells[i]!];
        if (colour === undefined) {
          throw new RangeError("a cell value is 0 … 9");
        }
        if (colour === INK) {
          continue; // the fixed layer is ink there already
        }
        const left = (cx + this.quiet) * s;
        const top = (cy + this.quiet) * s;
        for (let y = 0; y < s; y++) {
          const span = this.spans[y]!;
          if (span === null) {
            continue;
          }
          const rowStart = (top + y) * this.width + left;
          fillPixels(out, rowStart + span[0], rowStart + span[1], colour);
        }
      }
    }
  }
}

/** Pixels start … end − 1 get the colour `rgb`, opaque. */
function fillPixels(pixels: Uint8ClampedArray, start: number, end: number, rgb: Rgb): void {
  for (let p = start; p < end; p++) {
    const o = p * 4;
    pixels[o] = rgb[0];
    pixels[o + 1] = rgb[1];
    pixels[o + 2] = rgb[2];
    pixels[o + 3] = 255;
  }
}

/** One frame as RGBA pixels; builds a FrameRenderer each time (keep one to draw many frames). */
export function renderFrame(layout: GridLayout, mode: ModeId, cells: Uint8Array, cellSize: number, out: Uint8ClampedArray, quiet: number = DEFAULT_QUIET_CELLS): void {
  new FrameRenderer(layout, mode, cellSize, quiet).draw(cells, out);
}
