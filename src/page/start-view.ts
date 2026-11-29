// The screens of the page opened with no request (CHANNELS.md §3.3, §4), one point each:
//
//   startScreen   on the web: nothing to sign yet; "Scan a request" when the browser has a
//                 camera; last, a quiet link to paste one. (In the extension the settings screen
//                 carries the same two, settings-view.ts.)
//   scanScreen    the camera, filming a request: signthis-request.json, at most 64 KiB; a code of
//                 any other file is not a request (the camera keeps filming); 5 minutes at most
//   pasteScreen   a box to paste a request's text into; a text that is not one is said so, and
//                 nothing is answered
//
// The decisions are in channel-camera.ts and channel-paste.ts; this file is DOM only.

/// <reference lib="dom" />

import { cameraView } from "./camera.ts";
import { isRequestFile, MAX_FILMED_BYTES, SCAN_TIMEOUT_MS } from "./channel-camera.ts";
import { type Pasted, readPastedRequest, REQUEST_BEGIN } from "./channel-paste.ts";
import { h, replace } from "./dom.ts";
import type { Strings } from "./i18n.ts";
import { DONE_HOLD_MS } from "./scan-state.ts";

export interface StartActions {
  /** The browser has a camera: scanning is offered, as the main button. */
  camera: boolean;
  onScan(): void;
  onPaste(): void;
}

/** The two ways in without a request: the main button when there is a camera, and the last resort under it. */
export function startButtons(s: Strings, actions: StartActions): HTMLElement[] {
  const paste = h("button", { type: "button", class: "link paste-link" }, s.t.pasteRequest);
  paste.addEventListener("click", () => actions.onPaste());
  if (!actions.camera) return [h("p", { class: "paste-line" }, paste)];
  const scan = h("button", { type: "button", class: "primary scan-button" }, s.t.scanRequest);
  scan.addEventListener("click", () => actions.onScan());
  return [h("div", { class: "buttons main" }, scan), h("p", { class: "paste-line" }, paste)];
}

/** The web page with no request. `notice`: a line above, such as the camera having closed. */
export function startScreen(s: Strings, actions: StartActions, notice: string | null = null): HTMLElement {
  return h(
    "article",
    { class: "request asking start" },
    h("section", { class: "card message" }, h("p", {}, actions.camera ? s.t.noRequestScan : s.t.noRequest)),
    notice !== null ? h("p", { class: "status start-notice", role: "status" }, notice) : null,
    h("div", { class: "actionbar" }, ...startButtons(s, actions)),
  );
}

export type ScanOutcome = { kind: "request"; bytes: Uint8Array } | { kind: "cancel" } | { kind: "timeout" };

export interface ChannelScreen<T> {
  element: HTMLElement;
  /** Starts what the screen runs; called once it is in the document. */
  ready(): void;
  outcome: Promise<T>;
  /** Stops it without an outcome (the screen is drawn again in another language). */
  dispose(): void;
}

/** Films a request (CHANNELS.md §3.3). The camera opens in ready(): the person's click led here. */
export function scanScreen(s: Strings, timer: (fn: () => void, ms: number) => () => void): ChannelScreen<ScanOutcome> {
  let finish: (outcome: ScanOutcome) => void = () => {};
  const outcome = new Promise<ScanOutcome>((resolve) => (finish = resolve));
  let done = false;
  let cancelTimer: () => void = () => {};
  const cancel = h("button", { type: "button" }, s.t.airkeysCancel);

  const end = (result: ScanOutcome, holdMs = 0) => {
    if (done) return;
    done = true;
    cancelTimer();
    cancel.disabled = true;
    const leave = () => {
      camera.stop();
      finish(result);
    };
    if (holdMs > 0) timer(leave, holdMs);
    else leave();
  };

  const camera = cameraView(
    s,
    MAX_FILMED_BYTES,
    (name, bytes) => {
      if (!isRequestFile(name)) return s.t.scanNotRequest;
      // The camera closes now (on `true`); the view shows the request as read for a moment first.
      end({ kind: "request", bytes }, DONE_HOLD_MS);
      return true;
    },
    () => {},
    { looking: s.t.scanLooking, receiving: s.t.scanReceiving, progress: s.t.scanProgress, done: s.t.scanDone, tooLarge: s.t.scanTooLarge },
  );
  cancel.addEventListener("click", () => end({ kind: "cancel" }));

  const element = h(
    "article",
    { class: "request asking scan" },
    h("h1", {}, s.t.scanRequest),
    h("p", { class: "muted scan-note" }, s.t.scanNote),
    h("section", { class: "card step-scan" }, camera.element),
    h("div", { class: "actionbar" }, h("div", { class: "buttons main" }, cancel)),
  );
  return {
    element,
    ready() {
      cancelTimer = timer(() => end({ kind: "timeout" }), SCAN_TIMEOUT_MS);
      camera.start();
    },
    outcome,
    dispose() {
      done = true;
      cancelTimer();
      camera.stop();
    },
  };
}

export type PasteOutcome = { kind: "request"; request: Extract<Pasted, { kind: "request" }>["request"] } | { kind: "cancel" };

/** Takes a request pasted as text (CHANNELS.md §4). The page reads its own box, never the clipboard. */
export function pasteScreen(s: Strings): ChannelScreen<PasteOutcome> {
  let finish: (outcome: PasteOutcome) => void = () => {};
  const outcome = new Promise<PasteOutcome>((resolve) => (finish = resolve));
  const area = h("textarea", { class: "value paste-box", rows: "8", spellcheck: "false", autocomplete: "off", autocapitalize: "off", placeholder: REQUEST_BEGIN, "aria-label": s.t.pasteTitle });
  const problem = h("p", { class: "status paste-problem", role: "status" });
  const read = h("button", { type: "button", class: "primary" }, s.t.pasteRead);
  const cancel = h("button", { type: "button" }, s.t.airkeysCancel);
  read.addEventListener("click", () => {
    if (area.value.trim() === "") {
      replace(problem, s.t.pasteEmpty);
      return;
    }
    const pasted = readPastedRequest(area.value);
    if (pasted.kind === "not-request") {
      replace(problem, s.t.pasteNotRequest);
      return;
    }
    read.disabled = cancel.disabled = true;
    finish({ kind: "request", request: pasted.request });
  });
  area.addEventListener("input", () => replace(problem));
  cancel.addEventListener("click", () => finish({ kind: "cancel" }));
  const element = h(
    "article",
    { class: "request asking paste" },
    h("h1", {}, s.t.pasteTitle),
    h("p", { class: "muted" }, s.t.pasteNote),
    area,
    problem,
    h("div", { class: "actionbar" }, h("div", { class: "buttons main" }, cancel, read)),
  );
  return { element, ready: () => area.focus(), outcome, dispose: () => {} };
}
