// Native messaging channel (CHANNELS.md §5), in the Chrome extension only: a session with the
// native messaging host a desktop app installed, named dev.signthis.<app>.
//
//   page → host      { signthis: "ready", v: 1, version: "0x<H>", rpId: "<the extension's rpId>" }
//   host → page      { signthis: "request", request: "<request JSON as a string>" }
//   page → host      { signthis: "response", response: "<answer JSON as a string>" }
//   host → page      { signthis: "bye" }
//
// The page states its version first, as soon as it connects. Requests are answered in order.
// The session ends on "bye", after IDLE_MS without a request (none open), or when the connection
// closes: the host exited or Chrome closed it (a message over 1 MiB, bad framing), no host of
// that name is installed, or the host's manifest does not allow this extension. A request not yet
// answered is then withdrawn (Incoming.withdrawn).
//
// This file holds no chrome.* code: the page passes in a connect function (chrome.runtime.
// connectNative), the reader of chrome.runtime.lastError and a timer, so the session rules are
// tested without a browser.

import type { Incoming } from "./channel.ts";
import { IDLE_MS, readMessage, requestBytes } from "./channel-post.ts";

export { IDLE_MS };

/** The host an app tag names. The tag is `[a-z0-9]{1,32}` (fragment.ts), so the name is a valid host name. */
export function nativeHost(app: string): string {
  return `dev.signthis.${app}`;
}

/** Chrome's limit on one message from the host to the page: 1 MiB of JSON. */
export const MAX_HOST_MESSAGE_BYTES = 1024 * 1024;

/** The parts of a chrome.runtime.Port the session uses. */
export interface PortLike {
  postMessage(message: object): void;
  disconnect(): void;
  onMessage: { addListener(listener: (message: unknown) => void): void };
  onDisconnect: { addListener(listener: () => void): void };
}

export type NativeEndReason = "bye" | "idle" | "host_closed" | "no_host" | "forbidden";

export interface NativeEnv {
  /** chrome.runtime.connectNative(host). May throw. */
  connect(host: string): PortLike;
  /** chrome.runtime.lastError?.message, read inside onDisconnect. */
  lastError(): string | undefined;
  /** setTimeout; returns a function that cancels it. */
  timer(fn: () => void, ms: number): () => void;
  /** Called once per request, in order of arrival. */
  onRequest(incoming: Incoming): void;
  /** Called once when the session ends; `detail` is Chrome's words, when it gave any. */
  onEnd(reason: NativeEndReason, detail: string): void;
}

/** What the page states first: its version (signer.version) and the extension's rpId ("" when it cannot be read). */
export interface Hello {
  version: string;
  rpId: string;
}

/** Why Chrome closed the connection, from the words of chrome.runtime.lastError. */
export function disconnectReason(message: string | undefined): NativeEndReason {
  const text = (message ?? "").toLowerCase();
  if (text.includes("host not found")) return "no_host";
  if (text.includes("forbidden")) return "forbidden";
  return "host_closed";
}

const decoder = new TextDecoder("utf-8", { fatal: true });

export class NativeSession {
  ended = false;
  readonly host: string;
  private port: PortLike | null = null;
  /** Requests received and not yet answered; the idle clock runs only when there are none. */
  private readonly open = new Set<() => void>();
  private cancelIdle: (() => void) | null = null;

  constructor(
    private readonly env: NativeEnv,
    app: string,
    private readonly hello: Hello,
  ) {
    this.host = nativeHost(app);
  }

  /** Connects to the host and states the page's version. */
  start(): void {
    let port: PortLike;
    try {
      port = this.env.connect(this.host);
    } catch (error) {
      this.end(disconnectReason(error instanceof Error ? error.message : String(error)), error instanceof Error ? error.message : String(error));
      return;
    }
    this.port = port;
    port.onMessage.addListener((message) => this.handle(message));
    port.onDisconnect.addListener(() => this.disconnected());
    this.send({ signthis: "ready", v: 1, version: this.hello.version, rpId: this.hello.rpId });
    this.armIdle();
  }

  handle(data: unknown): void {
    if (this.ended) return;
    const message = readMessage(data);
    if (message === null) return;
    if (message.kind === "bye") {
      this.end("bye", "");
      return;
    }
    let withdraw: () => void = () => {};
    const withdrawn = new Promise<void>((resolve) => (withdraw = resolve));
    this.open.add(withdraw);
    this.armIdle();
    this.env.onRequest({
      request: message.request === null ? { error: "bad_message" } : requestBytes(message.request),
      requester: { kind: "native", host: this.host },
      destination: { kind: "native", host: this.host },
      reply: (answer) => this.reply(answer, withdraw),
      withdrawn,
    });
  }

  private reply(answer: Uint8Array, withdraw: () => void): { sent: boolean } {
    this.open.delete(withdraw);
    this.armIdle();
    if (this.ended) return { sent: false };
    return { sent: this.send({ signthis: "response", response: decoder.decode(answer) }) };
  }

  private send(message: object): boolean {
    try {
      this.port?.postMessage(message);
      return this.port !== null;
    } catch {
      // A port Chrome has closed throws; its onDisconnect ends the session.
      return false;
    }
  }

  /** Chrome closed the connection: the host exited, was not found, or did not allow this extension. */
  private disconnected(): void {
    const detail = this.env.lastError() ?? "";
    this.port = null;
    this.end(disconnectReason(detail), detail);
  }

  private armIdle(): void {
    this.cancelIdle?.();
    this.cancelIdle = null;
    if (!this.ended && this.open.size === 0) {
      this.cancelIdle = this.env.timer(() => this.end("idle", ""), IDLE_MS);
    }
  }

  private end(reason: NativeEndReason, detail: string): void {
    if (this.ended) return;
    this.ended = true;
    this.cancelIdle?.();
    this.cancelIdle = null;
    // The page ends a session it closes itself; a port Chrome closed is already gone.
    try {
      this.port?.disconnect();
    } catch {
      // Already closed.
    }
    this.port = null;
    for (const withdraw of this.open) withdraw();
    this.open.clear();
    this.env.onEnd(reason, detail);
  }
}
