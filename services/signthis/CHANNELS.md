# SignThis channels v2

Part of SIGNTHIS-PROTOCOL-002 ([SPEC.md](SPEC.md), status). The channels are v1's, unchanged.

How a request reaches the signing page and how the answer returns. The request and the answer themselves are defined in [SPEC.md](SPEC.md); a channel only carries them and never changes their meaning.

Every channel MUST deliver the request bytes unchanged, and an answer always returns over the channel its request arrived on. On every channel the requester binds an answer to its request in the same way: by `id` and `requestHash` (SPEC §6).

| Channel | For | Who asks, as the page states it | The answer |
| --- | --- | --- | --- |
| URL (§1) | An app on the same device | The app the link names, as its own word | By the app's link, `signthis-<app>://` |
| postMessage (§2) | A web wallet or a browser extension in the same browser | The origin the browser reports, a fact | To that origin |
| Camera (§3.3) | A requester on another device | Nobody the page can name | As a code on the screen |
| Paste (§4) | The last resort | Nobody the page can name | As text to copy |
| Native messaging (§5) | A desktop app, through the Chrome extension | The program registered under the app's name, unverified | On the same connection |

**The fragment** picks the channel. It is read strictly: pairs `key=value` joined by `&`, in any order. An unknown or repeated key, a pair without a key, or a value outside its alphabet is `malformed` (`bad_fragment`; an `a` outside its alphabet, `bad_app`).

| Fragment | Channel |
| --- | --- |
| `#r=<base64url(request)>`, with `&z=1` and `&a=<app>` optional | URL (§1) |
| `#ch=post` | postMessage (§2) |
| `#ch=native&a=<app>` | Native messaging (§5), in the Chrome extension only |
| none | No request yet: the page offers the camera (§3.3) and, last, paste (§4) |

## 1. URL

For a native app and the signing page on the **same device**. One request per visit.

The Chrome extension's page, `chrome-extension://<id>/sign.html`, is reached the same way: by a link or `window.open` from a page in the same browser, or by a program that hands the address to a Chrome that is running (measured on macOS; handed to Chrome as it starts, the address is blocked). A program cannot read such an address, so it cannot learn the page's version before it opens it: native messaging (§5) can.

Out:

```
<signing page>#r=<base64url(request)>&z=1&a=<app>
```

- The request is in the fragment and never reaches the server.
- `z=1` (optional): the request is compressed with `deflate-raw`.
- `a` (optional): the requester's app tag, `[a-z0-9]{1,32}`. It names where the answer goes, not who made the link: anyone can write a link, with any `a` (§2.1).
- The fragment SHOULD stay under 8 KB.

Back, as a top-level navigation:

```
signthis-<app>://sign-result?r=<base64url(answer)>      when "a" was given
signthis://sign-result?r=<base64url(answer)>            otherwise
```

- The requester registers its own scheme `signthis-<app>`. Nothing else in the return address can be chosen: a website cannot register such a scheme, so a phishing site cannot receive an answer over this channel.
- The page shows the destination, e.g. "The answer goes to the app registered as signthis-vela". It cannot verify which app that is.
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
- The page shows that origin as both the requester and the destination, marked as verified by the browser, and says when it is not a site of the rpId (§2.1).
- The session ends on `bye`, when either window closes, or after 5 minutes without a request.

**The Chrome extension** ([DEPLOY.md](DEPLOY.md) §1.3). The requester opens `chrome-extension://<id>/sign.html#ch=post`. Chrome keeps `window.opener` for it, and `event.origin` of the page's messages is `chrome-extension://<id>`: the requester accepts only the origin it pins. When the extension is not installed, the window shows Chrome's error page and no `ready` arrives, so the requester SHOULD give up after a short time.

A Safari extension has no `window.opener`, so this channel does not reach it. Not defined in this protocol.

### 2.1 Who asks

The page keeps no list of requesters. It states who asks, as a fact, from what the channel tells it:

| Channel and requester | Above the slip |
| --- | --- |
| postMessage, from an `https` origin whose host is the rpId or a name under it, label by label | Nothing: such a site could ask those keys to sign without the page ([DEPLOY.md](DEPLOY.md) §2) |
| postMessage, from any other origin (another site, an `http` origin, a browser extension) | One plain line: the request comes from that origin ("Request from https://wallet.example."); for `chrome-extension://…`, that it is a browser extension. A fact the browser verified, not a caution |
| URL | One line: anyone can make such a link; the answer goes to the app that opens `signthis-<a>://` links. For a link without `a`, that it names no app |
| Camera (§3.3) | One line: anyone can show this page a code; the answer is shown as a code, for whoever films it |
| Paste (§4) | One line: anyone can give you text to paste; the answer is shown here, for you to copy |
| Native messaging (§5) | One line: any program on this computer can register as `dev.signthis.<a>`; the answer goes back to it |

- The line is a statement. For postMessage it is drawn as a plain line: the browser verified the origin, and a wallet on one site may honestly ask for the passkeys of another (a wallet at `wallet.example` asking for those of `signthis.example`). For every other channel it is drawn as a caution: anyone can make a link, show a code, give a text or register a host. It is not an item of the acknowledgement (SPEC §4), and it does not say that the request is honest or dishonest: a site of the rpId may relay a request it did not write (SPEC §1, `claims`), and another origin may be honest.
- The origin is shown as the browser reports it, as always (§2).
- On the camera and paste channels nothing tells the page who made the request. The page names the channel, never a requester; what the request says of itself (`claims`, such as `requester`) is shown as a claim under the slip, as on every channel (SPEC §4).
- During development on `localhost`, the same rule is applied to the host name: an origin whose host is `localhost` is a site of the rpId `localhost`, over `http` too.
- In the Chrome extension the rpIds are the person's setting ([DEPLOY.md](DEPLOY.md) §2), and the rule is the same for the rpId a request is signed for.

## 3. Lumen Code

[Lumen Code](https://github.com/mondaylabsltd/lumen-code/blob/main/docs/PROTOCOL.md) carries data from a screen to a camera: one side shows an animated code, the other films it. No network, no pairing.

The page uses it for three things:

| Use | The page shows | The page films |
| --- | --- | --- |
| Signing with AirKeys (§3.2) | The message for the phone | The phone's short reply |
| Asking an explainer (SPEC §4.1) | The request, `signthis-request.json` | Nothing |
| A request from another device (§3.3) | The answer, `signthis-answer.json` | The request, `signthis-request.json` |

So the page sends files of any size and receives only small ones. The page drops a received file over 64 KiB (room for a post-quantum key and signature, and for every request of EXAMPLES.md many times over), or one that is not the file it is waiting for.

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

### 3.3 A request from another device

For a requester on another device that can show a Lumen Code and film one, such as a phone app that signs through a computer's browser or the Chrome extension. One request at a time.

**The request** is a Lumen Code file named exactly `signthis-request.json` whose content is the request bytes (SPEC §1): the file a page shows for an explainer (SPEC §4.1). Lumen Code's own compression MAY carry it, as any file; there is no other (no `z`).

**The answer** is a file named `signthis-answer.json` whose content is the answer bytes (SPEC §6), shown as §3.1 says.

The page, opened with no request:

1. **Offers to scan** when the browser has a camera: "Scan a request" is the main button of the screen without a request; in the Chrome extension, of its settings once Chrome lets it use every rpId of the setting. Only the person's click opens the camera.
2. **Films** and judges each complete file:

   | The file | The page |
   | --- | --- |
   | Named anything but `signthis-request.json` | Says that it is not a request, drops it and keeps filming |
   | Over 64 KiB | Says that it is too large and keeps filming. Lumen Code's receiver refuses it from its descriptor, before it is complete |
   | `signthis-request.json` | Closes the camera. The content is the request |

   Without a complete request within 5 minutes the camera closes; the person may scan again.
3. **Handles the request** as one from any channel (SPEC §3–§5). A request that cannot be read is answered `malformed`, one for another rpId `wrong_rp`, and so on: every request filmed is answered.
4. **Shows the answer** over the whole window as soon as it exists, until the person closes it. The screen under it says that the answer is a code for the requester to film, offers to show it again for as long as the page is open, and offers to scan the next request.

- Who asks: the browser cannot tell who showed the code. The page says that anyone can show it a code, and that the answer is shown as a code for whoever films it (§2.1).
- The requester films the answer, and takes it only when its `id` is pending and its `requestHash` is that of the request it showed (SPEC §6); it drops any other file. A device that films someone else's answer gains nothing: the answer holds no secret and answers that request only.
- The person may close the answer before the requester has filmed it. The requester SHOULD time out, and MAY show the same request again: the page then answers it again.

## 4. Paste

The last resort, for a requester that can use none of the other channels: it gives the person the request as text, the person pastes it into the page and copies the answer back. The page offers it only when opened with no request, after the other ways and never beside its main button.

**The text of a request:**

```
-----BEGIN SIGNTHIS REQUEST-----
ewogICJ2IjogMSwKICAiaWQiOiAiMHg1YzFmMGUyYTliN2Q0YzNlOGY2YTFiMmMz
…
-----END SIGNTHIS REQUEST-----
```

- The first line and the last are exactly these. Between them are the request bytes in base64url (RFC 4648 §5), without padding, in lines of any length; the requester SHOULD break them every 64 characters.
- Ignored: spaces and tabs at either end of a line, the line breaks (LF or CR LF), and blank lines before the first line or after the last. Nothing else: no other text before, between or after.
- It is not compressed.
- It is made to be told apart at a glance from an address: it is not a URL and holds no `:`, `/`, `?` or `#`.

**The text of an answer** is the same with `SIGNTHIS ANSWER`: the answer bytes in base64url, lines of 64 characters, and no line break after the last line. [EXAMPLES.md](EXAMPLES.md) gives both for one request, and `vectors/channels.json` the cases of the table below.

What the page does with what is pasted:

| The text | The page |
| --- | --- |
| Its first line is not `-----BEGIN SIGNTHIS REQUEST-----` or its last is not `-----END SIGNTHIS REQUEST-----`: another text, an address, a link, an answer, a copy cut short | Says that it is not a SignThis request, and waits. Nothing is answered |
| A request over 2,097,152 characters, or whose bytes pass 1 MiB | `malformed` / `too_large` |
| A request with a line between that is not base64url, or that does not decode | `malformed` / `bad_base64url` |
| A request that decodes | The request (SPEC §3–§5) |

- Who asks: the page says that anyone can give you text to paste, and that the answer is shown here, for you to copy (§2.1).
- The answer is shown as soon as it exists, as text, with Copy as the main button. The requester takes it only when its `id` is pending and its `requestHash` matches (SPEC §6).
- The page reads only what is pasted into its own box. It never reads the clipboard.

## 5. Native messaging

For a desktop app and the Chrome extension ([DEPLOY.md](DEPLOY.md) §1.3): for a request too large for an address (§1 keeps it under 8 KB), and for an app that must learn the page's version before it sends a request. Several requests per session, answered in order.

A web page has no native messaging. Opened on a web deployment with `#ch=native`, the page answers `unsupported` / `no_native_messaging`, on the screen only, as it answers a fragment it cannot read.

**The host.** An app that uses this channel installs a native messaging host named `dev.signthis.<app>`, with `<app>` its tag of §1, `[a-z0-9]{1,32}`. The host's manifest allows the extension's origin ([DEPLOY.md](DEPLOY.md) §1.3). Chrome starts the host when the page connects to it, and closes the connection when the page closes.

Out:

```
chrome-extension://<id>/sign.html#ch=native&a=<app>
```

The fragment holds `ch=native` and `a`, and nothing else. With an `a` outside its alphabet there is no host to answer: the answer is only shown.

**The permission.** `nativeMessaging` is an optional permission: nothing is granted at install. The first time the channel is used, the page asks the person, and on their click Chrome asks too ("Communicate with cooperating native applications"). If either refuses, there is no connection and nothing is sent; the page says so. Once granted, Chrome keeps it and the page connects as soon as it opens.

**The messages**, each one JSON object in Chrome's framing (a 32-bit length in the computer's byte order, then that many bytes of UTF-8 JSON):

```js
// page → host, as soon as it is connected: the page states its version and its rpId first
{ signthis: "ready", v: 1, version: "0x<H>", rpId: "example.com" }
// host → page
{ signthis: "request", request: "<request JSON as a string>" }
// page → host
{ signthis: "response", response: "<answer JSON as a string>" }
// host → page, to end the session
{ signthis: "bye" }
```

- `version` is the page's `signer.version` (SPEC §6), a label. `rpId` is the first rpId of the extension's setting ([DEPLOY.md](DEPLOY.md) §2), the one a request that names none is signed for; `""` when the setting cannot be read. A request may name any other rpId of the setting. A host whose app does not accept that version or that rpId sends only `bye`, and its app tells the person why: the request never reaches a page the app would refuse.
- The host sends nothing before `ready`, and a request only when its app has one waiting for this connection. Anyone can open the page with this fragment, and Chrome then starts the host; a connection the app is not waiting for gets `bye`.
- The request travels as a string so that `requestHash` is defined over exact bytes: the UTF-8 of that string.
- A `request` has exactly these two members, `request` a string; any other is answered `malformed` / `bad_message`. A message whose `signthis` is not a string, or is another word, is ignored.
- The requester finds the pending request by `id`.

**Limits.** Chrome refuses a message from the host larger than 1 MiB (1,048,576 bytes of JSON) and closes the connection. A request on this channel is therefore at most what fits in one message: 1 MiB, less the envelope and the escaping of the string. Messages from the page are answers, far under Chrome's 64 MiB.

**The session ends** in one of these ways:

| What happens | The page |
| --- | --- |
| `bye` | Ends the session and closes the connection |
| 5 minutes without a request, and none open | The same |
| The host closes the connection, or Chrome does: a host that exits, a message too large, bad framing | Ends the session. A request still on the screen and not confirmed is withdrawn: the page says the app went away and nothing was signed. An answer made after that cannot be sent; it is shown for copying |
| No host of that name is installed (Chrome: "Specified native messaging host not found.") | Says that no program on this computer is registered as `dev.signthis.<app>`. Nothing was sent |
| The host's manifest does not allow the extension ("Access to the specified native messaging host is forbidden.") | Says that `dev.signthis.<app>` does not accept this extension. Nothing was sent |
| The person closes the page | Chrome closes the connection and the host reads the end of its input. No answer |

- Who asks: the program Chrome started for `dev.signthis.<app>`. Which program that is, the page cannot check: any program the person runs can install a host of that name. The page states the name, unverified, and that the answer goes back to it (§2.1).
- A request for an rpId that is not one of the extension's is answered `wrong_rp` on the connection, as any answer is.
