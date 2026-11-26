// sign.html's script: reads a request from a channel, shows it, and signs it on one confirmation.
//
//   1. The fragment picks the channel (fragment.ts). Each channel hands over `Incoming` requests.
//   2. prepare() in the core checks the request, builds the challenge and compares it with `expect`.
//   3. The page shows the view (render.ts) and waits for one decision.
//   4. On confirm, one WebAuthn ceremony (webauthn.ts); the answer goes back on the same channel.
//      With AirKeys instead (AIRKEYS.md), the page is the WebAuthn client: it shows the message
//      as a code, films the reply and assembles the same answer (airkeys.ts, airkeys-screen.ts).
//
// Requests are handled one at a time, in order of arrival.

/// <reference lib="dom" />

import { encodeAnswer, errorAnswer, type Prepared, prepare, RequestError, type Signer } from "../core/index.ts";
import { airkeysAnswer, airkeysFirst, airkeysMessage, airkeysOffer } from "./airkeys.ts";
import { airkeysScreen } from "./airkeys-screen.ts";
import type { Incoming } from "./channel.ts";
import { PostSession } from "./channel-post.ts";
import { readUrlRequest, urlIncoming } from "./channel-url.ts";
import { append, h, replace } from "./dom.ts";
import { parseFragment } from "./fragment.ts";
import { pickStrings } from "./i18n.ts";
import { outcomeOf } from "./outcome.ts";
import { headerNode, messageScreen, partiesNode, requestScreen, resultScreen } from "./render.ts";
import { pageVersion } from "./version.ts";
import { type CredentialsLike, runCeremony } from "./webauthn.ts";

const s = pickStrings(navigator.language);
document.documentElement.lang = s.lang;

const version = pageVersion(document);
// signer.version is a label (SPEC §6); a page that is not a built sign.html says so.
const signer: Signer = { version: version ?? "unknown", rpId: location.hostname };

const app = document.getElementById("app")!;
const notice = h("div", { class: "notice" });
const screen = h("div", { class: "screen" });
replace(app, headerNode(s, version), notice, screen);

function show(element: HTMLElement): void {
  replace(screen, element);
  window.scrollTo(0, 0);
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

/** AIRKEYS.md §4: the page as the WebAuthn client, AirKeys as the authenticator. Never throws. */
async function withAirKeys(incoming: Incoming, p: Prepared, offer: NonNullable<ReturnType<typeof airkeysOffer>>): Promise<object> {
  try {
    const request = airkeysMessage(p, offer, location.origin);
    const screenView = airkeysScreen(s, p, offer, request, incoming.requester, incoming.destination, timer);
    show(screenView.element);
    screenView.ready();
    const outcome = await screenView.outcome;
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
  const outcome = outcomeOf(s, answer, p?.method ?? null, signer.rpId);
  const text = new TextDecoder().decode(bytes);
  show(
    h(
      "article",
      { class: "request" },
      h("section", { class: "card" }, partiesNode(s, incoming.requester, incoming.destination, signer.rpId)),
      resultScreen(s, outcome, text, incoming.destination, delivery),
    ),
  );
}

async function handle(incoming: Incoming): Promise<void> {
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
  const credentials = webauthn();
  // AirKeys needs no WebAuthn in the browser, only a camera for the reply.
  const offer = hasCamera() ? airkeysOffer(p) : null;
  if (credentials === null && offer === null) {
    deliver(incoming, errorAnswer(p, signer, "unsupported", "no_webauthn"), p);
    return;
  }

  let view;
  try {
    view = requestScreen(s, p, incoming.requester, incoming.destination, {
      passkey: credentials !== null,
      airkeys: offer === null ? null : { first: airkeysFirst(p) },
      requestBytes: incoming.request.bytes,
    });
  } catch {
    // A view the page cannot draw is not shown, so it is not signed.
    deliver(incoming, errorAnswer(p, signer, "failed", "render_error"), p);
    return;
  }
  show(view.element);
  view.ready();

  const choice = await view.decision;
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
    replace(notice, queue.length > 0 ? h("p", { class: "card message" }, s.queued(queue.length)) : null);
    return;
  }
  running = true;
  for (let next = queue.shift(); next !== undefined; next = queue.shift()) {
    replace(notice);
    await handle(next);
  }
  running = false;
  afterLast?.();
}

// ---- channels ----

function startUrl(payload: string, compressed: boolean, appTag: string | null): void {
  show(messageScreen(s.loading));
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
      const ended = h("p", { class: "card message ended", role: "status" }, s.ended[reason]);
      if (running) {
        // The screen keeps the request or answer in front of the person; the answer box stays.
        replace(notice, ended);
      } else {
        replace(notice);
        show(ended);
      }
    },
  });
  afterLast = () => {
    if (!session.ended && session.origin !== null) {
      append(screen, messageScreen(s.waitingNext(session.origin)));
    }
  };
  window.addEventListener("message", (event) => session.handle(event));
  show(messageScreen(s.waitingFirst));
  session.start();
  if (!session.ended) {
    poll = setInterval(() => {
      if (opener === null || opener.closed) session.openerClosed();
    }, 1000);
  }
}

const fragment = parseFragment(location.hash);
switch (fragment.kind) {
  case "none":
    // A channel that needs no fragment (Lumen Code, CHANNELS.md §3, "scan") starts here.
    show(messageScreen(s.noRequest));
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
