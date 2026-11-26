// Films a Lumen Code with the device's camera (CHANNELS.md §3): AirKeys' reply.
//
// The camera opens only on the person's click and closes the moment the awaited file is complete
// or the person stops. Video frames are drawn to a canvas that is never shown, and scanImage and
// the Receiver of src/lumen run on the main thread at a modest rate: a scan waits at least 2.5
// times as long as the last one took (never more often than every 80 ms), so the page stays
// responsive and the code it shows beside the camera keeps its pace.

/// <reference lib="dom" />

import { Receiver, scanImage } from "../lumen/index.ts";
import { h } from "./dom.ts";
import type { Strings } from "./i18n.ts";

/** A camera image larger than this (longer side, pixels) is scaled down before scanning. */
const MAX_SCAN_SIDE = 1280;
const MIN_INTERVAL_MS = 80;
const MAX_INTERVAL_MS = 300;

export interface CameraView {
  element: HTMLElement;
  /** Opens the camera and starts scanning. Call from a click. */
  start(): void;
  /** Closes the camera. */
  stop(): void;
  readonly running: boolean;
}

/**
 * `onFile` is called with every complete file; it returns true when the file is the one awaited
 * (the camera then closes) and a short text to show when it is not.
 */
export function cameraView(
  s: Strings,
  maxSize: number,
  onFile: (name: string, bytes: Uint8Array) => true | string,
  onRunning: (running: boolean) => void = () => {},
): CameraView {
  const video = h("video", { class: "camera-preview", muted: true, playsinline: true, autoplay: true, hidden: true, "aria-label": s.cameraLabel });
  video.muted = true;
  const status = h("p", { class: "camera-status", role: "status" });
  const element = h("div", { class: "camera" }, video, status);
  const scratch = document.createElement("canvas");
  const ctx = scratch.getContext("2d", { willReadFrequently: true });

  let stream: MediaStream | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let running = false;
  let receiver = new Receiver({ maxSize });
  let note: string | null = null;

  const say = (text: string) => {
    status.textContent = text;
  };

  const progress = () => {
    const p = receiver.progress();
    if (p === null || p.state === "complete" || p.state === "refused") {
      say(note ?? s.cameraLooking);
    } else if (p.state === "receiving" && p.needed !== null) {
      say(s.cameraReceiving(Math.min(99, Math.floor((100 * p.received) / p.needed))));
    } else {
      say(s.cameraReceiving(0));
    }
  };

  const scan = () => {
    timer = null;
    if (!running || ctx === null) return;
    let took = 0;
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    if (video.readyState >= 2 && vw > 0 && vh > 0) {
      const t0 = performance.now();
      const scale = Math.min(1, MAX_SCAN_SIDE / Math.max(vw, vh));
      const w = Math.round(vw * scale);
      const hgt = Math.round(vh * scale);
      if (scratch.width !== w || scratch.height !== hgt) {
        scratch.width = w;
        scratch.height = hgt;
      }
      ctx.drawImage(video, 0, 0, w, hgt);
      const rgba = ctx.getImageData(0, 0, w, hgt).data;
      const result = scanImage(rgba, w, hgt, {
        headerHint: receiver.headerHint(),
        timeMs: t0,
        decodedCodewords: (header) => receiver.decodedCodewords(header, t0),
      });
      if (result.found) {
        const report = receiver.pushFrame(result.frame);
        if (report.refusals > 0) note = s.cameraTooLarge;
        if (report.file !== null) {
          const answer = onFile(report.file.name, report.file.bytes);
          if (answer === true) {
            stop();
            say(s.cameraDone);
            return;
          }
          note = answer;
        }
      }
      progress();
      took = performance.now() - t0;
    }
    timer = setTimeout(scan, Math.min(MAX_INTERVAL_MS, Math.max(MIN_INTERVAL_MS, 2.5 * took)));
  };

  const stop = () => {
    if (running) onRunning(false);
    running = false;
    if (timer !== null) clearTimeout(timer);
    timer = null;
    for (const track of stream?.getTracks() ?? []) track.stop();
    stream = null;
    video.srcObject = null;
    video.hidden = true;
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
      note = null;
      say(s.cameraStarting);
      const media = navigator.mediaDevices;
      if (media === undefined || typeof media.getUserMedia !== "function") {
        stop();
        say(s.cameraMissing);
        return;
      }
      media.getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } } }).then(
        (opened) => {
          if (!running) {
            for (const track of opened.getTracks()) track.stop();
            return;
          }
          stream = opened;
          video.srcObject = opened;
          video.hidden = false;
          void video.play().catch(() => {});
          say(s.cameraLooking);
          scan();
        },
        (error: unknown) => {
          stop();
          const name = typeof error === "object" && error !== null && "name" in error ? String(error.name) : "Error";
          say(s.cameraFailed(name));
        },
      );
    },
    stop,
  };
}
