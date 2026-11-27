// The rpId of the Chrome extension deployment (DEPLOY.md §1.3, §2), as pure rules: what the
// person may type, which host permission it needs, and where a request stands before signing.
//
// On the web the rpId is the page's host name and none of this applies. In the extension the
// rpId is a setting: `getvela.app` until the person chooses another. Chrome lets an extension
// page use a web rpId only while the extension holds host permission for https://<rpId>
// (Chrome 122 and later); the page asks for it on a click and never takes an rpId from a request.
//
// No DOM and no chrome.* here: extension.ts reads and writes the setting, settings-view.ts draws it.

/** The rpId the extension uses until the person sets another: Vela Wallet's domain. */
export const DEFAULT_RP_ID = "getvela.app";

/** The chrome.storage.local key that holds an rpId the person chose. Absent: DEFAULT_RP_ID. */
export const RP_ID_KEY = "rpId";

/** Why a typed rpId is not accepted. */
export type RpIdProblem =
  /** Nothing typed. */
  | "empty"
  /** A scheme, a path, a port, a space or another character a host name cannot hold. */
  | "not_a_host"
  /** One label only ("localhost", "com"). */
  | "single_label"
  /** An IPv4 address (the last label is all digits). */
  | "ip_address"
  /** Over 253 characters, or a label over 63. */
  | "too_long";

const LABEL = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;

/**
 * Reads what the person typed as an rpId: a lowercase DNS host name of two labels or more, letters
 * a–z, digits and inner hyphens, an internationalised name in its xn-- form. Surrounding spaces
 * and capitals are forgiven; nothing else is changed. The rule is the one the AirKeys phone applies
 * to an rpId (AirKeys PROTOCOL §9.5: a lowercase domain name, not an IP address), with one label refused: Chrome lets an
 * extension claim a web rpId only through an https host permission, and refuses a public suffix.
 * Whether the name is a public suffix (e.g. "co.uk") is Chrome's to decide: it then refuses the
 * ceremony, and the page reports the platform's error.
 */
export function parseRpId(text: string): { rpId: string } | { problem: RpIdProblem } {
  const name = text.trim().toLowerCase();
  if (name === "") {
    return { problem: "empty" };
  }
  const labels = name.split(".");
  if (!labels.every((label) => LABEL.test(label))) {
    return { problem: "not_a_host" };
  }
  if (name.length > 253 || labels.some((label) => label.length > 63)) {
    return { problem: "too_long" };
  }
  if (labels.length < 2) {
    return { problem: "single_label" };
  }
  if (/^[0-9]+$/.test(labels[labels.length - 1]!)) {
    return { problem: "ip_address" };
  }
  return { rpId: name };
}

/** True for an rpId the extension accepts (parseRpId leaves it unchanged). */
export function isRpId(value: unknown): value is string {
  if (typeof value !== "string") {
    return false;
  }
  const parsed = parseRpId(value);
  return "rpId" in parsed && parsed.rpId === value;
}

/**
 * The host permission an rpId needs, as a match pattern. Chrome checks the extension's permission
 * for exactly `https://<rpId>` (a permission for a subdomain or a parent does not count), and
 * the manifest declares `https://*\/*` as optional so that any such pattern can be asked for.
 */
export function permissionPattern(rpId: string): string {
  return `https://${rpId}/*`;
}

/**
 * The stored value as the rpId in use: nothing stored is the default; a valid rpId is the person's
 * choice. Anything else (only a damaged store holds it) is no rpId at all, "", which the core
 * answers `wrong_rp` / `no_rp_id`: the page never falls back to the default on its own, because
 * another rpId is another set of keys.
 */
export function rpIdFromStorage(stored: unknown): { rpId: string; chosen: boolean } {
  if (stored === undefined) {
    return { rpId: DEFAULT_RP_ID, chosen: false };
  }
  return { rpId: isRpId(stored) ? stored : "", chosen: true };
}
