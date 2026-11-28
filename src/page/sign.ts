// sign.html's script: reads a request from a channel, shows it, and signs it on one confirmation.
//
//   1. The fragment picks the channel (fragment.ts). Each channel hands over `Incoming` requests.
//   2. prepare() in the core checks the request, builds the challenge and compares it with `expect`.
//   3. The page shows the view (render.ts) and waits for one decision.
//   4. On confirm, one WebAuthn ceremony (webauthn.ts); the answer goes back on the same channel.
//      With AirKeys instead (CHANNELS.md §3.2), the page is the WebAuthn client: it shows the message
//      as a code, films the reply and assembles the same answer (airkeys.ts, airkeys-screen.ts).
//
// The same bytes run in every web deployment and in the Chrome extension (DEPLOY.md §1.3, §1.6).
// On the web the rpId is the one the request names, when the host is that domain or under it, and
// otherwise the host name (rp-id.ts, DEPLOY.md §2). In the extension the rpId is a setting, and
// Chrome must have given the extension host permission for it (extension.ts); opened with no
// request, the page shows that setting.
//
// Requests are handled one at a time, in order of arrival.
//
// The page looks for changes made to it (changed.ts) when it starts, when it shows a request and
// when a sign button is pressed. What it finds it states, above the slip and under Details; it
// blocks nothing and adds nothing to the acknowledgement.

/// <reference lib="dom" />

import { encodeAnswer, errorAnswer, type PageRpId, type Prepared, prepare, RequestError, type Signer } from "../core/index.ts";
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
import { webRpId } from "./rp-id.ts";
import { credentialChanges, documentChanges, mergeChanges, type PageChange } from "./changed.ts";

// ---- what changed the page (changed.ts), looked at first ----

/** Function.prototype.toString as the page found it: it reads whether a function is the browser's own. */
const sourceOf = Function.prototype.toString;
/** Everything the page has seen so far that changed it. */
let changes: readonly PageChange[] = [];

/** Looks again and returns everything seen so far. Never throws: a check that cannot run adds nothing. */
function checkPage(): readonly PageChange[] {
  try {
    changes = mergeChanges(changes, [...documentChanges(document), ...credentialChanges(navigator.credentials, (fn) => sourceOf.call(fn))]);
  } catch {
    // Nothing to add.
  }
  return changes;
}

checkPage();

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
// signer.rpId is the rpId an answer reports when the request's could not be used: on the web the
// host name, in the extension its setting, read again for each request (handle()). An answer to a
// request the page accepted reports the rpId it used (Prepared.rpId).
const signer: Signer = { version: version ?? "unknown", rpId: extension === null ? location.hostname : "" };

/**
 * The rpId prepare() signs for (core PageRpId): in the extension its setting; on the web the
 * request's, when the host is that domain or under it, else the host name (rp-id.ts). A page with
 * no host name (a file) has no rpId: wrong_rp / no_rp_id.
 */
function pageRpId(): PageRpId {
  if (extension !== null || location.hostname === "") return signer.rpId;
  const host = location.hostname;
  return (named) => webRpId(named, host);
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
  replace(header, headerNode(s, setLocale));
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
async function withAirKeys(incoming: Incoming, p: Prepared, signer: Signer, offer: NonNullable<ReturnType<typeof airkeysOffer>>): Promise<object> {
  try {
    const request = airkeysMessage(p, offer, location.origin);
    const { value: outcome } = await until(
      () => airkeysScreen(s, p, offer, request, incoming.requester, incoming.destination, timer, changes),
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

function deliver(incoming: Incoming, answer: object, p: Prepared | null, rpId: string = signer.rpId): void {
  const bytes = encodeAnswer(answer);
  const delivery = incoming.reply(bytes);
  const text = new TextDecoder().decode(bytes);
  const wrongRp = extension !== null && (answer as { error?: { code?: string } }).error?.code === "wrong_rp";
  showDrawn(() => {
    const result = resultScreen(s, outcomeOf(s, answer, p?.method ?? null, rpId), text, incoming.destination, delivery);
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
    p = prepare(incoming.request.bytes, pageRpId());
  } catch (error) {
    if (error instanceof RequestError) {
      deliver(incoming, errorAnswer({ id: error.id, requestHash: error.requestHash }, signer, error.code, error.reason), null);
    } else {
      deliver(incoming, errorAnswer({}, signer, "failed", "internal_error"), null);
    }
    return;
  }
  // From here on, every answer reports the rpId this request is signed for.
  const here: Signer = { version: signer.version, rpId: p.rpId };
  if (extension !== null && !(await extension.permitted(p.rpId))) {
    // Chrome refuses a ceremony for an rpId the extension has no host permission for: ask first.
    const { value: granted } = await until(() => permissionScreen(s, extension, p.rpId), (view) => view.outcome);
    redraw = () => {};
    if (!granted) {
      deliver(incoming, errorAnswer(p, here, "wrong_rp", "no_host_permission"), p, here.rpId);
      return;
    }
  }
  const credentials = webauthn();
  // AirKeys needs no WebAuthn in the browser, only a camera for the reply.
  const offer = hasCamera() ? airkeysOffer(p) : null;
  if (credentials === null && offer === null) {
    deliver(incoming, errorAnswer(p, here, "unsupported", "no_webauthn"), p, here.rpId);
    return;
  }
  const requestBytes = incoming.request.bytes;
  const options = { passkey: credentials !== null, airkeys: offer === null ? null : { first: airkeysFirst(p) }, requestBytes, version, host: location.hostname, changes: () => changes };
  checkPage();

  let decided: { value: "confirm" | "airkeys" | "reject"; view: RequestScreen };
  try {
    decided = await until(() => requestScreen(s, p, incoming.requester, incoming.destination, options), (v) => v.decision);
  } catch {
    // A view the page cannot draw is not shown, so it is not signed.
    redraw = () => {};
    deliver(incoming, errorAnswer(p, here, "failed", "render_error"), p, here.rpId);
    return;
  }
  redraw = () => {};
  const { value: choice, view } = decided;
  if (choice === "reject") {
    deliver(incoming, errorAnswer(p, here, "user_rejected", "declined"), p, here.rpId);
    return;
  }
  // A sign button was pressed: look again, and show what was found. Nothing waits for it.
  view.showChanges(checkPage());
  if (choice === "airkeys" && offer !== null) {
    deliver(incoming, await withAirKeys(incoming, p, here, offer), p, here.rpId);
    return;
  }
  view.busy();
  const answer = await runCeremony(p, here, {
    credentials,
    random16: () => crypto.getRandomValues(new Uint8Array(16)),
    timer,
  });
  deliver(incoming, answer, p, here.rpId);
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
    await handle(next);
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
