// sign.html's script: reads a request from a channel, shows it, and signs it on one confirmation.
//
//   1. The fragment picks the channel (fragment.ts). Each channel hands over `Incoming` requests.
//   2. prepare() in the core checks the request, builds the challenge and compares it with `expect`.
//   3. The page shows the view (render.ts) and waits for one decision.
//   4. On confirm, one WebAuthn ceremony (webauthn.ts); the answer goes back on the same channel.
//      With AirKeys instead (CHANNELS.md §3.2), the page is the WebAuthn client: it shows the message
//      as a code, films the reply and assembles the same answer (airkeys.ts, airkeys-screen.ts).
//
// The same bytes run in a web deployment and in the Chrome extension (DEPLOY.md §1.3). In the
// extension the rpId is a setting, not the host name, and Chrome must have given the extension
// host permission for it (extension.ts); opened with no request, the page shows that setting.
//
// A build with a deployment's options (deployment.ts, DEPLOY.md §1.6) may fix the rpId to a domain
// its host is under, and may name the requesters it knows. Then, before a request is read, the page
// checks where it runs (on any other host it answers wrong_rp / wrong_host) and who asks (refused /
// unknown_requester, or a warning: render.ts). Every use of those options is behind the flag
// SIGNTHIS_DEPLOYED and is, in a build without options, the code as it was, byte for byte.
//
// Requests are handled one at a time, in order of arrival.

/// <reference lib="dom" />

import { encodeAnswer, errorAnswer, type Prepared, prepare, RequestError, type Signer } from "../core/index.ts";
import { airkeysAnswer, airkeysFirst, airkeysMessage, airkeysOffer } from "./airkeys.ts";
import { airkeysScreen } from "./airkeys-screen.ts";
import { extensionSettings } from "./extension.ts";
import type { Incoming } from "./channel.ts";
import { PostSession } from "./channel-post.ts";
import { readUrlRequest, urlIncoming } from "./channel-url.ts";
import { append, h, replace } from "./dom.ts";
import { parseFragment } from "./fragment.ts";
import { type LocaleCode, type Strings, stringsFor } from "./i18n.ts";
import { chooseLocale } from "../locale/locales.ts";
import { rememberedLocale, rememberLocale } from "../locale/remember.ts";
import { outcomeOf } from "./outcome.ts";
import { headerNode, messageScreen, type RequestScreen, requestScreen, resultScreen } from "./render.ts";
import { permissionScreen, settingsScreen } from "./settings-view.ts";
import { pageVersion } from "./version.ts";
import { type CredentialsLike, runCeremony } from "./webauthn.ts";
// Last, so that a build without a deployment's options, which leaves them out, bundles as before.
import { DEPLOYMENT, placeAllowed, verdictOf } from "./deployment.ts";
import { wrongHostLine } from "./deployment-view.ts";

declare const SIGNTHIS_DEPLOYED: boolean | undefined;

// ---- language: a remembered choice, else the browser's languages, else English ----

/** Local storage, when the browser allows it; the page works without (the choice then lasts for this visit). */
function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

let s: Strings = stringsFor(chooseLocale(navigator.languages ?? [navigator.language], rememberedLocale(storage())));

const version = pageVersion(document);
/** The extension's rpId setting when the page runs from the extension package; null on the web. */
const extension = extensionSettings(location.protocol, (globalThis as { chrome?: unknown }).chrome);
// signer.version is a label (SPEC §6); a page that is not a built sign.html says so.
// In the extension the rpId is read again for each request (handle()).
// A deployment may fix the rpId (DEPLOY.md §2): it is then that domain, wherever the page runs.
const signer: Signer = { version: version ?? "unknown", rpId: (typeof SIGNTHIS_DEPLOYED === "boolean" && SIGNTHIS_DEPLOYED && DEPLOYMENT!.rpId) || (extension === null ? location.hostname : "") };

/** A deployment's page may sign here: over https, on a host under its rpId (deployment.ts placeAllowed). */
function placeOk(): boolean {
  return placeAllowed(DEPLOYMENT!, location.protocol, location.hostname);
}

/** The bar, and under it, on a host where a deployment's page may not sign, a line that says so. */
function barHere(bar: HTMLElement): Node {
  if (placeOk()) return bar;
  const both = document.createDocumentFragment();
  both.append(bar, wrongHostLine(s, signer.rpId, location.host === "" ? location.origin : location.host));
  return both;
}

const app = document.getElementById("app")!;
const header = h("div");
const notice = h("div", { class: "notice" });
const screen = h("div", { class: "screen" });
replace(app, header, notice, screen);

/** Draws the current screen again in the current language (set by each screen as it is shown). */
let redraw: () => void = () => {};
/** Draws the notice above the screen again (a queued request, a session that ended). */
let redrawNotice: () => void = () => replace(notice);

function drawChrome(): void {
  document.documentElement.lang = s.lang;
  document.title = s.t.appName;
  replace(header, typeof SIGNTHIS_DEPLOYED === "boolean" && SIGNTHIS_DEPLOYED ? barHere(headerNode(s, setLocale)) : headerNode(s, setLocale));
}

function setLocale(code: LocaleCode): void {
  rememberLocale(storage(), code);
  s = stringsFor(code);
  drawChrome();
  redrawNotice();
  redraw();
}

drawChrome();

function show(element: HTMLElement): void {
  replace(screen, element);
  window.scrollTo(0, 0);
}

/** Shows a screen that is a function of the language only. */
function showDrawn(draw: () => HTMLElement): void {
  redraw = () => replace(screen, draw());
  show(draw());
}

/**
 * Navigates to an app's return address, but only while the person's last click still counts:
 * browsers refuse to launch an app's scheme without one. Otherwise the page offers the link.
 */
function navigateToApp(url: string): boolean {
  const activation = (navigator as Navigator & { userActivation?: { isActive: boolean } }).userActivation;
  if (activation !== undefined && !activation.isActive) {
    return false;
  }
  location.assign(url);
  return true;
}

const timer = (fn: () => void, ms: number) => {
  const id = setTimeout(fn, ms);
  return () => clearTimeout(id);
};

function webauthn(): CredentialsLike | null {
  // The option objects of webauthn.ts are the WebAuthn dictionaries, with `hints` (Level 3) added.
  return typeof PublicKeyCredential === "function" && navigator.credentials !== undefined
    ? (navigator.credentials as unknown as CredentialsLike)
    : null;
}

function hasCamera(): boolean {
  return typeof navigator.mediaDevices?.getUserMedia === "function";
}

// ---- one request ----

/**
 * Shows a screen built by `build` and waits for its result. When the language changes before
 * then, the screen is built again in the new language (what was ticked or typed starts over).
 */
function until<T, V extends { element: HTMLElement; ready(): void; dispose(): void }>(build: () => V, result: (view: V) => Promise<T>): Promise<{ value: T; view: V }> {
  return new Promise((resolve) => {
    let current: V | null = null;
    const draw = (first: boolean) => {
      current?.dispose();
      const view = build();
      current = view;
      if (first) show(view.element);
      else replace(screen, view.element);
      view.ready();
      void result(view).then((value) => {
        if (current === view) resolve({ value, view });
      });
    };
    redraw = () => draw(false);
    draw(true);
  });
}

/** CHANNELS.md §3.2: the page as the WebAuthn client, AirKeys as the authenticator. Never throws. */
async function withAirKeys(incoming: Incoming, p: Prepared, offer: NonNullable<ReturnType<typeof airkeysOffer>>): Promise<object> {
  try {
    const request = airkeysMessage(p, offer, location.origin);
    const { value: outcome } = await until(
      () => airkeysScreen(s, p, offer, request, incoming.requester, incoming.destination, timer),
      (view) => view.outcome,
    );
    redraw = () => {};
    switch (outcome.kind) {
      case "reply":
        return airkeysAnswer(p, signer, request.clientDataJSON, outcome.reply);
      case "bad":
        return errorAnswer(p, signer, "failed", `airkeys_reply:${outcome.reason}`);
      case "cancel":
        return errorAnswer(p, signer, "user_rejected", "cancelled");
      case "timeout":
        return errorAnswer(p, signer, "user_rejected", "timeout");
    }
  } catch {
    return errorAnswer(p, signer, "failed", "internal_error");
  }
}

function deliver(incoming: Incoming, answer: object, p: Prepared | null): void {
  const bytes = encodeAnswer(answer);
  const delivery = incoming.reply(bytes);
  const text = new TextDecoder().decode(bytes);
  const wrongRp = extension !== null && (answer as { error?: { code?: string } }).error?.code === "wrong_rp";
  showDrawn(() => {
    const result = resultScreen(s, outcomeOf(s, answer, p?.method ?? null, signer.rpId), text, incoming.destination, delivery);
    // In the extension the rpId is a setting the person can change: point to it.
    if (wrongRp) append(result, h("p", {}, h("a", { class: "button", href: "sign.html", target: "_blank", rel: "noopener" }, s.t.settings.open)));
    return result;
  });
}

async function handle(incoming: Incoming): Promise<void> {
  if (extension !== null) {
    signer.rpId = (await extension.load()).rpId;
  }
  if ("error" in incoming.request) {
    deliver(incoming, errorAnswer({}, signer, "malformed", incoming.request.error), null);
    return;
  }
  let p: Prepared;
  try {
    p = prepare(incoming.request.bytes, signer.rpId);
  } catch (error) {
    if (error instanceof RequestError) {
      deliver(incoming, errorAnswer({ id: error.id, requestHash: error.requestHash }, signer, error.code, error.reason), null);
    } else {
      deliver(incoming, errorAnswer({}, signer, "failed", "internal_error"), null);
    }
    return;
  }
  if (extension !== null && !(await extension.permitted(p.rpId))) {
    // Chrome refuses a ceremony for an rpId the extension has no host permission for: ask first.
    const { value: granted } = await until(() => permissionScreen(s, extension, p.rpId), (view) => view.outcome);
    redraw = () => {};
    if (!granted) {
      deliver(incoming, errorAnswer(p, signer, "wrong_rp", "no_host_permission"), p);
      return;
    }
  }
  const credentials = webauthn();
  // AirKeys needs no WebAuthn in the browser, only a camera for the reply.
  const offer = hasCamera() ? airkeysOffer(p) : null;
  if (credentials === null && offer === null) {
    deliver(incoming, errorAnswer(p, signer, "unsupported", "no_webauthn"), p);
    return;
  }
  const requestBytes = incoming.request.bytes;
  const options = { passkey: credentials !== null, airkeys: offer === null ? null : { first: airkeysFirst(p) }, requestBytes, version };

  let decided: { value: "confirm" | "airkeys" | "reject"; view: RequestScreen };
  try {
    decided = await until(() => requestScreen(s, p, incoming.requester, incoming.destination, options), (v) => v.decision);
  } catch {
    // A view the page cannot draw is not shown, so it is not signed.
    redraw = () => {};
    deliver(incoming, errorAnswer(p, signer, "failed", "render_error"), p);
    return;
  }
  redraw = () => {};
  const { value: choice, view } = decided;
  if (choice === "reject") {
    deliver(incoming, errorAnswer(p, signer, "user_rejected", "declined"), p);
    return;
  }
  if (choice === "airkeys" && offer !== null) {
    deliver(incoming, await withAirKeys(incoming, p, offer), p);
    return;
  }
  view.busy();
  const answer = await runCeremony(p, signer, {
    credentials,
    random16: () => crypto.getRandomValues(new Uint8Array(16)),
    timer,
  });
  deliver(incoming, answer, p);
}

/** The id and requestHash of a request, when they can be read: for an answer given before it is shown. */
function refOf(request: Incoming["request"]): { id?: string; requestHash?: string } {
  if ("error" in request) return {};
  try {
    const p = prepare(request.bytes, signer.rpId);
    return { id: p.id, requestHash: p.requestHash };
  } catch (error) {
    return error instanceof RequestError ? { id: error.id, requestHash: error.requestHash } : {};
  }
}

/**
 * A deployment's rules, before the request is read (deployment.ts verdictOf): on a host where it
 * may not sign, every request is answered wrong_rp / wrong_host; a requester it does not know is
 * answered refused / unknown_requester under `refuse`, and shown with a warning under `warn`
 * (render.ts reads the standing set here). No screen with a sign button is shown for the first two.
 */
async function handleHere(incoming: Incoming): Promise<void> {
  const verdict = verdictOf(DEPLOYMENT!, placeOk(), incoming.requester);
  if (verdict.kind === "serve") {
    await handle(verdict.standing === undefined ? incoming : { ...incoming, requester: { ...incoming.requester, standing: verdict.standing } });
    return;
  }
  const ref = refOf(incoming.request);
  const answer = verdict.kind === "wrong_host" ? errorAnswer(ref, signer, "wrong_rp", "wrong_host") : errorAnswer(ref, signer, "refused", "unknown_requester");
  deliver(incoming, answer, null);
}

// ---- the queue ----

const queue: Incoming[] = [];
let running = false;
let afterLast: (() => void) | null = null;

function enqueue(incoming: Incoming): void {
  queue.push(incoming);
  void drain();
}

async function drain(): Promise<void> {
  if (running) {
    redrawNotice = () => replace(notice, queue.length > 0 ? h("p", { class: "card message" }, s.count(s.t.queued, queue.length)) : null);
    redrawNotice();
    return;
  }
  running = true;
  for (let next = queue.shift(); next !== undefined; next = queue.shift()) {
    redrawNotice = () => replace(notice);
    redrawNotice();
    await (typeof SIGNTHIS_DEPLOYED === "boolean" && SIGNTHIS_DEPLOYED ? handleHere(next) : handle(next));
  }
  running = false;
  afterLast?.();
}

// ---- channels ----

function startUrl(payload: string, compressed: boolean, appTag: string | null): void {
  showDrawn(() => messageScreen(s.t.loading));
  void readUrlRequest(payload, compressed).then((request) => enqueue(urlIncoming(request, appTag, navigateToApp)));
}

function startPost(): void {
  const opener: Window | null = window.opener;
  let poll: ReturnType<typeof setInterval> | null = null;
  const session = new PostSession({
    opener,
    send: (message, targetOrigin) => opener!.postMessage(message, targetOrigin),
    timer,
    onRequest: enqueue,
    onEnd: (reason) => {
      if (poll !== null) clearInterval(poll);
      queue.length = 0;
      const ended = () => h("p", { class: "card message ended", role: "status" }, s.t.ended[reason]);
      if (running) {
        // The screen keeps the request or answer in front of the person; the answer box stays.
        redrawNotice = () => replace(notice, ended());
        redrawNotice();
      } else {
        redrawNotice = () => replace(notice);
        redrawNotice();
        showDrawn(ended);
      }
    },
  });
  afterLast = () => {
    if (!session.ended && session.origin !== null) {
      const origin = session.origin;
      const waiting = h("div");
      const drawWaiting = () => replace(waiting, messageScreen(s.text(s.t.waitingNext, { origin })));
      drawWaiting();
      append(screen, waiting);
      const result = redraw;
      redraw = () => {
        result();
        drawWaiting();
        append(screen, waiting);
      };
    }
  };
  window.addEventListener("message", (event) => session.handle(event));
  showDrawn(() => messageScreen(s.t.waitingFirst));
  session.start();
  if (!session.ended) {
    poll = setInterval(() => {
      if (opener === null || opener.closed) session.openerClosed();
    }, 1000);
  }
}

const fragment = parseFragment(location.hash);
if (extension !== null && fragment.kind === "none" && extension.inPopup(window)) {
  // The toolbar icon shows sign.html as a popup: open it in a tab, where it has room, and close.
  void extension.openInTab().then((opened) => {
    if (opened) window.close();
    else showDrawn(() => settingsScreen(s, extension, version));
  });
} else switch (fragment.kind) {
  case "none":
    // A channel that needs no fragment (Lumen Code, CHANNELS.md §3, "scan") starts here.
    // In the extension, a page opened with no request shows its settings.
    showDrawn(() => (extension === null ? messageScreen(s.t.noRequest) : settingsScreen(s, extension, version)));
    break;
  case "bad":
    enqueue(
      fragment.returnTo === null
        ? {
            request: { error: fragment.reason },
            requester: { kind: "unknown" },
            destination: { kind: "manual" },
            reply: () => ({ sent: false }),
          }
        : urlIncoming({ error: fragment.reason }, fragment.returnTo.app, navigateToApp),
    );
    break;
  case "url":
    startUrl(fragment.payload, fragment.compressed, fragment.app);
    break;
  case "post":
    startPost();
    break;
}
