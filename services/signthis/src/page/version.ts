// The page's own version hash H = SHA-256(sign.html) (DEPLOY.md §1.1), for `signer.version`.
//
// H cannot be written into sign.html (it would change H), nor into the script (sign.html pins the
// script's hash, so the script cannot contain a hash of sign.html). The CSP forbids fetching the
// document to hash it. Instead the page rebuilds its document: sign.html is fully determined by
// signHtml() and four attribute values — the script and stylesheet names and integrity values —
// which the page reads from its own <script> and <link> elements. Hashing that rebuild gives H.
//
// Like every signer.version, this is a label, not proof (SPEC §6): a modified sign.html that loads
// this same script would report the H of the unmodified one. The requester checks H itself
// before it opens a version (DEPLOY.md §1.5).

import { bytesToHex, sha256, utf8Encode } from "../core/index.ts";
import { type Assets, signHtml } from "./html.ts";

/** The H of the document these assets would produce, "0x"-prefixed hex. */
export function versionOf(assets: Assets): string {
  return bytesToHex(sha256(utf8Encode(signHtml(assets))));
}

/** The parts of `document` the computation reads. */
export interface DocumentLike {
  querySelector(selector: string): { getAttribute(name: string): string | null } | null;
}

/** `signer.version` of the running page, or null when it is not a built sign.html (e.g. during development). */
export function pageVersion(doc: DocumentLike): string | null {
  const script = doc.querySelector('head > script[src^="sign."][integrity]');
  const link = doc.querySelector('head > link[rel="stylesheet"][href^="sign."][integrity]');
  if (script === null || link === null) {
    return null;
  }
  try {
    return versionOf({
      js: script.getAttribute("src") ?? "",
      jsIntegrity: script.getAttribute("integrity") ?? "",
      css: link.getAttribute("href") ?? "",
      cssIntegrity: link.getAttribute("integrity") ?? "",
    });
  } catch {
    return null;
  }
}
