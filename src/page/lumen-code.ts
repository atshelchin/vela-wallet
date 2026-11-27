// A file shown as an animated Lumen Code on a <canvas> (CHANNELS.md §3): the AirKeys message and
// the request for an explainer. The choices are made in lumen-plan.ts; this file only measures,
// draws and keeps time.
//
// Per shown frame the main thread does one putImageData; the next frame is built and drawn into
// the image right after it (well under 2 ms for the grids the plan picks), so the work never
// lands on the refresh where a frame must appear. The canvas has one pixel per CSS pixel and is
// scaled by the device pixel ratio with `image-rendering: pixelated`, so a cell stays sharp.

/// <reference lib="dom" />

import { FrameRenderer, Sender } from "../lumen/index.ts";
import { deflateRaw } from "./deflate.ts";
import { h } from "./dom.ts";
import type { Strings } from "./i18n.ts";
import { Pacer, planCode, QUIET, STEPS } from "./lumen-plan.ts";

export interface CodeDisplay {
  element: HTMLElement;
  /** Starts the animation; the element must be in the document (its width is measured). */
  start(): void;
  /** Stops the animation and lets the canvas go blank. */
  stop(): void;
}

/** Millimetres per CSS pixel, guessed the way the reference sender does. */
function mmPerPx(): number {
  const coarse = matchMedia("(pointer: coarse)").matches;
  if (coarse && Math.min(screen.width, screen.height) < 520) return 0.165; // phone
  if (coarse) return 0.2; // tablet
  return 0.25; // laptop, desktop
}

function random(max: number): number {
  return crypto.getRandomValues(new Uint32Array(1))[0]! % (max + 1);
}

export function codeDisplay(s: Strings, name: string, file: Uint8Array): CodeDisplay {
  const canvas = h("canvas", { class: "lumen-canvas", role: "img", "aria-label": s.text(s.t.codeLabel, { name }), width: "1", height: "1" });
  const slower = h("button", { type: "button", class: "slower" }, s.t.slower);
  const element = h("div", { class: "lumen" }, canvas, h("div", { class: "lumen-controls" }, slower));
  const ctx = canvas.getContext("2d", { alpha: false });

  // Compressed once, before the first frame. Without CompressionStream the file is sent as it is.
  const deflated = deflateRaw(file);
  let step = 0;
  let running = false;
  let frame = 0;
  let resizeTimer: ReturnType<typeof setTimeout> | null = null;
  let draw: { sender: Sender; renderer: FrameRenderer; image: ImageData; pacer: Pacer; box: string } | null = null;

  const box = () => {
    const width = Math.max(120, element.clientWidth);
    const height = Math.max(240, Math.floor(window.innerHeight * 0.62));
    return { width, height, key: `${width}x${height}` };
  };

  const setup = (compressed: Uint8Array | null) => {
    if (ctx === null) return;
    const b = box();
    const useDeflate = compressed !== null && compressed.length < file.length;
    const plan = planCode({ width: b.width, height: b.height, mmPerPx: mmPerPx(), payloadLength: useDeflate ? compressed.length : file.length, step });
    const options = { X: plan.cells, Y: plan.cells, mode: plan.mode, tid: random(0xffff), firstSeq: random(255) };
    let sender: Sender;
    try {
      sender = new Sender(name, file, useDeflate ? { ...options, deflated: compressed } : options);
    } catch {
      sender = new Sender(name, file, options);
    }
    const renderer = new FrameRenderer(sender.layout, sender.mode, plan.cellPx, QUIET);
    canvas.width = renderer.width;
    canvas.height = renderer.height;
    const image = ctx.createImageData(renderer.width, renderer.height);
    renderer.draw(sender.nextFrame().cells, image.data);
    draw = { sender, renderer, image, pacer: new Pacer(plan.fps), box: b.key };
  };

  const tick = (now: number) => {
    if (!running || draw === null || ctx === null) return;
    if (draw.pacer.due(now)) {
      ctx.putImageData(draw.image, 0, 0);
      // The next frame is built now, long before it is due.
      draw.renderer.draw(draw.sender.nextFrame().cells, draw.image.data);
    }
    frame = requestAnimationFrame(tick);
  };

  const restart = () => {
    void deflated.then((compressed) => {
      if (!running) return;
      setup(compressed);
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(tick);
    });
  };

  const onResize = () => {
    if (resizeTimer !== null) clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (running && draw !== null && box().key !== draw.box) restart();
    }, 250);
  };

  slower.addEventListener("click", () => {
    if (step >= STEPS.length - 1) return;
    step++;
    if (step === STEPS.length - 1) {
      slower.disabled = true;
      slower.textContent = s.t.slowest;
    }
    restart();
  });

  return {
    element,
    start() {
      if (running) return;
      running = true;
      window.addEventListener("resize", onResize);
      restart();
    },
    stop() {
      running = false;
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", onResize);
      if (resizeTimer !== null) clearTimeout(resizeTimer);
    },
  };
}
