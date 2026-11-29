// Films a Lumen Code with the device's camera (CHANNELS.md §3): AirKeys' reply, or a request
// from another device (§3.3). What it says while it films is the caller's (CameraWords).
//
// The camera opens only on the person's click and closes the moment the awaited file is complete
// or the person stops. Video frames are drawn to a canvas that is never shown, and scanImage and
// the Receiver of src/lumen run on the main thread at a modest rate: a scan waits at least 2.5
// times as long as the last one took (never more often than every 80 ms), so the page stays
// responsive and the code it shows beside the camera keeps its pace.
//
// Over the picture, as the Lumen Code receivers show it (the decisions are in scan-state.ts):
// corner guides while no code is in view; once one is located, its outline, green while it reads
// well, following the code and kept a moment when a capture misses it; under the picture the
// state, the percentage, the progress bar and one hint. When the file is complete the camera
// closes; the last picture stays, dimmed, the code under the reference's plate with a check on
// it and the green outline around it, while the bar fills.
// The overlay is a canvas drawn on animation frames from the last scan, only when it changes.

/// <reference lib="dom" />

import { Receiver, scanImage } from "../lumen/index.ts";
import { h } from "./dom.ts";
import type { Strings } from "./i18n.ts";
import {
  CodeTracker,
  type Fit,
  frameMap,
  guideRect,
  type Hint,
  Hints,
  ProgressBar,
  type Quad,
  SHAPES,
  shapeOf,
  shouldMirror,
  toView,
  type Tone,
} from "./scan-state.ts";

/** A camera image larger than this (longer side, pixels) is scaled down before scanning. */
const MAX_SCAN_SIDE = 1280;
const MIN_INTERVAL_MS = 80;
const MAX_INTERVAL_MS = 300;
/** The reference receiver's outline colours (lumen-code app.css --green, --amber, --red). */
const TONES: Record<Tone, string> = { good: "#2bdc74", fair: "#ffd60a", poor: "#ff5468" };
/** The guides fade out when a code is found and back when it is lost (the reference's 0.3 s). */
const GUIDE_FADE_MS = 300;
const FITS: readonly Fit[] = ["contain", "cover", "fill", "none", "scale-down"];

/** What the view says about the file it waits for. */
export interface CameraWords {
  looking: string;
  receiving: string;
  /** The progress bar's label. */
  progress: string;
  done: string;
  /** A file too large to be the one awaited. */
  tooLarge: string;
}

/** AirKeys' reply (CHANNELS.md §3.2): the words the view had before it filmed anything else. */
export function replyWords(s: Strings): CameraWords {
  return { looking: s.t.cameraLooking, receiving: s.t.cameraReceiving, progress: s.t.cameraProgress, done: s.t.cameraDone, tooLarge: s.t.cameraTooLarge };
}

export interface CameraView {
  element: HTMLElement;
  /** Opens the camera and starts scanning. Call from a click. */
  start(): void;
  /** Closes the camera and hides the view. */
  stop(): void;
  readonly running: boolean;
}

type Phase = "idle" | "starting" | "searching" | "seen" | "receiving" | "done" | "failed";

/**
 * `onFile` is called with every complete file; it returns true when the file is the one awaited
 * (the camera then closes and the view shows that it is done, until stop()) and a short text to
 * show when it is not.
 */
export function cameraView(
  s: Strings,
  maxSize: number,
  onFile: (name: string, bytes: Uint8Array) => true | string,
  onRunning: (running: boolean) => void = () => {},
  words: CameraWords = replyWords(s),
): CameraView {
  const video = h("video", { class: "camera-preview", muted: true, playsinline: true, autoplay: true, "aria-label": s.t.cameraLabel });
  video.muted = true;
  const overlay = h("canvas", { class: "camera-overlay", "aria-hidden": "true", width: "1", height: "1" });
  const view = h("div", { class: "camera-view r4x3", hidden: true }, video, overlay);
  const stateLine = h("span", { class: "camera-state", role: "status" });
  const percent = h("span", { class: "camera-pct", "aria-hidden": "true" });
  const bar = h("progress", { class: "camera-bar", max: "100", value: "0", "aria-label": words.progress });
  const tip = h("p", { class: "camera-tip", role: "status" });
  const element = h(
    "div",
    { class: "camera", "data-phase": "idle" },
    view,
    h("div", { class: "camera-head" }, h("span", { class: "camera-dot", "aria-hidden": "true" }), stateLine, percent),
    bar,
    tip,
  );
  const scratch = document.createElement("canvas");
  const ctx = scratch.getContext("2d", { willReadFrequently: true });
  const octx = overlay.getContext("2d");

  let stream: MediaStream | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let frame = 0;
  let running = false;
  let phase: Phase = "idle";
  let failure = "";
  let receiver = new Receiver({ maxSize });
  let tracker = new CodeTracker();
  let progress = new ProgressBar();
  let hints = new Hints(0);
  let rejected = new Set<number>();
  let rejectedNote = "";
  let frameW = 0;
  let frameH = 0;
  let mirrored = false;
  let stillReady = false;
  // the overlay as last drawn, and the view's measured fit
  let painted = "";
  let fit: Fit = "contain";
  let fitFor = "";
  let guideAlpha = 1;
  let lastPaint = 0;

  const setPhase = (next: Phase) => {
    if (phase === next) return;
    phase = next;
    element.setAttribute("data-phase", next);
  };

  const setText = (node: HTMLElement, text: string) => {
    if (node.textContent !== text) node.textContent = text;
  };

  const hintText = (hint: Hint | null): string => {
    switch (hint) {
      case "search":
        return s.t.hintSearch;
      case "steady":
        return s.t.hintSteady;
      case "closer":
        return s.t.hintCloser;
      case "notReply":
        return rejectedNote;
      case "tooLarge":
        return words.tooLarge;
      case "checkFailed":
        return s.t.hintCheckFailed;
      default:
        return "";
    }
  };

  // ---------------------------------------------------------------- scanning

  const scan = () => {
    timer = null;
    if (!running || ctx === null) return;
    let took = 0;
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    if (video.readyState >= 2 && vw > 0 && vh > 0) {
      const t0 = performance.now();
      if (vw !== frameW || vh !== frameH) {
        frameW = vw;
        frameH = vh;
        view.classList.remove(...SHAPES.map((shape) => shape.name));
        view.classList.add(shapeOf(vw, vh));
      }
      const scale = Math.min(1, MAX_SCAN_SIDE / Math.max(vw, vh));
      const w = Math.round(vw * scale);
      const hgt = Math.round(vh * scale);
      if (scratch.width !== w || scratch.height !== hgt) {
        scratch.width = w;
        scratch.height = hgt;
      }
      ctx.drawImage(video, 0, 0, w, hgt);
      stillReady = true;
      const rgba = ctx.getImageData(0, 0, w, hgt).data;
      const result = scanImage(rgba, w, hgt, {
        headerHint: receiver.headerHint(),
        timeMs: t0,
        decodedCodewords: (header) => receiver.decodedCodewords(header, t0),
      });
      if (result.found) {
        const report = receiver.pushFrame(result.frame);
        // The share of this frame's codewords decoded so far, over every capture of it (§11.5).
        const decoded = result.frame.headerSource === "read" ? receiver.decodedCodewords(result.frame.header, t0) : null;
        const rate = report.codewords > 0 ? Math.min(1, (decoded?.size ?? report.packets + report.skipped) / report.codewords) : 0;
        const sx = vw / w;
        const sy = vh / hgt;
        tracker.see(
          result.stats.corners.map(([x, y]) => [x! * sx, y! * sy]),
          vw,
          vh,
          t0,
          rate,
          Number.isNaN(result.stats.markers),
        );
        hints.scan({ found: true, cellPx: result.stats.cellPx, rate }, t0);
        if (report.checkFailures > 0) hints.checkFailed(t0);
        progress.update(receiver.progress(), t0);
        if (report.file !== null) {
          const answer = onFile(report.file.name, report.file.bytes);
          if (answer === true) {
            if (running) done();
            return;
          }
          rejected.add(report.file.tid);
          rejectedNote = answer;
          progress.drop(report.file.tid, t0);
        }
      } else {
        hints.scan({ found: false, stage: result.stage }, t0);
      }
      took = performance.now() - t0;
    }
    timer = setTimeout(scan, Math.min(MAX_INTERVAL_MS, Math.max(MIN_INTERVAL_MS, 2.5 * took)));
  };

  // ---------------------------------------------------------------- drawing

  const drawGuides = (g: { x: number; y: number; width: number; height: number; arm: number }, alpha: number) => {
    if (octx === null || g.width <= 0 || g.height <= 0) return;
    const r = Math.min(10, g.arm / 2);
    const corner = (x: number, y: number, dx: number, dy: number) => {
      octx.moveTo(x, y + dy * g.arm);
      octx.arcTo(x, y, x + dx * g.arm, y, r);
      octx.lineTo(x + dx * g.arm, y);
    };
    octx.save();
    octx.globalAlpha = alpha;
    octx.strokeStyle = "rgba(255, 255, 255, 0.7)";
    octx.lineWidth = 3;
    octx.shadowColor = "rgba(0, 0, 0, 0.6)";
    octx.shadowBlur = 3;
    octx.beginPath();
    corner(g.x, g.y, 1, 1);
    corner(g.x + g.width, g.y, -1, 1);
    corner(g.x, g.y + g.height, 1, -1);
    corner(g.x + g.width, g.y + g.height, -1, -1);
    octx.stroke();
    octx.restore();
  };

  const drawOutline = (points: [number, number][], tone: Tone) => {
    if (octx === null) return;
    const color = TONES[tone];
    octx.save();
    octx.lineWidth = 3;
    octx.lineJoin = "round";
    octx.strokeStyle = color;
    octx.shadowColor = color;
    octx.shadowBlur = 12;
    octx.beginPath();
    points.forEach(([x, y], i) => (i === 0 ? octx.moveTo(x, y) : octx.lineTo(x, y)));
    octx.closePath();
    octx.stroke();
    octx.restore();
  };

  /**
   * The end: the reference's cover (a plain plate a twentieth larger than the outline) over the
   * code, with its done badge on it: a check in a green ring.
   */
  const drawDone = (points: [number, number][]) => {
    if (octx === null) return;
    const cx = points.reduce((a, p) => a + p[0], 0) / 4;
    const cy = points.reduce((a, p) => a + p[1], 0) / 4;
    octx.save();
    octx.fillStyle = "rgba(10, 13, 20, 0.97)";
    octx.beginPath();
    points.forEach(([x, y], i) => {
      const px = cx + (x - cx) * 1.05;
      const py = cy + (y - cy) * 1.05;
      if (i === 0) octx.moveTo(px, py);
      else octx.lineTo(px, py);
    });
    octx.closePath();
    octx.fill();
    const side = Math.min(Math.hypot(points[1]![0] - points[0]![0], points[1]![1] - points[0]![1]), Math.hypot(points[3]![0] - points[0]![0], points[3]![1] - points[0]![1]));
    const d = Math.max(24, Math.min(58, side * 0.5));
    octx.fillStyle = "rgba(43, 220, 116, 0.14)";
    octx.beginPath();
    octx.arc(cx, cy, d / 2, 0, 2 * Math.PI);
    octx.fill();
    // the check of the reference's badge: path "m5 12.5 4.5 4.5L19 7.5" in a 24 box, drawn 28/58 of the ring
    const k = (d * 28) / 58 / 24;
    octx.translate(cx - 12 * k, cy - 12 * k);
    octx.scale(k, k);
    octx.strokeStyle = TONES.good;
    octx.lineWidth = 2.2;
    octx.lineCap = "round";
    octx.lineJoin = "round";
    octx.beginPath();
    octx.moveTo(5, 12.5);
    octx.lineTo(9.5, 17);
    octx.lineTo(19, 7.5);
    octx.stroke();
    octx.restore();
  };

  const drawOverlay = (now: number) => {
    if (octx === null) return;
    const W = overlay.clientWidth;
    const H = overlay.clientHeight;
    if (W === 0 || H === 0) return;
    const dpr = window.devicePixelRatio || 1;
    const bw = Math.max(1, Math.round(W * dpr));
    const bh = Math.max(1, Math.round(H * dpr));
    if (fitFor !== `${W}x${H}`) {
      fitFor = `${W}x${H}`;
      const value = getComputedStyle(video).objectFit as Fit;
      fit = FITS.includes(value) ? value : "contain";
    }
    const fw = frameW || W;
    const fh = frameH || H;
    const m = frameMap(fw, fh, W, H, fit, mirrored);

    const finished = phase === "done";
    const outline = finished
      ? (() => {
          const last = tracker.last();
          return last === null ? null : { seen: last, tone: "good" as Tone };
        })()
      : running
        ? tracker.outline(now, progress.moving(now))
        : null;
    const guidesWanted = !finished && outline === null && (running || phase === "starting") ? 1 : 0;
    const dt = Math.min(100, Math.max(0, now - lastPaint));
    lastPaint = now;
    guideAlpha = guidesWanted > guideAlpha ? Math.min(1, guideAlpha + dt / GUIDE_FADE_MS) : Math.max(0, guideAlpha - dt / GUIDE_FADE_MS);

    let points: [number, number][] | null = null;
    if (outline !== null) {
      const om = frameMap(outline.seen.frameW, outline.seen.frameH, W, H, fit, mirrored);
      points = (outline.seen.quad as Quad).map((p) => toView(om, p));
    }
    const key = `${bw}x${bh}|${fit}|${mirrored}|${finished}|${guideAlpha.toFixed(3)}|${outline?.tone ?? ""}|${points?.flat().map((v) => v.toFixed(1)).join(",") ?? ""}`;
    if (key === painted) return;
    painted = key;
    if (overlay.width !== bw || overlay.height !== bh) {
      overlay.width = bw;
      overlay.height = bh;
    }
    octx.setTransform(dpr, 0, 0, dpr, 0, 0);
    octx.clearRect(0, 0, W, H);
    if (finished && stillReady) {
      // The camera is closed: its last picture stays, dimmed, under the outline and the check.
      octx.save();
      if (mirrored) {
        octx.translate(W, 0);
        octx.scale(-1, 1);
      }
      octx.drawImage(scratch, m.ox, m.oy, fw * m.sx, fh * m.sy);
      octx.restore();
      octx.fillStyle = "rgba(4, 6, 10, 0.45)";
      octx.fillRect(0, 0, W, H);
    }
    if (guideAlpha > 0.01) drawGuides(guideRect(m, fw, fh), guideAlpha);
    if (finished && points !== null) drawDone(points);
    if (points !== null && outline !== null) drawOutline(points, outline.tone);
  };

  const paint = (now: number) => {
    frame = 0;
    if (running && phase !== "starting") {
      setPhase(!tracker.found(now) ? "searching" : progress.goal > 0 ? "receiving" : "seen");
    }
    const texts: Record<Phase, string> = {
      idle: "",
      starting: s.t.cameraStarting,
      searching: words.looking,
      seen: s.t.cameraSeen,
      receiving: words.receiving,
      done: words.done,
      failed: failure,
    };
    setText(stateLine, texts[phase]);
    const value = progress.value(now);
    if (bar.value !== value) bar.value = value;
    const shownPercent = phase === "seen" || phase === "receiving" || phase === "done" || (phase === "searching" && progress.goal > 0);
    setText(percent, shownPercent ? `${Math.floor(value)}%` : "");
    if (running) {
      const p = receiver.progress();
      const hint = hints.hint(now, {
        found: tracker.found(now),
        moving: progress.moving(now),
        refused: p?.state === "refused",
        rejected: p !== null && rejected.has(p.tid),
      });
      setText(tip, hintText(hint));
    } else if (phase === "done") {
      setText(tip, "");
    }
    drawOverlay(now);
    // While the camera runs; after it, until the bar is full.
    if (running || phase === "starting" || (phase === "done" && value < 100)) {
      frame = requestAnimationFrame(paint);
    }
  };

  const kick = () => {
    if (frame === 0) frame = requestAnimationFrame(paint);
  };

  // ---------------------------------------------------------------- opening and closing

  /** Closes the camera; the view stays as it is. */
  const close = () => {
    if (running) onRunning(false);
    running = false;
    if (timer !== null) clearTimeout(timer);
    timer = null;
    for (const track of stream?.getTracks() ?? []) track.stop();
    stream = null;
    video.srcObject = null;
  };

  const done = () => {
    const now = performance.now();
    close();
    progress.complete(now);
    setPhase("done");
    kick();
  };

  const fail = (text: string) => {
    close();
    failure = text;
    setPhase("failed");
    view.hidden = true;
    kick();
  };

  const stop = () => {
    close();
    if (frame !== 0) cancelAnimationFrame(frame);
    frame = 0;
    setPhase("idle");
    view.hidden = true;
  };

  return {
    element,
    get running() {
      return running;
    },
    start() {
      if (running) return;
      running = true;
      onRunning(true);
      receiver = new Receiver({ maxSize });
      tracker = new CodeTracker();
      progress = new ProgressBar();
      hints = new Hints(performance.now());
      rejected = new Set();
      rejectedNote = "";
      stillReady = false;
      painted = "";
      guideAlpha = 1;
      view.hidden = false;
      setText(tip, "");
      setPhase("starting");
      kick();
      const media = navigator.mediaDevices;
      if (media === undefined || typeof media.getUserMedia !== "function") {
        fail(s.t.cameraMissing);
        return;
      }
      media.getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } } }).then(
        (opened) => {
          if (!running) {
            for (const track of opened.getTracks()) track.stop();
            return;
          }
          stream = opened;
          const facing = opened.getVideoTracks()[0]?.getSettings().facingMode;
          mirrored = shouldMirror(facing, matchMedia("(pointer: coarse)").matches);
          view.classList.toggle("mirrored", mirrored);
          video.srcObject = opened;
          void video.play().catch(() => {});
          hints = new Hints(performance.now());
          setPhase("searching");
          scan();
        },
        (error: unknown) => {
          const name = typeof error === "object" && error !== null && "name" in error ? String(error.name) : "Error";
          fail(s.text(s.t.cameraFailed, { name }));
        },
      );
    },
    stop,
  };
}
