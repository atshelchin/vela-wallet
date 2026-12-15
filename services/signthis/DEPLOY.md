# SignThis deployment v2

Part of SIGNTHIS-PROTOCOL-002 ([SPEC.md](SPEC.md), status). It differs from v1 in one rule: a web page signs only for its own host name (§2).

How the signing page's bytes are published so that they can be checked, which rpId a deployment uses, and what the whole design does and does not protect. The protocol itself is in [SPEC.md](SPEC.md).

**Use your own domain.** signthis.dev is a demonstration. A passkey belongs to its rpId, and whoever controls that domain can serve a page that asks those keys to sign. Your passkeys are in your own hands only under a domain you control: deploy the page there (§1.2), or install the Chrome extension (§1.3) and add that domain to its rpIds (§2).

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

- Each version is published at `<base>/b/<H>/` and never changes. Its script and stylesheet are served `Cache-Control: immutable`. `sign.html` is served `no-cache`: a browser asks for it again each time and gets a short "not modified" answer, so a copy that something changed on the way does not stay in that browser.
- Every response carries `Cache-Control: no-transform`: a network in front of the host must not change a byte. Some add a script to every page for their own statistics (Cloudflare's Web Analytics does when it is switched on for the domain). The page's CSP keeps such a script from running, but the bytes a browser receives would no longer be the bytes that were hashed. Switch such features off for the host as well.
- No address means "the latest version that can sign". `<base>/` is only an index.
- `<base>/releases.json` lists every version: `H`, the three file names, the source commit, the date, whether it is revoked, and `protocol`, the identifier of the rules it implements (`SIGNTHIS-PROTOCOL-002`; a version listed without one implements `SIGNTHIS-PROTOCOL-001`). The messages of both are the same; a requester tells which rules a page follows by its `H`, which it checks before it opens the page (§1.5) and which an answer reports as `signer.version`.
- Every path MUST be served with `Content-Security-Policy: frame-ancestors 'none'` and `X-Frame-Options: DENY`. They cannot be set from inside the page.
- `<base>/b/` and `releases.json` MUST be served with `Access-Control-Allow-Origin: *`, so that a web requester can fetch a version and check its hash.
- The page MUST NOT be served with a `Permissions-Policy` that blocks the camera: it films the AirKeys reply and a request from another device ([CHANNELS.md](CHANNELS.md) §3).
- The page MUST NOT be served with `Cross-Origin-Opener-Policy`: it would cut the link to the page that opened it and break the postMessage channel.

**How the page knows its own `H`.** `H` cannot be written into the page without changing it, and the page cannot fetch itself. The page rebuilds the text of `sign.html` from the fixed template and the file names and `integrity` values of its own `<script>` and `<link>`, and hashes that. `signer.version` is therefore a label: a changed `sign.html` that loads the same script reports the original `H`.

**Deploy your own.**

1. Build with the pinned Bun (`packageManager` in `package.json`): `bun run build`. It takes no option that belongs to a deployment (§1.6). Options: `--outdir <dir>` (default `dist/`); `--no-site` (below); `--explainer <https origin>` (default `https://elume.dev`; it is compiled in, so another explainer is another `H`, a version of its own and not a copy of a release); `--page-origin`, which affects only this repository's demo site, never `H`.
2. Upload `b/<H>/` (the three files) and `releases.json`. The rest of the output (`index.html`, `docs/`, `s/`) is this repository's site and is not needed; `--no-site` leaves it out. A deployment MAY serve it too: its files are the same on every host as well. On any host but `signthis.dev` the site's script says, under the bar of the pages it draws and in the homepage's section about domains, that this is a deployment on that host and not the official site. Its demo opens the deployment's own page and asks for the host name as rpId: a passkey created there is a real passkey of that host.
3. Serve every file at its exact path, `sign.html` included, with no redirect to a path without `.html`: a requester fetches `…/b/<H>/sign.html` from another origin, and a redirect breaks that check. Cloudflare Pages always redirects `.html` away, so it does not fit; a Cloudflare Worker that serves the files with `html_handling: "none"` does (this repository's `wrangler.jsonc`).
4. Serve the headers above. The build writes them to `_headers` (the format of Cloudflare's static assets and of Netlify); on another host, set the same ones.
5. The rpId is the host name (§2). So the host decides which passkeys the page can reach: put the page on the host whose passkeys it should use, and choose that once. Another host is another set of keys.
6. Give the wallets that use it the `H` they should accept (§1.5).

### 1.3 Chrome extension deployment

- The package contains the same three files, **byte for byte**, so `H` is the same.
- Besides them it contains only `manifest.json` and icons. Settings are a view inside `sign.html`.
- The package contains no background script, no content script and no remote code.

**Other extensions cannot change its page.** Measured on 2026-11-28 in Chromium 159, with a test extension holding `<all_urls>`, `scripting` and `debugger`. On the page served from a web host, all of its ways in worked: a content script in the isolated world, a content script in the main world at document start (it ran before the page's own script), `chrome.scripting.executeScript` and `insertCSS`, and `chrome.debugger`. On `chrome-extension://akjipodoldpmankbgdefhiljmfjeemhl/sign.html` its content scripts did not run, and `chrome.scripting` and `chrome.debugger` were refused with "Cannot access a chrome-extension:// URL of different extension". This is the main reason the extension exists (§3). Not measured: other browsers, Chromium-based or not. Not prevented: another extension can still navigate the tab away from the page, close it, or take a screenshot of it.

Its `manifest.json` (Manifest V3) asks for as little as it can:

| Key | Value | Why |
| --- | --- | --- |
| `permissions` | `storage` | Keeps the rpIds (`chrome.storage.local`). Shows no install warning |
| `optional_host_permissions` | `https://*/*` | Lets the page ask, on a click, for the exact `https://<rpId>/*` of each of its rpIds (§2). Nothing is granted at install |
| `optional_permissions` | `nativeMessaging` | Lets the page talk to a desktop app's host ([CHANNELS.md](CHANNELS.md) §5), asked for on a click the first time an app uses it. Nothing is granted at install |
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

A release MUST therefore carry the public key. SignThis's is `extension.pub`, beside this document (base64 of the DER SubjectPublicKeyInfo, one line, RSA 2048), and its releases have the id **`akjipodoldpmankbgdefhiljmfjeemhl`**. Only the public key is in the repository; the owner keeps the private key elsewhere. Loading a folder needs only the public key; the private key would only sign a `.crx`. To deploy a fork under an id of your own, make a key pair with `openssl` (on a Mac as it comes) and replace `extension.pub`:

```sh
openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out extension-key.pem   # private: never in the repository
openssl pkey -in extension-key.pem -pubout -outform DER | base64 > extension.pub     # public: commit this
base64 -d -i extension.pub | openssl dgst -sha256 -binary | head -c 16 | xxd -p | tr 0-9a-f a-p   # its id
```

**What the id proves.** It names the extension a person chose to load, not its bytes. The `key` is public and Chrome does not check that a folder's `key` belongs to anyone: anyone can build a different package with the same `key` and load it unpacked under the same id, in their own browser. What proves the bytes is `H`: the package holds the web build's three files byte for byte, the build is reproducible (§1.4), so anyone can rebuild a release and compare, and a requester can fetch `chrome-extension://<id>/sign.html` and compare its SHA-256 with the `H` values it accepts (§1.5).

**Install from a folder.**

1. `bun run build:extension`, or unpack a release zip.
2. Open `chrome://extensions`, turn on Developer mode, choose "Load unpacked" and pick `dist/extension`.
3. Click the toolbar icon. `sign.html` opens in a tab and shows the rpIds: `getvela.app` and `signthis.getvela.app` until you change them (§2).
4. Choose "Allow getvela.app, signthis.getvela.app", or add a domain you control. Chrome then asks to let the extension "Read and change your data on" those domains. This is how Chrome words the permission it requires before an extension may use that domain's passkeys: the page makes no network request (its policy forbids it) and the package has no script that could read a site.

**The Chrome Web Store.** SignThis is not published there: a release is installed from a folder, under the id above. (A store item would have the id of the store's key instead.)

**What the person is asked.** Installing asks for nothing. The first use asks for the host permissions of the rpIds. Filming an AirKeys reply or a request asks for the camera ("SignThis wants to use available cameras"). The first request from a desktop app asks to let the extension "Communicate with cooperating native applications".

**A desktop app's host** ([CHANNELS.md](CHANNELS.md) §5). An app that sends requests by native messaging installs one host manifest, named after its tag:

```json
{
  "name": "dev.signthis.example",
  "description": "Example's link to SignThis",
  "path": "/Applications/Example.app/Contents/MacOS/signthis-host",
  "type": "stdio",
  "allowed_origins": ["chrome-extension://akjipodoldpmankbgdefhiljmfjeemhl/"]
}
```

- `name` is `dev.signthis.<app>`, `<app>` the tag of the app's links (`[a-z0-9]{1,32}`). `allowed_origins` names the extension's origin, with its trailing `/`; a fork's own id is another origin.
- `path` is the host program, absolute. Chrome starts it with the caller's origin, `chrome-extension://<id>/`, as its first argument, and speaks to it on its standard input and output. The host SHOULD check that argument.
- The file is `dev.signthis.<app>.json` in Chrome's folder of hosts for the person: on macOS `~/Library/Application Support/Google/Chrome/NativeMessagingHosts/`, on Linux `~/.config/google-chrome/NativeMessagingHosts/`; on Windows a registry key `HKEY_CURRENT_USER\Software\Google\Chrome\NativeMessagingHosts\dev.signthis.<app>` whose default value is the file's path. Chrome looks in the folder `NativeMessagingHosts` of the profile it runs with, so a browser started with `--user-data-dir` has a folder of its own.
- Measured on 2026-11-29 in Chromium 159 (Playwright's build, headless) on macOS, with a throwaway profile and the test host `dev/native-host.ts` in its folder: the page states its version first; requests of 300 bytes and of 900 KB are answered on the connection; a message from the host over 1 MiB, a host that exits, no host of that name, a host whose manifest names another extension, and the page closing each end as CHANNELS.md §5 says. The page's own question before Chrome's was tried with the package as built; Chrome's prompt itself cannot be answered in a headless browser, so the rest ran with a copy whose manifest grants `nativeMessaging` at install (the page's three files unchanged). Not measured: Chrome's prompt, Windows, Linux, the system-wide folders, other browsers.

### 1.4 Reproducible build

- The source is TypeScript with no third-party package. The build uses one pinned version of Bun and nothing else.
- No minification and no obfuscation. The output SHOULD be readable side by side with the source.
- The same commit MUST produce the same `H` on any machine, and the same extension package and zip.

### 1.5 What the requester does

- A requester ships a list of the `H` values it accepts and opens only those versions.
- Before it opens a web deployment, it SHOULD fetch `<base>/b/<H>/sign.html` and check that its SHA-256 is `H`.
- For the extension it pins the origin `chrome-extension://<id>` and the `H` values it accepts. It MAY fetch `chrome-extension://<id>/sign.html` from its own page and check its SHA-256. That proves which version is installed; it does not prove what else the package holds, nor where it came from.
- A person can compare an unpacked package with a build of the same commit, file by file.

### 1.6 One build

There is one build, and every deployment serves it. A deployment is a copy of a release's files, `b/<H>/` and `releases.json`, served under the rules of §1.2; it is not a build of its own. `H` is therefore the same on every host that serves that release, and in the extension (§1.3).

Nothing in the files depends on where they are put. On the web the rpId comes from the host (§2). Who asks is stated from what the channel tells the page, not looked up in a list ([CHANNELS.md](CHANNELS.md) §2.1).

Anyone can compare one deployment with another, or with a release they built themselves (§1.4): fetch `<base>/b/<H>/sign.html` from each and compute its SHA-256. The same hash is the same page, because `sign.html` pins its script and stylesheet (§1.1).

A build with another explainer (`--explainer`) has another `H`. It is a different version, not a copy of a release.

**Vela's copy.** `deployments/getvela.wrangler.jsonc` serves the ordinary build at `https://signthis.getvela.app`. From this folder (`services/signthis`):

```sh
bun run build.ts --outdir out
wrangler deploy --config deployments/getvela.wrangler.jsonc
```

Wrangler resolves the paths of a configuration from the folder it is in, so `deployments/getvela.wrangler.jsonc` names `../out`, the same directory `wrangler.jsonc` deploys to `signthis.dev`. The page is served at `https://signthis.getvela.app/b/<H>/sign.html`, with the same `H` as on `signthis.dev`. Vela's new passkeys belong to `signthis.getvela.app`, the host itself, so the page signs with them. A request for `getvela.app`, the rpId of Vela's earlier passkeys, is refused there before anything is asked: those sign in the extension (§2).

## 2. rpId

| Deployment | rpId | `clientDataJSON.origin` |
| --- | --- | --- |
| Web | The host name. A request that names another rpId is refused | `https://<host>` |
| Chrome extension | One of the extension's rpIds, a list the person sets: `getvela.app` and `signthis.getvela.app` until they change it. The request's `rpId` when it is in the list; without one, the first of the list | `chrome-extension://akjipodoldpmankbgdefhiljmfjeemhl` (§1.3) |

- **On the web, the page signs for its own host name only.** A request without `rpId`, or that names the host name exactly, is signed for the host name. A request that names any other rpId is answered `wrong_rp` / `rp_id_differs` before anything is shown or asked, and so is one that names a domain the host is under, although WebAuthn would let the page use it: `https://signthis.getvela.app` does not sign for `getvela.app`. For such a domain the page says that its passkeys sign in the Chrome extension.
- **Why the page refuses what the browser allows.** WebAuthn lets a page use its host name or a registrable suffix of it. A page that signed for a parent domain would be a way to two sets of keys, its host's and the parent's, and the parent's passkeys are those every other host under the parent can also ask. Under this protocol a web page reaches one set of keys, its host's. A parent domain's passkeys are reached through the extension, whose rpIds the person chose (below). (Under v1, SIGNTHIS-PROTOCOL-001, a web page also signed for a domain its host is under.)
- **This is the page's rule, not the browser's.** Any other page served from the host, and a changed page, can still ask the parent's passkeys to sign: the browser allows it. The rule binds the pinned release, which a requester checks by its `H` before it opens it (§1.5), and the requester checks `signer.rpId` and the rpId hash at the start of `authenticatorData` (SPEC §6).
- In the extension the rpId is never the page's host name, so its first screen says whose passkeys sign (SPEC §4).
- `clientDataJSON.origin` is the page's own origin: `https://<host>` on the web, the extension's origin in the extension. A requester accepts that origin (SPEC §6).
- What it implies: every page on that host, and on every name under it, can ask the same keys to sign (below); and moving the page to another host moves it to another set of keys.
- `getvela.app` and `signthis.getvela.app` are Vela Wallet's domains, where its passkeys live. With this default a Vela user signs with the passkeys they already have, of either domain.
- Chrome lets an extension page use a web rpId only while the extension holds a host permission whose match pattern covers `https://<rpId>/` (Chrome 122 and later). The exact pattern `https://<rpId>/*` does; so does a wildcard pattern that covers the host, such as `https://*.getvela.app/*`, which covers `getvela.app` itself and every name under it. A pattern for a parent domain alone (`https://getvela.app/*` for `signthis.getvela.app`) or for a name under the rpId alone does not. An IP address or a public suffix is never accepted. Measured in Chromium 159 (Vela spec 114). The page asks only for exact patterns, one per rpId: a wildcard would also cover every other host under that domain, now and later.
- The page asks for the permissions on a click: when the person allows the rpIds in use (those not yet allowed, in one Chrome prompt), when they add one, or when a request arrives and its rpId's permission is missing. Declining that request answers `wrong_rp` / `no_host_permission`.
- In the extension, a request whose `rpId` is not one of the extension's is answered `wrong_rp` / `rp_id_differs`, before anything is asked. A setting that cannot be read is no rpId: `wrong_rp` / `no_rp_id`. There the page signs only for an rpId of the list, never one a request brings, and never falls back to the default on its own.
- Changing the rpIds is deliberate: the person types a domain, sees it, and confirms; it is added only once Chrome grants its permission, and no other rpId's permission is touched. Removing one is confirmed too, and gives its permission back. The list is never empty.
- An extension that kept one rpId (an earlier release) keeps it: that one is its list.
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
| A phishing site uses the real page | The page shows the signed content and the verified origin, states where the request comes from when that origin is not a site of the rpId, and cautions when the request came by a link, which anyone can make ([CHANNELS.md](CHANNELS.md) §2.1) | A person can still approve a clearly shown malicious transaction |
| The page copied to another host | It signs only for that host's name (§2): a copy cannot reach the keys of another domain, its parent's included | — |
| Another app registers the same `signthis-<app>` scheme | The requester verifies every answer | It can intercept an answer (the requester waits forever). It cannot forge one |
| Data exfiltration from an injected page | The CSP is inside the hashed bytes | — |
| A browser extension that can change the page | On a web deployment, none: no web page can defend against this. The page says when it sees that something changed it (SPEC §4.4), but sees only some changes. The extension's page cannot be changed by other extensions (§1.3) | On a web deployment, an extension the person gave access to the site can change what the page shows and replace the function the page calls to ask the passkey, so that the passkey signs something else. It runs before the page, in the same world, so nothing the page checks afterwards can be trusted against an extension that means harm. The same is true of every web wallet. Places without this exposure: the Chrome extension; a phone's system browser session, which runs no desktop extensions; a browser profile or private window where extensions do not run; an account that also needs a key outside the browser, such as a second owner on AirKeys |
| Other bytes under the extension's id | Chrome installs one extension per id; the person chooses the folder they load | The `key` is public: whoever controls the browser can load other bytes under the same id. The id does not prove the bytes; the requester can check `H` (§1.5) |
| A site learns that the extension is installed | — | `sign.html` is web-accessible, so any page can fetch it and learn the installed version |
| A code to film or a text to paste made by someone else ([CHANNELS.md](CHANNELS.md) §3.3, §4) | The page says that anyone can show it a code or give a text, and shows what is signed | A person can still approve a clearly shown request they did not mean |
| A program installs a host under another app's name ([CHANNELS.md](CHANNELS.md) §5) | The requester verifies every answer | That program can send requests in that app's name and receive their answers. It cannot forge an answer, and a program the person runs can already read their files |
| A site opens the extension with `#ch=native` | The page asks before Chrome gives the permission; the host sends a request only when its app has one | Chrome starts the app's host. The site receives nothing |
| A false page asks AirKeys to sign ([AirKeys PROTOCOL §9.9](https://github.com/atshelchin/airkeys/blob/main/docs/PROTOCOL.md#9--passkeys--signthis-page--phone)) | The key never touches a network; the phone shows the rpId and the hash digits | AirKeys signs a hash it cannot read, and no browser binds its keys to a domain. Any page the person films can obtain a signature, so the page must be a trusted version |

A page cannot prove that it was not replaced. Proof comes from outside it: the requester's check, the fixed bytes of an extension package, and a rebuild that anyone can do.
