import { describe, expect, test } from "bun:test";
import { errorAnswer, prepare, RequestError, utf8Encode } from "../core/index.ts";
import { signinRequest } from "../requester/requests.ts";
import { type ChromeLike, extensionSettings, ExtensionSettings, isExtensionPage } from "./extension.ts";

const ID = "abcdefghijklmnopabcdefghijklmnop";

/** A stand-in for the parts of `chrome` the page uses, recording every call in order. */
function fakeChrome(options: { stored?: Record<string, unknown>; granted?: string[]; answer?: boolean | "throw" | "reject"; storageFails?: boolean } = {}) {
  const calls: string[] = [];
  const store: Record<string, unknown> = { ...options.stored };
  const granted = new Set(options.granted ?? []);
  const chrome: ChromeLike = {
    runtime: { id: ID, getURL: (path) => `chrome-extension://${ID}/${path}` },
    storage: {
      local: {
        async get(key) {
          calls.push(`get ${key}`);
          if (options.storageFails) throw new Error("storage off");
          return key in store ? { [key]: store[key] } : {};
        },
        async set(items) {
          calls.push(`set ${JSON.stringify(items)}`);
          if (options.storageFails) throw new Error("storage off");
          Object.assign(store, items);
        },
      },
    },
    permissions: {
      async contains({ origins }) {
        calls.push(`contains ${origins.join(" ")}`);
        return origins.every((o) => granted.has(o));
      },
      request({ origins }) {
        calls.push(`request ${origins.join(" ")}`);
        if (options.answer === "throw") throw new Error("This function must be called during a user gesture");
        if (options.answer === "reject") return Promise.reject(new Error("Only permissions specified in the manifest may be requested."));
        const yes = options.answer ?? true;
        if (yes) for (const o of origins) granted.add(o);
        return Promise.resolve(yes);
      },
      async remove({ origins }) {
        calls.push(`remove ${origins.join(" ")}`);
        for (const o of origins) granted.delete(o);
        return true;
      },
    },
    tabs: {
      async create({ url }) {
        calls.push(`tab ${url}`);
        return {};
      },
    },
    extension: { getViews: ({ type }) => (type === "popup" ? [POPUP] : []) },
  };
  return { chrome, calls, store, granted };
}

const POPUP = { popup: true };

describe("where the page runs", () => {
  test("only a chrome-extension: page is the extension; the web keeps its host name as rpId", () => {
    expect(isExtensionPage("chrome-extension:")).toBe(true);
    for (const protocol of ["https:", "http:", "file:", "moz-extension:", "safari-web-extension:"]) {
      expect(isExtensionPage(protocol)).toBe(false);
      expect(extensionSettings(protocol, fakeChrome().chrome)).toBeNull();
    }
    expect(extensionSettings("chrome-extension:", fakeChrome().chrome)).toBeInstanceOf(ExtensionSettings);
  });

  test("the origin is chrome-extension://<id>, the origin Chrome writes into clientDataJSON", () => {
    expect(extensionSettings("chrome-extension:", fakeChrome().chrome)!.origin).toBe(`chrome-extension://${ID}`);
  });

  test("an extension page without chrome.storage reads as no rpId (wrong_rp), never as its host name", async () => {
    const settings = extensionSettings("chrome-extension:", { runtime: { id: ID } })!;
    expect(await settings.load()).toEqual({ rpId: "", chosen: false });
    expect(await settings.permitted("getvela.app")).toBe(false);
    expect(await settings.grant("getvela.app")).toBe("error");
    expect(await extensionSettings("chrome-extension:", undefined)!.load()).toEqual({ rpId: "", chosen: false });
  });
});

describe("the default rpId", () => {
  test("with nothing stored the rpId is getvela.app", async () => {
    const { chrome } = fakeChrome();
    expect(await new ExtensionSettings(chrome).load()).toEqual({ rpId: "getvela.app", chosen: false });
  });

  test("the default needs its permission like any other rpId", async () => {
    const without = fakeChrome();
    expect(await new ExtensionSettings(without.chrome).permitted("getvela.app")).toBe(false);
    expect(without.calls).toEqual(["contains https://getvela.app/*"]);
    const withIt = fakeChrome({ granted: ["https://getvela.app/*"] });
    expect(await new ExtensionSettings(withIt.chrome).permitted("getvela.app")).toBe(true);
  });

  test("a setting that cannot be read is no rpId", async () => {
    const { chrome } = fakeChrome({ storageFails: true });
    expect(await new ExtensionSettings(chrome).load()).toEqual({ rpId: "", chosen: false });
  });
});

describe("granting the permission", () => {
  test("granted, refused, or an error", async () => {
    expect(await new ExtensionSettings(fakeChrome().chrome).grant("getvela.app")).toBe("granted");
    expect(await new ExtensionSettings(fakeChrome({ answer: false }).chrome).grant("getvela.app")).toBe("refused");
    expect(await new ExtensionSettings(fakeChrome({ answer: "throw" }).chrome).grant("getvela.app")).toBe("error");
    expect(await new ExtensionSettings(fakeChrome({ answer: "reject" }).chrome).grant("getvela.app")).toBe("error");
  });

  test("the request reaches Chrome synchronously, inside the click", () => {
    const { chrome, calls } = fakeChrome();
    const settings = new ExtensionSettings(chrome);
    void settings.grant("getvela.app");
    expect(calls).toEqual(["request https://getvela.app/*"]);
    const second = fakeChrome();
    void new ExtensionSettings(second.chrome).choose("example.com", "getvela.app");
    expect(second.calls).toEqual(["request https://example.com/*"]);
  });
});

describe("changing the rpId", () => {
  test("asks for the new permission first, then stores, then gives back the old permission", async () => {
    const { chrome, calls, store, granted } = fakeChrome({ granted: ["https://getvela.app/*"] });
    const settings = new ExtensionSettings(chrome);
    expect(await settings.choose("example.com", "getvela.app")).toBe("granted");
    expect(calls).toEqual(["request https://example.com/*", 'set {"rpId":"example.com"}', "remove https://getvela.app/*"]);
    expect(store).toEqual({ rpId: "example.com" });
    expect([...granted]).toEqual(["https://example.com/*"]);
    expect(await settings.load()).toEqual({ rpId: "example.com", chosen: true });
  });

  test("a refused permission changes nothing", async () => {
    const { chrome, calls, store } = fakeChrome({ answer: false, granted: ["https://getvela.app/*"] });
    const settings = new ExtensionSettings(chrome);
    expect(await settings.choose("example.com", "getvela.app")).toBe("refused");
    expect(calls).toEqual(["request https://example.com/*"]);
    expect(store).toEqual({});
    expect(await settings.load()).toEqual({ rpId: "getvela.app", chosen: false });
    expect(await settings.permitted("getvela.app")).toBe(true);
  });

  test("storage that fails after the grant is an error and the rpId stays", async () => {
    const { chrome, calls } = fakeChrome({ storageFails: true });
    expect(await new ExtensionSettings(chrome).choose("example.com", "getvela.app")).toBe("error");
    expect(calls).toEqual(["request https://example.com/*", 'set {"rpId":"example.com"}']);
  });

  test("going back to getvela.app stores it as a choice", async () => {
    const { chrome, store } = fakeChrome({ stored: { rpId: "example.com" } });
    const settings = new ExtensionSettings(chrome);
    expect(await settings.choose("getvela.app", "example.com")).toBe("granted");
    expect(store).toEqual({ rpId: "getvela.app" });
    expect(await settings.load()).toEqual({ rpId: "getvela.app", chosen: true });
  });

  test("no permission is removed when there was no previous rpId", async () => {
    const { chrome, calls } = fakeChrome({ stored: { rpId: "bad value" } });
    expect(await new ExtensionSettings(chrome).choose("example.com", "")).toBe("granted");
    expect(calls.some((c) => c.startsWith("remove"))).toBe(false);
  });
});

describe("the toolbar icon", () => {
  test("in its popup the page opens itself in a tab", async () => {
    const { chrome, calls } = fakeChrome();
    const settings = new ExtensionSettings(chrome);
    expect(settings.inPopup(POPUP)).toBe(true);
    expect(settings.inPopup({})).toBe(false);
    expect(await settings.openInTab()).toBe(true);
    expect(calls).toEqual([`tab chrome-extension://${ID}/sign.html`]);
  });
});

describe("what a requester sees from the extension (SPEC §6)", () => {
  const signer = (rpId: string) => ({ version: `0x${"ab".repeat(32)}`, rpId });

  test("a request for another rpId is wrong_rp / rp_id_differs, before any permission is asked", () => {
    const { request } = signinRequest("example.com", `0x${"11".repeat(16)}`, `0x${"22".repeat(16)}`);
    expect(() => prepare(utf8Encode(JSON.stringify(request)), "getvela.app")).toThrow(RequestError);
    try {
      prepare(utf8Encode(JSON.stringify(request)), "getvela.app");
    } catch (error) {
      expect([(error as RequestError).code, (error as RequestError).reason]).toEqual(["wrong_rp", "rp_id_differs"]);
    }
  });

  test("no rpId at all is wrong_rp / no_rp_id", () => {
    const { request } = signinRequest("getvela.app", `0x${"11".repeat(16)}`, `0x${"22".repeat(16)}`);
    try {
      prepare(utf8Encode(JSON.stringify(request)), "");
      throw new Error("prepared");
    } catch (error) {
      expect([(error as RequestError).code, (error as RequestError).reason]).toEqual(["wrong_rp", "no_rp_id"]);
    }
  });

  test("a refused permission is wrong_rp / no_host_permission, with signer.rpId the extension's", () => {
    const { request } = signinRequest("getvela.app", `0x${"11".repeat(16)}`, `0x${"22".repeat(16)}`);
    const p = prepare(utf8Encode(JSON.stringify(request)), "getvela.app");
    expect(p.rpId).toBe("getvela.app");
    expect(errorAnswer(p, signer(p.rpId), "wrong_rp", "no_host_permission")).toEqual({
      v: 1,
      id: `0x${"11".repeat(16)}`,
      requestHash: p.requestHash,
      signer: { version: `0x${"ab".repeat(32)}`, rpId: "getvela.app" },
      error: { code: "wrong_rp", reason: "no_host_permission" },
    });
  });
});
