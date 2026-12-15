# 112 — An account's keys can change, and its threshold can be more than one

**Status:** owner-approved (2026-12-15), design included ("可以，按这个方案开始做"). Branch `feat/slim-vela`.

## The ask (owner, 2026-12-15)

> 多签阈值固定为 1（1-of-n），且创建后不可更改 Owner：需要修改。我觉得可以支持 m of n（m ≤ n），以及可以修改
> owner，因为我们后续要升级到新的密码学，这是我们的宪法原则之一啊。其次多签阈值可以不固定为 1，而是默认为 1，
> 这样满足更多其他用户的需求。

1. **m-of-n**: an account's threshold is m, 1 ≤ m ≤ n, chosen at creation; the default is 1.
2. **Owners can change** after creation: add a key, remove a key, replace a key, change the threshold. This is
   principle 4.6 (cryptographic agility): the address must outlive any one algorithm, so signers must be
   replaceable while the current ones are still secure.

## Owner decisions

| | Decision |
|---|---|
| D1 | (2026-12-15) **Threshold m of n, default 1.** Chosen at creation, 1 ≤ m ≤ n ≤ 7. |
| D2 | (2026-12-15) **Owners and threshold can be changed** by the account itself, signed by m of its current keys — the delivery of principle 4.6. |
| D3 | (2026-12-15) **Every change of owners or threshold is made on Ethereum mainnet first**; every other network follows it (K5, K6). A standing principle, like the save to Ethereum (spec 111 D16). |
| D4 | (2026-12-15) **The web wallet creates m-of-n wallets and signs with them** (collecting m signatures), not only the core and the specification. |

## Best-practice decisions

| # | Decision | Why |
|---|---|---|
| K1 | **VELA-ACCOUNT-001 is amended in place**, not a new VELA-ACCOUNT-002: it is not yet published (not on `main`; spec 111 D16-5). A.3 takes `_threshold = m`; A.7 encodes m signatures; A.10 becomes the rules for changing keys. | One specification for every account Vela makes; no account exists that a later appendix must carry. |
| K2 | **The address commits to m.** `_threshold` is already in the `setup` initializer, so `address = f(keys, m)`. With m = 1 every address is unchanged: every existing account, vector and walkthrough value stays. | Keeps every account made so far, and the derivation one formula. |
| K3 | **Ethereum is the record** (spec 111 D3, extended). An account's configuration is: its **founding set** (the keys and m it was created with) and its **current set** (owners and threshold on Ethereum now). The founding set is read from the `SafeSetup` event of its deployment on chain 1 (Safe v1.4.1 emits `SafeSetup(initiator, owners, threshold, initializer, fallbackHandler)`), each signer's key read from its proxy (`getConfiguration()`) or, for key 0, from the account's storage via the shared signer, and the whole set verified by recomputing the address. The current set is `getOwners()` + `getThreshold()` on chain 1, each owner resolved to its key the same way. | Nothing is trusted on its own: the founding set must derive the address; the current set is chain state. Replaces `KeySetRefusal::KeysChanged` ("changed outside Vela") — a change is now a normal state, not a refusal. |
| K4 | **A key is never written into the shared signer after creation.** Key 0 is the founding key configured on SafeWebAuthnSharedSigner; every added key gets its own SafeWebAuthnSignerProxy (`createSigner` + `addOwnerWithThreshold` in one batch, CALLs only — no DELEGATECALL). Removing key 0 leaves its configuration in storage. | Keeps the founding set readable forever (K3), and keeps the DELEGATECALL refusal absolute. |
| K5 | **Changes are made on Ethereum first, and only once the account is saved there.** The Keys screen is closed until chain 1 holds the account (`activation` reads it, as today). | Ethereum is the record (K3); a change made elsewhere first would make the record lie. |
| K6 | **Every other network follows Ethereum.** A network is *in step* when its owners and threshold equal the record's current set. The wallet shows, per network the account uses, "in step / needs updating", and updates a network with one operation: on a deployed network, the same self-calls signed by m of **that network's** current keys; on an undeployed network, `initCode` with the **founding** set plus, in the same operation's `callData`, the self-calls that reach the current set — signed by m **founding** keys (validation runs against the owners the deployment just set). | Each network's Safe is independent; a Safe operation's hash includes the chain id, so there is no one signature for all networks with the standard contracts. |
| K7 | **A removed founding key still controls every network where the account is not deployed** (A.10, already disclosed). So a change that removes or replaces a founding key, or raises m, is offered as one task over every built-in network the account is not yet in step on — Ethereum first, then the others — and Receive warns on a network not in step. A custom network is listed with the same state. | The disclosure becomes an action the wallet takes, not only a warning. |
| K8 | **m signatures, Safe's encoding.** `contractSignature` = m static parts sorted by verifier address ascending, each `r = verifier, s = offset of its dynamic part, v = 0`, followed by the m dynamic parts in the same order (A.7). The SafeOp hash and the WebAuthn challenge do not change. A message signature (EIP-1271, ERC-6492 when undeployed) is the same m-part encoding. | Safe's `checkSignatures` as written; one encoding for operations and messages. |
| K9 | **Collecting m signatures through SignThis, no new service.** The wallet asks SignThis once per key, each request naming the keys still missing (`get` `params.credentials`, protocol unchanged); a key on another device is reached by the same link or QR the URL channel already uses (CHANNELS §1), and its answer pasted back. Each answer is checked by §4.3 rules 1–8 against the **current** keys of the network the operation is for. Progress shows "k of m signatures". | SIGNTHIS-PROTOCOL-001 already carries what is needed; no relay or Vela service learns who signs. |
| K10 | **Validity window.** m = 1: `validUntil = now + 1800 s`, as today. m > 1: `now + 86 400 s` at most, shown as the deadline; the operation can be abandoned and rebuilt. Never an operation that does not expire. | Collecting from several devices or people takes longer than one tap; an expiry still bounds a stolen half-signed operation. |
| K11 | **The wallet's own Keys screen is the only way in.** dApp self-calls stay refused (`app::self_call_guard`), DELEGATECALL stays refused. The change's review states it whole: "Add key «Laptop» · Signatures needed: 2 of 3", per network. The wallet refuses a change that leaves m < 1, m > n, n > 7, or no key it can sign with, and warns before one that leaves a single unsynced key. | A key change is the most powerful operation an account has; it gets the clearest review and only one entrance. |
| K12 | **Key kinds are open.** V1 signs with WebAuthn P-256 keys only (shared signer or proxy, verifiers `0x100`). An owner of another kind (a future signer contract, an Ethereum address) is shown as "a key Vela can't sign with here", counted in n, never removed silently, and never blocks the account while m of the keys Vela can sign with remain. | Principle 4.6: the next algorithm arrives as a new owner kind next to the old keys, then the old keys are removed. |
| K13 | **Sign-in reads the current set.** Address-first sign-in reads the record (K3); the person's passkey must be one of the current keys on Ethereum. The legacy passkey-only sign-in (Gnosis registry, by founding key) stays read-only and finds an account by a founding key; the current set then decides. | A removed key must not sign in; an added key signs in by address. |
| K14 | **The relay changes nothing in its rules**: an update on a network other than Ethereum is that network's first deployment only when the account is already saved on Ethereum (−32040/−32041 as today). Gas estimates use m dummy signatures. | The recoverability guard already holds; only the estimate grows with m. |
| K15 | **Agents too.** A.13 gains: creating with m > 1, collecting m signatures, and changing keys; the vectors gain an m-of-n account, a key change, and an update of an undeployed network; the independent client checks them. | D16: the whitepaper is an operating manual. |

## Build order

1. **Core**: `safe::encode_setup_data` with m; address with m; m-signature encoding (operations, messages, ERC-6492);
   the record walk (`safe_config`: founding set from `SafeSetup` + current set); key-change calls (add / remove /
   swap / threshold, Safe's linked-list `prevOwner`); the per-network update plan (K6); the change checks (K11);
   vectors and parameters; Appendix A (en + zh) and `independent-client.mjs`.
2. **Web**: creation with "Signatures needed" (shown when n ≥ 2, default 1); the signing sheet collecting k of m;
   Settings → Keys: add, remove, replace, threshold; per-network state and update; Receive's warning; sign-in by
   the current set.
3. **Acceptance**: e2e on the forks (2-of-3 create, send, add a key, remove a founding key, update Base); an agent
   round from the documents alone.

## Out of scope

- A signer for a new algorithm (needs a contract and authenticators; K12 leaves the door open).
- Changing modules, guard, fallback handler or the Safe singleton: still refused.
- Owners of other people as a shared-custody product (the removed multisig, spec 111): m-of-n here is one
  account's keys; a key on another person's device works through the same link, nothing more.

## Build notes

Decisions made while building phase 1 (core, specification, relay), beyond K1–K15:

- **B1 — Founding set without a log when it can be.** Key 0 is always readable (the shared signer's
  configuration in the account's storage, never rewritten, K4); when every founding signer proxy is
  still an owner, key 0 + a subset of the current proxies' keys + some m derives the address, which
  proves the founding set with no log (`safe_config::derive_founding`). Only otherwise is `SafeSetup`
  read, and only at **one given block** (the deploying transaction's: the wallet's own deploying
  operation, an agent's `savedOnEthereum`): public Ethereum RPCs refuse wide `eth_getLogs` ranges
  (2026-12-15: drpc 100 blocks, nodies 50, mevblocker 10,000). Without that block the founding set is
  *unread* (`founding: null`), and a network where the account is not deployed is planned as
  `founding_unread`, never guessed.
- **B2 — Sign-in by the current set, founding set not required.** A founding set proves only that
  the address is Vela-shaped; anyone can found an account with someone else's public key, so it adds
  nothing to "is this passkey one of the current keys" (K13). Sign-in refuses `not_a_wallet` and
  `not_vela_setup` (another module, guard, fallback handler, singleton, no key 0, or a `SafeSetup`
  that does not make the address); `keys_changed` and `foreign_owner` are gone (K3, K12).
- **B3 — The record checks the setup.** With owners free to change, keys that derive the address no
  longer imply the founding setup, so the walk reads the singleton, guard and fallback-handler slots
  (`getStorageAt`) and `getModulesPaginated` — one round with the owners — and refuses anything but
  A.3's (spec 112's own "still refused").
- **B4 — The stored key list.** A signed-in account stores key 0 first, the rest of the founding set,
  then keys added since (`AccountRecord::key_list`), so the verifier rule (index 0 is the shared
  signer's) holds for every key. `init_code_for_account` and ERC-6492 deploy the founding subset and
  m found inside such a list (`safe_config::founding_of`), so an undeployed network still gets the
  founding set (K6). Phase 2 adds the account's m to the stored record.
- **B5 — The update diff, stated so others can reproduce it** (`parameters.json` →
  `account.keyChange.networkDiff`): missing owners added first (proxy created before each), in
  reverse of the target order, with the network's threshold; extra owners removed in list order with
  min(threshold, owners left); `changeThreshold` last if m still differs.
- **B6 — The dummy for m.** m signable verifiers, the shared signer first when it is one;
  the relay adds **25,000 gas** per further signature to the measured validation (measured on a
  fork: 20,172–22,669), since Safe stops at the first failing dummy (VELA-RELAY-API-001 §3).
- **B7 — Validity window, m > 1.** Default = the maximum, 86,400 s, when the caller names none.
- **B8 — The wallet's own key change, recognised.** `safe_keys::own_key_change` vouches that a batch
  is exactly a key change (CALLs to the account with the four owner selectors, `createSigner` on the
  factory); the dApp guard is unchanged and refuses all of them from a site.
- **B9 — Not-yet-active wallets.** B14's key recovery searches m too (m = 1 first), so a not-yet-saved
  m > 1 wallet can be added on a new device from its passkeys.
- **B10 — Whitepaper numbering.** A.13 gains A.13.12 (m of n) and A.13.13 (change keys) before the
  error table; the old A.13.12–14 are now A.13.14–16 (references updated).
- **B11 — wasm API for phase 2:** `accountRecordStep`, `networkOwnersStep`, `mOfNAccount`,
  `signatureProgress`, `dummySignature`, `keyChangeBuild`, `ownKeyChange`, `networkUpdatePlan`,
  `userOpValidityWindowFor`; `initCodeForAccount` and `messageSignature` keep their signatures and
  now deploy the founding set and m. `keySetStep` is replaced by `accountRecordStep`.

Decisions made while building phase 2 (the web wallet, D4):

- **B12 — A key this device knows by its public key only.** A key added on another device reaches
  this device through the record (K3) with no credential id. SignThis's rule 8 for it: the request
  names no credentials (it cannot name this one), and the answer's key is the one its signature
  recovers to (as sign-in finds a key, spec 111 B14) — accepted only when exactly one such key
  matches, never searched among the keys known by id (`signthis::answer::accept`). The credential id
  is then kept on the record (`account_with_credential_json`).
- **B13 — The deployment block on a new device**, best first: (a) the stored account's
  `deployment_block`, once found; (b) the receipts of the wallet's own operations on chain 1 (a
  wrong block costs nothing: no `SafeSetup` there leaves the founding set unread); (c) a bisection
  of `eth_getCode(address, block)` between block 16,000,000 (before Safe v1.4.1's factory, checked
  not assumed) and the head on the wallet's Ethereum RPCs, ~25 reads, in the core
  (`safe_config::deployment_block_step`, `LookupRequest::{BlockNumber, GetCodeAt}`). A node
  without archive state refuses and the search ends with nothing: `founding_unread`, said as "Can't
  read this wallet's founding keys from Ethereum right now" with Try again. Chosen over a log scan
  because public RPCs refuse wide `eth_getLogs` ranges (B1) while archive `eth_getCode` is widely
  served, and over an index service because no service is a trust premise.
- **B14 — What the stored account records.** `founding: {keys, threshold}` (the set and m the
  address was made from), `current: OwnerSet | null` (Ethereum's owners and m as last read or made;
  `null` while they are the founding set) and `deployment_block`. A record from before m-of-n has
  neither `founding` nor `current` and reads as its keys with m = 1 — every account made before was —
  and is written back with `founding`; an older build ignores the new fields. A `current` without
  `founding` is a founding set not yet read, never guessed. The key list keeps key 0 first and every
  founding key (they still deploy the account elsewhere), and follows the current set for keys
  added since. What the shells learn reaches the record through the session
  (`AccountKeysKnown`), which takes only these fields — a rename or a venue chosen meanwhile stays.
- **B15 — Who signs, read only when it can differ.** An account that *signs plainly* (m = 1 and
  `current` null) reads nothing new before it signs: its estimate, window and signature are byte
  for byte what they were. Any other account reads the operation's network (`network_step`) and the
  core resolves its owners to the account's keys (`Account::signers_for`; undeployed: the founding
  set); the estimate's dummy, the window and the signature all use that one owner set, kept a
  minute. Every such signature goes through `signature_progress`, m = 1 included, so a removed key
  is refused (`not_a_signer`) before anything is sent.
- **B16 — A key on another device.** The web has no URL channel back (spec 111 D8/D9), so a key on
  another device is reached by Paste (CHANNELS §4): the request for the keys still missing as text,
  pasted into SignThis there, and its answer pasted back, accepted `byHand` — held to whichever
  pinned deployment its signed origin names. Each answer, whatever the channel, must pass rules 1–8
  and then count under that network's keys; one that does not is said and not used. Owner
  (2026-12-15): Paste is enough for now; a camera / QR channel (CHANNELS §3.3) can come later.
- **B18 — A key added on the Keys screen proves it signs** (as creation does) before the change is
  built: its passkey is made on SignThis, then asked once for a signature that must verify under the
  attested key. The change is priced as a send is (in band; the network's coin if it covers the
  fee, else a stablecoin the relay takes; a relay quote above 3× the wallet's own reading of the
  chain refused), right before signing.
- **B17 — Receive's warning** is asked only for an account whose record changed (`current`), and is
  the core's plan against the record as stored: a network that needs an update, or is not deployed
  while the founding set is not the current one.
