// DEV ONLY — not part of the signing page or dist/. A native messaging host for trying the page's
// native messaging channel (CHANNELS.md §5): Chrome starts it when the extension's page, opened
// with #ch=native&a=<app>, connects to dev.signthis.<app>. It speaks Chrome's framing on standard
// input and output (a 32-bit length in the machine's byte order, then UTF-8 JSON).
//
//   bun dev/native-host.ts --scenario <file.json> [<caller origin, which Chrome passes>]
//
// The scenario (read when the host starts, so a test can change it between connections):
//
//   { "log": "<file>",                      every message in and out, one JSON line each
//     "requests": ["<request JSON>", …],    sent one at a time, each after the answer to the last
//     "then": "bye" | "wait" | "exit",      after the last answer (default "bye")
//     "onReady": "requests" | "bye" | "exit" | "silent" | "oversize",
//                                           what to do when the page says ready (default "requests")
//     "exitAfterRequest": true }            exits right after sending the first request
//
// dev/native-host-install.ts writes the host's manifest into a throwaway browser profile.

import { appendFileSync, readFileSync } from "node:fs";

/** Chrome's limit on one message from a host to the page (CHANNELS.md §5). */
export const MAX_TO_PAGE = 1024 * 1024;

/** One message as Chrome frames it: its length as a 32-bit little-endian integer (every machine Chrome runs on), then the JSON. */
export function encodeFrame(message: unknown): Uint8Array {
  const json = new TextEncoder().encode(JSON.stringify(message));
  const out = new Uint8Array(4 + json.length);
  new DataView(out.buffer).setUint32(0, json.length, true);
  out.set(json, 4);
  return out;
}

/** Reads framed messages from chunks of a stream, in order. */
export class FrameReader {
  private buffer = new Uint8Array(0);

  push(chunk: Uint8Array): unknown[] {
    const joined = new Uint8Array(this.buffer.length + chunk.length);
    joined.set(this.buffer);
    joined.set(chunk, this.buffer.length);
    this.buffer = joined;
    const out: unknown[] = [];
    while (this.buffer.length >= 4) {
      const length = new DataView(this.buffer.buffer, this.buffer.byteOffset).getUint32(0, true);
      if (this.buffer.length < 4 + length) break;
      out.push(JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(this.buffer.subarray(4, 4 + length))));
      this.buffer = this.buffer.slice(4 + length);
    }
    return out;
  }
}

interface Scenario {
  log?: string;
  requests?: string[];
  then?: "bye" | "wait" | "exit";
  onReady?: "requests" | "bye" | "exit" | "silent" | "oversize";
  exitAfterRequest?: boolean;
}

async function main(): Promise<void> {
  const at = process.argv.indexOf("--scenario");
  const scenario: Scenario = at > 0 ? JSON.parse(readFileSync(process.argv[at + 1]!, "utf8")) : {};
  const caller = process.argv.slice(2).find((arg) => arg.startsWith("chrome-extension://")) ?? null;
  const log = (entry: object) => {
    if (scenario.log !== undefined) appendFileSync(scenario.log, `${JSON.stringify({ t: Date.now(), pid: process.pid, ...entry })}\n`);
  };
  const out = Bun.stdout.writer();
  const send = async (message: unknown) => {
    const frame = encodeFrame(message);
    log({ out: frame.length - 4 > 2000 ? { large: frame.length - 4 } : message });
    out.write(frame);
    await out.flush();
  };
  log({ start: caller });
  const requests = [...(scenario.requests ?? [])];
  const next = async () => {
    const request = requests.shift();
    if (request === undefined) {
      if ((scenario.then ?? "bye") === "bye") await send({ signthis: "bye" });
      if (scenario.then === "exit") process.exit(0);
      return;
    }
    await send({ signthis: "request", request });
    if (scenario.exitAfterRequest) process.exit(0);
  };
  const reader = new FrameReader();
  for await (const chunk of Bun.stdin.stream()) {
    for (const message of reader.push(chunk)) {
      const m = message as { signthis?: string; response?: string };
      log({ in: m.signthis === "response" ? { signthis: "response", response: m.response } : m });
      if (m.signthis === "ready") {
        switch (scenario.onReady ?? "requests") {
          case "requests":
            await next();
            break;
          case "bye":
            await send({ signthis: "bye" });
            break;
          case "exit":
            process.exit(0);
          case "oversize":
            await send({ signthis: "request", request: "x".repeat(MAX_TO_PAGE) });
            break;
          case "silent":
            break;
        }
      } else if (m.signthis === "response") {
        await next();
      }
    }
  }
  log({ end: "stdin closed" });
}

if (import.meta.main) await main();
