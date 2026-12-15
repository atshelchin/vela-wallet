import { describe, expect, test } from "bun:test";
import { errorAnswer, prepare, RequestError, utf8Encode } from "../core/index.ts";
import { signinRequest } from "../requester/requests.ts";
import type { PortLike } from "./channel-native.ts";
import { type ChromeLike, extensionSettings, ExtensionSettings, isExtensionPage, type PermissionSet } from "./extension.ts";
import { DEFAULT_RP_IDS, extensionRpId } from "./settings.ts";

const ID = "abcdefghijklmnopabcdefghijklmnop";

/** A stand-in for the parts of `chrome` the page uses, recording every call in order. */
function fakeChrome(options: { stored?: Record<string, unknown>; granted?: string[]; answer?: boolean | "throw" | "reject"; storageFails?: boolean; native?: boolean } = {}) {
  const calls: string[] = [];
  const store: Record<string, unknown> = { ...options.stored };
  const granted = new Set(options.granted ?? []);
  /** Host patterns and API permissions alike, as one list. */
  const names = (set: PermissionSet) => [...(set.origins ?? []), ...(set.permissions ?? [])];
  const ports: string[] = [];
  const runtime: ChromeLike["runtime"] = { id: ID, getURL: (path) => `chrome-extension://${ID}/${path}` };
  const chrome: ChromeLike = {
    runtime,
    storage: {
      local: {
        async get(keys) {
          const list = typeof keys === "string" ? [keys] : keys;
          calls.push(`get ${list.join(" ")}`);
          if (options.storageFails) throw new Error("storage off");
          return Object.fromEntries(list.filter((key) => key in store).map((key) => [key, store[key]]));
        },
        async set(items) {
          calls.push(`set ${JSON.stringify(items)}`);
          if (options.storageFails) throw new Error("storage off");
          Object.assign(store, items);
        },
      },
    },
    permissions: {
      async contains(set) {
        calls.push(`contains ${names(set).join(" ")}`);
        return names(set).every((o) => granted.has(o));
      },
      request(set) {
        calls.push(`request ${names(set).join(" ")}`);
        if (options.answer === "throw") throw new Error("This function must be called during a user gesture");
        if (options.answer === "reject") return Promise.reject(new Error("Only permissions specified in the manifest may be requested."));
        const yes = options.answer ?? true;
        if (yes) for (const o of names(set)) granted.add(o);
        // Chrome adds connectNative once "nativeMessaging" is held.
        if (yes && granted.has("nativeMessaging") && options.native !== false) {
          runtime.connectNative = (host: string): PortLike => {
            ports.push(host);
            return { postMessage() {}, disconnect() {}, onMessage: { addListener() {} }, onDisconnect: { addListener() {} } };
          };
        }
        return Promise.resolve(yes);
      },
      async remove(set) {
        calls.push(`remove ${names(set).join(" ")}`);
        for (const o of names(set)) granted.delete(o);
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
  return { chrome, calls, store, granted, ports, runtime };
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
    expect(await settings.load()).toEqual({ rpIds: [], chosen: false });
    expect(await settings.permitted("getvela.app")).toBe(false);
    expect(await settings.grant(["getvela.app"])).toBe("error");
    expect(await extensionSettings("chrome-extension:", undefined)!.load()).toEqual({ rpIds: [], chosen: false });
  });
});

describe("the default rpIds", () => {
  test("with nothing stored the rpIds are getvela.app and signthis.getvela.app, in that order", async () => {
    const { chrome, calls } = fakeChrome();
    expect(await new ExtensionSettings(chrome).load()).toEqual({ rpIds: ["getvela.app", "signthis.getvela.app"], chosen: false });
    expect(calls).toEqual(["get rpIds rpId"]);
  });

  test("each needs its own permission, like any other rpId", async () => {
    const without = fakeChrome();
    expect(await new ExtensionSettings(without.chrome).permitted("getvela.app")).toBe(false);
    expect(without.calls).toEqual(["contains https://getvela.app/*"]);
    const one = new ExtensionSettings(fakeChrome({ granted: ["https://getvela.app/*"] }).chrome);
    expect(await one.permitted("getvela.app")).toBe(true);
    expect(await one.permitted("signthis.getvela.app")).toBe(false);
  });

  test("a setting that cannot be read is no rpId", async () => {
    const { chrome } = fakeChrome({ storageFails: true });
    expect(await new ExtensionSettings(chrome).load()).toEqual({ rpIds: [], chosen: false });
  });

  test("an earlier release's one rpId is read as a list of that one; the list, once stored, wins", async () => {
    expect(await new ExtensionSettings(fakeChrome({ stored: { rpId: "example.com" } }).chrome).load()).toEqual({ rpIds: ["example.com"], chosen: true });
    expect(await new ExtensionSettings(fakeChrome({ stored: { rpId: "example.com", rpIds: ["a.example", "getvela.app"] } }).chrome).load()).toEqual({
      rpIds: ["a.example", "getvela.app"],
      chosen: true,
    });
  });
});

describe("granting the permissions", () => {
  test("granted, refused, or an error", async () => {
    expect(await new ExtensionSettings(fakeChrome().chrome).grant(["getvela.app"])).toBe("granted");
    expect(await new ExtensionSettings(fakeChrome({ answer: false }).chrome).grant(["getvela.app"])).toBe("refused");
    expect(await new ExtensionSettings(fakeChrome({ answer: "throw" }).chrome).grant(["getvela.app"])).toBe("error");
    expect(await new ExtensionSettings(fakeChrome({ answer: "reject" }).chrome).grant(["getvela.app"])).toBe("error");
    expect(await new ExtensionSettings(fakeChrome().chrome).grant([])).toBe("error");
  });

  test("several at once: one request of the exact patterns, never a wildcard", async () => {
    const { chrome, calls, granted } = fakeChrome();
    expect(await new ExtensionSettings(chrome).grant(["getvela.app", "signthis.getvela.app"])).toBe("granted");
    expect(calls).toEqual(["request https://getvela.app/* https://signthis.getvela.app/*"]);
    expect([...granted]).toEqual(["https://getvela.app/*", "https://signthis.getvela.app/*"]);
  });

  test("the request reaches Chrome synchronously, inside the click", () => {
    const { chrome, calls } = fakeChrome();
    void new ExtensionSettings(chrome).grant(["getvela.app"]);
    expect(calls).toEqual(["request https://getvela.app/*"]);
    const second = fakeChrome();
    void new ExtensionSettings(second.chrome).add("example.com", ["getvela.app"]);
    expect(second.calls).toEqual(["request https://example.com/*"]);
  });
});

describe("adding and removing an rpId", () => {
  test("adding asks for its permission first, then stores the list; no other permission is touched", async () => {
    const { chrome, calls, store, granted } = fakeChrome({ granted: ["https://getvela.app/*", "https://signthis.getvela.app/*"] });
    const settings = new ExtensionSettings(chrome);
    expect(await settings.add("example.com", ["getvela.app", "signthis.getvela.app"])).toBe("granted");
    expect(calls).toEqual(["request https://example.com/*", 'set {"rpIds":["getvela.app","signthis.getvela.app","example.com"]}']);
    expect(store).toEqual({ rpIds: ["getvela.app", "signthis.getvela.app", "example.com"] });
    expect([...granted].sort()).toEqual(["https://example.com/*", "https://getvela.app/*", "https://signthis.getvela.app/*"]);
    expect(await settings.load()).toEqual({ rpIds: ["getvela.app", "signthis.getvela.app", "example.com"], chosen: true });
  });

  test("a refused permission changes nothing", async () => {
    const { chrome, calls, store } = fakeChrome({ answer: false, granted: ["https://getvela.app/*"] });
    const settings = new ExtensionSettings(chrome);
    expect(await settings.add("example.com", ["getvela.app", "signthis.getvela.app"])).toBe("refused");
    expect(calls).toEqual(["request https://example.com/*"]);
    expect(store).toEqual({});
    expect(await settings.load()).toEqual({ rpIds: ["getvela.app", "signthis.getvela.app"], chosen: false });
    expect(await settings.permitted("getvela.app")).toBe(true);
  });

  test("storage that fails after the grant is an error and the list stays", async () => {
    const { chrome, calls } = fakeChrome({ storageFails: true });
    expect(await new ExtensionSettings(chrome).add("example.com", ["getvela.app"])).toBe("error");
    expect(calls).toEqual(["request https://example.com/*", 'set {"rpIds":["getvela.app","example.com"]}']);
  });

  test("an earlier release's one rpId: adding keeps it", async () => {
    const { chrome, store } = fakeChrome({ stored: { rpId: "example.com" } });
    const settings = new ExtensionSettings(chrome);
    const { rpIds } = await settings.load();
    expect(await settings.add("signthis.getvela.app", rpIds)).toBe("granted");
    expect(store.rpIds).toEqual(["example.com", "signthis.getvela.app"]);
  });

  test("removing stores the list without it, then gives back its permission only", async () => {
    const { chrome, calls, store, granted } = fakeChrome({ granted: ["https://getvela.app/*", "https://signthis.getvela.app/*"] });
    const settings = new ExtensionSettings(chrome);
    expect(await settings.remove("getvela.app", ["getvela.app", "signthis.getvela.app"])).toBe("removed");
    expect(calls).toEqual(['set {"rpIds":["signthis.getvela.app"]}', "remove https://getvela.app/*"]);
    expect(store).toEqual({ rpIds: ["signthis.getvela.app"] });
    expect([...granted]).toEqual(["https://signthis.getvela.app/*"]);
  });

  test("the last rpId, or one not in the list, cannot be removed", async () => {
    const { chrome, calls } = fakeChrome();
    const settings = new ExtensionSettings(chrome);
    expect(await settings.remove("getvela.app", ["getvela.app"])).toBe("error");
    expect(await settings.remove("example.com", ["getvela.app", "signthis.getvela.app"])).toBe("error");
    expect(calls).toEqual([]);
  });
});

describe("native messaging (CHANNELS.md §5)", () => {
  test("nothing is held at first; asking reaches Chrome inside the click; once granted, connectNative is there", async () => {
    const { chrome, calls, ports } = fakeChrome();
    const settings = new ExtensionSettings(chrome);
    expect(await settings.nativeAllowed()).toBe(false);
    expect(settings.canConnectNative()).toBe(false);
    expect(() => settings.connectNative("dev.signthis.example")).toThrow();
    const asked = settings.allowNative();
    expect(calls.at(-1)).toBe("request nativeMessaging");
    expect(await asked).toBe("granted");
    expect(await settings.nativeAllowed()).toBe(true);
    expect(settings.canConnectNative()).toBe(true);
    settings.connectNative("dev.signthis.example");
    expect(ports).toEqual(["dev.signthis.example"]);
  });

  test("refused, or an error: nothing to connect", async () => {
    const refused = new ExtensionSettings(fakeChrome({ answer: false }).chrome);
    expect(await refused.allowNative()).toBe("refused");
    expect(refused.canConnectNative()).toBe(false);
    expect(await new ExtensionSettings(fakeChrome({ answer: "throw" }).chrome).allowNative()).toBe("error");
    expect(await new ExtensionSettings(fakeChrome({ answer: "reject" }).chrome).allowNative()).toBe("error");
    expect(await new ExtensionSettings({ runtime: { id: ID, getURL: (p) => p } }).allowNative()).toBe("error");
  });

  test("the host permission and the native permission are apart", async () => {
    const { chrome } = fakeChrome({ granted: ["https://getvela.app/*"] });
    const settings = new ExtensionSettings(chrome);
    expect(await settings.permitted("getvela.app")).toBe(true);
    expect(await settings.nativeAllowed()).toBe(false);
  });

  test("the page reads Chrome's own runtime each time: connectNative appears after the grant, lastError inside a listener", () => {
    const runtime: Record<string, unknown> = { id: ID, getURL: (p: string) => p };
    const settings = extensionSettings("chrome-extension:", { runtime })!;
    expect(settings.canConnectNative()).toBe(false);
    const hosts: string[] = [];
    runtime.connectNative = (host: string) => (hosts.push(host), { postMessage() {}, disconnect() {}, onMessage: { addListener() {} }, onDisconnect: { addListener() {} } });
    expect(settings.canConnectNative()).toBe(true);
    settings.connectNative("dev.signthis.zz9");
    expect(hosts).toEqual(["dev.signthis.zz9"]);
    expect(settings.lastError()).toBeUndefined();
    runtime.lastError = { message: "Specified native messaging host not found." };
    expect(settings.lastError()).toBe("Specified native messaging host not found.");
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

  test("a request for an rpId not in the list is wrong_rp / rp_id_differs, before any permission is asked", () => {
    const { request } = signinRequest("example.com", `0x${"11".repeat(16)}`, `0x${"22".repeat(16)}`);
    const list = (named: string | undefined) => extensionRpId(named, DEFAULT_RP_IDS);
    expect(() => prepare(utf8Encode(JSON.stringify(request)), list)).toThrow(RequestError);
    try {
      prepare(utf8Encode(JSON.stringify(request)), list);
    } catch (error) {
      expect([(error as RequestError).code, (error as RequestError).reason]).toEqual(["wrong_rp", "rp_id_differs"]);
    }
  });

  test("a request for any rpId of the list is signed for that rpId", () => {
    const list = (named: string | undefined) => extensionRpId(named, DEFAULT_RP_IDS);
    for (const rpId of DEFAULT_RP_IDS) {
      const { request } = signinRequest(rpId, `0x${"11".repeat(16)}`, `0x${"22".repeat(16)}`);
      expect(prepare(utf8Encode(JSON.stringify(request)), list).rpId).toBe(rpId);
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
