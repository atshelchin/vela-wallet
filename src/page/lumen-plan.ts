// How the page shows a file as a Lumen Code (CHANNELS.md §3, §3.1): grid, cell size and frame rate
// for the speed the person chose. Pure: the DOM layer (lumen-code.ts) measures the area, the
// screen's refresh rate and keeps the choice; it draws.
//
// A code fills the area it is given (the window, less one line above and one row of controls
// below). Its grid has the shape of that area, the long side at most 2.4 times the short one, and
// its cells are a whole number of device pixels. The geometry is that of the Lumen Code reference
// sender (sender.svelte.ts, computeGeometry): about 0.75 mm a cell on the short side, clamped to
// 52 … 150 cells, times its low density, 0.72: cells large enough for any receiver to read,
// the official Lumen Code app included (a cell at least 1.04 mm, at most 108 cells on the short side).
//
// Every code is drawn the same way, in four colours (mode 1) with 16% parity (ECC level 1), the
// reference defaults; the three speeds differ in frame rate only:
//
//   slow    12 fps
//   fast    20 fps   the default
//   ultra   30 fps   asks most of the camera: it reads best filming at least twice as fast
//
// A rate is always the refresh rate divided by a whole number: the largest such value not above the
// speed's rate (20 on 60 and 120 Hz, 18 on 144 Hz, 18.75 on 75 Hz; 30 on 60, 90 and 120 Hz, 28.8 on 144 Hz).
//
// The grid depends neither on the speed nor on the size of the file: a short message is shown at
// the same density as a long one, as the reference sender does. The file's size only says how
// many frames one pass takes.
//
// The Pacer flips frames on the display refresh nearest a fixed schedule, for any rate.

import type { StorageLike } from "../locale/remember.ts";
import { chooseCodeword, DEFAULT_QUIET_CELLS, dataCellCount, type EccLevel, headerDerived, isValidHeader, type ModeId } from "../lumen/index.ts";

/** Four colours and medium parity at every speed (CHANNELS §3.1). */
export const MODE: ModeId = 1;
export const ECC_LEVEL: EccLevel = 1;
const BITS_PER_CELL = 2;

/** The Lumen Code grid limits (PROTOCOL §4.1). */
export const MIN_CELLS = 40;
export const MAX_CELLS = 511;
export const QUIET = DEFAULT_QUIET_CELLS;
/** The reference sender's geometry. */
export const MAX_ASPECT = 2.4;
export const PAD_CSS_PX = 6;
export const BASE_CELL_MM = 0.75;
export const MIN_BASE_CELLS = 52;
export const MAX_BASE_CELLS = 150;
export const MIN_CELL_PX = 3;
/** Cells on the short side as a multiple of the base: the reference sender's low density, at every speed. */
export const DENSITY = 0.72;
/** The refresh rate assumed when it cannot be measured (a hidden tab). */
export const FALLBACK_REFRESH_HZ = 60;

export type SpeedId = "slow" | "fast" | "ultra";
export const SPEED_IDS: readonly SpeedId[] = ["slow", "fast", "ultra"];
export const DEFAULT_SPEED: SpeedId = "fast";

export interface Speed {
  /** The highest frame rate; the screen's refresh rate may give less. */
  maxFps: number;
}

export const SPEEDS: Readonly<Record<SpeedId, Speed>> = {
  slow: { maxFps: 12 },
  fast: { maxFps: 20 },
  ultra: { maxFps: 30 },
};

export function isSpeedId(value: unknown): value is SpeedId {
  return typeof value === "string" && (SPEED_IDS as readonly string[]).includes(value);
}

/** The refresh rate divided by a whole number: the largest such value not above `maxFps` (144 Hz, 20 → 18). */
export function refreshFraction(maxFps: number, refreshHz: number): number {
  const hz = Number.isFinite(refreshHz) && refreshHz > 0 ? refreshHz : FALLBACK_REFRESH_HZ;
  return hz / Math.max(1, Math.ceil(hz / maxFps - 1e-9));
}

export function speedFps(speed: SpeedId, refreshHz: number): number {
  return refreshFraction(SPEEDS[speed].maxFps, refreshHz);
}

/** Refresh rates of real displays: a measurement within 3% of one is taken as that rate. */
const KNOWN_REFRESH_HZ = [24, 25, 30, 48, 50, 60, 72, 75, 90, 100, 120, 144, 165, 180, 200, 240];
/** Fewer gaps than this between animation frames are not a measurement. */
export const MIN_REFRESH_GAPS = 8;

/**
 * The refresh rate from the timestamps of consecutive animation frames: the mean of the middle
 * half of the gaps, so that a dropped or late frame does not count and jitter averages out. Null
 * when there are too few frames, or when they come slower than 20 a second (a throttled tab, not
 * the screen's rate).
 */
export function refreshFromTimestamps(timestamps: readonly number[]): number | null {
  const gaps: number[] = [];
  for (let i = 1; i < timestamps.length; i++) {
    const gap = timestamps[i]! - timestamps[i - 1]!;
    if (gap > 0) gaps.push(gap);
  }
  if (gaps.length < MIN_REFRESH_GAPS) {
    return null;
  }
  gaps.sort((a, b) => a - b);
  const middle = gaps.slice(Math.floor(gaps.length / 4), Math.ceil((gaps.length * 3) / 4));
  const hz = 1000 / (middle.reduce((sum, gap) => sum + gap, 0) / middle.length);
  if (hz < 20) {
    return null;
  }
  return KNOWN_REFRESH_HZ.find((rate) => Math.abs(hz - rate) <= 0.03 * rate) ?? Math.round(hz);
}

/** The geometry of one frame of an X × Y grid: T bytes per packet and m packets; null if no packet fits. */
function frameGeometry(X: number, Y: number): { T: number; m: number } | null {
  const { n, nsym } = chooseCodeword(dataCellCount(X, Y), BITS_PER_CELL, ECC_LEVEL);
  const header = { mode: MODE, X, Y, n, nsym, seq: 0 };
  if (!isValidHeader(header)) {
    return null;
  }
  const { T, codewords } = headerDerived(header);
  return { T, m: codewords };
}

/**
 * Data packets per frame on average: one codeword per frame carries the descriptor, or one in
 * four frames when the payload is long (PROTOCOL §10.2).
 */
function dataPacketsPerFrame(m: number, Kt: number): number {
  return m >= 2 && Kt <= 2 * m ? m - 1 : m - 0.25;
}

/**
 * Frames for one pass over the payload with an X × Y grid: the source symbols divided by the data
 * packets per frame. Infinity when the grid is too small for any packet.
 */
export function framesPerPass(X: number, Y: number, payloadLength: number): number {
  const g = frameGeometry(X, Y);
  if (g === null) {
    return Infinity;
  }
  const Kt = Math.max(1, Math.ceil(payloadLength / g.T));
  return Math.ceil(Kt / dataPacketsPerFrame(g.m, Kt));
}

/** Payload bytes one frame carries on average (T × data packets per frame); 0 if no packet fits. */
export function bytesPerFrame(X: number, Y: number, payloadLength: number): number {
  const g = frameGeometry(X, Y);
  if (g === null) {
    return 0;
  }
  return g.T * dataPacketsPerFrame(g.m, Math.max(1, Math.ceil(payloadLength / g.T)));
}

export interface PlanInput {
  /** The area the code may fill, in device pixels. */
  width: number;
  height: number;
  /** Device pixels per CSS pixel. */
  dpr: number;
  /** Millimetres per CSS pixel on this screen (an estimate). */
  mmPerCssPx: number;
  /** Bytes the code carries (the compressed payload when it is compressed). */
  payloadLength: number;
  speed: SpeedId;
  /** The display's refresh rate (FALLBACK_REFRESH_HZ when it is not known). */
  refreshHz: number;
}

export interface Plan {
  speed: SpeedId;
  mode: ModeId;
  eccLevel: EccLevel;
  /** Grid size. */
  X: number;
  Y: number;
  /** Device pixels per cell, an integer. */
  cellPx: number;
  /** Size of the code in device pixels, quiet zone included: (X + 2 · QUIET) · cellPx by (Y + 2 · QUIET) · cellPx. */
  width: number;
  height: number;
  fps: number;
  framesPerPass: number;
  /** Payload bytes per frame on average; times fps, the raw rate of a full pass. */
  bytesPerFrame: number;
}

/** X and Y for cells of `s` device pixels in a box of w × h, the long side at most MAX_ASPECT times the short. */
function fit(s: number, w: number, h: number): { X: number; Y: number } {
  let X = Math.floor(w / s) - 2 * QUIET;
  let Y = Math.floor(h / s) - 2 * QUIET;
  if (X > Y * MAX_ASPECT) X = Math.floor(Y * MAX_ASPECT);
  if (Y > X * MAX_ASPECT) Y = Math.floor(X * MAX_ASPECT);
  return { X, Y };
}

const clampCells = (c: number) => Math.max(MIN_CELLS, Math.min(MAX_CELLS, c));

export function planCode(input: PlanInput): Plan {
  const fps = speedFps(input.speed, input.refreshHz);
  const dpr = input.dpr > 0 ? input.dpr : 1;
  // The reference sender's computeGeometry, in device pixels.
  const pad = Math.round(PAD_CSS_PX * dpr);
  const areaW = Math.max(100 * dpr, input.width - 2 * pad);
  const areaH = Math.max(100 * dpr, input.height - 2 * pad);
  const boxW = Math.floor(Math.min(areaW, areaH * MAX_ASPECT));
  const boxH = Math.floor(Math.min(areaH, areaW * MAX_ASPECT));
  const short = Math.min(boxW, boxH);
  const shortMm = (short / dpr) * input.mmPerCssPx;
  const base = Math.max(MIN_BASE_CELLS, Math.min(MAX_BASE_CELLS, Math.round(shortMm / BASE_CELL_MM)));
  const target = Math.round(base * DENSITY);
  let cellPx = Math.max(MIN_CELL_PX, Math.round(short / (target + 2 * QUIET)));
  let grid = fit(cellPx, boxW, boxH);
  while ((grid.X > MAX_CELLS || grid.Y > MAX_CELLS) && cellPx < 64) grid = fit(++cellPx, boxW, boxH);
  while ((grid.X < MIN_CELLS || grid.Y < MIN_CELLS) && cellPx > 2) grid = fit(--cellPx, boxW, boxH);
  const X = clampCells(grid.X);
  const Y = clampCells(grid.Y);
  return {
    speed: input.speed,
    mode: MODE,
    eccLevel: ECC_LEVEL,
    X,
    Y,
    cellPx,
    width: (X + 2 * QUIET) * cellPx,
    height: (Y + 2 * QUIET) * cellPx,
    fps,
    framesPerPass: framesPerPass(X, Y, input.payloadLength),
    bytesPerFrame: bytesPerFrame(X, Y, input.payloadLength),
  };
}

/**
 * Keeps a fixed frame rate on whatever refresh rate the display has: called on every animation
 * frame, it says when to show the next code frame. A frame is shown on the refresh nearest its
 * time on the schedule (ties go to the later refresh), so a rate that divides the refresh rate
 * holds each frame for the same number of refreshes, and one that does not keeps its average.
 * At the refresh rate itself every refresh shows a new frame. After a stall (a hidden tab) the
 * schedule starts again from now.
 */
export class Pacer {
  private next = 0;
  private readonly early: number;
  constructor(
    readonly fps: number,
    refreshHz: number = FALLBACK_REFRESH_HZ,
  ) {
    // Just under half a refresh: this refresh is nearer the scheduled time than the next one.
    this.early = (0.45 * 1000) / (refreshHz > 0 ? refreshHz : FALLBACK_REFRESH_HZ);
  }

  due(now: number): boolean {
    const period = 1000 / this.fps;
    if (this.next === 0 || now - this.next > 2 * period) {
      this.next = now;
    }
    if (now + this.early < this.next) {
      return false;
    }
    this.next = Math.max(this.next + period, now + period / 2);
    return true;
  }
}

// ---- the remembered speed: one key for the origin, as the locale (src/locale/remember.ts) ----

export const SPEED_KEY = "signthis-lumen-speed";

/** The remembered speed; the default when there is none, it is not a speed, or storage is unavailable. */
export function rememberedSpeed(storage: StorageLike | null): SpeedId {
  try {
    const value = storage?.getItem(SPEED_KEY) ?? null;
    return isSpeedId(value) ? value : DEFAULT_SPEED;
  } catch {
    return DEFAULT_SPEED;
  }
}

/** Keeps the choice if it can; never throws. */
export function rememberSpeed(storage: StorageLike | null, speed: SpeedId): void {
  try {
    storage?.setItem(SPEED_KEY, speed);
  } catch {
    // Storage is off or full: the choice lasts for this visit.
  }
}
