import { describe, expect, test } from "bun:test";
import { LOCALE_CODES } from "../locale/locales.ts";
import { type AskerNote, askerCaution, askerNote, askerText, isSiteOf } from "./asker.ts";
import type { Requester } from "./channel.ts";
import { stringsFor } from "./i18n.ts";

// CHANNELS.md §2.1: no list of requesters; the page says who asks, as a fact.

const origin = (o: string): Requester => ({ kind: "origin", origin: o });
const link = (a: string | null): Requester => ({ kind: "app", app: a });
const EXTENSION = "chrome-extension://bjbdmnmpgcfkocfcfdocopkioacojkhl";

describe("a site of the rpId", () => {
  test("an https origin whose host is the rpId or a name under it, any port", () => {
    expect(isSiteOf("https://getvela.app", "getvela.app")).toBe(true);
    expect(isSiteOf("https://wallet.getvela.app", "getvela.app")).toBe(true);
    expect(isSiteOf("https://a.b.getvela.app", "getvela.app")).toBe(true);
    expect(isSiteOf("https://wallet.getvela.app:8443", "getvela.app")).toBe(true);
  });

  test("not: a look-alike, a parent, an rpId longer than the host", () => {
    expect(isSiteOf("https://evilgetvela.app", "getvela.app")).toBe(false);
    expect(isSiteOf("https://getvela.app.evil", "getvela.app")).toBe(false);
    expect(isSiteOf("https://app", "getvela.app")).toBe(false);
    expect(isSiteOf("https://getvela.app", "signthis.getvela.app")).toBe(false);
    expect(isSiteOf("https://wallet.getvela.app.", "getvela.app")).toBe(false);
  });

  test("not: http, an extension, an opaque origin, anything that is not exactly an origin", () => {
    expect(isSiteOf("http://wallet.getvela.app", "getvela.app")).toBe(false);
    expect(isSiteOf("http://getvela.app", "getvela.app")).toBe(false);
    expect(isSiteOf(EXTENSION, "getvela.app")).toBe(false);
    expect(isSiteOf("null", "getvela.app")).toBe(false);
    expect(isSiteOf("", "getvela.app")).toBe(false);
    expect(isSiteOf("https://wallet.getvela.app/", "getvela.app")).toBe(false);
    expect(isSiteOf("https://Wallet.getvela.app", "getvela.app")).toBe(false);
    expect(isSiteOf("wss://wallet.getvela.app", "getvela.app")).toBe(false);
    expect(isSiteOf("https://wallet.getvela.app", "")).toBe(false);
  });

  test("on loopback, the same rule on the host name: localhost over http too, an IP address not", () => {
    expect(isSiteOf("http://localhost:8788", "localhost")).toBe(true);
    expect(isSiteOf("https://localhost:8788", "localhost")).toBe(true);
    expect(isSiteOf("http://127.0.0.1:8788", "localhost")).toBe(false);
    expect(isSiteOf("http://[::1]:8788", "localhost")).toBe(false);
    // http is allowed for localhost itself only, never for another rpId.
    expect(isSiteOf("http://localhost:8788", "getvela.app")).toBe(false);
  });
});

describe("what the page says about who asks", () => {
  test("postMessage from a site of the rpId: nothing", () => {
    expect(askerNote(origin("https://wallet.getvela.app"), "getvela.app")).toBeNull();
    expect(askerNote(origin("https://signthis.getvela.app"), "getvela.app")).toBeNull();
    expect(askerNote(origin("http://localhost:8788"), "localhost")).toBeNull();
  });

  test("postMessage from any other origin: where it comes from (the wallet asking for signthis.getvela.app's keys too)", () => {
    for (const o of ["https://evilgetvela.app", "https://getvela.app.evil", "http://wallet.getvela.app", "https://wallet.getvela.app", "null"]) {
      const rpId = o === "https://wallet.getvela.app" ? "signthis.getvela.app" : "getvela.app";
      expect(askerNote(origin(o), rpId)).toEqual({ kind: "other-origin", origin: o });
    }
    expect(askerNote(origin("http://127.0.0.1:8788"), "localhost")).toEqual({ kind: "other-origin", origin: "http://127.0.0.1:8788" });
  });

  test("postMessage from a browser extension: that it is one", () => {
    expect(askerNote(origin(EXTENSION), "getvela.app")).toEqual({ kind: "extension", origin: EXTENSION });
  });

  test("a link, with or without an app: always a line", () => {
    expect(askerNote(link("vela"), "getvela.app")).toEqual({ kind: "link", app: "vela" });
    expect(askerNote(link(null), "getvela.app")).toEqual({ kind: "link", app: null });
  });

  test("a code filmed, a text pasted, a native host: always a line, whatever the rpId (CHANNELS.md §2.1)", () => {
    for (const rpId of ["getvela.app", "localhost", ""]) {
      expect(askerNote({ kind: "camera" }, rpId)).toEqual({ kind: "camera" });
      expect(askerNote({ kind: "paste" }, rpId)).toEqual({ kind: "paste" });
      expect(askerNote({ kind: "native", host: "dev.signthis.example" }, rpId)).toEqual({ kind: "native", host: "dev.signthis.example" });
    }
  });

  test("an unreadable address: nothing (it is answered malformed, never shown)", () => {
    expect(askerNote({ kind: "unknown" }, "getvela.app")).toBeNull();
  });

  test("a postMessage origin is a plain line, a fact the browser verified; every other line is a caution", () => {
    expect(askerCaution({ kind: "other-origin", origin: "https://wallet.getvela.app" })).toBe(false);
    expect(askerCaution({ kind: "extension", origin: EXTENSION })).toBe(false);
    for (const note of [{ kind: "link", app: "vela" }, { kind: "link", app: null }, { kind: "camera" }, { kind: "paste" }, { kind: "native", host: "dev.signthis.example" }] as AskerNote[]) {
      expect(askerCaution(note)).toBe(true);
    }
  });
});

describe("the words", () => {
  const en = stringsFor("en");
  const zh = stringsFor("zh-CN");

  test("English: a statement of fact, nothing to tick", () => {
    expect(askerText(en, { kind: "other-origin", origin: "https://wallet.getvela.app" })).toBe("Request from https://wallet.getvela.app.");
    expect(askerText(en, { kind: "extension", origin: EXTENSION })).toBe(`Request from ${EXTENSION}, a browser extension.`);
    expect(askerText(en, { kind: "link", app: "vela" })).toBe("Anyone can make a link to this page. The answer goes to the app that opens signthis-vela:// links.");
    expect(askerText(en, { kind: "link", app: null })).toBe("Anyone can make a link to this page, and this one names no app.");
    expect(en.text(en.t.passkeysOf, { rpId: "getvela.app" })).toBe("Signs with the passkeys of getvela.app");
    expect(askerText(en, { kind: "camera" })).toBe("Anyone can show this page a code. The answer is shown as a code, for whoever films it.");
    expect(askerText(en, { kind: "paste" })).toBe("Anyone can give you text to paste. The answer is shown here, for you to copy.");
    expect(askerText(en, { kind: "native", host: "dev.signthis.example" })).toBe("Any program on this computer can register as dev.signthis.example. The answer goes back to it.");
  });

  test("Chinese", () => {
    expect(askerText(zh, { kind: "other-origin", origin: "https://wallet.getvela.app" })).toBe("请求来自 https://wallet.getvela.app。");
    expect(askerText(zh, { kind: "link", app: "vela" })).toBe("任何人都能做出打开本页的链接。答复交给打开 signthis-vela:// 链接的应用。");
  });

  test("every language fills every line, with the values in it", () => {
    const notes: AskerNote[] = [{ kind: "other-origin", origin: "https://o.example" }, { kind: "extension", origin: EXTENSION }, { kind: "link", app: "zz9" }, { kind: "link", app: null }];
    for (const code of LOCALE_CODES) {
      const s = stringsFor(code);
      const [other, extension, named, none] = notes.map((note) => askerText(s, note));
      expect(`${code}: ${other!.includes("https://o.example") && !/[{}⚠]/.test(other!)}`).toBe(`${code}: true`);
      expect(`${code}: ${extension!.includes(EXTENSION) && !/[{}⚠]/.test(extension!)}`).toBe(`${code}: true`);
      expect(`${code}: ${named!.includes("signthis-zz9://")}`).toBe(`${code}: true`);
      expect(`${code}: ${none!.length > 0 && !/[{}]/.test(none!)}`).toBe(`${code}: true`);
      expect(`${code}: ${s.text(s.t.passkeysOf, { rpId: "r.example" }).includes("r.example")}`).toBe(`${code}: true`);
      for (const note of [{ kind: "camera" }, { kind: "paste" }] as AskerNote[]) expect(`${code}: ${askerText(s, note).length > 10}`).toBe(`${code}: true`);
      expect(`${code}: ${askerText(s, { kind: "native", host: "dev.signthis.zz9" }).includes("dev.signthis.zz9")}`).toBe(`${code}: true`);
    }
  });
});
