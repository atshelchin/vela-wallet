---
title: Whitepaper
description: 'The Vela whitepaper: why Vela exists, what it is, whom it is for, its nine non-negotiable product principles and how each is delivered, what you have to trust, and Appendix A, the account specification VELA-ACCOUNT-001.'
---

# Vela Whitepaper

**Vela Whitepaper · v1.0**

_Developers should not be a prerequisite for trust._

_开发者不应成为信任前提。_

---

## Contents

1. Why does the world need Vela?
2. What is Vela, and what is it not?
3. Whom does Vela exist for?
4. What are Vela's non-negotiable product principles, and how are they delivered?
5. What exactly does a person using Vela have to trust?

Appendix: account technical specifications

---

## 01. Why does the world need Vela?

Everyone should be able to control their own digital assets without resting the security and availability of their account on the goodwill, or the continued existence, of a wallet's developers.

Vela exists to make that possible.

## 02. What is Vela, and what is it not?

Vela is an open-source, self-custodial wallet built on Safe smart-contract accounts, whose owners are signers controlled by WebAuthn passkeys.

Vela is not a traditional seed-phrase wallet, not an asset custody service, and not a closed wallet ecosystem whose users must keep depending on its developers to use it.

Vela is a tool for controlling an account, not the holder of control over the account.

## 03. Whom does Vela exist for?

Vela exists for people who hold to these two principles:

- They do not accept that a wallet's developers could ever obtain their private keys.
- They do not accept that their account be locked into any particular wallet ecosystem.

True self-custody means not only that you control your account, but also that you have the right to leave the wallet's developers entirely without losing control of, or the use of, the account you have.

## 04. What are Vela's non-negotiable product principles, and how are they delivered?

The nine principles below are Vela's product constitution. No feature, technical choice, architectural change or operational decision may violate them.

Each principle must be delivered by a technical mechanism that can be verified independently. The technical specifications, the conditions under which they hold, and the evidence are defined in the corresponding technical appendix.

### 4.1 Cross-chain address consistency

_跨网络地址一致性_

**Principle:** An account must have the same address on every supported blockchain network.

**Delivery:** Through deterministic contract deployment, the account is computed and deployed from the same initialization data in every compatible deployment environment.

### 4.2 Service independence

_服务独立性_

**Principle:** Every Vela service the use of an account depends on must be open source, independently deployable and replaceable.

**Delivery:** The services' source code, communication protocols and deployment specifications are public, so that people can deploy them themselves or use third-party services.

### 4.3 Contract standardization

_合约标准化_

**Principle:** The core of the account must be unmodified official Safe contracts.

**Delivery:** Safe's official core contracts are used directly; the account's functions are built through their standard interfaces and extension mechanisms.

### 4.4 Key isolation

_密钥隔离_

**Principle:** The account's owners must be signers controlled by WebAuthn passkeys. Neither the wallet client nor its developers may be able to obtain a signing private key.

**Delivery:** The authenticator generates, stores and uses the private key; the wallet client obtains only public information and signatures, through the WebAuthn interface.

### 4.5 Domain independence

_域名独立性_

**Principle:** Even if the domain of the RP ID a passkey is bound to is gone for good, the person must still be able to control the account with that passkey.

**Delivery:** For supported authenticators, an independent signing path that does not depend on the original domain staying in operation is provided and verified.

### 4.6 Cryptographic agility

_密码学敏捷性_

**Principle:** The lifetime of an account's address should not be bounded by the lifetime of any particular cryptographic algorithm.

**Delivery:** The account address is separated from the signature verification mechanism; through Safe's owner management, signers are replaced while the current authorization mechanism is still secure and usable, which carries out the cryptographic migration.

### 4.7 Exclusive control

_排他性控制权_

**Principle:** Apart from the signing mechanisms the person has authorized, there must be no privileged path that can control the account.

**Delivery:** Developers are prohibited from holding any privileged control, and the account contracts, the signers and every permission setting are verified independently.

### 4.8 Client independence

_客户端独立性_

**Principle:** People must be able to control and use their account through an independently implemented client, without depending on Vela's official client.

**Delivery:** The complete account specification, interaction protocols, signature formats and the way to obtain the necessary data are published, so that third parties can implement compatible clients independently.

### 4.9 Informed authorization

_签名知情权_

**Principle:** People must be able to verify for themselves what they authorize, without having to trust the wallet client's description of the transaction.

**Delivery:** Building a transaction is separated from authorizing it; an independent, trusted signing environment verifies what is actually signed, and states plainly what cannot be verified. Every passkey created since 15 December 2026 belongs to `signthis.getvela.app`, the trusted signing page's own host, so the browser itself lets no other page use it — the wallet's included. Older `getvela.app` passkeys are signed for only in SignThis's Chrome extension. The two kinds have different guarantees (A.2, A.11).

### The overall acceptance test: the Developer Disappearance Test

_开发者消失测试_

Suppose all of the following happen at once:

- All of Vela's developers disappear for good.
- Every official domain is gone for good.
- Every official service stops running.
- Every official client stops being maintained and distributed.

As long as the person still holds valid credentials and the necessary account information, and the underlying dependencies are still available, they must be able to control and use their account on their own — without moving their assets, and without the developers' help or permission.

This is the overall acceptance test for the nine principles above. A mechanism that has not been verified in practice may not be claimed as a security guarantee already delivered.

**Developers can make the experience better, but they must never be a condition for using the account.**

## 05. What exactly does a person using Vela have to trust?

Vela does not try to eliminate all trust. It eliminates unnecessary trust, and states plainly the trust that cannot be avoided.

### 5.1 Cryptography

You have to trust that the cryptographic algorithms used, and their implementations, are secure enough.

### 5.2 Blockchain networks

You have to trust the consensus, the execution environment and the related security assumptions of the networks you use.

### 5.3 Smart contracts

You have to trust that the Safe account contracts, the ERC-4337 EntryPoint and the related signature verification contracts are correct.

Open source, audits and independent verification reduce the risk, but cannot guarantee that a contract has no flaw at all.

### 5.4 Authenticators

You have to trust that the authenticator you choose generates, stores and uses private keys securely.

If you use passkeys that sync through a cloud service, you also accept the trust assumptions of that sync and recovery mechanism.

### 5.5 The environment you run

You have to trust the hardware, the operating system and the trusted signing environment you use, and confirm that the software actually running matches the software that was verified.

### 5.6 Third-party protocols and assets

You have to judge for yourself the security and trust assumptions of the third-party contracts, protocols and assets you interact with.

Vela's guarantees about control of your account are not guarantees about the security of third-party protocols or assets.

### 5.7 Autonomy and responsibility

You are responsible for what you authorize and for how you manage your credentials.

If you permanently lose every credential that satisfies the account's authorization conditions, and no other valid recovery path exists, Vela cannot help you regain control of the account.

**When an account is recoverable.** An account counts as _recoverable_ only once it has sent a transaction on Ethereum mainnet. That first transaction deploys its Safe on Ethereum; from then on its owners and every key's signer configuration can be read there by anyone, so any device, and any client written from Appendix A, can find the account again from its address and one of its passkeys. Until then its configuration exists only on the device that created it, and Vela never calls it recoverable. For the same reason no client may deploy an account on any other network before it is deployed on Ethereum (A.6).

---

# Appendix: account technical specifications

_账户技术规范_

## What the appendices are for

The body of this whitepaper defines Vela's product principles and core architecture; the technical appendices define the account implementation of each technical stage.

Cryptographic algorithms, Safe contract versions, signature verification mechanisms and the way accounts are deployed may all evolve, but an account that already exists must never lose the specification it was made under.

Every technical appendix must carry its own identifier and contain enough technical information to implement, use and verify the corresponding accounts independently.

**The whitepaper defines Vela; the technical appendices define the accounts; software is only one implementation of the specification.**

## How the appendices evolve

**01. Independent versions**

An account specification has a unique identifier, independent of Vela's software versions.

**02. Append only, never overwrite**

A published specification is kept. Technical changes are published as new appendices; errors are corrected by public errata.

**03. Historical accounts stay usable**

Publishing a new specification may not take away the independent usability of accounts made under an older one.

**04. Self-directed migration**

Upgrading or migrating an existing account must be authorized by its owner. Developers may not change an account's control mechanism on their own.

**05. Risk disclosure**

When a historical specification has a known security risk, the risk and the feasible migration must be disclosed plainly; a historical specification may not be deleted to hide a problem.

**06. Independent implementation**

A technical appendix, and the technical material it needs and cites, must be preservable on its own, without depending on Vela's website or source repository continuing to exist.

---

## Appendix A: account specification V1

_账户技术规范 V1_

| Property            | Definition                 |
| ------------------- | -------------------------- |
| Identifier          | VELA-ACCOUNT-001           |
| Account type        | Safe Smart Account         |
| Safe version        | v1.4.1                     |
| Signature algorithm | ECDSA P-256 (secp256r1)    |
| Authentication      | WebAuthn                   |
| COSE algorithm      | ES256 (-7)                 |
| Status              | Partly verified (see A.11) |

This appendix describes every account the Vela client creates and uses as of 15 December 2026 (branch `feat/slim-vela`); it was amended in place that day for accounts whose threshold is more than 1 and whose keys change (spec 112), and every account and value it gave before is unchanged. Its prose gives every normative value; the same values are kept in machine-readable form in `docs/spec/VELA-ACCOUNT-001/parameters.json`, and the test vectors in `docs/spec/VELA-ACCOUNT-001/vectors.json`. Both files are generated and checked by the Vela core: if the code uses any other value, continuous integration fails (see A.11). Every address is the same on every network; every byte string is hexadecimal.

### A.1 Cryptography

**Signature algorithm and parameters.** ECDSA on secp256r1 (NIST P-256), COSE algorithm ES256 (-7). Curve order n = `0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551`.

**Public key encoding.** The uncompressed SEC1 point `04 ‖ x ‖ y`, x and y 32 bytes big-endian each. The key is taken from the COSE_Key in the attestation's authenticatorData at creation (kty = EC2, crv = P-256, alg = -7), and checked to lie on the curve. On chain it is held as two `uint256` values, x and y.

**Signature encoding.** The authenticator returns a DER `ECDSA-Sig-Value`. The client parses the DER strictly (non-minimal encodings and trailing bytes are refused), converts it to `r ‖ s` (32 bytes each), and normalises s to low-s (if s > n/2, s becomes n − s). On chain, verification calls `P256.verifySignatureAllowMalleability`, so the contracts also accept a high s; low-s normalisation is a client rule, not a contract requirement.

**Hashing and message digest.** The authenticator signs `sha256(authenticatorData ‖ sha256(clientDataJSON))`. The challenge — what is authorized — is 32 bytes: the SafeOp hash for a transaction, the SafeMessage hash for a message signature (A.7).

**Verification.** The contracts verify in these steps (safe-modules passkey v0.2.1, `WebAuthn.verifySignature`):

1. rebuild clientDataJSON from the challenge and the signature's `clientDataFields`: `{"type":"webauthn.get","challenge":"` ‖ base64url without padding (challenge) ‖ `",` ‖ clientDataFields ‖ `}`;
2. require the UV bit (`0x04`) in `authenticatorData[32]`;
3. compute `sha256(authenticatorData ‖ sha256(clientDataJSON))`;
4. verify with the verifiers word `0x100`: its top 16 bits (the precompile address) are 0 and its low 160 bits (the fallback verifier address) are `0x0000000000000000000000000000000000000100`, so it is `STATICCALL(0x100, hash ‖ r ‖ s ‖ x ‖ y)`, valid when it returns the 32-byte value 1.

The contracts do not check the rpIdHash, the origin or the signature counter: they rely only on the challenge, the UV bit and the public key. The P256VERIFY precompile at address `0x100` (RIP-7212 on L2s, EIP-7951 on Ethereum since Fusaka) is the only verifier; there is no Solidity fallback.

### A.2 WebAuthn credentials

**RP ID.** Two kinds of Vela passkey exist (spec 114):

- **New passkeys: rpId = `signthis.getvela.app`**, the host of Vela's SignThis deployment — every wallet created since 15 December 2026, and every key added to one. The web wallet runs on `wallet.getvela.app`; its own rpId (`getvela.app`, the rule `service_defaults::web_relying_party_id`) is not a key's, and it asks the browser for no Vela passkey: every creation and signature runs in SignThis — its page `https://signthis.getvela.app`, or its Chrome extension holding a host permission for `https://signthis.getvela.app/*`.
- **Legacy passkeys: rpId = `getvela.app`** — every Vela passkey created before. They are still accepted and never created again, and they are used only in SignThis's Chrome extension, by its host permission for `https://getvela.app/*`. No web page asks for them, Vela's SignThis included: from SIGNTHIS-PROTOCOL-002 on, a web page signs only for its own host name, and the Vela client hands a `getvela.app` request to no web page.
- **One rpId per wallet.** All keys of a key set share one rpId. The rpId belongs to the set: the current set and the founding set each have one, and they differ only after a move to new passkeys (A.10). A key of another rpId is never added. The contracts read no rpId (A.1), so the chain would accept a mixed set; this is the client's rule (`safe_keys::build_key_change`, refusal `mixed_rp_ids`).
- **What each kind guarantees.** A new passkey can be used by no page but those of `signthis.getvela.app`: the browser refuses every other origin — the wallet's pages, their iframes, `about:blank` and `blob:` documents included — with no zone rule needed. What remains is whoever controls that host's deploy or the domain's DNS (A.11). A legacy passkey can be used by any page under `getvela.app`; zone rules narrow that (A.11), and two cases stay open.
- A domain of one's own: until 14 December 2026, Vela's Chrome extension (since retired) let a person give a wallet a domain of their own before its first key. Every passkey of such a wallet belongs to that domain; the web wallet signs for it through a SignThis deployment on that domain.
- A copy of the web wallet deployed on another host uses its own host name as rpId (its passkeys are not getvela.app's); local development uses `localhost`.
- A SignThis web endpoint serves only the account whose rpId is its host name (SIGNTHIS-PROTOCOL-002 §4.1). A release of SIGNTHIS-PROTOCOL-001 also signed for a domain its host is under; a requester no longer opens one for that.

**Creation parameters.** The rpId is `signthis.getvela.app` (never `getvela.app` again), named in every request. `pubKeyCredParams` is only `[{type: "public-key", alg: -7}]` (no RS256: an RSA credential cannot be verified on chain); `authenticatorSelection`: `residentKey: "required"`, `requireResidentKey: true`, `userVerification: "required"`, plus the `authenticatorAttachment` and `hints` for the place the person chose; `attestation: "direct"`; `extensions: {credProps: true}`, and `credProps.rk === false` is refused; `excludeCredentials` holds the wallet's keys created before. `user.id` = `UTF8(name) ‖ 0x00 ‖ UTF8(uuid-v4)`, `user.name` = `user.displayName` = name. The uuid is minted per key and does not tell wallets apart. A name is at most 27 bytes, so `user.id` stays within WebAuthn's 64 bytes (SignThis uses 16 random bytes instead when it would exceed 64).

**User verification.** Both creating and signing ask `userVerification: "required"`; the contracts require the UV bit (A.1).

**Credential IDs.** A credential ID is not on chain and plays no part in the address. The client keeps it locally with the public key in the account record, puts it in `allowCredentials` when signing, and uses it to choose the verifier (A.7). Every credential is discoverable, so losing a credential ID does no harm: a get with an empty `allowCredentials` lets the authenticator list the passkeys it has.

**Authenticator data.** `rpIdHash(32) ‖ flags(1) ‖ signCount(4) ‖ [extensions]`, at least 37 bytes. rpIdHash = `sha256(rpId)`. The flags must include UV (`0x04`), and normally include UP (`0x01`). The contracts use the bytes as they are.

**Client data.** clientDataJSON must begin with `{"type":"webauthn.get","challenge":"` and end with `}` (the WebAuthn Level 2 serialization, which every major browser follows). clientDataFields is all the text after the closing quote of the challenge value and the comma after it, up to but not including the final `}` — for example `"origin":"https://signthis.getvela.app","crossOrigin":false` — and may not be empty.

**Challenge.** A transaction: the SafeOp hash. A message (EIP-1271, ERC-6492): the SafeMessage hash. Both are 32 bytes and appear in clientDataJSON as base64url without padding. The challenge of a sign-in or a key recovery is a one-time random value or a recipe the Vela core builds (SignThis SPEC §3.1), and authorizes no transaction.

**Independent access to a credential.** Any WebAuthn client that can call `navigator.credentials.get` with the account's rpId can use the passkey: a page on that host or under it, or a Chromium extension holding a host permission for it — SignThis's extension, which holds a list of rpIds (by default `getvela.app`, then `signthis.getvela.app`), each with its exact host permission; a request names its rpId (one that names none is signed for the first). The contracts do not check the origin, so any assertion that satisfies A.1 is valid.

**Supported authenticators and their limits.** Authenticators with discoverable credentials, user verification and ES256: platform authenticators (iCloud Keychain, Google Password Manager, Windows Hello), password managers and FIDO2 security keys. Limits: an RSA-only authenticator cannot create a key; an authenticator that makes a non-discoverable credential is refused; asserting an rpId as an extension is possible only in Chromium-based browsers (Safari's and Firefox's extensions cannot); a synced passkey depends on its provider's sync and recovery (5.4).

### A.3 The Safe account contracts

**Official Safe contract versions.** Safe v1.4.1 (safe-global/safe-smart-account), the SafeL2 variant. ERC-4337 support comes from Safe's official modules Safe4337Module v0.3.0 and SafeModuleSetup v0.3.0 (safe-global/safe-modules). The EntryPoint is v0.7.

**Addresses and bytecode hashes (the same on every network).** A bytecode hash is the keccak256 of the runtime code, read on 14 December 2026 on every network listed in A.6; wherever a contract is deployed its hash equals Ethereum's. The hashes of SafeProxyFactory, SafeL2 and MultiSend equal the codeHash safe-deployments publishes; the other addresses match Safe's official records in safe-modules-deployments (which publish no codeHash).

| Contract           | Version | Address                                      | keccak256 of runtime code                                            |
| ------------------ | ------- | -------------------------------------------- | -------------------------------------------------------------------- |
| SafeProxyFactory   | 1.4.1   | `0x4e1DCf7AD4e460CfD30791CCC4F9c8a4f820ec67` | `0x50c3cdc4074750a7a974204a716c999edd37482f907608d960b2b025ee0b3317` |
| SafeL2 (singleton) | 1.4.1   | `0x29fcB43b46531BcA003ddC8FCB67FFE91900C762` | `0xb1f926978a0f44a2c0ec8fe822418ae969bd8c3f18d61e5103100339894f81ff` |
| MultiSend          | 1.4.1   | `0x38869bf66a61cF6bDB996A6aE40D5853Fd43B526` | `0x0e4f7fc66550a322d1e7688e181b75e217e662a4f3f4d6a29b22bc61217c4b77` |
| Safe4337Module     | 0.3.0   | `0x75cf11467937ce3F2f357CE24ffc3DBF8fD5c226` | `0x2aea997c4e3cf0e2f333025372e219abcfde81c21fc2f8fb066414a5685dd3e0` |
| SafeModuleSetup    | 0.3.0   | `0x2dd68b007B46fBe91B9A7c3EDa5A7a1063cB5b47` | `0xaf2d170bb766d2773c3fa88717f5b3599827478074d3767d1dee55e5c2f3fbcb` |
| EntryPoint         | 0.7.0   | `0x0000000071727De22E5E9d8BAf0edAc6f37da032` | `0x8db5ff695839d655407cc8490bb7a5d82337a86a6b39c3f0258aa6c3b582fc58` |

**Singleton.** SafeL2 v1.4.1. Storage slot 0 of the account's proxy holds the singleton's address.

**Proxy.** SafeProxy v1.4.1, created by the factory. Its creation code is what `SafeProxyFactory.proxyCreationCode()` (selector `0x53e5d935`) returns: 486 bytes, given whole in `parameters.json` (`account.proxyCreationCode`), keccak256 = `0x1856e0ee08399d74e0ea0b03adca210aeade6f748969ac023cdcb4dd62dcaf5f`. A deployed account's runtime code hashes to `0xd7d408ebcd99b2b70be43e20253d6d92a8ea8fab29bd3be7f55b10032331fb4c` (`account.proxyRuntimeCodeKeccak`).

**Proxy factory.** SafeProxyFactory v1.4.1, `createProxyWithNonce(address _singleton, bytes initializer, uint256 saltNonce)` (selector `0x1688f0b9`).

**Fallback handler.** Safe4337Module itself (it inherits Safe's CompatibilityFallbackHandler, so it provides both the ERC-4337 entry and EIP-1271 `isValidSignature`). Safe's separate CompatibilityFallbackHandler is not used.

**Initialization.** The account is initialized by `Safe.setup` (selector `0xb63e800d`) with:

| Parameter                                    | Value                                                                          |
| -------------------------------------------- | ------------------------------------------------------------------------------ |
| `_owners`                                    | `[SafeWebAuthnSharedSigner, signerProxy(k₁), …, signerProxy(kₙ₋₁)]` (A.4, A.5) |
| `_threshold`                                 | m, chosen at creation: 1 ≤ m ≤ n ≤ 7, 1 by default                             |
| `to`                                         | MultiSend `0x38869bf66a61cF6bDB996A6aE40D5853Fd43B526`                         |
| `data`                                       | `multiSend(bytes)` (`0x8d80ff0a`), contents below                              |
| `fallbackHandler`                            | Safe4337Module                                                                 |
| `paymentToken`, `payment`, `paymentReceiver` | `0`, `0`, `0`                                                                  |

Each MultiSend sub-transaction is encoded `operation(1) ‖ to(20) ‖ value(32) ‖ dataLength(32) ‖ data`, in this order:

1. DELEGATECALL (1) SafeModuleSetup `enableModules([Safe4337Module])` (`0x8d0dc49f`);
2. DELEGATECALL (1) SafeWebAuthnSharedSigner `configure((x₀, y₀, 0x100))` (`0x0dd9692f`), which writes key 0 into the account's own storage;
3. for each further key kᵢ (in founding order): CALL (0) SafeWebAuthnSignerFactory `createSigner(xᵢ, yᵢ, 0x100)` (`0x0d2f0489`), which deploys that key's signer proxy in the same transaction.

Every value is 0. ABI head: owners offset `0x100`, data offset `0x120 + 32·N` (N keys). The complete setupData is in the test vectors.

**Owner management.** The founding owners are one per founding key, 1 to 7 of them. Afterwards the account itself adds, removes or replaces an owner, or changes m, in an operation signed by m of its current keys, under the rules of A.10: on Ethereum first, then on each other network. The Vela client builds such a change only from its own Keys screen, and refuses any such self-call a dApp asks for (`app::self_call_guard`).

**Threshold.** m, chosen at creation (1 ≤ m ≤ n ≤ 7; 1 by default, as every account made before 15 December 2026) and changeable afterwards (A.10). With m = 1 any one key alone can authorize anything, so every key is full control of the account; with m > 1 it takes m keys together.

**Modules and guard.** The only enabled module is Safe4337Module (which executes only what the EntryPoint passes on after the account's signature check succeeded); no guard is set (the guard slot `0x4a204f620c8c5ccdca3fd54d003badd85ba500436a431f0cbda4f558c93c34c8` is 0); the fallback handler slot `0x6c9a6c4a39284e37ed1cf53d337577d14212a4870fb976a4366c693b939918d5` holds Safe4337Module. None of these is ever changed (A.10).

**Contract source code and bytecode hashes.** See the table above and A.12.

### A.4 The signer contracts

**Signer contract version.** safe-global/safe-modules passkey v0.2.1.

| Contract                    | Address                                      | keccak256 of runtime code                                            |
| --------------------------- | -------------------------------------------- | -------------------------------------------------------------------- |
| SafeWebAuthnSharedSigner    | `0x94a4F6affBd8975951142c3999aEAB7ecee555c2` | `0xeaa32d0280053e2feea48a7c3fa15a535cd07c23ff60c9469cfa1999533e9332` |
| SafeWebAuthnSignerFactory   | `0x1d31F259eE307358a26dFb23EB365939E8641195` | `0x655b1f71eedf5aa223c8a7f5fc70f140a6475259a030829bc731642e181e4853` |
| SafeWebAuthnSignerSingleton | `0x4E27b51350e6c2083EE19011120F50DAfEc5CA50` | `0x2f10c1deb6dc4c1756da418188d9a5c46ebb9c63080bc7906512f5e8539b2aff` |

**Two kinds of signer.**

- Key 0: the shared signer (SafeWebAuthnSharedSigner). Its configuration `(x, y, verifiers)` is written by `configure`, through DELEGATECALL, into **the account's own storage** (three words from slot `keccak256(abi.encode(sharedSigner, 0x2e0aed53485dc2290ceb5ce14725558ad3e3a09d38c69042410ad15c2b4ea4e8))`). Read it with `SafeWebAuthnSharedSigner.getConfiguration(address account)` (`0xc44b11f7`), which reads through the account's `getStorageAt`. An account has at most one shared-signer key.
- Keys 1 … n−1: one SafeWebAuthnSignerProxy each, holding its key in immutables. Read it with `proxy.getConfiguration()` (`0x6bd50cef`), which returns `(x, y, verifiers)`.

**Signer factory.** SafeWebAuthnSignerFactory v0.2.1: `createSigner(uint256 x, uint256 y, uint176 verifiers)` deploys the proxy (or returns its address if it exists); `getSigner(x, y, verifiers)` (view) gives the address; `SINGLETON()` returns `0x4E27b51350e6c2083EE19011120F50DAfEc5CA50`.

**Signer address.** `signerProxy(x, y) = CREATE2(SafeWebAuthnSignerFactory, salt = 0x00…00, keccak256(proxyCreationCode ‖ abi.encode(SafeWebAuthnSignerSingleton, x, y, uint256(0x100))))`, that is `getSigner(x, y, 0x100)`. The proxy's creation code is 437 bytes, given whole in `parameters.json` (`account.signerProxyCreationCode`), keccak256 = `0x0d5fd9a924d7d85f619f05d25772216efaf637e818a5ac0dfea06c4373eabbcc`; it is contained in the factory's runtime code at offset `0x675` (solc 0.8.26; not the one in the npm package `@safe-global/safe-passkey` 0.2.0).

**Binding a key to its signer.** Shared signer: the configuration in the account's storage binds the key to the account. Proxy: the proxy's address itself commits to (x, y, verifiers). verifiers is always `0x100`, and a client that reads a key from chain MUST require it: the verifiers word of the configuration it reads is exactly the 32-byte word `0x…0100` — no precompile address in its top 16 bits, the P256VERIFY precompile `0x100` as its verifier — or the key is refused, whatever its (x, y) derive. A signer under any other word verifies with a contract of someone's choosing (A.9, A.13.10).

**EIP-1271 interface.** Both signers implement `isValidSignature(bytes data, bytes signature)` (returns `0x20c13b0b`; the message is `keccak256(data)`) and `isValidSignature(bytes32 message, bytes signature)` (returns `0x1626ba7e`). Safe v1.4.1's `checkSignatures` calls the former, so the challenge a signer verifies is the EIP-712 hash of the SafeOp or SafeMessage. The signature payload is `abi.encode(bytes authenticatorData, string clientDataFields, uint256 r, uint256 s)`.

**P-256 verification.** See A.1: only the P256VERIFY precompile at `0x100`, with the UV bit required.

**Addresses and bytecode hashes.** See the table above. SafeWebAuthnSignerFactory and SafeWebAuthnSignerSingleton are present on every network listed in A.6.

### A.5 Computing the account address

**Deterministic deployment.** CREATE2, performed by SafeProxyFactory in `createProxyWithNonce`.

**Factory address.** `0x4e1DCf7AD4e460CfD30791CCC4F9c8a4f820ec67`.

**Founding order.** Key 0 is the wallet's first key at creation, and keeps its place; the other keys are sorted ascending by `x ‖ y` (32 bytes big-endian each). A repeated key is refused (`setup` would revert with GS203/GS204 while CREATE2 still commits to that initializer: an address nothing can ever deploy). At least 1 key, at most 7. Key 0 is the only degree of freedom: the same keys with another key as key 0 make another account.

**Initialization data.** The setupData of A.3, its `_threshold` the account's m.

**The address commits to m.** `saltNonce` depends on the keys alone, but setupData carries `_threshold`, so the same keys with another m make another account. With m = 1 the address is the one every account had before m-of-n.

**Salt.** `saltNonce = keccak256(x₀ ‖ y₀ ‖ x₁ ‖ y₁ ‖ … ‖ xₙ₋₁ ‖ yₙ₋₁)` in founding order, 32 bytes each. The CREATE2 salt inside the factory = `keccak256(keccak256(setupData) ‖ saltNonce)`.

**Init code.** ERC-4337 `initCode = SafeProxyFactory ‖` the calldata of `createProxyWithNonce(SafeL2, setupData, saltNonce)`; on the v0.7 wire it is split into `factory` and `factoryData`.

**The address formula.**

`proxyCreationCode` is the bytes of A.3 (`parameters.json` → `account.proxyCreationCode`); a client needs no node to compute an address.

```text
proxyInitCodeHash = keccak256(proxyCreationCode ‖ abi.encode(SafeL2))
salt              = keccak256(keccak256(setupData) ‖ saltNonce)
address           = keccak256(0xff ‖ SafeProxyFactory ‖ salt ‖ proxyInitCodeHash)[12:]
```

**When the address is the same across networks.** The address depends only on the factory's address, SafeL2's address, the proxy creation code, and — through setupData — the addresses of MultiSend, SafeModuleSetup, Safe4337Module, SafeWebAuthnSharedSigner and SafeWebAuthnSignerFactory and the signer proxy's creation code. It contains no chain id. So the same founding keys give the same address on every network. For the account to be **usable** on a network, that network also needs those contracts with the same bytecode, the EntryPoint v0.7, and the P256VERIFY precompile at `0x100`.

**Address test vectors.** The `addresses` of `vectors.json`; the private key of test key i is `SHA-256("VELA-ACCOUNT-001 test key i")`.

| Keys                                             | Address                                      |
| ------------------------------------------------ | -------------------------------------------- |
| key 1                                            | `0xFEF608d14C104eCC10E610cFF81759378338292E` |
| keys 1, 2                                        | `0x2a3421e3472F343fBaC0DEe7B87C4f309C81a41F` |
| keys 1, 2, 3 (given as 1, 3, 2: the same result) | `0x0eAfDd9B06F60bee238c3Aeaec02e9838237d92a` |
| keys 1–7                                         | `0xdCa89a2b7F0cA7C23D05407D12e2cC3fc8104c7F` |
| keys 2, 1, 3 (key 2 as key 0: another account)   | `0x55005e8aD941D016211B37233323d2df387Ed286` |
| keys 1, 2, 3 with m = 2 (`mOfN`)                 | `0x3b0e04f0366bA6F2F89A3e6abfdF6e2D36f387d0` |

Each vector carries its saltNonce, setupData, CREATE2 salt, initCode and the addresses of its further owners.

### A.6 Deploying an account

**Supported networks and chain ids.** The client has six networks built in, each with its public testnet. Checked one by one on 14 December 2026 (`scripts/spec/verify-account-001-onchain.mjs`): all 12 below have every account contract of A.3 and A.4, the signer factory included, with Ethereum's bytecode, and the P256VERIFY precompile at `0x100` returns 1 for a valid signature and not 1 for an invalid one.

| Network   | Chain id | Testnet           | Chain id |
| --------- | -------- | ----------------- | -------- |
| Ethereum  | 1        | Sepolia           | 11155111 |
| BNB Chain | 56       | BNB Chain Testnet | 97       |
| Base      | 8453     | Base Sepolia      | 84532    |
| Polygon   | 137      | Polygon Amoy      | 80002    |
| Arbitrum  | 42161    | Arbitrum Sepolia  | 421614   |
| Arc       | 5042     | Arc Testnet       | 5042002  |

Any other EVM network is one the person adds; before adding it the client checks that every contract of A.3 and A.4 and the precompile are there. Gnosis (100) is not a supported network: only the legacy registry on it is read (A.9). Where SafeWebAuthnSignerFactory and SafeWebAuthnSignerSingleton are absent on an added network, a single-key account works fully; a multi-key account can be deployed and has the same address, but the `createSigner` calls in its setup land on an address with no code, the further keys' signer proxies are not deployed, and so **only key 0 can sign**. Anyone can deploy the factory on such a network through Safe's deterministic deployment factory (at the same address), and then call `createSigner` to add the proxies, after which the further keys work.

**Contract addresses.** See A.3 and A.4.

**Initialization parameters.** See A.3.

**Counterfactual accounts.** The address can be computed before deployment, and anything can be sent to it on any network. The account's first UserOperation on a network carries initCode, which deploys and initializes the account before its signature is checked; since the further keys' signer proxies are deployed inside setup, any founding key can sign that first operation.

**The Ethereum record (saving to Ethereum).** The account's first UserOperation on Ethereum (chain 1), whatever it does, deploys the account; from then on Ethereum's state is the record of the account's configuration: `getOwners()`, `getThreshold()`, the shared signer's `getConfiguration(account)`, each proxy's `getConfiguration()`, and the account's `SafeSetup` event (A.10). An account is _recoverable_ only from then on (5.7).

**The rule for every client.** A client MUST NOT submit a UserOperation that carries initCode on any chain other than Ethereum (chain id 1) while the sender has no code on Ethereum. "Has code" is read as the second rule below says; unknown counts as no code. The Vela relay refuses such an operation too, as defence in depth: it reads `eth_getCode(sender)` on chain 1 through its own Ethereum RPC and answers `-32040` when there is no code, `-32041` when it cannot read Ethereum, never admitting on a guess (VELA-RELAY-API-001 §5.4, `ethereum_record::needs_ethereum_record`). A client must not rely on that guard: another relay, or anyone calling `EntryPoint.handleOps` directly, will not refuse.

The Vela client's rules:

- While Ethereum holds no code for the account, it may send only on Ethereum; a send on any other network is refused with the reason (`activation::submit_gate`). Message signatures are not limited (an undeployed account signs through ERC-6492).
- Whether the account is deployed on Ethereum is confirmed by `eth_getCode` from two independent providers (two operators, told apart by registrable domain), by the person's own node when they chose to use it alone, or by the account's own deploying operation read through the client's own RPC, as A.13.9 asks of an agent: the EntryPoint's `UserOperationEvent` for the userOpHash the client submitted, with `success` = 1, and its `AccountDeployed` for that hash and the account, in one transaction (`eth_getTransactionReceipt` of it), and `eth_getCode` at the account hashing to the SafeProxy's runtime code (`account.proxyRuntimeCodeKeccak`). One provider's `eth_getCode` alone is "unknown", a disagreement is "unknown", the events without that code are "unknown", and unknown never counts as deployed (`activation::activation_from_answers`). The relay's receipt is the relay's word and proves nothing: it may tell the client which transaction to read, never what that transaction holds. While the client's own deploying operation is on its way — submitted less than ten minutes ago, and its RPC shows no transaction for it yet — the state is "unknown", never "not deployed", so the client does not offer to send it again; a transaction its RPC shows either proves the deploy or ends the wait at once (failed, or holding another operation), and the ten minutes run from the client's own submit, which no receipt moves (`activation::deployment_pending`).
- On another network, the initCode is built from the account's founding set, read from Ethereum (A.10) — every configuration's verifiers word `0x100` (A.4) — and checked to derive the account's address; if it does not, nothing is sent (`safe_config::record_step`, `user_op::init_code_for_account`). When the keys changed since, the same operation carries the self-calls that bring that network in step (A.10).

**The deployment transaction.** A UserOperation carrying initCode (A.7), submitted through `EntryPoint.handleOps` by a bundler, or by any externally owned account calling `handleOps` directly.

**Verifying a deployment.** The keccak256 of `eth_getCode(account)` is `0xd7d408ebcd99b2b70be43e20253d6d92a8ea8fab29bd3be7f55b10032331fb4c`; storage slot 0 is SafeL2; `getThreshold()` = the account's m (the founding m until a change, A.10); `getModulesPaginated(0x1, 10)` = `[Safe4337Module]`; the fallback handler slot holds Safe4337Module; the guard slot is 0; each owner's key, read as in A.4, derives (A.5) the account's address.

### A.7 Transactions and signatures

**The transaction.** An ERC-4337 v0.7 UserOperation:

| Field                                                        | Value                                                                                                                                                                                                                                                                                                                                     |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sender`                                                     | the account's address                                                                                                                                                                                                                                                                                                                     |
| `nonce`                                                      | `EntryPoint.getNonce(sender, 0)` (key 0)                                                                                                                                                                                                                                                                                                  |
| `factory`, `factoryData`                                     | the two parts of initCode while undeployed; otherwise omitted                                                                                                                                                                                                                                                                             |
| `callData`                                                   | one call: `executeUserOp(to, value, data, 0)` (`0x7bb37428`); several: `executeUserOp(MultiSend, 0, multiSend(packed), 1)`, each sub-transaction a CALL (operation 0). Through the Vela relay always the MultiSend form, even for one call, since the fee is a call of the batch (VELA-RELAY-API-001 §4.1). MultiSendCallOnly is not used |
| `callGasLimit`, `verificationGasLimit`, `preVerificationGas` | from the bundler's estimate (Vela's rule: `user_op::in_band_gas_limits`)                                                                                                                                                                                                                                                                  |
| `maxFeePerGas`, `maxPriorityFeePerGas`                       | 0 through the Vela relay (see gas payment below)                                                                                                                                                                                                                                                                                          |
| paymaster fields                                             | not used                                                                                                                                                                                                                                                                                                                                  |
| `signature`                                                  | see below                                                                                                                                                                                                                                                                                                                                 |

**The hash.** The SafeOp hash that is signed is an EIP-712 hash, domain `EIP712Domain(uint256 chainId,address verifyingContract)` with `verifyingContract` = Safe4337Module, of the type:

```text
SafeOp(address safe,uint256 nonce,bytes initCode,bytes callData,uint128 verificationGasLimit,uint128 callGasLimit,uint256 preVerificationGas,uint128 maxPriorityFeePerGas,uint128 maxFeePerGas,bytes paymasterAndData,uint48 validAfter,uint48 validUntil,address entryPoint)
```

where `initCode` is `factory ‖ factoryData` (empty when there is none), `paymasterAndData` is empty, and `entryPoint` is the EntryPoint v0.7. Vela signs with `validAfter = 0` and `validUntil = now + 1800 seconds` for an account of m = 1; for m > 1, `now + 86,400 seconds` at most (one day, to collect the signatures from several devices or people), shown as the deadline (`safe_keys::validity_window_for`). It never signs an operation that does not expire. The EntryPoint's own userOpHash (used to follow an operation) is v0.7's `getUserOpHash`, which is not the SafeOp hash.

**The WebAuthn challenge.** challenge = the SafeOp hash (32 bytes). A site's message (`personal_sign`, EIP-712) is first wrapped as a SafeMessage by Safe4337Module's `isValidSignature` rule: `keccak256(0x1901 ‖ domainSeparator(chainId, account) ‖ keccak256(abi.encode(keccak256("SafeMessage(bytes message)"), keccak256(abi.encode(bytes32 originalHash)))))`, and the challenge is that hash.

**Signature encoding.**

```text
userOp.signature   = validAfter(6) ‖ validUntil(6) ‖ contractSignatures
contractSignatures = static₁ ‖ … ‖ staticₘ ‖ dynamic₁ ‖ … ‖ dynamicₘ
  staticᵢ  = r(32) ‖ s(32) ‖ v(1)
    r      = the verifier's address, left-padded: SafeWebAuthnSharedSigner for key 0, the key's signer proxy otherwise
    s      = the offset of dynamicᵢ from the start of contractSignatures (65·m for the first)
    v      = 0 (a contract signature)
  dynamicᵢ = dataLength(32) ‖ data
    data   = abi.encode(bytes authenticatorData, string clientDataFields, uint256 r, uint256 s)
  the m parts in ascending order of verifier address, and exactly m of them
```

With m = 1 this is `r ‖ 65 ‖ 00 ‖ dataLength ‖ data`, the encoding of every account before m-of-n. Safe's `checkSignatures` requires the verifiers strictly ascending and each one an owner; Safe4337Module refuses a signature longer than m parts need. validAfter and validUntil are 6 bytes big-endian, and are part of the SafeOp hash. An EIP-1271 message signature is `contractSignatures` without the first 12 bytes; while the account is undeployed on the message's chain it is wrapped per ERC-6492 as `abi.encode(SafeProxyFactory, the createProxyWithNonce calldata, contractSignatures) ‖ 0x6492…6492`, the account's founding initCode — so there it is m founding keys that sign (A.10).

**m signatures.** The threshold on the operation's network decides how many: m different current owners there — or, for an operation that deploys the account, m founding keys, since validation runs against the owners setup just wrote. The SafeOp hash and the WebAuthn challenge do not depend on who signs: each key signs the same challenge, each through its own verifier, and the client puts the m parts together (`safe_keys::signature_progress`, which checks each assertion against its key and the challenge and says which keys are still missing). The estimate's dummy has the same shape: m parts, the verifiers of m keys that can sign there, the shared signer first when it is one, r = s = 1 (`safe_keys::dummy_signature`); the relay adds each further signature's validation (VELA-RELAY-API-001 §3).

**Submission and execution.** The EntryPoint calls `validateUserOp` on the account (through the fallback, Safe4337Module): the module takes the validity window from the signature's first 12 bytes, computes the SafeOp hash and calls `Safe.checkSignatures`; when that passes, the EntryPoint calls `executeUserOp`. An operation outside its window is refused by the EntryPoint (AA22).

**Gas payment.** The account pays from its own balance; Vela sponsors nothing. Through the Vela relay the fee is paid "in band": `maxFeePerGas = maxPriorityFeePerGas = 0`, and the last call of the batch is a plain CALL to the `recipient` of the relay's quote (a native-coin transfer, or `transfer(recipient, amount)` of USDC, USDT, DAI, PYUSD and the like; pathUSD on Tempo, a network a person can add). The fee a client pays is the formula of VELA-RELAY-API-001 §4.2, the one place it is defined (A.13.6 applies it step by step). The Vela client pays at least that, and refuses a relay gas price above three times its own reading of the chain. With m > 1 the operation, its fee included, is built before the m signatures are collected, which can take up to a day: if network fees outrun the fee meanwhile, the relay holds the operation and then rejects it, `rejection_reason` `fee_below_market` (VELA-RELAY-API-001 §4.2, §7); nothing is sent and nothing is paid, and the operation is built and signed again. Without the relay, any externally owned account can call `EntryPoint.handleOps` directly, and then no fee call is needed.

### A.8 Services and communication

**The interface specifications.** Each service a Vela account depends on, or may use, has a fixed interface specification with an identifier of its own, versioned and append-only like this appendix, kept in `docs/spec/` beside the account specification: a plain summary, the normative rules, a machine-readable schema, worked examples with real values, and its security notes. Each implementation, and the clients in this repository, are tested against it on every change.

| Identifier            | Interface                                                                                                                           | Machine-readable                                                            |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| VELA-RELAY-API-001    | Vela Relay's JSON-RPC: the bundler methods, the in-band fee, the Ethereum record guard, errors, REST, transport                     | `docs/spec/VELA-RELAY-API-001/openrpc.json` (OpenRPC)                       |
| SIGNTHIS-PROTOCOL-001 | SignThis protocol v1: requests, the recipe, channels, the answer, versions and identities, the checks a requester applies           | `docs/spec/SIGNTHIS-PROTOCOL-001/request.schema.json`, `answer.schema.json` |
| SIGNTHIS-PROTOCOL-002 | SIGNTHIS-PROTOCOL-001 with one rule changed: a web page signs only for its own host name (spec 114)                                 | `docs/spec/SIGNTHIS-PROTOCOL-002/request.schema.json`, `answer.schema.json` |
| ELUME-API-001         | Elume's HTTP API: inspect, explain, account and points, client credentials by EIP-4361 (optional; the Vela wallet does not call it) | `docs/spec/ELUME-API-001/openapi.json` (OpenAPI)                            |

**Bundler and relay interface** (normative: VELA-RELAY-API-001). The Vela relay (default `https://vela-relay-cf.getvela.app`), JSON-RPC 2.0, `POST {relay}/{chainId}`; the header `x-vela-rpc-url` tells the relay which RPC to read the chain through. The methods the client uses:

| Method                             | Params                    | Answer                                                                                                                                             |
| ---------------------------------- | ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `vela_getInBandGasQuote`           | `[{safeAddress}]`         | one row per fee asset: `asset` (native/erc20), `recipient`, `feeToken`, `balance`, `decimals`, `symbol`, `usdBalance`, `usdPrice`, `minimumAmount` |
| `pimlico_getUserOperationGasPrice` | `[]`                      | each speed tier's `maxFeePerGas`, `maxPriorityFeePerGas`, `networkFeePerGas`, and `inBandFeePerGas` where the relay bills by `settlementGas`       |
| `eth_estimateUserOperationGas`     | `[op, entryPoint]`        | `verificationGasLimit`, `callGasLimit`, `preVerificationGas`, and `settlementGas` where the relay bills by it                                      |
| `eth_sendUserOperation`            | `[op, entryPoint, tier?]` | the userOpHash                                                                                                                                     |
| `eth_getUserOperationReceipt`      | `[userOpHash]`            | the receipt                                                                                                                                        |
| `pimlico_getUserOperationStatus`   | `[userOpHash]`            | where the operation is (`status`), and why it was refused (`rejection_reason`)                                                                     |

These six are `parameters.json` → `services.relayMethods`. REST: `GET /v1/treasury/{chainId}` (whether the relay serves the chain; A.13.6), `GET /v1/account/{chainId}/{safe}`. An op is v0.7's unpacked JSON (numbers in hex), and the relay refuses unknown fields. An operation carrying initCode on a chain other than 1 while the sender has no code on Ethereum is refused (A.6; `-32040`, or `-32041` when Ethereum cannot be read). The signature an estimate carries must have the real signature's length, give or take the headroom VELA-RELAY-API-001 §3 states (the client uses a 37-byte authenticatorData with flags `0x05`, the endpoint's own `clientDataFields`, and dummy r and s; A.13.6).

**RPC interface.** The chain is read through public RPCs (the Vela client's list is built into it, from `scripts/chain-rpcs.json` in its source) or the person's own node: `eth_getCode`, `eth_call` (`getNonce`, `getOwners`, `getConfiguration`, balances), `eth_getLogs` (UserOperationEvent, topic `0x49628fd1471006c1482da88028e9ce4dbb080b815c9b0344d39e5a8e6ec1419f`; AccountDeployed, topic `0xd51a9c61267aa6196961883ecf5ff2da6619c37dac0fa92122513fb32c032d2d`, `parameters.json` → `userOperation.accountDeployedTopic`).

**The protocol that has to be followed: SignThis** (normative: SIGNTHIS-PROTOCOL-001, protocol v1, whose text at its last revision is kept in `docs/spec/SIGNTHIS-PROTOCOL-001/text/`; and, for every page from `0f236eeb…` on, SIGNTHIS-PROTOCOL-002, whose text is `services/signthis/SPEC.md`, `CHANNELS.md` and `DEPLOY.md`, and which changes one rule — a web page signs only for its own host name, so Vela's page at `signthis.getvela.app` refuses a `getvela.app` request before any WebAuthn call — and keeps every message as it was; a requester tells the two apart by the answer's `signer.version`). Every signature the web wallet makes is confirmed in SignThis; a client without a browser of its own, such as an AI agent, hands the person the request as a link or as text to paste (A.13.2). A request says what the challenge is made of (a recipe); the page builds the challenge itself, compares it with `expect`, shows every part, and signs. Vela opens only a verified page: it fetches `<origin>/b/<H>/sign.html` (no cache, no credentials, no redirects) and its SHA-256 must be a pinned version H, by the order and rule of SIGNTHIS-PROTOCOL-001 §4.2. The pinned versions (`parameters.json` → `services.signThisWebVersions`, one list for every web endpoint, Vela's and a person's own alike): `0f236eeb85f3507c5dff25cd312777e00c394f98bcefb49eb483b8c1a5165cc6` (SignThis `3fca791`, SIGNTHIS-PROTOCOL-002, the launch version, the one opened), `624cc5a61d77c893e058363f7b51bd8f0b465396b88aa7fdbfcc82d8dd5e131f` (`25768ce`, protocol 001) and `3226f51ea3223bd6b89af56cb2e9061fdcaa4f302c63467b993b12609bff6895` (`d405c34`, protocol 001); the extension's are the same three (`services.signThisExtensionVersions`). An answer is accepted only when every check of SIGNTHIS-PROTOCOL-001 §4.3 holds — one numbered list, rules 1 to 8, kept there and only there. SignThis's Chrome extension id is `akjipodoldpmankbgdefhiljmfjeemhl`.

**Explanations (optional).** SignThis can hand a request to an explainer, Elume by default, which the person opens on its own page; Elume's HTTP API is ELUME-API-001. The Vela wallet never calls Elume, and nothing in an account depends on it.

**Deploying them yourself.**

- The relay: `services/vela-relay` (Docker: `compose.yaml`, with Redis and Iggy; a Cloudflare Worker version in `services/vela-relay/vela-relay-cf`). It reads each network's RPC from a chain directory (by default `https://ethereum-data.getvela.app`, replaceable with `VELA_RELAY_CHAIN_DIRECTORY_URL`) and native-coin prices from Binance.
- SignThis: `services/signthis/DEPLOY.md`. A page deployed under a domain can sign only for that domain's passkeys.
- The web wallet: `app-web/vela-wallet`. A web wallet deployed on another domain uses that domain's passkeys.
- SignThis's Chrome extension: `services/signthis` (`build-extension.ts`, reproducible; each Vela release attaches the package built from its commit).

**Replacing a service.** Settings → Service endpoints: the relay address can be any deployment; several SignThis endpoints can be added, and each is verified by the rules above before every signature (Vela's own included). An ordinary ERC-4337 bundler does not accept an operation with `maxFeePerGas = 0`, so it cannot stand in for the Vela relay directly; the alternatives are another deployment of the Vela relay, or an externally owned account calling `handleOps` itself.

### A.9 Independent clients and signing

**Finding an account.**

1. An account saved to Ethereum: from its address, read its record on Ethereum (A.10): `getOwners()` and `getThreshold()`; the singleton, guard and fallback-handler slots and `getModulesPaginated` MUST be A.3's; key 0 from the shared signer's `getConfiguration(account)`; each other owner's own `getConfiguration()`. Every verifiers word MUST be exactly `0x100` (A.4); an owner other than the shared signer is a signer proxy when it is `getSigner(x, y, 0x100)` of the key it answers, and otherwise an owner Vela can't sign with. The founding set MUST derive the address given. A Safe not set up as A.3 says, or whose founding set does not make its address, is refused (`vectors.json` → `record`).
2. An account created before December 2026 (its passkeys are legacy, `getvela.app`: the sign-in itself runs in SignThis's extension, A.2): read, read-only, the old key registry WebAuthnP256PublicKeyRegistry `0x94fD1A891EB6c5F340622Baf2F3A0cb70A941EA9` on Gnosis (chain 100), to which nothing is written any more. The ABI used: `hasEntry(bytes publicKey)`; `getGroupsOfKey(bytes publicKey, uint256 offset, uint256 limit, bool newestFirst)` → `(uint256 total, uint256[] unitIds)`; `getUnit(uint256)` → `(string rpId, bytes metadata, bytes groupPublicKey, bytes32 contentHash, uint32 memberCount, uint256 createdAt)`; `getGroupMembers(uint256 unitId, uint256 offset, uint256 limit, bool newestFirst)` → `(uint256 total, uint256[] ids, (bytes publicKey, bytes attestation, bytes credentialId, bytes authenticatorAttachment, bytes transports, uint256 createdAt)[])`. A public key argument is the 65 bytes `04 ‖ x ‖ y`; members are read in founding (ascending) order. The metadata is JSON whose `address` is only a claim: a unit is an account only when its members derive that address.
3. Recovering the public key from one passkey signature: a P-256 signature recovers at most two candidate keys; the address (one key: the candidate that derives it) or the registry tells which is the key.

**Reading an account's state.** `eth_getCode`; `getOwners()`, `getThreshold()` — on each network, which may differ from Ethereum until it is updated (A.10); the `getConfiguration` calls of A.4; `EntryPoint.getNonce(account, 0)`; the balances.

**Keeping and recovering the necessary information.** An account saved to Ethereum needs only its address and one passkey that is one of its current keys; everything else is on chain (the founding set, after a founding key's removal, from `SafeSetup` at the deployment block — keep that block, or the deploying transaction's hash). A multi-key account not yet saved to Ethereum has its key set only in the browser that created it; if that is lost, the only way back is to use every one of the account's passkeys in turn while the client searches "subsets × candidates × key 0 × m" for the set that derives the address (`safe_config::recover_founding_keys`). Keep: the account's address; and for a multi-key account not yet saved to Ethereum, every founding public key, which one is key 0, and m. A passkey's `user.id` carries the wallet's name.

**Building a transaction independently.** Build the initCode, callData, SafeOp hash and signature by A.5 and A.7. `scripts/spec/independent-client.mjs` is an implementation written from this specification alone.

**Trusted signing environments.** SignThis: Vela's deployment, one's own, or SignThis's Chrome extension. Vela has no confirm screen of its own (its Chrome extension, which had one, was retired on 14 December 2026).

**Signing after the domain is gone.** A passkey whose rpId is `getvela.app` or `signthis.getvela.app` can be used in a Chromium-based browser through an extension holding a host permission for that host: SignThis's extension (self-distributed, and buildable from source), with that rpId in its list (A.2). The browser decides whether an extension may use that rpId by its host permission, without contacting the domain (verified for both rpIds with every `getvela.app` name unresolvable, `app-web/vela-wallet/e2e/signthis-extension-rp-id.e2e.ts`). The extension signs what a requester hands it over postMessage; a copy of the web wallet served from any host is such a requester once its rpId is set to `getvela.app` (today the `__VELA_WEBAUTHN_PROXY_RPID__` setting of `app-web/vela-wallet/src/lib/onboarding/core/passkey.ts#relyingPartyId`).

**Submitting a transaction independently.** A self-deployed Vela relay; or any externally owned account holding the native coin, calling `EntryPoint.handleOps([op], beneficiary)` directly.

### A.10 Changing keys, upgrading and migrating an account

**What the contracts provide.** Safe v1.4.1 lets an account call itself in an operation signed by m of its current keys: `addOwnerWithThreshold(owner, m)` (`0x0d582f13`), `removeOwner(prevOwner, owner, m)` (`0xf8dc5dd9`), `swapOwner(prevOwner, oldOwner, newOwner)` (`0xe318b52b`), `changeThreshold(m)` (`0x694e80c3`), and `enableModule`, `disableModule`, `setGuard`, `setFallbackHandler`. A new P-256 key gets its own signer proxy through `createSigner` (A.4); any contract that implements EIP-1271 can be an owner.

**The record: founding set and current set.** Ethereum is the record (A.6). An account's configuration is its **founding set** — the keys and m it was created with — and its **current set** — `getOwners()` (Safe's linked-list order) and `getThreshold()` on chain 1, each owner resolved to its key: the shared signer to key 0, read from the account's storage; a signer proxy to the key its `getConfiguration()` answers under `0x100` and its own address commits to; anything else to an owner Vela can't sign with. The founding set is key 0 and, when every founding proxy is still an owner, the subset of the current proxies' keys and the m that derive the address; otherwise the account's `SafeSetup(address indexed initiator, address[] owners, uint256 threshold, address initializer, address fallbackHandler)` event (topic `0x141df868a6331af528e38c83b7aa03edc19be66e37ae67f9285bf4f8e3c6a1a8`), read with `eth_getLogs` at the block the account was deployed in (its own deploying transaction's block; public RPCs refuse wide block ranges), each founding owner resolved to its key, with its threshold. Either way the founding set MUST derive the address. Nothing read is trusted on its own: the founding set is proved by the address, the current set is chain state (`safe_config::record_step`; `vectors.json` → `record`).

**Ethereum first.** Every change of keys or threshold is made on Ethereum first, and only once Ethereum holds the account (A.6); every other network then follows (below). A change made elsewhere first would make the record lie.

**The changes.** Built from the current set, as CALLs (operation 0, value 0) in the MultiSend batch of A.7, never a DELEGATECALL, and never a write to the shared signer: key 0 stays the founding key in storage for good, owner or not, which keeps the founding set readable.

- Add a key: `createSigner(x, y, 0x100)` on SafeWebAuthnSignerFactory, then `addOwnerWithThreshold(its proxy, m)`. The new owner becomes the first in `getOwners()`.
- Remove a key: `removeOwner(prevOwner, owner, m)`, `prevOwner` the owner before it in `getOwners()` order, the sentinel `0x0000000000000000000000000000000000000001` for the first.
- Replace a key: `createSigner` for the new key, then `swapOwner(prevOwner, old, its proxy)`, in the old one's place.
- Change m: `changeThreshold(m)`.

After the change: 1 ≤ m ≤ n ≤ 7, and at least m owners Vela can sign with; a key that is already one of the account's keys is not added again. The change is signed by m of the current keys (`safe_keys::build_key_change`; `vectors.json` → `keyChange`, with the refusals).

**Every other network follows Ethereum.** The account on each network is independent, and a Safe operation's hash includes the chain id, so there is no one signature for all networks. A network is **in step** when its owners and threshold equal the current set. Otherwise one operation brings it in step: the self-calls that take its owners to the current set — each missing owner added (its proxy created first) in reverse of the target order, with that network's threshold; then each extra owner removed in list order, with the smaller of that threshold and the owners left; then `changeThreshold` if m still differs. On a network where the account is deployed, that operation is signed by m of **that network's** current keys. On a network where it is not, the operation carries the **founding** initCode and the same self-calls from the founding set, and is signed by m **founding** keys (`safe_keys::plan_updates`; `vectors.json` → `networkUpdate`).

**The founding keys where the account is not deployed.** The address commits to the founding setupData: on any network where the account is not yet deployed, anyone can deploy it with the founding initCode, and there the **founding keys and m** take effect — a removed founding key included. So a change that removes or replaces a founding key, or raises m, is not done until every network the account uses is updated: deploy and update each one, Ethereum first. If a founding key leaks, remove it on Ethereum, update every network you mean to use, and do not receive on a network that is not in step.

**Owners of other kinds.** An owner that is not a Vela signer (a future signer contract, a plain address, a signer under another verifiers word) is shown as a key Vela can't sign with, counted in n, never removed without being named, and never blocks the account while m of the keys Vela can sign with remain.

**What stays refused.** Changing modules, the guard, the fallback handler or the singleton; any DELEGATECALL inside a batch; and any owner or threshold self-call a dApp asks for (`app::self_call_guard`). Only the wallet's own Keys screen builds a key change, and its send path checks that the batch is exactly one (`safe_keys::own_key_change`).

**Migrating to another algorithm.** Replacing a P-256 key with another P-256 key is the change above. A new algorithm needs a new signer contract (EIP-1271) and authenticators that support it; it then joins as an owner of another kind next to the current keys, and the old keys are removed. The current signers can use only the P256VERIFY precompile at `0x100`.

**When the Safe contract can be upgraded.** The singleton a proxy points to can be changed only by the account itself, through a DELEGATECALL to a migration contract that the account authorizes; the Vela client does not implement it, and refuses it from a dApp.

**When the address is kept.** Changing owners or m never changes the address: it is the founding set's, on every network.

**One rpId per wallet, and moving legacy passkeys to new ones (spec 114).** A key change keeps the wallet's rpId: a key of another rpId is refused (`mixed_rp_ids`), because a wallet whose keys mixed both kinds would have the weaker kind's guarantees (A.2). A wallet of legacy `getvela.app` passkeys therefore adds and replaces no key; it **moves to new passkeys in one key change on Ethereum** (`KeyChange::MigrateRpId`): for a 1-of-1, `createSigner` for the new key and one `swapOwner`; otherwise, for each new key `createSigner` and `addOwnerWithThreshold(its proxy, m)`, then every legacy owner removed (`removeOwner`, the shared signer included, with the smaller of m and the owners left), then `changeThreshold` if m differs — one MultiSend batch, signed by m legacy keys in SignThis's extension. The batch succeeds or reverts whole, so on chain the account is all-legacy or all-new at every moment; the address does not change. Before it, the client MUST keep the founding set (keys, m and rpId `getvela.app`): after it, Ethereum's owners no longer derive the founding set, and without it no other network can be signed for. Then every other network follows (above), each in one operation: a deployed one signed by its own legacy keys, an undeployed one with the legacy founding initCode, signed by the legacy founding keys (`vectors.json` → `rpIdMigration`; on a fork, `fork_signthis_rp_id.rs` `migrate_rp_id_through_the_core`). Until a network is updated, the legacy founding keys still control the address there — on every network the account is not deployed on, every future network included — and they are the only keys that can deploy it there. So the legacy passkey is kept after the move, never used on the web, and needed to open the address on a network Vela has not updated. A legacy wallet not saved to Ethereum has no record to change: it is saved first (signed by its legacy key, in the extension), or its funds are moved to a new wallet.

### A.11 Verification

**Cryptographic, signer-address, account-address and transaction-signature test vectors.** `docs/spec/VELA-ACCOUNT-001/vectors.json`: seven test keys (their private keys are public: never send anything to their addresses on a real network); accounts of 1, 2, 3 and 7 keys (with complete setupData, saltNonce, CREATE2 salt, initCode and signer proxy addresses); two signer proxy addresses checked against `getSigner` on chain; a complete first UserOperation (the 3-key account `0x0eAfDd9B06F60bee238c3Aeaec02e9838237d92a`, on Ethereum, fee paid in band in ETH) with its SafeOp hash `0x1ddc37b0f5f729b97b7e3e996517e90928e95c5d3822bca8150e042bf20751dc` and EntryPoint userOpHash `0x8d2c584c352d7898cfe67250dda7adb9324534d1f1a7636c0371d8521f07d086`, and one WebAuthn assertion and signature encoding each for key 0 (the shared signer) and a further key (a signer proxy); the normalisation of a high s to low s; a SafeMessage hash; the worked example of A.13 (`walkthrough`: a passkey's creation, the address, the first operation on Ethereum and a later one on Base, a message signature with its ERC-6492 form, and the account record, with every request, answer, fingerprint and encoding, and the deploying transaction found by its events); the record read back from Ethereum (`record`): the 3-key account as deployed, with key 0 under another verifiers word (refused), with a further owner under another verifiers word (an owner Vela can't sign with), and the 2-of-3 account after key changes, its founding set read from `SafeSetup`; the 2-of-3 account of keys 1, 2, 3 (`mOfN`: its address and setupData, its first operation signed by two keys in sorted order, a message signature in EIP-1271 and ERC-6492 form, the estimation dummy); four key changes on Ethereum one after another, add, remove (with its `prevOwner`), replace and m, and five refusals (`keyChange`); the update of other networks after them, Base deployed (self-calls), Polygon not deployed (founding initCode, self-calls, signed by two founding keys, one of them removed on Ethereum), Arbitrum in step (`networkUpdate`); and two real accounts (Ethereum `0x88cCA0EeDbF2C4426110bbFc998F048689266894`, Gnosis `0x509eaA52ff83FCfa74148549EFb397B6B1dAe74a`) with the keys read from chain and the address derived from them.

**Specification and code held to each other (continuous integration).**

- `rust/crates/vela-core/tests/spec_account_001.rs`: every address, version, selector, type string, validity window, rpId and service default in parameters.json must equal what the core uses; vectors.json must be regenerated byte for byte by the core; the signatures in the vectors must verify.
- `app-web/vela-wallet/src/lib/services/spec-account-001.test.ts`: the contract addresses the web wallet uses, the signature it assembles in TypeScript (with the 12-byte validity prefix), the SafeOp and SafeMessage hashes, and the WebAuthn options it asks the browser for (for a self-hosted wallet's own rpId; for `getvela.app` it asks none, and the test checks that) must equal the specification.
- `scripts/spec/independent-client.mjs`: an independent implementation written from this specification alone, which recomputes every vector offline, the worked example of A.13 and the m-of-n, record, key-change and update vectors among them, and checks the relay requests it sends against VELA-RELAY-API-001 (276 items).
- The interface specifications: `scripts/spec/check-interface-specs.mjs` (their examples and schemas), and on both sides of each interface the relay's, SignThis's and Elume's own tests and the web wallet's (`app-web/vela-wallet/src/lib/services/spec-relay-api-001.test.ts`, `app-web/vela-wallet/src/lib/signing/spec-signthis-protocol-001.test.ts`).

**Contract deployment and permissions.** `scripts/spec/verify-account-001-onchain.mjs` (read-only).

**m of n and key changes on chain.** `rust/crates/vela-core/tests/fork_m_of_n.rs`, on forks of Ethereum mainnet (run by hand, `VELA_FORK_RPC`): the `mOfN` operation deploys the 2-of-3 account as it is; one operation signed by two keys adds key 4, removes founding key 2 and raises m to 3; three of the new keys then sign, and the old two-key signature with removed key 2 is refused (AA24); the record read back gives the current set and, from `SafeSetup` at the deployment block, the founding set; on a second fork standing in for a network where the account is not deployed, the update plan's one operation, signed by founding keys 1 and 2, deploys it and brings it in step.

**Signing isolation, new passkeys (4.9; spec 114).** Every passkey created since 15 December 2026 belongs to `signthis.getvela.app`. Verified in Chromium 159 against a local stand-in of the zone with **every zone rule off**, the real wallet build plus an attacker's module, and an authenticator holding a new and a legacy key (`app-web/vela-wallet/e2e/signthis-rp-id-boundary.e2e.ts`): from the wallet's pages — a direct call, on a click, its iframes, its `about:blank` popup, its `blob:` page, a page its service worker serves — and from `getvela.app` and every other host under it, `get` and `create` for `signthis.getvela.app` are refused by the browser before the authenticator is used; SignThis's own page signs. `https://signthis.getvela.app/.well-known/webauthn` (Related Origins) answers 404 in production (15 December 2026) and SignThis's build and deployments serve none; a zone rule that blocks it is written, not applied. No host exists under `signthis.getvela.app` (a host there could use the rpId; the probe now fails on one). The legacy key, in the same test, signs from the wallet's page: only the zone stops that, below. The chain checks neither rpId nor origin, so a new key signs like a legacy one (`fork_signthis_rp_id.rs`, fork of Ethereum). What remains for new passkeys: whoever controls `getvela.app`'s DNS or the Cloudflare account controls `signthis.getvela.app`, and SignThis's deploy there is what signs (its pinned release, checked by hash before every signature, bounds it; a swapped page still signs as that origin). Not yet in production: the wallet build that creates them, and SignThis's SIGNTHIS-PROTOCOL-002 page. Firefox and Safari are not tested; the origin rule is WebAuthn Level 1, applied by every browser.

**Signing isolation, legacy passkeys (4.9; spec 113).** Passkeys of `getvela.app` are signed for only in SignThis's Chrome extension; the Vela client hands their requests to no web page and accepts their answers from the extension's origin only (`signthis::answer`, rule 3), and Vela's SignThis page refuses them from SIGNTHIS-PROTOCOL-002 on (`wrong_rp`, before any WebAuthn call). A person without desktop Chrome 122 or later and the extension cannot use or move a legacy passkey (a phone, Safari, Firefox, a managed Chrome that forbids unpacked extensions). Defence in depth (option B): three rules of the Cloudflare zone `getvela.app`, outside every deploy under it (`infra/cloudflare/getvela-zone-guard.json`): every host but `signthis.getvela.app` answers with a `Permissions-Policy` that denies `publickey-credentials-get` and `publickey-credentials-create`; a service worker script is blocked on those hosts; `getvela.app/.well-known/webauthn` is blocked. Verified against the same local stand-in (`app-web/vela-wallet/e2e/signing-boundary.e2e.ts`): a direct call from the wallet's pages, an iframe, a service worker, a `data:` page, any other host under `getvela.app`, and another site through Related Origins are refused; without the rules the same module gets an assertion that verifies. SignThis, asked by that module, answers `mismatch` for a challenge it did not build, shows the decoded transfer and names the claim that contradicts it, and signs only on a click on its own page; its extension answers `wrong_rp` for an rpId it does not hold. Two cases are not stopped, and are kept as known-hole tests: an `about:blank` window and a `blob:` page of the wallet's own origin — or of any host under `getvela.app` that serves script, SignThis's own included — carry no policy, and get a `getvela.app` assertion that verifies; the person still has to approve a passkey prompt naming `getvela.app`, which no legitimate page asks for any more. The rules are not applied in production; on 15 December 2026 the read-only probe (`scripts/ops/check-signing-boundary.mjs`) found the call allowed on the pages of every host under `getvela.app` except the website. A legacy wallet moves to new passkeys in one key change (A.10); until every network it uses is updated, its legacy founding keys still control the address on the others.

**Known limits and results.** As of 15 December 2026. "Delivered" is used only for what was verified in practice.

| Principle                           | Verdict                                       | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ----------------------------------- | --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 4.1 Cross-chain address consistency | Delivered (verified on chain)                 | Verified: the address formula contains no chain id; on all 12 supported networks (the six built-in networks and their testnets) every account contract, the signer factory included, has Ethereum's bytecode and the P256VERIFY precompile works, so the same founding keys give the same account, with every key able to sign; two real accounts derive their addresses from the keys read on chain. Limit: a network a person adds may lack the signer factory, and there a multi-key account can sign only with key 0 until someone deploys it (A.6).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 4.2 Service independence            | Partly delivered                              | Verified: the relay, SignThis (its page and its Chrome extension) and the web wallet are all in this repository (MIT) and can be deployed by anyone; on 14 December 2026 a locally run relay, on a fork of Ethereum mainnet, put operations on chain. Limits: by default the relay depends on an outside chain directory (ethereum-data, not in this repository, replaceable) and Binance prices, and needs Redis and Iggy; the in-band fee protocol is Vela's own (specified as VELA-RELAY-API-001), so an ordinary bundler cannot stand in. Its wait for each upstream RPC call, once a fixed 1 second, is now configurable (`VELA_RELAY_UPSTREAM_RPC_TIMEOUT_MS`, 5 seconds by default).                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 4.3 Contract standardization        | Delivered                                     | No contract in the account is Vela's; the addresses match Safe's official deployment records; the bytecode hashes of SafeProxyFactory, SafeL2 and MultiSend equal the official published values.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| 4.4 Key isolation                   | Delivered                                     | Every owner of three real accounts (all of m = 1) is a WebAuthn signer, threshold 1, no other owner; the client obtains public keys and signatures only through `navigator.credentials`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 4.5 Domain independence             | Partly delivered                              | Verified: in Chrome (virtual authenticator), SignThis's own extension, built from `services/signthis` at a version the core pins, signs with rpId `getvela.app` for an existing account while every request to `getvela.app` and its subdomains fails as an unresolvable name, and likewise for a new passkey of `signthis.getvela.app` (`signthis-extension-rp-id.e2e.ts`, spec 114); the requester is a copy of the web wallet served from another host with its rpId set to `getvela.app`; the wallet's core accepts the answer, and the assertion verifies under the account's key (`app-web/vela-wallet/e2e/signthis-extension-domain.e2e.ts`, run on every pull request). Not verified: real platform authenticators (iCloud Keychain, Google Password Manager, security keys) on that path; browsers other than Chromium have no such path; setting a wallet copy's rpId is a developer setting, not yet a product path.                                                                                                                                                                                                                                   |
| 4.6 Cryptographic agility           | Delivered for P-256 keys (verified on a fork) | An account's keys can be added, removed and replaced, and m changed, by the account itself, on Ethereum first and then on each other network (A.10); verified on a fork of Ethereum mainnet (A.11). Limits: a new algorithm needs a new signer contract and authenticators that support it (A.10); on a network where the account is not deployed the founding keys stay valid until it is updated.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 4.7 Exclusive control               | Delivered (on chain)                          | Three real accounts (all of m = 1): owners are WebAuthn signers only, threshold 1, the only module is Safe4337Module, no guard, the fallback handler is Safe4337Module, the singleton is SafeL2; the developers have no role in any contract. No real account of m > 1 or with changed keys has been verified on chain yet; for those the evidence is the fork test (A.11). Note: whoever controls the rpId's domain can serve a page that asks passkeys to sign, but a signature still needs the person's confirmation on their authenticator (5.5, 4.9).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 4.8 Client independence             | Delivered (verified)                          | A client written from this specification alone reproduced every vector; on a fork of Ethereum mainnet it deployed and used new 1-key and 2-key accounts (including a further key signing through its signer proxy), both by calling `handleOps` directly and through a locally deployed relay; the UserOperation in the vectors was accepted by the EntryPoint as it is.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 4.9 Informed authorization          | Partly delivered                              | Every signature Vela makes is confirmed in SignThis — its page or its Chrome extension —, verified by its hash; the page builds the challenge itself and tells facts from claims; the wallet has no confirm screen of its own and asks the browser for no Vela passkey. **New passkeys** (`signthis.getvela.app`, every one created since 15 December 2026): the browser itself refuses them to every page but SignThis's host — the wallet's `about:blank` and `blob:` documents included — verified hermetically with no zone rule; delivered for them once the wallet build that creates them and SignThis's SIGNTHIS-PROTOCOL-002 page are deployed, within the trust in that host's deploy and the domain's DNS (above). **Legacy passkeys** (`getvela.app`): signed for only in SignThis's extension; the zone rules that deny them to every other page are verified against a local stand-in, not applied in production; even with them, a compromised page under `getvela.app` can open an `about:blank` or `blob:` page of its own origin and ask a legacy passkey to sign there, bypassing SignThis — the prompt names the domain, not the transaction. |
| Developer Disappearance Test        | Not yet verified as a whole                   | Each part has been verified on its own: the independent client, the self-run relay, signing through SignThis's extension with the domain gone (virtual authenticator). The four conditions have not yet been met in one test, nor with real authenticators. A multi-key account not yet saved to Ethereum depends on local data, or on using every one of its passkeys in turn.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |

**Independent service deployment, client compatibility and Developer Disappearance tests.** See the table above.

### A.12 References

- **Contract source code:** safe-global/safe-smart-account `v1.4.1`; safe-global/safe-modules `4337/v0.3.0` (Safe4337Module, SafeModuleSetup) and `passkey/v0.2.1` (SafeWebAuthnSharedSigner, SafeWebAuthnSignerFactory, SafeWebAuthnSignerSingleton, SafeWebAuthnSignerProxy); eth-infinitism/account-abstraction `v0.7.0` (EntryPoint); address records: safe-global/safe-deployments, safe-global/safe-modules-deployments.
- **Client source code:** `rust/crates/vela-core` (`safe.rs`, `user_op.rs`, `webauthn.rs`, `safe_config.rs`, `registry_chain.rs`, `signthis/`), `app-web/vela-wallet`.
- **Service source code:** `services/vela-relay`, `services/signthis`, `services/elume`.
- **Interface specifications:** VELA-RELAY-API-001 (`docs/spec/VELA-RELAY-API-001/`), SIGNTHIS-PROTOCOL-001 (`docs/spec/SIGNTHIS-PROTOCOL-001/`), ELUME-API-001 (`docs/spec/ELUME-API-001/`).
- **Build and deployment:** `services/vela-relay/README.md`, `services/signthis/DEPLOY.md`, `docs/RELEASING.md`.
- **Security audits:** the audit reports of the Safe contracts and modules are in their repositories; Vela's own code has had no third-party audit.
- **Public test results:** A.11 above; the `spec_account_001` test and the independent client in continuous integration; the agent acceptance harness, `scripts/spec/agent-acceptance`, run locally (a test of A.13, not part of this specification).
- **Pinned external standards:** ERC-4337 (EntryPoint v0.7), EIP-712, EIP-1271, ERC-6492, EIP-1014 (CREATE2), W3C WebAuthn Level 2 (Recommendation, 8 April 2021), RIP-7212 and EIP-7951 (P256VERIFY), SEC 1 v2 (point encoding), RFC 6979 (only to make the test vectors reproducible).
- **Keeping it independently:** with this page, `docs/spec/VELA-ACCOUNT-001/parameters.json`, `vectors.json`, the interface specifications above (with SignThis's `SPEC.md`, `CHANNELS.md` and `DEPLOY.md`) and the versions of the contract sources above saved, this specification can be implemented and verified without Vela's website or repository.

### A.13 Agent walkthrough

_智能体操作流程_

This section is for a program that acts for a person — an AI agent such as ChatGPT or Claude Code, a script, a bot — and for anyone who wants to see the life of a Vela account written out step by step. It adds no rule about the account itself: every value comes from A.1–A.12 and the interface specifications of A.8, and where the wording differs, they govern. What it adds is the order, the exact procedure, what to tell the person at each step, and what an agent must not do. Every value in the worked example (A.13.16) is real and is in `vectors.json` under `walkthrough`, made and checked by the Vela core and recomputed by `scripts/spec/independent-client.mjs`. That example is a legacy account's (rpId `getvela.app`, made on a SIGNTHIS-PROTOCOL-001 page before spec 114); the same steps for a new account, rpId `signthis.getvela.app`, are `vectors.json` → `walkthroughNewRpId` — only the rpId, and so the passkey's outputs and the hashes over them, differ. The key words MUST and MUST NOT are used as in RFC 2119.

**What the agent has, and what it never has.** It has an HTTP client, a JSON-RPC endpoint for each chain it uses (any provider, the person's own best of all), a Vela relay (`https://vela-relay-cf.getvela.app` by default, or one the person runs), and a person who can open a link in the browser where their passkey is and copy text back. It needs no browser of its own. It never has a private key: the passkey stays in the person's authenticator, and the agent only ever sees public keys and signatures.

**The files, for a program.** getvela.app serves this page as Markdown, `https://getvela.app/whitepaper.md` (Chinese: `/zh/whitepaper.md`), and every file it cites at a fixed address, listed with a line each in `https://getvela.app/llms.txt`: `/spec/VELA-ACCOUNT-001/parameters.json` and `vectors.json`; `/spec/VELA-RELAY-API-001/openrpc.json`; `/spec/SIGNTHIS-PROTOCOL-001/request.schema.json`, `answer.schema.json`, `normative.json` and its normative text at its last revision (`SPEC.md`, `CHANNELS.md`, `DEPLOY.md`); `/spec/SIGNTHIS-PROTOCOL-002/` the same files for protocol 002 — SignThis's current normative text (`SPEC.md`, `CHANNELS.md`, `DEPLOY.md`) and the two files it cites (`TOKENS.md`, `EXAMPLES.md`), each with its Chinese translation (the same name ending in .zh.md); `/spec/ELUME-API-001/openapi.json`; and each specification's `README.md`. They are the repository's files, byte for byte. A source file this appendix names in passing (a Rust module, a test) is where the Vela implementation keeps a rule; an agent needs none of them.

**The account record.** For each account the agent keeps, so that it — or the same agent after a restart — can carry on: the address; the rpId; the SignThis endpoint its passkeys were created on (an origin, `signThisEndpoint`); the endpoints the person has chosen to sign on, the one in use first (`signThisEndpoints`); for each passkey its credential id, its public key `04 ‖ x ‖ y`, the name it was created with, and which one is key 0 (A.5 orders the rest); the `saltNonce`; and, once saved, `savedOnEthereum`: the userOpHash of the operation that saved it and the hash of the transaction that carried it — the `transactionHash` of that operation's `UserOperationEvent` as the agent's own RPC returned it (A.13.9 step 3), never the one in the relay's receipt. When the person moves to another endpoint ("use my own SignThis from now on"), the agent checks it (A.13.1), puts its origin first in `signThisEndpoints`, and keeps the others unless the person says to drop them; the rpId and the creation endpoint never change — a passkey belongs to its rpId for good (A.2), so every endpoint listed must be able to serve it. An endpoint used once at the person's request, for one signature, is not added. None of it is secret, and none of it is proof: after a restart the agent derives the address again from the keys (A.5), re-checks "saved" (A.13.9), and checks an endpoint again before each link. The person keeps the address and the endpoint too: once the account is saved to Ethereum, they and one passkey are all any client needs to find it again (A.9). The worked example's record is `vectors.json` → `walkthrough.record` (its transaction was executed on a fork of Ethereum, so its hash is the fork's: `walkthrough.operations[0].confirm`).

#### A.13.1 Choose and check a SignThis endpoint

Every signature is made on a SignThis page that the person opens. The agent chooses which deployment: Vela's own, or one the person runs. Before it gives the person any link, it downloads that deployment's page and checks that its hash is a release this specification pins. So it never sends the person to a page that someone changed, and it does this again before every link.

1. An endpoint is an origin and nothing more: `https://<host>[:port]`, or `http://localhost[:port]` for a deployment on the person's own computer (browsers treat `localhost` as a secure context). Vela's is `https://signthis.getvela.app`. `https://signthis.dev` is SignThis's demonstration and MUST NOT be used for a Vela account.
2. **rpId.** An endpoint serves exactly one rpId: its host name (SIGNTHIS-PROTOCOL-002 §4.1). A new account's rpId is the endpoint's host — `signthis.getvela.app` on Vela's (every new Vela passkey, spec 114); `localhost` for a deployment on the person's computer (a local agent harness); `sign.example.com` for `https://sign.example.com`. Name it in every request: SignThis's extension holds several rpIds and signs a request that names none for the first. The rpId is fixed for good at creation, and the host itself is the narrowest choice: no page outside that host can use the passkey. An existing account can be signed for only on an endpoint whose host is its rpId. A legacy Vela account (rpId `getvela.app`) has no web endpoint at all: its passkey signs only in SignThis's Chrome extension, in the person's own desktop Chrome, which a link cannot open. When there is no endpoint, stop and say so: _"Your passkey belongs to [rpId]. No SignThis page I can give you a link to signs for it."_ For a legacy account: _"This wallet uses an older passkey. It signs only in the SignThis extension for Chrome on a computer. Open Vela there to move it to a new passkey."_
3. **Pinned versions** are the `H` values of `parameters.json` → `services.signThisWebVersions` (A.8): one list for every web endpoint — Vela's, the person's own, anyone's — because every web deployment serves the same release builds. A deployment's own `releases.json` is what it says about itself, not a pin. The first `H` of the list is the **launch version**, the one an agent opens: `0f236eeb85f3507c5dff25cd312777e00c394f98bcefb49eb483b8c1a5165cc6` (SIGNTHIS-PROTOCOL-002). An answer made on any listed version is acceptable (A.13.7). **How `H` is written**: it is the SHA-256 of `sign.html`, 32 bytes. In JSON — `parameters.json`, an answer's `signer.version` — it is `0x` and 64 lowercase hex digits; in a URL path, `/b/<H>/`, and in this text it is the same 64 lowercase digits without `0x`. Compare two `H` as bytes.
4. **Before every link**, fetch `<origin>/b/<H>/sign.html` for the launch version, without a cache, without cookies or other credentials, and without following a redirect. The rule is SIGNTHIS-PROTOCOL-001 §4.2's: only an HTTP 200 whose body's SHA-256 is exactly `H` lets the agent use `<origin>/b/<H>/sign.html`. When that address has no page — a status other than 200, a redirect (any 3xx), an error, no answer — try the next listed version the same way, in the list's order. The first address that answers 200 decides: its body hashes to its `H` and that version is used, or it does not and the endpoint is refused, with no further version tried. When none answers 200, refuse. Never fall back to a page that was not checked. (The paste channel of A.13.2 exists only from the launch version on.)

Tell the person: _"I checked that https://signthis.getvela.app serves SignThis release 0f236eeb, unchanged."_ When the check fails: _"https://… does not serve a SignThis release I can verify (its page hashes to …). I won't send you there."_

#### A.13.2 Give the person a request, take the answer back

SignThis takes the request inside the link itself, after the `#`, so it never reaches the server. The person opens the link, reads what the page shows, confirms, and their passkey signs. The page then shows the answer as text; the person copies it and gives it back to the agent — pasted into the conversation, or however the agent receives text.

1. **The request** is a UTF-8 JSON object (SIGNTHIS-PROTOCOL-001 `request.schema.json`; SPEC §1): `v: 1`; `id`, 16 fresh random bytes written `0x` and 32 lowercase hex digits, new for every request; `method`; `rpId`, the account's (always named); `params`; optionally `claims`, words of the agent's own that the page shows as claims, e.g. `{"requester": "<the agent's name>"}`. Serialize it once and keep those exact bytes: `requestHash` is their SHA-256, and the answer is bound to it.
2. **The link** (the URL channel, CHANNELS §1, without an app tag) is `<origin>/b/<H>/sign.html#r=` followed by the request bytes in base64url (RFC 4648 §5) without padding. It SHOULD stay under 8 KB; every request of this section does. (A longer one adds `&z=1` and carries the bytes compressed with raw DEFLATE.)
3. **What the page shows**, so that the agent can prepare the person: a line that the link names no app and that anyone can make such a link (expected: the page cannot know who wrote it); what is signed, as facts the page computed itself; the agent's `claims` marked as not checked; a fingerprint, shown as `0x` and 8 hex digits (`0xe43b6b41`), which depends on the recipe's top step (SPEC §4): the first 4 bytes of the challenge when it is `eip712`, `eip191`, `keccak256` or `sha256` — every transaction and every message here, whose challenge is a hash — and the first 4 bytes of SHA-256(challenge) when it is `text` or `packed`, as a creation's here is (the page then says the fingerprint is the start of the challenge's SHA-256); for an account's first operation on a network, a box to tick. After the passkey signs, the page may try to open a `signthis://` address, which does nothing on a computer without such an app; the answer is in the box headed "Answer", with a Copy button.
4. **The answer** comes back in one of three forms, each to be turned into the answer's JSON: the JSON itself (what Copy gives after a link); a block between `-----BEGIN SIGNTHIS ANSWER-----` and `-----END SIGNTHIS ANSWER-----` (base64url lines, the paste channel); or an address `signthis://sign-result?r=<base64url>` (the page's button). Any other text is not an answer. An answer is used only after the checks of A.13.7.
5. **When a link cannot be used** (a chat that breaks long links, a browser that refuses them), use the paste channel (CHANNELS §4): the person opens `<origin>/b/<H>/sign.html` with nothing after it, chooses "Or paste a request as text", and pastes the block the agent gives — `-----BEGIN SIGNTHIS REQUEST-----`, the request bytes in base64url in lines of 64 characters, `-----END SIGNTHIS REQUEST-----`; the answer comes back as the `SIGNTHIS ANSWER` block, Copy being the main button. The endpoint is checked first all the same.

Tell the person: _"Open this link in the browser where your passkey is. Check what the page shows: [what the operation does], fingerprint 0x[the 8 hex digits the agent computed by the rule above]. If it matches, confirm and use your passkey, then press Copy under Answer and paste the answer here. If anything differs, choose Do not sign and tell me."_

#### A.13.3 Create the passkey

The account's owner is a passkey. The person creates it on SignThis; the agent receives its public key, never its private key. The challenge of a creation authorizes nothing: it only makes the ceremony unique.

1. The request: `method: "create"`; `params.name`, the name the person will see in their passkey list (Vela keeps it to 27 bytes, A.2); `params.algs: [-7]`; `params.challenge: {"op":"text","text":"vela-create-<unix ms>-<16 random hex digits>"}`; `params.expect`, `0x` and the hex of that text's UTF-8 bytes. When the account already has keys, `params.exclude` lists their credential ids.
2. Give the link and take the answer (A.13.2); accept it (A.13.7, for a creation). The page shows "Create a passkey", the site (the rpId), the name marked "suggested by the requester", a line **"Also signs"** with the challenge text `vela-create-…`, and the fingerprint — the first 4 bytes of the text's SHA-256, with the note "The fingerprint is the start of this challenge's SHA-256." Tell the person before they open it: _"The page will show "Create a passkey" for [rpId], the name [name], "Also signs vela-create-…" — a one-time text that makes this creation unique and authorizes nothing — and fingerprint 0x[8 hex digits]."_
3. **The key** is read from the attestation, never taken on the page's word (A.1). `attestationObject` is CBOR, a map of `fmt`, `attStmt` and `authData`. `authData` is `rpIdHash(32) ‖ flags(1) ‖ signCount(4) ‖ AAGUID(16) ‖ credentialIdLength(2, big-endian) ‖ credentialId ‖ COSE_Key`; its flags MUST include UV (`0x04`) and AT (`0x40`); `credentialId` MUST equal `result.credential.id`; the COSE_Key MUST be `{1: 2, 3: -7, -1: 1, -2: x, -3: y}` with x and y 32 bytes each, a point on P-256. `result.credential.publicKey` (SubjectPublicKeyInfo) MUST then be `0x3059301306072a8648ce3d020106082a8648ce3d030107034200` followed by `04 ‖ x ‖ y`; when it is not, refuse. The attestation statement is not read: a Vela account trusts no attestation.
4. Record the credential id, the key, the rpId and the endpoint (`signThisEndpoint`, and the first of `signThisEndpoints`).

Tell the person: _"Your passkey is created. I have its public key only; the private key never leaves your authenticator."_

#### A.13.4 Compute the address

The address follows from the public keys alone, before anything is on chain, and it is the same on every network.

With one key, it is key 0, and the address is A.5's formula over A.3's setupData, with `saltNonce = keccak256(x ‖ y)`. With several keys (up to 7, each created as in A.13.3), key 0 is the first and the others follow A.5's founding order, and the person chooses m, the signatures every operation will need — 1 unless they ask for more (A.13.12). The address commits to m too. Check the implementation against `vectors.json` (`addresses`) before using it: key 1 alone gives `0xFEF608d14C104eCC10E610cFF81759378338292E`.

Tell the person, in substance, until the account is saved: _"Your Vela address is 0x…, the same on every network. It is not recoverable yet: until its first transaction on Ethereum mainnet is confirmed, its setup is recorded nowhere but here. Keep this address, and which SignThis you used. Until it is saved, receive on Ethereum only."_

#### A.13.5 Funds and the chain

The account pays its own fees, out of what it holds on the network where it sends. Its first transaction must be on Ethereum, so it first needs ETH, or a stablecoin the relay accepts, on Ethereum.

- **Reads**, through the agent's own JSON-RPC endpoint for the chain: `eth_getCode(address)` (`0x`: not deployed there); the nonce, `eth_call` to the EntryPoint with `0x35567e1a ‖ address (32 bytes) ‖ 0 (32 bytes)` (`getNonce(address, 0)`); balances, `eth_getBalance` and ERC-20 `balanceOf` (`0x70a08231`).
- **The quote**, `vela_getInBandGasQuote [{"safeAddress": address}]` (`POST {relay}/{chainId}`, VELA-RELAY-API-001 §4.3): one row per asset the relay accepts its fee in on that chain, with the account's balance of each and the `recipient` the fee is paid to. The assets are exactly those rows — the chain's coin always, and the stablecoins this relay accepts on this chain — so they differ by chain and by relay: the agent offers the person only the rows it received, never a list of its own.
- **Pricing before the account is funded** (VELA-RELAY-API-001 §4.5). The relay simulates with the account's coin balance set high, so an amount of the coin never makes an estimate fail; an amount of a token the account does not hold yet does (`-32500`, "transfer amount exceeds balance"). So, until the account holds what the operation moves, estimate and price (A.13.6, steps 5–9) a draft whose every token amount is 0 — `transfer(to, 0)` for each token the person sends, and `transfer(address, 0)` as the placeholder fee leg when the fee is paid in a token (EIP-20 transfers of 0 succeed). Once it holds them, the amounts are the real ones and a token placeholder is `transfer(address, 1)`. A placeholder in the coin is `value` 1 either way, since the relay holds the coin balance high.
- **Which asset pays the fee**: one of the quote's rows, as the person chooses; the agent names the rows' symbols and asks. When the person leaves it to the agent, it picks as the Vela client does (`fee_policy::auto_pick`): among the rows whose balance covers the fee plus what the operation sends of that asset, one the operation does not send, then a stablecoin before the coin, then the larger `usdBalance`, then the relay's row order. An operation that sends nothing — the save to Ethereum, whose only call is the fee — sends no row's asset, so among the rows that cover the fee a stablecoin comes before ETH, then the larger `usdBalance`. When no row covers the fee — before the account is funded, always — the asset is the one the person chooses to send, and when they leave that to the agent too, it is the chain's coin (ETH on Ethereum): the Vela client then keeps the asset the operation was priced in, which is the coin unless the person chose another (`fee_policy::when_no_coin_pays`). So for a save nobody chose an asset for, the agent prices the fee in ETH and asks for ETH.
- **What to ask for**, asset by asset (VELA-RELAY-API-001 §4.5), with F the fee so priced in the asset of the row the person will pay it in. Twice the fee, because the gas price can rise before the person signs, and because the real operation costs more than the zero-amount draft: a token transfer writes balances the draft leaves untouched (about 25,000 gas each). What the fee does not use stays in the account.
  1. the fee's asset: `2 × F`, rounded **up** to two significant digits (0.000157526993257608 ETH → 0.00016 ETH; 0.139686 USDC → 0.14 USDC);
  2. each asset the operation sends: the amount sent, exactly, never rounded;
  3. where the fee's asset is also an asset sent, the two add up (sending 25 USDC with the fee in USDC: 25 + 0.14 = 25.14 USDC); otherwise they are two asks (25 USDC, and 0.00016 ETH);
  4. from each, subtract what the account already holds of that asset (the reads above, or the quote's `balance`); ask only for what is missing, and for nothing when nothing is.
- **Once funded**, read the balances, then estimate and price again with the real amounts, and build only from that (A.13.6). When the account then holds less than the fee plus what it sends, ask for the difference, by the same rule.

Tell the person: _"To save your account to Ethereum, send [2 × F, rounded up] [the fee's asset: ETH, or a stablecoin the relay listed] to 0x… on Ethereum mainnet[, and [amount] [asset] for what you are sending]. The first transaction pays its own fee from it. I've asked for twice the fee I priced, because the price can move before you sign; what isn't used stays in your account."_

#### A.13.6 Build the transaction

A transaction is an ERC-4337 UserOperation. It pays the relay inside itself: the last call of its batch is the fee. So the agent asks the relay for gas figures first, prices the fee, and then builds the operation it will have signed. For an operation on chain `C`:

0. **Does the relay serve `C`?** `GET {relay}/v1/treasury/{C}` (VELA-RELAY-API-001 §2, §6), for each operation, before the person is asked to sign — as the Vela client does before its confirm screen. HTTP 200 with `bootstrapNeeded: false`: go on. 200 with `bootstrapNeeded: true`: the relay's own balance on `C` is below its floor, and it cannot send there now; stop, and tell the person: _"Vela's relay can't send on [network] right now (its own balance there is too low). Nothing was signed or sent. We can try again later, or use another relay."_ Do not ask the person to send the relay money: a contribution to a relay's own balance is not a fee and is not refunded (the Vela client offers it only as a separate, explicit choice). HTTP 404 (`reason` `not_listed` or `no_rpc`): this relay does not serve `C`; stop and say so. Any other answer (503, a timeout, no answer): the relay could not say; go on — the estimate and the submission will tell (A.13.14).
1. **Deployed?** `eth_getCode(address)` on `C`. When there is no code and `C` is not 1, apply A.13.10 first; when its check fails, stop.
2. **initCode**, only when the account has no code on `C`: `factory` = SafeProxyFactory, `factoryData` = `createProxyWithNonce(SafeL2, setupData, saltNonce)` (A.5). On `C` = 1 from the founding keys; on any other chain from the keys read on Ethereum (A.13.10).
3. **nonce**: `getNonce(address, 0)` on `C`.
4. **The calls**: what the person asked for, each a CALL (operation 0) — a coin transfer (`to`, `value`, empty data) or a contract call such as an ERC-20 `transfer(to, amount)` (`0xa9059cbb`), `amount` in the token's smallest unit. A first operation on Ethereum may carry no call of its own; it still deploys the account. **Which contract is a token**: `parameters.json` → `tokens.list`, the stablecoins the Vela client names by itself (chain id → symbol → contract → decimals; generated from the Vela core's token registry and checked against it) — USDC on Base is `0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913`, 6 decimals. A token outside that table is the one whose contract the person gives, its `decimals()` read on chain; never one guessed from a symbol. SignThis's `TOKENS.md` is the signing page's own display table — what the page names on screen — not a list to choose contracts from. A fee is paid only in the `feeToken` of a quote row (A.13.5).
5. **The draft for the estimate**: the calls, then a placeholder fee leg to the account itself in the fee's asset — amount 1, or 0 while the account does not yet hold what the operation moves (A.13.5): the coin, `value` 1 to the address (always 1); a token, `transfer(address, 1)`, or `transfer(address, 0)` until then. `callData` = `executeUserOp(MultiSend, 0, multiSend(packed), 1)`, every entry operation 0 — through the Vela relay always this form, even for a single call (VELA-RELAY-API-001 §4.1). Limits: `verificationGasLimit` 2,000,000 when the account has no code on `C`, else 300,000; `callGasLimit` 200,000; `preVerificationGas` 100,000; `maxFeePerGas` = `maxPriorityFeePerGas` = 0. `signature`: one of the real one's length that verifies nothing — `validAfter(6) = 0 ‖ validUntil(6) = 0 ‖` A.7's contract signature whose verifier, for m = 1, is SafeWebAuthnSharedSigner (key 0's) whichever key will sign, as the Vela client does (for m > 1, m parts: A.13.12) — the verifier is one 32-byte word, so the length is the same for every key, and the shared signer's check, which reads the key from the account's storage, costs at least as much as a signer proxy's, which holds it in its code; so the estimate covers any key the person picks (A.13.7) —, `authenticatorData` = `SHA-256(rpId) ‖ 05 ‖ 00000000`, `clientDataFields` = `"origin":"<endpoint origin>","crossOrigin":false`, r = s = 1. Use exactly this dummy. The real `clientDataFields` may be longer — Chromium sometimes adds `,"other_keys_can_be_added_here":"…"`, 109 bytes — and the relay's figures carry the headroom for up to 256 bytes more than the dummy (VELA-RELAY-API-001 §3), so the agent adds nothing to them. When a signature comes back more than 256 bytes longer than the dummy, do not submit it: estimate again with a dummy of that length, build, and ask again.
6. **Estimate**: `eth_estimateUserOperationGas [draft, EntryPoint]` → `verificationGasLimit`, `callGasLimit`, `preVerificationGas`, and `settlementGas` where the relay bills by it.
7. **Gas price**: `pimlico_getUserOperationGasPrice []` → per tier `maxFeePerGas`, `networkFeePerGas`, and `inBandFeePerGas` where the relay bills by `settlementGas`. Use the `standard` tier and name it when submitting. Read the chain's own `eth_gasPrice` through the agent's own RPC (the _own gas price_ of VELA-RELAY-API-001 §4.2); refuse a `networkFeePerGas` above three times it.
8. **The limits signed** (Vela's rule, `user_op::in_band_gas_limits`): the relay's three figures as returned, except, when the account has no code on `C`, `callGasLimit` at least 100,000, and, when moreover the relay published no `settlementGas`, `verificationGasLimit` at least 2,000,000.
9. **The fee**: the formula of VELA-RELAY-API-001 §4.2 — the one place it is defined — for the tier `standard`, over the figures of steps 6 and 7 and the limits of step 8, in the asset of one row of the quote. The account MUST hold the fee and what it sends.
   **Without `settlementGas`.** On Base, Arbitrum, Arc and every chain the relay has not measured, the relay publishes neither `settlementGas` nor `inBandFeePerGas`: those chains charge for gas in a way a simulation does not measure (the OP Stack's separate L1 data fee, Arbitrum's L1 cost inside its gas units), so the relay bills the gas limit of the transaction it sends, not the gas used (VELA-RELAY-API-001 §4.2). The formula then prices three times the signed limits, an undeployed account's 2,000,000 verification floor included. On Base mainnet that is cents — 0.069843 USDC in the worked example — but it scales with the gas price: on a test fork whose gas price is far above Base's own, it is far more. Tell the person the fee in the asset and in US dollars before they sign; it is paid whole, whatever the operation uses. When the agent knows it runs on such a fork (its environment says so), it says why the figure is high: _"The fee is [F] [asset] (about $[D]), paid in full. It is this high only because this is a test fork whose gas price ([gas price] gwei) is far above [network]'s own; on [network] the same operation costs far less."_
   **The fee in US dollars** is F in the row's units times that row's `usdPrice` (F ÷ 10^decimals × `usdPrice`): the relay's price, Binance's for the coin and `"1"` for a stablecoin (VELA-RELAY-API-001 §4.3), so the agent says whose it is. In the coin: _"0.000079 ETH, about $0.11 at the relay's ETH price ($1,450.59)"_. In a stablecoin, F is already dollars at that row's `usdPrice` of 1; the relay's ETH price only converted the network cost into it, and the agent says so: _"0.069843 USDC (about $0.07; the network cost converted at the relay's ETH price, $1,450.59)"_. An agent MAY check the coin's price against Chainlink's ETH / USD feed on Ethereum, the source of every price the Vela client shows (`0x5f4eC3Df9cbd43714FE2740f5E3616155c5b8419`, `latestRoundData()` `0xfeaf968c`: the answer is the second word, 8 decimals; an answer whose `updatedAt`, the fourth word, is more than 90 minutes old is no price). When the two differ by more than 2 %, it tells the person both. The fee itself is the formula's, whatever the dollar figure.
10. **The operation**: the calls, then the fee leg to the quote's `recipient` (the coin: `value` = fee; a token: `transfer(recipient, fee)` on the row's `feeToken`), last; `callData` as in step 5; the limits of step 8; both fees 0; `validAfter` = 0 and `validUntil` = now + 1800 seconds — never 0, never later (for m > 1, at most now + 86,400 seconds: A.13.12). **now** is the agent's clock, Unix seconds (UTC, rounded down), when it builds the operation: the Vela core takes the device's clock too, not a block's timestamp (`user_op::validity_window`). The EntryPoint compares `validUntil` with the timestamp of the block that includes the operation, so a clock that runs behind shortens the window by as much and one that runs ahead lengthens it: keep it synchronized (NTP).
11. **The SafeOp hash** (A.7): EIP-712, domain `{chainId: C, verifyingContract: Safe4337Module}`, type `SafeOp`, `initCode` = `factory ‖ factoryData` or empty, `paymasterAndData` empty, `entryPoint` the EntryPoint v0.7.

**Freshness** (VELA-RELAY-API-001 §4.2, the one rule): for each operation, read the gas price, the estimate, the quote and the own gas price anew, immediately before building the request the person will sign, and build it only from readings younger than the chain's re-quote interval — **12 seconds on Ethereum and its testnets (chain ids 1, 11155111, 17000, 560048), 6 seconds on every other chain**, whatever its block time (the Vela core's `fee_policy::requote_interval_ms`). **Which readings count**: those the fee and the operation's amounts are built from — the relay's gas price (step 7), its estimate (step 6), its quote with its balances and `recipient`, the own gas price, and the balances the agent reads itself (A.13.5). The endpoint check of A.13.1 is not one of them (it is made again before every link anyway), nor are `eth_getCode`, the nonce or the keys read on Ethereum. **When a reading's age starts**: when its answer arrives, by the agent's clock, each reading on its own; the request is built when its bytes are serialized (A.13.2), and every counted reading must then be younger than the interval. Readings that are older by then — the person was still deciding, a retry waited — are read and priced again first. Once the person signs, the fee is fixed; the relay carries it through the tier's headroom while the operation waits, and when the market outruns it the relay ends the operation `fee_below_market` (A.13.14): quote, build and ask again. An operation whose `validUntil` passes before it is submitted is refused by the EntryPoint (AA22): build it again and ask again.

**The header `x-vela-rpc-url`** (A.8; VELA-RELAY-API-001 §2) names an RPC of chain `C` that the relay reads `C` through first — for the quote, the gas price, the estimate — and never uses for what it sends, nor for its Ethereum record guard. The Vela client sends its own RPC there on each relay call. An agent MAY send its own, and need not: it changes where the relay reads, not what the agent checks (step 7 still bounds the relay's price by the agent's own `eth_gasPrice`). It helps when the relay cannot read `C` by itself (a network the person added). A relay uses only an `https` URL on a public host unless its operator opted in; it ignores any other, and falls back to its own RPCs when that one fails. The URL may carry an API key, which the relay then sees: tell the person before sending one.

#### A.13.7 Have it signed, and accept the answer

The person signs the SafeOp hash with their passkey on SignThis. The page does not take the hash on trust: it rebuilds it from the operation's fields and shows what they do. The agent, in turn, does not take the answer on trust.

**The request**: `method: "get"`; `params.challenge`, the SafeOp as EIP-712 data with every value written out — `{"op": "eip712", "domain": {"chainId": C, "verifyingContract": "<Safe4337Module>"}, "types": {"SafeOp": [the 13 fields of A.7's type string, in order]}, "primaryType": "SafeOp", "message": {…}}`, addresses and bytes as lowercase `0x` hex, integers as decimal strings, `chainId` a JSON number (SPEC §3.1); `params.expect`, the SafeOp hash; `params.credentials`, `[{"id": "<credential id>"}]` — the account's key the person will sign with, or, when the account has several and the person may use any of them, every one (the authenticator then offers those it holds). The page builds the hash itself; if it differs from `expect`, it answers `mismatch` and signs nothing. The SafeOp hash does not depend on which key signs; the verifier does (A.13.8), and the agent learns it from the answer (rule 8 below).

**What the person sees**: for an account's first operation on a network, "Create an account" first, with its owners and the passkey's x and y, and a box to tick; then each call (for instance "Send tokens 25 USDC" and the fee as a send to the relay's recipient), the account, the network, "Valid until" and the fingerprint, the first 4 bytes of the SafeOp hash (an `eip712` challenge, A.13.2). The page also shows **"Max network fee 0 ETH · 0 wei"** (in the network's coin): that is what the EntryPoint may charge the account, `(verificationGasLimit + callGasLimit + preVerificationGas) × maxFeePerGas`, and through the Vela relay `maxFeePerGas` is 0. The fee is the batch's last call, the send to the relay's recipient. Tell the person what to expect before they open the link, this line included: _"The page will show 'Max network fee 0 ETH': the network fee is paid inside the transaction, as the send of [F] [asset] to [recipient, shortened] you'll see in the list."_

**Accepting the answer.** Every check of SIGNTHIS-PROTOCOL-001 §4.3, rules 1 to 8 — the one numbered list, kept there and nowhere else — MUST hold, for a creation and for every signature alike. When any one fails, discard the answer, never use it, and tell the person which rule failed, by its number there: _"The answer failed SIGNTHIS-PROTOCOL-001 §4.3 rule 5 (it was made on another origin than the page I gave you). I won't use it."_ What each rule means for an agent working from the answer's text:

- rule 1: `requestHash` is the SHA-256 of the exact bytes the request was sent as, the bytes the agent kept (A.13.2);
- rule 2: an `error` answer is a refusal (A.13.14);
- rule 3: the web list of A.13.1 for an endpoint's origin;
- rule 4: `clientDataJSON` is hex of UTF-8 text; its `challenge` is compared with the base64url, without padding, of the challenge the agent computed itself — never with `result.challenge`;
- rule 5: the origin of the endpoint the link was on, character for character;
- rule 6: for a creation, the attestation's `authData`;
- rule 7: ECDSA P-256 over `SHA-256(authenticatorData ‖ SHA-256(clientDataJSON))`, the DER `signature` as returned, under the key of rule 8's credential; a creation's key is read and checked as A.13.3 says;
- rule 8: `assertion.credentialId` is the credential id of one of the account's keys in the account record, one the request listed; that key is the one rule 7 verifies under and whose verifier A.13.8 encodes.

#### A.13.8 Encode the signature

This is A.7, written as steps. Parse the DER `signature` strictly into r and s; when s > n/2 replace it with n − s. `clientDataFields` is the text of `clientDataJSON` after `{"type":"webauthn.get","challenge":"<challenge>",` up to and without the final `}` (refuse a clientDataJSON not of that form). `data = abi.encode(bytes authenticatorData, string clientDataFields, uint256 r, uint256 s)`. The contract signature is `verifier (32 bytes, left-padded) ‖ 65 (32 bytes) ‖ 00 ‖ length of data (32 bytes) ‖ data`, the verifier being SafeWebAuthnSharedSigner for key 0 and the key's signer proxy for any other. `userOp.signature = validAfter (6 bytes) ‖ validUntil (6 bytes) ‖ contract signature`, with the operation's own window. With m > 1, the m parts are put together as A.13.12 says.

#### A.13.9 Submit and follow

The relay queues the operation and later sends it in a transaction of its own; it answers at once with the operation's hash. Only the chain says whether it happened.

1. `eth_sendUserOperation [op, EntryPoint, "standard"]` → the userOpHash. Compute it too, and follow the one computed: EntryPoint v0.7's `getUserOpHash`, `keccak256(abi.encode(keccak256(abi.encode(sender, nonce, keccak256(initCode), keccak256(callData), accountGasLimits, preVerificationGas, gasFees, keccak256(paymasterAndData))), EntryPoint, chainId))`, where `initCode` = `factory ‖ factoryData` or empty, `accountGasLimits` = `verificationGasLimit (16 bytes) ‖ callGasLimit (16 bytes)`, `gasFees` = `maxPriorityFeePerGas (16 bytes) ‖ maxFeePerGas (16 bytes)`, `paymasterAndData` empty. The worked example's userOpHashes (A.13.16) check an implementation.
2. Every few seconds, `eth_getUserOperationReceipt [userOpHash]`: `null` while pending; then a receipt with `success` and `receipt.transactionHash`, `receipt.blockNumber`. `pimlico_getUserOperationStatus [userOpHash]` says where it is (`not_found`, `queued`, `not_submitted`, `submitted`, `included`, `rejected`, `failed`) and why a refusal happened (`rejection_reason`, VELA-RELAY-API-001 §7). The relay knows an operation for one hour; after that, the chain (step 3) is the only answer.
3. Confirm on chain, through the agent's own endpoint: `eth_getLogs` for the EntryPoint with the topics `UserOperationEvent` (`0x49628fd1471006c1482da88028e9ce4dbb080b815c9b0344d39e5a8e6ec1419f`) and the userOpHash, at the receipt's block; the event's `success` (the second word of its data) MUST be 1. A deploying operation also emits `AccountDeployed` (topic `0xd51a9c61267aa6196961883ecf5ff2da6619c37dac0fa92122513fb32c032d2d`, then the userOpHash and the account; its data is the factory, SafeProxyFactory, and the paymaster, 0); one filter finds both, `topics: [[AccountDeployed, UserOperationEvent], userOpHash, account]`. The transaction is the logs' own `transactionHash`, the same in both — the hash the agent reports and the record keeps, never `receipt.transactionHash` from the relay.
4. Tell the person what happened only then.

**Saved.** An account is saved to Ethereum — recoverable (5.7) — when, and only when, the agent itself reads on Ethereum (chain 1), through its own RPC, that the account has the SafeProxy's code — `eth_getCode(address, "latest")` returns bytes whose keccak256 is `0xd7d408ebcd99b2b70be43e20253d6d92a8ea8fab29bd3be7f55b10032331fb4c` (`parameters.json` → `account.proxyRuntimeCodeKeccak`; A.6) — and that reading stands on one of these three (A.6's rule, the Vela client's):

1. a second, independent provider — another operator, told apart by registrable domain, not another address of the same one — reads the same code;
2. the agent's Ethereum RPC is the person's own node, which they chose to rely on alone;
3. the account's own deploying operation, read through the agent's RPC on chain 1: its `UserOperationEvent` with `success` = 1 and the EntryPoint's `AccountDeployed` for that userOpHash and this account (step 3), both in the transaction the record keeps as `savedOnEthereum.transactionHash` (`eth_getTransactionReceipt` of that hash gives its logs again after a restart).

Why the third stands with one provider, when A.6 says one provider's word alone is unknown: that rule is about a bare reading — an `eth_getCode` answer from one endpoint is as easily a lagging node's or a misconfigured endpoint's as the chain's. The third is not a bare reading. The agent predicted those two events to the byte before it asked — the userOpHash it computed itself from what the person signed, its account, `success` = 1, `AccountDeployed` from the EntryPoint — and they come in one transaction that agrees with the code it read. An endpoint that is merely behind or wrong cannot produce them; only one that forges them on purpose could. The Vela client takes the same view of its own deploying operation (A.6).

With one provider's RPC and none of these, "saved" is **unknown**, and so is a disagreement (one provider reads code, another none); unknown is never saved. Then say _"I can't confirm yet that your account is saved to Ethereum: my one Ethereum provider says so, and I need a second source."_, and get one (another provider, or the person's node) before calling the account saved or building anything on another network. The relay's receipt and status are the relay's word and prove nothing; nor does an event on any other chain. After a restart the agent reads the code again (the record's `checkSaved`) and stands it on one of the three, the third from the record's `savedOnEthereum`. Once it is saved, tell the person: _"Your account is saved to Ethereum (transaction 0x…). It is now recoverable: with its address and your passkey, any client written from this specification can find it again. You can now use it on other networks."_

#### A.13.10 Later transactions, on any network

The account's configuration is now on Ethereum, and every other network reads it from there, not from the agent's memory. A first operation on another network deploys the account there with the same keys, so it has the same address.

1. **The rule** (A.6): while the account has no code on Ethereum, an operation that carries initCode MUST NOT be submitted on any other chain — not through any relay, not by anyone. Confirm the code on Ethereum as A.13.9 says; when Ethereum reads no code, refuse: _"Your account is not saved to Ethereum yet. Its first transaction has to be on Ethereum mainnet."_; when the reading is unknown (A.13.9), refuse too, saying that it could not be confirmed. Vela's relay refuses such an operation too (`-32040`), but the agent MUST NOT rely on that.
2. **Read the record on Ethereum** (A.10): `getOwners()` (`0xa0e67e2b`) and `getThreshold()` (`0xe75235b8`) on the account; `getStorageAt(slot, 1)` (`0x5624b25b`) of slot 0 (SafeL2), the guard slot (0) and the fallback-handler slot (Safe4337Module), and `getModulesPaginated(0x…01, 10)` (`0xcc2f8452`, `[Safe4337Module]`); `getConfiguration(account)` (`0xc44b11f7`) on SafeWebAuthnSharedSigner, key 0; every other owner's own `getConfiguration()` (`0x6bd50cef`). Each answers `(x, y, verifiers)`, and **verifiers MUST be exactly `0x100`** — the word `0x…0100` (A.4): a key under any other word is verified by a contract of someone's choosing, and is not a Vela key even when its (x, y) derive the address. An owner other than the shared signer is a key the agent can sign with only when it is `getSigner(x, y, 0x100)` of the key it answers; any other owner is counted, never signed with. The founding set — key 0 and a subset of the current proxies' keys with some m, or else the `SafeSetup` at the block of the deploying transaction the record keeps (`savedOnEthereum`) — MUST derive the account's address (A.5). When the setup is not A.3's, or the founding set does not derive the address, refuse: _"The keys on Ethereum do not give this address; I won't build anything for it."_ (`vectors.json` → `record`; the Vela core's `safe_config::record_step`.)
3. Build from the founding set (A.13.6, with the nonce on `C`), have it signed, submit and follow. Once the account has code on `C`, its operations there carry no initCode. When the current set is not the founding set, a first operation on `C` deploys the founding set and brings `C` in step in one go (A.13.13); on a network where the account is deployed, read its own owners and threshold, and sign with m of them.

#### A.13.11 Sign a message

A site, or the person, may ask the account to sign a message: `personal_sign` of a text or of bytes, or EIP-712 typed data. A Vela account signs a message as a Safe does (EIP-1271): the passkey signs the account's `SafeMessage` over the message's own hash, under one chain's domain (A.7).

1. **The chain `C`**: the chain the signature will be checked on — the one the site names, or the typed data's `domain.chainId`. When nothing names one, use Ethereum (1), where the account's record is. The signature holds on `C` only: its domain carries `C`.
2. **The message's hash** (`originalHash`): for `personal_sign`, EIP-191, `keccak256("\x19Ethereum Signed Message:\n" ‖ the byte length in decimal ‖ the bytes)`, the bytes being the message's own when it is written as `0x` hex and its UTF-8 otherwise; for typed data, its EIP-712 hash.
3. **The challenge**: A.7's SafeMessage hash of `originalHash`, domain `{chainId: C, verifyingContract: the account}`.
4. **The request**: `method: "get"`; `params.challenge`, the recipe that builds the challenge from the message itself, so that the page shows the message (SPEC §3.1, whose example this is): `{"op": "eip712", "domain": {"chainId": C, "verifyingContract": "<the account, lowercase>"}, "types": {"SafeMessage": [{"name": "message", "type": "bytes"}]}, "primaryType": "SafeMessage", "message": {"message": {"op": "abi", "items": [{"type": "bytes32", "value": <inner>}]}}}`, where `<inner>` is `{"op": "eip191", "message": "0x<the bytes>"}` for `personal_sign`, or the typed data as an `eip712` step (`domain`, `types`, `primaryType`, `message`, every value written out as A.13.7 says); `params.expect`, the SafeMessage hash; `params.credentials`, the account's. The page shows the text (or the typed data's fields), the account and the chain, and the fingerprint: the first 4 bytes of the SafeMessage hash.
5. **Accept** the answer as A.13.7 says, the challenge being the SafeMessage hash, and **encode** it as A.13.8 without the validity prefix: the **EIP-1271 signature** is the contract signature `verifier ‖ 65 ‖ 00 ‖ length of data ‖ data`.
6. **Deployed on `C` or not**: `eth_getCode(account)` on `C`. With code, the signature is the EIP-1271 signature. Without, it is the same signature in ERC-6492's envelope, `abi.encode(address factory, bytes factoryData, bytes signature) ‖ 0x6492…6492` (the two bytes `6492` sixteen times), `factory` and `factoryData` being the account's initCode (A.13.6, step 2: on `C` = 1 from the founding keys; on any other chain from the keys read on Ethereum, or the founding keys while the account is not saved): a verifier that reads ERC-6492 deploys the account in a simulation, then asks it. A message is not a transaction: A.6's rule does not limit it, and the account need not be saved first.
7. **Verify** before saying it is valid. Where the account has code on `C`: `eth_call` the account's `isValidSignature(bytes32 originalHash, bytes signature)` (`0x1626ba7e`) with the EIP-1271 signature; the answer is `0x1626ba7e` padded to 32 bytes. Where it has none, the checks of step 5 are what the agent can know itself; an ERC-6492 verifier (viem's `verifyMessage`, for instance) checks the envelope.

A message moves nothing by itself, but it can authorize something where it is used: a sign-in, an order, a token permit (typed data such as EIP-2612 or Permit2 lets someone spend the account's tokens). The agent says what the page will show and, as the site's claim, what the site says the signature is for.

Tell the person: _"This signs a message, not a transaction. The page will show the text "[text]", your account and [network], fingerprint 0x[8 hex digits]."_ After: _"Signed. Anyone can check it against your account on [network] (EIP-1271[; in ERC-6492's form while your account has no code there])."_ When the endpoint fails A.13.1: _"[origin] does not serve a SignThis release I can verify. I won't send you there; I can use [an endpoint that passed] instead."_

#### A.13.12 More than one signature (m of n)

An account with m > 1 needs m of its keys for every operation and every message: the same challenge signed by m different keys, each through its own verifier. The agent collects them one by one, and only puts the operation together once m are in.

1. **Creating one.** Create the keys as A.13.3, one by one; ask the person how many signatures every operation will need, 1 by default, at most the number of keys. The address is A.5's with `_threshold` = m. Check against `vectors.json` → `mOfN`: keys 1, 2, 3 with m = 2 give `0x3b0e04f0366bA6F2F89A3e6abfdF6e2D36f387d0`.
2. **The window.** `validUntil` = now + up to 86,400 seconds (one day), not 1800: collecting from several devices or people takes longer than one tap. Tell the person the deadline; past it, build again and ask again. The fee is fixed with the operation: if network fees outrun it before it is sent, the relay rejects it `fee_below_market` (A.13.14) and nothing is paid; quote, build and collect again.
3. **The estimate's dummy** has m parts (A.7): the verifiers of m keys that can sign on `C` — the shared signer first when it is one —, each with A.13.6's dummy assertion, sorted by verifier, with A.7's offsets. The relay adds each further signature's validation itself.
4. **Collect.** Ask SignThis once per key, the same request each time except its `id` and `params.credentials`: the keys that have not signed yet. Each answer is checked by A.13.7, rule 8 against the keys that can sign on `C` — the network's current set, or the founding set for an operation that deploys the account. A key on another device or another person's is reached the same way: the link or the paste block, its answer pasted back. Keep count: _"2 of 3 signatures in. One more from «Laptop» or «Phone»."_
5. **Put it together** once m are in: each part `verifier ‖ offset ‖ 00`, the verifiers ascending, the offset of the first 65·m, then each part's `length ‖ data` in the same order; exactly m parts (`vectors.json` → `mOfN.userOperation`). A message signature is the same parts without the window; undeployed, wrapped by ERC-6492 with the founding initCode, signed by m founding keys (`mOfN.message`).

Tell the person: _"This account needs 2 signatures. I'll send you a link for each key; the operation is valid until [deadline]. Its fee is fixed now; if network fees rise past it before it is sent, the relay won't send it, nothing is paid, and the keys sign a new one."_ When a key signs that is not one that can sign on that network: _"That key isn't one of this account's keys on [network]; I didn't count it."_

#### A.13.13 Change keys: Ethereum first, then every network

A key change is the most powerful operation an account has. The agent makes one only when the person asks for it, states it whole, and makes it on Ethereum first.

1. **Ethereum holds the account** (A.13.9); otherwise refuse: _"Your account is not saved to Ethereum yet. Keys change on Ethereum first."_
2. **Read the record** (A.13.10 step 2): the current set, in `getOwners()` order, and m.
3. **Build the change** (A.10): add a key (`createSigner`, then `addOwnerWithThreshold`), remove one (`removeOwner` with its `prevOwner`), replace one (`createSigner`, then `swapOwner`), or change m (`changeThreshold`) — CALLs in the MultiSend batch, before the fee leg. Refuse what leaves m below 1, m above the keys, more than 7 keys, or fewer than m keys the person can sign with (`vectors.json` → `keyChange`).
4. **Say it whole, then have it signed** by m of the current keys (A.13.12 when m > 1): _"On Ethereum: add the key «Laptop». Signatures needed after this: 2 of 3."_ The page shows each self-call.
5. **Submit and confirm** on Ethereum (A.13.9), then read the record again.
6. **Every other network follows** (A.10): for each network the account uses, read its owners and threshold (`getOwners()`, `getThreshold()`; no code: not deployed). In step: nothing to do. Deployed, not in step: one operation with the self-calls that reach the current set, signed by m of **that network's** keys. Not deployed: one operation whose initCode is the **founding** set's and whose calls reach the current set, signed by m **founding** keys (`vectors.json` → `networkUpdate`).

Tell the person, after a change that removes or replaces a founding key, or raises m: _"Done on Ethereum. On [networks], the old keys still apply until I update them; until then don't receive there."_

Every key added or swapped in has the account's rpId (A.2). An agent adds no key to a legacy (`getvela.app`) account: the person moves it to new passkeys in Vela, in desktop Chrome with SignThis's extension (A.10; `vectors.json` → `rpIdMigration`), which signs with the legacy keys.

#### A.13.14 When something goes wrong

The relay's errors (VELA-RELAY-API-001 §5, §7, §8):

| Answer                                                                            | What it means                                                                                                                                                                                                            | What the agent does                                                                                                                                                                                                          |
| --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `-32040`, `not_saved_to_ethereum`                                                 | initCode on a chain other than 1 while the account has no code on Ethereum. Nothing was sent                                                                                                                             | Save to Ethereum first (A.13.10)                                                                                                                                                                                             |
| `-32041`, `ethereum_unreadable`                                                   | The relay could not read Ethereum to check. Nothing was sent                                                                                                                                                             | Send the same signed operation again in a little while, while it is valid. Do not ask for a new signature                                                                                                                    |
| `-32602`, `nonce_in_flight`                                                       | Another operation of the account holds this nonce                                                                                                                                                                        | Follow `data.existingHash` until it is final; then read the nonce and build again                                                                                                                                            |
| `-32602`, other                                                                   | The request is malformed: the agent's mistake                                                                                                                                                                            | Fix it; build and ask again                                                                                                                                                                                                  |
| `-32500`                                                                          | The estimate reverts (`data` says why: often a balance too low), or the fee leg is missing or under the minimum                                                                                                          | Ask for funds, or quote and build again                                                                                                                                                                                      |
| `-32000`                                                                          | The relay cannot answer now. After a relay starts, and on its first read of a chain or an account, this is normal: a node that has to fetch cold state can outlast the relay's per-read deadline (VELA-RELAY-API-001 §2) | Retry: after 5 s, then at least 30 s after a second "temporarily unavailable" (the relay rests a failed endpoint that long). After `eth_sendUserOperation`, follow the computed userOpHash before concluding it was not sent |
| `-32601`                                                                          | Not a relay method                                                                                                                                                                                                       | Check the relay's address                                                                                                                                                                                                    |
| `rejection_reason` `fee_below_market`, `fee_below_minimum`, `fee_payment_invalid` | The fee did not cover the network or the minimum                                                                                                                                                                         | Quote, build and ask again                                                                                                                                                                                                   |
| `rejection_reason` `nonce_used`                                                   | Another operation used the nonce first                                                                                                                                                                                   | Read the nonce, build and ask again                                                                                                                                                                                          |
| `rejection_reason` `simulation_failed`, `reverted_onchain`                        | It would fail, or it failed on chain (the fee was then paid)                                                                                                                                                             | Tell the person what failed; do not repeat it unchanged                                                                                                                                                                      |
| AA22                                                                              | The validity window has passed                                                                                                                                                                                           | Build again with a new window and ask again                                                                                                                                                                                  |
| AA24                                                                              | The signatures do not satisfy the account on that network: fewer than m, a key that is not an owner there, or not in ascending order                                                                                     | Read that network's owners and threshold again (A.13.13 step 6); collect again                                                                                                                                               |

SignThis's refusals (`error.code`, SPEC §6):

| Code                         | What it means                                                               | What the agent does                                                                              |
| ---------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `user_rejected`              | The person declined, or the prompt timed out                                | Ask what they want; send nothing again unasked                                                   |
| `mismatch`                   | The page's challenge is not the agent's `expect`                            | The agent's mistake: stop and fix it. Never ask the person to sign something else to get past it |
| `refused`                    | The page will not sign it (`reason`: `delegatecall_target`, `no_expiry`, …) | Fix the request; never work around the rule                                                      |
| `malformed`, `unsupported`   | The request cannot be read, or uses what this page does not have            | Fix the request                                                                                  |
| `wrong_rp`                   | This endpoint cannot sign for this rpId (from 002, any rpId but its host)   | Use the endpoint on the rpId's host (A.13.1); for `getvela.app` there is none                    |
| `not_discoverable`, `failed` | The authenticator could not do it                                           | The person may try again, or with another authenticator                                          |

#### A.13.15 What an agent MUST NOT do

- Ask for, accept, generate or keep a private key, a seed phrase or a recovery code. A Vela account has none to give; when someone offers one, do not use it.
- Give the person a link to an endpoint that failed A.13.1, or skip the check because an earlier one passed.
- Accept an answer that fails any check of A.13.7 (SIGNTHIS-PROTOCOL-001 §4.3), use an answer for a request other than its own, or use a request `id` twice.
- Submit, or have anyone submit, an operation that carries initCode on a chain other than Ethereum while the account has no code on Ethereum. Call the account recoverable, or saved, before it has read the account's code on Ethereum itself and stood that reading on one of A.13.9's three — never on a relay's word, nor on one provider's.
- Have the person sign an operation with `validUntil` 0 or later than now + 1800 seconds (m = 1) or now + 86,400 seconds (m > 1); with a non-zero `maxFeePerGas` through the Vela relay; that pays a fee to anyone but the quote's `recipient`, or more than the rules of A.13.6 give.
- Put in a batch any DELEGATECALL other than the MultiSend wrapper itself, or any call that changes the account's modules, guard, fallback handler or singleton; change owners or m except as A.13.13 says, at the person's request, on Ethereum first; or leave another network out of step without telling the person (A.10).
- Describe an operation or a message to the person otherwise than the page will show it; press the person to confirm, or to tick a box without reading; have them sign typed data whose effect the agent cannot state (A.13.11).
- Tell the person that money moved before the `UserOperationEvent` with `success` = 1 is read on chain.
- Hand a request to anyone else, an explainer included, without telling the person.
- Send anything to the addresses of the test keys in `vectors.json` on a real network: their private keys are public.

#### A.13.16 Worked example

Real values, all in `vectors.json` → `walkthrough`. A person, Alice, has an agent ("Example agent") create a Vela account on Vela's SignThis, save it to Ethereum, send 25 USDC on Base, and sign a message. Her passkey is test key 1 of A.11, so that every signature reproduces; its private key is public, so **never send anything to this address**. The gas estimates are a local Vela relay's over forks of Ethereum and Base; the gas prices and quotes are Vela's relay's, and the own gas prices public RPCs', for Ethereum block 26,628,599 and Base block 70,309,555, 14 December 2026. `validUntil` is fixed in the year 2100 so that the operations stay executable on a fork; an agent signs now + 1800.

**1. The endpoint.** `GET https://signthis.getvela.app/b/624cc5a61d77c893e058363f7b51bd8f0b465396b88aa7fdbfcc82d8dd5e131f/sign.html`; the body's SHA-256 is `624cc5a61d77c893e058363f7b51bd8f0b465396b88aa7fdbfcc82d8dd5e131f`, a pinned version: checked. The rpId is `getvela.app`. (This example was made before spec 114, on the SIGNTHIS-PROTOCOL-001 page then opened; a new account today is created under `signthis.getvela.app` on `0f236eeb…` — `vectors.json` → `walkthroughNewRpId` — and a `getvela.app` key signs only in the extension.)

**2. The passkey.** The request, as the exact bytes sent:

```text
{"claims":{"requester":"Example agent"},"id":"0xf482734ca181aa7aeecf2dbf9e90bfad","method":"create","params":{"algs":[-7],"challenge":{"op":"text","text":"vela-create-1797206400000-5a17c0ffee5a17c0"},"expect":"0x76656c612d6372656174652d313739373230363430303030302d35613137633066666565356131376330","name":"Alice"},"rpId":"getvela.app","v":1}
```

Its SHA-256, the `requestHash`, is `0xc28be939e52e02cccb4c6a9318ea44db979d47c325a7277ee14812908f34b234`. The challenge is `text`, so the page's fingerprint is the first 4 bytes of the text's SHA-256: `0xe43b6b41` (A.13.2). The link given to Alice:

```text
https://signthis.getvela.app/b/624cc5a61d77c893e058363f7b51bd8f0b465396b88aa7fdbfcc82d8dd5e131f/sign.html#r=eyJjbGFpbXMiOnsicmVxdWVzdGVyIjoiRXhhbXBsZSBhZ2VudCJ9LCJpZCI6IjB4ZjQ4MjczNGNhMTgxYWE3YWVlY2YyZGJmOWU5MGJmYWQiLCJtZXRob2QiOiJjcmVhdGUiLCJwYXJhbXMiOnsiYWxncyI6Wy03XSwiY2hhbGxlbmdlIjp7Im9wIjoidGV4dCIsInRleHQiOiJ2ZWxhLWNyZWF0ZS0xNzk3MjA2NDAwMDAwLTVhMTdjMGZmZWU1YTE3YzAifSwiZXhwZWN0IjoiMHg3NjY1NmM2MTJkNjM3MjY1NjE3NDY1MmQzMTM3MzkzNzMyMzAzNjM0MzAzMDMwMzAzMDJkMzU2MTMxMzc2MzMwNjY2NjY1NjUzNTYxMzEzNzYzMzAiLCJuYW1lIjoiQWxpY2UifSwicnBJZCI6ImdldHZlbGEuYXBwIiwidiI6MX0
```

What she copies back:

```text
{"v":1,"id":"0xf482734ca181aa7aeecf2dbf9e90bfad","requestHash":"0xc28be939e52e02cccb4c6a9318ea44db979d47c325a7277ee14812908f34b234","signer":{"version":"0x624cc5a61d77c893e058363f7b51bd8f0b465396b88aa7fdbfcc82d8dd5e131f","rpId":"getvela.app"},"result":{"credential":{"id":"0xd8f46c5821cad85dfdc49e44f71c3167","alg":-7,"publicKey":"0x3059301306072a8648ce3d020106082a8648ce3d03010703420004034f7afe1e9f9f2b3bfe7fcb9dae494e9d419591b5617e8402402ba405b0f7520a0db6a91e3335ef2eed3b7784d720960ddbe63f6307f1c8a8bbe7e46906254e","attestationObject":"0xa363666d74646e6f6e656761747453746d74a06861757468446174615894a69533717b230610f14ea657c0bd8231dd6fc7b7108f1215a874fbb1d14df3494500000000000000000000000000000000000000000010d8f46c5821cad85dfdc49e44f71c3167a5010203262001215820034f7afe1e9f9f2b3bfe7fcb9dae494e9d419591b5617e8402402ba405b0f7522258200a0db6a91e3335ef2eed3b7784d720960ddbe63f6307f1c8a8bbe7e46906254e","clientDataJSON":"0x7b2274797065223a22776562617574686e2e637265617465222c226368616c6c656e6765223a22646d56735953316a636d5668644755744d5463354e7a49774e6a51774d4441774d43303159544533597a426d5a6d566c4e5745784e324d77222c226f726967696e223a2268747470733a2f2f7369676e746869732e67657476656c612e617070222c2263726f73734f726967696e223a66616c73657d","transports":["internal","hybrid"],"attachment":"platform","discoverable":true}}}
```

The checks of A.13.7 hold. The attestation's `authData` holds the credential id `0xd8f46c5821cad85dfdc49e44f71c3167` and the COSE key, whose point is

```text
0x04034f7afe1e9f9f2b3bfe7fcb9dae494e9d419591b5617e8402402ba405b0f7520a0db6a91e3335ef2eed3b7784d720960ddbe63f6307f1c8a8bbe7e46906254e
```

and `publicKey` is the SPKI prefix followed by the same point.

**3. The address.** One key, so `saltNonce` = keccak256(x ‖ y) = `0xe35dc238789481f8c1aff11429d51295a9330f4281f8d941e717bb2d9df51683`, and the address is `0xFEF608d14C104eCC10E610cFF81759378338292E`. The agent tells Alice it is not recoverable yet, and asks her to send ETH on Ethereum.

**4. Saved to Ethereum.** On chain 1 `eth_getCode` answers `0x`, and the nonce call `{"to":"0x0000000071727De22E5E9d8BAf0edAc6f37da032","data":"0x35567e1a000000000000000000000000fef608d14c104ecc10e610cff81759378338292e0000000000000000000000000000000000000000000000000000000000000000"}` answers 0. The operation calls nothing of its own: it deploys the account and pays the fee. The estimate's draft carries the placeholder leg (1 wei to the account) and the dummy signature:

```text
0x00000000000000000000000000000000000000000000000094a4f6affbd8975951142c3999aeab7ecee555c20000000000000000000000000000000000000000000000000000000000000041000000000000000000000000000000000000000000000000000000000000000140000000000000000000000000000000000000000000000000000000000000008000000000000000000000000000000000000000000000000000000000000000e0000000000000000000000000000000000000000000000000000000000000000100000000000000000000000000000000000000000000000000000000000000010000000000000000000000000000000000000000000000000000000000000025a69533717b230610f14ea657c0bd8231dd6fc7b7108f1215a874fbb1d14df3490500000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000003b226f726967696e223a2268747470733a2f2f7369676e746869732e67657476656c612e617070222c2263726f73734f726967696e223a66616c73650000000000
```

The relay's estimate, its `standard` gas price, and the quote's native row:

```text
{"callGasLimit":"0x14e02","paymasterPostOpGasLimit":"0x0","paymasterVerificationGasLimit":"0x0","preVerificationGas":"0x1ab01","settlementGas":"0x91c2e","verificationGasLimit":"0x96e8e"}
```

```text
{"inBandFeePerGas":"0x7dcff2e","maxFeePerGas":"0x725ff41","maxPriorityFeePerGas":"0x179898c","networkFeePerGas":"0x489fdc2","relayerFeePerGas":"0x29c017f"}
```

```text
[{"asset":"native","decimals":18,"feeToken":null,"minimumAmount":"0x64513527a11","recipient":"0x3e59292e18417f814112f731e7163534c6d2fe3c","symbol":"ETH","usdPrice":"1450.59000000"}]
```

Own gas price `0x3d5c085`; `networkFeePerGas` is under three times it. The account has no code on chain 1, so the call limit is held to 100,000; the relay published `settlementGas`, so the other limits stand: `{"callGasLimit":"100000","preVerificationGas":"109313","verificationGasLimit":"618126"}`. The fee: `max(settlementGas × inBandFeePerGas[standard], minimumAmount) = max(597038 × 131923758, 6893746682385) = 78763496628804 wei`. The batch, the fee leg alone:

```text
[{"data":"0x","operation":0,"to":"0x3e59292e18417f814112f731e7163534c6d2fe3c","value":"0x47a28e3ce244"}]
```

`callData`:

```text
0x7bb3742800000000000000000000000038869bf66a61cf6bdb996a6ae40d5853fd43b52600000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000080000000000000000000000000000000000000000000000000000000000000000100000000000000000000000000000000000000000000000000000000000000a48d80ff0a00000000000000000000000000000000000000000000000000000000000000200000000000000000000000000000000000000000000000000000000000000055003e59292e18417f814112f731e7163534c6d2fe3c000000000000000000000000000000000000000000000000000047a28e3ce2440000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000
```

SafeOp hash `0xf29a99b7c0c0667cd67d08e0e828a85acca6dcac797cec978c7c303d54370862` (fingerprint `0xf29a99b7`). The request:

```text
{"claims":{"requester":"Example agent"},"id":"0x4749333258da9dd03cf86e616cdc1259","method":"get","params":{"challenge":{"domain":{"chainId":1,"verifyingContract":"0x75cf11467937ce3f2f357ce24ffc3dbf8fd5c226"},"message":{"callData":"0x7bb3742800000000000000000000000038869bf66a61cf6bdb996a6ae40d5853fd43b52600000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000080000000000000000000000000000000000000000000000000000000000000000100000000000000000000000000000000000000000000000000000000000000a48d80ff0a00000000000000000000000000000000000000000000000000000000000000200000000000000000000000000000000000000000000000000000000000000055003e59292e18417f814112f731e7163534c6d2fe3c000000000000000000000000000000000000000000000000000047a28e3ce2440000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000","callGasLimit":"100000","entryPoint":"0x0000000071727de22e5e9d8baf0edac6f37da032","initCode":"0x4e1dcf7ad4e460cfd30791ccc4f9c8a4f820ec671688f0b900000000000000000000000029fcb43b46531bca003ddc8fcb67ffe91900c7620000000000000000000000000000000000000000000000000000000000000060e35dc238789481f8c1aff11429d51295a9330f4281f8d941e717bb2d9df516830000000000000000000000000000000000000000000000000000000000000344b63e800d0000000000000000000000000000000000000000000000000000000000000100000000000000000000000000000000000000000000000000000000000000000100000000000000000000000038869bf66a61cf6bdb996a6ae40d5853fd43b526000000000000000000000000000000000000000000000000000000000000014000000000000000000000000075cf11467937ce3f2f357ce24ffc3dbf8fd5c226000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000100000000000000000000000094a4f6affbd8975951142c3999aeab7ecee555c200000000000000000000000000000000000000000000000000000000000001c48d80ff0a00000000000000000000000000000000000000000000000000000000000000200000000000000000000000000000000000000000000000000000000000000172012dd68b007b46fbe91b9a7c3eda5a7a1063cb5b47000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000648d0dc49f0000000000000000000000000000000000000000000000000000000000000020000000000000000000000000000000000000000000000000000000000000000100000000000000000000000075cf11467937ce3f2f357ce24ffc3dbf8fd5c2260194a4f6affbd8975951142c3999aeab7ecee555c2000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000640dd9692f034f7afe1e9f9f2b3bfe7fcb9dae494e9d419591b5617e8402402ba405b0f7520a0db6a91e3335ef2eed3b7784d720960ddbe63f6307f1c8a8bbe7e46906254e000000000000000000000000000000000000000000000000000000000000010000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000","maxFeePerGas":"0","maxPriorityFeePerGas":"0","nonce":"0","paymasterAndData":"0x","preVerificationGas":"109313","safe":"0xfef608d14c104ecc10e610cff81759378338292e","validAfter":"0","validUntil":"4102444800","verificationGasLimit":"618126"},"op":"eip712","primaryType":"SafeOp","types":{"SafeOp":[{"name":"safe","type":"address"},{"name":"nonce","type":"uint256"},{"name":"initCode","type":"bytes"},{"name":"callData","type":"bytes"},{"name":"verificationGasLimit","type":"uint128"},{"name":"callGasLimit","type":"uint128"},{"name":"preVerificationGas","type":"uint256"},{"name":"maxPriorityFeePerGas","type":"uint128"},{"name":"maxFeePerGas","type":"uint128"},{"name":"paymasterAndData","type":"bytes"},{"name":"validAfter","type":"uint48"},{"name":"validUntil","type":"uint48"},{"name":"entryPoint","type":"address"}]}},"credentials":[{"id":"0xd8f46c5821cad85dfdc49e44f71c3167"}],"expect":"0xf29a99b7c0c0667cd67d08e0e828a85acca6dcac797cec978c7c303d54370862"},"rpId":"getvela.app","v":1}
```

`requestHash` `0xb894485098cf5420d99109af2e7fa4a13e649d73d2a21fc8c25f00171e4bb0c8`. The link:

```text
https://signthis.getvela.app/b/624cc5a61d77c893e058363f7b51bd8f0b465396b88aa7fdbfcc82d8dd5e131f/sign.html#r=eyJjbGFpbXMiOnsicmVxdWVzdGVyIjoiRXhhbXBsZSBhZ2VudCJ9LCJpZCI6IjB4NDc0OTMzMzI1OGRhOWRkMDNjZjg2ZTYxNmNkYzEyNTkiLCJtZXRob2QiOiJnZXQiLCJwYXJhbXMiOnsiY2hhbGxlbmdlIjp7ImRvbWFpbiI6eyJjaGFpbklkIjoxLCJ2ZXJpZnlpbmdDb250cmFjdCI6IjB4NzVjZjExNDY3OTM3Y2UzZjJmMzU3Y2UyNGZmYzNkYmY4ZmQ1YzIyNiJ9LCJtZXNzYWdlIjp7ImNhbGxEYXRhIjoiMHg3YmIzNzQyODAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDM4ODY5YmY2NmE2MWNmNmJkYjk5NmE2YWU0MGQ1ODUzZmQ0M2I1MjYwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDA4MDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDEwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMGE0OGQ4MGZmMGEwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDIwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDA1NTAwM2U1OTI5MmUxODQxN2Y4MTQxMTJmNzMxZTcxNjM1MzRjNmQyZmUzYzAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDA0N2EyOGUzY2UyNDQwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwIiwiY2FsbEdhc0xpbWl0IjoiMTAwMDAwIiwiZW50cnlQb2ludCI6IjB4MDAwMDAwMDA3MTcyN2RlMjJlNWU5ZDhiYWYwZWRhYzZmMzdkYTAzMiIsImluaXRDb2RlIjoiMHg0ZTFkY2Y3YWQ0ZTQ2MGNmZDMwNzkxY2NjNGY5YzhhNGY4MjBlYzY3MTY4OGYwYjkwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAyOWZjYjQzYjQ2NTMxYmNhMDAzZGRjOGZjYjY3ZmZlOTE5MDBjNzYyMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDA2MGUzNWRjMjM4Nzg5NDgxZjhjMWFmZjExNDI5ZDUxMjk1YTkzMzBmNDI4MWY4ZDk0MWU3MTdiYjJkOWRmNTE2ODMwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMzQ0YjYzZTgwMGQwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMTAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMTAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDM4ODY5YmY2NmE2MWNmNmJkYjk5NmE2YWU0MGQ1ODUzZmQ0M2I1MjYwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMTQwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwNzVjZjExNDY3OTM3Y2UzZjJmMzU3Y2UyNGZmYzNkYmY4ZmQ1YzIyNjAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDEwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDA5NGE0ZjZhZmZiZDg5NzU5NTExNDJjMzk5OWFlYWI3ZWNlZTU1NWMyMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDFjNDhkODBmZjBhMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAyMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAxNzIwMTJkZDY4YjAwN2I0NmZiZTkxYjlhN2MzZWRhNWE3YTEwNjNjYjViNDcwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDA2NDhkMGRjNDlmMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAyMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDEwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDA3NWNmMTE0Njc5MzdjZTNmMmYzNTdjZTI0ZmZjM2RiZjhmZDVjMjI2MDE5NGE0ZjZhZmZiZDg5NzU5NTExNDJjMzk5OWFlYWI3ZWNlZTU1NWMyMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwNjQwZGQ5NjkyZjAzNGY3YWZlMWU5ZjlmMmIzYmZlN2ZjYjlkYWU0OTRlOWQ0MTk1OTFiNTYxN2U4NDAyNDAyYmE0MDViMGY3NTIwYTBkYjZhOTFlMzMzNWVmMmVlZDNiNzc4NGQ3MjA5NjBkZGJlNjNmNjMwN2YxYzhhOGJiZTdlNDY5MDYyNTRlMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDEwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwIiwibWF4RmVlUGVyR2FzIjoiMCIsIm1heFByaW9yaXR5RmVlUGVyR2FzIjoiMCIsIm5vbmNlIjoiMCIsInBheW1hc3RlckFuZERhdGEiOiIweCIsInByZVZlcmlmaWNhdGlvbkdhcyI6IjEwOTMxMyIsInNhZmUiOiIweGZlZjYwOGQxNGMxMDRlY2MxMGU2MTBjZmY4MTc1OTM3ODMzODI5MmUiLCJ2YWxpZEFmdGVyIjoiMCIsInZhbGlkVW50aWwiOiI0MTAyNDQ0ODAwIiwidmVyaWZpY2F0aW9uR2FzTGltaXQiOiI2MTgxMjYifSwib3AiOiJlaXA3MTIiLCJwcmltYXJ5VHlwZSI6IlNhZmVPcCIsInR5cGVzIjp7IlNhZmVPcCI6W3sibmFtZSI6InNhZmUiLCJ0eXBlIjoiYWRkcmVzcyJ9LHsibmFtZSI6Im5vbmNlIiwidHlwZSI6InVpbnQyNTYifSx7Im5hbWUiOiJpbml0Q29kZSIsInR5cGUiOiJieXRlcyJ9LHsibmFtZSI6ImNhbGxEYXRhIiwidHlwZSI6ImJ5dGVzIn0seyJuYW1lIjoidmVyaWZpY2F0aW9uR2FzTGltaXQiLCJ0eXBlIjoidWludDEyOCJ9LHsibmFtZSI6ImNhbGxHYXNMaW1pdCIsInR5cGUiOiJ1aW50MTI4In0seyJuYW1lIjoicHJlVmVyaWZpY2F0aW9uR2FzIiwidHlwZSI6InVpbnQyNTYifSx7Im5hbWUiOiJtYXhQcmlvcml0eUZlZVBlckdhcyIsInR5cGUiOiJ1aW50MTI4In0seyJuYW1lIjoibWF4RmVlUGVyR2FzIiwidHlwZSI6InVpbnQxMjgifSx7Im5hbWUiOiJwYXltYXN0ZXJBbmREYXRhIiwidHlwZSI6ImJ5dGVzIn0seyJuYW1lIjoidmFsaWRBZnRlciIsInR5cGUiOiJ1aW50NDgifSx7Im5hbWUiOiJ2YWxpZFVudGlsIiwidHlwZSI6InVpbnQ0OCJ9LHsibmFtZSI6ImVudHJ5UG9pbnQiLCJ0eXBlIjoiYWRkcmVzcyJ9XX19LCJjcmVkZW50aWFscyI6W3siaWQiOiIweGQ4ZjQ2YzU4MjFjYWQ4NWRmZGM0OWU0NGY3MWMzMTY3In1dLCJleHBlY3QiOiIweGYyOWE5OWI3YzBjMDY2N2NkNjdkMDhlMGU4MjhhODVhY2NhNmRjYWM3OTdjZWM5NzhjN2MzMDNkNTQzNzA4NjIifSwicnBJZCI6ImdldHZlbGEuYXBwIiwidiI6MX0
```

The page shows "Create an account" with the passkey's x and y, then "Send the chain's coin 0.000078763496628804 ETH" to `0x3e59292e18417f814112f731e7163534c6d2fe3c`, Ethereum (1), and the fingerprint. Alice confirms; the answer:

```text
{"v":1,"id":"0x4749333258da9dd03cf86e616cdc1259","requestHash":"0xb894485098cf5420d99109af2e7fa4a13e649d73d2a21fc8c25f00171e4bb0c8","signer":{"version":"0x624cc5a61d77c893e058363f7b51bd8f0b465396b88aa7fdbfcc82d8dd5e131f","rpId":"getvela.app"},"result":{"challenge":"0xf29a99b7c0c0667cd67d08e0e828a85acca6dcac797cec978c7c303d54370862","assertion":{"credentialId":"0xd8f46c5821cad85dfdc49e44f71c3167","authenticatorData":"0xa69533717b230610f14ea657c0bd8231dd6fc7b7108f1215a874fbb1d14df3490500000001","clientDataJSON":"0x7b2274797065223a22776562617574686e2e676574222c226368616c6c656e6765223a223870715a743844415a6e7a5766516a673643696f5773796d334b7835664f79586a48777750565133434749222c226f726967696e223a2268747470733a2f2f7369676e746869732e67657476656c612e617070222c2263726f73734f726967696e223a66616c73657d","signature":"0x3044022005d150d1790a61cec3450113c5199e8eba6d964ed5fac0fc35faed0a5afc7718022015cfe8b328fbc5f221b01078ea49ed5a39404943a118c26e17fbb1fa69bfb93c","userHandle":"0x416c6963650033663163366239652d326434612d346338622d396137652d356236633764386539663031","attachment":"platform"}}}
```

The checks hold. The signature, encoded: `clientDataFields` `"origin":"https://signthis.getvela.app","crossOrigin":false`, r `0x05d150d1790a61cec3450113c5199e8eba6d964ed5fac0fc35faed0a5afc7718`, s `0x15cfe8b328fbc5f221b01078ea49ed5a39404943a118c26e17fbb1fa69bfb93c` (low), verifier SafeWebAuthnSharedSigner; `userOp.signature`:

```text
0x0000000000000000f486570000000000000000000000000094a4f6affbd8975951142c3999aeab7ecee555c20000000000000000000000000000000000000000000000000000000000000041000000000000000000000000000000000000000000000000000000000000000140000000000000000000000000000000000000000000000000000000000000008000000000000000000000000000000000000000000000000000000000000000e005d150d1790a61cec3450113c5199e8eba6d964ed5fac0fc35faed0a5afc771815cfe8b328fbc5f221b01078ea49ed5a39404943a118c26e17fbb1fa69bfb93c0000000000000000000000000000000000000000000000000000000000000025a69533717b230610f14ea657c0bd8231dd6fc7b7108f1215a874fbb1d14df3490500000001000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000003b226f726967696e223a2268747470733a2f2f7369676e746869732e67657476656c612e617070222c2263726f73734f726967696e223a66616c73650000000000
```

Submitted, `POST https://vela-relay-cf.getvela.app/1`:

```text
{"id":2,"jsonrpc":"2.0","method":"eth_sendUserOperation","params":[{"callData":"0x7bb3742800000000000000000000000038869bf66a61cf6bdb996a6ae40d5853fd43b52600000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000080000000000000000000000000000000000000000000000000000000000000000100000000000000000000000000000000000000000000000000000000000000a48d80ff0a00000000000000000000000000000000000000000000000000000000000000200000000000000000000000000000000000000000000000000000000000000055003e59292e18417f814112f731e7163534c6d2fe3c000000000000000000000000000000000000000000000000000047a28e3ce2440000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000","callGasLimit":"0x186a0","factory":"0x4e1dcf7ad4e460cfd30791ccc4f9c8a4f820ec67","factoryData":"0x1688f0b900000000000000000000000029fcb43b46531bca003ddc8fcb67ffe91900c7620000000000000000000000000000000000000000000000000000000000000060e35dc238789481f8c1aff11429d51295a9330f4281f8d941e717bb2d9df516830000000000000000000000000000000000000000000000000000000000000344b63e800d0000000000000000000000000000000000000000000000000000000000000100000000000000000000000000000000000000000000000000000000000000000100000000000000000000000038869bf66a61cf6bdb996a6ae40d5853fd43b526000000000000000000000000000000000000000000000000000000000000014000000000000000000000000075cf11467937ce3f2f357ce24ffc3dbf8fd5c226000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000100000000000000000000000094a4f6affbd8975951142c3999aeab7ecee555c200000000000000000000000000000000000000000000000000000000000001c48d80ff0a00000000000000000000000000000000000000000000000000000000000000200000000000000000000000000000000000000000000000000000000000000172012dd68b007b46fbe91b9a7c3eda5a7a1063cb5b47000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000648d0dc49f0000000000000000000000000000000000000000000000000000000000000020000000000000000000000000000000000000000000000000000000000000000100000000000000000000000075cf11467937ce3f2f357ce24ffc3dbf8fd5c2260194a4f6affbd8975951142c3999aeab7ecee555c2000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000640dd9692f034f7afe1e9f9f2b3bfe7fcb9dae494e9d419591b5617e8402402ba405b0f7520a0db6a91e3335ef2eed3b7784d720960ddbe63f6307f1c8a8bbe7e46906254e000000000000000000000000000000000000000000000000000000000000010000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000","maxFeePerGas":"0x0","maxPriorityFeePerGas":"0x0","nonce":"0x0","preVerificationGas":"0x1ab01","sender":"0xfef608d14c104ecc10e610cff81759378338292e","signature":"0x0000000000000000f486570000000000000000000000000094a4f6affbd8975951142c3999aeab7ecee555c20000000000000000000000000000000000000000000000000000000000000041000000000000000000000000000000000000000000000000000000000000000140000000000000000000000000000000000000000000000000000000000000008000000000000000000000000000000000000000000000000000000000000000e005d150d1790a61cec3450113c5199e8eba6d964ed5fac0fc35faed0a5afc771815cfe8b328fbc5f221b01078ea49ed5a39404943a118c26e17fbb1fa69bfb93c0000000000000000000000000000000000000000000000000000000000000025a69533717b230610f14ea657c0bd8231dd6fc7b7108f1215a874fbb1d14df3490500000001000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000003b226f726967696e223a2268747470733a2f2f7369676e746869732e67657476656c612e617070222c2263726f73734f726967696e223a66616c73650000000000","verificationGasLimit":"0x96e8e"},"0x0000000071727De22E5E9d8BAf0edAc6f37da032","standard"]}
```

The userOpHash is `0x78d5cc92090fbee90ed28391ff938abcdb1bac68752f5c97a02c8cd217f4b908`. Followed:

```text
{"id":3,"jsonrpc":"2.0","method":"eth_getUserOperationReceipt","params":["0x78d5cc92090fbee90ed28391ff938abcdb1bac68752f5c97a02c8cd217f4b908"]}
```

then, at the receipt's block, one `eth_getLogs` through the agent's own RPC for the EntryPoint's `AccountDeployed` and `UserOperationEvent` with that hash and the account (`walkthrough.operations[0].confirm`; the operation was executed on a fork of Ethereum, so the block and the transaction are the fork's):

```text
{"id":4,"jsonrpc":"2.0","method":"eth_getLogs","params":[{"address":"0x0000000071727De22E5E9d8BAf0edAc6f37da032","fromBlock":"0x19654b1","toBlock":"0x19654b1","topics":[["0xd51a9c61267aa6196961883ecf5ff2da6619c37dac0fa92122513fb32c032d2d","0x49628fd1471006c1482da88028e9ce4dbb080b815c9b0344d39e5a8e6ec1419f"],"0x78d5cc92090fbee90ed28391ff938abcdb1bac68752f5c97a02c8cd217f4b908","0x000000000000000000000000fef608d14c104ecc10e610cff81759378338292e"]}]}
```

```text
[{"address":"0x0000000071727de22e5e9d8baf0edac6f37da032","blockHash":"0xc1b48c88b81da50dd99bfa0f300ad055e78154a012d56b04397e77736286e8b2","blockNumber":"0x19654b1","blockTimestamp":"0x6b20036d","data":"0x0000000000000000000000004e1dcf7ad4e460cfd30791ccc4f9c8a4f820ec670000000000000000000000000000000000000000000000000000000000000000","logIndex":"0x4","removed":false,"topics":["0xd51a9c61267aa6196961883ecf5ff2da6619c37dac0fa92122513fb32c032d2d","0x78d5cc92090fbee90ed28391ff938abcdb1bac68752f5c97a02c8cd217f4b908","0x000000000000000000000000fef608d14c104ecc10e610cff81759378338292e"],"transactionHash":"0xeef3b7531a87eee2c6685a409e191759a2ed26269e0ab22f81b41f0dddaa1a2f","transactionIndex":"0x0"},{"address":"0x0000000071727de22e5e9d8baf0edac6f37da032","blockHash":"0xc1b48c88b81da50dd99bfa0f300ad055e78154a012d56b04397e77736286e8b2","blockNumber":"0x19654b1","blockTimestamp":"0x6b20036d","data":"0x00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000001000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000861b3","logIndex":"0x8","removed":false,"topics":["0x49628fd1471006c1482da88028e9ce4dbb080b815c9b0344d39e5a8e6ec1419f","0x78d5cc92090fbee90ed28391ff938abcdb1bac68752f5c97a02c8cd217f4b908","0x000000000000000000000000fef608d14c104ecc10e610cff81759378338292e","0x0000000000000000000000000000000000000000000000000000000000000000"],"transactionHash":"0xeef3b7531a87eee2c6685a409e191759a2ed26269e0ab22f81b41f0dddaa1a2f","transactionIndex":"0x0"}]
```

`AccountDeployed` (the factory SafeProxyFactory, no paymaster) and `UserOperationEvent` with `success` = 1 (and `actualGasCost` 0: both fees are 0 in band), in one transaction, `0xeef3b7531a87eee2c6685a409e191759a2ed26269e0ab22f81b41f0dddaa1a2f`: the hash the record keeps. With that read on chain, and the account's code read on Ethereum through the same RPC — its keccak256 is the SafeProxy's, `0xd7d408eb…fb4c` — "saved" stands on A.13.9's third basis, and the agent tells Alice her account is saved to Ethereum (transaction `0xeef3b753…`) and recoverable.

**5. 25 USDC on Base.** The account has code on Ethereum now, and none on Base (chain 8453). Read on Ethereum: `getOwners()` answers

```text
0x0000000000000000000000000000000000000000000000000000000000000020000000000000000000000000000000000000000000000000000000000000000100000000000000000000000094a4f6affbd8975951142c3999aeab7ecee555c2
```

(the shared signer alone), and the shared signer's `getConfiguration(account)` answers

```text
0x034f7afe1e9f9f2b3bfe7fcb9dae494e9d419591b5617e8402402ba405b0f7520a0db6a91e3335ef2eed3b7784d720960ddbe63f6307f1c8a8bbe7e46906254e0000000000000000000000000000000000000000000000000000000000000100
```

— x, y and `0x100`: the key, which derives `0xFEF608d14C104eCC10E610cFF81759378338292E`. So the operation carries the same initCode; its nonce on Base is 0. The calls: `transfer(0x2222…2222, 25000000)` on USDC, then the fee in USDC. The estimate (the draft's placeholder is `transfer(account, 1)` on USDC), the `standard` gas price and the two quote rows read:

```text
{"callGasLimit":"0xc350","paymasterPostOpGasLimit":"0x0","paymasterVerificationGasLimit":"0x0","preVerificationGas":"0x1b2d3","verificationGasLimit":"0x97014"}
```

```text
{"maxFeePerGas":"0x8484bf","maxPriorityFeePerGas":"0x11edd8","networkFeePerGas":"0x6ebebc","relayerFeePerGas":"0x15c603"}
```

```text
[{"asset":"native","decimals":18,"feeToken":null,"minimumAmount":"0x64513527a11","recipient":"0x3e59292e18417f814112f731e7163534c6d2fe3c","symbol":"ETH","usdPrice":"1450.59000000"},{"asset":"erc20","decimals":6,"feeToken":"0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913","minimumAmount":"0x2710","recipient":"0x3e59292e18417f814112f731e7163534c6d2fe3c","symbol":"USDC","usdPrice":"1"}]
```

Own gas price `0x5b8d80`. No `settlementGas`: the call limit is held to 100,000 and the verification limit to 2,000,000: `{"callGasLimit":"100000","preVerificationGas":"111315","verificationGasLimit":"2000000"}`. The fee: `no settlementGas: 3 × (2000000 + 100000 + 111315) × max(6000000, 7257788) = 48147766413660 wei; in USDC at 1450.59 USD/ETH, rounded up, at least 10000: 69843` — 0.069843 USDC. The batch:

```text
[{"data":"0xa9059cbb000000000000000000000000222222222222222222222222222222222222222200000000000000000000000000000000000000000000000000000000017d7840","operation":0,"to":"0x833589fcd6edb6e08f4c7c32d4f71b54bda02913","value":"0"},{"data":"0xa9059cbb0000000000000000000000003e59292e18417f814112f731e7163534c6d2fe3c00000000000000000000000000000000000000000000000000000000000110d3","operation":0,"to":"0x833589fcd6edb6e08f4c7c32d4f71b54bda02913","value":"0"}]
```

SafeOp hash `0xec046fd9dda9622b0aba0ff9bcbb70d8a7a79ddc50232a0771c99599c74c5e28` (fingerprint `0xec046fd9`). The request:

```text
{"claims":{"requester":"Example agent"},"id":"0xb7a993a5a9b910efeeec26f6acb82e50","method":"get","params":{"challenge":{"domain":{"chainId":8453,"verifyingContract":"0x75cf11467937ce3f2f357ce24ffc3dbf8fd5c226"},"message":{"callData":"0x7bb3742800000000000000000000000038869bf66a61cf6bdb996a6ae40d5853fd43b52600000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000080000000000000000000000000000000000000000000000000000000000000000100000000000000000000000000000000000000000000000000000000000001848d80ff0a0000000000000000000000000000000000000000000000000000000000000020000000000000000000000000000000000000000000000000000000000000013200833589fcd6edb6e08f4c7c32d4f71b54bda0291300000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000044a9059cbb000000000000000000000000222222222222222222222222222222222222222200000000000000000000000000000000000000000000000000000000017d784000833589fcd6edb6e08f4c7c32d4f71b54bda0291300000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000044a9059cbb0000000000000000000000003e59292e18417f814112f731e7163534c6d2fe3c00000000000000000000000000000000000000000000000000000000000110d3000000000000000000000000000000000000000000000000000000000000000000000000000000000000","callGasLimit":"100000","entryPoint":"0x0000000071727de22e5e9d8baf0edac6f37da032","initCode":"0x4e1dcf7ad4e460cfd30791ccc4f9c8a4f820ec671688f0b900000000000000000000000029fcb43b46531bca003ddc8fcb67ffe91900c7620000000000000000000000000000000000000000000000000000000000000060e35dc238789481f8c1aff11429d51295a9330f4281f8d941e717bb2d9df516830000000000000000000000000000000000000000000000000000000000000344b63e800d0000000000000000000000000000000000000000000000000000000000000100000000000000000000000000000000000000000000000000000000000000000100000000000000000000000038869bf66a61cf6bdb996a6ae40d5853fd43b526000000000000000000000000000000000000000000000000000000000000014000000000000000000000000075cf11467937ce3f2f357ce24ffc3dbf8fd5c226000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000100000000000000000000000094a4f6affbd8975951142c3999aeab7ecee555c200000000000000000000000000000000000000000000000000000000000001c48d80ff0a00000000000000000000000000000000000000000000000000000000000000200000000000000000000000000000000000000000000000000000000000000172012dd68b007b46fbe91b9a7c3eda5a7a1063cb5b47000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000648d0dc49f0000000000000000000000000000000000000000000000000000000000000020000000000000000000000000000000000000000000000000000000000000000100000000000000000000000075cf11467937ce3f2f357ce24ffc3dbf8fd5c2260194a4f6affbd8975951142c3999aeab7ecee555c2000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000640dd9692f034f7afe1e9f9f2b3bfe7fcb9dae494e9d419591b5617e8402402ba405b0f7520a0db6a91e3335ef2eed3b7784d720960ddbe63f6307f1c8a8bbe7e46906254e000000000000000000000000000000000000000000000000000000000000010000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000","maxFeePerGas":"0","maxPriorityFeePerGas":"0","nonce":"0","paymasterAndData":"0x","preVerificationGas":"111315","safe":"0xfef608d14c104ecc10e610cff81759378338292e","validAfter":"0","validUntil":"4102444800","verificationGasLimit":"2000000"},"op":"eip712","primaryType":"SafeOp","types":{"SafeOp":[{"name":"safe","type":"address"},{"name":"nonce","type":"uint256"},{"name":"initCode","type":"bytes"},{"name":"callData","type":"bytes"},{"name":"verificationGasLimit","type":"uint128"},{"name":"callGasLimit","type":"uint128"},{"name":"preVerificationGas","type":"uint256"},{"name":"maxPriorityFeePerGas","type":"uint128"},{"name":"maxFeePerGas","type":"uint128"},{"name":"paymasterAndData","type":"bytes"},{"name":"validAfter","type":"uint48"},{"name":"validUntil","type":"uint48"},{"name":"entryPoint","type":"address"}]}},"credentials":[{"id":"0xd8f46c5821cad85dfdc49e44f71c3167"}],"expect":"0xec046fd9dda9622b0aba0ff9bcbb70d8a7a79ddc50232a0771c99599c74c5e28"},"rpId":"getvela.app","v":1}
```

`requestHash` `0x61feb8e9343dde3f1174ef884c01bc7331f09a3cd845579fc77afbf825db7742`. The link:

```text
https://signthis.getvela.app/b/624cc5a61d77c893e058363f7b51bd8f0b465396b88aa7fdbfcc82d8dd5e131f/sign.html#r=eyJjbGFpbXMiOnsicmVxdWVzdGVyIjoiRXhhbXBsZSBhZ2VudCJ9LCJpZCI6IjB4YjdhOTkzYTVhOWI5MTBlZmVlZWMyNmY2YWNiODJlNTAiLCJtZXRob2QiOiJnZXQiLCJwYXJhbXMiOnsiY2hhbGxlbmdlIjp7ImRvbWFpbiI6eyJjaGFpbklkIjo4NDUzLCJ2ZXJpZnlpbmdDb250cmFjdCI6IjB4NzVjZjExNDY3OTM3Y2UzZjJmMzU3Y2UyNGZmYzNkYmY4ZmQ1YzIyNiJ9LCJtZXNzYWdlIjp7ImNhbGxEYXRhIjoiMHg3YmIzNzQyODAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDM4ODY5YmY2NmE2MWNmNmJkYjk5NmE2YWU0MGQ1ODUzZmQ0M2I1MjYwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDA4MDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDEwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMTg0OGQ4MGZmMGEwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDIwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDEzMjAwODMzNTg5ZmNkNmVkYjZlMDhmNGM3YzMyZDRmNzFiNTRiZGEwMjkxMzAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDQ0YTkwNTljYmIwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMTdkNzg0MDAwODMzNTg5ZmNkNmVkYjZlMDhmNGM3YzMyZDRmNzFiNTRiZGEwMjkxMzAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDQ0YTkwNTljYmIwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAzZTU5MjkyZTE4NDE3ZjgxNDExMmY3MzFlNzE2MzUzNGM2ZDJmZTNjMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAxMTBkMzAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMCIsImNhbGxHYXNMaW1pdCI6IjEwMDAwMCIsImVudHJ5UG9pbnQiOiIweDAwMDAwMDAwNzE3MjdkZTIyZTVlOWQ4YmFmMGVkYWM2ZjM3ZGEwMzIiLCJpbml0Q29kZSI6IjB4NGUxZGNmN2FkNGU0NjBjZmQzMDc5MWNjYzRmOWM4YTRmODIwZWM2NzE2ODhmMGI5MDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMjlmY2I0M2I0NjUzMWJjYTAwM2RkYzhmY2I2N2ZmZTkxOTAwYzc2MjAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwNjBlMzVkYzIzODc4OTQ4MWY4YzFhZmYxMTQyOWQ1MTI5NWE5MzMwZjQyODFmOGQ5NDFlNzE3YmIyZDlkZjUxNjgzMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDM0NGI2M2U4MDBkMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDEwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDEwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAzODg2OWJmNjZhNjFjZjZiZGI5OTZhNmFlNDBkNTg1M2ZkNDNiNTI2MDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDE0MDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDc1Y2YxMTQ2NzkzN2NlM2YyZjM1N2NlMjRmZmMzZGJmOGZkNWMyMjYwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAxMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwOTRhNGY2YWZmYmQ4OTc1OTUxMTQyYzM5OTlhZWFiN2VjZWU1NTVjMjAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAxYzQ4ZDgwZmYwYTAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMjAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMTcyMDEyZGQ2OGIwMDdiNDZmYmU5MWI5YTdjM2VkYTVhN2ExMDYzY2I1YjQ3MDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwNjQ4ZDBkYzQ5ZjAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMjAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAxMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwNzVjZjExNDY3OTM3Y2UzZjJmMzU3Y2UyNGZmYzNkYmY4ZmQ1YzIyNjAxOTRhNGY2YWZmYmQ4OTc1OTUxMTQyYzM5OTlhZWFiN2VjZWU1NTVjMjAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDY0MGRkOTY5MmYwMzRmN2FmZTFlOWY5ZjJiM2JmZTdmY2I5ZGFlNDk0ZTlkNDE5NTkxYjU2MTdlODQwMjQwMmJhNDA1YjBmNzUyMGEwZGI2YTkxZTMzMzVlZjJlZWQzYjc3ODRkNzIwOTYwZGRiZTYzZjYzMDdmMWM4YThiYmU3ZTQ2OTA2MjU0ZTAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAxMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMCIsIm1heEZlZVBlckdhcyI6IjAiLCJtYXhQcmlvcml0eUZlZVBlckdhcyI6IjAiLCJub25jZSI6IjAiLCJwYXltYXN0ZXJBbmREYXRhIjoiMHgiLCJwcmVWZXJpZmljYXRpb25HYXMiOiIxMTEzMTUiLCJzYWZlIjoiMHhmZWY2MDhkMTRjMTA0ZWNjMTBlNjEwY2ZmODE3NTkzNzgzMzgyOTJlIiwidmFsaWRBZnRlciI6IjAiLCJ2YWxpZFVudGlsIjoiNDEwMjQ0NDgwMCIsInZlcmlmaWNhdGlvbkdhc0xpbWl0IjoiMjAwMDAwMCJ9LCJvcCI6ImVpcDcxMiIsInByaW1hcnlUeXBlIjoiU2FmZU9wIiwidHlwZXMiOnsiU2FmZU9wIjpbeyJuYW1lIjoic2FmZSIsInR5cGUiOiJhZGRyZXNzIn0seyJuYW1lIjoibm9uY2UiLCJ0eXBlIjoidWludDI1NiJ9LHsibmFtZSI6ImluaXRDb2RlIiwidHlwZSI6ImJ5dGVzIn0seyJuYW1lIjoiY2FsbERhdGEiLCJ0eXBlIjoiYnl0ZXMifSx7Im5hbWUiOiJ2ZXJpZmljYXRpb25HYXNMaW1pdCIsInR5cGUiOiJ1aW50MTI4In0seyJuYW1lIjoiY2FsbEdhc0xpbWl0IiwidHlwZSI6InVpbnQxMjgifSx7Im5hbWUiOiJwcmVWZXJpZmljYXRpb25HYXMiLCJ0eXBlIjoidWludDI1NiJ9LHsibmFtZSI6Im1heFByaW9yaXR5RmVlUGVyR2FzIiwidHlwZSI6InVpbnQxMjgifSx7Im5hbWUiOiJtYXhGZWVQZXJHYXMiLCJ0eXBlIjoidWludDEyOCJ9LHsibmFtZSI6InBheW1hc3RlckFuZERhdGEiLCJ0eXBlIjoiYnl0ZXMifSx7Im5hbWUiOiJ2YWxpZEFmdGVyIiwidHlwZSI6InVpbnQ0OCJ9LHsibmFtZSI6InZhbGlkVW50aWwiLCJ0eXBlIjoidWludDQ4In0seyJuYW1lIjoiZW50cnlQb2ludCIsInR5cGUiOiJhZGRyZXNzIn1dfX0sImNyZWRlbnRpYWxzIjpbeyJpZCI6IjB4ZDhmNDZjNTgyMWNhZDg1ZGZkYzQ5ZTQ0ZjcxYzMxNjcifV0sImV4cGVjdCI6IjB4ZWMwNDZmZDlkZGE5NjIyYjBhYmEwZmY5YmNiYjcwZDhhN2E3OWRkYzUwMjMyYTA3NzFjOTk1OTljNzRjNWUyOCJ9LCJycElkIjoiZ2V0dmVsYS5hcHAiLCJ2IjoxfQ
```

The page shows "Create an account" (Base's first operation of this account), "Send tokens 25 USDC" to `0x2222…2222`, "Send tokens 0.069843 USDC" to the relay's recipient, Base (8453), and the fingerprint. The answer:

```text
{"v":1,"id":"0xb7a993a5a9b910efeeec26f6acb82e50","requestHash":"0x61feb8e9343dde3f1174ef884c01bc7331f09a3cd845579fc77afbf825db7742","signer":{"version":"0x624cc5a61d77c893e058363f7b51bd8f0b465396b88aa7fdbfcc82d8dd5e131f","rpId":"getvela.app"},"result":{"challenge":"0xec046fd9dda9622b0aba0ff9bcbb70d8a7a79ddc50232a0771c99599c74c5e28","assertion":{"credentialId":"0xd8f46c5821cad85dfdc49e44f71c3167","authenticatorData":"0xa69533717b230610f14ea657c0bd8231dd6fc7b7108f1215a874fbb1d14df3490500000002","clientDataJSON":"0x7b2274797065223a22776562617574686e2e676574222c226368616c6c656e6765223a2237415276326432705969734b75675f35764c7477324b656e6e64785149796f4863636d566d63644d586967222c226f726967696e223a2268747470733a2f2f7369676e746869732e67657476656c612e617070222c2263726f73734f726967696e223a66616c73657d","signature":"0x3045022100bd07b1ebe948dc28fc929a4b3bdd07ec7492930989850acdd0f6dff01e7820a002205d21b1841799599bb95a7c5f39712577e8b152bdb5f58d797c9ca0d59e6f50e6","userHandle":"0x416c6963650033663163366239652d326434612d346338622d396137652d356236633764386539663031","attachment":"platform"}}}
```

`userOp.signature`:

```text
0x0000000000000000f486570000000000000000000000000094a4f6affbd8975951142c3999aeab7ecee555c20000000000000000000000000000000000000000000000000000000000000041000000000000000000000000000000000000000000000000000000000000000140000000000000000000000000000000000000000000000000000000000000008000000000000000000000000000000000000000000000000000000000000000e0bd07b1ebe948dc28fc929a4b3bdd07ec7492930989850acdd0f6dff01e7820a05d21b1841799599bb95a7c5f39712577e8b152bdb5f58d797c9ca0d59e6f50e60000000000000000000000000000000000000000000000000000000000000025a69533717b230610f14ea657c0bd8231dd6fc7b7108f1215a874fbb1d14df3490500000002000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000003b226f726967696e223a2268747470733a2f2f7369676e746869732e67657476656c612e617070222c2263726f73734f726967696e223a66616c73650000000000
```

Submitted, `POST https://vela-relay-cf.getvela.app/8453`:

```text
{"id":2,"jsonrpc":"2.0","method":"eth_sendUserOperation","params":[{"callData":"0x7bb3742800000000000000000000000038869bf66a61cf6bdb996a6ae40d5853fd43b52600000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000080000000000000000000000000000000000000000000000000000000000000000100000000000000000000000000000000000000000000000000000000000001848d80ff0a0000000000000000000000000000000000000000000000000000000000000020000000000000000000000000000000000000000000000000000000000000013200833589fcd6edb6e08f4c7c32d4f71b54bda0291300000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000044a9059cbb000000000000000000000000222222222222222222222222222222222222222200000000000000000000000000000000000000000000000000000000017d784000833589fcd6edb6e08f4c7c32d4f71b54bda0291300000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000044a9059cbb0000000000000000000000003e59292e18417f814112f731e7163534c6d2fe3c00000000000000000000000000000000000000000000000000000000000110d3000000000000000000000000000000000000000000000000000000000000000000000000000000000000","callGasLimit":"0x186a0","factory":"0x4e1dcf7ad4e460cfd30791ccc4f9c8a4f820ec67","factoryData":"0x1688f0b900000000000000000000000029fcb43b46531bca003ddc8fcb67ffe91900c7620000000000000000000000000000000000000000000000000000000000000060e35dc238789481f8c1aff11429d51295a9330f4281f8d941e717bb2d9df516830000000000000000000000000000000000000000000000000000000000000344b63e800d0000000000000000000000000000000000000000000000000000000000000100000000000000000000000000000000000000000000000000000000000000000100000000000000000000000038869bf66a61cf6bdb996a6ae40d5853fd43b526000000000000000000000000000000000000000000000000000000000000014000000000000000000000000075cf11467937ce3f2f357ce24ffc3dbf8fd5c226000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000100000000000000000000000094a4f6affbd8975951142c3999aeab7ecee555c200000000000000000000000000000000000000000000000000000000000001c48d80ff0a00000000000000000000000000000000000000000000000000000000000000200000000000000000000000000000000000000000000000000000000000000172012dd68b007b46fbe91b9a7c3eda5a7a1063cb5b47000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000648d0dc49f0000000000000000000000000000000000000000000000000000000000000020000000000000000000000000000000000000000000000000000000000000000100000000000000000000000075cf11467937ce3f2f357ce24ffc3dbf8fd5c2260194a4f6affbd8975951142c3999aeab7ecee555c2000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000640dd9692f034f7afe1e9f9f2b3bfe7fcb9dae494e9d419591b5617e8402402ba405b0f7520a0db6a91e3335ef2eed3b7784d720960ddbe63f6307f1c8a8bbe7e46906254e000000000000000000000000000000000000000000000000000000000000010000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000","maxFeePerGas":"0x0","maxPriorityFeePerGas":"0x0","nonce":"0x0","preVerificationGas":"0x1b2d3","sender":"0xfef608d14c104ecc10e610cff81759378338292e","signature":"0x0000000000000000f486570000000000000000000000000094a4f6affbd8975951142c3999aeab7ecee555c20000000000000000000000000000000000000000000000000000000000000041000000000000000000000000000000000000000000000000000000000000000140000000000000000000000000000000000000000000000000000000000000008000000000000000000000000000000000000000000000000000000000000000e0bd07b1ebe948dc28fc929a4b3bdd07ec7492930989850acdd0f6dff01e7820a05d21b1841799599bb95a7c5f39712577e8b152bdb5f58d797c9ca0d59e6f50e60000000000000000000000000000000000000000000000000000000000000025a69533717b230610f14ea657c0bd8231dd6fc7b7108f1215a874fbb1d14df3490500000002000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000003b226f726967696e223a2268747470733a2f2f7369676e746869732e67657476656c612e617070222c2263726f73734f726967696e223a66616c73650000000000","verificationGasLimit":"0x1e8480"},"0x0000000071727De22E5E9d8BAf0edAc6f37da032","standard"]}
```

The userOpHash is `0x0b067b8694725e27050512913031dc5e58b20f61f1c14883b349e240db240b22`, followed with

```text
{"id":3,"jsonrpc":"2.0","method":"eth_getUserOperationReceipt","params":["0x0b067b8694725e27050512913031dc5e58b20f61f1c14883b349e240db240b22"]}
```

and confirmed by its `UserOperationEvent` on Base before the agent tells Alice the 25 USDC were sent. The quote's rows were the coin and USDC, so those were the two assets the agent could offer her for the fee on Base.

**6. A message.** Alice asks for a message to be signed, "Hello from Alice". Nothing names a chain, so it is Ethereum's (1), where the account now has code. `originalHash` = EIP-191 of the text = `0xcefa11f54aa77bab0838e3c58d7d76bfc4c8a6d546c22c392f842970f0731f77`; the SafeMessage hash, domain `{chainId: 1, verifyingContract: 0xFEF608d14C104eCC10E610cFF81759378338292E}`, is `0xbaa0bb0317a3663bc4fc2e6d340d29449a9a4871e30255c84ce20e1ed660c8fd` (fingerprint `0xbaa0bb03`, an `eip712` challenge). The request:

```text
{"claims":{"requester":"Example agent"},"id":"0x07d90f1286f88ec576c9b61deda3dbdd","method":"get","params":{"challenge":{"domain":{"chainId":1,"verifyingContract":"0xfef608d14c104ecc10e610cff81759378338292e"},"message":{"message":{"items":[{"type":"bytes32","value":{"message":"0x48656c6c6f2066726f6d20416c696365","op":"eip191"}}],"op":"abi"}},"op":"eip712","primaryType":"SafeMessage","types":{"SafeMessage":[{"name":"message","type":"bytes"}]}},"credentials":[{"id":"0xd8f46c5821cad85dfdc49e44f71c3167"}],"expect":"0xbaa0bb0317a3663bc4fc2e6d340d29449a9a4871e30255c84ce20e1ed660c8fd"},"rpId":"getvela.app","v":1}
```

`requestHash` `0x788e72469e9182b78ffdb53c4e77c7b1a49f7748238471803b7c11394cdd17ea`. The link:

```text
https://signthis.getvela.app/b/624cc5a61d77c893e058363f7b51bd8f0b465396b88aa7fdbfcc82d8dd5e131f/sign.html#r=eyJjbGFpbXMiOnsicmVxdWVzdGVyIjoiRXhhbXBsZSBhZ2VudCJ9LCJpZCI6IjB4MDdkOTBmMTI4NmY4OGVjNTc2YzliNjFkZWRhM2RiZGQiLCJtZXRob2QiOiJnZXQiLCJwYXJhbXMiOnsiY2hhbGxlbmdlIjp7ImRvbWFpbiI6eyJjaGFpbklkIjoxLCJ2ZXJpZnlpbmdDb250cmFjdCI6IjB4ZmVmNjA4ZDE0YzEwNGVjYzEwZTYxMGNmZjgxNzU5Mzc4MzM4MjkyZSJ9LCJtZXNzYWdlIjp7Im1lc3NhZ2UiOnsiaXRlbXMiOlt7InR5cGUiOiJieXRlczMyIiwidmFsdWUiOnsibWVzc2FnZSI6IjB4NDg2NTZjNmM2ZjIwNjY3MjZmNmQyMDQxNmM2OTYzNjUiLCJvcCI6ImVpcDE5MSJ9fV0sIm9wIjoiYWJpIn19LCJvcCI6ImVpcDcxMiIsInByaW1hcnlUeXBlIjoiU2FmZU1lc3NhZ2UiLCJ0eXBlcyI6eyJTYWZlTWVzc2FnZSI6W3sibmFtZSI6Im1lc3NhZ2UiLCJ0eXBlIjoiYnl0ZXMifV19fSwiY3JlZGVudGlhbHMiOlt7ImlkIjoiMHhkOGY0NmM1ODIxY2FkODVkZmRjNDllNDRmNzFjMzE2NyJ9XSwiZXhwZWN0IjoiMHhiYWEwYmIwMzE3YTM2NjNiYzRmYzJlNmQzNDBkMjk0NDlhOWE0ODcxZTMwMjU1Yzg0Y2UyMGUxZWQ2NjBjOGZkIn0sInJwSWQiOiJnZXR2ZWxhLmFwcCIsInYiOjF9
```

The page shows the text "Hello from Alice", the account and Ethereum (1), and the fingerprint. The answer:

```text
{"v":1,"id":"0x07d90f1286f88ec576c9b61deda3dbdd","requestHash":"0x788e72469e9182b78ffdb53c4e77c7b1a49f7748238471803b7c11394cdd17ea","signer":{"version":"0x624cc5a61d77c893e058363f7b51bd8f0b465396b88aa7fdbfcc82d8dd5e131f","rpId":"getvela.app"},"result":{"challenge":"0xbaa0bb0317a3663bc4fc2e6d340d29449a9a4871e30255c84ce20e1ed660c8fd","assertion":{"credentialId":"0xd8f46c5821cad85dfdc49e44f71c3167","authenticatorData":"0xa69533717b230610f14ea657c0bd8231dd6fc7b7108f1215a874fbb1d14df3490500000003","clientDataJSON":"0x7b2274797065223a22776562617574686e2e676574222c226368616c6c656e6765223a22757143374178656a5a6a76455f4335744e413070524a71615348486a416c5849544f494f48745a67795030222c226f726967696e223a2268747470733a2f2f7369676e746869732e67657476656c612e617070222c2263726f73734f726967696e223a66616c73657d","signature":"0x3044022045f9fd2e447a127072360bb9aeceee9e1bf0f29d25af43f90b6b9434b0dffc5c022011e2ea41b83146abfb156820075c0cc446c1318298dec43447a1a525b6cb50e8","userHandle":"0x416c6963650033663163366239652d326434612d346338622d396137652d356236633764386539663031","attachment":"platform"}}}
```

The checks hold. Encoded without the validity prefix, the EIP-1271 signature (`clientDataFields` `"origin":"https://signthis.getvela.app","crossOrigin":false`, verifier SafeWebAuthnSharedSigner) is

```text
0x00000000000000000000000094a4f6affbd8975951142c3999aeab7ecee555c20000000000000000000000000000000000000000000000000000000000000041000000000000000000000000000000000000000000000000000000000000000140000000000000000000000000000000000000000000000000000000000000008000000000000000000000000000000000000000000000000000000000000000e045f9fd2e447a127072360bb9aeceee9e1bf0f29d25af43f90b6b9434b0dffc5c11e2ea41b83146abfb156820075c0cc446c1318298dec43447a1a525b6cb50e80000000000000000000000000000000000000000000000000000000000000025a69533717b230610f14ea657c0bd8231dd6fc7b7108f1215a874fbb1d14df3490500000003000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000003b226f726967696e223a2268747470733a2f2f7369676e746869732e67657476656c612e617070222c2263726f73734f726967696e223a66616c73650000000000
```

The account has code on Ethereum, so that is the signature given. Checked on chain: `eth_call` to the account with

```text
0x1626ba7ecefa11f54aa77bab0838e3c58d7d76bfc4c8a6d546c22c392f842970f0731f77000000000000000000000000000000000000000000000000000000000000004000000000000000000000000000000000000000000000000000000000000001a100000000000000000000000094a4f6affbd8975951142c3999aeab7ecee555c20000000000000000000000000000000000000000000000000000000000000041000000000000000000000000000000000000000000000000000000000000000140000000000000000000000000000000000000000000000000000000000000008000000000000000000000000000000000000000000000000000000000000000e045f9fd2e447a127072360bb9aeceee9e1bf0f29d25af43f90b6b9434b0dffc5c11e2ea41b83146abfb156820075c0cc446c1318298dec43447a1a525b6cb50e80000000000000000000000000000000000000000000000000000000000000025a69533717b230610f14ea657c0bd8231dd6fc7b7108f1215a874fbb1d14df3490500000003000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000003b226f726967696e223a2268747470733a2f2f7369676e746869732e67657476656c612e617070222c2263726f73734f726967696e223a66616c7365000000000000000000000000000000000000000000000000000000000000000000000000
```

(`isValidSignature(originalHash, signature)`) answers `0x1626ba7e00000000000000000000000000000000000000000000000000000000`. Where the account has no code — on Ethereum before it was saved, or on a network where it is not deployed yet, under that network's own SafeMessage hash — the signature is given in ERC-6492's envelope; for this one:

```text
0x0000000000000000000000004e1dcf7ad4e460cfd30791ccc4f9c8a4f820ec670000000000000000000000000000000000000000000000000000000000000060000000000000000000000000000000000000000000000000000000000000048000000000000000000000000000000000000000000000000000000000000003e41688f0b900000000000000000000000029fcb43b46531bca003ddc8fcb67ffe91900c7620000000000000000000000000000000000000000000000000000000000000060e35dc238789481f8c1aff11429d51295a9330f4281f8d941e717bb2d9df516830000000000000000000000000000000000000000000000000000000000000344b63e800d0000000000000000000000000000000000000000000000000000000000000100000000000000000000000000000000000000000000000000000000000000000100000000000000000000000038869bf66a61cf6bdb996a6ae40d5853fd43b526000000000000000000000000000000000000000000000000000000000000014000000000000000000000000075cf11467937ce3f2f357ce24ffc3dbf8fd5c226000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000100000000000000000000000094a4f6affbd8975951142c3999aeab7ecee555c200000000000000000000000000000000000000000000000000000000000001c48d80ff0a00000000000000000000000000000000000000000000000000000000000000200000000000000000000000000000000000000000000000000000000000000172012dd68b007b46fbe91b9a7c3eda5a7a1063cb5b47000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000648d0dc49f0000000000000000000000000000000000000000000000000000000000000020000000000000000000000000000000000000000000000000000000000000000100000000000000000000000075cf11467937ce3f2f357ce24ffc3dbf8fd5c2260194a4f6affbd8975951142c3999aeab7ecee555c2000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000640dd9692f034f7afe1e9f9f2b3bfe7fcb9dae494e9d419591b5617e8402402ba405b0f7520a0db6a91e3335ef2eed3b7784d720960ddbe63f6307f1c8a8bbe7e46906254e0000000000000000000000000000000000000000000000000000000000000100000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000001a100000000000000000000000094a4f6affbd8975951142c3999aeab7ecee555c20000000000000000000000000000000000000000000000000000000000000041000000000000000000000000000000000000000000000000000000000000000140000000000000000000000000000000000000000000000000000000000000008000000000000000000000000000000000000000000000000000000000000000e045f9fd2e447a127072360bb9aeceee9e1bf0f29d25af43f90b6b9434b0dffc5c11e2ea41b83146abfb156820075c0cc446c1318298dec43447a1a525b6cb50e80000000000000000000000000000000000000000000000000000000000000025a69533717b230610f14ea657c0bd8231dd6fc7b7108f1215a874fbb1d14df3490500000003000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000003b226f726967696e223a2268747470733a2f2f7369676e746869732e67657476656c612e617070222c2263726f73734f726967696e223a66616c73650000000000000000000000000000000000000000000000000000000000000000000000006492649264926492649264926492649264926492649264926492649264926492
```

**The record** the agent keeps (`walkthrough.record`), and from which, after a restart, it re-derives the address and re-reads "saved" with `eth_getCode` on Ethereum (its keccak256 must be `0xd7d408ebcd99b2b70be43e20253d6d92a8ea8fab29bd3be7f55b10032331fb4c`):

```text
{"address":"0xFEF608d14C104eCC10E610cFF81759378338292E","checkSaved":{"chainId":1,"codeKeccak256":"0xd7d408ebcd99b2b70be43e20253d6d92a8ea8fab29bd3be7f55b10032331fb4c","method":"eth_getCode","params":["0xFEF608d14C104eCC10E610cFF81759378338292E","latest"]},"keys":[{"credentialId":"0xd8f46c5821cad85dfdc49e44f71c3167","key0":true,"name":"Alice","publicKey":"0x04034f7afe1e9f9f2b3bfe7fcb9dae494e9d419591b5617e8402402ba405b0f7520a0db6a91e3335ef2eed3b7784d720960ddbe63f6307f1c8a8bbe7e46906254e"}],"rpId":"getvela.app","saltNonce":"0xe35dc238789481f8c1aff11429d51295a9330f4281f8d941e717bb2d9df51683","savedOnEthereum":{"transactionHash":"0xeef3b7531a87eee2c6685a409e191759a2ed26269e0ab22f81b41f0dddaa1a2f","userOpHash":"0x78d5cc92090fbee90ed28391ff938abcdb1bac68752f5c97a02c8cd217f4b908"},"signThisEndpoint":"https://signthis.getvela.app","signThisEndpoints":["https://signthis.getvela.app"]}
```

_Not part of this specification:_ Vela tests this walkthrough with a harness of its own, `scripts/spec/agent-acceptance` (forks of Ethereum and Base, a local relay, SignThis at three origins, a person who signs with a virtual passkey). Its self-test executes this example's two operations as they are, finds the deploying transaction by its events, and checks the message signature with the account on chain. An agent needs nothing from it.

---

## Later technical appendices

When the cryptographic algorithm, the Safe contract version, or any other specification that affects the independent implementation of accounts changes, a new technical appendix is appended.

A new appendix must state its scope, how it differs from the historical specifications, its compatibility, the conditions for migration, and its verification results.

Historical specifications are always kept.

---

## Closing

The sustainability Vela seeks is not that its developers must always be there, but that people's accounts do not need them to be.

Vela's goal is not to be a wallet you can never leave, but a wallet you can leave at any time.

**People own the accounts; developers provide the tools.**

**An account's lifetime should not be bounded by its developers' lifetime.**

---

Vela

[https://getvela.app/](https://getvela.app/)
