# SignThis Protocol v2

SignThis is a signing page for Ethereum smart-contract accounts whose signer is a passkey.

A passkey ceremony — creating a passkey or signing with one — carries one value the caller controls: the **challenge**. The whole protocol is one rule about it:

> **The request says what the challenge is made of. The page shows every part, builds the challenge itself, and signs only that.**

Everything on the screen is a **fact** or a **claim**:

- **Fact** — it goes into the challenge, or the page worked it out from what does.
- **Claim** — the requester says so and the page cannot check it. A claim is never signed.

The page knows no account and no signature algorithm. They arrive in the request. The only contracts it knows by address are the MultiSend contracts of §5, the three contracts whose setup calls it reads in an account creation (§5), and the tokens of its built-in table (§4.2), which it only names.

Other documents: [CHANNELS.md](CHANNELS.md) (how a request travels: by URL, postMessage, camera, paste or native messaging), [DEPLOY.md](DEPLOY.md) (publishing, integrity, rpId, threats), [EXAMPLES.md](EXAMPLES.md), [TOKENS.md](TOKENS.md) (the networks and tokens the page knows). AirKeys, a cold signer used as a security key: the page's side in [CHANNELS.md](CHANNELS.md) §3.2, the phone's in [AirKeys PROTOCOL §9](https://github.com/atshelchin/airkeys/blob/main/docs/PROTOCOL.md#9--passkeys--signthis-page--phone).

Status: v2, published on 15 December 2026 as **SIGNTHIS-PROTOCOL-002**. It is v1 ([SIGNTHIS-PROTOCOL-001](https://github.com/atshelchin/vela-wallet/blob/main/docs/spec/SIGNTHIS-PROTOCOL-001/README.md), 14 December 2026) with one rule changed: **a web page signs only for its own host name** ([DEPLOY.md](DEPLOY.md) §2). The messages are v1's, unchanged: every request and answer still carries `v: 1`, and every channel is the same. This document, [CHANNELS.md](CHANNELS.md) and [DEPLOY.md](DEPLOY.md) are its normative text; its identifier page ([SIGNTHIS-PROTOCOL-002](https://github.com/atshelchin/vela-wallet/blob/main/docs/spec/SIGNTHIS-PROTOCOL-002/README.md)) holds the JSON Schemas of the request and the answer, the releases and which protocol each implements, and points to the checks a requester applies before it opens a page and before it accepts an answer. v1's text is kept, unchanged, on its own identifier page, and stays valid for the releases that implement it. A change to what a request or answer means is a new identifier; what was published stays as it is. "MUST", "SHOULD" and "MAY" are used as in RFC 2119.

## 1. Request

```json
{ "v": 1, "id": "0x…", "method": "get", "rpId": "example.com", "params": { }, "claims": { } }
```

| Field | Required | Meaning |
| --- | --- | --- |
| `v` | yes | `1` |
| `id` | yes | 16 random bytes, new for every request |
| `method` | yes | `create` or `get` |
| `rpId` | no | The rpId to sign for. On the web: the page's host name, which is also what an absent `rpId` means; another, a domain the host is under included, is refused ([DEPLOY.md](DEPLOY.md) §2). In the Chrome extension: one of the rpIds the person set; absent, the first of them. Any other is answered `wrong_rp` |
| `params` | yes | §2, §3 |
| `claims` | no | Free-form statements by the requester, at most 32 keys, e.g. `{"requester": "Example Wallet"}`. Shown as claims; values that are not strings are shown as compact JSON |

Format:

- UTF-8 JSON, at most 1 MiB.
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

1. **Who asks** — a fact when the browser verified it, a claim otherwise — and where the answer goes when that is somewhere else. When the rpId is not the page's host name, whose passkeys sign: for `get` on a line of its own here, for `create` as the passkey's site in the card.
2. **Warnings**: a dangerous call, an account creation, an opaque value, a call the page cannot read. Before them, one line when the page saw that something changed it (§4.4), then one line about who asks when the request does not come from a site of the rpId, or comes by a link ([CHANNELS.md](CHANNELS.md) §2.1): a plain line for an origin the browser verified, a caution otherwise. These two lines are statements and ask for no acknowledgement.
3. **What is signed**, in one card: a headline that names the action, the value that matters most set large (the amount sent, who may spend, the passkey's site, the text), and the other values that matter, each with its label. The page looks through the wrappers it recognises (`SafeMessage`, `SafeOp`, `SafeTx`) and shows what is inside: each call, a message as text, typed data with its fields. Small print at the card's foot gives the account, the chain and the expiry; for a `SafeOp`, also the highest network fee. When a token or the chain's coin leaves the account itself, the account is given as where it comes from. An account creation (§5) comes first. For `create`, the card gives the passkey's site, the name the requester suggests (marked as its suggestion) and what the challenge is.
4. **What the requester says**, on a line of its own under the card, marked as not checked; and where it plainly contradicts what is signed, that difference (§4.3).
5. **The fingerprint**, a way to an explainer (§4.1), and the two buttons.

On this screen a fact and a claim are told apart by where they stand: the card holds what the page read from what is signed, the line under it what the requester says.

**Everything else is one step away**, under "Details": "All values" (every value of the recipe with its type, and every name with its source) and the request's other parameters; first, when the page saw changes made to it, what it saw (§4.4). It states how many values it holds and how many are folded or opaque. Long values MAY be folded but MUST be reachable. "Details" is closed, unless the page can put nothing of what is signed in the card (an opaque challenge).

| Source of a name | Kind | Example | Why |
| --- | --- | --- | --- |
| Signed | Fact | EIP-712 type names, field names, domain | Hashed into the challenge. A changed name gives a signature the contract rejects |
| Page | Fact | A function the page recognises by its selector; "transfer 1000000000 of token 0x… to 0x…"; a network or token of the built-in table (§4.2): "25 USDC", "Base (8453)" | Computed by the page from the values |
| Requester | Claim | `name`, `names`, `claims`, an unrecognised `function` name, anything the requester says about a token | Cannot be checked |

Rules for everything shown:

- **Fingerprint.** Eight hex digits to compare with the wallet or the explainer: the first 4 bytes of the challenge, or of SHA-256(challenge) when the top step is `text` or `packed`.
- **Opaque values are marked and counted.** A `bytes` literal over 4 bytes, or a `bytes32` literal, may hide content. A literal the page can read is not opaque: calldata it recognises (§5, and ERC-20 `transfer`, `approve`, `transferFrom`), a `SafeOp` `initCode` that creates the account and the setup calls the page reads in it (§5), an ERC-7579 `mode` whose bytes 2–31 are zero, and an `eip191` message that is printable UTF-8.
- **One extra acknowledgement** before signing when the request holds a dangerous call, an account creation, an opaque value, or a call the page cannot read, or when a claim contradicts what is signed (§4.3). It is one checkbox whose sentence lists every item that applies. Who asks, and what changed the page (§4.4), are never among them.
- **A signed value looks the same in every language.** An amount is the signed integer, in plain digits; for a token or coin the page knows (§4.2) it is also given in that token's units, exactly. A time is in UTC. An address is shown whole, never shortened.
- **Invisible characters** are shown as code points, e.g. `[U+202E]`. A `text` challenge is shown whole.
- **A region of bytes is shown once.** Where the page decoded it, the decoded reading comes first and the request's own form sits behind a disclosure.
- The page recognises shapes **by structure** (an EIP-712 type, a function selector), never by address, except the setup calls of an account creation (§5), each read only at its published address. It names a token or a network only as §4.2 says. What the card says is added to the full display and never replaces it.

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

### 4.2 Networks and tokens the page knows

The page holds one table of well-known networks and tokens, listed in [TOKENS.md](TOKENS.md). The table is part of the page's hashed bytes: it changes only with a new version. What the page shows from it is a page fact.

- **A network** is named wherever its chain id is shown: `Base (8453)`.
- **A token** is recognised only by its chain id and contract address, both taken from what is signed: the chain id of the domain of the `SafeOp` or `SafeTx` that executes the call, and the address the call is sent to. A call whose chain is not signed this way (inside a hash, in other typed data) names no token.
- **The amount** of a recognised token's `transfer`, `approve` or `transferFrom`, in a batch or not, is shown in the token's units with its symbol: the integer divided by 10^`decimals`, exactly, with `.` as the decimal point, trailing zeros removed, no separators, the same in every language. The signed integer and the contract address stay visible beside it. The largest uint256 is still shown as no limit.
- **The chain's coin**: on a network whose coin the table names, a value sent with a call and a `SafeOp`'s highest network fee are shown the same way (`0.001 ETH`), with the integer in wei beside it.
- **Anything else** is shown as without the table: the integer in its smallest unit, the address, the chain id.

A symbol and its decimals are the contract's own `symbol()` and `decimals()`. What the requester says about a token stays a claim: the page shows its own fact beside it, and compares the two only to point out a plain contradiction (§4.3).

### 4.3 When the requester's words contradict what is signed

The page compares the claims with its own facts only to point out a difference. **It never states that a claim is true, matches or is confirmed.** It flags only what is certain to differ:

- **When.** Every execution the first screen shows is a `transfer`, `approve` or `transferFrom` of a token of the table (§4.2) or a send of the chain's coin, and nothing else moves value: no `initCode` that is not read as a creation, no creation payment, no `SafeTx` gas refund. The request's **amounts** are then each of these in the token's or coin's units; an approval of the largest uint256 has no limit. The chain's coin also counts as a token of the request: it names the network and pays the fee.
- **What is read.** A claim value that is, as a whole, a **symbol** of the table (`USDT`), or a **figure** and a symbol with at most one space between them (`2.5 USDC`). A symbol is written as the table writes it or in capitals, `₮` and `T` alike. Any other value (prose, a bare number, a symbol in other case) is not read. The key does not matter.
- **Figures.** Digits with single separators between them. `.` or `,` may be the decimal point (once, last); the other separators, all of one kind among `,` `.` `'` `’` and a space, group thousands: a first group of 1 to 3 digits not starting with `0`, then groups of 3. A figure may mean more than one number (`1,000` is 1000 or 1). One that means none is not read.
- **Symbols that agree.** A claimed symbol agrees with one of the request's when, ignoring case and reading `₮` as `T`, they are equal; or the request's is the claimed one followed by `.e` or `0`; or is the claimed one preceded by `W` when that is a chain's coin. Over the current table: `USDT` with `USD₮`, `USDt`, `USD₮0`, `USDT0` and `USDT.e`; `USDC` with `USDC.e`; `DAI` with `DAI.e`; each coin with its wrapped token (`WETH`, `WBNB`, `WPOL`, `WAVAX`, `WMON`, `WOKB`, `WMNT`, `WXDAI`). Never the other way round.
- **A symbol differs** when the values read name at least one symbol and none of them agrees with a token or the coin of the request.
- **An amount differs** when its symbol agrees with a token the request moves and none of its numbers lies in one of that token's ranges or in their sum. Ranges: an amount, exactly; an approval with no limit, from 0 without limit; the chain's coin, from 0 to the highest network fee when the page shows one.
- **Shown.** The words that differ are marked in the requester's line, and a line under it states both: "The requester says USDT. What is signed is 25 USDC." Signing then needs the extra acknowledgement (§4).

### 4.4 When something changed the page

On a web deployment, a browser extension the person gave access to the page's site can change what the page shows and replace the function the page calls to ask the passkey. It runs before the page's own script, in the same world, so nothing the page checks can be trusted against an extension that means harm ([DEPLOY.md](DEPLOY.md) §3). The page cannot prevent this. It says what it can see.

- **What it looks at.** The elements directly under `<html>`, `<head>` and `<body>`, against those of `sign.html` ([DEPLOY.md](DEPLOY.md) §1.1): the page adds none there itself. The attributes of `<html>` and `<body>`, against `lang` on `<html>`, which the page sets itself. And whether `navigator.credentials.get` and `navigator.credentials.create`, the functions it asks the passkey with, are still the browser's own. A password manager that keeps passkeys replaces them; it is then that extension that signs.
- **When.** When the page starts, when it shows a request, and when a sign button is pressed. What it saw once stays listed.
- **Shown.** When it saw anything: one line above the slip, drawn as a caution like the line about who asks, stating that something in the browser, or on the way to it, changed the page, and that the page cannot tell what else was changed. Details lists what it saw: each element by its tag and where it is, each attribute, each function. The AirKeys screen shows the same line under who asks.
- **A statement.** The line is not an item of the acknowledgement and blocks nothing. The challenge, the answer and the buttons are the same with or without it.
- **What it does not say.** An extension that runs before the page can also hide its changes from it, and many changes are not in the places the page looks. A page without the line may have been changed.
- The rules MUST NOT fire on a page nothing changed: in a browser without extensions, the line does not appear. In the Chrome extension the same code runs; other extensions cannot reach that page ([DEPLOY.md](DEPLOY.md) §1.3).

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

**Setup calls.** When `setup`'s `data` is a batch, three kinds of entry are read: an entry with exactly this operation, to exactly this address, whose data is exactly this call, strictly decoded (canonical offsets and lengths, no trailing bytes).

| Contract | Address | Operation | Call | Shown |
| --- | --- | --- | --- | --- |
| SafeModuleSetup 0.3.0 | `0x2dd68b007b46fbe91b9a7c3eda5a7a1063cb5b47` | delegatecall (1) | `enableModules(address[])` | The modules the account turns on |
| SafeWebAuthnSharedSigner 0.2.1 | `0x94a4f6affbd8975951142c3999aeab7ecee555c2` | delegatecall (1) | `configure((uint256,uint256,uint176))` | The passkey that signs for the account: its public key `x` and `y`, as 32-byte hex, and `verifiers` |
| SafeWebAuthnSignerFactory 0.2.1 | `0x1d31f259ee307358a26dfb23eb365939e8641195` | call (0) | `createSigner(uint256,uint256,uint176)` | One more passkey for the account: its public key `x` and `y`, as 32-byte hex, and `verifiers`. An account founded with several passkeys has one such entry for each passkey after the first |

- Each is an ordinary line only with the values the page knows: `enableModules` with one module, Safe4337Module 0.3.0 at `0x75cf11467937ce3f2f357ce24ffc3dbf8fd5c226`; `configure` and `createSigner` with `verifiers` = 256 (`0x100`: no precompile, and the P-256 verifier at address `0x0000000000000000000000000000000000000100`, RIP-7212).
- With any other value — another module, more than one, none, other verifiers — the call is still read and shown with its values, and it is marked **dangerous**. A module can do anything with the account; a verifier that accepts any signature gives the account away.
- `createSigner` makes the signer contract of one passkey, at an address derived from the key. Whether that passkey controls the account is decided by `setup`'s owners, which the page shows as addresses. The page shows the key; it does not check that it is the key behind an owner address.
- The same selector anywhere else is not read: at another address, with the other operation, with data that does not decode exactly, or outside the batch of a creation's `setup`. There the general rules apply: bytes from a literal are opaque, and a delegatecall outside `setup` is subject to the `delegatecall_*` rules.
- These three addresses are not delegatecall targets the page accepts.

A recognised call that changes who controls the account is marked **dangerous**:

| Account | Calls |
| --- | --- |
| Safe | `addOwnerWithThreshold`, `removeOwner`, `swapOwner`, `changeThreshold`, `enableModule`, `disableModule`, `setGuard`, `setModuleGuard`, `setFallbackHandler` |
| Coinbase Smart Wallet | `addOwnerPublicKey`, `addOwnerAddress`, `removeOwnerAtIndex`, `removeLastOwner` |
| Upgradeable accounts | `upgradeTo`, `upgradeToAndCall` |
| ERC-7579 | `installModule`, `uninstallModule` |
| Safe account creation | `enableModules`, `configure` and `createSigner`, the setup calls above, with values other than those the page knows |

Delegatecall targets the page accepts. With the setup calls above, these are the only places where the page depends on addresses. A new MultiSend needs a new version of the page:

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

On failure `result` is replaced by `"error": { "code": "…", "reason": "…" }`. `signer.version` is the page's version hash ([DEPLOY.md](DEPLOY.md)); it is a label, not proof. `signer.rpId` is the rpId the page used: the request's when the page accepted it (§1), otherwise the host name on the web and the first rpId of its setting in the extension.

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
| `unsupported` | Unknown `method`, `op` or version; no WebAuthn; no offered algorithm available; a channel this deployment does not have (`no_native_messaging`, [CHANNELS.md](CHANNELS.md) §5) |
| `wrong_rp` | The request's `rpId` is not one the page may sign for (`rp_id_differs`): on the web, not the host name (a domain the host is under included); in the extension, not one of its rpIds. Or none is configured (`no_rp_id`), or the extension may not use it (`no_host_permission`) ([DEPLOY.md](DEPLOY.md) §2) |
| `not_discoverable` | `create` produced a credential that is not discoverable |
| `failed` | Any other WebAuthn error; `reason` is the platform's text |

**The requester MUST verify every answer.** An answer is transport, not authority:

- `id` is pending and `requestHash` matches its request.
- `clientDataJSON.challenge` is the challenge it computed itself, and `type` is `webauthn.create` or `webauthn.get`.
- `signer.rpId` is the rpId it expects; `authenticatorData` starts with `SHA-256(rpId)` of that rpId and has the UV flag.
- `clientDataJSON.origin` is a signing page it accepts.
- For `get`, `assertion.credentialId` is one of the account's credentials, and the signature verifies under that credential's key.

These checks have one numbering, kept in one place: [SIGNTHIS-PROTOCOL-001 §4.3](https://github.com/atshelchin/vela-wallet/blob/main/docs/spec/SIGNTHIS-PROTOCOL-001/README.md), rules 1 to 8, which SIGNTHIS-PROTOCOL-002 keeps unchanged, which makes each exact (which versions, which origin, which credential). A requester of Vela accounts applies that list. When a check fails, it discards the answer and tells the person which rule failed by that number ("§4.3 rule 5").

## 7. Conformance

An implementation MUST pass every vector in `vectors/`: the result of each step alone and nested, every refusal with its `reason`, the fact-or-claim mark of every name, and strict parsing.

## 8. Not in this protocol

- **EOAs.** A passkey cannot make a secp256k1 signature. SignThis is for smart-contract accounts.
- **Safari extension requesters.** See [CHANNELS.md](CHANNELS.md).
