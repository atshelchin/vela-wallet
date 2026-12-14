# SignThis examples v1

Recipes for real operations. The protocol is in [SPEC.md](SPEC.md).

## Coverage of the Vela wallet

Every passkey operation of the Vela web wallet maps to this protocol. The rows from "Transaction" down are checked against Vela's own code in `vectors/recipes.json`.

| Vela operation | Request |
| --- | --- |
| Create a key (first or additional) | `create`, with `exclude`; the challenge is a `text` nonce, so nothing on the screen is opaque |
| Sign in | `get` with no `credentials`; `text` (`vela-signin-…`) |
| Recovery and verify proofs | `get` naming the credential that signed in; `text` (`vela-recover-…`, `vela-verify-…`) |
| Transaction: dApp call, batch, the wallet's own send, registry backup, multisig execution | `get`: `eip712` of `SafeOp` (example 2) |
| `personal_sign`, SIWE | `get`: `SafeMessage` over `eip191` (example 1) |
| `eth_signTypedData_v3` / `_v4`, Permit, Permit2 | `get`: `SafeMessage` over `eip712` |
| `eth_signTypedData_v1` | As `_v4`: Vela reads a v1 request as an EIP-712 document |
| Multisig member approval | `get`: `SafeMessage` over the `SafeTx` preimage (example 3) |
| Member proof for the key registry | `get`: `keccak256` over `abi` (example 4) |
| Multisig creation and "share again" owner proof | `get`: `keccak256` over `packed`. The multisig address is a literal the requester computed |
| "Any founding key" signing | `credentials` with several entries |
| `eth_sign` | No readable form. The raw hash can only appear as a `bytes32` literal inside `SafeMessage`, which the page marks opaque. A wallet SHOULD refuse it, as Vela does |

A flow of several ceremonies (create then member proof; sign-in then recovery then member proof) is several requests in order. No operation needs two signatures over one challenge.

## Worked examples

Only `params.challenge` is shown; `params.expect` is left out. Values are shortened.

### 1. A Safe account signs a message

```json
{ "op": "eip712",
  "domain": { "chainId": 1, "verifyingContract": "0xAccount…" },
  "types": { "SafeMessage": [ { "name": "message", "type": "bytes" } ] },
  "primaryType": "SafeMessage",
  "message": {
    "message": { "op": "abi", "items": [
      { "type": "bytes32", "value": { "op": "eip191", "message": "0x48656c6c6f" } } ] } } }
```

### 2. A Safe 4337 account sends 1,000 USDC through the Vela relay

```json
{ "op": "eip712",
  "domain": { "chainId": 1, "verifyingContract": "0xModule…" },
  "types": { "SafeOp": [
    { "name": "safe", "type": "address" }, { "name": "nonce", "type": "uint256" },
    { "name": "initCode", "type": "bytes" }, { "name": "callData", "type": "bytes" },
    "… the remaining fields of this module version …" ] },
  "primaryType": "SafeOp",
  "message": {
    "safe": "0xAccount…", "nonce": "7", "initCode": "0x",
    "callData": { "op": "call",
      "function": "executeUserOp(address,uint256,bytes,uint8)",
      "args": [ "0xMultiSend…", "0",
        { "op": "call", "function": "multiSend(bytes)", "args": [
          { "op": "packed", "items": [
            { "type": "uint8", "value": "0" }, { "type": "address", "value": "0xUSDC…" },
            { "type": "uint256", "value": "0" },
            { "type": "bytes", "lengthPrefix": "uint256", "value":
              { "op": "call", "function": "transfer(address,uint256)",
                "args": [ "0xRecipient…", "1000000000" ] } },
            { "type": "uint8", "value": "0" }, { "type": "address", "value": "0xUSDC…" },
            { "type": "uint256", "value": "0" },
            { "type": "bytes", "lengthPrefix": "uint256", "value":
              { "op": "call", "function": "transfer(address,uint256)",
                "args": [ "0xRelayRecipient…", "1200000" ] } } ] } ] },
        "1" ] },
    "maxPriorityFeePerGas": "0", "maxFeePerGas": "0",
    "validAfter": "0", "validUntil": "1800001800", "entryPoint": "0xEntryPoint…" } }
```

This is the form a Vela account sends through the Vela relay (VELA-RELAY-API-001 §4.1): `callData` is always `executeUserOp(MultiSend, 0, multiSend(…), 1)`, a DELEGATECALL to MultiSend 1.4.1 whose entries are plain CALLs, even for one transfer; the last entry pays the relay its fee (here 1.2 USDC to the relay's recipient), and both EntryPoint fees are 0. Each entry is `operation(1) ‖ to(20) ‖ value(32) ‖ length(32) ‖ data`, which `packed` with `lengthPrefix` writes. A requester whose bundler takes its fee through the EntryPoint may instead sign the single call `executeUserOp(0xUSDC…, 0, transfer(…), 0)`; the Vela relay refuses that form. The page reads every entry of the batch either way (SPEC §5).

The module address, the EntryPoint address and the field list of `SafeOp` all come from the request. Another module version changes these lines and nothing in the page.

### 3. A member account approves a multisig transaction

```json
{ "op": "eip712",
  "domain": { "chainId": 1, "verifyingContract": "0xMemberAccount…" },
  "types": { "SafeMessage": [ { "name": "message", "type": "bytes" } ] },
  "primaryType": "SafeMessage",
  "message": {
    "message": { "op": "eip712", "output": "preimage",
      "domain": { "chainId": 1, "verifyingContract": "0xMultisig…" },
      "types": { "SafeTx": [ "… the ten SafeTx fields …" ] },
      "primaryType": "SafeTx",
      "message": { "to": "0x…", "value": "0", "data": { "op": "call", "…": "…" }, "operation": "0", "…": "…" } } } }
```

### 4. A registry proof

```json
{ "op": "keccak256", "data": { "op": "abi", "items": [
    { "name": "chainId", "type": "uint256", "value": "1" },
    { "name": "registry", "type": "address", "value": "0x…" },
    { "name": "rpId", "type": "string", "value": "example.com" },
    { "name": "publicKey", "type": "bytes", "value": "0x…" },
    { "name": "binding", "type": "bytes32", "value": { "op": "keccak256", "data": { "op": "abi", "items": [
        { "name": "groupPublicKey", "type": "bytes", "value": "0x…" },
        { "name": "attestation", "type": "bytes", "value": "0x…" } ] } } } ] } }
```

Nothing here is EIP-712, so every name is marked "stated by the requester"; every value is shown and is what gets hashed.

## One request on each channel

The channels of [CHANNELS.md](CHANNELS.md) carry the same bytes. The request is the developers' example, a sign-in for `signthis.dev`, 326 bytes of JSON with its line breaks; every byte counts, because `requestHash` is the SHA-256 of these bytes:

```json
{
  "v": 1,
  "id": "0x5c1f0e2a9b7d4c3e8f6a1b2c3d4e5f60",
  "method": "get",
  "rpId": "signthis.dev",
  "params": {
    "challenge": {
      "op": "text",
      "text": "example-signin-5c1f0e2a"
    },
    "expect": "0x6578616d706c652d7369676e696e2d3563316630653261"
  },
  "claims": {
    "requester": "Example Wallet"
  }
}
```

The answer is the person declining, from a page whose version is shown here as zeros (a real page writes its `H`):

```json
{"v":1,"id":"0x5c1f0e2a9b7d4c3e8f6a1b2c3d4e5f60","requestHash":"0xf5af68c4167e3a55f3b00da0f1bdc55110e52d84917fd70d60ca3f9926aabc69","signer":{"version":"0x0000000000000000000000000000000000000000000000000000000000000000","rpId":"signthis.dev"},"error":{"code":"user_rejected","reason":"declined"}}
```

On every channel the requester takes it because its `id` is pending and its `requestHash` is that of the bytes it sent. `vectors/channels.json` holds all of this, byte for byte.

### URL

```
<signing page>#r=ewogICJ2IjogMSwKICAiaWQiOiAiMHg1YzFm…ICB9Cn0&a=example
```

The answer comes back as `signthis-example://sign-result?r=<base64url(answer)>`.

### postMessage

```js
{ signthis: "ready", v: 1 }                                   // page → opener
{ signthis: "request", request: "{\n  \"v\": 1,\n  …\n}" }    // opener → page: the 326 bytes as a string
{ signthis: "response", response: "{\"v\":1,\"id\":…}" }      // page → opener
```

### Camera

The phone shows a Lumen Code whose file is named `signthis-request.json` and holds the 326 bytes. The page films it, shows the request, and once the person has decided shows a Lumen Code whose file is named `signthis-answer.json` and holds the answer. The phone films that.

### Paste

The requester gives the person this text:

```
-----BEGIN SIGNTHIS REQUEST-----
ewogICJ2IjogMSwKICAiaWQiOiAiMHg1YzFmMGUyYTliN2Q0YzNlOGY2YTFiMmMz
ZDRlNWY2MCIsCiAgIm1ldGhvZCI6ICJnZXQiLAogICJycElkIjogInNpZ250aGlz
LmRldiIsCiAgInBhcmFtcyI6IHsKICAgICJjaGFsbGVuZ2UiOiB7CiAgICAgICJv
cCI6ICJ0ZXh0IiwKICAgICAgInRleHQiOiAiZXhhbXBsZS1zaWduaW4tNWMxZjBl
MmEiCiAgICB9LAogICAgImV4cGVjdCI6ICIweDY1Nzg2MTZkNzA2YzY1MmQ3MzY5
Njc2ZTY5NmUyZDM1NjMzMTY2MzA2NTMyNjEiCiAgfSwKICAiY2xhaW1zIjogewog
ICAgInJlcXVlc3RlciI6ICJFeGFtcGxlIFdhbGxldCIKICB9Cn0
-----END SIGNTHIS REQUEST-----
```

and takes back this one:

```
-----BEGIN SIGNTHIS ANSWER-----
eyJ2IjoxLCJpZCI6IjB4NWMxZjBlMmE5YjdkNGMzZThmNmExYjJjM2Q0ZTVmNjAi
LCJyZXF1ZXN0SGFzaCI6IjB4ZjVhZjY4YzQxNjdlM2E1NWYzYjAwZGEwZjFiZGM1
NTExMGU1MmQ4NDkxN2ZkNzBkNjBjYTNmOTkyNmFhYmM2OSIsInNpZ25lciI6eyJ2
ZXJzaW9uIjoiMHgwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAw
MDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwIiwicnBJZCI6InNpZ250aGlzLmRl
diJ9LCJlcnJvciI6eyJjb2RlIjoidXNlcl9yZWplY3RlZCIsInJlYXNvbiI6ImRl
Y2xpbmVkIn19
-----END SIGNTHIS ANSWER-----
```

### Native messaging

A desktop app with the tag `example` installed the host `dev.signthis.example` and opens `chrome-extension://akjipodoldpmankbgdefhiljmfjeemhl/sign.html#ch=native&a=example`. On the connection, each message is its length in 4 bytes (little-endian on every computer Chrome runs on) and its JSON:

| From | Length | Message |
| --- | --- | --- |
| page | `7f 00 00 00` (127) | `{"signthis":"ready","v":1,"version":"0x0000…0000","rpId":"signthis.dev"}` |
| host | `9c 01 00 00` (412) | `{"signthis":"request","request":"{\n  \"v\": 1,\n  …\n}"}` |
| page | `6c 01 00 00` (364) | `{"signthis":"response","response":"{\"v\":1,\"id\":…}"}` |
| host | `12 00 00 00` (18) | `{"signthis":"bye"}` |

The host sends its request only after `ready`, and only after checking `version` and `rpId` against what its app accepts.
