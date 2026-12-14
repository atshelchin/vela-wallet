// What the camera view shows while it films a Lumen Code (camera.ts draws it): where the code is
// on the screen, how its outline follows and holds, what the progress bar says, and which hint to
// give. Pure: no DOM, no clock of its own (every call is given the time).
//
// The behaviour is that of the Lumen Code receivers (lumen-code: the web receiver's
// drawOverlay / updateHud, src/website/src/lib/recv/receiver.svelte.ts, and the apps' core,
// src/app/core/src/app/mod.rs Seen::follow and view.rs), with the same constants:
//   - the outline is drawn only from a scan that located the code, and kept 0.7 s after the last
//     one (captures that fall on a frame change fail in runs; an outline that came and went with
//     them was worse to look at than none);
//   - its corners are smoothed: a held phone moves them a pixel or two from scan to scan, a real
//     move (more than a thirtieth of the camera frame) is followed almost at once. The reference
//     steps a quarter (0.7 for a move) per scan at some 30 scans a second; this page scans less
//     often (main thread), so the step is scaled to the time since the last one: the outline
//     settles as fast as the reference's;
//   - one addition: a scan that did not sample the code (every codeword of its frame was already
//     decoded, so src/lumen extrapolates the corners from one finder; stats.markers is NaN) keeps
//     the code "in view" but does not move an outline that a full scan placed within FOLLOW_MS:
//     under perspective its corners are tens of pixels off (measured: 40 px in a 1280 × 720
//     frame where full scans are within 1–2 px);
//   - green while data arrives or most of the frame decodes, amber when some does, red when
//     next to nothing does;
//   - the percentage is received / needed, held at 99 until the file is complete; the bar moves
//     to a new value with a quarter-second ease-out.

// ---------------------------------------------------------------- the camera frame on the screen

export type Point = [number, number];
export type Quad = [Point, Point, Point, Point];

/** The CSS object-fit values; the picture is centred (object-position: 50% 50%). */
export type Fit = "contain" | "cover" | "fill" | "none" | "scale-down";

/** How camera-frame pixels land in the element box (CSS pixels, before the device pixel ratio). */
export interface FrameMap {
  /** CSS pixels per frame pixel. */
  sx: number;
  sy: number;
  /** Where frame pixel (0, 0) lands, before mirroring. */
  ox: number;
  oy: number;
  boxWidth: number;
  boxHeight: number;
  /** The element is shown mirrored (scaleX(-1) about its centre): x becomes boxWidth − x. */
  mirrored: boolean;
}

export function frameMap(frameW: number, frameH: number, boxW: number, boxH: number, fit: Fit, mirrored: boolean): FrameMap {
  let sx: number;
  let sy: number;
  if (frameW <= 0 || frameH <= 0) {
    sx = sy = 0;
  } else if (fit === "fill") {
    sx = boxW / frameW;
    sy = boxH / frameH;
  } else if (fit === "none") {
    sx = sy = 1;
  } else {
    const contain = Math.min(boxW / frameW, boxH / frameH);
    const s = fit === "cover" ? Math.max(boxW / frameW, boxH / frameH) : fit === "scale-down" ? Math.min(1, contain) : contain;
    sx = sy = s;
  }
  return { sx, sy, ox: (boxW - frameW * sx) / 2, oy: (boxH - frameH * sy) / 2, boxWidth: boxW, boxHeight: boxH, mirrored };
}

/** A camera-frame point in the element box. */
export function toView(m: FrameMap, p: readonly number[]): Point {
  const x = m.ox + p[0]! * m.sx;
  return [m.mirrored ? m.boxWidth - x : x, m.oy + p[1]! * m.sy];
}

/** The part of the box the picture covers (never more than the box). */
export function pictureRect(m: FrameMap, frameW: number, frameH: number): { x: number; y: number; width: number; height: number } {
  const x0 = Math.max(0, m.ox);
  const y0 = Math.max(0, m.oy);
  const x1 = Math.min(m.boxWidth, m.ox + frameW * m.sx);
  const y1 = Math.min(m.boxHeight, m.oy + frameH * m.sy);
  return { x: x0, y: y0, width: Math.max(0, x1 - x0), height: Math.max(0, y1 - y0) };
}

/** Where the four corner guides go: inside the picture, a little in from its edges. */
export function guideRect(m: FrameMap, frameW: number, frameH: number): { x: number; y: number; width: number; height: number; arm: number } {
  const r = pictureRect(m, frameW, frameH);
  const inset = Math.max(10, 0.07 * Math.min(r.width, r.height));
  const width = Math.max(0, r.width - 2 * inset);
  const height = Math.max(0, r.height - 2 * inset);
  return { x: r.x + inset, y: r.y + inset, width, height, arm: Math.min(30, 0.25 * Math.min(width, height)) };
}

/**
 * Whether to show the camera mirrored, as a self-view is: a camera that faces the person
 * ("user"). A camera that does not say, on a device without a touch screen, is a laptop or desktop
 * webcam, which faces the person too. A phone's back camera ("environment") is shown as it is.
 */
export function shouldMirror(facingMode: string | undefined, coarsePointer: boolean): boolean {
  if (facingMode === "user") return true;
  if (facingMode === "environment" || facingMode === "left" || facingMode === "right") return false;
  return !coarsePointer;
}

/** The view's shape: the common camera shape nearest to the frame's (a class in sign.css). */
export const SHAPES = [
  { name: "r16x9", ratio: 16 / 9 },
  { name: "r4x3", ratio: 4 / 3 },
  { name: "r1x1", ratio: 1 },
  { name: "r3x4", ratio: 3 / 4 },
  { name: "r9x16", ratio: 9 / 16 },
] as const;

export function shapeOf(frameW: number, frameH: number): (typeof SHAPES)[number]["name"] {
  if (frameW <= 0 || frameH <= 0) return "r4x3";
  const r = Math.log(frameW / frameH);
  let best: (typeof SHAPES)[number] = SHAPES[1];
  for (const shape of SHAPES) {
    if (Math.abs(Math.log(shape.ratio) - r) < Math.abs(Math.log(best.ratio) - r)) best = shape;
  }
  return best.name;
}

// ---------------------------------------------------------------- the outline

/** The outline is kept this long after the last scan that located the code. */
export const FOUND_MS = 700;
/** A previous place is smoothed toward only if it is this recent. */
export const FOLLOW_MS = 1000;
/** Smoothing step: a held code, and a code that moved more than FAR_SHARE of the frame. */
export const NEAR_STEP = 0.25;
export const FAR_STEP = 0.7;
export const FAR_SHARE = 1 / 30;
/** The reference scans every camera frame: its steps are per 1/30 s. */
export const REFERENCE_SCAN_MS = 1000 / 30;

export type Tone = "good" | "fair" | "poor";

/** Green while data arrives or most of the frame decodes; amber when some does; red otherwise. */
export function toneOf(rate: number, moving: boolean): Tone {
  return moving || rate > 0.8 ? "good" : rate > 0.3 ? "fair" : "poor";
}

export interface Seen {
  /** Grid corners (0,0), (X,0), (X,Y), (0,Y) in camera-frame pixels, smoothed. */
  quad: Quad;
  frameW: number;
  frameH: number;
  /** Capture time of the last scan that located the code. */
  at: number;
  /** Share of the frame's codewords that decoded. */
  rate: number;
}

export class CodeTracker {
  private seen: Seen | null = null;
  /** When a scan that sampled the code last placed the outline. */
  private placedAt = -Infinity;
  /** When the outline last moved. */
  private movedAt = -Infinity;

  /**
   * A scan located the code: its corners in camera-frame pixels. `extrapolated`: the scan did not
   * sample the code and its corners are estimates (see the top of this file).
   */
  see(corners: readonly (readonly number[])[], frameW: number, frameH: number, at: number, rate: number, extrapolated = false): void {
    if (corners.length !== 4) return;
    const prev = this.seen;
    if (extrapolated && prev !== null && prev.frameW === frameW && prev.frameH === frameH && at - this.placedAt < FOLLOW_MS) {
      this.seen = { ...prev, at, rate };
      return;
    }
    if (!extrapolated) this.placedAt = at;
    const fresh = corners.map((c): Point => [c[0]!, c[1]!]) as Quad;
    let quad = fresh;
    if (prev !== null && prev.frameW === frameW && prev.frameH === frameH && at - prev.at < FOLLOW_MS) {
      let far = 0;
      for (let i = 0; i < 4; i++) {
        far = Math.max(far, Math.abs(fresh[i]![0] - prev.quad[i]![0]), Math.abs(fresh[i]![1] - prev.quad[i]![1]));
      }
      const step = far > Math.max(frameW, frameH) * FAR_SHARE ? FAR_STEP : NEAR_STEP;
      // as many of the reference's steps as it would have taken since the outline last moved
      const steps = Math.min(30, Math.max(1, (at - this.movedAt) / REFERENCE_SCAN_MS));
      const k = 1 - (1 - step) ** steps;
      quad = fresh.map((p, i): Point => [prev.quad[i]![0] + k * (p[0] - prev.quad[i]![0]), prev.quad[i]![1] + k * (p[1] - prev.quad[i]![1])]) as Quad;
    }
    this.movedAt = at;
    this.seen = { quad, frameW, frameH, at, rate };
  }

  /** The code is in view: located within the last FOUND_MS. */
  found(now: number): boolean {
    return this.seen !== null && now - this.seen.at < FOUND_MS;
  }

  /** The outline to draw now, or null. */
  outline(now: number, moving: boolean): { seen: Seen; tone: Tone } | null {
    if (this.seen === null || !this.found(now)) return null;
    return { seen: this.seen, tone: toneOf(this.seen.rate, moving) };
  }

  /** The last place, however old (for the picture kept at the end). */
  last(): Seen | null {
    return this.seen;
  }
}

// ---------------------------------------------------------------- the progress bar

/** The bar's move to a new value (the reference's `transition: width 0.25s ease-out`). */
export const BAR_MS = 250;
/** The last move, to full, takes a little longer: a reply read in one frame still shows a bar. */
export const BAR_DONE_MS = 400;
/** The page shows the completed state this long before it goes on (camera already closed). */
export const DONE_HOLD_MS = 700;
/** Data is "arriving" if the received count grew and the last growth is this recent. */
export const ARRIVING_MS = 2500;
const HISTORY_MS = 3000;

export interface ProgressIn {
  tid: number;
  state: "new" | "collecting" | "receiving" | "refused" | "complete";
  received: number;
  needed: number | null;
}

/** CSS ease-out, cubic-bezier(0, 0, 0.58, 1), close enough for a bar. */
function easeOut(x: number): number {
  return 1 - (1 - x) * (1 - x);
}

export class ProgressBar {
  private tid: number | null = null;
  private readonly ignored = new Set<number>();
  private target = 0;
  private from = 0;
  private since = 0;
  private span = BAR_MS;
  private history: [number, number][] = [];

  /** The receiver's progress after a scan. Within one transfer the bar never goes back. */
  update(p: ProgressIn | null, now: number): void {
    if (p === null || this.ignored.has(p.tid) || this.target >= 100) return;
    if (p.tid !== this.tid) {
      this.tid = p.tid;
      this.history = [];
      this.jump(0, now);
    }
    this.history.push([now, p.received]);
    while (this.history.length > 2 && now - this.history[0]![0] > HISTORY_MS) this.history.shift();
    if (p.state === "receiving" && p.needed !== null && p.needed > 0) {
      const pct = Math.min(99, (100 * p.received) / p.needed);
      if (pct > this.target) this.moveTo(pct, now, BAR_MS);
    }
  }

  /** The awaited file is complete. */
  complete(now: number): void {
    if (this.target < 100) this.moveTo(100, now, BAR_DONE_MS);
  }

  /** A transfer whose file was not the one awaited: back to zero, and its progress is not shown again. */
  drop(tid: number, now: number): void {
    this.ignored.add(tid);
    if (this.tid === tid) {
      this.tid = null;
      this.history = [];
      this.jump(0, now);
    }
  }

  /** The value to show now, 0–100. Never less than at any earlier time within a transfer. */
  value(now: number): number {
    const t = Math.min(1, Math.max(0, (now - this.since) / this.span));
    return this.from + (this.target - this.from) * easeOut(t);
  }

  /** Where the bar is heading. */
  get goal(): number {
    return this.target;
  }

  /** Data is arriving (the reference's `moving`): then all is well, however much of each frame reads. */
  moving(now: number): boolean {
    const h = this.history;
    return h.length >= 2 && h[h.length - 1]![1] > h[0]![1] && now - h[h.length - 1]![0] < ARRIVING_MS;
  }

  private moveTo(target: number, now: number, span: number): void {
    this.from = this.value(now);
    this.target = target;
    this.since = now;
    this.span = span;
  }

  private jump(target: number, now: number): void {
    this.from = this.target = target;
    this.since = now;
  }
}

// ---------------------------------------------------------------- hints

export type Hint = "search" | "steady" | "closer" | "notReply" | "tooLarge" | "checkFailed";

/** Where a scan gave up (src/lumen ScanStage). "header" and "homography": a code-like grid was located but not read. */
export type ScanMiss = "finders" | "geometry" | "header" | "homography";

export type ScanNote = { found: true; cellPx: number; rate: number } | { found: false; stage: ScanMiss };

/** No code for this long (since the camera opened, or since one was last seen) before a hint. */
export const SEARCH_AFTER_MS = 2500;
/** Scans that count for a hint. */
export const HINT_WINDOW_MS = 2500;
/** A hint from the scans shows once its reason has held this long… */
export const HINT_SETTLE_MS = 800;
/** …and then stays at least this long, so it can be read. */
export const HINT_KEEP_MS = 2500;
/** "The file check failed" shows this long. */
export const CHECK_FAILED_MS = 3000;

export interface HintContext {
  /** The code is in view (CodeTracker.found). */
  found: boolean;
  /** Data is arriving (ProgressBar.moving). */
  moving: boolean;
  /** The newest transfer was refused as too large. */
  refused: boolean;
  /** The newest transfer is a complete file that is not the one awaited. */
  rejected: boolean;
}

/**
 * The one hint to show under the bar, or null. The reference's advice (updateHud), minus what a
 * person here cannot act on (the sender's density, colours and frame rate are AirKeys' choice):
 * nothing read for a while → fit the whole code in view; cells under 3.4 pixels → move closer;
 * little of each frame decodes → hold steady. (A grid located but not read is no better a sign:
 * glare and a code partly out of the picture both give it.)
 */
export class Hints {
  private scans: { at: number; note: ScanNote }[] = [];
  private lastFoundAt = -Infinity;
  private checkFailedAt = -Infinity;
  private candidate: Hint | null = null;
  private candidateSince = 0;
  private shown: Hint | null = null;
  private shownSince = 0;

  constructor(private readonly startedAt: number) {}

  scan(note: ScanNote, at: number): void {
    this.scans.push({ at, note });
    while (this.scans.length > 0 && at - this.scans[0]!.at > HINT_WINDOW_MS) this.scans.shift();
    if (note.found) this.lastFoundAt = at;
  }

  checkFailed(at: number): void {
    this.checkFailedAt = at;
  }

  hint(now: number, c: HintContext): Hint | null {
    // What the receiver said: at once.
    const told: Hint | null =
      now - this.checkFailedAt < CHECK_FAILED_MS ? "checkFailed" : c.refused ? "tooLarge" : c.rejected && c.found ? "notReply" : null;
    if (told !== null) {
      this.shown = told;
      this.shownSince = now;
      this.candidate = null;
      return told;
    }
    if (this.shown === "checkFailed" || this.shown === "tooLarge" || this.shown === "notReply") {
      // What the receiver said no longer holds: it goes at once.
      this.shown = null;
      this.shownSince = now;
    }
    // Advice from the scans: once its reason has held a moment, and not replacing another too soon.
    const want = this.advice(now, c);
    if (want !== this.candidate) {
      this.candidate = want;
      this.candidateSince = now;
    }
    if (want !== this.shown && now - this.candidateSince >= HINT_SETTLE_MS && (this.shown === null || now - this.shownSince >= HINT_KEEP_MS)) {
      this.shown = want;
      this.shownSince = now;
    }
    return this.shown;
  }

  private advice(now: number, c: HintContext): Hint | null {
    const recent = this.scans.filter((s) => now - s.at <= HINT_WINDOW_MS);
    if (!c.found) {
      return now - Math.max(this.startedAt, this.lastFoundAt) < SEARCH_AFTER_MS ? null : "search";
    }
    if (c.moving) return null;
    const hits = recent.flatMap((s) => (s.note.found ? [s.note] : []));
    if (hits.length === 0) return null;
    const cell = hits.reduce((a, n) => a + n.cellPx, 0) / hits.length;
    const ok = hits.reduce((a, n) => a + n.rate, 0) / hits.length;
    if (cell < 3.4 || (cell < 3.9 && ok < 0.2)) return "closer";
    if (ok < 0.5) return "steady";
    return null;
  }
}
