// The scanner's maths (homography.ts) against hand-computed cases.

import { describe, expect, test } from "bun:test";
import { type Homography, type Point, applyHomography, fitHomography, homographyFrom4, solve3 } from "./homography.ts";
import { Rng } from "./mix.ts";

const UNIT_SQUARE: Point[] = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 1],
];

function map(H: Homography, p: Point): [number, number] {
  return applyHomography(H, p[0], p[1], [0, 0]);
}

function expectClose(actual: ArrayLike<number>, expected: ArrayLike<number>, digits = 9): void {
  expect(actual.length).toBe(expected.length);
  for (let i = 0; i < expected.length; i++) {
    expect(actual[i]!).toBeCloseTo(expected[i]!, digits);
  }
}

describe("homographyFrom4", () => {
  test("the identity", () => {
    expectClose(homographyFrom4(UNIT_SQUARE, UNIT_SQUARE)!, [1, 0, 0, 0, 1, 0, 0, 0, 1]);
  });

  test("scale and translation: x' = 2x + 3, y' = 4y − 1", () => {
    const dst: Point[] = [
      [3, -1],
      [5, -1],
      [5, 3],
      [3, 3],
    ];
    expectClose(homographyFrom4(UNIT_SQUARE, dst)!, [2, 0, 3, 0, 4, -1, 0, 0, 1]);
  });

  test("a projective map computed by hand", () => {
    // x' = 2x / (x + 1), y' = y / (x + 1), i.e. h0 = 2, h4 = 1, h6 = 1, h8 = 1, others 0, takes the
    // unit square to (0, 0), (1, 0), (1, 1/2), (0, 1), and its centre to (2/3, 1/3).
    const dst: Point[] = [
      [0, 0],
      [1, 0],
      [1, 0.5],
      [0, 1],
    ];
    const H = homographyFrom4(UNIT_SQUARE, dst)!;
    expectClose(H, [2, 0, 0, 0, 1, 0, 1, 0, 1]);
    expectClose(map(H, [0.5, 0.5]), [2 / 3, 1 / 3]);
  });

  test("maps its four points exactly", () => {
    const src: Point[] = [
      [3.5, 3.5],
      [82.5, 3.5],
      [82.5, 148.5],
      [3.5, 148.5],
    ];
    const dst: Point[] = [
      [101.2, 88.7],
      [690.4, 120.1],
      [640.9, 1013.3],
      [77.7, 950.2],
    ];
    const H = homographyFrom4(src, dst)!;
    for (let i = 0; i < 4; i++) {
      expectClose(map(H, src[i]!), dst[i]!, 7);
    }
  });

  test("three collinear source points are degenerate", () => {
    const src: Point[] = [
      [0, 0],
      [1, 1],
      [2, 2],
      [0, 1],
    ];
    expect(homographyFrom4(src, UNIT_SQUARE)).toBeNull();
  });
});

describe("fitHomography", () => {
  const H0 = homographyFrom4(UNIT_SQUARE, [
    [10, 20],
    [110, 25],
    [105, 130],
    [5, 118],
  ])!;
  const grid: Point[] = [];
  for (let y = 0; y <= 4; y++) {
    for (let x = 0; x <= 4; x++) {
      grid.push([x / 4, y / 4]);
    }
  }

  test("recovers an exact homography from 25 points", () => {
    const H = fitHomography(grid, grid.map((p) => map(H0, p)))!;
    expectClose(H, H0, 6);
  });

  test("equals the exact solution for four points", () => {
    const dst = UNIT_SQUARE.map((p) => map(H0, p));
    expectClose(fitHomography(UNIT_SQUARE, dst)!, homographyFrom4(UNIT_SQUARE, dst)!, 6);
  });

  test("a point with weight 0 does not count", () => {
    const dst: Point[] = grid.map((p) => map(H0, p));
    dst[7] = [500, -300];
    const weights = grid.map((_, i) => (i === 7 ? 0 : 1));
    expectClose(fitHomography(grid, dst, weights)!, H0, 6);
    // Without the weight the outlier pulls the fit away.
    const unweighted = fitHomography(grid, dst)!;
    expect(Math.abs(map(unweighted, grid[7]!)[0] - map(H0, grid[7]!)[0])).toBeGreaterThan(1);
  });

  test("least squares: noise of ±0.5 px moves the mapped points by less than that", () => {
    const rng = new Rng(9);
    const dst = grid.map((p): Point => {
      const [x, y] = map(H0, p);
      return [x + (rng.next() / 2 ** 32 - 0.5), y + (rng.next() / 2 ** 32 - 0.5)];
    });
    const H = fitHomography(grid, dst)!;
    for (const p of grid) {
      const [ex, ey] = map(H0, p);
      const [x, y] = map(H, p);
      expect(Math.hypot(x - ex, y - ey)).toBeLessThan(0.5);
    }
  });

  test("fewer than four points, or all on a line: null", () => {
    expect(fitHomography(UNIT_SQUARE.slice(0, 3), UNIT_SQUARE.slice(0, 3))).toBeNull();
    const line: Point[] = [
      [0, 0],
      [1, 1],
      [2, 2],
      [3, 3],
      [4, 4],
    ];
    expect(fitHomography(line, line)).toBeNull();
  });
});

describe("solve3", () => {
  test("a system solved by hand", () => {
    // 2x + y − z = 8, −3x − y + 2z = −11, −2x + y + 2z = −3  →  x = 2, y = 3, z = −1.
    expectClose(solve3([2, 1, -1, -3, -1, 2, -2, 1, 2], [8, -11, -3])!, [2, 3, -1]);
  });

  test("a singular matrix: null", () => {
    expect(solve3([1, 2, 3, 2, 4, 6, 0, 1, 1], [1, 2, 3])).toBeNull();
  });
});
