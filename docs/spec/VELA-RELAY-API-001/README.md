# VELA-RELAY-API-001 — Vela Relay JSON-RPC interface

| Property | Definition |
| --- | --- |
| Identifier | VELA-RELAY-API-001 |
| Interface version | 1 |
| Status | Published 14 December 2026 (spec 111 D16); implemented by `services/vela-relay` (both deployments: Docker and the Cloudflare Worker) |
| Machine-readable | [`openrpc.json`](openrpc.json) (OpenRPC 1.3.2: every method, its parameters, results, errors and worked examples; the REST answers of §6 as component schemas) |
| Account specification | VELA-ACCOUNT-001 (the whitepaper's Appendix A) |
| Conformance | §11 |

## Summary

Vela Relay is the service that puts a Vela account's transactions on chain. A wallet builds an
ERC-4337 UserOperation (VELA-ACCOUNT-001 A.7), signs it with a passkey, and hands it to the relay;
the relay checks it, queues it, and later sends it to the EntryPoint in a transaction it pays for
with its own coin. The account pays the relay back **inside the operation itself**: the operation
sets its EntryPoint fees to zero and carries one extra call that transfers the fee — native coin or
a stablecoin — to the relay's address. This is the *in-band fee*, and it is the one way the relay
differs from an ordinary ERC-4337 bundler.

Who calls it: the Vela web wallet (`app-web/vela-wallet`, its default relay is
`https://vela-relay-cf.getvela.app`), the independent client `scripts/spec/independent-client.mjs`,
and any other client of Vela accounts. Anyone can run their own relay from `services/vela-relay`;
a wallet points at it in Settings → Service endpoints.

The relay is **never a trust premise**. It cannot move an account's money: every call and the fee
are fixed by the account's signature, and the signature expires (VELA-ACCOUNT-001 A.7). What it can
do is refuse or delay, and any externally owned account can always submit the same signed
operation through `EntryPoint.handleOps` instead (§10).

This document is normative for both sides: what a relay implementing VELA-RELAY-API-001 MUST do,
and what a client MUST send. The key words MUST, MUST NOT, SHOULD and MAY are used as in RFC 2119.

## 1. Encodings

- **QUANTITY**: an unsigned integer, `0x`-prefixed hexadecimal (EIP-1474). The relay writes
  lowercase digits without leading zeros and reads any case.
- **DATA**: a byte string, `0x`-prefixed hexadecimal, an even number of digits; `0x` is empty.
- **Address**: 20 bytes as DATA, any case (EIP-55 checksums are not checked).
- **Hash**: 32 bytes as DATA.
- **Decimal string**: an exact non-negative decimal (`"3000.12"`), used only for USD values.
- Chain ids in the URL and in REST answers are decimal integers.

The schemas `Quantity`, `Bytes`, `Address`, `Hash32` and `DecimalString` of `openrpc.json` are
these definitions.

## 2. Transport

- A request is an HTTP `POST {relay}/{chainId}` whose body is **one** JSON-RPC 2.0 request object
  (`{"jsonrpc":"2.0","id":…,"method":…,"params":[…]}`), `content-type: application/json`.
  `{chainId}` is the decimal EIP-155 chain id the request is about. Parameters are **by position**.
  A batch (a JSON array) is not supported and is answered `-32700`.
- Every JSON-RPC answer, result or error, is HTTP 200 with a JSON-RPC 2.0 response object
  (`result` or `error`, never both) echoing the request's `id` (null when the body did not parse).
  Other HTTP statuses come from the transport: `408` when a request outlasts the relay's request
  timeout (Docker default 30 s, `VELA_RELAY_HTTP_REQUEST_TIMEOUT_SECS`), `413` above the body limit
  (Docker default 1 MiB, `VELA_RELAY_HTTP_MAX_BODY_BYTES`). Beyond the concurrency limit (Docker
  default 256, `VELA_RELAY_HTTP_MAX_CONCURRENCY`) requests wait.
- **CORS**: every response allows any origin (`Access-Control-Allow-Origin: *`) and answers a
  preflight `OPTIONS`, so a web page can call the relay directly.
- **`x-vela-rpc-url`** (request header, OPTIONAL): an RPC URL the relay SHOULD use first to *read*
  the chain named in the path (quotes, gas prices, estimates, the account view, a token's
  decimals). It MAY carry an API key: the relay MUST NOT log the path or query of it and MUST NOT
  use it for anything the relay sends or for the Ethereum record guard (§5.4). A relay accepts
  only `https` to a public host unless its operator opted in (`VELA_RELAY_ALLOW_PRIVATE_RPC`); a
  header it does not accept is ignored, and when the named RPC fails the relay reads through its
  own. Sending it is the client's choice: the Vela wallet sends the RPC it reads the chain through;
  a client that omits it is served from the relay's own RPCs. It changes only where the relay
  reads, never what a client checks (§4.2 bounds the price by the client's own reading).
- **`x-vela-rpc-domain`** (response header): the host of the RPC that supplied a read, without
  path or key.
- **Chains**: any chain id may be named. The relay serves a chain for which it has an RPC (the
  operator's own, Alchemy, or its chain directory) — the six networks VELA-ACCOUNT-001 A.6 lists
  and their testnets among them. `GET /v1/treasury/{chainId}` answers `404` with a `reason` for a
  chain it cannot serve (§6); a client SHOULD ask before it has the person sign, and the Vela
  wallet does: `404` stops (this relay does not serve the chain), `200` with `bootstrapNeeded`
  stops (the relay cannot send there until its own balance is refilled), `200` without goes on,
  and any other answer goes on as if not asked.
- Each upstream RPC call the relay makes in a request has a deadline: 5 s by default,
  `VELA_RELAY_UPSTREAM_RPC_TIMEOUT_MS` (1 to 60,000 ms; both deployments). The gas price has a
  2.8 s budget in all. A node that has to fetch cold state — the first read of a chain or an
  account after a relay or a node starts, a test fork's first touch of an account — can outlast
  it; the relay then answers `-32000 … temporarily unavailable` and rests that endpoint for 30 s.
  A client retries (§8): after a cold start this is the normal path, not a fault.

## 3. Methods

| Method | Params | Result | Who uses it |
| --- | --- | --- | --- |
| `eth_sendUserOperation` | `[userOperation, entryPoint, submissionTier?]` | the userOpHash | submit (§5) |
| `eth_estimateUserOperationGas` | `[userOperation, entryPoint, stateOverrides?]` | gas limits and `settlementGas` | price (§4.2) |
| `pimlico_getUserOperationGasPrice` | `[]` | per tier: `maxFeePerGas`, `maxPriorityFeePerGas`, `networkFeePerGas`, `relayerFeePerGas`, `inBandFeePerGas` | price (§4.2) |
| `vela_getInBandGasQuote` | `[{safeAddress}]` | one row per fee asset | choose the fee asset (§4.3) |
| `eth_getUserOperationReceipt` | `[userOpHash]` | ERC-7769 receipt, or null | follow |
| `pimlico_getUserOperationStatus` | `[userOpHash]` | `status`, `transactionHash`, `rejection_reason` … | follow (§7) |
| `eth_getUserOperationByHash` | `[userOpHash]` | the operation and where it landed, or null | follow |
| `eth_supportedEntryPoints` | `[]` | `["0x0000000071727De22E5E9d8BAf0edAc6f37da032"]` | discovery |

Every other method is answered `-32601`. The exact parameter and result schemas, and every error a
method can answer, are in `openrpc.json`. Rules that a schema cannot say are here:

- **UserOperation** is EntryPoint v0.7's unpacked JSON (ERC-7769): `sender`, `nonce`, `factory`,
  `factoryData`, `callData`, `callGasLimit`, `verificationGasLimit`, `preVerificationGas`,
  `maxFeePerGas`, `maxPriorityFeePerGas`, `paymaster…` (unused by Vela accounts), `signature`,
  `eip7702Auth` (always absent or null), and, on Tempo only, `feeToken`. An unknown member is
  refused (`-32602`). `factory` and `factoryData` are the account's initCode; a client sends them
  only while the account has no code on the operation's chain (VELA-ACCOUNT-001 A.6).
- **entryPoint** MUST be EntryPoint v0.7, `0x0000000071727De22E5E9d8BAf0edAc6f37da032` (any case).
- **The estimate's signature** MUST have the real signature's length (VELA-ACCOUNT-001 A.8,
  A.13.6: a 37-byte authenticatorData with flags `0x05`, the endpoint's own `clientDataFields`
  `"origin":"<origin>","crossOrigin":false`, dummy r and s), or the gas of the signature check is
  under-estimated. The real `clientDataFields` may be longer than that dummy's — Chromium sometimes
  appends `,"other_keys_can_be_added_here":"…"`, 109 bytes — and the estimate covers up to
  **256 bytes** more without any margin from the client: its `preVerificationGas` carries 10 % of
  itself and at least 5,000 gas over the calldata it measured, and 256 bytes of calldata cost at
  most 4,096 gas; its `verificationGasLimit` is 1.5 × the validation it measured, where 256 bytes
  more hashing costs a few hundred gas. A client MUST NOT submit a signature more than 256 bytes
  longer than its estimate's dummy: it estimates again with a dummy of that length.
- **m signatures.** An account whose threshold m is more than 1 estimates with m dummy parts, in
  the real signature's m-part encoding (VELA-ACCOUNT-001 A.7). A dummy verifies nothing, and Safe
  stops at the first signature that fails, so the simulation measures one signature's check; the
  relay reads m from the dummy (the first part's `s` is `65·m`) and adds **25,000 gas** of
  validation for each further signature, to `verificationGasLimit` (before its 1.5 ×) and to
  `settlementGas` alike (measured on a fork of Ethereum: about 20,000–23,000 each).
- **The estimate's state.** The relay simulates with the sender's native balance set to a large
  value, whatever the client sends, so an amount of the coin never makes an estimate fail; an
  amount of a token the sender does not hold does (`-32500`, its revert reason in `data`). The
  optional `stateOverrides` (geth's format: per address `balance`, `nonce`, `code`, `state`,
  `stateDiff`) are passed to the node with the relay's own; a client that knows a token's storage
  layout MAY set its balance slot there. §4.5 is the rule that needs no such knowledge.
- **submissionTier** is a speed by **name**, `slow`, `standard` or `fast`; never a wei figure. An
  unknown name is refused (`-32602`) before anything else. Absent or null: the relay's own pace.
  The relay resolves the name against the base fee it reads when it signs, clamped to what the
  signed fee funds.
- The lookups (`eth_getUserOperationReceipt`, `pimlico_getUserOperationStatus`,
  `eth_getUserOperationByHash`) know an operation for one hour after the relay admitted it. A
  client that needs certainty after that reads the chain (the EntryPoint's `UserOperationEvent`,
  topic `0x49628fd1471006c1482da88028e9ce4dbb080b815c9b0344d39e5a8e6ec1419f`).

## 4. The in-band fee

### 4.1 The shape

An operation submitted to the relay MUST set `maxFeePerGas` and `maxPriorityFeePerGas` to `0x0`
(otherwise `-32602`), so the EntryPoint takes nothing from the account. Instead the operation's own
batch pays the relay:

- `callData` MUST be `executeUserOp(MultiSend, 0, multiSend(packed), 1)` (selector `0x7bb37428`,
  a DELEGATECALL to Safe's MultiSend 1.4.1 `0x38869bf66a61cF6bDB996A6aE40D5853Fd43B526`);
- one entry of the batch — Vela clients put it last — MUST be a plain CALL (operation 0) that pays
  the `recipient` of the quote (§4.3): either a native-coin transfer (`to` = recipient, `value` =
  the fee, empty data) or `transfer(recipient, amount)` (`0xa9059cbb`) on an accepted token
  (`to` = the token).

The relay reads the fee only from that path. A transfer-shaped payload anywhere else — outside the
MultiSend DELEGATECALL, in an unlisted token, to anyone else — counts for nothing. The fee is what
the account signed: the relay cannot change it, and a client cannot claim a different one.

### 4.2 The price

This section is the one place the fee a client pays is defined; VELA-ACCOUNT-001 (A.7, A.13.6)
refers to it.

**What the relay requires** of each operation, judged when it signs the bundle:

```text
required = max( markup × settlementGas × cap , floor )
```

`markup` is the operator's settlement markup (default 1.1×), `cap` the `maxFeePerGas` of the outer
transaction (the named tier's), `floor` the minimum of §4.4, and `settlementGas` the gas the relay
bills the operation for: on a chain whose fee it can measure in a simulation (Ethereum and its
testnets, BNB Chain, Polygon, Gnosis), the gas the bundle uses plus the relay's buffer; on every
other chain the operation's share of the gas limit of the transaction the relay signs. The second
kind are chains that charge for gas in a way a simulation does not report — the OP Stack's separate
L1 data fee (Base), an L1 cost inside the gas units (Arbitrum) — and every chain the relay has not
measured (Arc among them). There the relay publishes no `settlementGas` and no `inBandFeePerGas`,
since a figure from a simulation would under-charge, and the client's formula below pays on the
limits instead.

**What a client pays** — the fee leg's amount, `F`, for the tier `t` it names on
`eth_sendUserOperation`, in the asset of one row of the quote (§4.3):

```text
With settlementGas (eth_estimateUserOperationGas) and inBandFeePerGas[t] (pimlico_getUserOperationGasPrice):
  N = settlementGas × inBandFeePerGas[t]
Without them:
  N = 3 × (verificationGasLimit + callGasLimit + preVerificationGas) × max(G, networkFeePerGas[t])
      over the limits the operation is signed with

In the native coin:        F = max(N, minimumAmount of the native row)
In a stablecoin row S:     F = max(⌈N × usdPrice(native) × 10^decimals(S) ÷ (10^decimals(native) × usdPrice(S))⌉,
                                   minimumAmount of S)
```

- `G` is the client's **own gas price**: `eth_gasPrice` of the operation's chain, read through the
  client's own RPC, not the relay's. It is the only reading of the client's own the formula uses.
- `usdPrice(native)` and `usdPrice(S)` are the `usdPrice` of the native row and of the row `S` of
  the same quote (today `"1"` on every stablecoin row). A stablecoin fee is floored at its own row's
  `minimumAmount`, never at the native one converted. With no native price (`usdPrice` null) the
  quote has no stablecoin rows and the fee is paid in the coin.
- A client MUST NOT pay less than `F`, and MAY pay more (the Vela wallet adds headroom of its own);
  the relay keeps the whole amount signed, whatever the operation uses.
- **The bound.** A client MUST refuse to sign when the relay's `networkFeePerGas[t]` is above
  `3 × G`: a relay figure that far above the chain's own is not paid.
- **Freshness.** A client reads the gas price, the estimate, the quote and `G` again for each
  operation, immediately before it builds the request the person signs, and builds it only from
  readings younger than the chain's re-quote interval: 12 s on Ethereum and its testnets (chain
  ids 1, 11155111, 17000, 560048), 6 s on every other chain, whatever its block time (the Vela
  core's `fee_policy::requote_interval_ms`). The readings that count are those the fee and the
  operation's amounts are built from: the gas price, the estimate, the quote (with its balances
  and `recipient`), `G`, and any balance the client reads itself. A reading's age runs from the
  moment its answer arrived, each on its own; the request is built when its bytes are fixed.
  Older readings are read and priced again first.
  Once signed the fee is fixed. Each tier's cap leaves headroom over the base fee — it
  still funds the whole tier after the base fee rises 20 % (`slow`, `standard`) or 40 % (`fast`) —
  so a signed fee survives a market that moves while the person confirms; when the market outruns it, the operation is repriced down to what it funds,
  held, and finally rejected `fee_below_market` (§7) — never sent at a loss, never above what was
  signed — and the client quotes, builds and asks again.

### 4.3 The assets accepted, per chain

`vela_getInBandGasQuote [{safeAddress}]` lists, for the chain in the path, exactly the assets the
relay accepts a fee in, each with the account's balance:

- **the native coin**, always (`asset: "native"`, `feeToken: null`), priced from the market
  (Binance `<symbol>USDT`, 60 s cache); when there is no price, `usdPrice` and `usdBalance` are null
  and no stablecoin row is returned;
- **the chain's USD stablecoins**: the stablecoins the relay's chain directory lists for that chain
  (`stables` of `{directory}/chains/eip155-{chainId}.json`) whose symbol is a USD peg, each valued
  at `"1"` — on Vela's networks USDC, USDT (USDT0), DAI and PYUSD where the directory lists them;
- on **Tempo**, pathUSD only, and the operation names it as `feeToken`.

`recipient` is the same on every row and every chain: the relay's settlement recipient, which
comes from the deployment's configuration (the address of its `OPERATOR_SECRET`, which
`VELA_RELAY_SETTLEMENT_RECIPIENT` may state), so each deployment has its own; `GET /v1/treasury`
answers it too. Rows are ordered by `usdBalance`, largest first. A client MUST pay to the
`recipient` of the quote it priced with, in an asset of that quote's rows — never to an address
from a document — and offers the person only the assets of those rows, which differ by chain and
by relay.

### 4.4 The minimum

`minimumAmount` is the least fee the relay takes in that asset, in base units: `$0.01` of the
native coin at `usdPrice`, rounded up and never under `0.000001` of the coin; `0.000001` of the coin
when there is no price; `0.01` of a stablecoin or of pathUSD. Admission (§5) already refuses less
than `0.000001` native coin or `0.01` of an accepted stablecoin (`-32500`); the executor then
requires `$0.01` at its own price, accepting down to 90 % of it.

### 4.5 Pricing before the account is funded

A person often has to fund an account before its operation can be built: a first operation on
Ethereum, a transfer of a token the account does not hold yet. The fee is still priced first, so
that the client can say how much to send:

1. **The draft.** As for any estimate (§3), with one difference: every token amount the account
   does not hold yet is 0 — `transfer(to, 0)` for a token the operation sends, and the
   placeholder fee leg `transfer(sender, 0)` when the fee is paid in a token (once funded, the
   placeholder is 1 unit: `transfer(sender, 1)`, or `value` 1 of the coin, which is always 1). EIP-20 transfers of
   0 succeed, and the relay already holds the sender's coin balance high (§3), so the estimate
   does not revert for want of funds. (A token whose `transfer` of 0 reverts is priced with
   `stateOverrides` on its balance slot, or after funding.)
2. **The price**: §4.2's formula over that estimate.
3. **What to ask for**, asset by asset: `2 × F` in the asset of the row the fee will be paid in,
   rounded up (VELA-ACCOUNT-001 A.13.5: to two significant digits); what the operation sends, in
   its own asset, exactly — the two add up when they are the same asset; and from each, less what
   the account already holds of it. The factor covers the two ways the real fee exceeds this one: the gas price
   can rise before the person signs, and the real operation uses more gas than the zero-amount
   draft (a transfer to a new holder writes a balance from zero, about 25,000 gas, which the draft
   does not; on a chain billed on limits, the fee follows the signed limits). What the fee does
   not use stays in the account.
4. **Once funded**, the client MUST estimate and price again with the real amounts, and build the
   operation it has signed only from that. If the account then holds less than the fee plus what
   it sends, it asks for the difference, with the same factor.

## 5. Admission (`eth_sendUserOperation`)

The relay answers the userOpHash only once the operation is durably queued; it does not wait for
inclusion. In order:

1. **Envelope and params** (§2, §3): otherwise `-32700`, `-32600`, `-32601` or `-32602`.
2. **Structure**: EntryPoint v0.7; a v0.7 operation with a non-empty signature, non-zero gas limits,
   zero fees, `factoryData` only with `factory`, no `eip7702Auth`. Otherwise `-32602`.
3. **The Ethereum record guard** (§5.4).
4. **The fee** (§4): a fee leg in the §4.1 shape, of at least `0.000001` native coin or `0.01` of
   an accepted stablecoin (`0.01` pathUSD on Tempo). A leg the relay cannot read counts for nothing,
   so a missing, misshapen or short fee is `-32500`; a Tempo `feeToken` other than pathUSD is
   `-32602`. A relay without a settlement recipient answers `-32000`.
5. **One operation per nonce** (§5.5).
6. **The durable record and the queue**; a failure is `-32000` and nothing is admitted.

### 5.4 The Ethereum record guard

VELA-ACCOUNT-001 A.6 makes Ethereum mainnet the record of every account's configuration, and
forbids every client to submit a UserOperation that carries `initCode` on any chain other than 1
while the sender has no code on Ethereum: an account first deployed elsewhere has no record any
device could recover it from (the whitepaper's definition of *recoverable*). The relay enforces the
same rule again, as **defence in depth**:

- When the operation carries `initCode` (`factory` present) **and** the chain in the path is not 1,
  the relay MUST read `eth_getCode(sender, "latest")` on chain 1 before it admits the operation —
  before it reads anything for the fee or writes anything.
- It MUST read chain 1 through its **own** Ethereum RPC: the operator's endpoints for chain 1
  (`VELA_RELAY_EXECUTOR_RPC_URLS["1"]`), then Alchemy and its chain directory. Never through
  `x-vela-rpc-url`, which names the operation's chain and is the caller's word.
- **No code** (the answer is `0x`): refused with `-32040` (below). The operation is not admitted,
  nothing is written, and the same operation will be refused again until the account is deployed
  on Ethereum.
- **Ethereum cannot be read** (no endpoint answered, or no answer was a hex byte string): refused
  with `-32041` (below). The relay MUST NOT admit on a guess. The client MAY retry the same operation.
- **Code** (any non-empty byte string): the guard passes and admission goes on.
- An operation on chain 1, or one without `initCode`, is not read for.

| Code | Message | `data` |
| --- | --- | --- |
| `-32040` | `UserOperation refused: the sender has no code on Ethereum mainnet, so its first UserOperation must be sent on chain 1` | `{"reason":"not_saved_to_ethereum","sender":"0x…","chainId":8453}` |
| `-32041` | `UserOperation refused for now: Ethereum mainnet could not be read to confirm the sender has code there; try again` | `{"reason":"ethereum_unreadable","sender":"0x…","chainId":8453}` |

`sender` is lowercase hex; `chainId` is the chain the operation was sent for. A client MUST treat
`-32040` as "not sent" and lead the person to Ethereum (save the wallet there first), and `-32041`
as "not sent, try again".

**The guard is not the rule's keeper.** A client MUST NOT rely on it: it MUST check Ethereum itself
before it builds such an operation (VELA-ACCOUNT-001 A.6), because another relay, an older relay,
or an externally owned account calling `handleOps` directly will not refuse. The guard only makes
Vela's relays refuse to be the means of breaking the rule.

### 5.5 One operation per nonce

An account executes one operation per nonce, so the relay admits one at a time per
`(chainId, entryPoint, sender, nonce)`. The same operation again (the same userOpHash) is answered
with its hash. A different operation at a nonce whose holder is still live (queued, waiting,
submitted, or within 120 s of its own admission) is refused:

```json
{"code":-32602,"message":"Already have a pending UserOperation from this sender [existingHash:0x…]",
 "data":{"reason":"nonce_in_flight","existingHash":"0x…","sender":"0x…","nonce":"0x5"}}
```

Once the holder is final (included, rejected, failed), expired (one hour) or abandoned, the
different operation takes the slot. There is no fee-bump replacement.

## 6. REST

| Request | 200 | Otherwise |
| --- | --- | --- |
| `GET /v1/treasury` | `TreasuryAddress` `{"address"}`: the settlement recipient | `503` `RestError` |
| `GET /v1/treasury/{chainId}` | `TreasuryStatus`: the relay's balance on the chain (native, or pathUSD on Tempo), its floor, `bootstrapNeeded` | `404` `RestError` with `reason` `not_listed` or `no_rpc`: the relay cannot serve the chain; `503`: cannot read it now |
| `GET /v1/account/{chainId}/{safeAddress}` | `AccountInfo`: the EntryPoint nonces (`latest`, `pending`) and `status` (`ACTIVE`, `INSUFFICIENT_BALANCE`, `LOCKED_PENDING_UNKNOWN`) | `400` invalid address; `503` |
| `GET /`, `/health`, `/api/health`, `/healthz`, `/readyz`, `/version` | liveness and version | — |

The REST reads honour `x-vela-rpc-url` as §2 says. Schemas: `openrpc.json`
`#/components/schemas/{TreasuryAddress,TreasuryStatus,AccountInfo,RestError}`.

## 7. Following an operation

`pimlico_getUserOperationStatus` answers `status` ∈ `not_found`, `queued`, `not_submitted`,
`submitted`, `rejected`, `included`, `failed`, with `transactionHash` once known. While the
operation is `queued`, `not_submitted` or `rejected` it may carry `last_executor_stage`,
`last_executor_error` (operator words, for diagnosis only) and `last_executor_attempt_at_ms`. A
`rejected` or `failed` operation carries `rejection_reason`, the code a client words for the person:

| `rejection_reason` | Meaning |
| --- | --- |
| `fee_below_market` | network fees stayed above what the signed fee covers through the whole hold (about 35 minutes) |
| `fee_below_minimum` | the fee is under the `$0.01` minimum (§4.4) |
| `fee_payment_invalid` | the fee payment is missing, unreadable, or not proven by the transfer logs |
| `nonce_used` | another operation of the account used this nonce on chain first |
| `simulation_failed` | the operation would revert |
| `invalid_operation` | the queued payload is malformed |
| `unsupported_fee_token` | Tempo: a fee token other than pathUSD |
| `relay_gave_up` | the relay stopped retrying without sending it |
| `reverted_onchain` | mined, but its execution failed |
| `bundle_failed` | the whole bundle transaction reverted |
| `nonce_in_flight` | only ever the `data.reason` of the synchronous refusal of §5.5 |
| `unknown` | a code this version does not know |

`eth_getUserOperationReceipt` answers ERC-7769's receipt for an `included` operation, and for a
`rejected` one whose `UserOperationEvent` reports failure; null otherwise.

## 8. Errors

| Code | Message (exact) | When |
| --- | --- | --- |
| `-32700` | `parse error` | the body is not one JSON-RPC request object |
| `-32600` | `invalid request` | `jsonrpc` is not `"2.0"` |
| `-32601` | `method not found` | a method of no §3 row (`data`: its name) |
| `-32602` | `invalid params` | params that do not parse, an unsupported EntryPoint, a structure rule of §5 step 2, a Tempo fee token (`data`: why) |
| `-32602` | `Already have a pending UserOperation from this sender [existingHash:0x…]` | §5.5 |
| `-32500` | `UserOperation simulation failed` | the estimate reverts (`data`: the decoded reason), or the fee leg is missing or below the admission minimum (`data`: which) |
| `-32040` | see §5.4 | the sender has no code on Ethereum |
| `-32041` | see §5.4 | Ethereum could not be read for §5.4 |
| `-32000` | `bundler backend is not configured`, `all gas price RPC sources failed`, `gas price RPC request timed out`, `in-band gas quote is temporarily unavailable`, `UserOperation queue is temporarily unavailable`, `UserOperation status store is temporarily unavailable`, `UserOperation simulation is temporarily unavailable`, `bundler mempool is full` | the relay cannot answer now; retry — after a cold start (§2) the first read often answers this: retry after 5 s, then after 30 s |

A `-32000` answer to `eth_sendUserOperation` means nothing was admitted, except that a lost queue
acknowledgement may still admit the operation: a client follows the operation by its own computed
userOpHash before it concludes it was not sent.

## 9. Worked examples

All values are real: the operation is VELA-ACCOUNT-001's vector (`docs/spec/VELA-ACCOUNT-001/vectors.json`
`userOperation`, the 3-key account `0x0eAfDd9B06F60bee238c3Aeaec02e9838237d92a`, its first
operation on Ethereum, fee in ETH); the gas prices are Ethereum at block 26,149,237.

**The price** — `POST https://vela-relay-cf.getvela.app/1`:

```json
{"jsonrpc":"2.0","id":1,"method":"pimlico_getUserOperationGasPrice","params":[]}
```

```json
{"jsonrpc":"2.0","id":1,"result":{
  "slow":{"maxFeePerGas":"0x101bacf62","maxPriorityFeePerGas":"0x8c7ef3a","networkFeePerGas":"0x955e867f","relayerFeePerGas":"0x6c5c48e3","inBandFeePerGas":"0x11b80b0ec"},
  "standard":{"maxFeePerGas":"0x1348daa28","maxPriorityFeePerGas":"0x3b9aca00","networkFeePerGas":"0xc728b354","relayerFeePerGas":"0x6d64f6d4","inBandFeePerGas":"0x15368a193"},
  "fast":{"maxFeePerGas":"0x18d6ffe0f","maxPriorityFeePerGas":"0x6aff4de0","networkFeePerGas":"0x12abd0cfe","relayerFeePerGas":"0x62b2f111","inBandFeePerGas":"0x1b52e6444"}}}
```

`inBandFeePerGas` is 1.1 × `maxFeePerGas`, rounded up. With an estimate whose `settlementGas` is
`0x32cc6` (208,070), the standard fee is 208,070 × 5,694,333,331 wei ≈ 0.001185 ETH.

**The fee assets** — `vela_getInBandGasQuote`:

```json
{"jsonrpc":"2.0","id":2,"method":"vela_getInBandGasQuote","params":[{"safeAddress":"0x0eAfDd9B06F60bee238c3Aeaec02e9838237d92a"}]}
```

```json
{"jsonrpc":"2.0","id":2,"result":[{"recipient":"0x3e59292e18417f814112f731e7163534c6d2fe3c","asset":"native","feeToken":null,
  "decimals":18,"symbol":"ETH","balance":"0x0","usdPrice":"3000.12","usdBalance":"0","minimumAmount":"0x3081233c8d6"}]}
```

`minimumAmount` is `$0.01` at $3000.12, rounded up: 3,333,200,005,334 wei. The `recipient` is the
answering deployment's own (§4.3: from its configuration); this one is what Vela's relay at
`https://vela-relay-cf.getvela.app` answered on 14 December 2026, the same as in VELA-ACCOUNT-001
A.13.16. It is an example, not a value to pay to: a client pays the recipient its own quote names.

**The submission** — `eth_sendUserOperation [op, entryPoint, "standard"]` with the vector operation
(`openrpc.json`, example `first-operation-on-ethereum`) is answered with its userOpHash,
`0x8d2c584c352d7898cfe67250dda7adb9324534d1f1a7636c0371d8521f07d086` (EntryPoint v0.7's
`getUserOpHash` on chain 1).

**The guard** — the same operation sent to `POST …/8453` (Base) while the account has no code on
Ethereum:

```json
{"jsonrpc":"2.0","id":3,"error":{"code":-32040,
  "message":"UserOperation refused: the sender has no code on Ethereum mainnet, so its first UserOperation must be sent on chain 1",
  "data":{"reason":"not_saved_to_ethereum","sender":"0x0eafdd9b06f60bee238c3aeaec02e9838237d92a","chainId":8453}}}
```

**Following it** — `pimlico_getUserOperationStatus [userOpHash]` answers
`{"status":"queued","transactionHash":null}` while queued; a fee under the minimum ends as
`{"status":"rejected","transactionHash":null,"last_executor_stage":"in_band_settlement",…,"rejection_reason":"fee_below_minimum"}`.

## 10. Security notes

- **What the relay can and cannot do.** It holds no key of any account. It cannot change an
  operation's calls, its fee or its expiry: they are inside the SafeOp hash the passkey signed
  (VELA-ACCOUNT-001 A.7). It can refuse, delay or drop an operation. The way around any relay is
  another relay deployment or any externally owned account calling `EntryPoint.handleOps([op],
  beneficiary)` with the same signed operation (then no fee call is needed).
- **A relay's answers are claims.** A quote, a gas price, a status or a receipt is the relay's
  word. A client MUST bound a price by its own reading of the chain (§4.2) and SHOULD confirm an
  outcome on chain (the `UserOperationEvent`) before it tells the person money moved.
- **The fee recipient** is the relay's own address, the same on every chain. A client pays only the
  `recipient` its quote names; a relay that changes it between quote and submission gets an
  operation it refuses, never a misdirected payment.
- **`x-vela-rpc-url` is the person's RPC, possibly with an API key.** Sending it is a choice the
  wallet tells the person about. The relay uses it only to read; it never sends with it and never
  lets it decide the Ethereum record guard.
- **The Ethereum record guard is defence in depth, not a trust premise** (§5.4). Nothing about an
  account's safety may depend on a relay running it.
- **Denial of service.** The relay admits one operation per nonce and refuses a fee below `$0.01`;
  admission is cheap and bounded, and the read the guard adds is one `eth_getCode`.

## 11. Conformance

Checked on every change (spec 111 D16):

- **The relay** — `services/vela-relay/src/app/rpc/conformance_tests.rs` (in `cargo test`, the
  `vela-relay.yml` workflow): every method the relay answers is in `openrpc.json` and no other;
  every worked example is a request the relay's own parameter validation accepts; the answers the
  relay's code produces — the router, the gas-price tiers, the quote rows, the estimate, the status,
  receipt and lookup read models in every state, the REST bodies, every error constructor — validate
  against the document; the vector operation hashes to the documented userOpHash; the gas-price
  and quote examples are reproduced byte for byte. The guard: `admission::require_ethereum_record` and `ethereum_record::needs_ethereum_record` in `services/vela-relay/vela-relay-core` (unit)
  and `services/vela-relay/src/app/rpc/ethereum_record_tests.rs` (the router against a local
  Ethereum JSON-RPC node).
- **The wallet** — `app-web/vela-wallet/src/lib/services/spec-relay-api-001.test.ts`: every request
  the web wallet sends the relay, captured at its transport, validates against the document.
- **The independent client** — `scripts/spec/independent-client.mjs vectors` builds the requests
  its relay mode sends, from the specification alone, and validates them against the document.
- **The document itself** — `scripts/spec/check-interface-specs.mjs`: every worked example
  validates against its own schemas, and every schema uses only keywords the validators implement.

## 12. How this specification evolves

As VELA-ACCOUNT-001: the identifier is independent of the relay's versions; a published
specification is kept and never overwritten. A change that makes a request or an answer of this
version mean something else, or refuses what it accepts, is a new identifier (VELA-RELAY-API-002)
served beside this one for as long as clients of this one exist. Additions a client of this version
can ignore — a new optional result member, a new method, a new error code — are recorded below as
amendments; errors in this text are corrected by errata, below. Neither rewrites a published rule.

### Amendments and errata

- **2026-12-14, amendment 1** (spec 111 D16, from the first agent acceptance run). Clarifications;
  no request or answer changes meaning:
  - §4.2 is now the one statement of the fee a client pays: one formula, `G` (the client's own gas
    price) defined, the stablecoin conversion over both rows' `usdPrice`, one freshness rule, and
    why some chains carry no `settlementGas`. The former "its own reading of the same formula"
    is dropped from the payment; a client's own reading bounds the relay's figure instead.
  - §4.5 (new): pricing before the account is funded, and the funding factor.
  - §3: the estimate's state (the sender's coin balance, `stateOverrides`) and the headroom for a
    longer `clientDataFields` (256 bytes).
  - §2: the upstream deadline is configurable (`VELA_RELAY_UPSTREAM_RPC_TIMEOUT_MS`, default
    5 s; it was a fixed 1 s, 2 s on Workers), and a `-32000` after a cold start is retried.
  - §4.3, §9: the fee recipient is each deployment's configuration; the example's is Vela's
    relay's of 14 December 2026 (it showed a test configuration's before).
- **2026-12-14, amendment 2** (spec 111 D16, from the second agent acceptance run).
  Clarifications; no request or answer changes meaning:
  - §4.2 freshness is one rule for every chain: readings younger than 12 s on Ethereum and its
    testnets, 6 s elsewhere, taken immediately before the request is built (it said "one block
    old", which has no single meaning across chains).
  - §4.5: what to ask for is per asset (the fee's `2 × F`, rounded up, and what is sent in its own
    asset, less what the account holds); the placeholder fee leg once funded.
  - §2: what a client does with each answer of `GET /v1/treasury/{chainId}`.
- **2026-12-14, amendment 3** (spec 111 D16, from the third agent acceptance run).
  Clarifications; no request or answer changes meaning:
  - §4.2 freshness: which readings count (the gas price, the estimate, the quote with its
    balances, `G`, the client's own balance reads) and that each one's age runs from its answer.
  - §2: `x-vela-rpc-url` is optional; a header the relay does not accept is ignored, a failing
    one falls back to the relay's own RPCs, and it never changes what a client checks.
