// DEV ONLY — not part of the signing page or dist/. A requester on another device for the camera
// channel (CHANNELS.md §3.3): it shows a sample request as a Lumen Code (signthis-request.json) and
// films the answer (signthis-answer.json), then runs the requester's checks of SPEC §6.
//
//   ?rp=<rpId>       the rpId the requests name (default localhost; the extension's: getvela.app)
//   ?origin=<origin> the signing page's origin the answer must carry (default http://localhost:8787)
//
// The code and the camera are the signing page's own components.

/// <reference lib="dom" />

import { utf8Encode } from "../src/core/index.ts";
import { cameraView } from "../src/page/camera.ts";
import { ANSWER_FILE, REQUEST_FILE } from "../src/page/channel-camera.ts";
import { h, replace } from "../src/page/dom.ts";
import { stringsFor } from "../src/page/i18n.ts";
import { codeView } from "../src/page/lumen-code.ts";
import { checkAnswer, type Pending } from "./checks.ts";
import { samples } from "./samples.ts";

const s = stringsFor("en");
const params = new URLSearchParams(location.search);
const rpId = params.get("rp") ?? "localhost";
const pageOrigin = params.get("origin") ?? "http://localhost:8787";
const all = samples({ rpId, credentials: [], random16: () => crypto.getRandomValues(new Uint8Array(16)) });

const select = h("select", { id: "sample" }, ...all.map((x) => h("option", { value: x.key }, x.label)));
const result = h("div", { id: "result" });
let pending: Pending | null = null;

const camera = cameraView(s, 1 << 20, (name, bytes) => {
  if (name !== ANSWER_FILE) return `not ${ANSWER_FILE}: ${name}`;
  const text = new TextDecoder().decode(bytes);
  const checks = pending === null ? [] : checkAnswer(text, pending);
  replace(
    result,
    h("h2", {}, checks.some((c) => c.ok === false) ? "Checks FAILED" : "Checks passed"),
    h("ul", {}, ...checks.map((c) => h("li", {}, `${c.ok === null ? "info" : c.ok ? "pass" : "FAIL"} — ${c.name}`))),
    h("pre", { class: "value text whole" }, text),
  );
  return true;
});

const show = h("button", { type: "button", class: "primary", id: "show" }, "Show the request as a code");
const film = h("button", { type: "button", id: "film" }, "Film the answer");
let view: ReturnType<typeof codeView> | null = null;
show.addEventListener("click", () => {
  const sample = all.find((x) => x.key === select.value) ?? all[0]!;
  const bytes = utf8Encode(JSON.stringify(sample.request));
  pending = { id: sample.request.id as string, requestBytes: bytes, method: sample.method, expect: sample.expect, rpId, pageOrigin, expected: sample.expected };
  view?.close();
  const close = h("button", { type: "button" }, "Close");
  view = codeView(s, REQUEST_FILE, bytes, { top: [h("p", { class: "code-view-title" }, `${sample.label} — ${REQUEST_FILE}`)], actions: [close] });
  close.addEventListener("click", () => view?.close());
  document.body.append(view.element);
  view.open();
});
film.addEventListener("click", () => {
  view?.close();
  camera.start();
});

document.getElementById("camera-requester")!.append(
  h("h1", {}, "Camera requester"),
  h("p", { class: "dev-banner" }, `Development only. Requests name the rpId ${rpId}; answers must come from ${pageOrigin}.`),
  h("label", { for: "sample" }, "Sample request"),
  select,
  h("div", { class: "buttons start" }, show, film),
  camera.element,
  result,
);
