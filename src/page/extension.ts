// The page's run-time branch for the Chrome extension deployment (DEPLOY.md §1.3, §2).
//
// The extension holds the same sign.html, script and stylesheet as the web deployment, byte for
// byte, so the page decides where it runs when it runs: `location.protocol === "chrome-extension:"`.
// There the rpId is a setting kept in chrome.storage.local (settings.ts for the rules), and Chrome
// lets the page use it only while the extension holds host permission for https://<rpId>.
//
// The extension has no background script: everything here runs in sign.html itself.
//
//   chrome.storage.local    the rpId the person chose ("storage" permission, no install warning)
//   chrome.permissions      host permission for that rpId, asked for on the person's click; and
//                           the optional "nativeMessaging", asked for the first time a desktop app
//                           uses its channel (CHANNELS.md §5)
//   chrome.runtime          connectNative: the connection to an app's native messaging host
//   chrome.tabs.create      opens sign.html in a tab when the toolbar icon shows it as a popup
//
// The page never takes an rpId from a request, and never falls back to its own host name (in an
// extension that is the extension id).

/// <reference lib="dom" />

import type { PortLike } from "./channel-native.ts";
import { permissionPattern, RP_ID_KEY, rpIdFromStorage } from "./settings.ts";

/** What chrome.permissions takes: host patterns, API permissions, or both. */
export interface PermissionSet {
  origins?: string[];
  permissions?: string[];
}

/** The optional API permission of the native messaging channel (DEPLOY.md §1.3). */
export const NATIVE_PERMISSION = "nativeMessaging";

/** The parts of the `chrome` object the page uses. Tests pass a stand-in. */
export interface ChromeLike {
  runtime: {
    id: string;
    getURL(path: string): string;
    /** Present once Chrome has granted "nativeMessaging". */
    connectNative?(host: string): PortLike;
    lastError?: { message?: string };
  };
  storage?: {
    local: {
      get(key: string): Promise<Record<string, unknown>>;
      set(items: Record<string, unknown>): Promise<void>;
    };
  };
  permissions?: {
    contains(permissions: PermissionSet): Promise<boolean>;
    request(permissions: PermissionSet): Promise<boolean>;
    remove(permissions: PermissionSet): Promise<boolean>;
  };
  tabs?: { create(properties: { url: string }): Promise<unknown> };
  extension?: { getViews?(filter: { type: string }): unknown[] };
}

/** What became of a request for host permission. */
export type Grant = "granted" | "refused" | "error";

/** The rpId setting and its permission, for one extension. Every method resolves; none throws. */
export class ExtensionSettings {
  constructor(private readonly chrome: ChromeLike) {}

  /** `chrome-extension://<id>`: the origin Chrome writes into clientDataJSON. */
  get origin(): string {
    return `chrome-extension://${this.chrome.runtime.id}`;
  }

  /**
   * The rpId in use: the stored choice, else DEFAULT_RP_ID. "" when the setting cannot be read:
   * the core then answers `wrong_rp` / `no_rp_id` rather than sign under a guessed rpId.
   */
  async load(): Promise<{ rpId: string; chosen: boolean }> {
    try {
      if (this.chrome.storage === undefined) {
        return { rpId: "", chosen: false };
      }
      const items = await this.chrome.storage.local.get(RP_ID_KEY);
      return rpIdFromStorage(items[RP_ID_KEY]);
    } catch {
      return { rpId: "", chosen: false };
    }
  }

  /** True while the extension holds host permission for this rpId. */
  async permitted(rpId: string): Promise<boolean> {
    if (rpId === "" || this.chrome.permissions === undefined) {
      return false;
    }
    try {
      return await this.chrome.permissions.contains({ origins: [permissionPattern(rpId)] });
    } catch {
      return false;
    }
  }

  /**
   * Asks Chrome for host permission for this rpId. MUST be called in a click handler with nothing
   * awaited before it: Chrome accepts the request only during a user gesture. Chrome shows its own
   * prompt ("Read and change your data on <rpId>") unless the permission is already held.
   */
  grant(rpId: string): Promise<Grant> {
    if (this.chrome.permissions === undefined) {
      return Promise.resolve("error");
    }
    try {
      return this.chrome.permissions.request({ origins: [permissionPattern(rpId)] }).then(
        (granted) => (granted ? "granted" : "refused"),
        () => "error",
      );
    } catch {
      return Promise.resolve("error");
    }
  }

  /**
   * Makes `rpId` the setting, on the person's click (same rule as grant()): asks for its host
   * permission first and stores it only when Chrome grants it, so a refused permission leaves the
   * rpId as it was. Then gives back the permission of the rpId it replaces, which is no longer used.
   */
  async choose(rpId: string, previous: string): Promise<Grant> {
    const grant = await this.grant(rpId);
    if (grant !== "granted" || this.chrome.storage === undefined) {
      return grant === "granted" ? "error" : grant;
    }
    try {
      await this.chrome.storage.local.set({ [RP_ID_KEY]: rpId });
    } catch {
      return "error";
    }
    if (previous !== "" && previous !== rpId) {
      try {
        await this.chrome.permissions?.remove({ origins: [permissionPattern(previous)] });
      } catch {
        // A permission left behind is unused: the page signs only under the stored rpId.
      }
    }
    return "granted";
  }

  // ---- native messaging (CHANNELS.md §5) ----

  /** True while Chrome holds the optional "nativeMessaging" permission for the extension. */
  async nativeAllowed(): Promise<boolean> {
    if (this.chrome.permissions === undefined) {
      return false;
    }
    try {
      return await this.chrome.permissions.contains({ permissions: [NATIVE_PERMISSION] });
    } catch {
      return false;
    }
  }

  /**
   * Asks Chrome for "nativeMessaging". Same rule as grant(): call it in a click handler, with
   * nothing awaited before it. Chrome asks the person ("Communicate with cooperating native
   * applications") unless it is already held.
   */
  allowNative(): Promise<Grant> {
    if (this.chrome.permissions === undefined) {
      return Promise.resolve("error");
    }
    try {
      return this.chrome.permissions.request({ permissions: [NATIVE_PERMISSION] }).then(
        (granted) => (granted ? "granted" : "refused"),
        () => "error",
      );
    } catch {
      return Promise.resolve("error");
    }
  }

  /** True when chrome.runtime.connectNative is there (Chrome adds it once the permission is held). */
  canConnectNative(): boolean {
    return typeof this.chrome.runtime.connectNative === "function";
  }

  /** chrome.runtime.connectNative(host). Throws when the function is not there. */
  connectNative(host: string): PortLike {
    const connect = this.chrome.runtime.connectNative;
    if (typeof connect !== "function") throw new Error("no native messaging");
    return connect.call(this.chrome.runtime, host);
  }

  /** chrome.runtime.lastError's words, read inside a port's onDisconnect. */
  lastError(): string | undefined {
    try {
      const message = this.chrome.runtime.lastError?.message;
      return typeof message === "string" ? message : undefined;
    } catch {
      return undefined;
    }
  }

  /** True when this page is the toolbar icon's popup. */
  inPopup(self: unknown): boolean {
    try {
      return this.chrome.extension?.getViews?.({ type: "popup" }).includes(self) ?? false;
    } catch {
      return false;
    }
  }

  /** Opens sign.html, with no request, in a tab of its own. */
  async openInTab(): Promise<boolean> {
    try {
      await this.chrome.tabs?.create({ url: this.chrome.runtime.getURL("sign.html") });
      return this.chrome.tabs !== undefined;
    } catch {
      return false;
    }
  }
}

/** True when this page runs from a Chrome extension package rather than a web deployment. */
export function isExtensionPage(protocol: string): boolean {
  return protocol === "chrome-extension:";
}

/**
 * The extension's settings when the page runs in the extension, null on the web. In an extension
 * whose `chrome` object lacks the runtime id the settings still exist and read as no rpId.
 */
export function extensionSettings(protocol: string, chrome: unknown): ExtensionSettings | null {
  if (!isExtensionPage(protocol)) {
    return null;
  }
  const c = chrome as Partial<ChromeLike> | undefined;
  const id = typeof c?.runtime?.id === "string" ? c.runtime.id : "";
  // connectNative and lastError are read from Chrome's own runtime object each time: Chrome adds
  // connectNative when the permission is granted, and sets lastError inside a listener.
  const live = c?.runtime;
  return new ExtensionSettings({
    runtime: {
      id,
      getURL: (path) => (typeof c?.runtime?.getURL === "function" ? c.runtime.getURL(path) : path),
      get connectNative() {
        return typeof live?.connectNative === "function" ? (host: string) => live.connectNative!(host) : undefined;
      },
      get lastError() {
        return live?.lastError;
      },
    },
    storage: c?.storage,
    permissions: c?.permissions,
    tabs: c?.tabs,
    extension: c?.extension,
  });
}
