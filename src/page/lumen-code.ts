// A file shown as an animated Lumen Code (CHANNELS.md §3, §3.1): the AirKeys message and the
// request for an explainer. The choices are made in lumen-plan.ts; this file only lays out,
// measures, draws, keeps time and keeps the person's choice of speed.
//
// The code view is a modal <dialog> that fills the window, above everything else on the page:
// one line of text on top (what to do; the caller's), the code in all the space between, and one
// row below with the speed control and the caller's buttons. Nothing covers the code. Escape is
// the caller's to answer (by default it closes the view).
//
// The speed control is a radio group drawn as three buttons (slow, fast, ultra; CHANNELS §3.1).
// The choice is kept in local storage (lumen-plan.ts: SPEED_KEY), the same for every code the
// page shows; changing it starts a new transfer at the new speed, as a new area size does.
//
// The stylesheet sizes the canvas to the area; its backing store has exactly the device pixels of
// that area (ResizeObserver, device-pixel-content-box), so a cell of a whole number of device
// pixels stays sharp. The code is centred in it; the rest of the canvas is transparent.
//
// Drawing, as the reference sender does it: per frame only a small image with one pixel per cell
// changes (cellPixels, then putImageData); the canvas draws it scaled up without smoothing, and the
// fixed parts over it from a mask made once (maskLayer). Both are drawImage calls the browser does
// on the GPU, so the main thread's cost is building the frame, whatever the size of the screen.
// The result is pixel for pixel FrameRenderer.draw (render.ts). The next frame is built right
// after one is shown, long before it is due.
//
// The display's refresh rate is measured once, from the timestamps of a few animation frames,
// before the first code starts (FALLBACK_REFRESH_HZ when it cannot be measured, and measured again
// at the next start).

/// <reference lib="dom" />

import { FrameRenderer, Sender } from "../lumen/index.ts";
import { deflateRaw } from "./deflate.ts";
import { type Child, h } from "./dom.ts";
import type { Strings } from "./i18n.ts";
import { FALLBACK_REFRESH_HZ, Pacer, planCode, QUIET, refreshFromTimestamps, rememberedSpeed, rememberSpeed, SPEED_IDS, type SpeedId } from "./lumen-plan.ts";

export interface CodeViewOptions {
  /** The line above the code: what to do. It names the view for screen readers. */
  top: Child[];
  /** Buttons for the row below the code, after the speed control. */
  actions: HTMLElement[];
  /** Escape was pressed; without this the view closes. */
  onEscape?: () => void;
}

export interface CodeView {
  /** The dialog; it must be in the document before open(). */
  element: HTMLDialogElement;
  /** Shows the view over the whole window and starts the code. */
  open(): void;
  /** Stops the code and hides the view. */
  close(): void;
  readonly isOpen: boolean;
}

/** Millimetres per CSS pixel, guessed the way the reference sender does. */
function mmPerCssPx(): number {
  const coarse = matchMedia("(pointer: coarse)").matches;
  if (coarse && Math.min(screen.width, screen.height) < 520) return 0.165; // phone
  if (coarse) return 0.2; // tablet
  return 0.25; // laptop, desktop
}

function random(max: number): number {
  return crypto.getRandomValues(new Uint32Array(1))[0]! % (max + 1);
}

/** Local storage, when the browser allows it. */
function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Animation frames timed to measure the refresh rate (about 0.4 s at 60 Hz). */
const REFRESH_FRAMES = 25;
/** The measurement gives up after this long (a hidden tab has no animation frames). */
const REFRESH_TIMEOUT_MS = 1500;

function measureRefresh(): Promise<number | null> {
  return new Promise((resolve) => {
    if (document.hidden) {
      resolve(null);
      return;
    }
    const stamps: number[] = [];
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve(refreshFromTimestamps(stamps));
    };
    const timer = setTimeout(finish, REFRESH_TIMEOUT_MS);
    const step = (now: number) => {
      if (done) return;
      stamps.push(now);
      if (stamps.length >= REFRESH_FRAMES) finish();
      else requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

let measuring: Promise<number | null> | null = null;

/** The refresh rate, measured once for the page; a failed measurement is tried again next time. */
function refreshHz(): Promise<number> {
  measuring ??= measureRefresh();
  const current = measuring;
  return current.then((hz) => {
    if (hz === null && measuring === current) measuring = null;
    return hz ?? FALLBACK_REFRESH_HZ;
  });
}

let views = 0;

interface Drawing {
  sender: Sender;
  renderer: FrameRenderer;
  /** One pixel per cell, quiet zone included. */
  cells: HTMLCanvasElement;
  cellsCtx: CanvasRenderingContext2D;
  cellsImage: ImageData;
  /** The fixed parts at full size, transparent where the cells show. */
  mask: HTMLCanvasElement;
  /** Top-left corner of the code in the canvas. */
  x: number;
  y: number;
  pacer: Pacer;
  area: string;
}

export function codeView(s: Strings, name: string, file: Uint8Array, options: CodeViewOptions): CodeView {
  const id = ++views;
  const canvas = h("canvas", { class: "lumen-canvas", role: "img", "aria-label": s.text(s.t.codeLabel, { name }), width: "1", height: "1" });
  const ctx = canvas.getContext("2d");

  let speed: SpeedId = rememberedSpeed(storage());
  const names: Record<SpeedId, string> = { slow: s.t.speedSlow, fast: s.t.speedFast, ultra: s.t.speedUltra };
  const hints: Record<SpeedId, string> = { slow: s.t.speedSlowHint, fast: s.t.speedFastHint, ultra: s.t.speedUltraHint };
  const hintId = `lumen-speed-hint-${id}`;
  const topId = `code-view-top-${id}`;
  const hint = h("span", { class: "lumen-speed-hint", id: hintId }, hints[speed]);
  const radios = SPEED_IDS.map((value) => h("input", { type: "radio", name: `lumen-speed-${id}`, value, checked: value === speed }));
  const control = h(
    "fieldset",
    { class: "lumen-speed", "aria-describedby": hintId },
    h("legend", {}, s.t.speedLabel),
    h("div", { class: "lumen-speed-options" }, ...radios.map((radio, i) => h("label", {}, radio, h("span", {}, names[SPEED_IDS[i]!])))),
    hint,
  );
  const element = h(
    "dialog",
    { class: "code-view", "aria-labelledby": topId },
    h("div", { class: "code-view-top", id: topId }, ...options.top),
    h("div", { class: "code-view-area" }, canvas),
    h("div", { class: "code-view-bar" }, control, h("div", { class: "code-view-actions" }, ...options.actions)),
  );

  // Compressed once, before the first frame. Without CompressionStream the file is sent as it is.
  const deflated = deflateRaw(file);
  let running = false;
  let frame = 0;
  let generation = 0;
  let resizeTimer: ReturnType<typeof setTimeout> | null = null;
  let draw: Drawing | null = null;
  /** The area in device pixels, from the ResizeObserver; 0 until it is laid out. */
  let area = { width: 0, height: 0, dpr: 1 };
  const areaKey = () => `${area.width}x${area.height}@${area.dpr}`;

  const setup = (compressed: Uint8Array | null, hz: number) => {
    if (ctx === null || area.width === 0 || area.height === 0) return;
    const useDeflate = compressed !== null && compressed.length < file.length;
    const plan = planCode({
      width: area.width,
      height: area.height,
      dpr: area.dpr,
      mmPerCssPx: mmPerCssPx(),
      payloadLength: useDeflate ? compressed.length : file.length,
      speed,
      refreshHz: hz,
    });
    const senderOptions = { X: plan.X, Y: plan.Y, mode: plan.mode, eccLevel: plan.eccLevel, tid: random(0xffff), firstSeq: random(255) };
    let sender: Sender;
    try {
      sender = new Sender(name, file, useDeflate ? { ...senderOptions, deflated: compressed } : senderOptions);
    } catch {
      sender = new Sender(name, file, senderOptions);
    }
    const renderer = new FrameRenderer(sender.layout, sender.mode, plan.cellPx, QUIET);

    const mask = document.createElement("canvas");
    mask.width = renderer.width;
    mask.height = renderer.height;
    const maskCtx = mask.getContext("2d");
    const cells = document.createElement("canvas");
    cells.width = sender.layout.X + 2 * QUIET;
    cells.height = sender.layout.Y + 2 * QUIET;
    const cellsCtx = cells.getContext("2d", { alpha: false });
    if (maskCtx === null || cellsCtx === null) return;
    const maskImage = maskCtx.createImageData(mask.width, mask.height);
    maskImage.data.set(renderer.maskLayer());
    maskCtx.putImageData(maskImage, 0, 0);

    canvas.width = area.width;
    canvas.height = area.height;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, area.width, area.height);
    draw = {
      sender,
      renderer,
      cells,
      cellsCtx,
      cellsImage: cellsCtx.createImageData(cells.width, cells.height),
      mask,
      x: Math.floor((area.width - renderer.width) / 2),
      y: Math.floor((area.height - renderer.height) / 2),
      pacer: new Pacer(plan.fps, hz),
      area: areaKey(),
    };
    prepare(draw);
  };

  /** Builds the next frame into the one-pixel-per-cell canvas. */
  const prepare = (d: Drawing) => {
    d.renderer.cellPixels(d.sender.nextFrame().cells, d.cellsImage.data);
    d.cellsCtx.putImageData(d.cellsImage, 0, 0);
  };

  const tick = (now: number) => {
    if (!running || draw === null || ctx === null) return;
    if (draw.pacer.due(now)) {
      ctx.drawImage(draw.cells, draw.x, draw.y, draw.renderer.width, draw.renderer.height);
      ctx.drawImage(draw.mask, draw.x, draw.y);
      // The next frame is built now, long before it is due.
      prepare(draw);
    }
    frame = requestAnimationFrame(tick);
  };

  const restart = () => {
    const mine = ++generation;
    void Promise.all([deflated, refreshHz()]).then(([compressed, hz]) => {
      if (!running || mine !== generation) return;
      cancelAnimationFrame(frame);
      draw = null;
      setup(compressed, hz);
      if (draw !== null) frame = requestAnimationFrame(tick);
    });
  };

  const observer = new ResizeObserver((entries) => {
    const entry = entries[entries.length - 1];
    if (entry === undefined) return;
    const device = entry.devicePixelContentBoxSize?.[0];
    const css = entry.contentRect;
    if (device !== undefined && css.width > 0) {
      // The ratio of this box's own device and CSS sizes, so that the two always agree.
      area = { width: device.inlineSize, height: device.blockSize, dpr: device.inlineSize / css.width };
    } else {
      const dpr = window.devicePixelRatio || 1;
      area = { width: Math.round(css.width * dpr), height: Math.round(css.height * dpr), dpr };
    }
    if (!running || area.width === 0 || area.height === 0) return;
    if (draw === null) {
      restart();
      return;
    }
    if (resizeTimer !== null) clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (running && draw !== null && areaKey() !== draw.area) restart();
    }, 250);
  });

  for (const radio of radios) {
    radio.addEventListener("change", () => {
      if (!radio.checked) return;
      const value = SPEED_IDS.find((candidate) => candidate === radio.value);
      if (value === undefined) return;
      speed = value;
      rememberSpeed(storage(), speed);
      hint.textContent = hints[speed];
      if (running) restart();
    });
  }

  const stop = () => {
    running = false;
    generation++;
    cancelAnimationFrame(frame);
    observer.disconnect();
    if (resizeTimer !== null) clearTimeout(resizeTimer);
    draw = null;
  };

  element.addEventListener("cancel", (event) => {
    event.preventDefault();
    if (options.onEscape !== undefined) options.onEscape();
    else view.close();
  });
  element.addEventListener("close", stop);

  const view: CodeView = {
    element,
    open() {
      if (!element.open) {
        element.showModal();
        // The chosen speed, so that the arrow keys start from it.
        radios.find((radio) => radio.checked)?.focus();
      }
      if (running) return;
      running = true;
      // The first notification gives the area; it starts the code.
      try {
        observer.observe(canvas, { box: "device-pixel-content-box" });
      } catch {
        observer.observe(canvas);
      }
    },
    close() {
      stop();
      if (element.open) element.close();
    },
    get isOpen() {
      return element.open;
    },
  };
  return view;
}
