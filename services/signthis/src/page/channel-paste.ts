// Paste channel (CHANNELS.md §4): a request pasted as text, the answer given as text to copy.
// Pure: no DOM. The requester's side (making a request's text, reading an answer's) is here too,
// so that both ends read the one rule.
//
//   -----BEGIN SIGNTHIS REQUEST-----
//   <the request bytes in base64url, unpadded, lines of any length (64 when the page writes)>
//   -----END SIGNTHIS REQUEST-----
//
// The answer is the same with SIGNTHIS ANSWER. Ignored: spaces and tabs at either end of a line,
// line breaks (LF or CR LF) and blank lines before the first line or after the last. Nothing
// else. Not compressed. Neither form is a URL, and neither holds ":", "/", "?" or "#", so neither
// is taken for an address.

import { MAX_REQUEST_BYTES } from "../core/index.ts";
import { base64urlDecode, base64urlEncode } from "./base64url.ts";
import type { Incoming } from "./channel.ts";

export const REQUEST_BEGIN = "-----BEGIN SIGNTHIS REQUEST-----";
export const REQUEST_END = "-----END SIGNTHIS REQUEST-----";
export const ANSWER_BEGIN = "-----BEGIN SIGNTHIS ANSWER-----";
export const ANSWER_END = "-----END SIGNTHIS ANSWER-----";

/** Characters per line of base64url when the page writes a block. */
export const LINE_CHARS = 64;
/** A pasted text longer than this is not read (the text of a 1 MiB request is about 1.43 million characters). */
export const MAX_PASTE_CHARS = 2 * 1024 * 1024;

const BASE64URL_LINE = /^[A-Za-z0-9_-]*$/;

/** Writes bytes as a block: the first line, base64url in lines of LINE_CHARS, the last line. No line break at the end. */
function block(begin: string, end: string, bytes: Uint8Array): string {
  const text = base64urlEncode(bytes);
  const lines: string[] = [];
  for (let at = 0; at < text.length; at += LINE_CHARS) lines.push(text.slice(at, at + LINE_CHARS));
  return [begin, ...lines, end].join("\n");
}

/** The lines of a text, each without spaces and tabs at its ends, the blank lines at the start and the end left out. */
function linesOf(text: string): string[] {
  const lines = text.split("\n").map((line) => line.replace(/^[ \t]+|[ \t\r]+$/g, ""));
  while (lines.length > 0 && lines[0] === "") lines.shift();
  while (lines.length > 0 && lines.at(-1) === "") lines.pop();
  return lines;
}

/** What a pasted text is: not a request, or a request whose bytes are read or cannot be. */
export type Pasted = { kind: "not-request" } | { kind: "request"; request: { bytes: Uint8Array } | { error: string } };

/** Reads a block of `begin` … `end`; `limit` is the most bytes it may decode to. */
function readBlock(text: string, begin: string, end: string, limit: number): Pasted {
  // First and last lines only, so that a huge text that is no block is not split whole.
  const head = linesOf(text.slice(0, 4096))[0];
  const tail = linesOf(text.slice(-4096)).at(-1);
  if (head !== begin || tail !== end) return { kind: "not-request" };
  if (text.length > MAX_PASTE_CHARS) return { kind: "request", request: { error: "too_large" } };
  const lines = linesOf(text);
  if (lines.length < 2 || lines[0] !== begin || lines.at(-1) !== end) return { kind: "not-request" };
  const body = lines.slice(1, -1);
  if (!body.every((line) => BASE64URL_LINE.test(line))) return { kind: "request", request: { error: "bad_base64url" } };
  const bytes = base64urlDecode(body.join(""));
  if (bytes === null) return { kind: "request", request: { error: "bad_base64url" } };
  if (bytes.length > limit) return { kind: "request", request: { error: "too_large" } };
  return { kind: "request", request: { bytes } };
}

/** CHANNELS.md §4: what the page does with a pasted text. */
export function readPastedRequest(text: string): Pasted {
  return readBlock(text, REQUEST_BEGIN, REQUEST_END, MAX_REQUEST_BYTES);
}

/** The answer as the text the person copies. */
export function answerText(answer: Uint8Array): string {
  return block(ANSWER_BEGIN, ANSWER_END, answer);
}

/** The requester's side: a request as the text it gives the person. */
export function requestText(request: Uint8Array): string {
  return block(REQUEST_BEGIN, REQUEST_END, request);
}

/** The requester's side: the answer's bytes from the text the person pastes back, or null when it is no answer. */
export function readAnswerText(text: string): Uint8Array | null {
  const read = readBlock(text, ANSWER_BEGIN, ANSWER_END, Number.MAX_SAFE_INTEGER);
  return read.kind === "request" && "bytes" in read.request ? read.request.bytes : null;
}

/** The paste channel's Incoming: the answer is shown as text to copy. */
export function pasteIncoming(request: { bytes: Uint8Array } | { error: string }): Incoming {
  return {
    request,
    requester: { kind: "paste" },
    destination: { kind: "text" },
    reply: (answer) => ({ sent: true, copy: answerText(answer) }),
  };
}
