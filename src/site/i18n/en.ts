// The site's English text: the source every other locale is written from.
//
// Markup inside a string (the same subset as the specification documents):
//   `code`           code, hex, field names: never translated
//   **bold**
//   [text](#demo)    a link to a section of the homepage
//   [text](doc:spec) a link to a document (spec, channels, deploy, examples, airkeys)
// {name} is a value filled in by the page: keep it as it is.

export const strings = {
  // ---- document ----
  title: "SignThis — a passkey signing page you can check",
  description:
    "SignThis is a signing page for Ethereum smart-contract accounts whose signer is a passkey. It shows every part of what is signed, builds the challenge itself, and signs only that.",
  skip: "Skip to the content",
  navDemo: "Demo",
  navVersions: "Versions",
  navDevelopers: "Developers",
  navDocs: "Specification",
  language: "Language",
  noscript: "The demo and the version list need JavaScript. Everything else on this page works without it.",

  // ---- the first screen ----
  heroTitle: "The passkey signing page you can check",
  heroLead:
    "SignThis is the page where a passkey signs for an Ethereum smart-contract account. It shows every part of what is signed, and its bytes are published so that anyone can check them.",
  ruleLabel: "The whole protocol is one rule",
  rule: "The request says what the challenge is made of. The page shows every part, builds the challenge itself, and signs only that.",
  heroForTitle: "For",
  heroFor:
    "Wallets and apps whose smart-contract accounts are signed with passkeys. The page knows no account, no contract and no signature algorithm: they arrive in the request.",
  heroAgainstTitle: "Defends against",
  heroAgainst: "Poisoned dependencies, signing what you cannot see, and swapped files — though on the web, a swap between the wallet's check and the browser's fetch goes unseen.",
  heroRemainsTitle: "Does not defend against",
  heroRemains: "A taken-over domain, and a person who approves a malicious transaction that is clearly shown.",
  heroTry: "Try it",
  heroRead: "Read the specification",

  // ---- fact or claim ----
  factTitle: "Every line is a fact or a claim",
  factLead: "The signing page marks where each name on the screen comes from. A claim is never signed.",
  tagSigned: "signed",
  tagPage: "page",
  tagClaim: "claim",
  factSignedTitle: "Fact: part of what you sign",
  factSigned:
    "EIP-712 type names, field names, the domain and every value are hashed into the challenge. Change one and the contract rejects the signature.",
  factPageTitle: "Fact: worked out by the page",
  factPageExample: "Transfer {amount} (base units) of token {token} to {to}",
  factPage:
    "The page decodes the signed bytes itself and says what they do. It recognises a shape by its structure, never by an address.",
  factClaimTitle: "Claim: the requester's word",
  factClaim:
    "A token symbol, a number of decimals, the requester's own name. Shown so that you can read it, never checked and never signed.",
  factOpaque:
    "A value that may hide content, such as a long `bytes` literal, is marked **opaque** and counted, and signing it needs one more confirmation.",

  // ---- threats (DEPLOY.md §3) ----
  threatsTitle: "What it protects against, and what it does not",
  threatsLead:
    "These are the rows of the threat table in the [deployment document](doc:deploy). A page cannot prove that it was not replaced: the proof comes from outside it.",
  thThreat: "Threat",
  thDefence: "Defence",
  thRemains: "What remains",
  none: "None",
  t1: "Poisoned dependency",
  d1: "No runtime dependency. The build depends on Bun only.",
  r1: "Bun itself. Reproducible builds and independent rebuilds can find it.",
  t2: "Files replaced on the server",
  d2: "Versions named by their hash, Subresource Integrity, and a requester should check `H` before it opens the page.",
  r2: "The browser fetches the page again after that check, and a web deployment cannot detect a swap in between. The browser extension, specified but not yet built, is not exposed to this.",
  t3: "Domain taken over",
  r3: "The new owner can serve any page and ask the passkeys of that rpId to sign. For a high-value account, the answer is the browser extension with an rpId on a domain you control, but the extension is specified and not built yet.",
  t4: "What is shown is not what is signed",
  d4: "The page builds the challenge from the very values it shows.",
  t5: "Shown but not understood",
  d5: "Opaque marks, and shapes the page recognises and describes.",
  r5: "An unrecognised shape is shown in full but not explained, and an opaque value is marked, not decoded. You may ask an explainer.",
  t6: "A phishing site uses the real page",
  d6: "The page shows the signed content and the origin the browser verified.",
  r6: "A person can still approve a malicious transaction that is clearly shown.",
  t7: "Another app registers the same `signthis-<app>` scheme",
  d7: "The requester verifies every answer.",
  r7: "It can intercept an answer, so the requester waits in vain. It cannot forge one.",
  t8: "An injected page sends data away",
  d8: "The page's policy forbids every network request, and that policy is part of the hashed bytes.",
  t9: "A false page asks AirKeys to sign",
  d9: "The key never touches a network. The phone shows the rpId and the first digits of the hash.",
  r9: "AirKeys signs a hash it cannot read, so the page that talks to it must be a trusted version.",

  // ---- demo ----
  demoTitle: "See it work",
  demoLead:
    "Here this site plays the wallet. It builds a request, checks the signing page's hash, opens the real signing page over the postMessage channel, and checks the answer that comes back.",
  demoTransfer: "Sign a token transfer",
  demoTransferNote: "A Safe operation on chain `8453`: a `transfer` of `25000000` base units of token `0x8335…2913`. The request's own claims call it 25 USDC, and the signing page shows that as a claim. It is only signed: nothing is sent to any chain.",
  demoSignin: "Sign in",
  demoSigninNote: "A text challenge, as when you sign in. No passkey is named: you choose one.",
  demoCreate: "Create a demo passkey",
  demoCreateNote:
    "No passkey for {rpId} yet? Create one first. Your device keeps it like any other passkey, and you can delete it there.",
  demoVersionLabel: "Signing page",
  demoAccepts: "A wallet ships the list of versions it accepts. This demo accepts the newest one in `releases.json`.",
  demoChecking: "Fetching {url} and computing its SHA-256…",
  demoHashOk: "SHA-256 of `sign.html` is `H`: this is the version the demo accepts.",
  demoHashBad: "SHA-256 of the fetched page is {got}, not `H`. The demo will not open it.",
  demoHashError: "Could not fetch the signing page: {error}",
  demoNoVersion: "`releases.json` lists no version that can sign, so the demo has nothing to open.",
  demoRefetch: "The browser fetches the page once more when it opens it. A web deployment cannot detect a swap between the two fetches.",
  demoStepRequest: "The request",
  demoExpect: "This site computed the challenge itself and sent it as `expect`:",
  demoRequestJson: "Request JSON",
  demoStepPage: "The signing page",
  demoWaiting: "The signing page is open in its own window. Read it, then sign or decline there.",
  demoBlocked: "The browser blocked the window. Allow pop-ups for this site and try again.",
  demoClosed: "The signing window closed without an answer.",
  demoAnswered: "The signing page answered, and this site closed its window.",
  demoStepAnswer: "The answer, and what this site checked",
  demoAnswerJson: "Answer JSON",
  demoSigned: "Signed.",
  demoCreated: "A passkey was created: {id}",
  demoError: "Answered with the error `{code}`.",
  demoAllPass: "Every check passed.",
  demoSomeFail: "A check failed: a wallet would drop this answer.",
  pass: "pass",
  fail: "fail",
  skipped: "not checked",
  chkVersion: "The answer is version 1",
  chkId: "`id` is the pending request's",
  chkRequestHash: "`requestHash` is the SHA-256 of the request bytes this site sent",
  chkChallenge: "The signed challenge is the one this site computed",
  chkType: "`clientDataJSON.type` is {type}",
  chkOrigin: "`clientDataJSON.origin` is the signing page this site accepts",
  chkRpId: "`authenticatorData` starts with the SHA-256 of the rpId",
  chkUv: "The user-verified flag is set",
  chkSignature: "The signature verifies with the passkey's public key",
  chkSignatureUnknown: "This site does not know this passkey's public key. It learns it when you create the passkey here.",
  chkKey: "The key in the attestation is the answer's `publicKey`",
  chkShape: "The answer has the shape the specification gives it",

  // ---- versions (DEPLOY.md §1.2) ----
  versionsTitle: "Every version, by its hash",
  versionsLead:
    "A version is three files under `b/<H>/`, where `H` is the SHA-256 of `sign.html`. A published version never changes, and no address means \"the latest\": a wallet names the version it opens.",
  versionsLoading: "Reading `releases.json`…",
  versionsError: "Could not read `releases.json`: {error}",
  versionsEmpty: "No version is published yet.",
  colVersion: "Version `H`",
  colDate: "Date",
  colSource: "Source commit",
  colStatus: "Status",
  statusValid: "not revoked",
  statusRevoked: "revoked",
  dirty: "built with uncommitted changes",
  unknown: "unknown",
  openVersion: "Open",
  hashHere: "Hash it here",
  hashHereOk: "SHA-256 matches `H`",
  hashHereBad: "SHA-256 is {got}",
  verifyTitle: "Check a version yourself",
  verifyLead: "You need nothing from this site but the bytes.",
  verify1Title: "Hash sign.html",
  verify1: "Download `b/<H>/sign.html` and compute its SHA-256. It must equal `H`.",
  verify2Title: "SRI pins the rest",
  verify2:
    "`sign.html` loads its one script and its one stylesheet with `integrity=\"sha256-…\"`. The browser runs nothing whose hash differs, and the page's own policy forbids every network request.",
  verify3Title: "Rebuild from source",
  verify3: "The build is reproducible: the same source commit, built with `bun run build.ts` and Bun {bun}, gives the same `H` on any machine. The source is not public yet; once it is, rebuilding is the third check anyone can do.",
  verifyHere: "The \"Hash it here\" button runs code served by this site. The commands above do not.",

  // ---- developers ----
  devTitle: "Integrate in five minutes",
  devLead:
    "Your wallet already computes the challenge its contract will check. Send the signing page the recipe of that challenge and the value you expect.",
  dev1Title: "Write the request",
  dev1: "The recipe says what the challenge is made of; `expect` is the challenge you computed. Here, a sign-in with a text challenge.",
  dev2Title: "Send it",
  dev2: "Open the page with `#ch=post`, wait for `ready`, and post the request as a string. A native app puts it in the address instead: `#r=<base64url(request)>`.",
  dev3Title: "Read the answer",
  dev3: "The answer carries the request's `id`, the SHA-256 of the request bytes, and the authenticator's output, unchanged.",
  dev4Title: "Verify it",
  dev4: "An answer is transport, not authority. Before you use it, check that:",
  devCheck1: "`id` is pending, and `requestHash` matches its request;",
  devCheck2: "`clientDataJSON.challenge` is the challenge you computed, and `type` is `webauthn.get` or `webauthn.create`;",
  devCheck3: "`authenticatorData` starts with the SHA-256 of the rpId and has the UV flag;",
  devCheck4: "`clientDataJSON.origin` is a signing page you accept;",
  devCheck5: "the signature verifies for a key of the account.",
  docsTitle: "The specification",
  docsLanguages: "Each document is also available in Simplified Chinese.",
  docSpecName: "Protocol",
  docSpec: "The request, the recipe, what the page shows and refuses, and the answer.",
  docChannelsName: "Channels",
  docChannels: "How a request reaches the page and the answer returns: URL, postMessage, Lumen Code.",
  docDeployName: "Deployment",
  docDeploy: "Publishing, integrity, the rpId, and the threat table.",
  docExamplesName: "Examples",
  docExamples: "Recipes for real wallet operations.",
  docAirkeysName: "AirKeys",
  docAirkeys: "A cold signer used as a security key.",

  // ---- AirKeys ----
  airTitle: "A phone that never goes online, as your security key",
  airLead:
    "AirKeys is a cold signer on a phone. To SignThis it is a security key, like a YubiKey. Only the wire is different: animated codes filmed by a camera (Lumen Code) instead of USB.",
  air1: "The key is computed from the recovery phrase and a nickname. The phone stores nothing but the phrase.",
  air2: "Every operation is two scans: the phone films the page, then the page films the phone.",
  air3: "The phone shows the site and the first digits of the hash. You compare them with the page, then confirm.",
  airTrust:
    "Like any security key, AirKeys signs a hash it cannot read. The signing page decides what is signed, so it must be a version you trust.",
  airRead: "How AirKeys works",

  // ---- footer and document pages ----
  footerDraft: "SignThis v1 is a draft.",
  footerNoThirdParty: "The files this site ships load nothing from any other server.",
  docHome: "SignThis home",
  docContents: "Contents",
  docOtherLanguage: "Other language",
};

/** English is the source: nothing is "the same as English" by accident. */
export const sameAsEnglish: readonly string[] = [];
