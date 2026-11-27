# SignThis channels v1 (draft)

How a request reaches the signing page and how the answer returns. The request and the answer themselves are defined in [SPEC.md](SPEC.md); a channel only carries them and never changes their meaning.

Every channel MUST deliver the request bytes unchanged, and an answer always returns over the channel its request arrived on.

## 1. URL

For a native app and the signing page on the **same device**. One request per visit.

The Chrome extension's page, `chrome-extension://<id>/sign.html`, cannot be opened from outside the browser: for it this channel serves a web page in the same browser, by a link or `window.open`.

Out:

```
<signing page>#r=<base64url(request)>&z=1&a=<app>
```

- The request is in the fragment and never reaches the server.
- `z=1` (optional): the request is compressed with `deflate-raw`.
- `a` (optional): the requester's app tag, `[a-z0-9]{1,32}`.
- The fragment SHOULD stay under 8 KB.

Back, as a top-level navigation:

```
signthis-<app>://sign-result?r=<base64url(answer)>      when "a" was given
signthis://sign-result?r=<base64url(answer)>            otherwise
```

- The requester registers its own scheme `signthis-<app>`. Nothing else in the return address can be chosen: a website cannot register such a scheme, so a phishing site cannot receive an answer over this channel.
- The page shows the destination, e.g. "The answer goes to the app registered as signthis-vela". It cannot verify which app that is.
- A deployment may name the apps it knows (§2.1). A listed app is a known destination, never a known asker.
- The requester finds the pending request by `id` and silently drops an answer it is not waiting for.
- Closing the page sends nothing. The requester SHOULD time out.
- A browser opens an app link only right after a click. When the answer is ready without one (an error found on load, a slow ceremony), the page shows a button "Open the app with the answer" and the answer itself for copying.
- The fragment is read strictly: an unknown or repeated key, or a `z` other than `1`, is `malformed`. With an invalid `a` there is no return address; the answer is only shown.

## 2. postMessage

For a web wallet or a browser extension in the **same browser**. Several requests per session.

The requester opens `<signing page>#ch=post` with `window.open`, then:

```js
// page → opener, when ready
{ signthis: "ready", v: 1 }
// requester → page
{ signthis: "request", request: "<request JSON as a string>" }
// page → requester
{ signthis: "response", response: "<answer JSON as a string>" }
// requester → page, to end the session
{ signthis: "bye" }
```

- The request travels as a string so that `requestHash` is defined over exact bytes.
- The page accepts messages only from `window.opener`. The origin of the first request (`event.origin`, reported by the browser) fixes the session: the page answers only that origin and ignores every other.
- The page shows that origin as both the requester and the destination, marked as verified by the browser.
- The session ends on `bye`, when either window closes, or after 5 minutes without a request.

**The Chrome extension** ([DEPLOY.md](DEPLOY.md) §1.3). The requester opens `chrome-extension://<id>/sign.html#ch=post`. Chrome keeps `window.opener` for it, and `event.origin` of the page's messages is `chrome-extension://<id>`: the requester accepts only the origin it pins. When the extension is not installed, the window shows Chrome's error page and no `ready` arrives, so the requester SHOULD give up after a short time.

A Safari extension has no `window.opener`, so this channel does not reach it. Not defined in v1.

### 2.1 Known requesters

A deployment MAY compile in the requesters it knows ([DEPLOY.md](DEPLOY.md) §1.6): origins for postMessage, app names (`a`) for the URL channel; and what it does for every other requester: `refuse` or `warn`. The list is part of the hashed bytes, so such a build has its own version hash. "Known" means something different on each channel:

| Channel | Known when | What it says | What it does not say |
| --- | --- | --- | --- |
| postMessage | The origin of the session (the browser reports it) is on the list | The request comes from that site | That the request is honest, or that the site wrote it: a wallet may relay a site's request (SPEC §1, `claims`) |
| URL | The link's `a` is on the list | The answer returns only to `signthis-<app>://`, which that app registered (where no other app took the scheme), and that app drops an answer to a request it did not make | Who made the link: anyone can write one, with any `a` |

A requester that is not known is an origin not on the list, a link whose `a` is not on it, or a link with no `a`.

- **`refuse`.** A requester that is not known gets no screen with a sign button. Each of its requests is answered on its own channel `refused` / `unknown_requester`, with `id` and `requestHash` when they can be read, and the page says that it serves only the requesters on its list. A link whose `a` is on the list is served.
- **`warn`.** Every request is shown. For a requester that is not known, the first warning above the slip says that the page does not know who is asking (for a link: that anyone can make one, and which app it names, if any), and "the unknown requester" is the first item of the acknowledgement (SPEC §4).
- **A known requester** is shown as without a list. Only Details says that it is on the list ("yes, this origin"; for a link, "the app the answer goes to; who made the link is not known"). The first screen does not, because a mark there would read as a guarantee about the request.

A listed `a` removes the warning because a warning cannot help there: the page cannot tell the app's own link from anyone else's, so it would show on every one of that app's requests and tell the person nothing; and what any link with that `a` obtains goes only to that app, which drops an answer it did not ask for. What remains is an app that took the scheme ([DEPLOY.md](DEPLOY.md) §3), and the answer the page also shows for copying.

## 3. Lumen Code

[Lumen Code](https://github.com/mondaylabsltd/lumen-code/blob/main/docs/PROTOCOL.md) carries data from a screen to a camera: one side shows an animated code, the other films it. No network, no pairing.

In v1 the page uses it for two things only:

| Use | The page shows | The page films |
| --- | --- | --- |
| Signing with AirKeys (§3.2) | The message for the phone | The phone's short reply |
| Asking an explainer (SPEC §4.1) | The request, `signthis-request.json` | Nothing |

So the page sends files of any size and receives only small ones. The page drops a received file over 64 KiB (room for a post-quantum key and signature), or one that is not the reply it is waiting for.

**Not in v1:** a requester on another device that shows a request as a code for the page to film. A request reaches the page by URL or postMessage only.

### 3.1 How a code is shown

**Size.** A code fills the window: everything except one line of text above it and one row of controls below it. Its grid has the shape of that area, with the long side at most 2.4 times the short one. More cells in each frame is what makes a transfer fast, so the page never shows a code in a small box.

**Speed.** Every code uses the Lumen Code reference sender's low density (0.72 of its base: a cell of about 1.04 mm, at most about 108 cells on the short side; cells are whole screen pixels, so the numbers shift a little), four colours and 16% parity, chosen so that any receiver reads it. The person chooses one of three speeds, which differ in frame rate only, and the page remembers the choice. The sender decides: the page cannot know how fast the receiving camera is.

| Speed | Frames a second |
| --- | --- |
| Slow | 12 |
| Fast (default) | 20 |
| Ultra | 30 |

- A screen that refreshes more slowly than the chosen rate plays at its own rate. A rate is always the refresh rate divided by a whole number, the largest not above the chosen rate (Ultra: 30 on a 60, 90 or 120 Hz screen, 28.8 on 144 Hz).
- A camera reads a code best when it films at least twice as fast as the code plays, so Ultra asks the most of the camera: a camera that films 30 frames a second reads it worse than Fast. One that cannot keep up reads a slower speed sooner.
- All three are plain Lumen Code v1, so any receiver reads them.

The grid depends neither on the speed nor on the size of the file: a short message is shown at the same density as a long one, as the Lumen Code reference sender does. The receiving camera must resolve that density: about four of its pixels to a cell, some 430 across the code's short side.

### 3.2 Signing with AirKeys

[AirKeys](https://airkeys.app/passkey/) is a phone that never goes online and acts as a security key over Lumen Code. The page is the WebAuthn client, AirKeys the authenticator. The key, what the phone does and the format of both messages are AirKeys' own: [AirKeys PROTOCOL §9](https://github.com/atshelchin/airkeys/blob/main/docs/PROTOCOL.md#9--passkeys--signthis-page--phone). This section is only what the page does.

**When it is offered.** When the browser has a camera; WebAuthn is not needed. Not when the phone would refuse the message or could not answer it (AirKeys §9.5):

- the rpId is not a domain name by the phone's rule: 1–253 bytes, labels of 1–63 lowercase ASCII letters, digits and hyphens, none starting or ending with a hyphen, the last not all digits (so not an IP address);
- a `create` whose `algs` does not contain −7 (ES256, the only algorithm of AirKeys version 1);
- a `get` that names credentials of which none is 18 bytes, or whose 18-byte ids all name another algorithm (an AirKeys credential id starts with the algorithm's number in two bytes: `0007` for ES256).

It is the main button when `route.hints` starts with `"airkeys"` or the browser has no WebAuthn.

The page runs SPEC §3 to the end of step 4 (build, compare, show, confirm). Then:

1. **Build `clientDataJSON`**, byte for byte as a browser does:
   `{"type":"webauthn.get","challenge":"…","origin":"…","crossOrigin":false}`, with `webauthn.create` for `create`. These four members in this order and no other. `challenge` is the challenge built in step 1 of SPEC §3, base64url without padding; `origin` is the page's own. Strings are escaped as WebAuthn's CCDToString: `"` and `\` with a backslash, each code point below U+0020 as `\u00xx` in lowercase hex, nothing else. `clientDataHash` is SHA-256 of its UTF-8 bytes.
2. **Show the `passkey` message** (format: AirKeys §9.2) as a code, file `airkeys-passkey.json`:

   | Field | What the page puts in it |
   | --- | --- |
   | `id` | The request's `id` without `0x` |
   | `method` | The request's `method` |
   | `rpId` | The rpId the page signs for (`signer.rpId`, SPEC §6) |
   | `clientDataHash` | The hash of step 1 |
   | `credentials` | `get` only: the request's credential ids of exactly 18 bytes, without `0x`, each once; the others are left out. Absent when the request names none |
   | `name` | `create` only: the request's `name`, unchanged |
   | `algs` | `create` only: the request's `algs`, unchanged; `[-7]` when it has none |

   `exclude` is not sent: step 4 applies it.
3. **Show the line to compare** above the code, visible for as long as the code is up: `rpId · mark · digits` when `credentials` holds exactly one id, `rpId · digits` otherwise. `digits` are the first 8 hex digits of `clientDataHash`; `mark` is that id's 4 bytes after the first 2, in hex. The page tells the person to cancel if the phone shows anything else.
4. **Film the reply** (format: AirKeys §9.3), judged by its content, not its file name:

   | The file | The page |
   | --- | --- |
   | Over 64 KiB, not a JSON object, not `"airkeys": 1` with `"type": "passkey-signed"`, or another `id` | Drops it and keeps filming |
   | The pending `id`, with a member that is unknown, missing or repeated (for `get`, `alg` and `publicKey` are unknown), or a value of the wrong form | Answers `failed`, `reason: "airkeys_reply:<why>"` |
   | `get`: `credentialId` is not one of those sent (when some were sent) | The same |
   | `create`: `alg` is not in the request's `algs`, or `credentialId` is in `exclude` | The same |
   | Anything else | Step 5 |

   A value of the right form: bytes as lowercase hex without `0x`, `credentialId` 1–1023 bytes, `authenticatorData` 37–8192, `signature` and `publicKey` 1–8192; `alg` a 32-bit integer. The page checks no signature, flag or hash: the requester verifies (SPEC §6).
5. **Answer** as SPEC §6, with the reply's bytes unchanged and the `clientDataJSON` of step 1:

   | | `get`: `assertion` | `create`: `credential` |
   | --- | --- | --- |
   | From the reply | `credentialId`, `authenticatorData`, `signature` | `id` (the reply's `credentialId`), `alg`, `publicKey` |
   | Set by the page | `userHandle: null`, `attachment: "cross-platform"` | `attestationObject`, `transports: []`, `attachment: "cross-platform"`, `discoverable: true` |

   `attestationObject` is canonical CBOR `{"fmt": "packed", "attStmt": {"alg": alg, "sig": signature}, "authData": authenticatorData}`: self attestation, no `x5c`.

Cancelling answers `user_rejected` / `cancelled`; no reply within 5 minutes, `user_rejected` / `timeout`.

**Trust.** AirKeys signs a hash it cannot read: what it signs is what this page built and showed. So the page that talks to it must be a version the person trusts ([DEPLOY.md](DEPLOY.md)).
