// The AirKeys screen (AIRKEYS.md §3, §4): the message as a code, what the phone must show, and
// the camera for the reply. One step at a time, the next one always in the action bar:
//   first: the code, what AirKeys must show, and "Scan the reply";
//   then:  the camera. On a narrow screen it takes the code's place ("Show the code again" brings
//          the code back); on a wide one the code stays, small, beside a large camera.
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
import { codeDisplay } from "./lumen-code.ts";
import { whoNode } from "./render.ts";
import { DONE_HOLD_MS } from "./scan-state.ts";

/** The two scans may take the same time a browser prompt may stay open (webauthn.ts). */
export const AIRKEYS_TIMEOUT_MS = 5 * 60 * 1000;

const WIDE = "(min-width: 720px)";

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
): AirKeysScreen {
  const code = codeDisplay(s, MESSAGE_FILE, request.bytes);
  let finish: (outcome: AirKeysOutcome) => void = () => {};
  const outcome = new Promise<AirKeysOutcome>((resolve) => (finish = resolve));
  let done = false;
  /** `holdMs`: the camera view shows that the reply was read this long before the screen goes. */
  const end = (result: AirKeysOutcome, holdMs = 0) => {
    if (done) return;
    done = true;
    cancelTimer();
    code.stop();
    const leave = () => {
      camera.stop();
      finish(result);
    };
    if (holdMs <= 0) {
      leave();
      return;
    }
    for (const button of [scan, showCode, cancel]) button.disabled = true;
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
      // On a narrow screen the camera takes the code's place; on a wide one both stay.
      const narrow = !matchMedia(WIDE).matches;
      showCode.hidden = !(running && narrow);
      if (narrow) {
        if (running) code.stop();
        else code.start();
      }
    },
  );

  // The next step is always in the action bar, in view on any screen.
  const scan = h("button", { type: "button", class: "primary" }, s.t.airkeysScan);
  const showCode = h("button", { type: "button", class: "show-code", hidden: true }, s.t.airkeysShowCode);
  const cancel = h("button", { type: "button" }, s.t.airkeysCancel);
  scan.addEventListener("click", () => {
    scanStep.hidden = false;
    camera.start();
  });
  showCode.addEventListener("click", () => {
    camera.stop();
    scanStep.hidden = true;
  });
  cancel.addEventListener("click", () => end({ kind: "cancel" }));
  const cancelTimer = timer(() => end({ kind: "timeout" }), AIRKEYS_TIMEOUT_MS);

  const compare = [p.rpId, ...(offer.mark !== null ? [offer.mark] : []), hashDigits(request.clientDataHash)];
  const nickname =
    p.method === "create" ? s.text(s.t.airkeysTypeNameTwice, { name: p.nameDisplay ?? "" }) : offer.mark === null ? s.t.airkeysTypeName : null;

  const scanStep = h("section", { class: "card step-scan", hidden: true }, h("h2", {}, s.t.airkeysStep2), camera.element);
  const steps = h(
    "div",
    { class: "airkeys-steps" },
    h(
      "section",
      { class: "card step-show" },
      h("h2", {}, s.t.airkeysStep1),
      code.element,
      h(
        "div",
        { class: "compare" },
        h("p", { class: "muted" }, s.t.airkeysCompare),
        h("p", { class: "compare-line" }, ...compare.flatMap((value, i) => [i > 0 ? " · " : null, h("code", {}, value)])),
        h("p", { class: "muted" }, offer.mark !== null ? s.t.airkeysCompareLegendMark : s.t.airkeysCompareLegend),
        h("p", { class: "muted" }, s.t.airkeysCompareNote),
      ),
      nickname !== null ? h("p", { class: "nickname" }, nickname) : null,
      h("p", { class: "then" }, s.text(s.t.airkeysThen, { scan: s.t.airkeysScan })),
    ),
    scanStep,
  );

  const element = h(
    "article",
    { class: "request airkeys" },
    h("h1", {}, p.method === "create" ? s.t.airkeysTitleCreate : s.t.airkeysTitleGet),
    whoNode(s, requester, destination),
    steps,
    h("div", { class: "actionbar" }, h("div", { class: "buttons main" }, cancel, showCode, scan)),
  );

  return {
    element,
    ready() {
      code.start();
    },
    outcome,
    dispose() {
      done = true;
      cancelTimer();
      code.stop();
      camera.stop();
    },
  };
}
