// The AirKeys screen (CHANNELS.md §3.2 steps 2–4; what the phone shows: AirKeys PROTOCOL §9.4): the message as a code, what the phone must show, and
// the camera for the reply. One step at a time, the next one always in view:
//   first: the code over the whole window (lumen-code.ts), with what to do and what AirKeys must
//          show (each part captioned) above it, and "Scan the reply" in the row below;
//   then:  the camera, on the screen under the code view, beside what AirKeys must show; "Show the
//          code again" brings the code view back.
// When the reply is read the camera closes at once; the view shows it done (DONE_HOLD_MS) and
// then the screen gives the outcome.
// The decisions (message, reply check, answer) are in airkeys.ts; this file is DOM only.

/// <reference lib="dom" />

import type { Prepared } from "../core/index.ts";
import { type AirKeysOffer, type AirKeysReply, type AirKeysRequest, checkReply, hashDigits, MAX_REPLY_BYTES, MESSAGE_FILE } from "./airkeys.ts";
import { cameraView } from "./camera.ts";
import type { Destination, Requester } from "./channel.ts";
import { h } from "./dom.ts";
import type { Strings } from "./i18n.ts";
import { codeView } from "./lumen-code.ts";
import type { PageChange } from "./changed.ts";
import { changedNode, whoNode } from "./render.ts";
import { DONE_HOLD_MS } from "./scan-state.ts";

/** The two scans may take the same time a browser prompt may stay open (webauthn.ts). */
export const AIRKEYS_TIMEOUT_MS = 5 * 60 * 1000;

export type AirKeysOutcome =
  | { kind: "reply"; reply: AirKeysReply }
  /** The reply to this request, but not well formed. */
  | { kind: "bad"; reason: string }
  | { kind: "cancel" }
  | { kind: "timeout" };

export interface AirKeysScreen {
  element: HTMLElement;
  /** Starts the code; called once the screen is in the document. */
  ready(): void;
  outcome: Promise<AirKeysOutcome>;
  /** Stops the code, the camera and the timer without an outcome (the screen is drawn again). */
  dispose(): void;
}

export function airkeysScreen(
  s: Strings,
  p: Prepared,
  offer: AirKeysOffer,
  request: AirKeysRequest,
  requester: Requester,
  destination: Destination,
  timer: (fn: () => void, ms: number) => () => void,
  /** What the page has seen that changed it (changed.ts): the same line as on the request screen. */
  changes: readonly PageChange[] = [],
): AirKeysScreen {
  let finish: (outcome: AirKeysOutcome) => void = () => {};
  const outcome = new Promise<AirKeysOutcome>((resolve) => (finish = resolve));
  let done = false;
  /** `holdMs`: the camera view shows that the reply was read this long before the screen goes. */
  const end = (result: AirKeysOutcome, holdMs = 0) => {
    if (done) return;
    done = true;
    cancelTimer();
    view.close();
    const leave = () => {
      camera.stop();
      finish(result);
    };
    if (holdMs <= 0) {
      leave();
      return;
    }
    for (const button of [scan, showCode, cancel, scanInView, cancelInView]) button.disabled = true;
    timer(leave, holdMs);
  };

  const camera = cameraView(
    s,
    MAX_REPLY_BYTES,
    (name, bytes) => {
      const check = checkReply(p, offer, name, bytes);
      if (check.kind === "other") return s.t.airkeysNotReply;
      // The camera closes now (on `true`); a reply that reads shows as done for a moment first.
      if (check.kind === "reply") end({ kind: "reply", reply: check.reply }, DONE_HOLD_MS);
      else end({ kind: "bad", reason: check.reason });
      return true;
    },
    (running) => {
      if (done) return;
      scan.hidden = running;
      steps.classList.toggle("scanning", running);
    },
  );

  // The next step is always in view: in the code view's row while the code is up, in the action
  // bar of the screen under it otherwise.
  const scan = h("button", { type: "button", class: "primary" }, s.t.airkeysScan);
  const showCode = h("button", { type: "button", class: "show-code", hidden: true }, s.t.airkeysShowCode);
  const cancel = h("button", { type: "button" }, s.t.airkeysCancel);
  const scanInView = h("button", { type: "button", class: "primary" }, s.t.airkeysScan);
  const cancelInView = h("button", { type: "button" }, s.t.airkeysCancel);
  const startScan = () => {
    view.close();
    scanStep.hidden = false;
    camera.start();
  };
  scan.addEventListener("click", startScan);
  scanInView.addEventListener("click", startScan);
  showCode.addEventListener("click", () => {
    camera.stop();
    scanStep.hidden = true;
    view.open();
  });
  cancel.addEventListener("click", () => end({ kind: "cancel" }));
  cancelInView.addEventListener("click", () => end({ kind: "cancel" }));
  const cancelTimer = timer(() => end({ kind: "timeout" }), AIRKEYS_TIMEOUT_MS);

  // What AirKeys must show: each part in large monospace, with a tiny caption under it.
  const parts = [
    { value: p.rpId, caption: s.t.airkeysCompareSite },
    ...(offer.mark !== null ? [{ value: offer.mark, caption: s.t.airkeysCompareMark }] : []),
    { value: hashDigits(request.clientDataHash), caption: s.t.airkeysCompareDigits },
  ];
  const compareLine = () =>
    h(
      "div",
      { class: "compare-line" },
      ...parts.flatMap((part, i) => [
        i > 0 ? h("span", { class: "compare-sep", "aria-hidden": "true" }, "·") : null,
        h("span", { class: "compare-part" }, h("code", {}, part.value), h("small", {}, part.caption)),
      ]),
    );
  const nickname =
    p.method === "create" ? s.text(s.t.airkeysTypeNameTwice, { name: p.nameDisplay ?? "" }) : offer.mark === null ? s.t.airkeysTypeName : null;
  const then = s.text(s.t.airkeysThen, { scan: s.t.airkeysScan });

  // The code over the whole window. Above it only what to do, the line to compare and a few
  // words; the nickname and the next step are on the screen under it.
  const view = codeView(s, MESSAGE_FILE, request.bytes, {
    top: [h("p", { class: "code-view-title" }, s.t.airkeysStep1), compareLine(), h("p", { class: "code-view-note" }, s.t.airkeysCompareNote)],
    actions: [cancelInView, scanInView],
  });
  // Closed by Escape, by "Scan the reply" or at the end: the screen under it offers it again.
  view.element.addEventListener("close", () => {
    showCode.hidden = done;
  });

  const scanStep = h("section", { class: "card step-scan", hidden: true }, h("h2", {}, s.t.airkeysStep2), camera.element);
  const steps = h(
    "div",
    { class: "airkeys-steps" },
    h(
      "section",
      { class: "card step-show" },
      h("h2", {}, s.t.airkeysStep1),
      h(
        "div",
        { class: "compare" },
        h("p", { class: "muted" }, s.t.airkeysCompare),
        compareLine(),
        h("p", { class: "muted" }, s.t.airkeysCompareNote),
      ),
      nickname !== null ? h("p", { class: "nickname" }, nickname) : null,
      h("p", { class: "then" }, then),
    ),
    scanStep,
  );

  const element = h(
    "article",
    { class: "request airkeys" },
    h("h1", {}, p.method === "create" ? s.t.airkeysTitleCreate : s.t.airkeysTitleGet),
    whoNode(s, requester, destination),
    changes.length > 0 ? h("div", { class: "warnings" }, changedNode(s, false)) : null,
    steps,
    h("div", { class: "actionbar" }, h("div", { class: "buttons main" }, cancel, showCode, scan)),
    view.element,
  );

  return {
    element,
    ready() {
      view.open();
    },
    outcome,
    dispose() {
      done = true;
      cancelTimer();
      view.close();
      camera.stop();
    },
  };
}
