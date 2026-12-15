// The rpIds of the Chrome extension deployment (DEPLOY.md §1.3, §2), as pure rules: what the
// person may type, which host permission each needs, and which rpId a request is signed for.
//
// On the web the rpId is the page's host name and none of this applies. In the extension the
// rpIds are a setting, an ordered list: `getvela.app` and `signthis.getvela.app` until the person
// changes it. Chrome lets an extension page use a web rpId only while the extension holds a host
// permission that covers https://<rpId> (Chrome 122 and later); the page asks for the exact one of
// each rpId on a click. A request is signed for an rpId of the list only, never one it brings.
//
// No DOM and no chrome.* here: extension.ts reads and writes the setting, settings-view.ts draws it.

/** The rpIds the extension uses until the person changes them: Vela Wallet's two passkey domains. */
export const DEFAULT_RP_IDS: readonly string[] = ["getvela.app", "signthis.getvela.app"];

/** The chrome.storage.local key that holds the list the person chose. Absent: RP_ID_KEY, else the default. */
export const RP_IDS_KEY = "rpIds";

/** The key an earlier release kept one chosen rpId under: read as a list of that one. */
export const RP_ID_KEY = "rpId";

/** At most this many rpIds in the list (each is one host permission). */
export const MAX_RP_IDS = 16;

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
 * The host permission the page asks for an rpId, as a match pattern: exactly `https://<rpId>/*`.
 * Chrome lets the page use the rpId while any held pattern covers `https://<rpId>/`: this one, or a
 * wildcard such as `https://*.<parent>/*`, which also covers every other host under the parent. The
 * page asks only for exact patterns. A pattern for a parent alone (`https://<parent>/*`) or for a
 * name under the rpId does not cover it. The manifest declares `https://*\/*` as optional so that
 * any such pattern can be asked for.
 */
export function permissionPattern(rpId: string): string {
  return `https://${rpId}/*`;
}

/** The setting as read: the rpIds in use, in order, and whether the person chose them. */
export interface RpIds {
  rpIds: string[];
  chosen: boolean;
}

/**
 * The stored values as the rpIds in use. `list` is what RP_IDS_KEY holds, `single` what RP_ID_KEY
 * holds (an earlier release's one rpId). Nothing stored is the default; a valid list, or one valid
 * rpId, is the person's choice. Anything else (only a damaged store holds it) is no rpId at all,
 * [], which the core answers `wrong_rp` / `no_rp_id`: the page never falls back to the default on
 * its own, because another rpId is another set of keys.
 */
export function rpIdsFromStorage(list: unknown, single?: unknown): RpIds {
  if (list !== undefined) {
    const valid =
      Array.isArray(list) && list.length > 0 && list.length <= MAX_RP_IDS && list.every(isRpId) && new Set(list).size === list.length;
    return { rpIds: valid ? [...(list as string[])] : [], chosen: true };
  }
  if (single !== undefined) {
    return { rpIds: isRpId(single) ? [single] : [], chosen: true };
  }
  return { rpIds: [...DEFAULT_RP_IDS], chosen: false };
}

/**
 * The rpId a request is signed for in the extension (core PageRpId), or null: the one it names
 * when that is in the list; the first of the list when it names none. Any other: wrong_rp /
 * rp_id_differs. An empty list is no rpId at all (the caller passes "", wrong_rp / no_rp_id).
 */
export function extensionRpId(named: string | undefined, rpIds: readonly string[]): string | null {
  if (named === undefined) return rpIds[0] ?? null;
  return rpIds.includes(named) ? named : null;
}
