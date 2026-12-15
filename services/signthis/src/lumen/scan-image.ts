// Stage 1 of the scanner (PROTOCOL §11.6, informative): a camera image as luma plus block
// thresholds, and the pixel reads that the later stages use.
//
// Port of Scanner._prep, _bright, lumaAt, rgbAt and _centroid of the reference scanner
// (lumen-code scan.js). The threshold of a pixel is the midpoint of the luma range of the 5 × 5
// blocks around its block: near the edge of a code most of a block is dark quiet zone, so a mean
// would lean to ink and classify the light rings as dark.

/** RGBA bytes, 4 per pixel, rows from the top (the order of a canvas ImageData). */
export type RgbaPixels = Uint8Array | Uint8ClampedArray;

export interface ScanImage {
  readonly width: number;
  readonly height: number;
  readonly rgba: RgbaPixels;
  /** (77·R + 150·G + 29·B) >> 8 per pixel. */
  readonly luma: Uint8Array;
  /** log2 of the block side in pixels. */
  readonly blockShift: number;
  /** Blocks per row. */
  readonly blocksWide: number;
  /** Per block: a pixel is bright if its luma is above this (255: never, a flat area). */
  readonly threshold: Uint8Array;
}

/** Images whose shorter side is at least this use 32-pixel blocks, others 16-pixel blocks. */
const LARGE_IMAGE_SIDE = 1400;
/** The neighbourhood of a block threshold: this many blocks on each side (5 × 5 blocks). */
const THRESHOLD_REACH = 2;
/** A neighbourhood is binarised only if its luma range is at least this … */
const MIN_LOCAL_RANGE = 40;
/** … and at least this share of the luma range of the whole image (flat areas, sensor noise). */
const MIN_RANGE_SHARE = 0.3;

/** Luma and block thresholds of an RGBA image (stage 1). */
export function prepareScanImage(rgba: RgbaPixels, width: number, height: number): ScanImage {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 2 || height < 2 || rgba.length < width * height * 4) {
    throw new RangeError("an RGBA image of width · height · 4 bytes, at least 2 × 2");
  }
  const count = width * height;
  const luma = new Uint8Array(count);
  for (let i = 0, j = 0; i < count; i++, j += 4) {
    luma[i] = (rgba[j]! * 77 + rgba[j + 1]! * 150 + rgba[j + 2]! * 29) >> 8;
  }

  const blockShift = Math.min(width, height) >= LARGE_IMAGE_SIDE ? 5 : 4;
  const B = 1 << blockShift;
  const bw = (width + B - 1) >> blockShift;
  const bh = (height + B - 1) >> blockShift;
  const blockMax = new Uint8Array(bw * bh);
  const blockMin = new Uint8Array(bw * bh);
  for (let by = 0; by < bh; by++) {
    for (let bx = 0; bx < bw; bx++) {
      let mn = 255;
      let mx = 0;
      const y1 = Math.min(height, (by + 1) * B);
      const x1 = Math.min(width, (bx + 1) * B);
      // Every other pixel in each direction: finder features are at least 2 pixels wide.
      for (let y = by * B; y < y1; y += 2) {
        const row = y * width;
        for (let x = bx * B; x < x1; x += 2) {
          const v = luma[row + x]!;
          if (v < mn) {
            mn = v;
          }
          if (v > mx) {
            mx = v;
          }
        }
      }
      blockMax[by * bw + bx] = mx;
      blockMin[by * bw + bx] = mn;
    }
  }
  let globalMin = 255;
  let globalMax = 0;
  for (let k = 0; k < bw * bh; k++) {
    if (blockMin[k]! < globalMin) {
      globalMin = blockMin[k]!;
    }
    if (blockMax[k]! > globalMax) {
      globalMax = blockMax[k]!;
    }
  }
  const minRange = Math.max(MIN_LOCAL_RANGE, MIN_RANGE_SHARE * (globalMax - globalMin));
  const threshold = new Uint8Array(bw * bh);
  for (let by = 0; by < bh; by++) {
    for (let bx = 0; bx < bw; bx++) {
      let mn = 255;
      let mx = 0;
      for (let dy = -THRESHOLD_REACH; dy <= THRESHOLD_REACH; dy++) {
        const yy = by + dy;
        if (yy < 0 || yy >= bh) {
          continue;
        }
        for (let dx = -THRESHOLD_REACH; dx <= THRESHOLD_REACH; dx++) {
          const xx = bx + dx;
          if (xx < 0 || xx >= bw) {
            continue;
          }
          const k = yy * bw + xx;
          if (blockMin[k]! < mn) {
            mn = blockMin[k]!;
          }
          if (blockMax[k]! > mx) {
            mx = blockMax[k]!;
          }
        }
      }
      threshold[by * bw + bx] = mx - mn < minRange ? 255 : (mn + mx) >> 1;
    }
  }
  return { width, height, rgba, luma, blockShift, blocksWide: bw, threshold };
}

/** True if pixel (x, y) (integers inside the image) is above its block threshold. */
export function isBright(img: ScanImage, x: number, y: number): boolean {
  return img.luma[y * img.width + x]! > img.threshold[(y >> img.blockShift) * img.blocksWide + (x >> img.blockShift)]!;
}

/** Bilinear luma at (x, y) in pixel coordinates (pixel i covers i … i + 1), clamped to the image. */
export function lumaAt(img: ScanImage, x: number, y: number): number {
  const { width: w, height: h, luma } = img;
  x -= 0.5;
  y -= 0.5;
  if (x < 0) {
    x = 0;
  }
  if (y < 0) {
    y = 0;
  }
  if (x > w - 1.001) {
    x = w - 1.001;
  }
  if (y > h - 1.001) {
    y = h - 1.001;
  }
  const ix = x | 0;
  const iy = y | 0;
  const ax = x - ix;
  const ay = y - iy;
  const i = iy * w + ix;
  const a = luma[i]! + (luma[i + 1]! - luma[i]!) * ax;
  const b = luma[i + w]! + (luma[i + w + 1]! - luma[i + w]!) * ax;
  return a + (b - a) * ay;
}

/** Adds the bilinear RGB at (x, y) to out[k], out[k + 1], out[k + 2] (clamped as lumaAt). */
export function addRgbAt(img: ScanImage, x: number, y: number, out: Float32Array, k: number): void {
  const { width: w, height: h, rgba } = img;
  x -= 0.5;
  y -= 0.5;
  if (x < 0) {
    x = 0;
  }
  if (y < 0) {
    y = 0;
  }
  if (x > w - 1.001) {
    x = w - 1.001;
  }
  if (y > h - 1.001) {
    y = h - 1.001;
  }
  const ix = x | 0;
  const iy = y | 0;
  const ax = x - ix;
  const ay = y - iy;
  const i = (iy * w + ix) * 4;
  const j = i + w * 4;
  const w00 = (1 - ax) * (1 - ay);
  const w10 = ax * (1 - ay);
  const w01 = (1 - ax) * ay;
  const w11 = ax * ay;
  for (let c = 0; c < 3; c++) {
    out[k + c]! += rgba[i + c]! * w00 + rgba[i + 4 + c]! * w10 + rgba[j + c]! * w01 + rgba[j + 4 + c]! * w11;
  }
}

/**
 * The centroid of the pixels within radius r of (x, y) whose luma is above `thr`, each weighted
 * by how far above; null if there is none.
 */
export function brightCentroid(img: ScanImage, x: number, y: number, r: number, thr: number): [number, number] | null {
  const { width: w, height: h, luma } = img;
  const x0 = Math.max(0, Math.floor(x - r));
  const x1 = Math.min(w - 1, Math.ceil(x + r));
  const y0 = Math.max(0, Math.floor(y - r));
  const y1 = Math.min(h - 1, Math.ceil(y + r));
  let sw = 0;
  let sx = 0;
  let sy = 0;
  const r2 = r * r;
  for (let yy = y0; yy <= y1; yy++) {
    const dy = yy + 0.5 - y;
    for (let xx = x0; xx <= x1; xx++) {
      const dx = xx + 0.5 - x;
      if (dx * dx + dy * dy > r2) {
        continue;
      }
      const weight = luma[yy * w + xx]! - thr;
      if (weight <= 0) {
        continue;
      }
      sw += weight;
      sx += weight * (xx + 0.5);
      sy += weight * (yy + 0.5);
    }
  }
  if (sw <= 0) {
    return null;
  }
  return [sx / sw, sy / sw];
}
