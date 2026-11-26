# SignThis deployment v1 (draft)

How the signing page's bytes are published so that they can be checked, which rpId a deployment uses, and what the whole design does and does not protect. The protocol itself is in [SPEC.md](SPEC.md).

## 1. Publishing and integrity

### 1.1 What a version is

```
sign.html
sign.<sha256>.js
sign.<sha256>.css
```

- `<sha256>` in a file name is the SHA-256 of that file, 64 hex digits.
- `sign.html` loads both files with Subresource Integrity (`integrity="sha256-…"`). The browser checks the hash before it runs anything and loads nothing on a mismatch.
- `sign.html` has no inline script, no inline event handler and no other subresource. Icons are inline SVG or `data:` URIs in the stylesheet.
- `sign.html` declares, in a `<meta>` element:

  ```
  default-src 'none'; script-src 'self'; style-src 'self'; img-src data:; base-uri 'none'; form-action 'none'
  ```

  A page with this policy cannot make a network request: no `fetch`, no WebSocket, no remote image, no font.

**The version hash `H` is the SHA-256 of `sign.html`.** Through SRI, `sign.html` pins the script and the stylesheet, so one `H` fixes every executable byte.

### 1.2 Web deployment

- Each version is published at `<base>/b/<H>/` and never changes (`Cache-Control: immutable`).
- No address means "the latest version that can sign". `<base>/` is only an index.
- `<base>/releases.json` lists every version: `H`, the three file names, the source commit, the date, and whether it is revoked.
- Every path MUST be served with `Content-Security-Policy: frame-ancestors 'none'` and `X-Frame-Options: DENY`. They cannot be set from inside the page.
- `<base>/b/` and `releases.json` MUST be served with `Access-Control-Allow-Origin: *`, so that a web requester can fetch a version and check its hash.
- The page MUST NOT be served with a `Permissions-Policy` that blocks the camera: it films the AirKeys reply.
- The page MUST NOT be served with `Cross-Origin-Opener-Policy`: it would cut the link to the page that opened it and break the postMessage channel.

**How the page knows its own `H`.** `H` cannot be written into the page without changing it, and the page cannot fetch itself. The page rebuilds the text of `sign.html` from the fixed template and the file names and `integrity` values of its own `<script>` and `<link>`, and hashes that. `signer.version` is therefore a label: a changed `sign.html` that loads the same script reports the original `H`.

### 1.3 Chrome extension deployment

- The package contains the same three files, **byte for byte**, so `H` is the same.
- Besides them it contains only `manifest.json` and icons. Settings are a view inside `sign.html`.
- The package contains no background script, no content script and no remote code.

### 1.4 Reproducible build

- The source is TypeScript with no third-party package. The build uses one pinned version of Bun and nothing else.
- No minification and no obfuscation. The output SHOULD be readable side by side with the source.
- The same commit MUST produce the same `H` on any machine.

### 1.5 What the requester does

- A requester ships a list of the `H` values it accepts and opens only those versions.
- Before it opens a web deployment, it SHOULD fetch `<base>/b/<H>/sign.html` and check that its SHA-256 is `H`.

## 2. rpId

| Deployment | rpId | `clientDataJSON.origin` |
| --- | --- | --- |
| Web | The host name of the deployment | `https://<host>` |
| Chrome extension | A domain the installer sets in the extension | `chrome-extension://<extension id>` |

- The extension needs host permission for that domain and asks for it when the rpId is set.
- An extension with no rpId answers every request with `wrong_rp`.
- A passkey belongs to its rpId. **Another rpId is another set of keys.** AirKeys is the exception: its key comes from the phrase and the nickname, so it is the same under every rpId ([AIRKEYS.md](AIRKEYS.md)).
- Under one rpId, a web deployment and an extension use the same keys.

## 3. What this design does and does not protect

| Threat | Defence | What remains |
| --- | --- | --- |
| Poisoned dependency | No runtime dependency; the build depends on Bun only | Bun itself; found by reproducible builds and independent rebuilds |
| Files replaced on the server | Content-addressed versions; SRI; the requester checks `H` first | The browser fetches again after the requester's check. A web deployment cannot detect a swap between the two; an extension is not exposed to this |
| Domain taken over | None | The new owner can serve any page and ask the keys of that rpId to sign. **For a high-value account, use the extension with an rpId on a domain you control** |
| Shown ≠ signed | The page builds the challenge from the values it shows (SPEC §4) | — |
| Shown but not understood | Opaque marks and recognised shapes (SPEC §4) | A shape the page does not recognise is shown in full but not explained. An opaque value is marked, not decoded. The person may ask an explainer (SPEC §4.1) |
| A phishing site uses the real page | The page shows the signed content and the verified origin; deployments MAY restrict origins | A person can still approve a clearly shown malicious transaction |
| Another app registers the same `signthis-<app>` scheme | The requester verifies every answer | It can intercept an answer (the requester waits forever). It cannot forge one |
| Data exfiltration from an injected page | The CSP is inside the hashed bytes | — |
| A false page asks AirKeys to sign ([AIRKEYS.md](AIRKEYS.md)) | The key never touches a network; the phone shows the rpId and the hash digits | AirKeys signs a hash it cannot read, and no browser binds its keys to a domain. Any page the person films can obtain a signature, so the page must be a trusted version |

A page cannot prove that it was not replaced. Proof comes from outside it: the requester's check, the fixed bytes of an extension package, and a rebuild that anyone can do.
