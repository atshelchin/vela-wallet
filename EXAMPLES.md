# SignThis examples v1 (draft)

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

### 2. A Safe 4337 account sends 1,000 USDC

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
      "args": [ "0xUSDC…", "0",
        { "op": "call", "function": "transfer(address,uint256)",
          "args": [ "0xRecipient…", "1000000000" ] },
        "0" ] },
    "validAfter": "0", "validUntil": "1800001800", "entryPoint": "0xEntryPoint…" } }
```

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
