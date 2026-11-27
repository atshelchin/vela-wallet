import { describe, expect, test } from "bun:test";
import { base64Encode, base64urlDecode, base64urlEncode } from "./base64url.ts";
import { IDLE_MS, PostSession, readMessage, requestBytes, type PostEnv } from "./channel-post.ts";
import { readUrlRequest, urlIncoming } from "./channel-url.ts";
import { parseFragment, returnUrl } from "./fragment.ts";
import { inflateRaw } from "./inflate.ts";
import type { Incoming } from "./channel.ts";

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
