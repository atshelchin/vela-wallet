# AirKeys as an authenticator (draft)

AirKeys is a cold signer on a phone that never goes online. To SignThis it is a **security key**, like a YubiKey. Only the wire is different: animated codes filmed by a camera ([Lumen Code](https://lumencode.link)) instead of USB.

| WebAuthn role | With a YubiKey | With AirKeys |
| --- | --- | --- |
| Client: builds `clientDataJSON`, hashes it | The browser | The SignThis page |
| Authenticator: holds the key, builds `authenticatorData`, signs | The YubiKey | AirKeys |
| Transport | USB / NFC | Lumen Code, both ways |

The request, the recipe, the screen and the answer of [SPEC.md](SPEC.md) do not change. The requester receives the same answer as from any passkey.

**What is trusted.** Like a security key, AirKeys signs a hash it cannot read. What is signed is decided by the SignThis page; AirKeys only keeps the key off the network. So the page that talks to AirKeys must be a version the person trusts ([DEPLOY.md](DEPLOY.md)).

## 1. The key

An AirKeys passkey is not created. It is **computed** from the recovery phrase and a nickname, so the same phrase and nickname always give the same key.

- `h` = SHA-256 of the nickname: 1–32 characters, `a`–`z` and `0`–`9` only, as ASCII bytes (§6). Nothing is normalised.
- `n` = the COSE algorithm number without its sign: `7` for ES256 (`-7`).
- Path: `m/65738275'/8075'/n'/a'/b'/c'/d'`, every step hardened. `a b c d` are the first four 32-bit big-endian words of `h`, each with its top bit cleared. `65738275` is AirKeys' own root ("AIRK"); `8075` is "PK".
- **Credential id** = `n` as 2 bytes ‖ the first 16 bytes of `h`, 18 bytes in all, e.g. `0007 3fa9c1d2…`. It holds the whole path, so AirKeys can compute the key from the credential id alone, or from the nickname typed by the person.

The rpId is not part of the path. It goes into `authenticatorData` only.

**Algorithms.** v1 defines one: ES256 (P-256), derived with SLIP-10 (`nist256p1`). A later algorithm, post-quantum included, gets its own `n` and its own rule for turning the path into a key. The path, the credential id and the messages below do not change, and existing keys are not affected. The SignThis page needs no change: it passes `algs` on and returns what AirKeys sends.

## 2. Messages

Messages follow the AirKeys protocol rules: one JSON object per Lumen Code file, `"airkeys": 1`, lowercase hex without `0x`, unknown fields rejected.

Page → AirKeys:

```json
{ "airkeys": 1, "type": "passkey", "id": "…", "method": "get",
  "rpId": "example.com", "clientDataHash": "…",
  "credentials": ["…"], "name": "Alice", "algs": [-7] }
```

| Field | Meaning |
| --- | --- |
| `method` | `create` or `get` |
| `rpId` | The page's rpId |
| `clientDataHash` | SHA-256 of the `clientDataJSON` the page built |
| `credentials` | `get` only: the credential ids that may answer. Absent: any passkey may answer |
| `name` | `create` only: the name the requester suggests, any text (SPEC §2). It may not be a valid nickname. The key comes from what the person types |
| `algs` | `create` only: the request's `algs`, unchanged. AirKeys uses the first one it supports |

AirKeys → page:

```json
{ "airkeys": 1, "type": "passkey-signed", "id": "…",
  "credentialId": "…", "alg": -7, "publicKey": "…",
  "authenticatorData": "…", "signature": "…" }
```

`alg` and `publicKey` (SubjectPublicKeyInfo) are present for `create` only.

## 3. What the person does

AirKeys remembers one secret: the recovery phrase. It stores no nickname, no key and no list. The nickname is not a secret; the phrase is.

On the page the person chooses between "a passkey on this device" and "AirKeys". Every operation is two scans: the phone films the page, then the page films the phone.

| The request | On the phone, after filming the page |
| --- | --- |
| Names one credential id (signing for an account) | Nothing to type. The phone computes the key from the id and shows `example.com · 3fa9c1d2 · <hash digits>`. Confirm |
| Names no credential, or several (sign-in) | Type the nickname, like an account name when signing in. Confirm |
| `create` | Type the nickname twice. Confirm |

`3fa9c1d2` is the passkey's **mark**: the start of `h`, always the same for the same nickname. The page shows it too.

A mistyped nickname gives a different, valid key. What catches it:

- **Several credential ids named:** the phone refuses unless the typed nickname gives one of them.
- **`create`:** typed twice. If the suggested `name`, in lower case, is another valid nickname, the phone says so. If it cannot be a nickname at all, the phone says that the site suggested a name that cannot be used as typed. The person chooses.
- **Sign-in with no credential named:** the phone cannot check. The person can recognise the mark, and the requester finds no account for a wrong nickname.

A nickname is 1–32 characters, `a`–`z` and `0`–`9` only. So it is spelled one way on every keyboard, and it has no invisible or look-alike character. The phone turns `A`–`Z` into `a`–`z` as they are typed and refuses anything else. It shows the nickname in clear while it is typed.

## 4. What each side does

**The page** runs SPEC §3 to the end of step 4 (build, compare, show, confirm). Then it:

1. Builds `clientDataJSON` exactly as a browser does: `{"type":"webauthn.get","challenge":"<base64url>","origin":"<page origin>","crossOrigin":false}` (`webauthn.create` for `create`).
2. Shows the message as a code, and shows the first 8 hex digits of `clientDataHash`.
3. Films the reply and checks `id`. It does not verify the signature; the requester does (SPEC §6).
4. Returns the answer of SPEC §6 with `attachment: "cross-platform"`. For `create` it wraps the reply into an `attestationObject` (format `packed`, self attestation, the reply's `alg`). The page handles no key and no signature format itself.

**AirKeys**:

1. Derives the key from the credential id or the typed nickname (§1, §3).
2. Shows the rpId, the mark and the first 8 hex digits of `clientDataHash`. The person compares them with the page and confirms.
3. Builds `authenticatorData`: `SHA-256(rpId) ‖ flags ‖ 00000000`. Flags are `0x05` (present, verified) for `get`, and `0x45` plus the credential data for `create`. The counter is always zero.
4. Signs `authenticatorData ‖ clientDataHash` with the key's algorithm. For ES256: ECDSA over SHA-256, deterministic (RFC 6979), low-S, DER.

For `create` the signature is made with the new key itself. It proves possession of the key and covers the `create` challenge.

## 5. Differences from a browser passkey

| | Browser passkey | AirKeys |
| --- | --- | --- |
| `create` twice with the same nickname | Two different keys | The same key |
| Attestation | From the authenticator's maker | Self-signed: proves the key, not the device |
| rpId check | Enforced by the browser | The page states it; AirKeys shows it |
| `userHandle` | Returned | `null` |
| Finding a passkey without a credential id | The device lists what it stores | The person types the nickname. `discoverable` is `true` |
| Stored on the device | The key | Nothing but the recovery phrase |
| Algorithms | Whatever the platform offers | Whatever AirKeys implements; ES256 in v1 |

## 6. Exact bytes

Test vectors for everything below are in `vectors/airkeys/test-vectors.json`.

**Recovery phrase.** BIP-39, NFKD, optional passphrase; the seed feeds SLIP-10.

**Nickname.** 1–32 characters, each `a`–`z` or `0`–`9`. `h` is SHA-256 of these ASCII bytes. Nothing is normalised: a text with any other character (upper case, a space, a hyphen, a letter outside ASCII, a control character) is not a nickname and is refused, never trimmed or mapped. An input field may turn typed `A`–`Z` into `a`–`z`, and nothing else.

**`clientDataJSON`.** Exactly `{"type":…,"challenge":…,"origin":…,"crossOrigin":false}` in this order, with no other member. `challenge` is base64url without padding. Strings are escaped as WebAuthn specifies: `"` and `\` with a backslash, control characters as `\u00xx`.

**Message.** `id` is the request's id without `0x`. `name` and `algs` are required for `create` and absent for `get`. Limits are those of SPEC: 1–16 credentials, 1–16 algorithms, a name of 1–64 bytes. `rpId` is a lowercase host name, not an IP address. Only credential ids of exactly 18 bytes are sent. When the request names credentials and none is 18 bytes, the page does not offer AirKeys.

**What AirKeys refuses.** A message with an unknown field, a `null`, a credential id that is not 18 bytes, a repeated id, or no algorithm it supports. An 18-byte id of an algorithm it does not know is ignored.

**The line to compare.** The page shows `rpId · mark · hash digits` when the request names exactly one passkey, and `rpId · hash digits` otherwise. AirKeys always shows three parts; its mark appears once a nickname is typed.

**Files.** `airkeys-passkey.json` and `airkeys-passkey-signed.json`. Both sides decide by the content, not by the name.

**`authenticatorData` for `create`.** `SHA-256(rpId) ‖ 45 ‖ 00000000 ‖ AAGUID (16 zero bytes) ‖ 0012 ‖ credential id ‖ COSE key`. For ES256 the COSE key is `{1: 2, 3: -7, -1: 1, -2: x, -3: y}`, 77 bytes.

**Signature (ES256).** Compute `(r, s)` with RFC 6979, then replace `s` by `n − s` if it is the larger of the two, then encode as DER.

**What the page checks in the reply.** The file is at most 64 KiB; `id` is the pending one; no unknown field; for `get`, `credentialId` is one it sent and `alg`/`publicKey` are absent; for `create`, `alg` is one of the request's and `credentialId` is not in `exclude`. It checks no signature, flag or hash.

**Answer.** `attachment: "cross-platform"`, `userHandle: null`; for `create`, `transports: []`, `discoverable: true`, and `attestationObject` = CBOR `{"fmt": "packed", "attStmt": {"alg", "sig"}, "authData"}`.

## 7. What to know before using it

- **One nickname is one key on every site.** The rpId is not in the path. A signature is still bound to one site through `authenticatorData`, but two sites can see that the same key is used.
- **A false page can name any site.** No browser checks the rpId for AirKeys. A page the person films can ask for a signature for any rpId; AirKeys only shows it. Read the site on the phone.
- **A nickname can be guessed.** The credential id is a hash of the nickname, so someone who guesses the nickname can compute the id. This gives no access to the key.
