// The AirKeys screen (AIRKEYS.md §3, §4): the message as a code, what the phone must show, and
// the camera for the reply. Two scans, one clear step at a time:
//   wide screen: the code and the camera side by side; "Scan the reply" is the next step;
//   narrow screen: the code first; "Scan the reply" replaces it with the camera.
// The decisions (message, reply check, answer) are in airkeys.ts; this file is DOM only.

/// <reference lib="dom" />

import type { Prepared } from "../core/index.ts";
import { type AirKeysOffer, type AirKeysReply, type AirKeysRequest, checkReply, hashDigits, MAX_REPLY_BYTES, MESSAGE_FILE } from "./airkeys.ts";
import { cameraView } from "./camera.ts";
import type { Destination, Requester } from "./channel.ts";
import { h } from "./dom.ts";
import type { Strings } from "./i18n.ts";
import { codeDisplay } from "./lumen-code.ts";
import { partiesNode } from "./render.ts";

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
  const end = (result: AirKeysOutcome) => {
    if (done) return;
    done = true;
    cancelTimer();
    code.stop();
    camera.stop();
    finish(result);
  };

  const camera = cameraView(
    s,
    MAX_REPLY_BYTES,
    (name, bytes) => {
      const check = checkReply(p, offer, name, bytes);
      if (check.kind === "other") return s.airkeysNotReply;
      end(check.kind === "reply" ? { kind: "reply", reply: check.reply } : { kind: "bad", reason: check.reason });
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
  const scan = h("button", { type: "button", class: "primary" }, s.airkeysScan);
  const showCode = h("button", { type: "button", class: "show-code", hidden: true }, s.airkeysShowCode);
  const cancel = h("button", { type: "button" }, s.airkeysCancel);
  scan.addEventListener("click", () => camera.start());
  showCode.addEventListener("click", () => camera.stop());
  cancel.addEventListener("click", () => end({ kind: "cancel" }));
  const cancelTimer = timer(() => end({ kind: "timeout" }), AIRKEYS_TIMEOUT_MS);

  const compare = [p.rpId, ...(offer.mark !== null ? [offer.mark] : []), hashDigits(request.clientDataHash)];
  const nickname =
    p.method === "create" ? s.airkeysTypeNameTwice(p.nameDisplay ?? "") : offer.mark === null ? s.airkeysTypeName : null;

  const steps = h(
    "div",
    { class: "airkeys-steps" },
    h(
      "section",
      { class: "card step-show" },
      h("h2", {}, s.airkeysStep1),
      code.element,
      h(
        "div",
        { class: "compare" },
        h("p", { class: "muted" }, s.airkeysCompare),
        h("p", { class: "compare-line" }, ...compare.flatMap((value, i) => [i > 0 ? " · " : null, h("code", {}, value)])),
        h("p", { class: "muted" }, s.airkeysCompareLegend(offer.mark !== null), ". ", s.airkeysCompareNote),
        nickname !== null ? h("p", {}, nickname) : null,
      ),
    ),
    h(
      "section",
      { class: "card step-scan" },
      h("h2", {}, s.airkeysStep2),
      h("p", { class: "muted" }, s.airkeysStep2Note),
      camera.element,
    ),
  );

  const element = h(
    "article",
    { class: "request airkeys" },
    h("h1", {}, p.method === "create" ? s.airkeysTitleCreate : s.airkeysTitleGet),
    partiesNode(s, requester, destination, p.rpId),
    steps,
    h("div", { class: "actionbar" }, h("div", { class: "actionrow" }, h("span", {}), h("div", { class: "buttons" }, cancel, showCode, scan))),
  );

  return {
    element,
    ready() {
      code.start();
    },
    outcome,
  };
}
