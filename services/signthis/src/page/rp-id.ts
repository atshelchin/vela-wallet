// Which rpId the page signs for on the web (DEPLOY.md §2), as pure rules: no DOM here.
//
// The request names the rpId. The page signs for it when its host is that domain or a name under
// it, label by label (signthis.getvela.app signs for getvela.app; evilgetvela.app does not). A
// request that names none is signed for the host name, and so is one that names the host name.
// Any other rpId must be a domain by the rule below; anything else is wrong_rp / rp_id_differs.
//
// This gives a host nothing it did not have: WebAuthn lets any page on that host use those rpIds,
// so the keys the page can reach are fixed by where its files are put, not by the request.
//
// The Chrome extension does not use these rules: its rpId is the person's setting (settings.ts).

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
 * null when it may not: the core then answers wrong_rp / rp_id_differs (core PageRpId).
 */
export function webRpId(named: string | undefined, host: string): string | null {
  if (named === undefined || named === host) return host;
  return isDomainRpId(named) && hostUnder(host, named) ? named : null;
}

/**
 * The rpId to name on the first screen, whose passkeys sign, or null (SPEC §4): when the rpId is
 * not the page's host name. For `create` the slip already leads with the passkey's site, so a line
 * would say it twice.
 */
export function passkeysLine(method: "create" | "get", rpId: string, host: string): string | null {
  return method === "get" && rpId !== host ? rpId : null;
}
