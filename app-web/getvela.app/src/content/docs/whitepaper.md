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

**Delivery:** Building a transaction is separated from authorizing it; an independent, trusted signing environment verifies what is actually signed, and states plainly what cannot be verified.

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

This appendix describes every account the Vela client creates and uses as of 14 December 2026 (branch `feat/slim-vela`). Its prose gives every normative value; the same values are kept in machine-readable form in `docs/spec/VELA-ACCOUNT-001/parameters.json`, and the test vectors in `docs/spec/VELA-ACCOUNT-001/vectors.json`. Both files are generated and checked by the Vela core: if the code uses any other value, continuous integration fails (see A.11). Every address is the same on every network; every byte string is hexadecimal.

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

**RP ID.**

- Wallets created through getvela.app: rpId = `getvela.app`. The web wallet runs on `getvela.app` (the rule: `service_defaults::web_relying_party_id`) and signs in SignThis: its page `https://signthis.getvela.app`, a host under `getvela.app`, or SignThis's Chrome extension, which uses `getvela.app` as its rpId by virtue of the host permission for `https://getvela.app/*`.
- A domain of one's own: until 14 December 2026, Vela's Chrome extension (since retired) let a person give a wallet a domain of their own before its first key. Every passkey of such a wallet belongs to that domain; the web wallet signs for it through a SignThis deployment on that domain.
- A copy of the web wallet deployed on another host uses its own host name as rpId (its passkeys are not getvela.app's); local development uses `localhost`.
- A SignThis endpoint can sign only for an account whose rpId is its host or a suffix of it (the WebAuthn rule).

**Creation parameters.** `pubKeyCredParams` is only `[{type: "public-key", alg: -7}]` (no RS256: an RSA credential cannot be verified on chain); `authenticatorSelection`: `residentKey: "required"`, `requireResidentKey: true`, `userVerification: "required"`, plus the `authenticatorAttachment` and `hints` for the place the person chose; `attestation: "direct"`; `extensions: {credProps: true}`, and `credProps.rk === false` is refused; `excludeCredentials` holds the wallet's keys created before. `user.id` = `UTF8(name) ‖ 0x00 ‖ UTF8(uuid-v4)`, `user.name` = `user.displayName` = name. The uuid is minted per key and does not tell wallets apart. A name is at most 27 bytes, so `user.id` stays within WebAuthn's 64 bytes (SignThis uses 16 random bytes instead when it would exceed 64).

**User verification.** Both creating and signing ask `userVerification: "required"`; the contracts require the UV bit (A.1).

**Credential IDs.** A credential ID is not on chain and plays no part in the address. The client keeps it locally with the public key in the account record, puts it in `allowCredentials` when signing, and uses it to choose the verifier (A.7). Every credential is discoverable, so losing a credential ID does no harm: a get with an empty `allowCredentials` lets the authenticator list the passkeys it has.

**Authenticator data.** `rpIdHash(32) ‖ flags(1) ‖ signCount(4) ‖ [extensions]`, at least 37 bytes. rpIdHash = `sha256(rpId)`. The flags must include UV (`0x04`), and normally include UP (`0x01`). The contracts use the bytes as they are.

**Client data.** clientDataJSON must begin with `{"type":"webauthn.get","challenge":"` and end with `}` (the WebAuthn Level 2 serialization, which every major browser follows). clientDataFields is all the text after the closing quote of the challenge value and the comma after it, up to but not including the final `}` — for example `"origin":"https://signthis.getvela.app","crossOrigin":false` — and may not be empty.

**Challenge.** A transaction: the SafeOp hash. A message (EIP-1271, ERC-6492): the SafeMessage hash. Both are 32 bytes and appear in clientDataJSON as base64url without padding. The challenge of a sign-in or a key recovery is a one-time random value or a recipe the Vela core builds (SignThis SPEC §3.1), and authorizes no transaction.

**Independent access to a credential.** Any WebAuthn client that can call `navigator.credentials.get` with the account's rpId can use the passkey: a page on that domain, or a Chromium extension holding a host permission for it (SignThis's extension with its rpId set to that domain). The contracts do not check the origin, so any assertion that satisfies A.1 is valid.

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

**Proxy.** SafeProxy v1.4.1, created by the factory. Its creation code is `SafeProxyFactory.proxyCreationCode()`, keccak256 = `0x1856e0ee08399d74e0ea0b03adca210aeade6f748969ac023cdcb4dd62dcaf5f`. A deployed account's runtime code hashes to `0xd7d408ebcd99b2b70be43e20253d6d92a8ea8fab29bd3be7f55b10032331fb4c`.

**Proxy factory.** SafeProxyFactory v1.4.1, `createProxyWithNonce(address _singleton, bytes initializer, uint256 saltNonce)` (selector `0x1688f0b9`).

**Fallback handler.** Safe4337Module itself (it inherits Safe's CompatibilityFallbackHandler, so it provides both the ERC-4337 entry and EIP-1271 `isValidSignature`). Safe's separate CompatibilityFallbackHandler is not used.

**Initialization.** The account is initialized by `Safe.setup` (selector `0xb63e800d`) with:

| Parameter                                    | Value                                                                          |
| -------------------------------------------- | ------------------------------------------------------------------------------ |
| `_owners`                                    | `[SafeWebAuthnSharedSigner, signerProxy(k₁), …, signerProxy(kₙ₋₁)]` (A.4, A.5) |
| `_threshold`                                 | `1`                                                                            |
| `to`                                         | MultiSend `0x38869bf66a61cF6bDB996A6aE40D5853Fd43B526`                         |
| `data`                                       | `multiSend(bytes)` (`0x8d80ff0a`), contents below                              |
| `fallbackHandler`                            | Safe4337Module                                                                 |
| `paymentToken`, `payment`, `paymentReceiver` | `0`, `0`, `0`                                                                  |

Each MultiSend sub-transaction is encoded `operation(1) ‖ to(20) ‖ value(32) ‖ dataLength(32) ‖ data`, in this order:

1. DELEGATECALL (1) SafeModuleSetup `enableModules([Safe4337Module])` (`0x8d0dc49f`);
2. DELEGATECALL (1) SafeWebAuthnSharedSigner `configure((x₀, y₀, 0x100))` (`0x0dd9692f`), which writes key 0 into the account's own storage;
3. for each further key kᵢ (in founding order): CALL (0) SafeWebAuthnSignerFactory `createSigner(xᵢ, yᵢ, 0x100)` (`0x0d2f0489`), which deploys that key's signer proxy in the same transaction.

Every value is 0. ABI head: owners offset `0x100`, data offset `0x120 + 32·N` (N keys). The complete setupData is in the test vectors.

**Owner management.** The owners are fixed at creation: one per founding key, 1 to 7 of them. The Vela client never adds, removes or replaces an owner, and refuses any such self-call a dApp asks for (A.10).

**Threshold.** Fixed at 1: any one key alone can authorize anything, so every key is full control of the account.

**Modules and guard.** The only enabled module is Safe4337Module (which executes only what the EntryPoint passes on after the account's signature check succeeded); no guard is set (the guard slot `0x4a204f620c8c5ccdca3fd54d003badd85ba500436a431f0cbda4f558c93c34c8` is 0); the fallback handler slot `0x6c9a6c4a39284e37ed1cf53d337577d14212a4870fb976a4366c693b939918d5` holds Safe4337Module.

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

**Signer address.** `signerProxy(x, y) = CREATE2(SafeWebAuthnSignerFactory, salt = 0x00…00, keccak256(proxyCreationCode ‖ abi.encode(SafeWebAuthnSignerSingleton, x, y, uint256(0x100))))`, that is `getSigner(x, y, 0x100)`. The proxy's creation code is 437 bytes, keccak256 = `0x0d5fd9a924d7d85f619f05d25772216efaf637e818a5ac0dfea06c4373eabbcc`; it is contained in the factory's runtime code at offset `0x675` (solc 0.8.26; not the one in the npm package `@safe-global/safe-passkey` 0.2.0).

**Binding a key to its signer.** Shared signer: the configuration in the account's storage binds the key to the account. Proxy: the proxy's address itself commits to (x, y, verifiers). verifiers is always `0x100`.

**EIP-1271 interface.** Both signers implement `isValidSignature(bytes data, bytes signature)` (returns `0x20c13b0b`; the message is `keccak256(data)`) and `isValidSignature(bytes32 message, bytes signature)` (returns `0x1626ba7e`). Safe v1.4.1's `checkSignatures` calls the former, so the challenge a signer verifies is the EIP-712 hash of the SafeOp or SafeMessage. The signature payload is `abi.encode(bytes authenticatorData, string clientDataFields, uint256 r, uint256 s)`.

**P-256 verification.** See A.1: only the P256VERIFY precompile at `0x100`, with the UV bit required.

**Addresses and bytecode hashes.** See the table above. SafeWebAuthnSignerFactory and SafeWebAuthnSignerSingleton are present on every network listed in A.6.

### A.5 Computing the account address

**Deterministic deployment.** CREATE2, performed by SafeProxyFactory in `createProxyWithNonce`.

**Factory address.** `0x4e1DCf7AD4e460CfD30791CCC4F9c8a4f820ec67`.

**Founding order.** Key 0 is the wallet's first key at creation, and keeps its place; the other keys are sorted ascending by `x ‖ y` (32 bytes big-endian each). A repeated key is refused (`setup` would revert with GS203/GS204 while CREATE2 still commits to that initializer: an address nothing can ever deploy). At least 1 key, at most 7. Key 0 is the only degree of freedom: the same keys with another key as key 0 make another account.

**Initialization data.** The setupData of A.3.

**Salt.** `saltNonce = keccak256(x₀ ‖ y₀ ‖ x₁ ‖ y₁ ‖ … ‖ xₙ₋₁ ‖ yₙ₋₁)` in founding order, 32 bytes each. The CREATE2 salt inside the factory = `keccak256(keccak256(setupData) ‖ saltNonce)`.

**Init code.** ERC-4337 `initCode = SafeProxyFactory ‖` the calldata of `createProxyWithNonce(SafeL2, setupData, saltNonce)`; on the v0.7 wire it is split into `factory` and `factoryData`.

**The address formula.**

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

**The Ethereum record (saving to Ethereum).** The account's first UserOperation on Ethereum (chain 1), whatever it does, deploys the account; from then on Ethereum's state is the record of the account's configuration: `getOwners()`, the shared signer's `getConfiguration(account)`, each proxy's `getConfiguration()`. An account is _recoverable_ only from then on (5.7).

**The rule for every client.** A client MUST NOT submit a UserOperation that carries initCode on any chain other than Ethereum (chain id 1) while the sender has no code on Ethereum. "Has code" is read as the second rule below says; unknown counts as no code. The Vela relay refuses such an operation too, as defence in depth: it reads `eth_getCode(sender)` on chain 1 through its own Ethereum RPC and answers `-32040` when there is no code, `-32041` when it cannot read Ethereum, never admitting on a guess (VELA-RELAY-API-001 §5.4, `ethereum_record::needs_ethereum_record`). A client must not rely on that guard: another relay, or anyone calling `EntryPoint.handleOps` directly, will not refuse.

The Vela client's rules:

- While Ethereum holds no code for the account, it may send only on Ethereum; a send on any other network is refused with the reason (`activation::submit_gate`). Message signatures are not limited (an undeployed account signs through ERC-6492).
- Whether the account is deployed on Ethereum is confirmed by `eth_getCode` from two independent providers, or by the receipt of the account's own deploying operation (with the EntryPoint's `AccountDeployed` event); one provider's word alone is "unknown", and unknown never counts as deployed.
- On another network, the initCode is built from the key set read from Ethereum and checked to derive the account's address; if it does not, nothing is sent (`safe_config::key_set_step`, `user_op::init_code_for_account`).

**The deployment transaction.** A UserOperation carrying initCode (A.7), submitted through `EntryPoint.handleOps` by a bundler, or by any externally owned account calling `handleOps` directly.

**Verifying a deployment.** The keccak256 of `eth_getCode(account)` is `0xd7d408ebcd99b2b70be43e20253d6d92a8ea8fab29bd3be7f55b10032331fb4c`; storage slot 0 is SafeL2; `getThreshold()` = 1; `getModulesPaginated(0x1, 10)` = `[Safe4337Module]`; the fallback handler slot holds Safe4337Module; the guard slot is 0; each owner's key, read as in A.4, derives (A.5) the account's address.

### A.7 Transactions and signatures

**The transaction.** An ERC-4337 v0.7 UserOperation:

| Field                                                        | Value                                                                                                                                                                                                |
| ------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sender`                                                     | the account's address                                                                                                                                                                                |
| `nonce`                                                      | `EntryPoint.getNonce(sender, 0)` (key 0)                                                                                                                                                             |
| `factory`, `factoryData`                                     | the two parts of initCode while undeployed; otherwise omitted                                                                                                                                        |
| `callData`                                                   | one call: `executeUserOp(to, value, data, 0)` (`0x7bb37428`); several: `executeUserOp(MultiSend, 0, multiSend(packed), 1)`, each sub-transaction a CALL (operation 0). MultiSendCallOnly is not used |
| `callGasLimit`, `verificationGasLimit`, `preVerificationGas` | from the bundler's estimate (Vela's rule: `user_op::in_band_gas_limits`)                                                                                                                             |
| `maxFeePerGas`, `maxPriorityFeePerGas`                       | 0 through the Vela relay (see gas payment below)                                                                                                                                                     |
| paymaster fields                                             | not used                                                                                                                                                                                             |
| `signature`                                                  | see below                                                                                                                                                                                            |

**The hash.** The SafeOp hash that is signed is an EIP-712 hash, domain `EIP712Domain(uint256 chainId,address verifyingContract)` with `verifyingContract` = Safe4337Module, of the type:

```text
SafeOp(address safe,uint256 nonce,bytes initCode,bytes callData,uint128 verificationGasLimit,uint128 callGasLimit,uint256 preVerificationGas,uint128 maxPriorityFeePerGas,uint128 maxFeePerGas,bytes paymasterAndData,uint48 validAfter,uint48 validUntil,address entryPoint)
```

where `initCode` is `factory ‖ factoryData` (empty when there is none), `paymasterAndData` is empty, and `entryPoint` is the EntryPoint v0.7. Vela signs with `validAfter = 0` and `validUntil = now + 1800 seconds`, and never signs an operation that does not expire. The EntryPoint's own userOpHash (used to follow an operation) is v0.7's `getUserOpHash`, which is not the SafeOp hash.

**The WebAuthn challenge.** challenge = the SafeOp hash (32 bytes). A site's message (`personal_sign`, EIP-712) is first wrapped as a SafeMessage by Safe4337Module's `isValidSignature` rule: `keccak256(0x1901 ‖ domainSeparator(chainId, account) ‖ keccak256(abi.encode(keccak256("SafeMessage(bytes message)"), keccak256(abi.encode(bytes32 originalHash)))))`, and the challenge is that hash.

**Signature encoding.**

```text
userOp.signature  = validAfter(6) ‖ validUntil(6) ‖ contractSignature
contractSignature = r(32) ‖ s(32) ‖ v(1) ‖ dataLength(32) ‖ data
  r    = the verifier's address, left-padded: SafeWebAuthnSharedSigner for key 0, the key's signer proxy otherwise
  s    = 65 (the offset of the dynamic part; holds only because there is exactly one signature)
  v    = 0 (a contract signature)
  data = abi.encode(bytes authenticatorData, string clientDataFields, uint256 r, uint256 s)
```

validAfter and validUntil are 6 bytes big-endian, and are part of the SafeOp hash. An EIP-1271 message signature is the `contractSignature` without the first 12 bytes; while the account is undeployed it is wrapped per ERC-6492 as `abi.encode(SafeProxyFactory, the createProxyWithNonce calldata, contractSignature) ‖ 0x6492…6492`.

**Several owners.** The threshold is 1, so there is exactly one signature, from the verifier of the key that signed (the shared signer or that key's proxy).

**Submission and execution.** The EntryPoint calls `validateUserOp` on the account (through the fallback, Safe4337Module): the module takes the validity window from the signature's first 12 bytes, computes the SafeOp hash and calls `Safe.checkSignatures`; when that passes, the EntryPoint calls `executeUserOp`. An operation outside its window is refused by the EntryPoint (AA22).

**Gas payment.** The account pays from its own balance; Vela sponsors nothing. Through the Vela relay the fee is paid "in band": `maxFeePerGas = maxPriorityFeePerGas = 0`, and the last call of the batch is a plain CALL to the `recipient` of the relay's quote (a native-coin transfer, or `transfer(recipient, amount)` of USDC, USDT, DAI, PYUSD and the like; pathUSD on Tempo, a network a person can add). The relay's pricing rule (`services/vela-relay/docs/fees.md`): what it requires = `max(markup × settlementGas × cap price, the minimum fee of $0.01)`; the client pays `settlementGas × inBandFeePerGas[speed tier]`, and at least the quote's `minimumAmount`. The Vela client refuses a quote above three times its own reading of the chain. Without the relay, any externally owned account can call `EntryPoint.handleOps` directly, and then no fee call is needed.

### A.8 Services and communication

**The interface specifications.** Each service a Vela account depends on, or may use, has a fixed interface specification with an identifier of its own, versioned and append-only like this appendix, kept in `docs/spec/` beside the account specification: a plain summary, the normative rules, a machine-readable schema, worked examples with real values, and its security notes. Each implementation, and the clients in this repository, are tested against it on every change.

| Identifier            | Interface                                                                                                                           | Machine-readable                                                            |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| VELA-RELAY-API-001    | Vela Relay's JSON-RPC: the bundler methods, the in-band fee, the Ethereum record guard, errors, REST, transport                     | `docs/spec/VELA-RELAY-API-001/openrpc.json` (OpenRPC)                       |
| SIGNTHIS-PROTOCOL-001 | SignThis protocol v1: requests, the recipe, channels, the answer, versions and identities, the checks a requester applies           | `docs/spec/SIGNTHIS-PROTOCOL-001/request.schema.json`, `answer.schema.json` |
| ELUME-API-001         | Elume's HTTP API: inspect, explain, account and points, client credentials by EIP-4361 (optional; the Vela wallet does not call it) | `docs/spec/ELUME-API-001/openapi.json` (OpenAPI)                            |

**Bundler and relay interface** (normative: VELA-RELAY-API-001). The Vela relay (default `https://vela-relay-cf.getvela.app`), JSON-RPC 2.0, `POST {relay}/{chainId}`; the header `x-vela-rpc-url` tells the relay which RPC to read the chain through. The methods the client uses:

| Method                             | Params                    | Answer                                                                                                                                             |
| ---------------------------------- | ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `vela_getInBandGasQuote`           | `[{safeAddress}]`         | one row per fee asset: `asset` (native/erc20), `recipient`, `feeToken`, `balance`, `decimals`, `symbol`, `usdBalance`, `usdPrice`, `minimumAmount` |
| `pimlico_getUserOperationGasPrice` | `[]`                      | each speed tier's `maxFeePerGas`, `maxPriorityFeePerGas`, `inBandFeePerGas`                                                                        |
| `eth_estimateUserOperationGas`     | `[op, entryPoint]`        | `verificationGasLimit`, `callGasLimit`, `preVerificationGas`, `settlementGas`                                                                      |
| `eth_sendUserOperation`            | `[op, entryPoint, tier?]` | the userOpHash                                                                                                                                     |
| `eth_getUserOperationReceipt`      | `[userOpHash]`            | the receipt                                                                                                                                        |

REST: `GET /v1/treasury/{chainId}`, `GET /v1/account/{chainId}/{safe}`. An op is v0.7's unpacked JSON (numbers in hex), and the relay refuses unknown fields. An operation carrying initCode on a chain other than 1 while the sender has no code on Ethereum is refused (A.6; `-32040`, or `-32041` when Ethereum cannot be read). The signature an estimate carries must have the real signature's length (the client uses a 37-byte authenticatorData with flags `0x05` and dummy r and s).

**RPC interface.** The chain is read through public RPCs (the network list is built into the client, see `scripts/chain-rpcs.json`) or the person's own node: `eth_getCode`, `eth_call` (`getNonce`, `getOwners`, `getConfiguration`, balances), `eth_getLogs` (UserOperationEvent, topic `0x49628fd1471006c1482da88028e9ce4dbb080b815c9b0344d39e5a8e6ec1419f`).

**The protocol that has to be followed: SignThis** (normative: SIGNTHIS-PROTOCOL-001, whose text is `services/signthis/SPEC.md`, `CHANNELS.md` and `DEPLOY.md`, protocol v1). Every signature the web wallet makes is confirmed in SignThis. A request says what the challenge is made of (a recipe); the page builds the challenge itself, compares it with `expect`, shows every part, and signs. Vela opens only a verified page: it fetches `<origin>/b/<H>/sign.html` (no cache, no credentials, no redirects) and its SHA-256 must be a pinned version H: `624cc5a61d77c893e058363f7b51bd8f0b465396b88aa7fdbfcc82d8dd5e131f` (SignThis `25768ce`, the version opened) or `3226f51ea3223bd6b89af56cb2e9061fdcaa4f302c63467b993b12609bff6895` (`d405c34`). An answer is accepted only when all five hold: `requestHash` and `id` are this request's; `signer.version` is a pinned version and `signer.rpId` is the request's rpId; clientDataJSON's challenge is the one the core computed itself, its `type` is right, and its `origin` is exactly the deployment the request was handed to; authenticatorData starts with `sha256(rpId)` and has the UV bit; the signature verifies under one of the account's keys. SignThis's Chrome extension id is `akjipodoldpmankbgdefhiljmfjeemhl`.

**Explanations (optional).** SignThis can hand a request to an explainer, Elume by default, which the person opens on its own page; Elume's HTTP API is ELUME-API-001. The Vela wallet never calls Elume, and nothing in an account depends on it.

**Deploying them yourself.**

- The relay: `services/vela-relay` (Docker: `compose.yaml`, with Redis and Iggy; a Cloudflare Worker version in `services/vela-relay/vela-relay-cf`). It reads each network's RPC from a chain directory (by default `https://ethereum-data.getvela.app`, replaceable with `VELA_RELAY_CHAIN_DIRECTORY_URL`) and native-coin prices from Binance.
- SignThis: `services/signthis/DEPLOY.md`. A page deployed under a domain can sign only for that domain's passkeys.
- The web wallet: `app-web/vela-wallet`. A web wallet deployed on another domain uses that domain's passkeys.
- SignThis's Chrome extension: `services/signthis` (`build-extension.ts`, reproducible; each Vela release attaches the package built from its commit).

**Replacing a service.** Settings → Service endpoints: the relay address can be any deployment; several SignThis endpoints can be added, and each is verified by the rules above before every signature (Vela's own included). An ordinary ERC-4337 bundler does not accept an operation with `maxFeePerGas = 0`, so it cannot stand in for the Vela relay directly; the alternatives are another deployment of the Vela relay, or an externally owned account calling `handleOps` itself.

### A.9 Independent clients and signing

**Finding an account.**

1. An account saved to Ethereum: from its address, read `getOwners()` on Ethereum; for an owner that is the shared signer call `getConfiguration(account)`, for every other owner its own `getConfiguration()`; the shared signer's key is key 0 and the others are sorted by `x ‖ y`; the derived address must equal the address given. An owner that is neither the shared signer nor a Vela proxy, or a derivation that does not match, is refused.
2. An account created before December 2026: read, read-only, the old key registry WebAuthnP256PublicKeyRegistry `0x94fD1A891EB6c5F340622Baf2F3A0cb70A941EA9` on Gnosis (chain 100), to which nothing is written any more. The ABI used: `hasEntry(bytes publicKey)`; `getGroupsOfKey(bytes publicKey, uint256 offset, uint256 limit, bool newestFirst)` → `(uint256 total, uint256[] unitIds)`; `getUnit(uint256)` → `(string rpId, bytes metadata, bytes groupPublicKey, bytes32 contentHash, uint32 memberCount, uint256 createdAt)`; `getGroupMembers(uint256 unitId, uint256 offset, uint256 limit, bool newestFirst)` → `(uint256 total, uint256[] ids, (bytes publicKey, bytes attestation, bytes credentialId, bytes authenticatorAttachment, bytes transports, uint256 createdAt)[])`. A public key argument is the 65 bytes `04 ‖ x ‖ y`; members are read in founding (ascending) order. The metadata is JSON whose `address` is only a claim: a unit is an account only when its members derive that address.
3. Recovering the public key from one passkey signature: a P-256 signature recovers at most two candidate keys; the address (one key: the candidate that derives it) or the registry tells which is the key.

**Reading an account's state.** `eth_getCode`; `getOwners()`, `getThreshold()`; the `getConfiguration` calls of A.4; `EntryPoint.getNonce(account, 0)`; the balances.

**Keeping and recovering the necessary information.** An account saved to Ethereum needs only its address and one passkey; everything else is on chain. A multi-key account not yet saved to Ethereum has its key set only in the browser that created it; if that is lost, the only way back is to use every one of the account's passkeys in turn while the client searches "subsets × candidates × key 0" for the set that derives the address (`safe_config::recover_founding_keys`). Keep: the account's address; and for a multi-key account not yet saved to Ethereum, every founding public key and which one is key 0. A passkey's `user.id` carries the wallet's name.

**Building a transaction independently.** Build the initCode, callData, SafeOp hash and signature by A.5 and A.7. `scripts/spec/independent-client.mjs` is an implementation written from this specification alone.

**Trusted signing environments.** SignThis: Vela's deployment, one's own, or SignThis's Chrome extension. Vela has no confirm screen of its own (its Chrome extension, which had one, was retired on 14 December 2026).

**Signing after the domain is gone.** A passkey whose rpId is `getvela.app` can be used in a Chromium-based browser through an extension holding a host permission for `getvela.app`: SignThis's extension (self-distributed, and buildable from source), with its rpId set to `getvela.app`. The browser decides whether an extension may use that rpId by its host permission, without contacting the domain. The extension signs what a requester hands it over postMessage; a copy of the web wallet served from any host is such a requester once its rpId is set to `getvela.app` (today the `__VELA_WEBAUTHN_PROXY_RPID__` setting of `app-web/vela-wallet/src/lib/onboarding/core/passkey.ts#relyingPartyId`).

**Submitting a transaction independently.** A self-deployed Vela relay; or any externally owned account holding the native coin, calling `EntryPoint.handleOps([op], beneficiary)` directly.

### A.10 Upgrading and migrating an account

**What the contracts provide.** Safe v1.4.1 lets an account call itself in an operation signed by a current key: `addOwnerWithThreshold`, `removeOwner`, `swapOwner`, `changeThreshold`, `enableModule`, `disableModule`, `setGuard`, `setFallbackHandler`. The shared signer's key can be replaced by DELEGATECALLing `configure` again; a new P-256 key gets a new signer proxy through `createSigner` and can then be added as an owner; any contract that implements EIP-1271 can be an owner.

**Adding and removing owners, replacing signers, changing the threshold.** Possible in the contracts (above). **The Vela client implements none of them today**: it has no way to replace a key; any such self-call a dApp asks for, and any DELEGATECALL inside a batch, is refused (`app::self_call_guard`); and once an account's owners change on chain, the key set read from Ethereum no longer derives the account's address, so Vela's sign-in and its deployment on other networks refuse it ("the keys were changed outside Vela").

**Migrating to another algorithm.** It needs a new signer contract (EIP-1271) and authenticators that support the new algorithm; an algorithm WebAuthn authenticators cannot produce today has to wait for them. The current signers can use only the P256VERIFY precompile at `0x100`.

**When the Safe contract can be upgraded.** The singleton a proxy points to can be changed only by the account itself, through a DELEGATECALL to a migration contract that the account authorizes; the Vela client does not implement it, and refuses it from a dApp.

**When the address is kept.** On a network where the account is deployed, replacing owners does not change its address. But the address forever commits to the founding setupData: on any network where the account is **not yet deployed**, anyone can deploy it with the founding initCode, and what takes effect there are the **founding keys**. So replacing a key must be done on every network where the account is deployed, one by one; a replaced founding key stays valid on every network where the account is not yet deployed. If a founding key leaks, deploy the account on every network you mean to use and replace the key there as soon as possible, and do not receive assets on networks where it is not deployed.

**Upgrading across networks.** The account on each network is independent of the others; a change is not synchronized across networks. This specification takes the configuration on Ethereum as the record and requires it to derive the account's address; an account whose keys have been replaced no longer meets this specification, and a later appendix (VELA-ACCOUNT-002) has to define its rules.

### A.11 Verification

**Cryptographic, signer-address, account-address and transaction-signature test vectors.** `docs/spec/VELA-ACCOUNT-001/vectors.json`: seven test keys (their private keys are public: never send anything to their addresses on a real network); accounts of 1, 2, 3 and 7 keys (with complete setupData, saltNonce, CREATE2 salt, initCode and signer proxy addresses); two signer proxy addresses checked against `getSigner` on chain; a complete first UserOperation (the 3-key account `0x0eAfDd9B06F60bee238c3Aeaec02e9838237d92a`, on Ethereum, fee paid in band in ETH) with its SafeOp hash `0x1ddc37b0f5f729b97b7e3e996517e90928e95c5d3822bca8150e042bf20751dc` and EntryPoint userOpHash `0x8d2c584c352d7898cfe67250dda7adb9324534d1f1a7636c0371d8521f07d086`, and one WebAuthn assertion and signature encoding each for key 0 (the shared signer) and a further key (a signer proxy); the normalisation of a high s to low s; a SafeMessage hash; and two real accounts (Ethereum `0x88cCA0EeDbF2C4426110bbFc998F048689266894`, Gnosis `0x509eaA52ff83FCfa74148549EFb397B6B1dAe74a`) with the keys read from chain and the address derived from them.

**Specification and code held to each other (continuous integration).**

- `rust/crates/vela-core/tests/spec_account_001.rs`: every address, version, selector, type string, validity window, rpId and service default in parameters.json must equal what the core uses; vectors.json must be regenerated byte for byte by the core; the signatures in the vectors must verify.
- `app-web/vela-wallet/src/lib/services/spec-account-001.test.ts`: the contract addresses the web wallet uses, the signature it assembles in TypeScript (with the 12-byte validity prefix), the SafeOp and SafeMessage hashes, and the WebAuthn options it asks the browser for must equal the specification.
- `scripts/spec/independent-client.mjs`: an independent implementation written from this specification alone, which recomputes every vector offline and checks the relay requests it sends against VELA-RELAY-API-001 (110 items).
- The interface specifications: `scripts/spec/check-interface-specs.mjs` (their examples and schemas), and on both sides of each interface the relay's, SignThis's and Elume's own tests and the web wallet's (`app-web/vela-wallet/src/lib/services/spec-relay-api-001.test.ts`, `app-web/vela-wallet/src/lib/signing/spec-signthis-protocol-001.test.ts`).

**Contract deployment and permissions.** `scripts/spec/verify-account-001-onchain.mjs` (read-only).

**Known limits and results.** As of 14 December 2026. "Delivered" is used only for what was verified in practice.

| Principle                           | Verdict                       | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ----------------------------------- | ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 4.1 Cross-chain address consistency | Delivered (verified on chain) | Verified: the address formula contains no chain id; on all 12 supported networks (the six built-in networks and their testnets) every account contract, the signer factory included, has Ethereum's bytecode and the P256VERIFY precompile works, so the same founding keys give the same account, with every key able to sign; two real accounts derive their addresses from the keys read on chain. Limit: a network a person adds may lack the signer factory, and there a multi-key account can sign only with key 0 until someone deploys it (A.6).                                                                                                                                                                                                                                                                |
| 4.2 Service independence            | Partly delivered              | Verified: the relay, SignThis (its page and its Chrome extension) and the web wallet are all in this repository (MIT) and can be deployed by anyone; on 14 December 2026 a locally run relay, on a fork of Ethereum mainnet, put operations on chain. Limits: by default the relay depends on an outside chain directory (ethereum-data, not in this repository, replaceable) and Binance prices, and needs Redis and Iggy; the in-band fee protocol is Vela's own (specified as VELA-RELAY-API-001), so an ordinary bundler cannot stand in; the relay waits only 1 second for each upstream RPC call (not configurable).                                                                                                                                                                                              |
| 4.3 Contract standardization        | Delivered                     | No contract in the account is Vela's; the addresses match Safe's official deployment records; the bytecode hashes of SafeProxyFactory, SafeL2 and MultiSend equal the official published values.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 4.4 Key isolation                   | Delivered                     | Every owner of three real accounts is a WebAuthn signer, threshold 1, no other owner; the client obtains public keys and signatures only through `navigator.credentials`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 4.5 Domain independence             | Partly delivered              | Verified: in Chrome (virtual authenticator), SignThis's own extension, built from `services/signthis` at a version the core pins, signs with rpId `getvela.app` for an existing account while every request to `getvela.app` and its subdomains fails as an unresolvable name; the requester is a copy of the web wallet served from another host with its rpId set to `getvela.app`; the wallet's core accepts the answer, and the assertion verifies under the account's key (`app-web/vela-wallet/e2e/signthis-extension-domain.e2e.ts`, run on every pull request). Not verified: real platform authenticators (iCloud Keychain, Google Password Manager, security keys) on that path; browsers other than Chromium have no such path; setting a wallet copy's rpId is a developer setting, not yet a product path. |
| 4.6 Cryptographic agility           | Not yet delivered             | The contracts can replace signers (A.10), but the Vela client does not implement it and refuses an account whose keys were replaced; on undeployed networks the founding keys stay valid.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 4.7 Exclusive control               | Delivered (on chain)          | Three real accounts: owners are WebAuthn signers only, threshold 1, the only module is Safe4337Module, no guard, the fallback handler is Safe4337Module, the singleton is SafeL2; the developers have no role in any contract. Note: whoever controls the rpId's domain can serve a page that asks passkeys to sign, but a signature still needs the person's confirmation on their authenticator (5.5, 4.9).                                                                                                                                                                                                                                                                                                                                                                                                           |
| 4.8 Client independence             | Delivered (verified)          | A client written from this specification alone reproduced every vector; on a fork of Ethereum mainnet it deployed and used new 1-key and 2-key accounts (including a further key signing through its signer proxy), both by calling `handleOps` directly and through a locally deployed relay; the UserOperation in the vectors was accepted by the EntryPoint as it is.                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| 4.9 Informed authorization          | Partly delivered              | Every signature Vela makes is confirmed in SignThis — its page or its Chrome extension —, verified by its hash; the page builds the challenge itself and tells facts from claims; the wallet that builds a transaction has no confirm screen of its own (Vela's extension, the last that had one, was retired). Limit: the web wallet is served under the passkeys' domain (`wallet.getvela.app`), so a compromised build of it could ask the passkey to sign directly, bypassing SignThis; the authenticator's prompt then names the domain, not the transaction.                                                                                                                                                                                                                                                      |
| Developer Disappearance Test        | Not yet verified as a whole   | Each part has been verified on its own: the independent client, the self-run relay, signing through SignThis's extension with the domain gone (virtual authenticator). The four conditions have not yet been met in one test, nor with real authenticators. A multi-key account not yet saved to Ethereum depends on local data, or on using every one of its passkeys in turn.                                                                                                                                                                                                                                                                                                                                                                                                                                         |

**Independent service deployment, client compatibility and Developer Disappearance tests.** See the table above.

### A.12 References

- **Contract source code:** safe-global/safe-smart-account `v1.4.1`; safe-global/safe-modules `4337/v0.3.0` (Safe4337Module, SafeModuleSetup) and `passkey/v0.2.1` (SafeWebAuthnSharedSigner, SafeWebAuthnSignerFactory, SafeWebAuthnSignerSingleton, SafeWebAuthnSignerProxy); eth-infinitism/account-abstraction `v0.7.0` (EntryPoint); address records: safe-global/safe-deployments, safe-global/safe-modules-deployments.
- **Client source code:** `rust/crates/vela-core` (`safe.rs`, `user_op.rs`, `webauthn.rs`, `safe_config.rs`, `registry_chain.rs`, `signthis/`), `app-web/vela-wallet`.
- **Service source code:** `services/vela-relay`, `services/signthis`, `services/elume`.
- **Interface specifications:** VELA-RELAY-API-001 (`docs/spec/VELA-RELAY-API-001/`), SIGNTHIS-PROTOCOL-001 (`docs/spec/SIGNTHIS-PROTOCOL-001/`), ELUME-API-001 (`docs/spec/ELUME-API-001/`).
- **Build and deployment:** `services/vela-relay/README.md`, `services/signthis/DEPLOY.md`, `docs/RELEASING.md`.
- **Security audits:** the audit reports of the Safe contracts and modules are in their repositories; Vela's own code has had no third-party audit.
- **Public test results:** A.11 above; the `spec_account_001` test and the independent client in continuous integration.
- **Pinned external standards:** ERC-4337 (EntryPoint v0.7), EIP-712, EIP-1271, ERC-6492, EIP-1014 (CREATE2), W3C WebAuthn Level 2 (Recommendation, 8 April 2021), RIP-7212 and EIP-7951 (P256VERIFY), SEC 1 v2 (point encoding), RFC 6979 (only to make the test vectors reproducible).
- **Keeping it independently:** with this page, `docs/spec/VELA-ACCOUNT-001/parameters.json`, `vectors.json`, the interface specifications above (with SignThis's `SPEC.md`, `CHANNELS.md` and `DEPLOY.md`) and the versions of the contract sources above saved, this specification can be implemented and verified without Vela's website or repository.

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
