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
//   chrome.permissions      host permission for that rpId, asked for on the person's click
//   chrome.tabs.create      opens sign.html in a tab when the toolbar icon shows it as a popup
//
// The page never takes an rpId from a request, and never falls back to its own host name (in an
// extension that is the extension id).

/// <reference lib="dom" />

import { permissionPattern, RP_ID_KEY, rpIdFromStorage } from "./settings.ts";

/** The parts of the `chrome` object the page uses. Tests pass a stand-in. */
export interface ChromeLike {
  runtime: { id: string; getURL(path: string): string };
  storage?: {
    local: {
      get(key: string): Promise<Record<string, unknown>>;
      set(items: Record<string, unknown>): Promise<void>;
    };
  };
  permissions?: {
    contains(permissions: { origins: string[] }): Promise<boolean>;
    request(permissions: { origins: string[] }): Promise<boolean>;
    remove(permissions: { origins: string[] }): Promise<boolean>;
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
  return new ExtensionSettings({
    runtime: { id, getURL: (path) => (typeof c?.runtime?.getURL === "function" ? c.runtime.getURL(path) : path) },
    storage: c?.storage,
    permissions: c?.permissions,
    tabs: c?.tabs,
    extension: c?.extension,
  });
}
