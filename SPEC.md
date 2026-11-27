# SignThis Protocol v1 (draft)

SignThis is a signing page for Ethereum smart-contract accounts whose signer is a passkey.

A passkey ceremony — creating a passkey or signing with one — carries one value the caller controls: the **challenge**. The whole protocol is one rule about it:

> **The request says what the challenge is made of. The page shows every part, builds the challenge itself, and signs only that.**

Everything on the screen is a **fact** or a **claim**:

- **Fact** — it goes into the challenge, or the page worked it out from what does.
- **Claim** — the requester says so and the page cannot check it. A claim is never signed.

The page knows no account, no contract and no signature algorithm. They arrive in the request.

Other documents: [CHANNELS.md](CHANNELS.md) (how a request travels), [DEPLOY.md](DEPLOY.md) (publishing, integrity, rpId, threats), [EXAMPLES.md](EXAMPLES.md), [AIRKEYS.md](AIRKEYS.md) (a cold signer used as a security key).

Status: draft. "MUST", "SHOULD" and "MAY" are used as in RFC 2119.

## 1. Request

```json
{ "v": 1, "id": "0x…", "method": "get", "rpId": "example.com", "params": { }, "claims": { } }
```

| Field | Required | Meaning |
| --- | --- | --- |
| `v` | yes | `1` |
| `id` | yes | 16 random bytes, new for every request |
| `method` | yes | `create` or `get` |
| `rpId` | no | The rpId the requester expects; a different one is answered `wrong_rp` |
| `params` | yes | §2, §3 |
| `claims` | no | Free-form statements by the requester, at most 32 keys, e.g. `{"requester": "Example Wallet"}`. Shown as claims; values that are not strings are shown as compact JSON |

Format:

- UTF-8 JSON, at most 256 KiB.
- Bytes and addresses are lowercase `0x` hex. Integers are decimal strings, except `v`, `chainId` and COSE algorithm numbers.
- **An unknown field or a repeated key makes the request `malformed`.** `v` is read first: another version is `unsupported`, whatever else the request holds.
- `requestHash` = SHA-256 of the request bytes exactly as received.

## 2. `create` — make a new passkey

```json
"params": { "name": "Alice", "algs": [-7], "exclude": ["0x…"], "route": { },
            "challenge": { "op": "sha256", … }, "expect": "0x…" }
```

| Field | Required | Meaning |
| --- | --- | --- |
| `name` | yes | Shown in the system's passkey list, 1–64 bytes, no NUL character |
| `challenge` | yes | A **recipe**: what the challenge is made of (§3.1) |
| `expect` | yes | The challenge the requester computed itself |
| `algs` | no | COSE algorithm numbers in order of preference, at most 16, each a 32-bit integer. Default `[-7]` (P-256). Passed to the browser unchanged |
| `exclude` | no | Existing credential ids that must not be replaced, at most 64. A credential id is 1–1023 bytes |
| `route` | no | Where to look first; the person may choose otherwise: `{"hints": ["client-device" \| "hybrid" \| "security-key" \| "airkeys"], "attachment": "platform" \| "cross-platform"}` |

The challenge is built, compared with `expect`, shown and confirmed exactly as in `get` (§3). The requester decides what it binds the new passkey to — a nonce, an account, a registry entry — and the page shows it.

A `create` challenge is recorded with type `webauthn.create` and is signed only by an attestation key, when the authenticator attests. It is never an assertion, so it cannot authorise a transaction.

The page MUST require a discoverable credential and user verification, MUST request `attestation: "direct"` and `credProps`, and MUST set `user.id` to `UTF8(name) ‖ 0x00 ‖ UTF8(uuid-v4)` (16 random bytes if that exceeds 64 bytes).

## 3. `get` — sign with an existing passkey

Every use of a passkey is a `get`: a transaction, a message, a proof, a sign-in.

```json
"params": {
  "credentials": [ { "id": "0x…", "transports": ["internal"] } ],
  "route": { },
  "challenge": { "op": "eip712", … },
  "expect": "0x…"
}
```

| Field | Required | Meaning |
| --- | --- | --- |
| `challenge` | yes | A **recipe**: what the challenge is made of (§3.1) |
| `expect` | yes | The challenge the requester computed itself |
| `credentials` | no | The passkeys that may answer, up to 16. Absent: the person picks one (sign-in) |
| `route` | no | As in §2, without `attachment` |

For both methods the page does exactly this:

1. **Build** the challenge by evaluating the recipe.
2. **Compare** it with `expect`. If they differ, answer `mismatch` and stop. A signature over a challenge the requester does not expect would be wasted.
3. **Show** every value of the recipe, each marked fact or claim (§4).
4. **Wait** for one human confirmation.
5. **Sign** the challenge it built.

`expect` is only compared. It is never signed.

### 3.1 Recipe

A recipe is a tree. Leaves are values; nodes are steps. A value has a Solidity ABI type and is written as hex (`address`, `bytes`, `bytesN`), a decimal string (`uintN`, `intN`), a boolean, a string, or an array (arrays and tuples).

| `op` | Fields | Result |
| --- | --- | --- |
| `eip712` | `domain`, `types`, `primaryType`, `message`, `output` | EIP-712 hash. `output: "preimage"` returns the 66 bytes before the last hash |
| `eip191` | `message` | `personal_sign` hash |
| `call` | `function`, `args`, `names` | Calldata: `selector ‖ abi.encode(args)` |
| `abi` | `items` | `abi.encode` |
| `packed` | `items` | `abi.encodePacked` |
| `keccak256` | `data` | Keccak-256 |
| `sha256` | `data` | SHA-256 |
| `text` | `text` | The text itself, as UTF-8 |

- A step may stand in place of a `bytes` value, of a `bytesN` value when its result is N bytes long, or of a `uint256` value when its result is 32 bytes long.
- An item is `{ "type", "value", "name" }`; `name` is optional. A `packed` item of type `bytes` MAY add `"lengthPrefix": "uint256"`.
- The top step MUST be `eip712` (with `output` absent or `"hash"`), `eip191`, `keccak256`, `sha256`, `text` or `packed`.
- `text` and a top `packed` are for challenges that are not hashes, such as a sign-in nonce or an account's own packed structure. Each is 1 to 1024 bytes long and **never 32 bytes**: a challenge the length of a hash is always built from visible parts. `text` is allowed at the top only.
- Integers are decimal strings without sign or leading zeros (`-` for a negative `intN`). A JSON number is not an integer value.
- At most 32 levels of steps (the top step is level 1), 4096 steps in all, and 32 levels of nesting inside a type or a value.

There are no variables, loops or conditions. These eight steps are the whole language.

A Safe account signing the message "Hello":

```json
{ "op": "eip712",
  "domain": { "chainId": 1, "verifyingContract": "0xAccount…" },
  "types": { "SafeMessage": [ { "name": "message", "type": "bytes" } ] },
  "primaryType": "SafeMessage",
  "message": { "message": { "op": "abi", "items": [
    { "type": "bytes32", "value": { "op": "eip191", "message": "0x48656c6c6f" } } ] } } }
```

The account address and the `SafeMessage` type come from the request. A new module, a new EntryPoint or a new account implementation changes the request, never the page.

### 3.2 Why the page does not need to know the verifier

The contract that verifies the signature decides which challenge is valid. The page does not know that contract, and does not need to:

- **The requester knows**, because it must compute the same challenge to use the signature.
- **A wrong recipe is harmless.** The signature fails on-chain and authorises nothing.
- **A right recipe is honest.** The values on the screen are the values the account will act on.

## 4. What the page shows

**The first screen** holds only what the decision needs:

1. **Who asks** — a fact when the browser verified it, a claim otherwise — and where the answer goes when that is somewhere else.
2. **What is signed**, in plain words. The page looks through the wrappers it recognises (`SafeMessage`, `SafeOp`, `SafeTx`) and shows what is inside: each call, a message as text, typed data with its fields. One line gives the account, the chain and the expiry; for a `SafeOp`, also the highest network fee. An account creation (§5) comes first.
3. **Warnings**: a dangerous call, an account creation, an opaque value, a call the page cannot read.
4. **What the requester says**, in a box of its own, marked as unverified and not signed.
5. **The fingerprint**, a way to an explainer (§4.1), and the two buttons.

On this screen a fact and a claim are told apart by where they stand: one box holds what the page read from what is signed, the other what the requester says.

**Everything else is one step away**, under "All values": every value of the recipe with its type, and every name with its source. It states how many values it holds and how many are folded or opaque. Long values MAY be folded but MUST be reachable. When the page recognises nothing, "All values" is open.

| Source of a name | Kind | Example | Why |
| --- | --- | --- | --- |
| Signed | Fact | EIP-712 type names, field names, domain | Hashed into the challenge. A changed name gives a signature the contract rejects |
| Page | Fact | A function the page recognises by its selector; "transfer 1000000000 of token 0x… to 0x…" | Computed by the page from the values |
| Requester | Claim | `name`, `names`, `claims`, an unrecognised `function` name, a token symbol or decimals | Cannot be checked |

Rules for everything shown:

- **Fingerprint.** Eight hex digits to compare with the wallet or the explainer: the first 4 bytes of the challenge, or of SHA-256(challenge) when the top step is `text` or `packed`.
- **Opaque values are marked and counted.** A `bytes` literal over 4 bytes, or a `bytes32` literal, may hide content. A literal the page can read is not opaque: calldata it recognises (§5, and ERC-20 `transfer`, `approve`, `transferFrom`), a `SafeOp` `initCode` that creates the account, an ERC-7579 `mode` whose bytes 2–31 are zero, and an `eip191` message that is printable UTF-8.
- **One extra acknowledgement** before signing when the request holds a dangerous call, an account creation, an opaque value, or a call the page cannot read.
- **A signed value looks the same in every language.** An amount is in base units, in plain digits. A time is in UTC. An address is shown whole, never shortened.
- **Invisible characters** are shown as code points, e.g. `[U+202E]`. A `text` challenge is shown whole.
- **A region of bytes is shown once.** Where the page decoded it, the decoded reading comes first and the request's own form sits behind a disclosure.
- The page recognises shapes **by structure** (an EIP-712 type, a function selector), never by address. A plain-words line is added to the full display and never replaces it.

The page never edits a request. The only outcomes are "sign" and "do not sign".

### 4.1 Asking an explainer

The page shows what is signed. It does not say what a contract will do with it. For that the person may hand the request to an **explainer** such as [Elume](https://elume.dev), in either of two ways:

| Way | How |
| --- | --- |
| Link | A button opens `<explainer>/inspect#r=<base64url(request)>` in a new tab |
| Lumen Code | The page shows the request as a code (`signthis-request.json`); the explainer films it on any device |

- The request is handed over byte for byte, only when the person asks.
- The explainer MUST build the challenge from the recipe itself and show its fingerprint. The person compares it with the fingerprint on the signing page.
- The page never embeds an explainer, never loads anything from it and never reads anything back. An explanation is a claim and stays on the explainer's own page.
- Using an explainer sends the request to a third party. The page says so before it opens the link.

## 5. What the page refuses

A request that cannot be evaluated is `malformed`. A request that can be evaluated but that the page will not sign is `refused`.

The rules look at the **bytes the recipe produces**, not at how the recipe is written. Calldata is recognised by its selector and decoded by the page, whether it was given as a `call` step, a literal or anything else.

**An execution** is a triple the page can read: `to`, `data`, `operation`. The page finds one in:

| Where | Recognised by |
| --- | --- |
| Safe transaction | An `eip712` step whose primary type is `SafeTx` with fields `to: address`, `data: bytes`, `operation: uint8` |
| Safe 4337 operation | An `eip712` step whose primary type is `SafeOp` with fields `callData: bytes`, `validUntil: uint48`; the execution is inside `callData` |
| Safe account call | Calldata of `executeUserOp(address,uint256,bytes,uint8)`, `executeUserOpWithErrorString(address,uint256,bytes,uint8)`, `execTransactionFromModule(address,uint256,bytes,uint8)` or `execTransaction(address,uint256,bytes,uint8,uint256,uint256,uint256,address,address,bytes)` |
| Safe batch entry | Each `(uint8 operation, address to, uint256 value, uint256 length, bytes data)` inside `multiSend(bytes)` |
| Common account call | `execute(address,uint256,bytes)`: one call. `executeBatch((address,uint256,bytes)[])`, `executeBatch(address[],bytes[])`, `executeBatch(address[],uint256[],bytes[])`: calls (arrays of equal length) |
| ERC-7579 account call | `execute(bytes32 mode, bytes data)`, by the first byte of `mode`: `0x00` one call, `data` = target ‖ value ‖ calldata; `0x01` calls, `data` = `abi.encode((address,uint256,bytes)[])`; `0xff` a delegatecall, `data` = target ‖ calldata. Any other first byte, or `data` that does not parse exactly, is a call the page cannot read |

The `data` of an execution is read the same way, so executions nest, at most 8 deep. Deeper calldata is not read: it is shown as opaque, and a delegatecall that reaches that depth is refused (`delegatecall_data`).

| `reason` | Refused when | Why |
| --- | --- | --- |
| `hash_of_signed_message` | `keccak256` over data whose first byte is `0x19`, or a top `packed` whose first byte is `0x19`, unless that byte comes from a hash step: `data` is a hash step, or a `packed` or `abi` step whose first item is one | It must be written as `eip712` or `eip191`, so that it is shown as what it is |
| `bad_operation` | An execution's `operation` is neither 0 (call) nor 1 (delegatecall) | |
| `delegatecall_target` | A delegatecall to an address outside the list below | A delegatecall hands the account to the code at that address |
| `delegatecall_data` | A delegatecall whose `data` is not a well-formed `multiSend(bytes)` | The page must be able to read every entry |
| `delegatecall_in_batch` | A batch entry that is itself a delegatecall | |
| `no_expiry` | A `SafeOp` with `validUntil = 0` | A signature must not be valid forever |

For one execution the rules are checked in the order of the table. A batch with no entries is well formed. The batch rules apply to every `multiSend(bytes)` the page reads, including one reached by a plain call.

**Account creation.** In a `SafeOp`, `initCode` is read as factory (20 bytes) ‖ calldata. When the calldata is `createProxyWithNonce(address,bytes,uint256)` and its initializer is `setup(address[],uint256,address,bytes,address,address,uint256,address)`, the page decodes it, shows it first, and asks for the extra acknowledgement, because it fixes who controls the account. What `setup` runs may be delegatecalls: the `delegatecall_*` rules do not apply inside it; `bad_operation` does. Any other `initCode` is shown as bytes.

A recognised call that changes who controls the account is marked **dangerous**:

| Account | Calls |
| --- | --- |
| Safe | `addOwnerWithThreshold`, `removeOwner`, `swapOwner`, `changeThreshold`, `enableModule`, `disableModule`, `setGuard`, `setModuleGuard`, `setFallbackHandler` |
| Coinbase Smart Wallet | `addOwnerPublicKey`, `addOwnerAddress`, `removeOwnerAtIndex`, `removeLastOwner` |
| Upgradeable accounts | `upgradeTo`, `upgradeToAndCall` |
| ERC-7579 | `installModule`, `uninstallModule` |

Delegatecall targets the page accepts — the one place where the page depends on addresses. A new MultiSend needs a new version of the page:

| Contract | Address |
| --- | --- |
| MultiSend 1.4.1 | `0x38869bf66a61cf6bdb996a6ae40d5853fd43b526` |
| MultiSendCallOnly 1.4.1 | `0x9641d764fc13c8b624c04430c7356c1c7c8102e2` |
| MultiSend 1.5.0 | `0x218543288004cd07832472d464648173c77d7eb7` |
| MultiSendCallOnly 1.5.0 | `0xa83c336b20401af773b6219ba5027174338d1836` |

**What these rules do not cover.** They protect what the page recognises. Any account can be signed for, because the recipe says how its challenge is built; but for calldata the page does not recognise, it shows the bytes, treats the names as claims and refuses nothing. `no_expiry`, the fee and the expiry are read from a `SafeOp` only.

## 6. Answer

```json
{ "v": 1, "id": "0x…", "requestHash": "0x…",
  "signer": { "version": "0x…", "rpId": "example.com" },
  "result": { } }
```

On failure `result` is replaced by `"error": { "code": "…", "reason": "…" }`. `signer.version` is the page's version hash ([DEPLOY.md](DEPLOY.md)); it is a label, not proof.

`create` result:

```json
{ "credential": { "id": "0x…", "alg": -7, "publicKey": "0x…",
    "attestationObject": "0x…", "clientDataJSON": "0x…",
    "transports": ["internal"], "attachment": "platform", "discoverable": true } }
```

`get` result:

```json
{ "challenge": "0x…",
  "assertion": { "credentialId": "0x…", "authenticatorData": "0x…", "clientDataJSON": "0x…",
    "signature": "0x…", "userHandle": "0x…", "attachment": "platform" } }
```

The page returns the authenticator's output unchanged and never verifies it. `publicKey` is SubjectPublicKeyInfo, or `null` when the browser cannot export the algorithm. Because the page neither makes nor checks signatures, a new algorithm needs no change to the page.

| `code` | Meaning |
| --- | --- |
| `user_rejected` | The person declined or cancelled. `reason: "timeout"` when the prompt timed out |
| `mismatch` | The challenge the page built is not `expect` |
| `refused` | A rule of §5. `reason` names it |
| `malformed` | The request cannot be evaluated: it does not parse, has an unknown field, a value does not fit its type, or a limit is exceeded |
| `unsupported` | Unknown `method`, `op` or version; no WebAuthn; no offered algorithm available |
| `wrong_rp` | The rpId does not match, or none is configured |
| `not_discoverable` | `create` produced a credential that is not discoverable |
| `failed` | Any other WebAuthn error; `reason` is the platform's text |

**The requester MUST verify every answer.** An answer is transport, not authority:

1. `id` is pending and `requestHash` matches its request.
2. `clientDataJSON.challenge` is the challenge it computed itself, and `type` is `webauthn.create` or `webauthn.get`.
3. `authenticatorData` starts with `SHA-256(rpId)` and has the UV flag.
4. `clientDataJSON.origin` is a signing page it accepts.
5. The signature verifies for a key of the account.

## 7. Conformance

An implementation MUST pass every vector in `vectors/`: the result of each step alone and nested, every refusal with its `reason`, the fact-or-claim mark of every name, and strict parsing.

## 8. Not in v1

- **EOAs.** A passkey cannot make a secp256k1 signature. SignThis is for smart-contract accounts.
- **Safari extension requesters.** See [CHANNELS.md](CHANNELS.md).
- **Requests by Lumen Code.** A request arrives by URL or postMessage. Lumen Code is used only towards AirKeys and an explainer.
- **The Chrome extension.** It is specified in [DEPLOY.md](DEPLOY.md) and not yet built.
