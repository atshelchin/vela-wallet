import { describe, expect, test } from "bun:test";
import { base64Encode, base64urlDecode, base64urlEncode } from "./base64url.ts";
import { IDLE_MS, PostSession, readMessage, requestBytes, type PostEnv } from "./channel-post.ts";
import { readUrlRequest, urlIncoming } from "./channel-url.ts";
import { parseFragment, returnUrl } from "./fragment.ts";
import { inflateRaw } from "./inflate.ts";
import type { Incoming } from "./channel.ts";
import { ANSWER_FILE, cameraIncoming, isRequestFile, MAX_FILMED_BYTES, REQUEST_FILE, SCAN_TIMEOUT_MS } from "./channel-camera.ts";
import { ANSWER_BEGIN, ANSWER_END, answerText, LINE_CHARS, MAX_PASTE_CHARS, pasteIncoming, readAnswerText, readPastedRequest, REQUEST_BEGIN, REQUEST_END, requestText } from "./channel-paste.ts";
import { disconnectReason, MAX_HOST_MESSAGE_BYTES, nativeHost, type NativeEnv, NativeSession, type PortLike } from "./channel-native.ts";
import { MAX_REQUEST_BYTES } from "../core/index.ts";

const bytes = (...values: number[]) => Uint8Array.from(values);
const text = (s: string) => new TextEncoder().encode(s);

describe("base64url", () => {
  test("RFC 4648 test vectors, unpadded", () => {
    const cases: [string, string][] = [
      ["", ""],
      ["f", "Zg"],
      ["fo", "Zm8"],
      ["foo", "Zm9v"],
      ["foob", "Zm9vYg"],
      ["fooba", "Zm9vYmE"],
      ["foobar", "Zm9vYmFy"],
    ];
    for (const [plain, encoded] of cases) {
      expect(base64urlEncode(text(plain))).toBe(encoded);
      expect(base64urlDecode(encoded)).toEqual(text(plain));
    }
  });

  test("uses - and _ and round-trips every byte", () => {
    expect(base64urlEncode(bytes(0xfb, 0xff, 0xbf))).toBe("-_-_");
    const all = Uint8Array.from({ length: 256 }, (_, i) => i);
    for (let n = 0; n <= 256; n += 17) {
      expect(base64urlDecode(base64urlEncode(all.slice(0, n)))).toEqual(all.slice(0, n));
    }
  });

  test("rejects padding, standard alphabet, bad lengths and non-zero trailing bits", () => {
    for (const bad of ["Zg==", "Zm8=", "+/+/", "Z", "Zm9vY", "Zh", "Zm9", "Zm 9v", "Zm9v\n"]) {
      expect(base64urlDecode(bad)).toBeNull();
    }
    // "Zh" and "Zg" would both decode to "f" if trailing bits were ignored.
    expect(base64urlDecode("Zg")).toEqual(text("f"));
  });

  test("standard base64 with padding, as SRI writes it", () => {
    expect(base64Encode(text("fo"))).toBe("Zm8=");
    expect(base64Encode(bytes(0xfb, 0xff))).toBe("+/8=");
    expect(base64Encode(new Uint8Array(32))).toBe("AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=");
  });
});

describe("fragment", () => {
  test("no fragment: no request", () => {
    expect(parseFragment("")).toEqual({ kind: "none" });
    expect(parseFragment("#")).toEqual({ kind: "none" });
  });

  test("postMessage channel", () => {
    expect(parseFragment("#ch=post")).toEqual({ kind: "post" });
    expect(parseFragment("#ch=lumen").kind).toBe("bad");
    expect(parseFragment("#ch=post&r=abc").kind).toBe("bad");
  });

  test("native messaging: ch=native and a, nothing else (CHANNELS.md §5)", () => {
    expect(parseFragment("#ch=native&a=example")).toEqual({ kind: "native", app: "example" });
    expect(parseFragment("#a=zz9&ch=native")).toEqual({ kind: "native", app: "zz9" });
    expect(parseFragment(`#ch=native&a=${"x".repeat(32)}`).kind).toBe("native");
    // No tag, or one that is not [a-z0-9]{1,32}: there is no host to answer.
    expect(parseFragment("#ch=native")).toEqual({ kind: "bad", reason: "bad_fragment", returnTo: null });
    for (const app of ["Vela", "a-b", "", "x".repeat(33), "a.b", "%41"]) {
      expect(parseFragment(`#ch=native&a=${app}`)).toEqual({ kind: "bad", reason: "bad_app", returnTo: null });
    }
    // Any other key, or one repeated.
    expect(parseFragment("#ch=native&a=example&r=abc")).toEqual({ kind: "bad", reason: "bad_fragment", returnTo: null });
    expect(parseFragment("#ch=native&a=example&z=1").kind).toBe("bad");
    expect(parseFragment("#ch=native&a=example&a=other").kind).toBe("bad");
    expect(parseFragment("#ch=native&ch=native&a=example").kind).toBe("bad");
    expect(parseFragment("#ch=Native&a=example").kind).toBe("bad");
  });

  test("URL channel with and without z and a", () => {
    expect(parseFragment("#r=eyJ2IjoxfQ")).toEqual({ kind: "url", payload: "eyJ2IjoxfQ", compressed: false, app: null });
    expect(parseFragment("r=abc&z=1&a=vela")).toEqual({ kind: "url", payload: "abc", compressed: true, app: "vela" });
    expect(parseFragment("#a=x1&r=abc")).toEqual({ kind: "url", payload: "abc", compressed: false, app: "x1" });
  });

  test("an unreadable app tag leaves no return address", () => {
    for (const app of ["Vela", "a-b", "", "x".repeat(33), "%41"]) {
      expect(parseFragment(`#r=abc&a=${app}`)).toEqual({ kind: "bad", reason: "bad_app", returnTo: null });
    }
    expect(parseFragment(`#r=abc&a=${"x".repeat(32)}`).kind).toBe("url");
  });

  test("other faults are answered malformed at the known return address", () => {
    expect(parseFragment("#r=abc&z=2&a=vela")).toEqual({ kind: "bad", reason: "bad_fragment", returnTo: { app: "vela" } });
    expect(parseFragment("#r=abc&x=1")).toEqual({ kind: "bad", reason: "bad_fragment", returnTo: { app: null } });
    expect(parseFragment("#r=ab+c")).toEqual({ kind: "bad", reason: "bad_base64url", returnTo: { app: null } });
  });

  test("repeated keys and pairs without a key are unreadable", () => {
    expect(parseFragment("#r=a&r=b")).toEqual({ kind: "bad", reason: "bad_fragment", returnTo: null });
    expect(parseFragment("#r=a&&a=b").kind).toBe("bad");
    expect(parseFragment("#=x").kind).toBe("bad");
    expect(parseFragment("#z=1").kind).toBe("bad");
  });

  test("return address of CHANNELS.md §1", () => {
    const answer = text('{"v":1}');
    expect(returnUrl("vela", answer)).toBe(`signthis-vela://sign-result?r=${base64urlEncode(answer)}`);
    expect(returnUrl(null, answer)).toBe(`signthis://sign-result?r=${base64urlEncode(answer)}`);
  });
});

async function deflate(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data as Uint8Array<ArrayBuffer>]).stream().pipeThrough(new CompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

describe("URL channel", () => {
  test("reads plain and deflate-raw requests byte for byte", async () => {
    const request = text('{"v":1,"id":"0x00"}');
    expect(await readUrlRequest(base64urlEncode(request), false)).toEqual({ bytes: request });
    expect(await readUrlRequest(base64urlEncode(await deflate(request)), true)).toEqual({ bytes: request });
  });

  test("bad base64url, bad deflate, too large", async () => {
    expect(await readUrlRequest("Zh", false)).toEqual({ error: "bad_base64url" });
    expect(await readUrlRequest(base64urlEncode(text("not deflate at all")), true)).toEqual({ error: "bad_deflate" });
    expect(await readUrlRequest(base64urlEncode(new Uint8Array(1024 * 1024 + 1)), false)).toEqual({ error: "too_large" });
    const bomb = await deflate(new Uint8Array(1024 * 1024 + 1));
    expect(bomb.length).toBeLessThan(2000);
    expect(await readUrlRequest(base64urlEncode(bomb), true)).toEqual({ error: "too_large" });
  });

  test("inflate stops at the limit", async () => {
    const exact = new Uint8Array(1000).fill(7);
    expect(await inflateRaw(await deflate(exact), 1000)).toEqual(exact);
    await expect(inflateRaw(await deflate(exact), 999)).rejects.toThrow("too_large");
  });

  test("answers by navigating to the app's scheme, and offers the link", () => {
    const visited: string[] = [];
    const incoming = urlIncoming({ bytes: text("{}") }, "vela", (url) => visited.push(url) > 0);
    expect(incoming.requester).toEqual({ kind: "app", app: "vela" });
    expect(incoming.destination).toEqual({ kind: "scheme", scheme: "signthis-vela" });
    const answer = text('{"v":1,"id":null}');
    const delivery = incoming.reply(answer);
    expect(visited).toEqual([returnUrl("vela", answer)]);
    expect(delivery).toEqual({ sent: true, link: returnUrl("vela", answer) });
  });

  test("no navigation without a recent click: not sent, the link is offered", () => {
    const incoming = urlIncoming({ error: "bad_fragment" }, "vela", () => false);
    expect(incoming.reply(text("{}"))).toEqual({ sent: false, link: returnUrl("vela", text("{}")) });
  });

  test("a failed navigation still offers the link", () => {
    const incoming = urlIncoming({ bytes: text("{}") }, null, () => {
      throw new Error("blocked");
    });
    expect(incoming.reply(text("{}"))).toEqual({ sent: false, link: returnUrl(null, text("{}")) });
  });
});

describe("postMessage channel", () => {
  test("message envelopes", () => {
    expect(readMessage({ signthis: "request", request: "{}" })).toEqual({ kind: "request", request: "{}" });
    expect(readMessage({ signthis: "bye" })).toEqual({ kind: "bye" });
    expect(readMessage({ signthis: "request", request: {} })).toEqual({ kind: "request", request: null });
    expect(readMessage({ signthis: "request", request: "{}", extra: 1 })).toEqual({ kind: "request", request: null });
    expect(readMessage({ signthis: "request" })).toEqual({ kind: "request", request: null });
    for (const ignored of [null, "x", [], { signthis: "ready" }, { signthis: 1 }, { type: "request" }, new Map()]) {
      expect(readMessage(ignored)).toBeNull();
    }
  });

  test("the request string becomes its UTF-8 bytes; a lone surrogate cannot", () => {
    expect(requestBytes('{"a":"é"}')).toEqual({ bytes: text('{"a":"é"}') });
    expect(requestBytes('{"a":"\ud800"}')).toEqual({ error: "lone_surrogate" });
  });

  function harness() {
    const opener = { name: "opener" };
    const sent: { message: object; origin: string }[] = [];
    const requests: Incoming[] = [];
    const ends: string[] = [];
    const timers: { fn: () => void; ms: number; cancelled: boolean }[] = [];
    const env: PostEnv = {
      opener,
      send: (message, origin) => sent.push({ message, origin }),
      timer: (fn, ms) => {
        const t = { fn, ms, cancelled: false };
        timers.push(t);
        return () => (t.cancelled = true);
      },
      onRequest: (incoming) => requests.push(incoming),
      onEnd: (reason) => ends.push(reason),
    };
    const session = new PostSession(env);
    const live = () => timers.filter((t) => !t.cancelled);
    return { opener, sent, requests, ends, timers, live, session };
  }

  test("announces ready to the opener", () => {
    const t = harness();
    t.session.start();
    expect(t.sent).toEqual([{ message: { signthis: "ready", v: 1 }, origin: "*" }]);
  });

  test("no opener: the session ends at once", () => {
    const t = harness();
    const session = new PostSession({ ...({} as PostEnv), opener: null, send: () => {}, timer: () => () => {}, onRequest: () => {}, onEnd: (r) => t.ends.push(r) });
    session.start();
    expect(t.ends).toEqual(["no_opener"]);
  });

  test("the first request fixes the origin; others are ignored; answers go only there", () => {
    const t = harness();
    t.session.start();
    t.session.handle({ source: t.opener, origin: "https://wallet.example", data: { signthis: "request", request: "{}" } });
    t.session.handle({ source: t.opener, origin: "https://evil.example", data: { signthis: "request", request: "{}" } });
    t.session.handle({ source: { other: true }, origin: "https://wallet.example", data: { signthis: "request", request: "{}" } });
    expect(t.requests.length).toBe(1);
    const incoming = t.requests[0]!;
    expect(incoming.request).toEqual({ bytes: text("{}") });
    expect(incoming.requester).toEqual({ kind: "origin", origin: "https://wallet.example" });
    expect(incoming.destination).toEqual({ kind: "origin", origin: "https://wallet.example" });
    expect(incoming.reply(text('{"v":1}'))).toEqual({ sent: true });
    expect(t.sent.at(-1)).toEqual({ message: { signthis: "response", response: '{"v":1}' }, origin: "https://wallet.example" });
    // A second request from the fixed origin is accepted.
    t.session.handle({ source: t.opener, origin: "https://wallet.example", data: { signthis: "request", request: "[]" } });
    expect(t.requests.length).toBe(2);
  });

  test("a bye from another origin is ignored; from the session origin it ends the session", () => {
    const t = harness();
    t.session.start();
    t.session.handle({ source: t.opener, origin: "https://wallet.example", data: { signthis: "request", request: "{}" } });
    t.session.handle({ source: t.opener, origin: "https://evil.example", data: { signthis: "bye" } });
    expect(t.ends).toEqual([]);
    t.session.handle({ source: t.opener, origin: "https://wallet.example", data: { signthis: "bye" } });
    expect(t.ends).toEqual(["bye"]);
    // After the end nothing is accepted and nothing is sent.
    t.session.handle({ source: t.opener, origin: "https://wallet.example", data: { signthis: "request", request: "{}" } });
    expect(t.requests.length).toBe(1);
    expect(t.requests[0]!.reply(text("{}"))).toEqual({ sent: false });
  });

  test("an opaque origin cannot start a session", () => {
    const t = harness();
    t.session.start();
    t.session.handle({ source: t.opener, origin: "null", data: { signthis: "request", request: "{}" } });
    expect(t.requests.length).toBe(0);
    expect(t.session.origin).toBeNull();
  });

  test("a request that is not a string is still answered (malformed)", () => {
    const t = harness();
    t.session.start();
    t.session.handle({ source: t.opener, origin: "https://wallet.example", data: { signthis: "request", request: { v: 1 } } });
    expect(t.requests[0]!.request).toEqual({ error: "bad_message" });
  });

  test("idle for 5 minutes without a request ends the session; the clock stops while a request is open", () => {
    const t = harness();
    t.session.start();
    expect(t.live().map((x) => x.ms)).toEqual([IDLE_MS]);
    t.session.handle({ source: t.opener, origin: "https://wallet.example", data: { signthis: "request", request: "{}" } });
    expect(t.live()).toEqual([]);
    t.requests[0]!.reply(text("{}"));
    expect(t.live().length).toBe(1);
    t.live()[0]!.fn();
    expect(t.ends).toEqual(["idle"]);
  });

  test("the opener closing ends the session once", () => {
    const t = harness();
    t.session.start();
    t.session.openerClosed();
    t.session.openerClosed();
    expect(t.ends).toEqual(["opener_closed"]);
  });
});

describe("camera channel (CHANNELS.md §3.3)", () => {
  test("the one file name that is a request; the answer's name; the limits", () => {
    expect(REQUEST_FILE).toBe("signthis-request.json");
    expect(ANSWER_FILE).toBe("signthis-answer.json");
    expect(isRequestFile("signthis-request.json")).toBe(true);
    for (const name of ["signthis-answer.json", "airkeys-passkey-signed.json", "airkeys-passkey.json", "Signthis-request.json", "signthis-request.json ", "signthis-request", ""]) {
      expect(isRequestFile(name)).toBe(false);
    }
    expect(MAX_FILMED_BYTES).toBe(64 * 1024);
    expect(SCAN_TIMEOUT_MS).toBe(5 * 60 * 1000);
  });

  test("the request is the file's bytes, unchanged; the answer is shown as a code of the answer's bytes", () => {
    const request = text('{"v":1}');
    const incoming = cameraIncoming(request);
    expect(incoming.request).toEqual({ bytes: request });
    expect(incoming.requester).toEqual({ kind: "camera" });
    expect(incoming.destination).toEqual({ kind: "code" });
    const answer = text('{"v":1,"id":"0x00"}');
    expect(incoming.reply(answer)).toEqual({ sent: true, code: answer });
  });
});

describe("paste channel (CHANNELS.md §4)", () => {
  const request = text('{"v":1,"id":"0x5c1f0e2a9b7d4c3e8f6a1b2c3d4e5f60","method":"get","params":{}}');
  const body = base64urlEncode(request);

  test("a request's text: the two lines, base64url in lines of 64, no line break at the end", () => {
    const t = requestText(request);
    const lines = t.split("\n");
    expect(lines[0]).toBe(REQUEST_BEGIN);
    expect(lines.at(-1)).toBe(REQUEST_END);
    expect(lines.slice(1, -1).join("")).toBe(body);
    for (const line of lines.slice(1, -2)) expect(line.length).toBe(LINE_CHARS);
    expect(t.endsWith("\n")).toBe(false);
    expect(t).not.toMatch(/[:/?#]/);
  });

  test("reads the request back byte for byte, in any line length, with CR LF, blank lines and spaces at the ends", () => {
    expect(readPastedRequest(requestText(request))).toEqual({ kind: "request", request: { bytes: request } });
    const variants = [
      `${REQUEST_BEGIN}\n${body}\n${REQUEST_END}`,
      `\n\n  ${REQUEST_BEGIN}  \r\n${body.slice(0, 10)}\r\n\t${body.slice(10)}\t\r\n${REQUEST_END}\r\n\n`,
      `${REQUEST_BEGIN}\n${[...body].join("\n")}\n${REQUEST_END}`,
      `${REQUEST_BEGIN}\n\n${body}\n\n${REQUEST_END}`,
    ];
    for (const v of variants) expect(readPastedRequest(v)).toEqual({ kind: "request", request: { bytes: request } });
  });

  test("not a request: another text, an address, a link, an answer, a copy cut short, other text around it", () => {
    const cases = [
      "",
      "hello",
      "0x5afe5afe5afe5afe5afe5afe5afe5afe5afe5afe",
      `https://signthis.dev/sign.html#r=${body}`,
      body,
      answerText(request),
      `${REQUEST_BEGIN}\n${body}`,
      `${body}\n${REQUEST_END}`,
      `Here it is:\n${requestText(request)}`,
      `${requestText(request)}\nthanks`,
      `${REQUEST_BEGIN.toLowerCase()}\n${body}\n${REQUEST_END.toLowerCase()}`,
      `${REQUEST_BEGIN} ${body} ${REQUEST_END}`,
      REQUEST_BEGIN,
    ];
    for (const c of cases) expect(`${JSON.stringify(c).slice(0, 40)} ${readPastedRequest(c).kind}`).toBe(`${JSON.stringify(c).slice(0, 40)} not-request`);
  });

  test("a request that does not decode is malformed / bad_base64url; one too large, too_large", () => {
    const bad = (inner: string) => readPastedRequest(`${REQUEST_BEGIN}\n${inner}\n${REQUEST_END}`);
    expect(bad(`${body}=`)).toEqual({ kind: "request", request: { error: "bad_base64url" } });
    expect(bad(body.replace(/-/g, "+").replace(/_/g, "/") + "+")).toEqual({ kind: "request", request: { error: "bad_base64url" } });
    expect(bad("Zh")).toEqual({ kind: "request", request: { error: "bad_base64url" } });
    expect(bad(`${body} ${body}`)).toEqual({ kind: "request", request: { error: "bad_base64url" } });
    // Two blocks pasted as one.
    expect(readPastedRequest(`${requestText(request)}\n${requestText(request)}`)).toEqual({ kind: "request", request: { error: "bad_base64url" } });
    // An empty body is an empty request: it reaches the core, which answers malformed.
    expect(readPastedRequest(`${REQUEST_BEGIN}\n${REQUEST_END}`)).toEqual({ kind: "request", request: { bytes: new Uint8Array(0) } });
    expect(readPastedRequest(requestText(new Uint8Array(MAX_REQUEST_BYTES)))).toEqual({ kind: "request", request: { bytes: new Uint8Array(MAX_REQUEST_BYTES) } });
    expect(readPastedRequest(requestText(new Uint8Array(MAX_REQUEST_BYTES + 1)))).toEqual({ kind: "request", request: { error: "too_large" } });
    const long = `${REQUEST_BEGIN}\n${"A".repeat(MAX_PASTE_CHARS)}\n${REQUEST_END}`;
    expect(readPastedRequest(long)).toEqual({ kind: "request", request: { error: "too_large" } });
  });

  test("the answer as text, and read back by the requester; a request's text is no answer", () => {
    const answer = text('{"v":1,"id":"0x00","error":{"code":"user_rejected","reason":"declined"}}');
    const t = answerText(answer);
    expect(t.split("\n")[0]).toBe(ANSWER_BEGIN);
    expect(t.split("\n").at(-1)).toBe(ANSWER_END);
    expect(readAnswerText(t)).toEqual(answer);
    expect(readAnswerText(`  ${t.replace(/\n/g, "\r\n")}\n`)).toEqual(answer);
    expect(readAnswerText(requestText(answer))).toBeNull();
    expect(readAnswerText("nothing")).toBeNull();
  });

  test("its Incoming: the requester is nobody the page can name; the answer is given as text", () => {
    const incoming = pasteIncoming({ bytes: request });
    expect(incoming.requester).toEqual({ kind: "paste" });
    expect(incoming.destination).toEqual({ kind: "text" });
    const answer = text('{"v":1}');
    expect(incoming.reply(answer)).toEqual({ sent: true, copy: answerText(answer) });
  });
});

describe("native messaging channel (CHANNELS.md §5)", () => {
  function harness(options: { connectThrows?: string } = {}) {
    const sent: object[] = [];
    const requests: Incoming[] = [];
    const ends: [string, string][] = [];
    const timers: { fn: () => void; ms: number; cancelled: boolean }[] = [];
    const connected: string[] = [];
    let message: (m: unknown) => void = () => {};
    let disconnect: () => void = () => {};
    let lastError: string | undefined;
    let disconnects = 0;
    const port: PortLike = {
      postMessage: (m) => sent.push(m),
      disconnect: () => disconnects++,
      onMessage: { addListener: (fn) => (message = fn) },
      onDisconnect: { addListener: (fn) => (disconnect = fn) },
    };
    const env: NativeEnv = {
      connect: (host) => {
        if (options.connectThrows !== undefined) throw new Error(options.connectThrows);
        connected.push(host);
        return port;
      },
      lastError: () => lastError,
      timer: (fn, ms) => {
        const t = { fn, ms, cancelled: false };
        timers.push(t);
        return () => (t.cancelled = true);
      },
      onRequest: (incoming) => requests.push(incoming),
      onEnd: (reason, detail) => ends.push([reason, detail]),
    };
    const session = new NativeSession(env, "example", { version: `0x${"ab".repeat(32)}`, rpId: "example.com" });
    return {
      session,
      sent,
      requests,
      ends,
      connected,
      live: () => timers.filter((t) => !t.cancelled),
      fromHost: (m: unknown) => message(m),
      close: (error?: string) => {
        lastError = error;
        disconnect();
      },
      disconnects: () => disconnects,
    };
  }

  test("the host is dev.signthis.<app>; Chrome's limit from the host is 1 MiB", () => {
    expect(nativeHost("example")).toBe("dev.signthis.example");
    expect(MAX_HOST_MESSAGE_BYTES).toBe(1048576);
  });

  test("the page connects and states its version and rpId first", () => {
    const t = harness();
    t.session.start();
    expect(t.connected).toEqual(["dev.signthis.example"]);
    expect(t.sent).toEqual([{ signthis: "ready", v: 1, version: `0x${"ab".repeat(32)}`, rpId: "example.com" }]);
    expect(t.live().map((x) => x.ms)).toEqual([IDLE_MS]);
  });

  test("a request: its bytes as the UTF-8 of the string; who asks and where the answer goes is the host; the answer on the connection", () => {
    const t = harness();
    t.session.start();
    t.fromHost({ signthis: "request", request: '{"a":"é"}' });
    expect(t.requests.length).toBe(1);
    const incoming = t.requests[0]!;
    expect(incoming.request).toEqual({ bytes: text('{"a":"é"}') });
    expect(incoming.requester).toEqual({ kind: "native", host: "dev.signthis.example" });
    expect(incoming.destination).toEqual({ kind: "native", host: "dev.signthis.example" });
    // The idle clock stops while a request is open.
    expect(t.live()).toEqual([]);
    expect(incoming.reply(text('{"v":1}'))).toEqual({ sent: true });
    expect(t.sent.at(-1)).toEqual({ signthis: "response", response: '{"v":1}' });
    expect(t.live().length).toBe(1);
  });

  test("several requests, in order; a request of the wrong shape is answered malformed; other messages are ignored", () => {
    const t = harness();
    t.session.start();
    t.fromHost({ signthis: "request", request: "{}" });
    t.fromHost({ signthis: "request", request: { v: 1 } });
    t.fromHost({ signthis: "request", request: "{}", extra: 1 });
    for (const ignored of [null, "x", [], { signthis: "ready" }, { signthis: 1 }, { type: "request" }]) t.fromHost(ignored);
    expect(t.requests.map((r) => r.request)).toEqual([{ bytes: text("{}") }, { error: "bad_message" }, { error: "bad_message" }]);
    expect(t.ends).toEqual([]);
  });

  test("bye ends the session and closes the connection; nothing is taken after it", () => {
    const t = harness();
    t.session.start();
    t.fromHost({ signthis: "bye" });
    expect(t.ends).toEqual([["bye", ""]]);
    expect(t.disconnects()).toBe(1);
    t.fromHost({ signthis: "request", request: "{}" });
    expect(t.requests.length).toBe(0);
  });

  test("5 minutes without a request end it", () => {
    const t = harness();
    t.session.start();
    t.live()[0]!.fn();
    expect(t.ends).toEqual([["idle", ""]]);
    expect(t.disconnects()).toBe(1);
  });

  test("the host goes away while a request is open: the request is withdrawn and its answer cannot be sent", async () => {
    const t = harness();
    t.session.start();
    t.fromHost({ signthis: "request", request: "{}" });
    let withdrawn = false;
    void t.requests[0]!.withdrawn!.then(() => (withdrawn = true));
    t.close("Native host has exited.");
    await Promise.resolve();
    expect(withdrawn).toBe(true);
    expect(t.ends).toEqual([["host_closed", "Native host has exited."]]);
    expect(t.requests[0]!.reply(text("{}"))).toEqual({ sent: false });
    // Chrome closed it: the page does not close it again.
    expect(t.disconnects()).toBe(0);
  });

  test("an answered request is not withdrawn", async () => {
    const t = harness();
    t.session.start();
    t.fromHost({ signthis: "request", request: "{}" });
    let withdrawn = false;
    void t.requests[0]!.withdrawn!.then(() => (withdrawn = true));
    t.requests[0]!.reply(text("{}"));
    t.close("Native host has exited.");
    await Promise.resolve();
    expect(withdrawn).toBe(false);
  });

  test("Chrome's words say why: no host, a host that does not allow the extension, anything else", () => {
    expect(disconnectReason("Specified native messaging host not found.")).toBe("no_host");
    expect(disconnectReason("Access to the specified native messaging host is forbidden.")).toBe("forbidden");
    expect(disconnectReason("Native host has exited.")).toBe("host_closed");
    expect(disconnectReason("Error when communicating with the native messaging host.")).toBe("host_closed");
    expect(disconnectReason(undefined)).toBe("host_closed");
    const t = harness();
    t.session.start();
    t.close("Specified native messaging host not found.");
    expect(t.ends).toEqual([["no_host", "Specified native messaging host not found."]]);
  });

  test("a connection that cannot be made ends the session at once", () => {
    const t = harness({ connectThrows: "Invalid native messaging host name specified." });
    t.session.start();
    expect(t.ends).toEqual([["host_closed", "Invalid native messaging host name specified."]]);
    expect(t.session.ended).toBe(true);
  });
});
