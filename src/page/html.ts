// sign.html, the one document of a version (DEPLOY.md §1.1).
//
// The build writes these bytes; the page rebuilds the same bytes from its own <script> and <link>
// attributes to learn its version hash H = SHA-256(sign.html) without loading anything (see version.ts).
// So this function is the only place the document is written, and it must stay byte-exact.

/** The policy of DEPLOY.md §1.1, verbatim. `frame-ancestors` cannot be set in a <meta>; see the _headers file. */
export const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src data:; base-uri 'none'; form-action 'none'";

export interface Assets {
  /** File name of the script, e.g. "sign.<sha256>.js". */
  js: string;
  /** Its Subresource Integrity value, "sha256-<base64>". */
  jsIntegrity: string;
  css: string;
  cssIntegrity: string;
}

const SAFE_NAME = /^sign\.[0-9a-f]{64}\.(js|css)$/;
const SAFE_INTEGRITY = /^sha256-[A-Za-z0-9+/]{43}=$/;

/** The bytes of sign.html as text. Only names and integrity values of the build's own shape are accepted. */
export function signHtml(assets: Assets): string {
  for (const name of [assets.js, assets.css]) {
    if (!SAFE_NAME.test(name)) {
      throw new Error(`unexpected asset name: ${name}`);
    }
  }
  for (const integrity of [assets.jsIntegrity, assets.cssIntegrity]) {
    if (!SAFE_INTEGRITY.test(integrity)) {
      throw new Error(`unexpected integrity value: ${integrity}`);
    }
  }
  return [
    "<!DOCTYPE html>",
    '<html lang="en">',
    "<head>",
    '<meta charset="utf-8">',
    `<meta http-equiv="Content-Security-Policy" content="${CSP}">`,
    '<meta name="referrer" content="no-referrer">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    '<meta name="color-scheme" content="light dark">',
    "<title>SignThis</title>",
    `<link rel="stylesheet" href="${assets.css}" integrity="${assets.cssIntegrity}">`,
    `<script src="${assets.js}" integrity="${assets.jsIntegrity}" defer></script>`,
    "</head>",
    "<body>",
    '<main id="app"><noscript>SignThis needs JavaScript to show and sign a request.</noscript></main>',
    "</body>",
    "</html>",
    "",
  ].join("\n");
}
