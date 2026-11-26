// How the page shows a file as a Lumen Code (CHANNELS.md §3): colour mode, grid, cell size and
// frame rate. Pure: the DOM layer (lumen-code.ts) measures the screen and draws.
//
// The code is square and fills the box it is given. Its cells are an integer number of CSS
// pixels and never smaller than MIN_PITCH_MM on the screen, which a phone camera resolves from
// a normal distance. Within that, the grid is the smallest one that sends the whole file in about
// one second: a small file (an AirKeys message) gets few, large cells; a large one the densest grid
// the screen allows.
//
// "Slower, easier to scan" steps down the ladder: C8 → C4 → C2, each step with larger cells, a
// longer pass and, at the last step, a lower frame rate.

import { chooseCodeword, DEFAULT_QUIET_CELLS, dataCellCount, headerDerived, isValidHeader, MODES, type ModeId } from "../lumen/index.ts";

/** Cell pitch the reference sender aims at for a 1080p phone camera (lumen-code send-app.js). */
export const MIN_PITCH_MM = 0.75;
/** A cell is never drawn smaller than this many CSS pixels. */
export const MIN_CELL_PX = 3;
/** The Lumen Code grid limits (PROTOCOL §4.1). */
export const MIN_CELLS = 40;
export const MAX_CELLS = 511;
export const QUIET = DEFAULT_QUIET_CELLS;
/** The reference sender's ECC level (medium). */
export const ECC_LEVEL = 1;

export interface Step {
  mode: ModeId;
  /** The minimum pitch is multiplied by this. */
  pitchScale: number;
  /** The grid is grown until one pass takes at most this many frames. */
  targetFrames: number;
  /** Frames per second; 12 is the reference sender's default. */
  fps: number;
}

export const STEPS: readonly Step[] = [
  { mode: 2, pitchScale: 1, targetFrames: 12, fps: 12 },
  { mode: 1, pitchScale: 1.3, targetFrames: 24, fps: 12 },
  { mode: 0, pitchScale: 1.7, targetFrames: 48, fps: 8 },
];

/**
 * Frames for one pass over the payload with an N × N grid: the source symbols divided by the data
 * packets per frame (one codeword per frame carries the descriptor, or one in four frames when
 * the payload is long; PROTOCOL §10.2). Infinity when the grid is too small for any packet.
 */
export function framesPerPass(cells: number, mode: ModeId, payloadLength: number): number {
  const { n, nsym } = chooseCodeword(dataCellCount(cells, cells), MODES[mode]!.bitsPerCell, ECC_LEVEL);
  const header = { mode, X: cells, Y: cells, n, nsym, seq: 0 };
  if (!isValidHeader(header)) {
    return Infinity;
  }
  const { T, codewords: m } = headerDerived(header);
  const Kt = Math.max(1, Math.ceil(payloadLength / T));
  const dataPerFrame = m >= 2 && Kt <= 2 * m ? m - 1 : m - 0.25;
  return Math.ceil(Kt / dataPerFrame);
}

export interface PlanInput {
  /** The box the code may fill, in CSS pixels. */
  width: number;
  height: number;
  /** Millimetres per CSS pixel on this screen (an estimate). */
  mmPerPx: number;
  /** Bytes the code carries (the compressed payload when it is compressed). */
  payloadLength: number;
  /** Index into STEPS. */
  step: number;
}

export interface Plan {
  mode: ModeId;
  /** Grid size: X = Y = cells. */
  cells: number;
  /** Pixels per cell (CSS px), an integer. */
  cellPx: number;
  /** Canvas size in CSS pixels: (cells + 2 · QUIET) · cellPx. */
  size: number;
  fps: number;
  framesPerPass: number;
}

export function planCode(input: PlanInput): Plan {
  const step = STEPS[Math.max(0, Math.min(STEPS.length - 1, input.step))]!;
  const side = Math.max(1, Math.floor(Math.min(input.width, input.height)));
  const pitch = Math.max(MIN_CELL_PX, Math.ceil((MIN_PITCH_MM * step.pitchScale) / input.mmPerPx));
  const most = Math.max(MIN_CELLS, Math.min(MAX_CELLS, Math.floor(side / pitch) - 2 * QUIET));
  let cells = most;
  for (let c = MIN_CELLS; c <= most; c++) {
    if (framesPerPass(c, step.mode, input.payloadLength) <= step.targetFrames) {
      cells = c;
      break;
    }
  }
  // A box too small for 40 cells at the minimum pitch still gets 40 cells, as large as fit.
  const cellPx = Math.max(2, Math.floor(side / (cells + 2 * QUIET)));
  return { mode: step.mode, cells, cellPx, size: (cells + 2 * QUIET) * cellPx, fps: step.fps, framesPerPass: framesPerPass(cells, step.mode, input.payloadLength) };
}

/**
 * Keeps a fixed frame rate on whatever refresh rate the display has: called on every animation
 * frame, it says when to show the next code frame. Same rule as the reference sender: flip on the
 * refresh nearest the schedule; after a stall (a hidden tab), start again from now.
 */
export class Pacer {
  private next = 0;
  constructor(readonly fps: number) {}

  due(now: number): boolean {
    const period = 1000 / this.fps;
    if (this.next === 0 || now - this.next > 2 * period) {
      this.next = now;
    }
    // 4 ms early still counts: a refresh is about 16.7 ms apart at 60 Hz.
    if (now + 4 < this.next) {
      return false;
    }
    this.next = Math.max(this.next + period, now + period / 2);
    return true;
  }
}
