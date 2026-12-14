// Test support, not part of the page: a simple model of a camera filming a rendered frame, for
// the scanner tests (scanner.test.ts) and the page's per-speed loopback (src/page/lumen-plan.test.ts).

import { applyHomography, homographyFrom4 } from "./homography.ts";
import { Rng } from "./mix.ts";

export interface Picture {
  width: number;
  height: number;
  rgba: Uint8ClampedArray;
}

/**
 * A simple camera: the picture's corners go to `quad` in a W × H image (bilinear resampling),
 * then a [1 2 1] / 4 blur in both directions, a gain per channel and uniform noise of ±noise.
 */
export function camera(p: Picture, W: number, H: number, quad: [number, number][], gains: [number, number, number], noise: number, seed: number): Picture {
  const toSource = homographyFrom4(quad, [
    [0, 0],
    [p.width, 0],
    [p.width, p.height],
    [0, p.height],
  ])!;
  const plane = new Float32Array(W * H * 3);
  const s: [number, number] = [0, 0];
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      applyHomography(toSource, x + 0.5, y + 0.5, s);
      const sx = s[0] - 0.5;
      const sy = s[1] - 0.5;
      const ix = Math.floor(sx);
      const iy = Math.floor(sy);
      for (let c = 0; c < 3; c++) {
        let v = 30; // background
        if (ix >= 0 && iy >= 0 && ix + 1 < p.width && iy + 1 < p.height) {
          const ax = sx - ix;
          const ay = sy - iy;
          const at = (xx: number, yy: number): number => p.rgba[(yy * p.width + xx) * 4 + c]!;
          v = (at(ix, iy) * (1 - ax) + at(ix + 1, iy) * ax) * (1 - ay) + (at(ix, iy + 1) * (1 - ax) + at(ix + 1, iy + 1) * ax) * ay;
        }
        plane[(y * W + x) * 3 + c] = v;
      }
    }
  }
  const blurred = new Float32Array(plane.length);
  const tap = (x: number, y: number, c: number): number => plane[(Math.min(H - 1, Math.max(0, y)) * W + Math.min(W - 1, Math.max(0, x))) * 3 + c]!;
  const rng = new Rng(seed);
  const rgba = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      for (let c = 0; c < 3; c++) {
        let v = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            v += tap(x + dx, y + dy, c) * (dx ? 1 : 2) * (dy ? 1 : 2);
          }
        }
        blurred[(y * W + x) * 3 + c] = v / 16;
        rgba[(y * W + x) * 4 + c] = (v / 16) * gains[c]! + ((rng.next() / 2 ** 32) * 2 - 1) * noise;
      }
      rgba[(y * W + x) * 4 + 3] = 255;
    }
  }
  return { width: W, height: H, rgba };
}
