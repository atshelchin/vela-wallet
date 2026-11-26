// The Hilbert curve that gives the data order (PROTOCOL Appendix A.4, used in §4.6).

/** Position (x, y) of step `d` on the Hilbert curve that fills an N × N square (N a power of two). */
export function hilbert(N: number, d: number): [number, number] {
  let x = 0;
  let y = 0;
  let t = d;
  for (let s = 1; s < N; s *= 2) {
    const rx = 1 & (t >>> 1);
    const ry = 1 & (t ^ rx);
    if (ry === 0) {
      if (rx === 1) {
        x = s - 1 - x;
        y = s - 1 - y;
      }
      const swap = x;
      x = y;
      y = swap;
    }
    x += s * rx;
    y += s * ry;
    t >>>= 2;
  }
  return [x, y];
}
