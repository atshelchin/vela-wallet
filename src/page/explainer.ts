// Handing a request to an explainer (SPEC §4.1): a link to <explainer>/inspect#r=<base64url(request)>,
// or the request bytes as a Lumen Code (lumen-code.ts). The page never loads anything from the
// explainer and never reads anything back; the person opens the link or films the code.
//
// The explainer's address is fixed at build time and is part of the hashed bytes. The build may
// set another one (build.ts --explainer); without it, the default below is used.

import { base64urlEncode } from "./base64url.ts";

declare const SIGNTHIS_EXPLAINER: string | undefined;

export const DEFAULT_EXPLAINER = "https://elume.dev";

/** The explainer's origin, e.g. "https://elume.dev": no path, no trailing slash. */
export const EXPLAINER: string = typeof SIGNTHIS_EXPLAINER === "string" ? SIGNTHIS_EXPLAINER : DEFAULT_EXPLAINER;

/** The file name of the request as a Lumen Code (SPEC §4.1). */
export const REQUEST_FILE = "signthis-request.json";

/** True for an explainer address the build accepts: an https origin and nothing else. */
export function isExplainerOrigin(text: string): boolean {
  try {
    const url = new URL(text);
    return url.protocol === "https:" && url.origin === text;
  } catch {
    return false;
  }
}

/** The link that hands these request bytes over, byte for byte. */
export function inspectUrl(explainer: string, requestBytes: Uint8Array): string {
  return `${explainer}/inspect#r=${base64urlEncode(requestBytes)}`;
}

/** The host name shown on the button, e.g. "elume.dev". */
export function explainerHost(explainer: string): string {
  return new URL(explainer).host;
}

/**
 * What the page calls the explainer on its button: the first label of its host name, capitalised
 * ("elume.dev" → "Elume"). Derived, so that a build with another explainer names no other one.
 */
export function explainerName(explainer: string): string {
  const label = new URL(explainer).hostname.split(".")[0] ?? "";
  return label.charAt(0).toUpperCase() + label.slice(1);
}
