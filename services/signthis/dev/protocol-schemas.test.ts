// SIGNTHIS-PROTOCOL-002 conformance, the page's side (spec 111 D16, spec 114): what this page
// accepts and what it answers, against the specification's JSON Schemas in
// docs/spec/SIGNTHIS-PROTOCOL-002/ (request.schema.json, answer.schema.json). They are
// SIGNTHIS-PROTOCOL-001's but for their names (checked below): -002 changes a rule, no message.
//
// - Every request the page accepts (prepare() returns) among SignThis's vectors and the
//   development samples validates against the request schema: the schema allows everything the
//   page signs.
// - Requests with an envelope or params fault are refused by both, the page and the schema.
// - Every answer the page's own createAnswer / getAnswer / errorAnswer build validates against
//   the answer schema, and so do the answers in the channel vectors.
//
// The schemas are checked with scripts/spec/json-schema.mjs, the one validator every side of the
// interface specifications uses. Nothing here touches the page's sources: the page's bytes (its H)
// are the same with or without this file.

import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createAnswer, errorAnswer, getAnswer, prepare, RequestError, ANSWER_CODES, type Prepared } from "../src/core/request.ts";
import { bytesToHex, hexToBytes, utf8Encode } from "../src/core/index.ts";
import { samples } from "./samples.ts";
import { assertSupported, validate } from "../../../scripts/spec/json-schema.mjs";

const ROOT = join(import.meta.dir, "..");
const SPEC = join(ROOT, "..", "..", "docs", "spec", "SIGNTHIS-PROTOCOL-002");
const SPEC_001 = join(ROOT, "..", "..", "docs", "spec", "SIGNTHIS-PROTOCOL-001");
const readJson = (path: string): unknown => JSON.parse(readFileSync(path, "utf8"));
const requestSchema = readJson(join(SPEC, "request.schema.json")) as Record<string, unknown>;
const answerSchema = readJson(join(SPEC, "answer.schema.json")) as Record<string, unknown>;

/** The latest release's H, as a page reports it in `signer.version`. */
const releases = readJson(join(ROOT, "releases.json")) as { releases: { H: string }[] };
const VERSION = `0x${releases.releases.at(-1)!.H}`;

type Json = Record<string, unknown>;

/** prepare() for a request object as its bytes; null when the page refuses it. */
function accepted(request: unknown, rpId: string): Prepared | null {
  try {
    return prepare(utf8Encode(JSON.stringify(request)), rpId);
  } catch (error) {
    if (error instanceof RequestError) return null;
    throw error;
  }
}

function expectValid(schema: Json, value: unknown, label: string): void {
  const errors = validate(schema, value);
  expect(errors, `${label}: ${errors.join("; ")}`).toEqual([]);
}

test("the schemas use only what the validator checks", () => {
  assertSupported(requestSchema);
  assertSupported(answerSchema);
});

describe("every request the page accepts is a request the schema allows", () => {
  test("the Vela vectors (vectors/vela) and the channel vector", () => {
    let seen = 0;
    for (const file of readdirSync(join(ROOT, "vectors", "vela"))) {
      const vector = readJson(join(ROOT, "vectors", "vela", file)) as { rpId: string; request: unknown };
      const request = typeof vector.request === "string" ? JSON.parse(vector.request) : vector.request;
      expect(accepted(request, vector.rpId), file).not.toBeNull();
      expectValid(requestSchema, request, file);
      seen++;
    }
    const channels = readJson(join(ROOT, "vectors", "channels.json")) as { request: string };
    const request = JSON.parse(channels.request);
    expect(accepted(request, request.rpId)).not.toBeNull();
    expectValid(requestSchema, request, "channels.json");
    expect(seen).toBeGreaterThan(0);
  });

  test("every recipe vector the page signs, as a get request", () => {
    let signed = 0;
    for (const file of ["recipes.json", "policy.json", "policy2.json", "accounts.json"]) {
      for (const vector of readJson(join(ROOT, "vectors", file)) as { name: string; recipe: unknown; expect?: string }[]) {
        if (vector.expect === undefined) continue;
        const request = { v: 1, id: `0x${"5a".repeat(16)}`, method: "get", params: { challenge: vector.recipe, expect: vector.expect } };
        if (accepted(request, "example.com") === null) continue;
        expectValid(requestSchema, request, `${file} ${vector.name}`);
        signed++;
      }
    }
    expect(signed).toBeGreaterThan(100);
  });

  test("the development samples, create and get", () => {
    let counter = 0;
    const random16 = () => {
      counter++;
      return Uint8Array.from({ length: 16 }, (_, i) => (counter * 31 + i) & 0xff);
    };
    const list = samples({ rpId: "example.com", credentials: ["0x0707c0ffee01"], random16 });
    let accepting = 0;
    for (const sample of list) {
      if (accepted(sample.request, "example.com") === null) continue;
      expectValid(requestSchema, sample.request, sample.key);
      accepting++;
    }
    expect(accepting).toBeGreaterThan(5);
    expect(list.some((s) => s.method === "create" && accepted(s.request, "example.com") !== null)).toBe(true);
  });
});

test("a request with an envelope or params fault is refused by the page and the schema alike", () => {
  const good: Json = {
    v: 1,
    id: `0x${"5a".repeat(16)}`,
    method: "get",
    rpId: "example.com",
    params: { challenge: { op: "text", text: "sign-in-0123456789" }, expect: bytesToHex(utf8Encode("sign-in-0123456789")) },
  };
  expect(accepted(good, "example.com")).not.toBeNull();
  expectValid(requestSchema, good, "good");
  const params = good.params as Json;
  const faults: Record<string, Json> = {
    "unknown member": { ...good, extra: true },
    "short id": { ...good, id: "0x5a5a" },
    "uppercase id": { ...good, id: `0x${"5A".repeat(16)}` },
    "unknown method": { ...good, method: "sign" },
    "no params": { v: 1, id: good.id, method: "get" },
    "unknown params member": { ...good, params: { ...params, extra: 1 } },
    "expect not hex": { ...good, params: { ...params, expect: "hello" } },
    "create without name": { ...good, method: "create" },
    "credentials empty": { ...good, params: { ...params, credentials: [] } },
    "a hint the page does not know": { ...good, params: { ...params, route: { hints: ["usb"] } } },
    "get with an attachment": { ...good, params: { ...params, route: { attachment: "platform" } } },
    "a call at the top": { ...good, params: { ...params, challenge: { op: "call", function: "f()", args: [] } } },
    "an unknown op": { ...good, params: { ...params, challenge: { op: "md5", data: "0x" } } },
  };
  for (const [name, request] of Object.entries(faults)) {
    expect(accepted(request, "example.com"), name).toBeNull();
    expect(validate(requestSchema, request).length, name).toBeGreaterThan(0);
  }
});

describe("every answer the page builds is an answer the schema allows", () => {
  const signer = { version: VERSION, rpId: "example.com" };
  const getRequest = { v: 1, id: `0x${"5a".repeat(16)}`, method: "get", params: { challenge: { op: "text", text: "sign-in-0123456789" }, expect: bytesToHex(utf8Encode("sign-in-0123456789")) } };
  const createRequest = { v: 1, id: `0x${"6b".repeat(16)}`, method: "create", params: { name: "Alice", challenge: { op: "text", text: "create-0123456789" }, expect: bytesToHex(utf8Encode("create-0123456789")) } };

  test("get: with and without a user handle and an attachment", () => {
    const p = accepted(getRequest, "example.com")!;
    for (const [userHandle, attachment] of [
      [hexToBytes("0x416c69636500"), "platform"],
      [null, null],
      [null, "cross-platform"],
    ] as const) {
      const answer = getAnswer(p, signer, {
        challenge: p.challenge,
        credentialId: hexToBytes("0x0707c0ffee01"),
        authenticatorData: hexToBytes(`0x${"a6".repeat(32)}0500000009`),
        clientDataJSON: utf8Encode('{"type":"webauthn.get","challenge":"x","origin":"https://example.com"}'),
        signature: hexToBytes("0x3044"),
        userHandle,
        attachment,
      });
      expectValid(answerSchema, answer, "get answer");
    }
  });

  test("create: with and without an exportable key", () => {
    const p = accepted(createRequest, "example.com")!;
    for (const publicKey of [hexToBytes(`0x3059${"00".repeat(89)}`), null]) {
      const answer = createAnswer(p, signer, {
        id: hexToBytes("0x0707c0ffee01"),
        alg: -7,
        publicKey,
        attestationObject: hexToBytes("0xa363666d74"),
        clientDataJSON: utf8Encode('{"type":"webauthn.create"}'),
        transports: ["internal", "hybrid"],
        attachment: "platform",
        discoverable: true,
      });
      expectValid(answerSchema, answer, "create answer");
    }
  });

  test("every error code, with and without an id the page could read", () => {
    for (const code of ANSWER_CODES) {
      expectValid(answerSchema, errorAnswer({ id: getRequest.id, requestHash: `0x${"ab".repeat(32)}` }, signer, code, "reason"), code);
      expectValid(answerSchema, errorAnswer({}, signer, code, "too_large"), `${code} unread`);
    }
  });

  test("the channel vector's answer", () => {
    const channels = readJson(join(ROOT, "vectors", "channels.json")) as { answer: string };
    expectValid(answerSchema, JSON.parse(channels.answer), "channels.json answer");
  });

  test("an answer with both a result and an error, or neither, is refused", () => {
    const p = accepted(getRequest, "example.com")!;
    const answer = errorAnswer(p, signer, "failed", "x") as Json;
    expect(validate(answerSchema, { ...answer, result: {} }).length).toBeGreaterThan(0);
    const { error: _error, ...neither } = answer;
    expect(validate(answerSchema, neither).length).toBeGreaterThan(0);
  });
});

describe("SIGNTHIS-PROTOCOL-002's schemas", () => {
  test("are SIGNTHIS-PROTOCOL-001's but for $id and title: the messages did not change", () => {
    for (const name of ["request.schema.json", "answer.schema.json"]) {
      const { $id: id2, title: title2, ...v2 } = readJson(join(SPEC, name)) as Json;
      const { $id: id1, title: title1, ...v1 } = readJson(join(SPEC_001, name)) as Json;
      expect(v2).toEqual(v1);
      expect([id1, id2]).toEqual([`urn:vela:spec:SIGNTHIS-PROTOCOL-001:${name.split(".")[0]}`, `urn:vela:spec:SIGNTHIS-PROTOCOL-002:${name.split(".")[0]}`]);
      expect(title2).not.toBe(title1);
    }
  });
});
