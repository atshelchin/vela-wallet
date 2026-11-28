# SignThis deployment v1 (draft)

How the signing page's bytes are published so that they can be checked, which rpId a deployment uses, and what the whole design does and does not protect. The protocol itself is in [SPEC.md](SPEC.md).

**Use your own domain.** signthis.dev is a demonstration. A passkey belongs to its rpId, and whoever controls that domain can serve a page that asks those keys to sign. Your passkeys are in your own hands only under a domain you control: deploy the page there (§1.2), or install the Chrome extension (§1.3) and set that domain as its rpId (§2).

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

The same three files run on the web and in the extension. The page finds out where it runs when it runs.

### 1.2 Web deployment

- Each version is published at `<base>/b/<H>/` and never changes (`Cache-Control: immutable`).
- Every response carries `Cache-Control: no-transform`: a network in front of the host must not change a byte. Some add a script to every page for their own statistics (Cloudflare's Web Analytics does when it is switched on for the domain). The page's CSP keeps such a script from running, but the bytes a browser receives would no longer be the bytes that were hashed. Switch such features off for the host as well.
- No address means "the latest version that can sign". `<base>/` is only an index.
- `<base>/releases.json` lists every version: `H`, the three file names, the source commit, the date, and whether it is revoked.
- Every path MUST be served with `Content-Security-Policy: frame-ancestors 'none'` and `X-Frame-Options: DENY`. They cannot be set from inside the page.
- `<base>/b/` and `releases.json` MUST be served with `Access-Control-Allow-Origin: *`, so that a web requester can fetch a version and check its hash.
- The page MUST NOT be served with a `Permissions-Policy` that blocks the camera: it films the AirKeys reply.
- The page MUST NOT be served with `Cross-Origin-Opener-Policy`: it would cut the link to the page that opened it and break the postMessage channel.

**How the page knows its own `H`.** `H` cannot be written into the page without changing it, and the page cannot fetch itself. The page rebuilds the text of `sign.html` from the fixed template and the file names and `integrity` values of its own `<script>` and `<link>`, and hashes that. `signer.version` is therefore a label: a changed `sign.html` that loads the same script reports the original `H`.

**Deploy your own.**

1. Build with the pinned Bun (`packageManager` in `package.json`): `bun run build`. Options: `--outdir <dir>` (default `dist/`); `--explainer <https origin>` (default `https://elume.dev`; it is compiled in, so another explainer is another `H`); a deployment's own options (§1.6). `--page-origin` affects only this repository's demo site, never `H`.
2. Upload `b/<H>/` (the three files) and `releases.json`. The rest of the output (`index.html`, `docs/`, `s/`) is this repository's site and is not needed; `--no-site` leaves it out. A deployment MAY serve it too. On any host but `signthis.dev` the site says, under its bar on every page and in the homepage's section about domains, that it is that domain's own deployment and not the official site, and its demo opens the deployment's own page: a passkey created there is a real passkey of the deployment's rpId.
3. Serve every file at its exact path, `sign.html` included, with no redirect to a path without `.html`: a requester fetches `…/b/<H>/sign.html` from another origin, and a redirect breaks that check. Cloudflare Pages always redirects `.html` away, so it does not fit; a Cloudflare Worker that serves the files with `html_handling: "none"` does (this repository's `wrangler.jsonc`).
4. Serve the headers above. The build writes them to `_headers` (the format of Cloudflare's static assets and of Netlify); on another host, set the same ones.
5. The rpId is the host name, or a domain the host is under when the build fixes it (§1.6, §2). Another rpId is another set of keys, so choose it once.
6. Give the wallets that use it the `H` they should accept (§1.5).

### 1.3 Chrome extension deployment

- The package contains the same three files, **byte for byte**, so `H` is the same.
- Besides them it contains only `manifest.json` and icons. Settings are a view inside `sign.html`.
- The package contains no background script, no content script and no remote code.

Its `manifest.json` (Manifest V3) asks for as little as it can:

| Key | Value | Why |
| --- | --- | --- |
| `permissions` | `storage` | Keeps the rpId (`chrome.storage.local`). Shows no install warning |
| `optional_host_permissions` | `https://*/*` | Lets the page ask, on a click, for the one `https://<rpId>/*` Chrome requires (§2). Nothing is granted at install |
| `web_accessible_resources` | `sign.html`, for every site | A requester opens it (CHANNELS.md). Its script and stylesheet need not be listed |
| `content_security_policy.extension_pages` | The policy of §1.1 plus `frame-ancestors 'none'` | No site can frame the page |
| `action.default_popup`, `options_ui` | `sign.html` | The toolbar icon and the extension's options open the settings in a tab |
| `minimum_chrome_version` | `122` | The first Chrome that lets an extension use a web rpId |
| `key` | The public key of `extension.pub` | Fixes the extension id (below) |

**Build.** `bun run build:extension` writes `dist/extension/` and `dist/signthis-extension.zip` (the same files, as one archive), and prints the extension id. Options: `--outdir`, `--explainer` (as in §1.2: it must match the web build for the same `H`), `--version`, `--key` (instead of `extension.pub`). `bun run build` empties `dist/`, so build the extension after it.

**The extension id.** The origin `chrome-extension://<id>` is written into every `clientDataJSON` and is what a requester pins, so everyone who installs a release must get the same id. Chrome derives the id from a public key: the SHA-256 of the key's bytes (DER SubjectPublicKeyInfo), its first 16 bytes, each hex digit written as a letter, `0`–`f` as `a`–`p`.

| Installed from | The id comes from |
| --- | --- |
| The Chrome Web Store | The store's key for the item |
| A folder, with `key` in the manifest | That key |
| A folder, without `key` | The folder's path: it differs on every machine |

A release MUST therefore carry the public key. This repository's is `extension.pub` at its root (base64 of the DER SubjectPublicKeyInfo, one line, RSA 2048), and its releases have the id **`akjipodoldpmankbgdefhiljmfjeemhl`**. Only the public key is in the repository; the owner keeps the private key elsewhere. Loading a folder needs only the public key; the private key would only sign a `.crx`. To deploy a fork under an id of your own, make a key pair with `openssl` (on a Mac as it comes) and replace `extension.pub`:

```sh
openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out extension-key.pem   # private: never in the repository
openssl pkey -in extension-key.pem -pubout -outform DER | base64 > extension.pub     # public: commit this
base64 -d -i extension.pub | openssl dgst -sha256 -binary | head -c 16 | xxd -p | tr 0-9a-f a-p   # its id
```

**What the id proves.** It names the extension a person chose to load, not its bytes. The `key` is public and Chrome does not check that a folder's `key` belongs to anyone: anyone can build a different package with the same `key` and load it unpacked under the same id, in their own browser. What proves the bytes is `H`: the package holds the web build's three files byte for byte, the build is reproducible (§1.4), so anyone can rebuild a release and compare, and a requester can fetch `chrome-extension://<id>/sign.html` and compare its SHA-256 with the `H` values it accepts (§1.5).

**Install from a folder.**

1. `bun run build:extension`, or unpack a release zip.
2. Open `chrome://extensions`, turn on Developer mode, choose "Load unpacked" and pick `dist/extension`.
3. Click the toolbar icon. `sign.html` opens in a tab and shows the rpId: `getvela.app` until you set another (§2).
4. Choose "Allow getvela.app", or set a domain you control. Chrome then asks to let the extension "Read and change your data on" that domain. This is how Chrome words the permission it requires before an extension may use that domain's passkeys: the page makes no network request (its policy forbids it) and the package has no script that could read a site.

**The Chrome Web Store.** SignThis is not published there: a release is installed from a folder, under the id above. (A store item would have the id of the store's key instead.)

**What the person is asked.** Installing asks for nothing. The first use asks for the host permission of the rpId. Filming an AirKeys reply asks for the camera ("SignThis wants to use available cameras").

### 1.4 Reproducible build

- The source is TypeScript with no third-party package. The build uses one pinned version of Bun and nothing else.
- No minification and no obfuscation. The output SHOULD be readable side by side with the source.
- The same commit MUST produce the same `H` on any machine, and the same extension package and zip.

### 1.5 What the requester does

- A requester ships a list of the `H` values it accepts and opens only those versions.
- Before it opens a web deployment, it SHOULD fetch `<base>/b/<H>/sign.html` and check that its SHA-256 is `H`.
- For the extension it pins the origin `chrome-extension://<id>` and the `H` values it accepts. It MAY fetch `chrome-extension://<id>/sign.html` from its own page and check its SHA-256. That proves which version is installed; it does not prove what else the package holds, nor where it came from.
- A person can compare an unpacked package with a build of the same commit, file by file.

### 1.6 A deployment's options

A web deployment MAY fix, at build time, the rpId it signs for (§2) and the requesters it knows ([CHANNELS.md](CHANNELS.md) §2.1). They are compiled into the script, in plain sight, so such a build has its own `H`. Without them the build is byte for byte the default one.

| Option | In a profile | Meaning |
| --- | --- | --- |
| `--rp-id <domain>` | `rpId` | The rpId: a domain the page's host is, or is under (§2) |
| `--known-origin <origin>`, repeatable | `knownOrigins` | A postMessage requester, exactly as the browser reports it: `https://…` or `chrome-extension://<id>` |
| `--known-app <name>`, repeatable | `knownApps` | A URL-channel app, the `a` of [CHANNELS.md](CHANNELS.md) §1 |
| `--others refuse\|warn` | `others` | What the page does for any other requester. Required with a list, refused without one |
| `--profile <file.json>` | | All of the above in one JSON object, with `explainer` and `about` (text, ignored). No other key; no deployment option beside it |
| `--dev-localhost` | | A development build: it also runs on `http://localhost`, `127.0.0.1` and `[::1]`, and may know `http://localhost` origins. Its own `H`: never deploy it |
| `--no-site` | | Writes only what a deployment serves: `b/<H>/`, `releases.json`, `_headers` |

What the build checks. The rpId is written exactly, in lowercase, and is a domain of two labels or more by the extension's rule (letters a–z, digits, inner hyphens, an internationalised name in its `xn--` form; not an IP address), and not a special-use name (`localhost`, `.local`, `.test`, `.example`, `.invalid`, `.onion`, `.internal`, `.arpa`). Whether it is a public suffix (`co.uk`) cannot be told without the Public Suffix List, which the build does not carry: the browser then refuses every ceremony. A known origin is exactly an origin, `https://` or `chrome-extension://` and 32 letters a–p; an app name is `[a-z0-9]{1,32}`; a name twice, a list without a policy or a policy without a list stops the build. The lists are sorted, so their order does not change `H`, and the same profile and commit give the same `H` on any machine.

A profile's `releases.json` lists the versions of `<profile>.releases.json` beside it, when there is one, not this repository's.

The Chrome extension takes none of these options (`build:extension` refuses them): its rpId is the person's setting (§2), its files are the default build's. A deployment's files loaded as an extension anyway are on a wrong host (§2) and sign nothing.

**A wallet's own deployment: Vela.** `deployments/getvela.json`:

```json
{ "rpId": "getvela.app",
  "knownOrigins": ["https://wallet.getvela.app", "https://getvela.app", "https://signthis.getvela.app", "chrome-extension://bjbdmnmpgcfkocfcfdocopkioacojkhl"],
  "knownApps": ["vela"],
  "others": "warn" }
```

From the repository's root:

```sh
bun run build.ts --profile deployments/getvela.json --outdir out-getvela
wrangler deploy --config deployments/getvela.wrangler.jsonc
```

Wrangler resolves the paths of a configuration from the folder it is in, so `deployments/getvela.wrangler.jsonc` names `../out-getvela`. The page is served at `https://signthis.getvela.app/b/<H>/sign.html` and signs with the passkeys of `getvela.app`. It is built with the site, so `https://signthis.getvela.app/` shows the homepage, marked as `getvela.app`'s own deployment; the deployment's own origin is known because the homepage's demo asks the page. The wallet's site and extension are known; the answer to a link from its apps returns to `signthis-vela://`; anyone else may ask, under a warning.

To try it locally, build with `--dev-localhost` into another directory, serve it with `SIGNTHIS_DIST=<dir> bun run dev/server.ts`, and open the harness with `?rp=getvela.app`. There every screen and answer can be tried except the ceremony itself, which the browser refuses because `getvela.app` is not the host's.

## 2. rpId

| Deployment | rpId | `clientDataJSON.origin` |
| --- | --- | --- |
| Web | The host name; or the domain the build fixes, which the host is or is under (§1.6) | `https://<host>` |
| Chrome extension | `getvela.app`, or a domain the person sets in the extension | `chrome-extension://akjipodoldpmankbgdefhiljmfjeemhl` (§1.3) |

- **A web deployment may fix its rpId to a domain its host is under.** WebAuthn lets a page use its own host name or a registrable suffix of it: `https://signthis.getvela.app` may sign with the passkeys of `getvela.app`. The page then checks where it runs: over https, on that domain or a name under it, label by label (`evilgetvela.app` is not under `getvela.app`). Anywhere else it says that it is on the wrong host, under its bar, and answers every request `wrong_rp` / `wrong_host` before it shows it.
- `clientDataJSON.origin` stays the page's own origin, `https://signthis.getvela.app`, not the rpId. A requester accepts that origin (SPEC §6).
- What it implies: every page on that domain, and on every name under it, can ask the same keys to sign (below); and moving the page to another rpId moves it to another set of keys.
- `getvela.app` is Vela Wallet's domain, where its passkeys live. With this default a Vela user signs with the passkeys they already have.
- Chrome lets an extension page use a web rpId only while the extension holds host permission for exactly `https://<rpId>` (Chrome 122 and later). A permission for a subdomain or for a parent domain does not count; an IP address or a public suffix is never accepted.
- The page asks for the permission on a click: when the person allows the rpId in use, when they set another, or when a request arrives and the permission is missing. Declining that request answers `wrong_rp` / `no_host_permission`.
- A request whose `rpId` differs from the extension's is answered `wrong_rp` / `rp_id_differs`, before anything is asked. A setting that cannot be read is no rpId: `wrong_rp` / `no_rp_id`. The page never takes an rpId from a request and never falls back to the default on its own.
- Changing the rpId is deliberate: the person types the domain, sees the change from one to the other, and confirms. The new rpId is stored only once Chrome grants its permission; the permission of the old one is given back.
- The domain needs to serve nothing, and need not even resolve: Chrome checks only the extension's permission. `/.well-known/webauthn`, `assetlinks.json` and `apple-app-site-association` play no part.
- A passkey belongs to its rpId. **Another rpId is another set of keys.** AirKeys is the exception: its key comes from the phrase and the nickname, so it is the same under every rpId ([AirKeys PROTOCOL §9.1](https://github.com/atshelchin/airkeys/blob/main/docs/PROTOCOL.md#9--passkeys--signthis-page--phone)).
- Under one rpId, a web deployment and an extension use the same keys.
- **Who can ask those keys to sign:** any page served from that domain, and any extension the person gave host permission for it. So whoever controls the domain, now or after it changes hands, can put up a page that asks for a signature, even when the person signs only through the extension. That is why the rpId must be a domain you control.

## 3. What this design does and does not protect

| Threat | Defence | What remains |
| --- | --- | --- |
| Poisoned dependency | No runtime dependency; the build depends on Bun only | Bun itself; found by reproducible builds and independent rebuilds |
| Files replaced on the server | Content-addressed versions; SRI; the requester checks `H` first | The browser fetches again after the requester's check. A web deployment cannot detect a swap between the two; an extension is not exposed to this |
| Domain taken over | None | The new owner can serve any page and ask the keys of that rpId to sign, also when the person uses the extension. **For a high-value account, use an rpId on a domain you control** |
| Shown ≠ signed | The page builds the challenge from the values it shows (SPEC §4) | — |
| Shown but not understood | Opaque marks and recognised shapes (SPEC §4) | A shape the page does not recognise is shown in full but not explained. An opaque value is marked, not decoded. The person may ask an explainer (SPEC §4.1) |
| A phishing site uses the real page | The page shows the signed content and the verified origin; a deployment MAY refuse the requesters it does not know, or warn about them ([CHANNELS.md](CHANNELS.md) §2.1) | A person can still approve a clearly shown malicious transaction |
| A deployment's page copied to another host | A page whose build fixes the rpId signs nothing off that domain (§2) | — |
| Another app registers the same `signthis-<app>` scheme | The requester verifies every answer | It can intercept an answer (the requester waits forever). It cannot forge one |
| Data exfiltration from an injected page | The CSP is inside the hashed bytes | — |
| Other bytes under the extension's id | Chrome installs one extension per id; the person chooses the folder they load | The `key` is public: whoever controls the browser can load other bytes under the same id. The id does not prove the bytes; the requester can check `H` (§1.5) |
| A site learns that the extension is installed | — | `sign.html` is web-accessible, so any page can fetch it and learn the installed version |
| A false page asks AirKeys to sign ([AirKeys PROTOCOL §9.9](https://github.com/atshelchin/airkeys/blob/main/docs/PROTOCOL.md#9--passkeys--signthis-page--phone)) | The key never touches a network; the phone shows the rpId and the hash digits | AirKeys signs a hash it cannot read, and no browser binds its keys to a domain. Any page the person films can obtain a signature, so the page must be a trusted version |

A page cannot prove that it was not replaced. Proof comes from outside it: the requester's check, the fixed bytes of an extension package, and a rebuild that anyone can do.
