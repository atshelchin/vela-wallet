// A small real Lumen Code on the homepage: src/lumen's Sender and FrameRenderer, carrying a short
// harmless text, at a slow rate. It is drawn as the signing page draws its codes (lumen-code.ts):
// one pixel per cell into a small canvas, scaled up without smoothing, the fixed parts over it from
// a mask made once. So a frame costs about two thousand cells, eight times a second.
//
// It runs only while it is on screen and the tab is visible; under prefers-reduced-motion it shows
// one still frame. The canvas is made once and moved into the page each time the page is drawn
// again (a change of language), so the transfer goes on.

/// <reference lib="dom" />

import { utf8Encode } from "../core/index.ts";
import { FrameRenderer, Sender } from "../lumen/index.ts";

/** The smallest grid of the protocol (§4.1). */
const GRID = 40;
const QUIET = 2;
/** CSS pixels per cell (site.css sizes the canvas to (GRID + 2 · QUIET) · CELL_CSS). */
const CELL_CSS = 4;
const FRAME_MS = 125;

export class LumenFigure {
  private canvas: HTMLCanvasElement | null = null;
  private draw: (() => void) | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private onScreen = false;
  private readonly still = matchMedia("(prefers-reduced-motion: reduce)");

  /** `text`: what the code carries. */
  constructor(private readonly text: string) {}

  /** Puts the code in place of `slot`, labelled `label`, and runs it when it may. */
  mount(slot: HTMLElement, label: string): void {
    const canvas = this.canvas ?? this.create();
    if (canvas === null) return;
    canvas.setAttribute("aria-label", label);
    slot.replaceWith(canvas);
    this.update();
  }

  private create(): HTMLCanvasElement | null {
    const canvas = document.createElement("canvas");
    canvas.className = "lumen";
    canvas.setAttribute("role", "img");
    const ctx = canvas.getContext("2d");
    if (ctx === null) return null;
    const random = (max: number) => crypto.getRandomValues(new Uint32Array(1))[0]! % (max + 1);
    const sender = new Sender("hello.txt", utf8Encode(this.text), { X: GRID, Y: GRID, mode: 1, tid: random(0xffff), firstSeq: random(255) });
    const cellPx = Math.max(1, Math.round(CELL_CSS * (window.devicePixelRatio || 1)));
    const renderer = new FrameRenderer(sender.layout, sender.mode, cellPx, QUIET);
    canvas.width = renderer.width;
    canvas.height = renderer.height;

    const side = GRID + 2 * QUIET;
    const cells = document.createElement("canvas");
    cells.width = side;
    cells.height = side;
    const cellsCtx = cells.getContext("2d", { alpha: false });
    const mask = document.createElement("canvas");
    mask.width = renderer.width;
    mask.height = renderer.height;
    const maskCtx = mask.getContext("2d");
    if (cellsCtx === null || maskCtx === null) return null;
    const maskImage = maskCtx.createImageData(mask.width, mask.height);
    maskImage.data.set(renderer.maskLayer());
    maskCtx.putImageData(maskImage, 0, 0);
    const cellsImage = cellsCtx.createImageData(side, side);
    ctx.imageSmoothingEnabled = false;

    this.draw = () => {
      renderer.cellPixels(sender.nextFrame().cells, cellsImage.data);
      cellsCtx.putImageData(cellsImage, 0, 0);
      ctx.drawImage(cells, 0, 0, renderer.width, renderer.height);
      ctx.drawImage(mask, 0, 0);
    };
    this.draw();

    new IntersectionObserver((entries) => {
      this.onScreen = entries[entries.length - 1]?.isIntersecting ?? false;
      this.update();
    }).observe(canvas);
    document.addEventListener("visibilitychange", () => this.update());
    this.still.addEventListener("change", () => this.update());
    this.canvas = canvas;
    return canvas;
  }

  /** Runs or stops the code: it moves only when on screen, in a visible tab, and motion is welcome. */
  private update(): void {
    const run = this.onScreen && !document.hidden && !this.still.matches && this.draw !== null;
    if (run && this.timer === null) {
      const tick = () => {
        this.draw?.();
        this.timer = setTimeout(tick, FRAME_MS);
      };
      this.timer = setTimeout(tick, FRAME_MS);
    } else if (!run && this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }
}
