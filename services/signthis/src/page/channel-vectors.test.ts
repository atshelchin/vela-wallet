// The page against vectors/channels.json (CHANNELS.md): what a requester produces and reads.

import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import vectors from "../../vectors/channels.json" with { type: "json" };
import { sha256, bytesToHex, utf8Encode } from "../core/index.ts";
import { ANSWER_FILE, MAX_FILMED_BYTES, REQUEST_FILE } from "./channel-camera.ts";
import { answerText, readAnswerText, readPastedRequest, requestText } from "./channel-paste.ts";
import { nativeHost, MAX_HOST_MESSAGE_BYTES } from "./channel-native.ts";
import { parseFragment } from "./fragment.ts";

describe("vectors/channels.json", () => {
  test("fragments", () => {
    for (const v of vectors.fragments) expect(parseFragment(v.fragment)).toEqual(v.parsed as ReturnType<typeof parseFragment>);
  });

  test("paste: the request's text, every case, the answer's text read back", () => {
    expect(requestText(utf8Encode(vectors.request))).toBe(vectors.paste.requestText);
    expect(answerText(utf8Encode(vectors.answer))).toBe(vectors.paste.answerText);
    expect(new TextDecoder().decode(readAnswerText(vectors.paste.answerText)!)).toBe(vectors.answer);
    for (const c of vectors.paste.cases) {
      const read = readPastedRequest(c.text);
      const got = read.kind === "not-request" ? "not_a_request" : "bytes" in read.request ? { request: new TextDecoder().decode(read.request.bytes) } : { error: read.request.error };
      expect(`${c.name}: ${JSON.stringify(got)}`).toBe(`${c.name}: ${JSON.stringify(c.result)}`);
    }
  });

  test("the answer is bound to the request by id and requestHash, on every channel", () => {
    const answer = JSON.parse(vectors.answer);
    const request = JSON.parse(vectors.request);
    expect(answer.id).toBe(request.id);
    expect(answer.requestHash).toBe(bytesToHex(sha256(utf8Encode(vectors.request))));
  });

  test("camera and native constants", () => {
    expect(vectors.camera).toEqual({ requestFile: REQUEST_FILE, answerFile: ANSWER_FILE, maxBytes: MAX_FILMED_BYTES, requestFileContent: vectors.request });
    expect(vectors.native.host).toBe(nativeHost("example"));
    expect(vectors.native.maxHostMessageBytes).toBe(MAX_HOST_MESSAGE_BYTES);
    expect(parseFragment(new URL(vectors.native.open).hash)).toEqual({ kind: "native", app: "example" });
  });

  test("the worked examples of EXAMPLES.md and EXAMPLES.zh.md are these vectors", () => {
    for (const doc of ["EXAMPLES.md", "EXAMPLES.zh.md"]) {
      const text = readFileSync(join(import.meta.dir, "..", "..", doc), "utf8");
      for (const part of [vectors.request, vectors.answer, vectors.paste.requestText, vectors.paste.answerText]) expect(`${doc} ${text.includes(part)}`).toBe(`${doc} true`);
      for (const frame of vectors.native.frames) expect(`${doc} ${text.includes(frame.hex.slice(0, 8).replace(/(..)(?!$)/g, "$1 "))}`).toBe(`${doc} true`);
    }
  });
});
