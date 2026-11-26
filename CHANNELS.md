# SignThis channels v1 (draft)

How a request reaches the signing page and how the answer returns. The request and the answer themselves are defined in [SPEC.md](SPEC.md); a channel only carries them and never changes their meaning.

Every channel MUST deliver the request bytes unchanged, and an answer always returns over the channel its request arrived on.

## 1. URL

For a native app and the signing page on the **same device**. One request per visit.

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

A Safari extension has no `window.opener`, so this channel does not reach it. Not defined in v1.

A deployment MAY compile in a list of allowed origins; the page then refuses every other requester. The list is part of the hashed bytes, so such a build has its own version hash.

## 3. Lumen Code

[Lumen Code](https://github.com/mondaylabsltd/lumen-code/blob/main/docs/PROTOCOL.md) carries data from a screen to a camera: one side shows an animated code, the other films it. No network, no pairing.

In v1 the page uses it for two things only:

| Use | The page shows | The page films |
| --- | --- | --- |
| Signing with AirKeys ([AIRKEYS.md](AIRKEYS.md)) | The message for the phone | The phone's short reply |
| Asking an explainer (SPEC §4.1) | The request, `signthis-request.json` | Nothing |

So the page sends files of any size and receives only small ones. The page drops a received file over 64 KiB (room for a post-quantum key and signature), or one that is not the reply it is waiting for.

**Not in v1:** a requester on another device that shows a request as a code for the page to film. A request reaches the page by URL or postMessage only.
