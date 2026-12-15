# 110 — One way to sign, one way to understand, keys that may live outside

**Status:** the owner's decisions are in (2026-11-27). Nothing is built in this repository yet. This document is the
contract; the implementations on both sides of each interface follow it and may change without it changing.

## The problem

Vela grew four ways to make a signature (native passkey APIs bound to `getvela.app`, the wallet's own sheet in the
browser, the signing page at `sign.getvela.app`, and security keys through the core's CTAP) and its own way to explain
a request (clear signing in the core). Outside it, the owner built three things that do these jobs better and for
everyone: **SignThis** (a signing page that builds what it signs from a recipe and shows every part), **Elume** (a
service that explains what a request does) and **AirKeys** (a phone that never goes online and signs by camera).
**sub3** carries sign-in and payment between them.

The owner's ask (2026-11-27): bring them together. SignThis replaces Vela's own signing page; Elume makes the preview
clearer; a multisig can have an owner outside Vela, such as AirKeys, reached by Lumen Code. "接口应该是稳定的，实现可以优化，所以要
有一个对接规范，基于规范来做才是稳定的可靠的。"

## Owner decisions

| | Decision |
|---|---|
| D1 | **Every Vela client signs through SignThis by default**: iOS, Android, desktop, the web wallet and the Chrome extension ("vela wallet 从此刻开始放弃 AASA 也就是默认都得走 signthis"; "chrome 版本默认也要走 signthis"). |
| D2 | **Vela gives up binding its domain to its apps** (the `webcredentials` association on iOS, the asset links on Android). The apps no longer ask the system for `getvela.app` passkeys. |
| D3 | **Recovery is the one exception, and it means one thing: the domain cannot serve.** The person's passkeys are under an rpId whose domain no longer gives them a signing page. Then, and only then, a native app may use its own authenticator (the core's CTAP, which speaks both hybrid and security keys, on iOS, Android, Windows, Linux and macOS), which needs no domain bound to the app; the Chrome and web versions may call WebAuthn in the browser directly. A new device is not recovery ("只有当某个域名不可用，但是用户的 passkeys 在这个域名的 rpid 下才算恢复吧，换设备什么的不算恢复"). |
| D4 | **Vela's deployment of SignThis is `signthis.getvela.app`.** `signthis.dev` is a demonstration only. The Chrome extension of SignThis defaults to the rpId `getvela.app`. |
| D5 | **Reaching SignThis must not need copying.** Web to page and web to extension talk directly. A desktop app talks to the extension directly. A phone app reaches the extension by Lumen Code. Copy and paste exists, as the last resort. |
| D6 | **Vela calls Elume's API as the person**, with a credential the client obtains by a sign-in shaped like spec 106, with an Ethereum signature in place of GitHub. |
| D7 | **A multisig owner may be a key outside Vela, reached by Lumen Code.** AirKeys becomes able to sign for a Safe with an Ethereum account, blind; Elume reads the same code and explains it. |
| D8 | **Interfaces are fixed here first.** Each side implements the interface; nobody reaches into the other's code. |
| D9 | **SignThis has one build, the same bytes on every deployment, and keeps no list of requesters.** Vela's deployment answers anyone and says who asks. This replaces the list of known requesters decided on 2026-11-27 ("不作限制，但是不在白名单中的来源必须警告提示") with the owner's decision of 2026-11-28: "砍掉白名单，提示用户签名请求来源就行了"; "只有一个版本号，谁都能核对，比名单更有价值". |
| D10 | **A site's request reaches SignThis with the site named as a claim.** The requester the browser vouches for is the wallet. |
| D11 | **The Safari extension is dropped** ("那就不要做 safari 扩展，砍掉它"). SignThis defines no channel a Safari extension can use to reach a signing page, and Vela will not keep the old page alive for it. |
| D12 | **Elume's paid API is brought up on sub3's sandbox first**; the product on the main network comes later. |
| D13 | **A web wallet that finds the SignThis extension asks once per account** which to use, and remembers. |
| D14 | **The person turns recovery on by hand, in settings; the wallet only reminds.** Counting failed tries does not open recovery and does not offer it on the sheet: it decides when the wallet may tell the person that the setting exists ("可以支持用户在设置里手动打开恢复模式，这样确定性很高…间隔时间只是用于提醒用户去设置打开恢复模式，而不是自动打开", 2026-11-29). This replaces "then, and only then" in D3: what recovery is for is unchanged, who opens it is the person. |
| D15 | **Recovery mode signs for `getvela.app` by default, and the person may set another rpId**: an account may have been made under the person's own domain, and that domain may be the one that is gone ("恢复模式，默认用 getvela.app 用作 rpid，同时也支持用户修改 rpid，因为用户可能之前用的是自己的域名做 rpid 然后黑洞了", 2026-11-29). |
| D16 | **Creating a wallet and signing in can also go through the extension, by the person's choice** ("要让创建和登录也能走扩展", 2026-12-01). This replaces, for the web wallet and Vela's Chrome extension, "here there is no account yet" as the reason those ceremonies always went to the web deployment (Recovery, last paragraph). |

## The pieces and the interfaces between them

```
                        ┌────────────── I5 Vela Connect (spec 109, unchanged) ──────────────┐
  a site ───────────────┤                                                                    │
                        ▼                                                                    │
  ┌──────────────────────────────┐   I1 sign    ┌──────────────────────────────────────┐    │
  │ Vela (core + five shells)    │─────────────►│ SignThis: signthis.getvela.app,      │    │
  │                              │◄─────────────│ or its Chrome extension              │    │
  │                              │              └───────────────┬──────────────────────┘    │
  │                              │   I2 explain  ┌──────────────▼───────────┐  I1a (exists)  │
  │                              │──────────────►│ Elume: elume.dev         │◄── hand-off ───┘
  │                              │   I3 sign-in  │                          │
  │                              │──────────────►│  (plans and payment: sub3)│
  │                              │               └──────────────▲───────────┘
  │                              │   I4 outside signer          │ films the same code
  │                              │──── Lumen Code ────►┌────────┴───────┐
  │                              │◄─── Lumen Code ─────│ AirKeys (phone)│
  └──────────────────────────────┘                     └────────────────┘
```

| | Interface | Owned by (the normative text) | State |
|---|---|---|---|
| I1 | A client asks SignThis for a signature | SignThis `SPEC.md`, `CHANNELS.md`, `DEPLOY.md` | Request, recipe, answer: fixed. Channels and deployment options: additions below |
| I2 | A client asks Elume what a request does | Elume `docs/api.md` (`/api/v1`) | Exists; additions below |
| I3 | A client signs in to Elume | Elume `docs/api.md`; sub3 for plans and payment | New |
| I4 | A wallet asks an outside signer for an owner's approval | AirKeys `docs/PROTOCOL.md` §10; this spec for the wallet's side | New |
| I5 | A site asks Vela | `docs/vela-connect/PROTOCOL.md` | Unchanged |

This spec fixes what Vela sends and accepts on I1–I4, and lists what each other project must add. Where it and an
owning document disagree, the owning document is corrected first, then this one.

## I1 — Signing through SignThis

### What changes in Vela

The signing venue of spec 102 stays the one rule every shell obeys (`signing_route`). Its values change:

| Venue | When | Replaces |
|---|---|---|
| `SignThis { web }` | The default on every shell | `Page { url }` (`sign.getvela.app`) and `InVela` |
| `SignThis { extension }` | When the person has the extension and chose it. A web wallet that finds it offers it once per account (D13); finding it never switches the account by itself. An account a web wallet made or found in a flow the person took to the extension starts here (D16, B48) | — |
| `Recovery` | Only when the deployment cannot serve (D3, below) | `InVela` |

On the web, the venue follows the rpId the wallet itself signs for: SignThis where that is `getvela.app` (the released
web wallet and Vela's Chrome extension); a copy of the wallet on any other host (a development machine, a preview, a
deployment on someone's own domain) keeps the venue of spec 102, because its passkeys are under that host and
`signthis.getvela.app` cannot sign for them.

"A shell that cannot carry a kind to the page refuses; it never falls back to its own sheet" still holds, with
SignThis as the page.

### What stays in the wallet

Two screens answer two questions. The wallet answers **what this will do and how the person wants it done**: that
needs the network and the person's choices. SignThis answers **what exactly is signed**: that needs only the request.
Neither repeats the other.

| The venue | The wallet's own screen | Then |
|---|---|---|
| `SignThis` | The short sheet (below) and one button | The page shows every part and signs |
| `Recovery`, and any account whose signature is made in Vela | The full sheet of the core's clear signing, as before this spec, with every choice on it | The wallet's own authenticator |

The short sheet holds, and nothing else:

1. One line that says what the request does, and who asks.
2. **Every choice that changes what is signed**: the token that pays the network fee, and any other the wallet offers
   (the fee's speed). The fee and its estimate are shown with the choice.
3. **What only the wallet can know**: the simulation's verdict (what goes out, what comes in), the warnings of clear
   signing, a balance that does not cover the fee, Elume's block (I2).
4. One button that opens the signing page.

It does not hold the field-by-field reading (the calls, their arguments, the typed data's fields, the raw bytes): that
is the page's, where it is read from the bytes that are signed.

- **Choices come first.** The request, and its `expect`, are built after the last choice. SignThis offers no choice
  and cannot change a value; a choice changed after the request was built makes a new request with a new `id`.
- **A warning still holds the button.** The rules that keep the person from confirming before a verdict is in sight
  are the short sheet's too.
- **No second card.** The fetch-and-hash check of the page (below) starts when the sheet opens. The button opens the
  page in the same press when the check has passed; when it has not, the sheet says what failed in place of the
  button. There is no screen between the sheet and the page.
- **A multisig proposal's sheet follows the same rule.** It shows what the proposal does, who proposed it and how
  many have approved, the verdict, the warnings, the choices and the button. The hashes, the proposal's number and
  the technical rows sit behind one closed line, "Details": a proposal is also a record that a member reads without
  signing. One exception: a member who signs with a key outside SignThis (a hardware wallet, AirKeys by I4) sees the
  hashes that device will show, open, because comparing them is that member's check.
- **A request with no choice and nothing to warn of** (a site's `personal_sign`, creating a passkey, signing in) has a
  sheet of the line and the button.

### The request

The core builds a **SignThis request** (SPEC §1–§3) in place of today's `{intent, context}`:

| Vela signs | `method` | The recipe's top step |
|---|---|---|
| A transaction or a batch (a UserOperation) | `get` | `eip712`, the `SafeOp` of the Safe 4337 module, `callData` written as `call` steps down to the calls the person meant |
| `personal_sign` for a site | `get` | `eip712` `SafeMessage` over an `eip191` step |
| Typed data for a site | `get` | `eip712` `SafeMessage` over the site's `eip712` step |
| A multisig member's approval | `get` | `eip712` `SafeMessage` over the `SafeTx`'s 66-byte signing preimage (`0x1901`, the domain separator, the struct hash), the `SafeTx` written as an `eip712` step with `output: "preimage"`. Not over its hash: that would hash it twice |
| Creating a passkey | `create` | `text` |
| Sign-in, proofs | `get` | `text`, or `keccak256` over the values as the contract that checks it hashes them: `packed` for the multisig owner's proof, `abi` elsewhere |

- `expect` is the challenge the core computed itself. SignThis refuses on a mismatch before it shows a button.
- `params.credentials` names the account's passkey. `rpId` is `getvela.app`.
- `claims` carries what is not signed and cannot be checked: the site's origin when Vela relays for a site
  (`site`), the account's name. SignThis shows them as claims. Token and network names are no longer sent: SignThis
  knows the main ones itself and says so as fact (SPEC §4.2), and points out a claim that contradicts what is signed
  (§4.3).
- One recipe per request, built in the core, the same on every shell. A new kind of signature is a new recipe, tested
  against SignThis's vectors; no shell builds one.

### The answer

The core accepts an answer (SPEC §6) only when all of these hold, and reads nothing else the page says:

1. `requestHash` is the SHA-256 of the request bytes it sent, and `id` is its own.
2. `signer.version` is in the core's list of accepted versions (`H`), and `signer.rpId` is `getvela.app`. (An
   extension set to another rpId does not get this far: it refuses the request as `wrong_rp` before it signs, and the
   wallet tells the person to set it to `getvela.app`.)
3. `clientDataJSON.challenge` is its own `expect`; `type` is `webauthn.get` or `webauthn.create`; `origin` is that
   of the deployment this request was handed to, `https://signthis.getvela.app` or
   `chrome-extension://<the extension's id>`. An answer from the other one is refused. A request given to the person
   instead (paste, camera: "Requests given by hand", below) was handed to no deployment: its answer's `origin` must
   be exactly one of the two, and `signer.version` one listed for that one.
4. `authenticatorData` starts with SHA-256(`getvela.app`) and has user verification set.
5. The signature verifies under the account's own key (for `create`: the attestation is well formed and the new key is
   the one returned; an answer without a public key is refused). Sign-in and the recovery proofs exist to find a key
   the wallet does not hold yet: for them the core checks rules 1–4 and the credential named, and the signature is
   checked by whoever resolves the key.

This is today's `accept_signature`, with the origin rule added.

### Deployments Vela accepts

| Deployment | Address | rpId | Who may ask |
|---|---|---|---|
| Web | `https://signthis.getvela.app/b/<H>/sign.html` | `getvela.app`, named by the request: the page signs for the rpId a request names when its host is that domain or under it (S1) | Anyone. The page says who asks (S2) |
| Extension | `chrome-extension://akjipodoldpmankbgdefhiljmfjeemhl/sign.html` | `getvela.app` by default; the person may set another | Anyone the person lets open it |

- The core pins the versions it accepts (`H`) and the one it opens, as it does today (`BUILD_ALLOWED`, `LAUNCH`).
  Before opening the web deployment a shell fetches `b/<H>/sign.html` and checks its hash; a web shell does the same
  with the extension's `sign.html`.

  | Build (SignThis commit) | `H` | Accepted from | Opened on the web | Has |
  |---|---|---|---|---|
  | `d405c34` | `3226f51e…6895` | Web, extension | No, since 2026-12-03 (still served) | URL, postMessage |
  | `25768ce` | `624cc5a6…131f` | Web, extension | **Yes**, since 2026-12-03 | Also camera, paste, native messaging |

  Both builds are in both lists, so an answer of either is accepted wherever it is made. The owner deployed `25768ce`
  to `signthis.getvela.app` on 2026-12-03, and the web version the core opens (`WEB_LAUNCH`) is now its (O5).
  `d405c34`'s files are still served there and its answers still accepted: an extension that has not updated, or an
  answer made before the change. The page opened now has a paste screen, so the desktop's paste card can open it
  ("Requests given by hand").
- The web deployment serves the files of a SignThis release unchanged, so its `H` is the release's `H`, the one `signthis.dev` and every other deployment serve. It is on Vela's domain because passkeys belong to a domain; `signthis.dev` remains a demonstration.
- `sign.getvela.app` keeps serving the versions old apps pin until they are gone. No new version of it is made.

### Channels, by shell

| Shell | To the web deployment | To the extension |
|---|---|---|
| Web wallet | `window.open` + `postMessage` (CHANNELS §2) | The same, to the extension's page. The wallet finds the extension by fetching its `sign.html` and checking the hash; found, it is offered (per account, D13; per flow for a ceremony with no account, D16); not found, the web deployment is used. Nothing is copied |
| Vela Chrome extension | The same, from the extension's own page | The same |
| Desktop | The URL channel (CHANNELS §1) in the default browser; the answer returns by the app link `signthis-vela://sign-result` | **Native messaging** (addition S5 b, "Native messaging on the desktop" below) on macOS and Linux: the page says its version and rpId, then gets the request and returns the answer on the same connection. **The direct link** (S5 a), the request in the address and the answer by the app link, as the person's choice when the extension does not connect, and on Windows and the Mac App Store build. No copying |
| iOS, Android | The URL channel in the system's in-app browser (`ASWebAuthenticationSession`, a Custom Tab); the answer returns by `signthis-vela://sign-result`. A custom scheme needs no domain bound to the app (D2) | **Camera** (addition S3): the phone shows the request as a Lumen Code, the extension's page on a computer films it and shows the answer as a code, the phone films that |
| Any | — | **Paste** (addition S4), offered last |

**A desktop app and the extension.** A program cannot read a `chrome-extension://` address, so a desktop app can
neither find the extension nor check its version before opening it. So:

- **The person says they have it.** A switch per account in settings, "Sign in the SignThis extension", off by
  default; the app never turns it on (D13, and D14's reason: a setting is certain). Where more than one installed
  browser can hold the extension, the setting names the browser, and the app opens the extension's page in that
  browser, not in the default one. Passkey ceremonies with no account yet go to the web deployment: a desktop app
  cannot find the extension, so it has nothing to offer them (the web wallet's line, D16, is not built here).
- **Native messaging first** where it is built (below): the page states its version and rpId before any request is
  sent, so a version the core does not accept never shows a request.
- **The link** is `chrome-extension://<id>/sign.html#r=…&z=1&a=vela`; the answer returns by
  `signthis-vela://sign-result`. B12 holds here too: a request too large for an address is refused with a sentence;
  only native messaging carries it.
- **On the link the version is checked on the answer** (rule 2), and the origin must be the extension's (rule 3). An
  extension of a version the core does not accept can therefore show a request, and have the passkey sign it, before
  the app refuses the answer; the app then uses nothing of that answer and says that the extension must be updated.
  This is weaker than the check a web wallet makes before it opens the extension, and it is why the link is the
  person's choice, not the app's, where native messaging exists.
- **When nothing answers** (no such browser, no extension: the browser shows an error the app cannot see), the
  waiting card ends when the person closes it or at its time limit. The card offers "Use the web page this time",
  which sends this one request to the web deployment and leaves the setting as it is.
- **Measured** (Chrome for Testing 159 on macOS, 2026-11-29, a throwaway profile): handed to a running browser, the
  address opens the extension's page with no prompt. Given to a browser as it starts, the address is blocked
  ("This page has been blocked"), so the app starts the browser first and hands the address over once it is up. A
  browser without the extension shows the same blocked page, which is why the app cannot tell the two apart. Not
  measured: Windows, Linux, Edge, Brave, and what the browser asks before it opens `signthis-vela://` when an app is
  registered for it.

**Native messaging on the desktop (S5 b; settles O4 for the desktop).** CHANNELS §5. The app's tag is `vela`, so the
host is `dev.signthis.vela` and the page is opened at `chrome-extension://<id>/sign.html#ch=native&a=vela`.

| | Rule |
|---|---|
| When | The account's switch "Sign in the SignThis extension" is on, the app is not the Mac App Store build, the platform is macOS or Linux, and the host's manifest is in place for the chosen browser with this app's own path. Otherwise the direct link, as before. Windows is not built: the registry write and a two-way pipe cannot be compiled or run from where this step was made (the app crate is not cross-checked), and an unchecked path is not put in front of signatures. The store build is sandboxed: it may not write the browser's folder, and the browser cannot start a sandboxed program |
| The host | **The app's own executable**, started by the browser with the caller's origin as its first argument, in a host mode decided before anything else runs: no window, no Dock icon, no file written. One binary to sign, notarise and ship, at the path the manifest names; a second program would need its own packaging on three systems for a hundred lines of relay |
| What the host checks | The first argument is exactly `chrome-extension://akjipodoldpmankbgdefhiljmfjeemhl/`; anything else and it exits having written nothing. Frames from the page longer than 4 MiB, and from the app longer than 1 MiB (Chrome's limit), end the connection. It decides nothing else: it relays whole messages between the browser and the running app. With no app listening it reads the page's `ready` and answers `bye` |
| How it reaches the app | A Unix socket the running app owns, `app.getvela.wallet.signthis-host.sock`: on Linux in `$XDG_RUNTIME_DIR` (or the Flatpak's shared corner of it), on macOS in the per-user temporary folder the system names (`confstr(_CS_DARWIN_USER_TEMP_DIR)`). The folder must be the user's and closed to everyone else (`0700`); both ends check the other's uid. Like `scheme_relay` (whose socket and pipe carry one URL one way and cannot carry a session), and with the same reason that none of this is what keeps a forged answer out: the core verifies every answer |
| The wait | One native wait at a time. The app opens the page in the chosen browser and waits for a connection that says `ready`. A connection the app is not waiting for, or a second one, gets `bye` after its `ready` and nothing else (CHANNELS §5) |
| `ready` is judged before anything is sent | `version` must be one of the core's extension versions and `rpId` exactly `getvela.app`. A version the core does not accept gets `bye`, and the card says to update the extension; another rpId (or `""`) gets `bye`, and the card says to set the extension to `getvela.app`. In both cases nothing was shown and nothing was signed. The weakness of the link written above does not exist on this path |
| The request | One per connection: the request message (`{"signthis":"request","request":"<bytes>"}`, members in that order) is built before the page is opened; if it would pass 1,048,576 bytes it is refused with B12's sentence and nothing opens. After the `response`, the app sends `bye`. The answer is held to the extension's origin (rule 3), as on the link |
| When it does not connect | 20 seconds after the address is handed to the browser without a `ready`, the card says the extension did not connect and offers, as the person's choices: **"Open by link"** (a new request, its own id, by the direct link; only when it fits an address) and **"Use the web page this time"**. Neither happens by itself, and the wait goes on underneath: a person still answering the extension's or Chrome's permission question (first use) loses nothing, and a `ready` that comes late is served. The brief proposed ending the wait at that moment; keeping it is the same choices without punishing the slow first run |
| A connection lost before the answer | The page withdrew the request and nothing was signed (CHANNELS §5). The card goes back to waiting; "Open SignThis again" opens the page, and the same request goes to the next connection. Cancel ends it, as on every wait |
| The manifest | `dev.signthis.vela.json`, `allowed_origins` the extension's origin with its `/`, `path` this executable. **Written** when the person turns the switch on (into the chosen browser's folder), **moved** when they choose another browser while a switch is on, **removed** when the last account with the switch on turns it off. Never written at any other time: not at start, not when signing, not to repair. A developer build writes only into the folder `VELA_SIGNTHIS_HOSTS_DIR` names, and nowhere when it names none |

| Where the manifest goes (per user) | macOS | Linux |
|---|---|---|
| Google Chrome | `~/Library/Application Support/Google/Chrome/NativeMessagingHosts/` | `~/.config/google-chrome/NativeMessagingHosts/` |
| Chromium | `~/Library/Application Support/Chromium/NativeMessagingHosts/` | `~/.config/chromium/NativeMessagingHosts/` |
| Microsoft Edge | `~/Library/Application Support/Microsoft Edge/NativeMessagingHosts/` | `~/.config/microsoft-edge/NativeMessagingHosts/` |
| Brave | `~/Library/Application Support/BraveSoftware/Brave-Browser/NativeMessagingHosts/` | `~/.config/BraveSoftware/Brave-Browser/NativeMessagingHosts/` |

**Requests given by hand (S4 paste, S3 camera).** The request is given to the person, who takes it to a SignThis of
their choosing; the answer comes back the same way. The page cannot say who asks (B9), and the app cannot say which
SignThis answered: the signed `clientDataJSON.origin` can.

| | Rule |
|---|---|
| The origin rule | An answer to a request given by hand is held to the deployment its signed `origin` names: exactly `https://signthis.getvela.app` or `chrome-extension://akjipodoldpmankbgdefhiljmfjeemhl`, with `signer.version` one listed for that deployment and `signer.rpId` `getvela.app`. Every other rule is unchanged. Any other origin, another page on `getvela.app` included, is refused. Reason: the person may paste into either, and both are pinned; what decides is what the authenticator signed, not a channel the app did not choose |
| A new request | Choosing paste ends the wait it was chosen from (its late answer is dropped) and builds a new request with its own id, given by hand. A request is never given by hand and handed to a deployment at once |
| Paste on the desktop | Offered on the waiting card of every SignThis signature and ceremony, as one quiet line under its buttons ("Copy and paste instead"), never beside the button that opens SignThis. Its card: "Copy the request", "Paste the answer", "Open SignThis" (the account's SignThis with no request: the extension in the chosen browser, or the web page when the version the core opens has a paste screen and its check has passed; it has one since 2026-12-03, O5), Cancel |
| The texts | CHANNELS §4. Out: `-----BEGIN SIGNTHIS REQUEST-----`, the request bytes in unpadded base64url in lines of 64, `-----END SIGNTHIS REQUEST-----`, no line break at the end, not compressed. Back: the same with `SIGNTHIS ANSWER`, read as strictly as the page reads a request (spaces and tabs at the ends of a line, LF or CR LF, blank lines before and after; nothing else), at most 2,097,152 characters and 1 MiB of bytes, UTF-8, a JSON object |
| The clipboard | The app writes it on "Copy the request" and reads it on "Paste the answer", and at no other time. A text that is not an answer says so and the card waits; an answer whose `id` is not this request's says so and waits |
| Camera, for the phones | CHANNELS §3.3. The phone shows a Lumen Code file named exactly `signthis-request.json` whose content is the request bytes, with no compression but Lumen Code's own; a request over 65,536 bytes is not shown, and the sheet says so (B12's reason). It takes only a file named exactly `signthis-answer.json`, at most 65,536 bytes, UTF-8, a JSON object, whose `id` is the pending request's; any other file is dropped and the camera keeps filming. The answer is held to the origin rule above. The core holds these file rules and the Lumen Code itself (below) |

**A phone and the extension (S3, S4).** The phone shows the request as a Lumen Code; SignThis on a computer (the
extension, or a web page that films) films it, signs, and shows its answer as a code; the phone films that.

| | Rule |
|---|---|
| The setting | A switch per account in settings, "Sign in the SignThis extension on a computer", off by default, only for a `getvela.app` account. The app never turns it on (D13; D14's reason: a setting is certain). It is the account's venue, `SignThis { extension }`, as on the desktop |
| The sheet's button | With the switch on, the short sheet's one button is "Show the code". It does not wait for the web page's check (no page is opened): its press builds the request, given by hand, and shows it as a code. Nothing ever sends that account's request to the web page by itself |
| The web page | One press away on the code's screen: "Use the web page this time" ends the camera's wait (a late answer is dropped) and sends a new request, with its own id, to the web deployment, by the URL channel, this once. The setting stays |
| The other way round | Every wait on the web page and a ceremony's card carry one quiet line, "Use a computer instead": a new request, given by hand, shown as a code. Ceremonies with no account go to the web deployment; this line is how the person takes one to the extension (the phone's counterpart of the web wallet's line, D16) |
| The code's screen | One line ("Show this to SignThis on your computer"), the code over the rest of the screen, then "Scan the answer", the two quiet lines ("Use the web page this time", "Copy and paste instead") and Cancel. The screen stays on and at full brightness while the code is up. The code is plain Lumen Code v1, four colours, 16% parity, at Slow (12 frames a second): the camera is a computer's, often 30 frames a second, and a request is a few frames. A request that a reader catching every frame has within four frames of large cells (44, 52 or 60 across the short side) is shown in the largest such cells, as AirKeys shows its replies: a computer's camera across a desk reads large cells best. A larger one takes the reference sender's low density (CHANNELS §3.1) |
| Filming the answer | "Scan the answer" opens the camera on a screen of its own: the picture, one line ("Film the answer on your computer"), how much is read once a code is being read, "Show the code again" and Cancel. The camera runs only while this screen is up: it opens on that press and closes when the answer is taken, when the person leaves the screen or the app, and when the wait ends |
| What is taken | Only the answer file of the rows above for the pending `id`, held to the origin rule. Any other file is dropped, the screen says so in one line ("That code isn't the answer", "That answer is for another request") and the camera keeps filming. An answer for this request that the core refuses ends the wait, as on every channel |
| The camera refused | The screen says the camera is needed to read the answer, with the button that asks again, or opens the app's settings once the system no longer asks (the scanner's rule); "Copy and paste instead" is offered there too. Nothing is sent anywhere else |
| Paste on a phone | Last: the quiet line on the code's screen, and on the filming screen while the camera cannot be used. Its card is the desktop's without "Open SignThis": a phone opens neither the extension nor the web page's paste screen (the web page itself is one press away, "Use the web page this time"). The clipboard rule is the desktop's (B26) |
| Time | One wait of five minutes from the first time the request is shown, as every SignThis wait; then the code and the camera close and nothing is taken |
| Too large | A request over 65,536 bytes is not shown as a code: a card says so and offers "Use the web page this time" and Cancel. The web page then refuses a request too large for an address with B12's sentence; nothing is cut |

**Lumen Code in the core** (`vela_core::lumen`, a module of its own: I4 uses the same one). The reference's Rust crate
(`lumen-code`, vendored unchanged) makes and reads the frames; the core adds what a phone needs around it, taken from
AirKeys' core: the grid for a screen area, the reader that crops and scales each camera frame to the code, and the
camera's exposure and focus while a code is in view. A shell draws the frames the core hands it (one pixel a cell, scaled
by a whole number, never smoothed) and feeds it camera frames as they come (their planes where the platform keeps them,
by address: copied across uniffi a 1920 × 1080 frame cost an emulator 42 ms against a 13 ms scan); it implements no
part of the format.

A passkey made by a Vela app under `getvela.app` is kept by the system's password manager, which offers it to a
browser page on `*.getvela.app`. So D2 does not strand existing accounts: from now on their signatures are made in the browser.

### What SignThis must add

| | Addition | Where it is written |
|---|---|---|
| S1 | **On the web, the request names the rpId.** The page signs for it when its host is that domain or a name under it (`signthis.getvela.app` → `getvela.app`); without one it signs for its host name. Nothing is compiled in. The extension is unchanged: its rpId is the person's setting | SPEC §1; DEPLOY §2 |
| S2 | **No list of requesters; the page says who asks.** A requester on the rpId's own domain is shown as it is: such a site could ask those keys itself. For any other (another site, a browser extension, a link) one line above the slip states the fact. There is no refusal by requester and nothing to tick | CHANNELS §1, §2; SPEC §4 |
| S3 | **Camera channel.** The page films a request shown as a Lumen Code (`signthis-request.json`) and shows its answer as one (`signthis-answer.json`). The requester is unknown to the browser, so it is shown as a claim | CHANNELS §3 (today "not in v1") |
| S4 | **Paste channel.** The page takes a request pasted as text and gives the answer to copy. Same rule for the requester. The last resort | CHANNELS, new section |
| S5 | **Direct link from a desktop app to the extension.** Verified in Chrome 158 on macOS (2026-11-27): a program can open `chrome-extension://<id>/sign.html#r=…&a=<app>` in a running Chrome with no prompt, and the page can hand the answer to the app through `signthis-<app>://sign-result` after one "Open <app>?" dialog that the person can allow for good. So: **(a)** a request that fits about 6 kB once packed (`z=1`) travels in the address, and the answer returns by the app link; **(b)** a larger one, or an app that wants no dialog, uses **native messaging**: the page is opened with `#ch=native&a=<app>`, connects to the host that app installed (`dev.signthis.<app>`, bound to the extension's id), receives the request and returns the answer on that connection. Chrome carries 1 MiB from the host to the page and 64 MiB the other way, enough for a request. `nativeMessaging` is an optional permission, asked for the first time. The extension keeps no background script in either case. Not yet tried: a Chrome that is not running, Windows, Linux | DEPLOY §1.3, CHANNELS §1 and a new section |
| S6 | **Finding the extension from a web page**: the fetch-and-hash check, written as the rule every web wallet follows | DEPLOY §1.5 |

The Safari extension has no `window.opener` and today uses a same-window relay to `sign.getvela.app`. SignThis does
not define that channel, and Vela drops the Safari extension (D11): its package, its relay, and the
`getvela.app/sign` link that hands its signatures to the iOS app.

## I2 — Understanding through Elume

### What the wallet shows

Clear signing in the core stays the wallet's own reading and the only thing that decides risk. Elume adds a block the
person may read:

- It is a new provenance, **explained**: fetched from a service, never authenticated. Like `Fetched`, it can add a
  warning and can never lower one, and it never replaces a line the core decoded itself.
- It is asked for after the sheet is up and never holds the signature back. If it has not come, the sheet says
  nothing about it.
- Every line keeps Elume's own grade (fact, simulation, inference, claim, inconclusive) and is drawn as Elume's words.
- When the wallet hands the request to SignThis, the block stays in the wallet. SignThis cannot fetch anything and
  takes no explanation from a requester; the person can ask Elume again from SignThis itself (I1a, by link or code),
  which needs no account.

### The call

`POST https://elume.dev/api/v1/inspect`, with `fields: "gist"`, the wallet's locale, and the request:

| The wallet is about to sign | It sends |
|---|---|
| Anything it sends to SignThis | **The SignThis request itself** (addition E1). Elume builds the challenge from the recipe and returns its fingerprint with the report. The wallet shows the block only if the fingerprint is the start of its own `expect` |
| (until E1 exists) a UserOperation, typed data, a message | The JSON-RPC request Elume reads today (`eth_sendUserOperation`, `eth_signTypedData_v4`, `personal_sign`) |

Sending the SignThis request ties the explanation to the bytes that will be signed, not to a description of them.

**As built (step 7; Elume `docs/api.md`, "A SignThis or AirKeys request").** The body is `{ signthis, fields: "gist",
explain: true, locale }`: `signthis` the request's exact JSON text without what an explanation does not need (B31),
`explain: true` because only the explanation carries Elume's words (B32), `locale` `zh` for Simplified Chinese and
`en` for every other (Elume writes in these two). The block is shown only when the answer's `signthis` block has
`fingerprintOf` `challenge`, `challenge` and `expect` equal to the core's `expect`, `fingerprint` its first eight
hex digits, `requestHash` the SHA-256 of the bytes sent, `id` the request's and `matches` true; otherwise nothing is
shown (B5). The core module is `vela_core::elume_link` (`explain_request`, `explain_accept`, `handoff_for`).

- A call costs the person one point of their plan; the same call within a day is free (Elume's rule). With no plan, or
  signed out, the wallet offers "Read it on Elume": the hand-off link `elume.dev/inspect#r=…`, which runs in the
  browser and costs nothing.
- A run takes between about five seconds and forty-five. The wallet shows that it is waiting, and what it has.
- Errors are Elume's codes (`sign_in`, `payment_required`, `rate_limited`, `busy`, `upstream`…). Only `sign_in` and
  `payment_required` are shown, as the two offers above; the rest end the wait silently.

### What Elume must add

| | Addition |
|---|---|
| E1 | `/api/v1/inspect` reads a SignThis request (up to 1 MiB) and an AirKeys `evm-sign` request, and returns the fingerprint or digest it computed beside the report |
| E2 | The client credential of I3 is accepted wherever a sub3 session is |
| E3 | The paid API is switched on: `APP_ORIGIN` set and a product named (today both are empty and every paid call answers `not_configured`). First against sub3's sandbox, where the product `elume/app` exists; the main network later (D12) |

## I3 — Signing in to Elume

### What exists

Elume knows a caller by a sub3 session: a seven-day token for the person's address, issued for exactly one web origin,
with no refresh and no way to take it back. That fits Elume's own site. It does not fit a wallet: a native app has no
origin, an extension's origin is refused, and a token that is the person's whole session should not sit in five kinds
of client.

### The shape

Spec 106's shape, with the wallet's own signature in place of the trip through GitHub. The wallet holds the key, so no
browser round trip is needed and the flow is the same on every shell:

1. **Begin.** `POST /api/v1/clients/nonce` → `{ nonce, issuedAt, expiresAt, domain, uri, chainId, version }`.
2. **Sign.** The core builds an EIP-4361 message: the domain and URI Elume's answer names (they must be those of the
   Elume the wallet is set to: `elume.dev` and `https://elume.dev`), the account's address (EIP-55), the statement
   "Let this Vela Wallet use your Elume account." (Elume's `Let this {app} use your Elume account.` with `app`
   `Vela Wallet`), `Version: 1`, the chain the answer names (the one sub3 bills on: Arc Testnet, 5042002, on the
   sandbox; Arc, 5042, on the main network), the nonce, `Issued At` exactly the answer's `issuedAt`, `Expiration
   Time` its `expiresAt` (B35), and as resources, in this order, `urn:elume:installation:<id>` and
   `urn:elume:label:<the label as encodeURIComponent writes it>`. The person signs it like any message, through
   SignThis (I1), and sees those words. The text is checked byte for byte against Elume's own `formatSiwe` and
   `parseSiwe` (`rust/scripts/elume-siwe-crosscheck.mjs` over `crates/vela-core/tests/vectors/elume/siwe.json`).
3. **Exchange.** `POST /api/v1/clients` with `{ message, signature, installation, label }`. Elume checks the signature
   for a smart account on that chain (ERC-1271, or ERC-6492 before it is deployed) and answers
   `{ client_token, client_id, address, expires_at }` (`expires_at` an RFC 3339 time; `address` lowercase). The
   signature is the account's `SafeMessage` signature on Elume's chain, which need not be one of the wallet's
   networks: the account is the same Safe address wherever its factory exists, and the core computes the
   `SafeMessage` for any chain id. Measured on a fork of Arc Testnet (2026-11-30): a fresh passkey account's
   signature, made on the real `signthis.getvela.app` and wrapped in ERC-6492's envelope by the core, verified in
   Elume's deployless check, and the account stayed undeployed.
4. **Use.** `Authorization: Bearer <client_token>` on `/api/v1/inspect`, `/explain` and `/account`.

| | Rule |
|---|---|
| The credential | Opaque, made by Elume, kept by it only as a hash. It lets the client read explanations as that address. It cannot buy, cannot change the account, cannot make another credential |
| One per installation | `installation` is a random id the client makes and keeps for Elume alone, the way spec 106 makes `vela.agent.installation` (it is a separate id, not that one). Signing in again from the same installation replaces the token |
| Listed and revocable | Elume's account page lists the clients of an address (label, first and last use) and removes one. The wallet's "Disconnect" forgets the token and asks Elume to remove it |
| Expiry | Ninety days from last use. An expired or removed token answers `sign_in`; the wallet offers to sign in again |
| Where it is kept | Where spec 106 keeps its token: the Keychain, the Keystore, `wallet.json` (0600), `localStorage` |
| Per account | Elume's account is the address. Each Vela account signs in for itself; the wallet does it the first time the person asks for an explanation on that account |
| Plans and payment | Stay on Elume's site, through sub3's checkout. The wallet shows the plan it reads from `/api/v1/account` and links out |

The core gets a pure module in the shape of `clientmcp_link` (`begin`, `sign_request`, `exchange`, `accept`); the
shells supply randomness and HTTP. Built as `vela_core::elume_link`, JSON in and out for wasm and uniffi (`elume*`
on the web, `elume_*` on the phones and the desktop): with `disconnect` / `disconnected`, `account_request` /
`account`, `stored` / `kept` / `forgotten` (one record under `vela.elume.clients`), `is_live` / `touched`, and the
installation id under `vela.elume.installation`.

**Phishing.** The message names `elume.dev` and is asked for by the wallet itself. If a site asks for a signature of a
message whose domain is not the site's own, Vela Connect already refuses it (109: "a SIWE `domain` must equal the
requester's host"); the same rule covers the extension's and the in-app browsers' requests. So no site can obtain this
signature through the wallet.

## I4 — An owner outside Vela, by Lumen Code

A multisig is a standard Safe; an owner may be any address. Today an outside owner approves through a browser wallet
over PeerConnect (multisig-vault-design §11). This adds a second transport for a signer that has no network.

### The exchange

| Step | Who | What |
|---|---|---|
| Add the owner | Phone → wallet | The wallet films AirKeys' `accounts` code and learns the address (AirKeys PROTOCOL §4, unchanged). Adding it to the Safe is an ordinary owner change, signed by the present owners |
| Ask | Wallet → phone | The wallet shows `airkeys-evm-sign.json` as a Lumen Code: `{ airkeys: 1, type: "evm-sign", id, from: { index, address }, typedData }`, the typed data being the Safe's `SafeTx` under the domain `{ chainId, verifyingContract: <the Safe> }` |
| Understand | Anyone → Elume | The same code, filmed by Elume, is explained. Elume, the wallet and the phone each show the first eight hex digits of the digest, which is the safeTxHash. They must be the same |
| Approve | Phone | The phone computes the digest itself, shows who signs, the Safe, `to`, `value`, call or delegatecall, the digits, and that it cannot read what the data does. The person holds to sign |
| Answer | Phone → wallet | `airkeys-evm-signed.json`: `{ airkeys: 1, type: "evm-signed", id, address, digest, signature }`, the signature 65 bytes `r ‖ s ‖ v`, `v` 27 or 28 |

The wallet accepts the answer only when `id` is its own, `digest` is the safeTxHash it computed, and the signature
recovers to that owner. It then enters the mailbox as the existing approval type `ecdsa { owner, signature }`. Nothing
else in the multisig machines changes: an approval that came by camera is the same approval.

- The code is shown the way SignThis and AirKeys show codes now: it fills the window, at one of three speeds, always at the
  reference sender's low density.
- Vela needs a Lumen Code sender and receiver on each shell that offers this. The core has them (`vela_core::lumen`,
  built for S3); the phones draw and film with it. The web wallet comes first (camera in the browser), with the same
  module compiled to wasm.
- The same transport serves any signer that implements the two messages. They are AirKeys' messages; Vela does not
  define another format.

### As built (step 8, first part: the core and the web wallet)

The format is AirKeys `docs/PROTOCOL.md` §2, §4 and §10 (AirKeys `5ffb57d`); nothing here adds to it. The core
module is `vela_core::airkeys` (`read_accounts`, `ask`, `judge`, `digits`, the kept accounts), with
`vela_core::lumen` for the code (B45); wasm and uniffi expose both (`airkeys*` and `LumenSender` / `LumenReceiver`
on the web, `airkeys_*` on the phones and the desktop), so the other shells need no Rust of their own (B47).

| | Rule |
|---|---|
| Add an AirKeys owner | In Settings → Members, Add member (and Replace): one quiet button beside the address field, "Scan AirKeys". It opens the filming screen for the phone's `accounts` code. A code with one EVM account fills the field with it; with several, the person picks one by its number and address, on a screen of its own. Then the ordinary way, unchanged: the name (filled with "AirKeys #`index`" when empty), the approvals, "Propose and approve". On chain it is an ordinary owner change, signed by the present owners |
| What the wallet keeps | On this device, under `vela.airkeys.owners`, each EVM account a code it read named: its number and its address as the code spelled it (B41). Kept when the code is read. A label that decides what is offered, never authority |
| Reading `accounts` | As strictly as AirKeys reads a message (§2, §4): one UTF-8 JSON object of at most 1 MiB, no object with a member twice, no number but an integer (no fraction, no exponent, no `-0`), exactly `airkeys` (1), `type` (`accounts`) and `accounts`; 1 to 200 entries of exactly `network` (`bitcoin` or `evm`), `index` (0 to 2³¹ − 1) and `address`; no network and number twice; an EVM address `0x` and 40 hex digits with its correct EIP-55 checksum, a Bitcoin one P2WPKH (`bc1q` and 38 bech32 characters). Anything else is not read, whole. Only the EVM accounts are offered. The content decides, not the file name (§2.1) |
| Approve with AirKeys | On a proposal's sheet, on the row of a member this device keeps as an AirKeys account, while that member's approval is still wanted, in place of "Sign with another wallet" (B42). Its press is that button's: the hashes open (the rule for a key outside SignThis), the review's gate, the proposals machine's `approve_outside`; the request the machine then hands the shell (`outside_sign`) is answered by camera instead of PeerConnect, when the member pressed for is one of the owners it names. Otherwise nothing is shown and nothing is asked |
| The request | `airkeys-evm-sign.json`, built by the core, byte for byte (B44): `{"airkeys":1,"type":"evm-sign","id":…,"from":{"index":…,"address":…},"typedData":{"types":{"EIP712Domain":[chainId, verifyingContract],"SafeTx":[Safe's ten members, in Safe's order]},"primaryType":"SafeTx","domain":{"chainId":…,"verifyingContract":<the Safe>},"message":{…}}}` in that order: addresses EIP-55, `data` `0x` and lowercase hex, `value`, the gas fields and `nonce` decimal strings, `operation` and `chainId` integers (`chainId` a decimal string past 2⁵³ − 1). `id`: 32 lowercase hex digits from 16 random bytes, new at every press. `from`: the number and address kept for that member, as the code spelled it. The digest is the safeTxHash the core computes (`multisig::safe_tx_hash`); EIP-712's hash of the typed data as written must be the same, or nothing is shown |
| The answer | A filmed file is the answer only when it reads as an `evm-signed` as strictly as `accounts` (exactly `airkeys`, `type`, `id`, `address`, `digest`, `signature`; `digest` `0x` and 64 lowercase hex digits; `signature` `0x` and 130) and: `id` is the request's; `address` is exactly `from.address`; `digest` is the safeTxHash the core computed; the signature is 65 bytes, `r ‖ s ‖ v`, `v` 27 or 28, `s` at most *n*/2, and recovers to exactly that owner. It is then `ecdsa { owner, signature }` (`v` as sent) and goes to the machine as the outside session's approval (`outside_answered`), which checks it again (`verify_ecdsa_approval`) and puts it in the mailbox like any |
| Anything else filmed | Dropped with one line, and filming goes on (B43): "That code isn't an answer" (any other file: another AirKeys message, a SignThis file, unreadable JSON), "That answer is for another request" (an `evm-signed` with another `id`), "That answer doesn't match" (this `id`, anything else wrong: another address, another digest, a signature that does not recover to the owner, a high `s`) |
| The code's screen | Who is asked, in one line ("Scan with AirKeys #0", the address under it), the code over the rest of the window, the digits ("The phone shows 795ac3d2"), the three speeds, "Scan the answer", Cancel. The digits are the first four bytes of the safeTxHash in lowercase hex: the phone shows them, and Elume shows them for the same code. The code is plain Lumen Code v1, four colours, 16% parity, always at the reference sender's low density (B45), at the speed the person chose last in this browser, Fast at first |
| The filming screen | The picture, one line ("Scan the answer on the phone"), how much of a code is read, the drop line, "Show the code again", Cancel. The camera runs only while this screen is up (B28): it opens on the press of "Scan the answer" and closes when the answer is taken, when the person leaves the screen or the sheet, when the page is hidden, and when the wait ends. A page shown again does not open it by itself: "Scan the answer" does |
| The camera refused | One line, "Allow the camera to read the answer", with "Try again" and "Show the code again". No camera, or a page that is not secure: said in one line. Nothing is sent anywhere else |
| Time | One wait of five minutes from the first time the code is shown, as every SignThis wait (B46). Then the code and the camera close and nothing is taken; "Start again" builds a new request with a new `id` |
| Too large | A request over 1 MiB (AirKeys §2.6, the phone's limit) is not shown: one line, "Too large to show as a code", and Close. Nothing is cut; the other ways to approve stay |
| What does not change | The multisig machines: `approve_outside` and its gate (the review, its delegatecall and gas-refund refusals, "Refuse blind signing"), `outside_answered`, the outbox and the mailbox. An approval that came by camera is the approval that comes by PeerConnect (B8) |

### The other way to use AirKeys

An AirKeys **passkey** can be the key of an ordinary Vela account: the account's venue is SignThis, and the person
presses "Sign with AirKeys" there. That is I1; nothing here is needed for it.

What Vela shows about such a key (B49, owner 2026-12-01: "标记为 … AirKeys 是不是更加合适，反正要突出它和传统的
device-bound 的区别"). AirKeys computes a passkey from the phone's recovery phrase (with its passphrase and the
nickname), so the same phrase on another phone gives the same passkey, and since AirKeys `7ebcf8e` (its PROTOCOL §9.3)
a passkey's `create` answers flags `5d` (backup eligible, backed up) with the AAGUID
`64f0777a-f0b6-4091-890c-dfa2058e27b6`.

| | Rule |
|---|---|
| The name | The core's provider catalog names `64f0777a-…` "AirKeys", wherever a key's provider is named (the create flow's key list and its last screen, Settings → Keys, on every shell). The catalog is vendored from the community dataset and regenerated whole (`scripts/gen-passkey-providers.mjs`); AirKeys is not in it, so it is a hand-kept entry beside it (`passkey::LOCAL_PROVIDERS`), looked up first, which the generator never touches. No mark: the row draws what it draws for a provider that publishes none (the security-key glyph). A named model is never asked of the AAGUID directory |
| How it is backed up | A provider entry says how its backed-up keys are backed up: by sync (every catalog entry, and the default) or by a recovery phrase (AirKeys). A key whose attestation says backed up (BS) is "Cloud-synced" when its provider syncs and "Recoverable by phrase" when its provider recovers keys from a phrase; a key not backed up is "Device-bound" whoever made it; an attestation nobody can read draws nothing (issue 207). The core gives the answer (`KeyBackup` on the create flow's rows and on Settings' rows); the shells draw it, the phrase kind in the same neutral tone as "Device-bound", never the green of "Cloud-synced" |
| One key is enough | The gate "does this wallet need a second key?" is unchanged: it reads BS, so a new AirKeys passkey alone already passes it, with no rule for AirKeys. When the wallet's only key is of the phrase kind, the key list carries one sentence in the place the second-key hint takes: "This key is restored from its AirKeys recovery phrase, so keep that phrase safe." (`onboarding.create.solePhraseKeyNote`, the provider's name filled in). It blocks nothing |
| What it rests on | "Backed up" is the authenticator's own statement. Vela cannot check it: the AAGUID is a name, not a proof (self attestation proves the key, not the device, so anything can send it), and for AirKeys the statement holds only if the person kept the phrase, and the passphrase if there is one. So the words say how the key comes back, never that it is safe, and the sentence says to keep the phrase |
| Older AirKeys passkeys | A passkey AirKeys registered before §9.3 (flags `45`, a zero AAGUID) carries nothing that tells it from a hardware security key, and is shown as one: "Security key · Device-bound", and alone it still asks for a second key. Its credential id's shape is not read: a guess from it would be a rule for one product that any authenticator could trip, and would claim a backup nobody stated |

## Recovery (D3)

Recovery is not a ceremony and not a new device. It is for the state in which **no accepted SignThis can be had for
the rpId the person's passkeys are under**: the domain is gone, taken, or serving bytes the core does not accept, and
the extension is not there. A wallet whose only door is a page on one domain would lose every account with that
domain; recovery is the second door. The person opens that door by hand (D14): a setting is certain, a guess by the
wallet about the network is not.

| | Rule |
|---|---|
| When it opens | When the person turns on **Recovery mode** in settings, and only then. It is off by default and is a setting of this installation. Turning it on shows one screen that says what it means (Vela signs here itself, without a signing page; it is for when the signing page cannot be reached) and asks once. Nothing else opens it: not a failed fetch, not a count, not a request |
| For which rpId | One rpId, part of the setting: `getvela.app` unless the person sets another (D15), a domain name and nothing else (no scheme, port or path; the core checks it). Recovery covers the accounts whose passkeys are under that rpId, on this installation or found under it (below); every other account keeps its venue. An rpId the person has no passkeys under finds nothing and signs nothing: a passkey answers only for its own rpId, so a wrong or a planted value cannot reach the person's keys. It can still be where a new passkey is made (below), which is why the screen that makes one names the domain. The mode and its rpId are fixed for a ceremony when it starts: a change of the setting applies to the next one |
| The reminder | The wallet may tell the person the setting exists when SignThis has really failed: three failed tries of the version the core opens (unreachable, no answer within the time limit, or no file with an accepted hash) at least ten seconds apart within ten minutes, the last no more than two minutes old, each made while another host the wallet already talks to did answer (so a dead or slow network is not a failed deployment), and no SignThis extension with an accepted version. The core rules on this from the facts the shell reports, kept in memory. Then the failure sheet adds one line and a button that leads to the setting. Before that it says only what failed, with "Try again" |
| What signs | **Vela's Chrome extension**, in its own pages, for any rpId: an extension may ask for the passkeys of a host it holds permission for, and Vela's holds it for every host. Measured in Chromium 159 (2026-11-29): an extension page created and used a passkey for a domain that does not resolve; the same call from an extension without that host's permission, and from a web page on another domain, was refused. **A native shell** runs the core's own authenticator (hybrid, security keys), which names any rpId; the system's own passkey API needs a file served by the domain and so cannot be used for a domain that is gone. **The web wallet** can sign only for the rpId of the domain it is served from, and only while it can still be loaded (the signing page's host is down, the wallet's is not): for another rpId its setting says to use the extension or an app |
| What it shows | The wallet's own sheet, built by the core's clear signing, as before this spec, with every choice on it. It is all the person has to read, and the sheet says that it is not SignThis. While the mode is on, the wallet shows a standing mark that it is on |
| What it is for | Leaving: moving what the account holds, or changing the account to keys under another rpId. **Everything Vela does with a passkey is allowed, for the recovery rpId**: every signature an existing account makes (a transaction, a message, typed data, a multisig approval or execution), finding an account on an installation that does not have it, creating a passkey, and the proofs that go with these ("创建通行密钥…我觉得也要允许", 2026-11-29). Any of them may be needed to leave, and a mode that can do only part of the wallet's work is harder to reason about than one that does all of it. When a passkey is created under an rpId other than the one the wallet is served from, the screen says that this key will work only through the extension or an app |
| When it closes | When the person turns it off. The wallet does not turn it off: it tries the deployment when a sheet opens, and when an accepted SignThis answers again it reminds the person, on that sheet and by the standing mark, that SignThis is back and the mode can be turned off |

Finding an account on a new device, adding a device, creating a passkey: all of these go to SignThis like every other
signature. They go to the web deployment unless the person takes the flow to the extension (D16): there is no
account yet whose choice could be read (D13), so the person makes it on the flow's first card. While recovery mode is
on they are done in Vela, for the recovery rpId (above).

**A ceremony with no account, in the extension (the web wallet and Vela's Chrome extension; D16, B48).** A *flow* is
one create or one sign-in: the machine that runs it, from its first passkey to the account it saves or until the
person leaves it. Its ceremonies are creating a passkey, finding an account, and the proofs that belong to them.

| | Rule |
|---|---|
| The line | When such a ceremony's card opens and its route is SignThis, the wallet looks for the extension (S6). Found at a version the core accepts: the card carries one quiet line under its button, "Use the extension". Not found, or not accepted: no line, and nothing is said. The button stays the web page; the wallet never chooses the extension by itself |
| Its press | The line opens the extension's page in that press, from the check made when the card opened (reused as B13 says: past 60 seconds the extension is checked again, and the card's button then opens it) |
| Fixed for the flow | The flow's first press that opens SignThis (its button or its line) fixes which SignThis the flow uses: later cards of the flow carry no line and open the same one. A card closed with no press fixes nothing. A new flow starts on the web page. The core gives the route from the flow's choice (`ceremony_route_web_flow`): recovery and a page the machine names come first, as before |
| Gone mid-flow | Every later card of the flow checks the extension again (its page is read inside the browser, so B13's reuse would save nothing and could open an extension that is gone). Gone, or no longer an accepted version: the web page is checked in its place, the card says why ("The SignThis extension isn't in this browser any more. Using the web page."), and its button opens the web page. That press is the person's, and it holds the rest of the flow on the web page. Nothing opens by itself |
| Another rpId | The extension refuses the request as `wrong_rp` before anything is signed. The card stays up, says to set the extension to `getvela.app`, and its button opens the extension again with a new request; leaving the flow ends the ceremony, as on every card. The machine sees nothing of the refusal |
| The answer | Rule 3 as it stands: held to the deployment the request was handed to, the extension's origin with a version listed for the extension |
| The account | An account the flow saves after the person took it to the extension is recorded as signing there, `SignThis { extension }` (the core rules on it, R1: only a `getvela.app` account can be), and is marked as already asked, so D13's offer does not ask about what the person just chose. Settings changes it, as before. An account from a flow on the web page is saved as before, and the offer comes on its first signature (D13) |
| Unchanged | Recovery mode (everything in Vela). A host whose own rpId is not `getvela.app` (spec 102's venue). A ceremony outside a flow: a member's proof that a saved wallet's later publish asks for goes to the web page, with no line |

## Decisions taken by best practice (and why)

| | Decision | Why |
|---|---|---|
| B1 | **The core builds every recipe and checks every answer.** | One implementation, tested against SignThis's vectors, instead of one per shell. It is today's rule for `{intent, context}` |
| B2 | **Who asks is stated as a fact, not gated.** | A list compiled into the page gives every deployment its own bytes, and then nobody can check a deployment against the release by its hash. What protects the person is what the page shows: every part of what is signed, and the requester the browser vouches for. Vela's own shells (the Chrome extension, the apps) are not sites of `getvela.app`; a rule that made each of their requests cost a tick would teach people to tick |
| B3 | **The extension is offered, never assumed.** | Its bytes are fixed at install, which the web deployment cannot offer; but it exists only for those who loaded it. The wallet looks, and falls back to the web deployment |
| B4 | **Elume's words never decide.** | An explanation fetched from a service is not authenticated. The floor-by-provenance rule of clear signing already says how such a source is treated |
| B5 | **The explanation is bound by fingerprint, not by trust in the wire.** | The wallet can check that Elume explained the bytes about to be signed, with one comparison |
| B6 | **A client credential, not the person's session.** | A wallet should hold the least that lets it read explanations: narrow, listed, removable, one per installation |
| B7 | **The wallet signs in directly.** | It has the key. A browser round trip (106's way) would add four return addresses and a second window for no gain. The shape of the core module and the storage are 106's |
| B8 | **An outside approval is an ordinary `ecdsa` approval.** | The Safe decides what a valid signature is. A new transport must not become a new kind of approval |
| B9 | **Camera and paste requesters are claims.** | The browser cannot say who showed a code or who filled the clipboard. SignThis shows such a requester as its own claim, as it does for the URL channel without a known app |
| B10 | **Old paths end by the core's lists, not by a date.** | `LAUNCH` and `BUILD_ALLOWED` already move apps from one page to the next; the same lists retire `sign.getvela.app` |
| B11 | **Choices in the wallet, the reading on the page.** | A choice must be made before the bytes exist, and a simulation needs the network: both can only be the wallet's. The reading of the bytes can only be trusted where the bytes are signed. Showing the same reading twice teaches the person to skip one of them |
| B12 | **A request too large for an address is refused.** On the URL channel a request whose address part would pass 8 kB is not opened, not cut and not signed in the app; the sheet says so. | A long address is cut by some browsers and systems without notice. A fallback to the app's own signing would be the very door this spec closes. The direct link (S5) carries such requests |
| B13 | **A passed check of the page is reused for 60 seconds, on every shell.** A failed one is made again only by "Try again" or by the next sheet. | The file under `b/<H>/` does not change, so a short reuse saves a fetch on a second press; a long one would let an old ruling outlive the page |
| B14 | **In recovery a native app signs with a phone or a security key, not with "This device".** Creating a passkey on this device is refused with a sentence; a signature by such a key is asked from the phone the same passkey is on. | The system's passkey API needs a file served by the domain, and recovery is for a domain that does not serve |
| B15 | **Recovery mode can be turned on before there is an account.** The first screen of every shell carries a quiet link to the same setting. | Finding an account is allowed in recovery (D14, D15), and a shell with no account has no settings screen to open |
| B16 | **"Another host answered", per shell.** The web wallet asks its own origin, Vela's Chrome extension and the native apps ask the RPC pool. Never the relay or the registry. | Those may be served by the same domain that is gone, and would then count a dead domain as a dead network |
| B17 | **In recovery an iPhone reaches a phone by hybrid or a USB-C security key, and nothing else.** NFC and Lightning keys are refused with a sentence. | Only Apple's own sheet reaches those keys, and that sheet needs the domain bound to the app, which D2 gave up |
| B18 | **On a phone, an account set to the extension shows its request as a code, and the web page is one press away, never taken by itself.** (Replaces "refused until the camera channel exists".) | The camera is the phone's way to the extension (D5). A route that changes by itself is what D13 and D14 rule out |
| B27 | **The phone's code plays at Slow and in large cells when the request is short.** | It is filmed by a computer's camera, slow and coarse next to a phone's; a request is a few frames, so speed costs nothing that matters |
| B28 | **The camera runs only on its own screen, opened by the person's press.** | A camera that runs while the person looks elsewhere films what it was not pointed at |
| B19 | **The phone opens the signing page in a private browser session** (`ASWebAuthenticationSession`, ephemeral; a Custom Tab on Android). | The page keeps nothing the wallet needs between two signatures, passkeys do not live in the session, and a shared session would add the system's "wants to use … to sign in" question to every signature. To be confirmed on a real phone |
| B20 | **In recovery an Android phone reaches a phone by hybrid or a USB security key.** NFC keys and this device's own passkeys are refused with a sentence. | The app speaks hybrid and CTAP over USB itself. NFC keys and the device's passkeys were reached only through the system's API, which needs the domain bound to the app (D2) |
| B21 | **The desktop's native host is the app itself**, in a host mode chosen by its first argument before anything else runs. | One executable to sign and ship, at the path the manifest names. The mode writes nothing and opens nothing, so being started by any program costs only a process |
| B22 | **The extension's version and rpId are judged on `ready`, before a request is sent.** | A request shown on a page the app would refuse is a passkey asked to sign for nothing. The page says both first (CHANNELS §5) so that the requester can decide first |
| B23 | **The ways out of a quiet native wait are offered, never taken, and the wait goes on under them.** | The first use asks two permission questions that take a person's time; ending the wait at a timer would punish exactly that case. A route that changes by itself is what D13 and D14 rule out |
| B24 | **An answer given by hand is held to the deployment its signed origin names, of the two.** | The app did not choose the deployment, the person did; the authenticator signed which one it was. Both are pinned, and nothing else on `getvela.app` is accepted |
| B25 | **The manifest exists only while a switch says so.** Written on, moved with the browser, removed with the last switch off; a developer build writes only where `VELA_SIGNTHIS_HOSTS_DIR` says. | A file in another program's folder is a setting of the person's; it must not appear because the app started, nor outlive the choice that made it. A test must never reach a person's browser |
| B26 | **Paste is a line under the buttons, and the clipboard is touched only on the person's press.** | It is the last resort (D5). A clipboard read at any other time would take whatever the person copied last |
| B29 | **Elume is asked about the request the sheet's press hands to SignThis, beside the hand-off, and about nothing before it.** The block shows on the sheet's waiting status (and on the own send's confirm while it is busy), where SignThis's window stands beside it. | A transaction's request exists only after the press (nonce, gas, validity window); an explanation of a request built earlier would not be of the bytes signed (B5). Alternative: a request built for Elume when the sheet opens: it sends every sheet's request before the person has done anything, and its fingerprint is never the one signed |
| B30 | **After the first ask, each request that account hands to SignThis is explained, until Disconnect.** The form's offer ("Explain with Elume") is shown only to an account with no live credential; its press signs in. | "The wallet does it the first time the person asks" implies later times are not asked again. Alternative (shares less, open to the owner): a press per request, which adds a second button to every sheet and spends no point unasked |
| B31 | **Elume is sent the SignThis request without its `claims`, `params.credentials` and `params.route`.** The same `id`, recipe and `expect`, so the challenge and fingerprint are unchanged; "Read it on Elume" links the same bytes. | An explanation needs the recipe, not the account's name, the site the person is on or the passkeys' ids. Elume itself treats two requests that differ only in `id` or `claims` as the same call. Alternative: the bytes as handed |
| B32 | **Elume's words are its explanation (`explain: true`): the plain paragraph open, at most three lines, each with its grade.** Grades: `Verified` and `Rpc` → fact, `Simulated` → simulation, `Inference` → inference, `Claim` → claim, `Inconclusive` → inconclusive, labelled in Elume's own words for its grades. A line with a grade the core does not know, a control, bidi or zero-width character, more than 600 characters, or one Elume's verifier found contradicting its card is not drawn. No words: "Read it on Elume" only | The overview and the brief are closed sentence ids a client must word itself; worded by the wallet they would be the wallet's words, not Elume's (I2). The explanation is Elume's text with Elume's basis. Elume writes it in `en` and `zh` only |
| B33 | **What Elume's brief says to watch is Elume's warning**: a `brief.watch` line that is not `generic` adds one line ("Elume flags something to check") and draws the block at caution (`clear_signing::with_explained`: raises to caution, never lowers). It holds no button. | I2 lets the explained provenance add a warning. A warning that held the button would let Elume decide (B4) and hold the signature back (I2) |
| B34 | **Folded so the short sheet stays short.** On the form, at most one quiet line (the offer, with "Elume sees each request it explains.", or once, "Elume explains it when SignThis opens."). On the waiting status, the plain paragraph open, the other lines behind one closed "More from Elume", then "Read it on Elume". | The form's one point is the choice and the button; the waiting status has the room and is what the person sees beside SignThis. The privacy line is the notice before the first call (security review, I2) |
| B35 | **The sign-in signs as little as it can.** The message carries `Expiration Time` (the nonce's end), so the signature is worthless after ten minutes anywhere. The nonce's `domain` and `uri` must be the configured Elume's, its chain Arc Testnet or Arc, its nonce 32 lowercase hex digits; otherwise nothing is signed. The answer must name this account. | Elume allows `Expiration Time`; a sign-in that names another site, URI or chain is not this sign-in. Alternative: any chain Elume names |
| B36 | **The signature sent is always ERC-6492's envelope;** the account's code on Elume's chain is not read. | Elume's validator takes the envelope from a deployed account too. Reading the code would be one more request, to a network the person may not use. Alternative: read it, and send the bare ERC-1271 signature when deployed (the core takes `code` for a shell that has it) |
| B37 | **The credential's life is mirrored: each use Elume answers moves its ninety days in the wallet too; past them the token is not sent.** `sign_in` on any call forgets it; the next sheet offers to sign in. | Elume moves the expiry on use but does not say so in its answers; a token the wallet knows is dead is never sent. On the waiting status the `sign_in` offer is "Signed out of Elume" with "Read it on Elume": SignThis has the request, so the sign-in waits for the next sheet |
| B38 | **Elume's host is `https://elume.dev`; a development build may name another** (`VITE_ELUME_SITE` on the web and the extension; the core takes `https://…` or a loopback `http://localhost` / `127.0.0.1` host and nothing else). The extension's manifest is unchanged: it already holds `*://*/*`, and Elume answers CORS `*`. | Tests and live runs must never reach the production Elume |
| B39 | **Settings shows an account's Elume row only once it is signed in**: the plan and points from `/api/v1/account` (read at most once a minute), "Manage on Elume", Disconnect. Signing in is not offered there. Disconnect forgets the credential first, then asks Elume to remove it. | A row about a service the person never used is noise; signing in belongs where the explanation is asked for. Forgetting first means the wallet holds no token whatever Elume answers |
| B40 | **Labels and app name.** `app` is `Vela Wallet`; the label is the kind of client (`Web`, `Chrome extension`; the desktop and the phones their platform's name), never the person's or the device's own name. | The label is sent to Elume and listed on its page; a device name can carry a person's name |
| B41 | **An AirKeys owner is learned by filming its `accounts` code, and kept on the device that filmed it.** Its number (`from.index`) and address, under `vela.airkeys.owners`, not in the multisig's record. | AirKeys gives an address only by that code (§4), and the request needs the number with it. The multisig's record is the machines' (I4: nothing in them changes), and a label decides nothing. Alternative (open to the owner, O8): carry it in the record, so that every device of every member knows it, at the cost of a change to the machines |
| B42 | **"Approve with AirKeys" is offered only for a member this device keeps as an AirKeys account.** On any other device that member's row offers "Sign with another wallet", as before. | The request must name the account's number; a guessed `#0` asks the phone for an account it refuses if wrong. Alternative (O8): offer it for every plain member and film the `accounts` code first |
| B43 | **A wrong answer is dropped and filming goes on**, with one line; nothing about it ends the wait. | The phone answers the same request with the same reply, so a refused answer can only be another request's, another phone's, or a forgery: a person who filmed the wrong phone should be able to film the right one. SignThis's camera ends the wait on an answer it refuses because a second answer to the same request cannot come |
| B44 | **The core writes the request byte for byte and checks its digest twice.** The safeTxHash from the multisig module, and EIP-712's hash of the typed data as written (`eip712::hash_typed_data`); unequal, nothing is shown. | The phone hashes what it is given (§10.3): two independent computations make sure what it shows is the transaction the wallet holds. Checked against AirKeys's own reader and signer (`rust/scripts/airkeys-crosscheck.mjs`) |
| B45 | **Always the reference sender's low density; three speeds; Fast first.** No large cells for short requests (B27 is the phone's). | A phone films it, close and fast; I4 says the low density. Fast is SignThis's default for a code a computer shows |
| B46 | **The wait is five minutes, as SignThis's.** | An approval does not expire, but a camera and a code on screen should not outlast the person's attention. Pressing again costs one request |
| B47 | **The web reads camera frames in the core.** The `<video>` frame is drawn to a canvas and its pixels handed to the core's `Reception` (converted to Y′CbCr there); the code is drawn from the core's `LumenSender` frames, one pixel a cell, scaled by a whole number, never smoothed. | One reader and one sender on every shell, the ones the phones run. The cost is the conversion of each frame in wasm |
| B48 | **A ceremony with no account offers the extension by one line on its card, and the flow keeps the first choice; the account then signs where it was made.** (Replaces, for the web wallet and Vela's Chrome extension, "they go to the web deployment … here there is no account yet".) | D13 keeps the choice per account, and before the account exists the person's press is the only certain signal (D14's reason). B3 holds: the line appears only for an extension the core accepts, and the button stays the web page. One choice per flow, because the key and its proofs are one act: a second question mid-flow asks what was just answered, and a key made in one deployment proved in the other gains nothing. A flow does not move to the web page by itself when the extension goes (B23's reason): the card says so and the person presses. The account then signs in the extension because that is the person's latest word on it; offering it again on the first signature would ask twice. Alternatives: the offer's own sheet before every create and sign-in (a second screen for everyone, for the few who have the extension); choosing per card (a create could put its key and its proof in different places) |
| B49 | **How a key is backed up is a fact of its provider, and an AirKeys key is named and described as recovered by its phrase.** A provider entry says whether its backed-up keys are synced or recovered from a recovery phrase; a backed-up key is described by that ("Recoverable by phrase" for AirKeys), never as cloud-synced, and a key the authenticator does not call backed up stays "Device-bound". The gate is unchanged and holds no rule for AirKeys. | The words for a synced passkey would tell the person their key is copied somewhere it is not, and "Device-bound" would hide that the phrase brings it back (the owner's decision). The backup is the authenticator's statement, which Vela cannot check, and for AirKeys it holds only if the phrase was kept: so the words say how the key comes back, the one sentence says to keep the phrase, and the tone is not the green of a verified fact. Kept per provider, not per product, so a second provider of this kind is one entry. Alternatives: keep "Cloud-synced" for every backed-up key (wrong about where the copy is); a rule that recognises AirKeys' credential ids (a guess any authenticator could trip; older AirKeys passkeys stay security keys instead) |

## Security review

To be done on the first build of each interface, as for 109. What it must look at:

- **I1.** That no shell can sign for value outside SignThis; that the origin rule in the answer cannot be met by another page on `getvela.app`; the line about who asks, against every way a page can be opened (popup, link, app link, frame), and whether a site outside `getvela.app` can make itself look like one inside it; a request that names an rpId above the one the wallet uses; the camera and paste channels as ways to show a prompt for a request the wallet did not make; the desktop's native host (what any program on the computer can learn or cause by starting it or by connecting to the app's socket, and that the origin rule for answers given by hand cannot be met by a page other than the two pinned); recovery as a way around D1 now that the person opens it (D14): what a stored setting can be made to do on each shell (on the web a script on the wallet's origin could already ask the passkey itself; a native app's setting must not be writable by anything but the app), whether a person can be talked into turning it on and what that gives an attacker beyond the wallet's own sheet, and whether the standing mark is enough to keep the mode from being left on.
- **I2.** That nothing Elume returns can lower a warning, hide a line of the core's, or be drawn as the wallet's words; what the request reveals to Elume (addresses, calls) and that the person was told before the first call.
- **I3.** The message as a phishing target; replay of the exchange; what a stolen credential can do and for how long; removal.
- **I4.** A code shown by something other than the wallet; an answer for another digest or another Safe; delegatecall in what the phone is asked to sign.

## How it is built

Each step leaves every shell working.

| | Step | In |
|---|---|---|
| 1 | S1, S2 (one build); `signthis.getvela.app` serves the release's files unchanged | SignThis; Vela (the pin: the release's `H`) |
| 2 | The recipe builder and the answer check in the core, with vectors; the venue's new values | `vela-core` |
| 3 | The web wallet and the Chrome extension sign through SignThis (page, then extension by S6). Built (2026-12-01): a create or a sign-in through the extension by the person's choice (D16, B48): the core's `ceremony_route_web_flow` and `Account::after_signthis_flow` (wasm `ceremonyRouteWebFlow`, `signThisAccountAfterFlow`), the line on the ceremony card; the desktop and the phones not yet | `vela-core`, `app-web/vela-wallet` |
| 4 | Desktop through the URL channel; then S5 | `app-desktop`, SignThis |
| 5 | iOS and Android through the URL channel and the custom scheme; the domain associations for passkeys removed; the Safari extension removed (D11); recovery on the core's authenticator | `app-ios`, `app-android`, `app-web/getvela.app` |
| 6 | S3, S4, S5 b (SignThis `25768ce`); the core's rules for all three; the desktop by native messaging and paste; then the phones reach the extension by camera | SignThis; `vela-core`, `app-desktop`; the phone shells |
| 7 | E1–E3 on sub3's sandbox; I3 in the core and the shells; the explained block. Built (2026-11-30): the core (`elume_link`, `with_explained`), the web wallet and Vela's Chrome extension; the desktop and the phones call the same core surface next | Elume; Vela |
| 8 | AirKeys §10; I4 on the web wallet, then the other shells. Built (2026-11-30): the core (`airkeys`, the `lumen` feature on for the web: the web core went from 9,450,486 to 9,757,362 bytes raw, 2,215,082 to 2,315,620 brotli'd, under the 2,500,000 budget) and the web wallet; the desktop and the phones call the same core surface next | AirKeys; Vela |

## Open

| | Question | Proposed |
|---|---|---|
| O2 | The numbers of the reminder: how many failed tries, how far apart, within how long | Three, ten seconds apart, within ten minutes. Approved by the owner on 2026-11-29 ("按你推荐做") |
| O3 | The sub3 product for Elume on the main network | The owner creates it when the sandbox run is good |
| O4 | When native messaging (S5 b) is built. It changes SignThis's page, so it makes a new `H`: a release, a deployment to both domains and a new pin in the core | Built with S3 and S4 in step 6 (SignThis `25768ce`, one new `H`); the desktop's side is "Native messaging on the desktop". Open for Windows, and for the owner's word on the 20 seconds |
| O5 | When `25768ce` is deployed to `signthis.getvela.app` | Deployed by the owner on 2026-12-03: `signthis.getvela.app` and `signthis.dev` serve both versions, every file the same bytes as the local build. `WEB_LAUNCH` is now `624cc5a6…131f`, so the desktop's paste card opens the web page's paste screen. `d405c34`'s answers are still accepted |
| O6 | Whether each explanation is asked by its own press, or every request of a signed-in account is explained (B30) | Every request, until Disconnect (as built); the owner's word |
| O7 | Elume's words beyond its explanation: the overview's and the brief's lines are ids a client must word, and the explanation is written in `en` and `zh` only | Elume adds each overview line's text in the request's locale (it has the words in fifteen); until then the wallet shows the explanation alone (B32) |
| O8 | How a device that did not film an AirKeys owner's `accounts` code learns it (B41, B42) | Until the owner says: it does not, and offers "Sign with another wallet" for that member. Next: "Scan AirKeys" on that member's row, which keeps the number only when the code names that address |

## Later

- A SignThis extension for Safari and Firefox.
- Vela accounts whose only key is an AirKeys passkey, created from the phone.
- Outside signers other than AirKeys on the camera transport (the format is AirKeys').
- A post-quantum owner (AirKeys' notes, 2026-10): a new algorithm in SignThis's `algs` and AirKeys' path, no change here.
