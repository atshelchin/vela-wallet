// Which rpId the page signs for on the web (DEPLOY.md §2), as pure rules: no DOM here.
//
// A web page signs only for its own host name (SIGNTHIS-PROTOCOL-002). A request that names none
// is signed for the host name, and so is one that names the host name. Any other rpId is
// wrong_rp / rp_id_differs before anything is shown or asked: a domain the host is under too,
// although WebAuthn would let the page use it (signthis.getvela.app does not sign for
// getvela.app). The passkeys of such a parent domain are reached through the Chrome extension,
// whose rpIds are the person's setting (settings.ts); the page says so (parentRpId).

import { parseRpId } from "./settings.ts";

/** Special-use top-level names (RFC 6761, RFC 6762, RFC 7686; ICANN's .internal): never a domain's rpId. */
const SPECIAL_TLDS = new Set(["localhost", "local", "test", "example", "invalid", "onion", "internal", "arpa"]);

/**
 * True when `host` is `rpId` or a name under it, label by label: `signthis.getvela.app` and
 * `getvela.app` are under `getvela.app`; `evilgetvela.app` and `getvela.app.evil` are not. Both
 * are taken as they are (a browser reports a host name in lowercase): nothing is folded or trimmed.
 */
export function hostUnder(host: string, rpId: string): boolean {
  return host === rpId || host.endsWith(`.${rpId}`);
}

/**
 * True for an rpId that is a domain: written exactly, in lowercase, a DNS name of two labels or
 * more (letters a–z, digits, inner hyphens; an internationalised name in its xn-- form), not an IP
 * address (settings.ts parseRpId: the extension's and the AirKeys phone's rule), and not a
 * special-use name such as `localhost` or `x.test`. Whether it is a public suffix (`co.uk`) cannot
 * be told without the Public Suffix List, which the page does not carry: the browser refuses it.
 */
export function isDomainRpId(rpId: string): boolean {
  const parsed = parseRpId(rpId);
  return "rpId" in parsed && parsed.rpId === rpId && !SPECIAL_TLDS.has(rpId.split(".").at(-1)!);
}

/**
 * The rpId the page on `host` signs for, given the rpId the request names (undefined: none), or
 * null when it may not: the core then answers wrong_rp / rp_id_differs (core PageRpId). Only the
 * host name (SIGNTHIS-PROTOCOL-002; under -001 a domain the host is under was signed for too).
 */
export function webRpId(named: string | undefined, host: string): string | null {
  return named === undefined || named === host ? host : null;
}

/**
 * True when `named` is a domain that `host` is under, other than the host name: an rpId the browser
 * would let the page use, which the page refuses all the same. Its passkeys sign in the Chrome
 * extension, and the page's words after the refusal say so.
 */
export function parentRpId(named: string | undefined, host: string): named is string {
  return named !== undefined && named !== host && isDomainRpId(named) && hostUnder(host, named);
}

/**
 * The rpId to name on the first screen, whose passkeys sign, or null (SPEC §4): when the rpId is
 * not the page's host name. For `create` the slip already leads with the passkey's site, so a line
 * would say it twice.
 */
export function passkeysLine(method: "create" | "get", rpId: string, host: string): string | null {
  return method === "get" && rpId !== host ? rpId : null;
}
