// postMessage channel (CHANNELS.md §2): a session with the window that opened the page.
//
//   page → opener      { signthis: "ready", v: 1 }
//   opener → page      { signthis: "request", request: "<request JSON as a string>" }
//   page → opener      { signthis: "response", response: "<answer JSON as a string>" }
//   opener → page      { signthis: "bye" }
//
// Only messages whose source is window.opener count. The origin of the first request fixes the
// session; messages from any other origin are ignored and answers go only to that origin.
// The session ends on "bye", when the opener closes, or after IDLE_MS without a request.
//
// This file holds no DOM code: the page passes in the opener, a send function and a timer,
// so the session rules are tested without a browser.

import { utf8Encode } from "../core/index.ts";
import type { Incoming } from "./channel.ts";

export const IDLE_MS = 5 * 60 * 1000;

export type EndReason = "bye" | "opener_closed" | "idle" | "no_opener";

/** The parts of a MessageEvent the session reads. */
export interface MessageLike {
  source: unknown;
  origin: string;
  data: unknown;
}

export interface PostEnv {
  /** window.opener, or null. */
  opener: unknown;
  /** opener.postMessage(message, targetOrigin). */
  send(message: object, targetOrigin: string): void;
  /** setTimeout; returns a function that cancels it. */
  timer(fn: () => void, ms: number): () => void;
  /** Called once per request, in order of arrival. */
  onRequest(incoming: Incoming): void;
  /** Called once when the session ends. */
  onEnd(reason: EndReason): void;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

/** Reads a message envelope. Returns null for anything that is not a SignThis message. */
export function readMessage(data: unknown): { kind: "request"; request: string | null } | { kind: "bye" } | null {
  if (!isPlainObject(data) || typeof data.signthis !== "string") {
    return null;
  }
  if (data.signthis === "bye") {
    return { kind: "bye" };
  }
  if (data.signthis === "request") {
    const keys = Object.keys(data);
    const wellFormed = typeof data.request === "string" && keys.length === 2 && keys.includes("request");
    return { kind: "request", request: wellFormed ? (data.request as string) : null };
  }
  return null;
}

/** The request string as bytes: UTF-8, as the requester serialised it. */
export function requestBytes(request: string): { bytes: Uint8Array } | { error: string } {
  try {
    return { bytes: utf8Encode(request) };
  } catch {
    return { error: "lone_surrogate" };
  }
}

const decoder = new TextDecoder("utf-8", { fatal: true });

export class PostSession {
  /** The requester's origin, fixed by its first request. */
  origin: string | null = null;
  ended = false;
  /** Requests received and not yet answered; the idle clock runs only when this is zero. */
  private pending = 0;
  private cancelIdle: (() => void) | null = null;

  constructor(private readonly env: PostEnv) {}

  /** Announces the page to the opener. Ends at once when there is no opener to talk to. */
  start(): void {
    if (this.env.opener === null || this.env.opener === undefined) {
      this.end("no_opener");
      return;
    }
    // "ready" carries nothing secret, and the requester's origin is not known yet.
    this.env.send({ signthis: "ready", v: 1 }, "*");
    this.armIdle();
  }

  handle(event: MessageLike): void {
    if (this.ended || event.source !== this.env.opener || event.source === null) {
      return;
    }
    if (this.origin !== null && event.origin !== this.origin) {
      return;
    }
    const message = readMessage(event.data);
    if (message === null) {
      return;
    }
    if (message.kind === "bye") {
      this.end("bye");
      return;
    }
    if (this.origin === null) {
      // An opaque origin ("null") cannot be addressed by postMessage: there is no way to
      // answer only that requester, so the page does not start a session with it.
      if (event.origin === "null" || event.origin === "") {
        return;
      }
      this.origin = event.origin;
    }
    this.pending++;
    this.armIdle();
    const origin = this.origin;
    this.env.onRequest({
      request: message.request === null ? { error: "bad_message" } : requestBytes(message.request),
      requester: { kind: "origin", origin },
      destination: { kind: "origin", origin },
      reply: (answer) => this.reply(answer),
    });
  }

  /** The opener window is gone. */
  openerClosed(): void {
    this.end("opener_closed");
  }

  private reply(answer: Uint8Array): { sent: boolean } {
    if (this.pending > 0) {
      this.pending--;
    }
    this.armIdle();
    if (this.ended || this.origin === null) {
      return { sent: false };
    }
    try {
      this.env.send({ signthis: "response", response: decoder.decode(answer) }, this.origin);
      return { sent: true };
    } catch {
      return { sent: false };
    }
  }

  private armIdle(): void {
    this.cancelIdle?.();
    this.cancelIdle = null;
    if (!this.ended && this.pending === 0) {
      this.cancelIdle = this.env.timer(() => this.end("idle"), IDLE_MS);
    }
  }

  private end(reason: EndReason): void {
    if (this.ended) {
      return;
    }
    this.ended = true;
    this.cancelIdle?.();
    this.cancelIdle = null;
    this.env.onEnd(reason);
  }
}
