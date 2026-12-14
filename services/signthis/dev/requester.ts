// DEV ONLY — a requester for trying the signing page by hand. Not part of dist/.
//
// Sends sample requests over the postMessage channel (window.open + messages) and the URL
// channel (a new tab with #r=…), shows each answer and runs the requester-side checks of
// SPEC §6 (checks.ts). Signatures are verified for real (verify.ts) for ES256 keys whose create
// answer this harness received; AirKeys passkeys come from the AirKeys simulator (/airkeys-sim).
//
// ?fixed=1 makes request ids and nonces a fixed sequence, so that an automated run can compute
// the same requests (and AirKeys' deterministic replies) ahead of time.
//
// The Chrome extension (DEPLOY.md §1.3): ?dist=chrome-extension://akjipodoldpmankbgdefhiljmfjeemhl
// (the id extension.pub gives; another for a fork's own key) points the harness at the extension's sign.html. Its rpId is the extension's setting, not a host name: ?rp=<rpId>
// (default getvela.app, the extension's default). The answer's clientDataJSON.origin is then
// checked against chrome-extension://<id>.

/// <reference lib="dom" />

import { bytesToHex, sha256, utf8Encode } from "../src/core/index.ts";
import { base64urlDecode, base64urlEncode } from "../src/page/base64url.ts";
import { readAnswerText, requestText as pasteText } from "../src/page/channel-paste.ts";
import { checkAnswer, type Check, type Pending } from "./checks.ts";
import { type Sample, samples } from "./samples.ts";
import { type KeyStore, verifySignature } from "./verify.ts";

const DIST = new URLSearchParams(location.search).get("dist") ?? `${location.protocol}//localhost:8787`;
const STORE = "signthis-dev-credentials";
const KEYS = "signthis-dev-keys";
const FIXED = new URLSearchParams(location.search).get("fixed") === "1";
/** `?nick=<nickname>`: the AirKeys passkey the one-credential sample names (1–32 of a–z, 0–9). */
const NICK = /^[a-z0-9]{1,32}$/.exec(new URLSearchParams(location.search).get("nick") ?? "")?.[0];

/** Fresh random bytes, or with ?fixed=1 the sequence SHA-256("signthis-dev-fixed-<n>"), restarting for each sample list. */
function randomSource(): () => Uint8Array {
  let n = 0;
  return FIXED ? () => sha256(utf8Encode(`signthis-dev-fixed-${n++}`)).slice(0, 16) : () => crypto.getRandomValues(new Uint8Array(16));
}

function keys(): KeyStore {
  try {
    return new Map(Object.entries(JSON.parse(localStorage.getItem(KEYS) ?? "{}")));
  } catch {
    return new Map();
  }
}

function saveKeys(store: KeyStore): void {
  localStorage.setItem(KEYS, JSON.stringify(Object.fromEntries(store)));
}

// ---- tiny DOM helper (same rule as the page: no HTML strings) ----

function h(tag: string, attrs: Record<string, string> = {}, ...children: (Node | string | null)[]): HTMLElement {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  for (const c of children) if (c !== null) el.append(c);
  return el;
}

// ---- state ----

const pending = new Map<string, Pending & { label: string; channel: string }>();
let popup: Window | null = null;
let popupReady: Promise<Window> | null = null;
let readyResolve: ((w: Window) => void) | null = null;

function credentials(): string[] {
  try {
    return JSON.parse(localStorage.getItem(STORE) ?? "[]");
  } catch {
    return [];
  }
}

function remember(id: string): void {
  const list = credentials().filter((c) => c !== id);
  list.push(id);
  localStorage.setItem(STORE, JSON.stringify(list));
  renderCredentials();
}

/** The rpId the requests name and the answers are checked against. */
// ?rp=<rpId> also for a web page on a host under that domain (DEPLOY.md §2).
const rpId = () => new URLSearchParams(location.search).get("rp") ?? (new URL(pageInput.value).protocol === "chrome-extension:" ? "getvela.app" : new URL(pageInput.value).hostname);

function current(): Sample {
  const all = samples({ rpId: rpId(), credentials: credentials(), random16: randomSource(), airkeysNickname: NICK });
  return all.find((s) => s.key === sampleSelect.value) ?? all[0]!;
}

function track(sample: Sample, requestText: string, channel: string): Uint8Array {
  const bytes = utf8Encode(requestText);
  pending.set(sample.request.id as string, {
    id: sample.request.id as string,
    requestBytes: bytes,
    method: sample.method,
    expect: sample.expect,
    rpId: rpId(),
    pageOrigin: new URL(pageInput.value).origin,
    expected: sample.expected,
    label: sample.label,
    channel,
  });
  return bytes;
}

// ---- answers ----

async function receive(answerText: string, via: string): Promise<void> {
  let id: string | null = null;
  try {
    id = JSON.parse(answerText).id ?? null;
  } catch {
    /* reported by checkAnswer */
  }
  const p = id === null ? undefined : pending.get(id);
  let checks = checkAnswer(answerText, p ?? null);
  if (p !== undefined && !checks.some((c) => c.ok === false)) {
    const store = keys();
    const signatures = await verifySignature(answerText, p.method, store);
    saveKeys(store);
    if (signatures.length > 0) checks = [...checks.filter((c) => c.name !== "signature verifies for a key of the account"), ...signatures];
  }
  if (p !== undefined) {
    pending.delete(p.id);
    try {
      const answer = JSON.parse(answerText);
      if (p.method === "create" && answer.result?.credential?.id) remember(answer.result.credential.id);
    } catch {
      /* already reported */
    }
  }
  log(`${via}: ${p?.label ?? "unknown request"}`, answerText, checks);
}

function log(title: string, answerText: string, checks: Check[]): void {
  let pretty = answerText;
  try {
    pretty = JSON.stringify(JSON.parse(answerText), null, 2);
  } catch {
    /* keep raw */
  }
  const failed = checks.some((c) => c.ok === false);
  const rows = checks.map((c) =>
    h(
      "tr",
      {},
      h("td", { class: `mark ${c.ok === null ? "info" : c.ok ? "pass" : "fail"}` }, c.ok === null ? "info" : c.ok ? "pass" : "FAIL"),
      h("td", {}, c.name),
      h("td", {}, h("code", {}, c.detail)),
    ),
  );
  const entry = h(
    "div",
    { class: "box entry", "data-result": failed ? "fail" : "pass" },
    h("strong", {}, `${new Date().toLocaleTimeString()} — ${title} — ${failed ? "CHECKS FAILED" : "checks passed"}`),
    h("table", {}, h("tbody", {}, ...rows)),
    h("details", {}, h("summary", {}, "answer"), h("pre", { class: "answer" }, pretty)),
  );
  logBox.prepend(entry);
}

window.addEventListener("message", (event) => {
  if (popup === null || event.source !== popup) return;
  if (event.origin !== new URL(pageInput.value).origin) {
    status(`ignored a message from ${event.origin}`);
    return;
  }
  const data = event.data as { signthis?: string; response?: string };
  if (data?.signthis === "ready") {
    readyResolve?.(popup);
    status("signing page is ready (postMessage)");
  } else if (data?.signthis === "response" && typeof data.response === "string") {
    void receive(data.response, "postMessage");
  }
});

// ---- sending ----

function openPopup(): Promise<Window> {
  if (popup !== null && !popup.closed && popupReady !== null) return popupReady;
  popupReady = new Promise((resolve) => (readyResolve = resolve));
  popup = window.open(`${pageInput.value}#ch=post`, "signthis-post", "popup,width=520,height=820");
  if (popup === null) status("the popup was blocked");
  return popupReady;
}

async function sendPost(): Promise<void> {
  const sample = current();
  const text = JSON.stringify(sample.request);
  track(sample, text, "postMessage");
  const win = await openPopup();
  win.postMessage({ signthis: "request", request: text }, new URL(pageInput.value).origin);
  status(`sent ${sample.key} (${sample.request.id}) over postMessage`);
}

async function deflateRaw(bytes: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([bytes as Uint8Array<ArrayBuffer>]).stream().pipeThrough(new CompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** Builds the URL channel address. Opened in the click handler; compression is precomputed. */
async function urlFor(sample: Sample): Promise<string> {
  const text = JSON.stringify(sample.request);
  const bytes = track(sample, text, "URL");
  const z = compressBox.checked;
  const payload = base64urlEncode(z ? await deflateRaw(bytes) : bytes);
  const app = appInput.value.trim();
  return `${pageInput.value}#r=${payload}${z ? "&z=1" : ""}${app === "" ? "" : `&a=${app}`}`;
}

function checkPasted(): void {
  const text = pasteArea.value.trim();
  // The paste channel's answer text (CHANNELS.md §4).
  const block = readAnswerText(text);
  if (block !== null) {
    void receive(new TextDecoder().decode(block), "paste channel");
    return;
  }
  const match = /^signthis(?:-[a-z0-9]{1,32})?:\/\/sign-result\?r=([A-Za-z0-9_-]*)$/.exec(text);
  if (match !== null) {
    const bytes = base64urlDecode(match[1]!);
    if (bytes === null) {
      status("the return URL is not base64url");
      return;
    }
    void receive(new TextDecoder().decode(bytes), "URL return");
  } else {
    void receive(text, "pasted answer");
  }
}

async function checkPage(): Promise<void> {
  try {
    const bytes = new Uint8Array(await (await fetch(pageInput.value)).arrayBuffer());
    const H = bytesToHex(sha256(bytes)).slice(2);
    const inPath = /\/b\/([0-9a-f]{64})\//.exec(new URL(pageInput.value).pathname)?.[1];
    status(`SHA-256 of the fetched page: ${H}${inPath === undefined ? "" : inPath === H ? " — matches the H in its path" : " — DIFFERS from the H in its path"}`);
  } catch (error) {
    status(`could not fetch the page: ${error}`);
  }
}

async function latest(): Promise<void> {
  // An extension has one version, the one installed: there is no releases.json to read.
  if (DIST.startsWith("chrome-extension:")) return;
  try {
    const list = (await (await fetch(`${DIST}/releases.json`)).json()) as { releases: { H: string; revoked: boolean }[] };
    const last = list.releases.filter((r) => !r.revoked).at(-1);
    if (last !== undefined) {
      pageInput.value = `${DIST}/b/${last.H}/sign.html`;
      status(`latest version from releases.json: ${last.H}`);
    }
  } catch (error) {
    status(`could not read ${DIST}/releases.json: ${error}`);
  }
}

// ---- the harness UI ----

const pageInput = h("input", { type: "text", id: "page", value: `${DIST}/sign.html` }) as HTMLInputElement;
const sampleSelect = h("select", { id: "sample" }) as HTMLSelectElement;
const compressBox = h("input", { type: "checkbox", id: "compress" }) as HTMLInputElement;
const appInput = h("input", { type: "text", id: "app", value: "dev" }) as HTMLInputElement;
const pasteArea = h("textarea", { id: "paste", rows: "4", placeholder: "signthis-dev://sign-result?r=…, -----BEGIN SIGNTHIS ANSWER-----…, or the answer JSON" }) as HTMLTextAreaElement;
const requestTextArea = h("textarea", { id: "request-text", rows: "6", readonly: "" }) as HTMLTextAreaElement;
const statusLine = h("p", { id: "status", class: "muted" });
const credentialList = h("div", { class: "muted", id: "credentials" });
const logBox = h("div", { id: "log" });

function status(text: string): void {
  statusLine.textContent = text;
}

function renderCredentials(): void {
  const list = credentials();
  credentialList.textContent = list.length === 0 ? "No passkey created by this harness yet: get requests are discoverable." : `Passkeys created here (used as credentials / exclude): ${list.join(", ")}`;
}

function button(label: string, id: string, onClick: () => void): HTMLElement {
  const b = h("button", { type: "button", id }, label);
  b.addEventListener("click", onClick);
  return b;
}

for (const sample of samples({ rpId: "localhost", credentials: [], random16: () => new Uint8Array(16), airkeysNickname: NICK })) {
  sampleSelect.append(h("option", { value: sample.key }, `${sample.label}  → expects ${sample.expected}`));
}

document.getElementById("harness")!.append(
  h("h1", {}, "SignThis requester harness"),
  h("p", { class: "dev-banner" }, `Development only. Not part of the signing page, not in dist/.${FIXED ? " Fixed ids (?fixed=1)." : ""}`),
  h(
    "div",
    { class: "box" },
    h("label", { for: "page" }, "Signing page URL"),
    pageInput,
    button("Use latest version (releases.json)", "latest", () => void latest()),
    button("Fetch page and compute H", "check-page", () => void checkPage()),
  ),
  h(
    "div",
    { class: "box" },
    h("label", { for: "sample" }, "Sample request"),
    sampleSelect,
    credentialList,
    button("Forget passkeys", "forget", () => {
      localStorage.removeItem(STORE);
      localStorage.removeItem(KEYS);
      renderCredentials();
    }),
    h("p", { class: "muted" }, "AirKeys samples need the AirKeys simulator on a second device or tab: ", h("a", { href: "/airkeys-sim", target: "_blank" }, "open the AirKeys simulator"), "."),
    h("h2", {}, "postMessage channel"),
    button("Send via postMessage", "send-post", () => void sendPost()),
    button("Send bye", "bye", () => {
      popup?.postMessage({ signthis: "bye" }, new URL(pageInput.value).origin);
      status("sent bye");
    }),
    h("h2", {}, "URL channel"),
    h("label", {}, compressBox, " compress (z=1, deflate-raw)"),
    h("label", { for: "app" }, "App tag a= (empty: none)"),
    appInput,
    button("Open via URL channel", "send-url", () => {
      // Open the tab inside the click (popup blockers), then point it at the request.
      const tab = window.open("about:blank", "_blank");
      void urlFor(current()).then((url) => {
        if (tab === null) status("the tab was blocked");
        else tab.location.href = url;
        status(`opened the URL channel (${url.length} characters)`);
      });
    }),
    h("h2", {}, "Paste channel"),
    h("p", { class: "muted" }, "Open the signing page with no request, choose “Or paste a request as text”, paste this, then paste the answer below."),
    button("Make the request's text", "paste-request", () => {
      const sample = current();
      const text = JSON.stringify(sample.request);
      requestTextArea.value = pasteText(track(sample, text, "paste"));
      requestTextArea.select();
      status(`the text of ${sample.key} (${sample.request.id}) is in the box`);
    }),
    requestTextArea,
    h("p", { class: "muted" }, "Camera channel: ", h("a", { href: "/camera-requester", target: "_blank" }, "open the camera requester"), " on a second device."),
    h("h2", {}, "Answers by hand"),
    h("p", { class: "muted" }, "A web page cannot register signthis-<app>://, so copy the return link or the answer from the signing page and paste it here."),
    pasteArea,
    button("Check pasted answer", "check-paste", checkPasted),
  ),
  statusLine,
  h("h2", {}, "Answers"),
  logBox,
);
renderCredentials();
void latest();
