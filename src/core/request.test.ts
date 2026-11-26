import { describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { bytesToHex, hexToBytes } from "./bytes.ts";
import * as core from "./index.ts";
import { findDuplicateKey } from "./json-keys.ts";
import {
  createAnswer,
  type CreateResult,
  encodeAnswer,
  errorAnswer,
  getAnswer,
  type GetResult,
  MAX_REQUEST_BYTES,
  type Prepared,
  prepare,
  RequestError,
  type Signer,
  userId,
} from "./request.ts";

// ---- fixtures ----

const RP = "example.com";
const ID = "0x00112233445566778899aabbccddeeff";
const SIGNER: Signer = { version: "0x" + "ab".repeat(32), rpId: RP };

// SHA-256("abc"): a recipe whose challenge is known.
const RECIPE = { op: "sha256", data: "0x616263" };
const EXPECT = "0xba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";

const encoder = new TextEncoder();
const bytes = (text: string) => encoder.encode(text);
const json = (value: unknown) => bytes(JSON.stringify(value));
const sha256Hex = (data: Uint8Array) => "0x" + createHash("sha256").update(data).digest("hex");

function getRequest(params: Record<string, unknown> = {}, envelope: Record<string, unknown> = {}) {
  return { v: 1, id: ID, method: "get", params: { challenge: RECIPE, expect: EXPECT, ...params }, ...envelope };
}

function createRequest(params: Record<string, unknown> = {}, envelope: Record<string, unknown> = {}) {
  return { v: 1, id: ID, method: "create", params: { name: "Alice", challenge: RECIPE, expect: EXPECT, ...params }, ...envelope };
}

/** prepare() must throw a RequestError; returns it. */
function failure(input: Uint8Array | object, rpId = RP): RequestError {
  const data = input instanceof Uint8Array ? input : json(input);
  try {
    prepare(data, rpId);
  } catch (error) {
    expect(error).toBeInstanceOf(RequestError);
    return error as RequestError;
  }
  throw new Error("expected prepare() to throw");
}

function rejects(input: Uint8Array | object, code: string, reason: string, rpId = RP): RequestError {
  const error = failure(input, rpId);
  expect({ code: error.code, reason: error.reason }).toEqual({ code, reason });
  return error;
}

function accepts(input: Uint8Array | object, rpId = RP): Prepared {
  return prepare(input instanceof Uint8Array ? input : json(input), rpId);
}

// ---- size, UTF-8, JSON ----

describe("size", () => {
  test("exactly 256 KiB is accepted", () => {
    const base = JSON.stringify(getRequest());
    const data = bytes(base + " ".repeat(MAX_REQUEST_BYTES - base.length));
    expect(data.length).toBe(256 * 1024);
    expect(accepts(data).requestHash).toBe(sha256Hex(data));
  });

  test("one byte more is malformed, and is not hashed", () => {
    const base = JSON.stringify(getRequest());
    const error = rejects(bytes(base + " ".repeat(MAX_REQUEST_BYTES - base.length + 1)), "malformed", "too_large");
    expect(error.requestHash).toBeUndefined();
    expect(error.id).toBeUndefined();
  });
});

describe("UTF-8", () => {
  const withClaim = (claimBytes: number[]) => {
    const [head, tail] = JSON.stringify(getRequest({}, { claims: { note: "@" } })).split("@") as [string, string];
    return Uint8Array.from([...bytes(head), ...claimBytes, ...bytes(tail)]);
  };

  test("valid multi-byte sequences are accepted", () => {
    // "é€😀"
    const data = withClaim([0xc3, 0xa9, 0xe2, 0x82, 0xac, 0xf0, 0x9f, 0x98, 0x80]);
    expect(accepts(data).claims).toEqual([{ key: "note", display: "é€😀" }]);
  });

  for (const [name, sequence] of [
    ["a stray continuation byte", [0x80]],
    ["0xff", [0xff]],
    ["an overlong slash", [0xc0, 0xaf]],
    ["an encoded surrogate", [0xed, 0xa0, 0x80]],
    ["a code point above U+10FFFF", [0xf4, 0x90, 0x80, 0x80]],
    ["a truncated sequence", [0xe2, 0x82]],
  ] as const) {
    test(`${name} is malformed, with requestHash but no id`, () => {
      const data = withClaim([...sequence]);
      const error = rejects(data, "malformed", "bad_utf8");
      expect(error.requestHash).toBe(sha256Hex(data));
      expect(error.id).toBeUndefined();
    });
  }

  test("a byte order mark is not JSON", () => {
    rejects(Uint8Array.from([0xef, 0xbb, 0xbf, ...json(getRequest())]), "malformed", "bad_json");
  });
});

describe("JSON", () => {
  test("text that is not JSON is malformed", () => {
    rejects(bytes(""), "malformed", "bad_json");
    rejects(bytes("{"), "malformed", "bad_json");
    rejects(bytes(JSON.stringify(getRequest()) + "x"), "malformed", "bad_json");
  });

  test("JSON that is not an object is malformed", () => {
    for (const text of ["[]", "null", "1", '"x"', "true"]) {
      rejects(bytes(text), "malformed", "not_object");
    }
  });

  test("whitespace is allowed and changes requestHash", () => {
    const compact = json(getRequest());
    const spaced = bytes(JSON.stringify(getRequest(), null, 2));
    expect(accepts(compact).requestHash).toBe(sha256Hex(compact));
    expect(accepts(spaced).requestHash).toBe(sha256Hex(spaced));
    expect(sha256Hex(compact)).not.toBe(sha256Hex(spaced));
  });
});

describe("duplicate keys", () => {
  const text = JSON.stringify(getRequest());

  test("in the envelope, in params and deep in the recipe", () => {
    rejects(bytes(text.replace('{"v":1,', '{"v":1,"v":1,')), "malformed", "duplicate_key");
    rejects(bytes(text.replace('"params":{', '"params":{"expect":"0x00",')), "malformed", "duplicate_key");
    rejects(bytes(text.replace('"op":"sha256"', '"op":"sha256","op":"sha256"')), "malformed", "duplicate_key");
  });

  test("equal after unescaping", () => {
    rejects(bytes(text.replace('{"v":1,', '{"\\u0076":1,"v":1,')), "malformed", "duplicate_key");
  });

  test("errors carry requestHash but not id", () => {
    const data = bytes(text.replace('{"v":1,', '{"v":1,"v":1,'));
    const error = rejects(data, "malformed", "duplicate_key");
    expect(error.requestHash).toBe(sha256Hex(data));
    expect(error.id).toBeUndefined();
  });

  test("the scanner itself", () => {
    expect(findDuplicateKey('{"a":1,"b":{"a":2},"c":[{"a":3},{"a":4}]}')).toBeNull();
    expect(findDuplicateKey('{"a":["a","a"],"b":"a"}')).toBeNull();
    expect(findDuplicateKey('{"a":"\\"a\\\\","b":{"x":1,"y":{}},"c":[]}')).toBeNull();
    expect(findDuplicateKey('{"a":{"x":1},"a":2}')).toBe("a");
    expect(findDuplicateKey('[{"k":1},{"k":2,"k":3}]')).toBe("k");
    expect(findDuplicateKey('{"\\"":1,"\\u0022":2}')).toBe('"');
    expect(findDuplicateKey('{"a":[{}],"b":1,"a":0}')).toBe("a");
    expect(findDuplicateKey('"a"')).toBeNull();
  });
});

// ---- envelope ----

describe("envelope", () => {
  test("a minimal get request", () => {
    const p = accepts(getRequest());
    expect(p.id).toBe(ID);
    expect(p.method).toBe("get");
    expect(p.rpId).toBe(RP);
    expect(bytesToHex(p.challenge)).toBe(EXPECT);
    expect(p.view.challenge).toBe(EXPECT);
    expect(p.view.root.kind).toBe("step");
    expect(p.claims).toEqual([]);
    expect(p.route).toEqual({});
    expect("credentials" in p).toBe(false);
    for (const key of ["name", "nameDisplay", "algs", "exclude"]) {
      expect(key in p).toBe(false);
    }
  });

  test("id must be 0x and 32 lowercase hex digits", () => {
    for (const id of [
      "0x00112233445566778899AABBCCDDEEFF",
      "0x00112233445566778899aabbccddee",
      "0x00112233445566778899aabbccddeeff00",
      "00112233445566778899aabbccddeeff00",
      "0x00112233445566778899aabbccddeefg",
      1,
      null,
    ]) {
      const error = rejects(getRequest({}, { id }), "malformed", "bad_id");
      expect(error.id).toBeUndefined();
      expect(error.requestHash).toBeDefined();
    }
    const { id: _, ...noId } = getRequest();
    rejects(noId, "malformed", "missing_field");
  });

  test("an unknown field is malformed, and the error carries id", () => {
    const error = rejects(getRequest({}, { extra: 1 }), "malformed", "unknown_field");
    expect(error.id).toBe(ID);
    expect(error.message).toContain("extra");
  });

  test("missing required fields", () => {
    for (const field of ["v", "method", "params"]) {
      const request: Record<string, unknown> = getRequest();
      delete request[field];
      // The version is read first, on its own.
      rejects(request, "malformed", field === "v" ? "bad_version" : "missing_field");
    }
  });

  test("v must be the number 1", () => {
    accepts(bytes(JSON.stringify(getRequest()).replace('"v":1', '"v":1.0')));
    for (const v of [2, 0, -1, 1.5]) {
      rejects(getRequest({}, { v }), "unsupported", "unknown_version");
    }
    for (const v of ["1", null, true, [1]]) {
      rejects(getRequest({}, { v }), "malformed", "bad_version");
    }
  });

  test("method", () => {
    for (const method of ["sign", "GET", "", "create "]) {
      rejects(getRequest({}, { method }), "unsupported", "unknown_method");
    }
    for (const method of [1, null, ["get"]]) {
      rejects(getRequest({}, { method }), "malformed", "bad_method");
    }
  });

  test("params must be an object", () => {
    for (const params of [null, [], "x", 1]) {
      rejects({ v: 1, id: ID, method: "get", params }, "malformed", "bad_params");
    }
  });

  test("errors after the envelope carry id and requestHash", () => {
    const data = json(getRequest({ expect: "0x00" }));
    const error = rejects(data, "mismatch", "length_differs");
    expect(error.id).toBe(ID);
    expect(error.requestHash).toBe(sha256Hex(data));
  });
});

describe("rpId", () => {
  test("absent or equal is accepted; the page's rpId is reported", () => {
    expect(accepts(getRequest()).rpId).toBe(RP);
    expect(accepts(getRequest({}, { rpId: RP })).rpId).toBe(RP);
  });

  test("a different rpId is wrong_rp", () => {
    for (const rpId of ["other.com", "Example.com", "sub.example.com", ""]) {
      const error = rejects(getRequest({}, { rpId }), "wrong_rp", "rp_id_differs");
      expect(error.id).toBe(ID);
    }
  });

  test("no rpId configured is wrong_rp, with or without a request rpId", () => {
    rejects(getRequest(), "wrong_rp", "no_rp_id", "");
    rejects(getRequest({}, { rpId: "" }), "wrong_rp", "no_rp_id", "");
    rejects(getRequest({}, { rpId: RP }), "wrong_rp", "no_rp_id", "");
  });

  test("an rpId that is not a string is malformed", () => {
    rejects(getRequest({}, { rpId: 1 }), "malformed", "bad_rp_id");
    rejects(getRequest({}, { rpId: null }), "malformed", "bad_rp_id");
  });
});

// ---- check order ----

describe("check order", () => {
  test("version before the rest of the envelope", () => {
    rejects(getRequest({}, { v: 2, extra: 1 }), "unsupported", "unknown_version");
    rejects(getRequest({}, { v: 2, claims: [] }), "unsupported", "unknown_version");
    rejects(getRequest({}, { extra: 1 }), "malformed", "unknown_field");
  });

  test("a name with a NUL, and an over-long credential id, are malformed", () => {
    rejects(createRequest({ name: "a\u0000b" }), "malformed", "bad_name");
    const id = (bytes: number) => "0x" + "ab".repeat(bytes);
    rejects(getRequest({ credentials: [{ id: id(1024) }] }), "malformed", "bad_credential_id");
    expect(() => prepare(json(getRequest({ credentials: [{ id: id(1023) }] })), RP)).not.toThrow();
  });

  test("version before method and rpId", () => {
    rejects(getRequest({}, { v: 2, method: "sign", rpId: "other.com" }), "unsupported", "unknown_version");
  });

  test("method before rpId and params", () => {
    rejects(getRequest({ extra: 1 }, { method: "sign", rpId: "other.com" }), "unsupported", "unknown_method");
  });

  test("rpId before params", () => {
    rejects(getRequest({ extra: 1 }, { rpId: "other.com" }), "wrong_rp", "rp_id_differs");
    rejects(getRequest({ expect: "bad" }, { rpId: "other.com" }), "wrong_rp", "rp_id_differs");
  });

  test("rpId before the recipe and before expect", () => {
    rejects(getRequest({ challenge: { op: "nope" } }, { rpId: "other.com" }), "wrong_rp", "rp_id_differs");
    rejects(getRequest({ expect: "0x00" }, { rpId: "other.com" }), "wrong_rp", "rp_id_differs");
    rejects(getRequest({ expect: "0x00" }), "wrong_rp", "no_rp_id", "");
  });

  test("params shape before the recipe", () => {
    rejects(getRequest({ challenge: { op: "nope" }, expect: "0xZZ" }), "malformed", "bad_expect");
    rejects(getRequest({ challenge: { op: "nope" }, extra: 1 }), "malformed", "unknown_field");
  });

  test("recipe before expect", () => {
    rejects(getRequest({ challenge: { op: "nope" }, expect: "0x00" }), "unsupported", "unknown_op");
  });
});

// ---- params ----

describe("recipe errors keep their code and reason", () => {
  test("malformed", () => {
    rejects(getRequest({ challenge: { op: "sha256", data: "0xABCD" } }), "malformed", "bad_hex");
    rejects(getRequest({ challenge: "0x00" }), "malformed", "not_a_step");
  });

  test("unsupported", () => {
    const error = rejects(getRequest({ challenge: { op: "nope" } }), "unsupported", "unknown_op");
    expect(error.id).toBe(ID);
    expect(error.requestHash).toBeDefined();
  });

  test("refused", () => {
    rejects(getRequest({ challenge: { op: "keccak256", data: "0x1901" } }), "refused", "hash_of_signed_message");
  });
});

describe("expect", () => {
  test("must be lowercase hex, at least one byte", () => {
    for (const expectValue of ["0x", "0xBA7816BF", "ba7816bf", "0xba7", 1, null]) {
      rejects(getRequest({ expect: expectValue }), "malformed", "bad_expect");
    }
    const { expect: _, ...params } = getRequest().params;
    rejects({ ...getRequest(), params }, "malformed", "missing_field");
  });

  test("a different length is mismatch length_differs", () => {
    rejects(getRequest({ expect: "0x00" }), "mismatch", "length_differs");
    rejects(getRequest({ expect: EXPECT + "00" }), "mismatch", "length_differs");
  });

  test("the same length with other bytes is mismatch bytes_differ, and the built challenge is not disclosed", () => {
    const wrong = "0x" + "00".repeat(32);
    const error = rejects(getRequest({ expect: wrong }), "mismatch", "bytes_differ");
    expect(error.reason).not.toContain(EXPECT.slice(2));
    expect(error.message).not.toContain(EXPECT.slice(2));
  });
});

describe("get params", () => {
  test("create-only fields are unknown", () => {
    for (const field of ["name", "algs", "exclude"]) {
      rejects(getRequest({ [field]: field === "name" ? "Alice" : [] }), "malformed", "unknown_field");
    }
    rejects(getRequest({ extra: 1 }), "malformed", "unknown_field");
    const { challenge: _, ...params } = getRequest().params;
    rejects({ ...getRequest(), params }, "malformed", "missing_field");
  });

  test("credentials: 1 to 16 entries of {id, transports?}", () => {
    const one = { id: "0x0102" };
    expect(accepts(getRequest({ credentials: [one] })).credentials).toEqual([{ id: "0x0102" }]);
    const sixteen = Array.from({ length: 16 }, (_, i) => ({ id: bytesToHex(Uint8Array.of(i + 1)), transports: ["internal", "hybrid"] }));
    expect(accepts(getRequest({ credentials: sixteen })).credentials).toEqual(sixteen);
    expect(accepts(getRequest({ credentials: [{ id: "0x01", transports: [] }] })).credentials).toEqual([{ id: "0x01", transports: [] }]);
    // Transports are open-ended strings in WebAuthn.
    expect(accepts(getRequest({ credentials: [{ id: "0x01", transports: ["future"] }] })).credentials![0]!.transports).toEqual(["future"]);

    rejects(getRequest({ credentials: [] }), "malformed", "bad_credentials");
    rejects(getRequest({ credentials: [...sixteen, one] }), "malformed", "bad_credentials");
    rejects(getRequest({ credentials: one }), "malformed", "bad_credentials");
    rejects(getRequest({ credentials: ["0x01"] }), "malformed", "bad_credential");
    rejects(getRequest({ credentials: [{ id: "0x01", type: "public-key" }] }), "malformed", "unknown_field");
    rejects(getRequest({ credentials: [{ transports: [] }] }), "malformed", "missing_field");
    for (const id of ["0x", "0xAB", "0x1", "ab", 1]) {
      rejects(getRequest({ credentials: [{ id }] }), "malformed", "bad_credential_id");
    }
    for (const transports of ["internal", [1], [null], {}]) {
      rejects(getRequest({ credentials: [{ id: "0x01", transports }] }), "malformed", "bad_transports");
    }
  });

  test("route: hints only, no attachment", () => {
    expect(accepts(getRequest({ route: {} })).route).toEqual({});
    const hints = ["client-device", "hybrid", "security-key", "airkeys"];
    expect(accepts(getRequest({ route: { hints } })).route).toEqual({ hints });
    expect(accepts(getRequest({ route: { hints: [] } })).route).toEqual({ hints: [] });
    rejects(getRequest({ route: { attachment: "platform" } }), "malformed", "unknown_field");
    rejects(getRequest({ route: { hints: ["usb"] } }), "malformed", "bad_hints");
    rejects(getRequest({ route: { hints: "hybrid" } }), "malformed", "bad_hints");
    rejects(getRequest({ route: { other: 1 } }), "malformed", "unknown_field");
    rejects(getRequest({ route: [] }), "malformed", "bad_route");
    rejects(getRequest({ route: null }), "malformed", "bad_route");
  });
});

describe("create params", () => {
  test("a minimal create request has the defaults", () => {
    const p = accepts(createRequest());
    expect(p.method).toBe("create");
    expect(p.name).toBe("Alice");
    expect(p.nameDisplay).toBe("Alice");
    expect(p.algs).toEqual([-7]);
    expect(p.exclude).toEqual([]);
    expect(p.route).toEqual({});
    expect("credentials" in p).toBe(false);
  });

  test("get-only fields are unknown", () => {
    rejects(createRequest({ credentials: [{ id: "0x01" }] }), "malformed", "unknown_field");
    const { name: _, ...params } = createRequest().params;
    rejects({ ...createRequest(), params }, "malformed", "missing_field");
  });

  test("name: a string of 1 to 64 UTF-8 bytes", () => {
    expect(accepts(createRequest({ name: "a" })).name).toBe("a");
    expect(accepts(createRequest({ name: "a".repeat(64) })).name).toBe("a".repeat(64));
    // 21 × "€" (3 bytes) + "a" = 64 bytes, 22 characters.
    expect(accepts(createRequest({ name: "€".repeat(21) + "a" })).name).toBe("€".repeat(21) + "a");
    rejects(createRequest({ name: "" }), "malformed", "bad_name_length");
    rejects(createRequest({ name: "a".repeat(65) }), "malformed", "bad_name_length");
    rejects(createRequest({ name: "€".repeat(21) + "ab" }), "malformed", "bad_name_length");
    rejects(createRequest({ name: 1 }), "malformed", "bad_name");
    rejects(createRequest({ name: null }), "malformed", "bad_name");
  });

  test("name with a lone surrogate escape is malformed", () => {
    const text = JSON.stringify(createRequest({ name: "@" })).replace("@", "\\ud800");
    rejects(bytes(text), "malformed", "lone_surrogate");
  });

  test("nameDisplay shows invisible characters as code points; name stays raw", () => {
    const p = accepts(createRequest({ name: "Ali‮ce\n" }));
    expect(p.name).toBe("Ali‮ce\n");
    expect(p.nameDisplay).toBe("Ali[U+202E]ce[U+000A]");
  });

  test("algs: 1 to 16 distinct integers", () => {
    expect(accepts(createRequest({ algs: [-8, -7, -257] })).algs).toEqual([-8, -7, -257]);
    const sixteen = Array.from({ length: 16 }, (_, i) => -i - 1);
    expect(accepts(createRequest({ algs: sixteen })).algs).toEqual(sixteen);
    expect(accepts(createRequest({ algs: [-(2 ** 31), 2 ** 31 - 1] })).algs).toEqual([-(2 ** 31), 2 ** 31 - 1]);

    rejects(createRequest({ algs: [] }), "malformed", "bad_algs");
    rejects(createRequest({ algs: [...sixteen, -100] }), "malformed", "bad_algs");
    rejects(createRequest({ algs: -7 }), "malformed", "bad_algs");
    for (const alg of [1.5, "-7", null, 2 ** 31, -(2 ** 31) - 1, 1e300]) {
      rejects(createRequest({ algs: [-7, alg] }), "malformed", "bad_alg");
    }
    rejects(createRequest({ algs: [-7, -257, -7] }), "malformed", "duplicate_alg");
  });

  test("exclude: up to 64 hex credential ids", () => {
    expect(accepts(createRequest({ exclude: [] })).exclude).toEqual([]);
    const sixtyFour = Array.from({ length: 64 }, (_, i) => bytesToHex(Uint8Array.of(i, 0xff)));
    expect(accepts(createRequest({ exclude: sixtyFour })).exclude).toEqual(sixtyFour);
    rejects(createRequest({ exclude: [...sixtyFour, "0x01"] }), "malformed", "bad_exclude");
    rejects(createRequest({ exclude: "0x01" }), "malformed", "bad_exclude");
    for (const id of ["0x", "0xAB", "0x1", 1, { id: "0x01" }]) {
      rejects(createRequest({ exclude: [id] }), "malformed", "bad_credential_id");
    }
  });

  test("route: hints and attachment", () => {
    for (const attachment of ["platform", "cross-platform"]) {
      expect(accepts(createRequest({ route: { attachment } })).route).toEqual({ attachment });
    }
    expect(accepts(createRequest({ route: { hints: ["hybrid"], attachment: "platform" } })).route).toEqual({
      hints: ["hybrid"],
      attachment: "platform",
    });
    for (const attachment of ["Platform", "usb", null, 1]) {
      rejects(createRequest({ route: { attachment } }), "malformed", "bad_attachment");
    }
    rejects(createRequest({ route: { hints: ["platform"] } }), "malformed", "bad_hints");
    rejects(createRequest({ route: { other: 1 } }), "malformed", "unknown_field");
  });

  test("create goes through the same recipe and expect checks", () => {
    rejects(createRequest({ expect: "0x00" }), "mismatch", "length_differs");
    rejects(createRequest({ challenge: { op: "nope" } }), "unsupported", "unknown_op");
    rejects(createRequest({ extra: 1 }, { rpId: "other.com" }), "wrong_rp", "rp_id_differs");
  });
});

describe("claims", () => {
  test("flattened for display", () => {
    const claims = { requester: "Example Wallet", n: 12, ok: true, none: null, list: [1, "a"], obj: { b: 1, a: [2] }, empty: "" };
    expect(accepts(getRequest({}, { claims })).claims).toEqual([
      { key: "requester", display: "Example Wallet" },
      { key: "n", display: "12" },
      { key: "ok", display: "true" },
      { key: "none", display: "null" },
      { key: "list", display: '[1,"a"]' },
      { key: "obj", display: '{"b":1,"a":[2]}' },
      { key: "empty", display: "" },
    ]);
  });

  test("invisible characters as code points, in keys and values", () => {
    const claims = { "re​quester": "Exa‮mple\nWallet", nested: { k: "x‮y" } };
    expect(accepts(getRequest({}, { claims })).claims).toEqual([
      { key: "re[U+200B]quester", display: "Exa[U+202E]mple\nWallet" },
      { key: "nested", display: '{"k":"x[U+202E]y"}' },
    ]);
  });

  test("at most 32 keys", () => {
    const claims = (n: number) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`k${i}`, i]));
    expect(accepts(getRequest({}, { claims: {} })).claims).toEqual([]);
    expect(accepts(getRequest({}, { claims: claims(32) })).claims.length).toBe(32);
    rejects(getRequest({}, { claims: claims(33) }), "malformed", "too_many_claims");
  });

  test("claims must be an object", () => {
    for (const claims of [[], "x", null, 1]) {
      rejects(getRequest({}, { claims }), "malformed", "bad_claims");
    }
  });
});

// ---- RequestError ----

test("RequestError is an Error with code, reason and the readable ref", () => {
  const error = new RequestError("wrong_rp", "no_rp_id", { id: ID });
  expect(error).toBeInstanceOf(Error);
  expect(error.name).toBe("RequestError");
  expect(error.message).toBe("wrong_rp: no_rp_id");
  expect(error.id).toBe(ID);
  expect("requestHash" in error).toBe(false);
});

// ---- answers ----

const fill = (length: number, value: number) => new Uint8Array(length).fill(value);

function createResult(overrides: Partial<CreateResult> = {}): CreateResult {
  return {
    id: fill(16, 0x11),
    alg: -7,
    publicKey: fill(91, 0x22),
    attestationObject: fill(4, 0x33),
    clientDataJSON: bytes('{"type":"webauthn.create"}'),
    transports: ["internal", "hybrid"],
    attachment: "platform",
    discoverable: true,
    ...overrides,
  };
}

function getResult(challenge: Uint8Array, overrides: Partial<GetResult> = {}): GetResult {
  return {
    challenge,
    credentialId: fill(16, 0x11),
    authenticatorData: fill(37, 0x44),
    clientDataJSON: bytes('{"type":"webauthn.get"}'),
    signature: fill(70, 0x55),
    userHandle: fill(8, 0x66),
    attachment: "cross-platform",
    ...overrides,
  };
}

describe("answers", () => {
  test("createAnswer: exact shape and key order of SPEC §6", () => {
    const p = accepts(createRequest());
    const answer = createAnswer(p, SIGNER, createResult());
    const expected = {
      v: 1,
      id: ID,
      requestHash: p.requestHash,
      signer: { version: SIGNER.version, rpId: RP },
      result: {
        credential: {
          id: "0x" + "11".repeat(16),
          alg: -7,
          publicKey: "0x" + "22".repeat(91),
          attestationObject: "0x33333333",
          clientDataJSON: bytesToHex(bytes('{"type":"webauthn.create"}')),
          transports: ["internal", "hybrid"],
          attachment: "platform",
          discoverable: true,
        },
      },
    };
    expect(answer).toEqual(expected);
    expect(JSON.stringify(answer)).toBe(JSON.stringify(expected));
  });

  test("createAnswer: absent publicKey, attachment and discoverable are null", () => {
    const p = accepts(createRequest());
    const answer = createAnswer(p, SIGNER, createResult({ publicKey: null, attachment: null, discoverable: null })) as any;
    expect(answer.result.credential.publicKey).toBeNull();
    expect(answer.result.credential.attachment).toBeNull();
    expect(answer.result.credential.discoverable).toBeNull();
    const unknown = createAnswer(p, SIGNER, createResult({ attachment: "usb" })) as any;
    expect(unknown.result.credential.attachment).toBeNull();
    expect(createAnswer(p, SIGNER, createResult({ attachment: "cross-platform" }))).toMatchObject({
      result: { credential: { attachment: "cross-platform" } },
    });
  });

  test("createAnswer copies transports", () => {
    const transports = ["internal"];
    const answer = createAnswer(accepts(createRequest()), SIGNER, createResult({ transports })) as any;
    transports.push("usb");
    expect(answer.result.credential.transports).toEqual(["internal"]);
  });

  test("getAnswer: exact shape and key order of SPEC §6", () => {
    const p = accepts(getRequest());
    const answer = getAnswer(p, SIGNER, getResult(p.challenge));
    const expected = {
      v: 1,
      id: ID,
      requestHash: p.requestHash,
      signer: { version: SIGNER.version, rpId: RP },
      result: {
        challenge: EXPECT,
        assertion: {
          credentialId: "0x" + "11".repeat(16),
          authenticatorData: "0x" + "44".repeat(37),
          clientDataJSON: bytesToHex(bytes('{"type":"webauthn.get"}')),
          signature: "0x" + "55".repeat(70),
          userHandle: "0x" + "66".repeat(8),
          attachment: "cross-platform",
        },
      },
    };
    expect(answer).toEqual(expected);
    expect(JSON.stringify(answer)).toBe(JSON.stringify(expected));
  });

  test("getAnswer: absent userHandle and attachment are null", () => {
    const p = accepts(getRequest());
    const answer = getAnswer(p, SIGNER, getResult(p.challenge, { userHandle: null, attachment: null })) as any;
    expect(answer.result.assertion.userHandle).toBeNull();
    expect(answer.result.assertion.attachment).toBeNull();
    expect((getAnswer(p, SIGNER, getResult(p.challenge, { attachment: "hybrid" })) as any).result.assertion.attachment).toBeNull();
  });

  test("answers refuse the wrong method or a challenge other than the prepared one", () => {
    const get = accepts(getRequest());
    const create = accepts(createRequest());
    expect(() => createAnswer(get, SIGNER, createResult())).toThrow(TypeError);
    expect(() => getAnswer(create, SIGNER, getResult(create.challenge))).toThrow(TypeError);
    const other = get.challenge.slice();
    other[0]! ^= 1;
    expect(() => getAnswer(get, SIGNER, getResult(other))).toThrow();
  });

  test("errorAnswer with id and requestHash", () => {
    const ref = { id: ID, requestHash: "0x" + "cd".repeat(32) };
    const answer = errorAnswer(ref, SIGNER, "user_rejected", "timeout");
    const expected = {
      v: 1,
      id: ID,
      requestHash: ref.requestHash,
      signer: { version: SIGNER.version, rpId: RP },
      error: { code: "user_rejected", reason: "timeout" },
    };
    expect(answer).toEqual(expected);
    expect(JSON.stringify(answer)).toBe(JSON.stringify(expected));
  });

  test("errorAnswer from a RequestError, with what could be read", () => {
    const noId = failure(bytes("{"));
    expect(errorAnswer(noId, SIGNER, noId.code, noId.reason)).toEqual({
      v: 1,
      id: null,
      requestHash: sha256Hex(bytes("{")),
      signer: SIGNER,
      error: { code: "malformed", reason: "bad_json" },
    });
    const tooLarge = failure(new Uint8Array(MAX_REQUEST_BYTES + 1));
    expect(errorAnswer(tooLarge, SIGNER, tooLarge.code, tooLarge.reason)).toEqual({
      v: 1,
      id: null,
      requestHash: null,
      signer: SIGNER,
      error: { code: "malformed", reason: "too_large" },
    });
    const wrongRp = failure(getRequest({}, { rpId: "other.com" }));
    expect(errorAnswer(wrongRp, SIGNER, wrongRp.code, wrongRp.reason)).toMatchObject({ id: ID, error: { code: "wrong_rp" } });
  });

  test("errorAnswer accepts every code of SPEC §6 and nothing else", () => {
    for (const code of ["user_rejected", "mismatch", "refused", "malformed", "unsupported", "wrong_rp", "not_discoverable", "failed"]) {
      expect((errorAnswer({}, SIGNER, code, "") as any).error.code).toBe(code);
    }
    expect(() => errorAnswer({}, SIGNER, "oops", "")).toThrow(TypeError);
  });

  test("encodeAnswer is the UTF-8 of JSON.stringify", () => {
    const answer = errorAnswer({ id: ID }, SIGNER, "failed", "Échec — NotAllowedError 😀");
    expect(encodeAnswer(answer)).toEqual(bytes(JSON.stringify(answer)));
    // A lone surrogate is escaped by JSON.stringify, so it still encodes.
    const lone = errorAnswer({}, SIGNER, "failed", "\ud800");
    expect(new TextDecoder().decode(encodeAnswer(lone))).toContain("\\ud800");
  });
});

// ---- user.id ----

describe("userId", () => {
  const random = Uint8Array.from({ length: 16 }, (_, i) => 0xf0 + i);
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

  function parts(id: Uint8Array): { name: string; uuid: string } {
    const zero = id.indexOf(0);
    const decoder = new TextDecoder();
    return { name: decoder.decode(id.slice(0, zero)), uuid: decoder.decode(id.slice(zero + 1)) };
  }

  test("name ‖ 0x00 ‖ uuid-v4 string", () => {
    const id = userId("Alice", random);
    expect(id.length).toBe(5 + 1 + 36);
    const { name, uuid } = parts(id);
    expect(name).toBe("Alice");
    expect(uuid).toMatch(UUID);
    // Version and variant bits set, every other bit from random16.
    expect(uuid).toBe("f0f1f2f3-f4f5-46f7-b8f9-fafbfcfdfeff");
  });

  test("63 and 64 bytes are kept; 65 bytes become the 16 random bytes", () => {
    expect(userId("a".repeat(26), random).length).toBe(63);
    expect(parts(userId("a".repeat(26), random)).name).toBe("a".repeat(26));
    expect(userId("a".repeat(27), random).length).toBe(64);
    expect(parts(userId("a".repeat(27), random)).name).toBe("a".repeat(27));
    expect(userId("a".repeat(28), random)).toEqual(random);
  });

  test("the limit counts UTF-8 bytes", () => {
    // 9 × "€" = 27 bytes → 64; 9 × "€" + "a" = 28 bytes → fallback.
    expect(userId("€".repeat(9), random).length).toBe(64);
    expect(userId("€".repeat(9) + "a", random)).toEqual(random);
  });

  test("the fallback is a copy", () => {
    const input = random.slice();
    const id = userId("a".repeat(64), input);
    input[0] = 0;
    expect(id[0]).toBe(0xf0);
  });

  test("needs exactly 16 random bytes", () => {
    expect(() => userId("Alice", new Uint8Array(15))).toThrow(RangeError);
    expect(() => userId("Alice", new Uint8Array(17))).toThrow(RangeError);
  });
});

// ---- exports ----

test("index.ts exports the request and answer API", () => {
  for (const name of ["prepare", "RequestError", "createAnswer", "getAnswer", "errorAnswer", "encodeAnswer", "userId"]) {
    expect(typeof (core as Record<string, unknown>)[name]).toBe("function");
  }
});

// ---- end to end ----

describe("end to end with a vela vector", () => {
  const vectors = JSON.parse(readFileSync(join(import.meta.dir, "..", "..", "vectors", "recipes.json"), "utf8")) as {
    name: string;
    recipe: unknown;
    expect?: string;
  }[];
  const vector = vectors.find((v) => v.name.startsWith("vela/") && v.expect !== undefined)!;
  const request = (expectHex: string) => ({
    v: 1,
    id: "0x" + "5a".repeat(16),
    method: "get",
    rpId: RP,
    params: {
      credentials: [{ id: "0x" + "c0".repeat(32), transports: ["internal", "hybrid"] }],
      route: { hints: ["client-device"] },
      challenge: vector.recipe,
      expect: expectHex,
    },
    claims: { requester: "Vela Wallet", purpose: "Send 25 USDC" },
  });

  test("prepares and answers", () => {
    expect(vector).toBeDefined();
    const data = json(request(vector.expect!));
    const p = prepare(data, RP);
    expect(bytesToHex(p.challenge)).toBe(vector.expect!);
    expect(p.view.challenge).toBe(vector.expect!);
    expect(p.requestHash).toBe(sha256Hex(data));
    expect(p.credentials).toEqual([{ id: "0x" + "c0".repeat(32), transports: ["internal", "hybrid"] }]);
    expect(p.route).toEqual({ hints: ["client-device"] });
    expect(p.claims).toEqual([
      { key: "requester", display: "Vela Wallet" },
      { key: "purpose", display: "Send 25 USDC" },
    ]);

    const answer = getAnswer(p, SIGNER, getResult(p.challenge)) as any;
    expect(answer.result.challenge).toBe(vector.expect!);
    expect(answer.requestHash).toBe(sha256Hex(data));
  });

  test("one flipped hex digit of expect is mismatch", () => {
    const original = vector.expect!;
    const last = original.at(-1)!;
    const flipped = original.slice(0, -1) + (last === "0" ? "1" : "0");
    expect(hexToBytes(flipped).length).toBe(hexToBytes(original).length);
    rejects(request(flipped), "mismatch", "bytes_differ");
  });
});
