---
title: 白皮书
description: 'Vela 白皮书：为什么需要 Vela、它是什么、为谁而存在、九条不可妥协的产品原则及其兑现机制、用户需要信任什么，以及附录 A：账户技术规范 VELA-ACCOUNT-001。'
source: ade843ceb712
---

# Vela 白皮书

**Vela Whitepaper · v1.0**

_开发者不应成为信任前提。_

_Developers should not be a prerequisite for trust._

---

## 目录

1. 为什么世界需要 Vela？
2. Vela 究竟是什么，又不是什么？
3. Vela 为谁而存在？
4. Vela 有哪些不可妥协的产品原则，又如何兑现？
5. 使用 Vela，用户究竟需要信任什么？

附录：账户技术规范

---

## 01. 为什么世界需要 Vela？

每个人都应该能够自主掌控自己的数字资产，而不必将账户的安全性与可用性建立在钱包开发者的善意或持续存在之上。

Vela 为实现这一目标而存在。

## 02. Vela 究竟是什么，又不是什么？

Vela 是一个基于 Safe 智能合约账户、以 WebAuthn Passkey 控制的 Signer 作为 Owner 的开源自托管钱包。

Vela 不是传统的助记词钱包，不是资产托管服务，也不是一个用户必须持续依赖其开发者才能使用的封闭钱包生态。

Vela 是账户控制工具，而不是账户控制权的拥有者。

## 03. Vela 为谁而存在？

Vela 为坚持以下两个原则的人而存在：

- 不接受钱包开发者拥有获取自己私钥的能力。
- 不接受自己的账户被锁定在任何特定的钱包生态之中。

真正的自托管，不仅意味着用户拥有账户的控制权，也意味着用户有权彻底离开钱包开发者，而不失去对原有账户的控制与使用能力。

## 04. Vela 有哪些不可妥协的产品原则，又如何兑现？

以下九条原则构成 Vela 的产品宪法。任何功能、技术选型、架构演进及运营决策均不得违背这些原则。

每项原则均须通过可独立验证的技术机制予以兑现。具体技术规范、成立条件及验证证据由相应的技术附录定义。

### 4.1 跨网络地址一致性

_Cross-chain Address Consistency_

**原则：** 同一账户在所有受支持的区块链网络上必须保持相同的账户地址。

**兑现机制：** 通过确定性合约部署，在兼容的部署环境中，根据相同的账户初始化信息计算并部署账户。

### 4.2 服务独立性

_Service Independence_

**原则：** 账户使用所依赖的全部 Vela 服务必须开源、可独立部署、可替换。

**兑现机制：** 公开服务源代码、通信协议及部署规范，允许用户自行部署或使用第三方服务。

### 4.3 合约标准化

_Contract Standardization_

**原则：** 账户核心必须采用未经修改的 Safe 官方合约。

**兑现机制：** 直接使用 Safe 官方核心合约，通过其标准接口及扩展机制实现账户功能。

### 4.4 密钥隔离

_Key Isolation_

**原则：** 账户的 Owner 必须是由 WebAuthn Passkey 控制的 Signer。钱包客户端及其开发者不得具备获取签名私钥的能力。

**兑现机制：** 由认证器负责私钥的生成、保存及使用，钱包客户端仅通过 WebAuthn 接口获取公开信息与签名结果。

### 4.5 域名独立性

_Domain Independence_

**原则：** 即使 Passkey 所绑定的 RP ID 对应域名永久失效，用户仍须能够使用原有 Passkey 控制账户。

**兑现机制：** 为受支持的认证器提供并验证不依赖原域名持续运营的独立签名路径。

### 4.6 密码学敏捷性

_Cryptographic Agility_

**原则：** 账户地址的生命周期不应受限于任何特定密码学算法的生命周期。

**兑现机制：** 将账户地址与签名验证机制分离，通过 Safe 的 Owner 管理机制，在现有授权机制仍然安全、可用时更换 Signer，实现密码学迁移。

### 4.7 排他性控制权

_Exclusive Control_

**原则：** 除用户授权的签名机制外，不得存在任何能够控制账户的特权路径。

**兑现机制：** 禁止开发者持有任何特权控制权限，并独立验证账户合约、Signer 及全部权限配置。

### 4.8 客户端独立性

_Client Independence_

**原则：** 用户必须能够通过独立实现的客户端控制和使用原有账户，而不依赖 Vela 官方客户端。

**兑现机制：** 公开完整的账户技术规范、交互协议、签名格式及必要数据的获取方式，使第三方能够独立实现兼容客户端。

### 4.9 签名知情权

_Informed Authorization_

**原则：** 用户必须能够独立验证自己所授权的内容，而不必信任钱包客户端对交易内容的描述。

**兑现机制：** 将交易构建与交易授权分离，通过独立的可信签名环境验证实际签名内容，并明确揭示无法验证的内容。

### 综合验收：开发者消失测试

_Developer Disappearance Test_

假设以下事件同时发生：

- Vela 的全部开发者永久消失。
- 所有官方域名永久失效。
- 所有官方服务停止运行。
- 所有官方客户端停止维护与分发。

在用户仍持有有效授权凭证及必要账户信息，且底层依赖仍然可用的前提下，用户必须能够独立控制和使用原有账户，无须迁移资产，也无须获得开发者的协助或授权。

这是对上述九条产品原则的综合验收标准。尚未通过实际验证的机制，不得被宣称为已经兑现的安全保障。

**开发者的存在可以改善用户的体验，但绝不能成为用户使用账户的必要条件。**

## 05. 使用 Vela，用户究竟需要信任什么？

Vela 不追求消除一切信任，而是消除不必要的信任，并明确揭示不可避免的信任。

### 5.1 密码学

用户需要信任所采用的密码学算法及其实现具备足够的安全性。

### 5.2 区块链网络

用户需要信任所使用网络的共识机制、执行环境及相关安全假设。

### 5.3 智能合约

用户需要信任 Safe 账户合约、ERC-4337 EntryPoint 及相关签名验证合约的正确性。

开源、审计与独立验证可以降低风险，但无法保证合约绝对不存在漏洞。

### 5.4 认证器

用户需要信任所选择的认证器能够安全地生成、保存和使用私钥。

如果使用支持云端同步的 Passkey，还须接受相应同步及恢复机制的信任假设。

### 5.5 运行环境

用户需要信任所使用的硬件、操作系统及可信签名环境，并确认实际运行的软件与经过验证的软件实现相符。

### 5.6 第三方协议与资产

用户需要自行评估所交互的第三方合约、协议及资产的安全性与信任假设。

Vela 对账户控制权的保障，不代表对第三方协议或资产安全性的保障。

### 5.7 自主权与责任

用户对自己的授权行为及凭证管理承担责任。

如果用户永久丢失了满足账户授权条件的全部凭证，且不存在其他有效恢复路径，Vela 无法帮助用户恢复账户控制权。

---

# 附录：账户技术规范

_Account Technical Specifications_

## 附录的目的

白皮书正文定义 Vela 的产品原则及核心架构，技术附录定义不同技术阶段的账户实现规范。

密码学算法、Safe 合约版本、签名验证机制及账户部署方式均可能随技术发展而演进，但已经存在的账户不应因此失去其对应的技术规范。

每份技术附录必须具备独立标识，并包含足以独立实现、使用和验证相应账户的技术信息。

**白皮书定义 Vela，技术附录定义账户，软件只是规范的一种实现。**

## 附录的演进规则

**01. 独立版本**

账户技术规范拥有独立于 Vela 软件版本的唯一标识。

**02. 只追加，不覆盖**

已正式发布的技术规范必须保留。技术变更通过追加新附录发布，错误通过公开勘误修正。

**03. 历史账户可用性**

新规范的发布不得人为剥夺旧规范账户的独立使用能力。

**04. 自主迁移**

已有账户的升级与迁移必须由用户授权。开发者不得单方面改变账户的控制机制。

**05. 风险披露**

当历史规范存在已知安全风险时，必须明确披露风险及可行的迁移方式，而不得删除历史规范以隐藏问题。

**06. 独立实现**

技术附录及其引用的必要技术资料必须能够独立保存，不得依赖 Vela 官方网站或源代码仓库的持续存在。

---

## 附录 A：账户技术规范 V1

_Account Specification V1_

| 属性          | 定义                     |
| ------------- | ------------------------ |
| 规范标识      | VELA-ACCOUNT-001         |
| 账户类型      | Safe Smart Account       |
| Safe 版本     | v1.4.1                   |
| 签名算法      | ECDSA P-256（secp256r1） |
| 认证协议      | WebAuthn                 |
| COSE 算法标识 | ES256（-7）              |
| 规范状态      | 部分已核验（见 A.11）    |

本附录描述 2026 年 12 月 14 日 Vela 客户端（`feat/slim-vela` 分支）创建与使用的全部账户。附录的正文给出全部规范性数值；同一组数值以机器可读形式保存在 `docs/spec/VELA-ACCOUNT-001/parameters.json`，测试向量保存在 `docs/spec/VELA-ACCOUNT-001/vectors.json`。两份文件均由 Vela 核心生成和校验：代码使用任何其他数值，持续集成即失败（见 A.11）。所有地址在全部网络上相同；所有字节串均为十六进制。

### A.1 密码学规范

**签名算法及参数。** ECDSA，曲线 secp256r1（NIST P-256），COSE 算法 ES256（-7）。曲线阶 n = `0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551`。

**公钥编码。** 未压缩 SEC1 点 `04 ‖ x ‖ y`，x、y 各 32 字节大端。公钥取自创建时 attestation 的 authenticatorData 中的 COSE_Key（kty = EC2，crv = P-256，alg = -7），并检查点在曲线上。链上以两个 `uint256`（x、y）保存。

**签名编码。** 认证器返回 DER 编码的 `ECDSA-Sig-Value`。客户端严格解析 DER（拒绝非最小编码和尾随字节），转为 `r ‖ s`（各 32 字节），并把 s 规范化为 low-s（若 s > n/2 则取 n − s）。链上验证调用 `P256.verifySignatureAllowMalleability`，因此高 s 也会被合约接受；low-s 规范化是客户端规则，不是合约要求。

**哈希及消息摘要规则。** 认证器签名的消息是 `sha256(authenticatorData ‖ sha256(clientDataJSON))`。challenge（被授权的内容）是 32 字节：交易为 SafeOp 哈希（A.7），消息签名为 SafeMessage 哈希（A.7）。

**签名验证规则。** 合约按以下步骤验证（safe-modules passkey v0.2.1 `WebAuthn.verifySignature`）：

1. 用 challenge 和签名中的 `clientDataFields` 重建 clientDataJSON：`{"type":"webauthn.get","challenge":"` ‖ base64url（无填充）(challenge) ‖ `",` ‖ clientDataFields ‖ `}`；
2. 要求 `authenticatorData[32]` 含 UV 位（`0x04`）；
3. 计算 `sha256(authenticatorData ‖ sha256(clientDataJSON))`；
4. 以 verifiers 字 `0x100` 验证：高 16 位（预编译地址）为 0，低 160 位（回退验证器地址）为 `0x0000000000000000000000000000000000000100`，即对 `0x100` 做 `STATICCALL(hash ‖ r ‖ s ‖ x ‖ y)`，返回 32 字节的 1 为有效。

合约不检查 rpIdHash、origin 或签名计数器：它只认 challenge、UV 位和公钥。地址 `0x100` 上的 P256VERIFY 预编译（L2 上的 RIP-7212，以太坊自 Fusaka 起的 EIP-7951）是唯一的验证器，没有 Solidity 回退实现。

### A.2 WebAuthn 凭证规范

**RP ID 定义。**

- 通过 getvela.app 创建的钱包：rpId = `getvela.app`。网页钱包在 `getvela.app` 上运行，签名在 SignThis（`https://signthis.getvela.app`，其主机在 `getvela.app` 之下）中进行；Vela 的 Chrome 扩展凭清单中 `https://getvela.app/*` 的主机权限以 `getvela.app` 为 rpId（规则：`service_defaults::web_relying_party_id`）。
- 自定义域名：在 Vela 的 Chrome 扩展中，用户可以在创建第一把钥匙之前为钱包指定自己的域名（扩展持有 `*://*/*` 主机权限）。此后该钱包的全部 passkey 属于该域名。
- 部署在其他主机上的网页钱包副本使用自己的主机名作为 rpId（其 passkey 与 getvela.app 的不同）；本地开发使用 `localhost`。
- 一个 SignThis 端点只能为 rpId 等于其主机或为其主机后缀的账户签名（WebAuthn 规则）。

**凭证创建参数。** `pubKeyCredParams` 仅 `[{type: "public-key", alg: -7}]`（不提供 RS256，RSA 凭证无法在链上验证）；`authenticatorSelection`：`residentKey: "required"`、`requireResidentKey: true`、`userVerification: "required"`，以及用户选择的位置对应的 `authenticatorAttachment` 和 `hints`；`attestation: "direct"`；`extensions: {credProps: true}`，`credProps.rk === false` 时拒绝；`excludeCredentials` 为同一钱包已创建的钥匙。`user.id` = `UTF8(name) ‖ 0x00 ‖ UTF8(uuid-v4)`，`user.name` = `user.displayName` = name。uuid 按每把钥匙生成，不用于区分钱包。名称最多 27 字节，使 `user.id` 不超过 WebAuthn 的 64 字节（SignThis 在超过 64 字节时改用 16 个随机字节）。

**用户验证要求。** 创建和签名都要求 `userVerification: "required"`；合约要求 UV 位（A.1）。

**Credential ID 管理。** Credential ID 不上链，不参与地址计算。客户端在本地把它与公钥一起保存在账户记录中，签名时放入 `allowCredentials`，并据此选择 verifier（A.7）。凭证均为可发现凭证，所以丢失 Credential ID 不影响使用：在 `allowCredentials` 为空的情况下发起 get，由认证器列出可用的 passkey。

**Authenticator Data 格式。** `rpIdHash(32) ‖ flags(1) ‖ signCount(4) ‖ [扩展]`，至少 37 字节。rpIdHash = `sha256(rpId)`。flags 必须含 UV（`0x04`），通常还含 UP（`0x01`）。合约按原样使用全部字节。

**Client Data 格式。** clientDataJSON 必须以 `{"type":"webauthn.get","challenge":"` 开头、以 `}` 结尾（按 WebAuthn Level 2 的序列化，主流浏览器均如此）。clientDataFields 是挑战值的结束引号及其后逗号之后、末尾 `}` 之前的全部文本，例如 `"origin":"https://signthis.getvela.app","crossOrigin":false`，不得为空。

**Challenge 构造规则。** 交易：SafeOp 哈希；消息（EIP-1271、ERC-6492）：SafeMessage 哈希；均为 32 字节，在 clientDataJSON 中以 base64url（无填充）出现。登录和钥匙恢复中的 challenge 是一次性随机数或由 Vela 核心构造的配方（SignThis SPEC §3.1），不授权任何交易。

**独立凭证访问方式。** 任何能以该账户的 rpId 发起 `navigator.credentials.get` 的 WebAuthn 客户端都可以使用这把 passkey：该域名下的网页、持有该域名主机权限的 Chromium 扩展（Vela 扩展；或把 rpId 设置为该域名的 SignThis 扩展）。合约不检查 origin，所以任何满足 A.1 的断言都有效。

**受支持的认证器及其限制。** 支持可发现凭证、用户验证和 ES256 的认证器：平台认证器（iCloud 钥匙串、Google 密码管理器、Windows Hello）、密码管理器和 FIDO2 安全密钥。限制：只支持 RSA 的认证器无法创建钥匙；生成不可发现凭证的认证器被拒绝；以扩展身份断言 rpId 只在 Chromium 内核的浏览器中可行（Safari 和 Firefox 的扩展不能这样做）；同步型 passkey 依赖其提供方的同步与恢复机制（5.4）。

### A.3 Safe 账户合约规范

**Safe 官方合约版本。** Safe v1.4.1（safe-global/safe-smart-account），SafeL2 变体。ERC-4337 支持来自 Safe 官方模块 Safe4337Module v0.3.0 和 SafeModuleSetup v0.3.0（safe-global/safe-modules）。EntryPoint 为 v0.7。

**合约地址与字节码哈希（全部网络相同）。** 字节码哈希为运行时代码的 keccak256，2026-12-14 在 A.6 列出的每个网络上读取；凡是部署了该合约的网络，其哈希都与以太坊相同。SafeProxyFactory、SafeL2 和 MultiSend 的哈希与 safe-deployments 公布的 codeHash 一致；其余合约的地址与 safe-modules-deployments 的官方记录一致（该记录不公布 codeHash）。

| 合约                | 版本  | 地址                                         | 运行时代码 keccak256                                                 |
| ------------------- | ----- | -------------------------------------------- | -------------------------------------------------------------------- |
| SafeProxyFactory    | 1.4.1 | `0x4e1DCf7AD4e460CfD30791CCC4F9c8a4f820ec67` | `0x50c3cdc4074750a7a974204a716c999edd37482f907608d960b2b025ee0b3317` |
| SafeL2（singleton） | 1.4.1 | `0x29fcB43b46531BcA003ddC8FCB67FFE91900C762` | `0xb1f926978a0f44a2c0ec8fe822418ae969bd8c3f18d61e5103100339894f81ff` |
| MultiSend           | 1.4.1 | `0x38869bf66a61cF6bDB996A6aE40D5853Fd43B526` | `0x0e4f7fc66550a322d1e7688e181b75e217e662a4f3f4d6a29b22bc61217c4b77` |
| Safe4337Module      | 0.3.0 | `0x75cf11467937ce3F2f357CE24ffc3DBF8fD5c226` | `0x2aea997c4e3cf0e2f333025372e219abcfde81c21fc2f8fb066414a5685dd3e0` |
| SafeModuleSetup     | 0.3.0 | `0x2dd68b007B46fBe91B9A7c3EDa5A7a1063cB5b47` | `0xaf2d170bb766d2773c3fa88717f5b3599827478074d3767d1dee55e5c2f3fbcb` |
| EntryPoint          | 0.7.0 | `0x0000000071727De22E5E9d8BAf0edAc6f37da032` | `0x8db5ff695839d655407cc8490bb7a5d82337a86a6b39c3f0258aa6c3b582fc58` |

**Singleton 合约。** SafeL2 v1.4.1。账户代理的存储槽 0 保存 singleton 地址。

**Proxy 合约。** SafeProxy v1.4.1，由工厂创建。创建代码为 `SafeProxyFactory.proxyCreationCode()`，keccak256 = `0x1856e0ee08399d74e0ea0b03adca210aeade6f748969ac023cdcb4dd62dcaf5f`。已部署账户的运行时代码哈希为 `0xd7d408ebcd99b2b70be43e20253d6d92a8ea8fab29bd3be7f55b10032331fb4c`。

**Proxy Factory 合约。** SafeProxyFactory v1.4.1，`createProxyWithNonce(address _singleton, bytes initializer, uint256 saltNonce)`（选择器 `0x1688f0b9`）。

**Fallback Handler。** Safe4337Module 本身（它继承 Safe 的 CompatibilityFallbackHandler，因此同时提供 ERC-4337 入口和 EIP-1271 `isValidSignature`）。不使用 Safe 的独立 CompatibilityFallbackHandler。

**账户初始化规则。** 账户由 `Safe.setup`（选择器 `0xb63e800d`）初始化，参数为：

| 参数                                         | 值                                                                              |
| -------------------------------------------- | ------------------------------------------------------------------------------- |
| `_owners`                                    | `[SafeWebAuthnSharedSigner, signerProxy(k₁), …, signerProxy(kₙ₋₁)]`（A.4、A.5） |
| `_threshold`                                 | `1`                                                                             |
| `to`                                         | MultiSend `0x38869bf66a61cF6bDB996A6aE40D5853Fd43B526`                          |
| `data`                                       | `multiSend(bytes)`（`0x8d80ff0a`），内容见下                                    |
| `fallbackHandler`                            | Safe4337Module                                                                  |
| `paymentToken`、`payment`、`paymentReceiver` | `0`、`0`、`0`                                                                   |

MultiSend 中的每笔子交易编码为 `operation(1) ‖ to(20) ‖ value(32) ‖ dataLength(32) ‖ data`，依次为：

1. DELEGATECALL（1）SafeModuleSetup `enableModules([Safe4337Module])`（`0x8d0dc49f`）；
2. DELEGATECALL（1）SafeWebAuthnSharedSigner `configure((x₀, y₀, 0x100))`（`0x0dd9692f`），把钥匙 0 写入账户自己的存储；
3. 对每把额外钥匙 kᵢ（按创始顺序）：CALL（0）SafeWebAuthnSignerFactory `createSigner(xᵢ, yᵢ, 0x100)`（`0x0d2f0489`），在同一笔交易中部署该钥匙的 signer proxy。

全部 value 为 0。ABI 头部：owners 偏移 `0x100`，data 偏移 `0x120 + 32·N`（N 为钥匙数）。完整的 setupData 见测试向量。

**Owner 管理规则。** Owner 在创建时确定：每把创始钥匙一个 Owner，共 1–7 个。Vela 客户端从不增加、删除或替换 Owner，并拒绝 dApp 发起的任何此类自调用（A.10）。

**签名阈值规则。** 阈值固定为 1：任何一把钥匙都可以单独授权任何操作，因此每把钥匙都等同于对账户的完全控制。

**Module 与 Guard 配置。** 唯一启用的 Module 是 Safe4337Module（它只执行 EntryPoint 在账户签名验证通过后转来的操作）；不设置 Guard（guard 槽 `0x4a204f620c8c5ccdca3fd54d003badd85ba500436a431f0cbda4f558c93c34c8` 为 0）；fallback handler 槽 `0x6c9a6c4a39284e37ed1cf53d337577d14212a4870fb976a4366c693b939918d5` 为 Safe4337Module。

**合约源代码及字节码哈希。** 见上表和 A.12。

### A.4 Signer 合约规范

**Signer 合约版本。** safe-global/safe-modules passkey v0.2.1。

| 合约                        | 地址                                         | 运行时代码 keccak256                                                 |
| --------------------------- | -------------------------------------------- | -------------------------------------------------------------------- |
| SafeWebAuthnSharedSigner    | `0x94a4F6affBd8975951142c3999aEAB7ecee555c2` | `0xeaa32d0280053e2feea48a7c3fa15a535cd07c23ff60c9469cfa1999533e9332` |
| SafeWebAuthnSignerFactory   | `0x1d31F259eE307358a26dFb23EB365939E8641195` | `0x655b1f71eedf5aa223c8a7f5fc70f140a6475259a030829bc731642e181e4853` |
| SafeWebAuthnSignerSingleton | `0x4E27b51350e6c2083EE19011120F50DAfEc5CA50` | `0x2f10c1deb6dc4c1756da418188d9a5c46ebb9c63080bc7906512f5e8539b2aff` |

**两种 Signer。**

- 钥匙 0：共享 Signer（SafeWebAuthnSharedSigner）。它的配置 `(x, y, verifiers)` 由 `configure` 以 DELEGATECALL 写入**账户自己的存储**（槽位 `keccak256(abi.encode(sharedSigner, 0x2e0aed53485dc2290ceb5ce14725558ad3e3a09d38c69042410ad15c2b4ea4e8))` 起三个字）。读取：`SafeWebAuthnSharedSigner.getConfiguration(address account)`（`0xc44b11f7`），它通过账户的 `getStorageAt` 读取。一个账户最多有一把共享 Signer 钥匙。
- 钥匙 1…n−1：各自的 SafeWebAuthnSignerProxy，钥匙保存在代理的 immutable 中。读取：`proxy.getConfiguration()`（`0x6bd50cef`），返回 `(x, y, verifiers)`。

**Signer Factory。** SafeWebAuthnSignerFactory v0.2.1：`createSigner(uint256 x, uint256 y, uint176 verifiers)` 部署代理（已存在则直接返回地址），`getSigner(x, y, verifiers)`（view）给出地址；`SINGLETON()` 返回 `0x4E27b51350e6c2083EE19011120F50DAfEc5CA50`。

**Signer 地址计算规则。** `signerProxy(x, y) = CREATE2(SafeWebAuthnSignerFactory, salt = 0x00…00, keccak256(proxyCreationCode ‖ abi.encode(SafeWebAuthnSignerSingleton, x, y, uint256(0x100))))`，即 `getSigner(x, y, 0x100)`。代理创建代码 437 字节，keccak256 = `0x0d5fd9a924d7d85f619f05d25772216efaf637e818a5ac0dfea06c4373eabbcc`，它包含在工厂运行时代码偏移 `0x675` 处（solc 0.8.26，与 npm 包 `@safe-global/safe-passkey` 0.2.0 中的不同）。

**公钥与 Signer 的绑定规则。** 共享 Signer：钥匙与账户的绑定是账户存储中的配置。代理：代理地址本身承诺了 (x, y, verifiers)。verifiers 固定为 `0x100`。

**EIP-1271 签名验证接口。** 两种 Signer 都实现 `isValidSignature(bytes data, bytes signature)`（返回 `0x20c13b0b`，消息为 `keccak256(data)`）和 `isValidSignature(bytes32 message, bytes signature)`（返回 `0x1626ba7e`）。Safe v1.4.1 的 `checkSignatures` 调用前者，所以 Signer 验证的 challenge 是 SafeOp 或 SafeMessage 的 EIP-712 哈希。签名载荷为 `abi.encode(bytes authenticatorData, string clientDataFields, uint256 r, uint256 s)`。

**P-256 验证机制。** 见 A.1：只使用地址 `0x100` 的 P256VERIFY 预编译，要求 UV 位。

**合约部署地址及字节码哈希。** 见上表。SafeWebAuthnSignerFactory 和 SafeWebAuthnSignerSingleton 在 A.6 标注的 10 个网络上不存在。

### A.5 账户地址计算规范

**确定性部署机制。** CREATE2，由 SafeProxyFactory 在 `createProxyWithNonce` 中执行。

**部署工厂地址。** `0x4e1DCf7AD4e460CfD30791CCC4F9c8a4f820ec67`。

**创始顺序。** 钥匙 0 是钱包创建时的第一把钥匙，位置固定；其余钥匙按 `x ‖ y`（各 32 字节大端）升序排列。重复的钥匙被拒绝（`setup` 会以 GS203/GS204 回退，而 CREATE2 仍承诺该初始化数据，得到一个永远无法部署的地址）。至少 1 把，至多 7 把。钥匙 0 是唯一的自由度：同一组钥匙以不同钥匙为钥匙 0，得到不同的账户。

**初始化数据编码规则。** 见 A.3 的 setupData。

**Salt 生成规则。** `saltNonce = keccak256(x₀ ‖ y₀ ‖ x₁ ‖ y₁ ‖ … ‖ xₙ₋₁ ‖ yₙ₋₁)`，按创始顺序，各 32 字节。工厂内部的 CREATE2 salt = `keccak256(keccak256(setupData) ‖ saltNonce)`。

**Init Code 计算规则。** ERC-4337 的 `initCode = SafeProxyFactory ‖ createProxyWithNonce(SafeL2, setupData, saltNonce)` 的调用数据；在 v0.7 线格式中拆为 `factory` 和 `factoryData`。

**账户地址计算公式。**

```text
proxyInitCodeHash = keccak256(proxyCreationCode ‖ abi.encode(SafeL2))
salt              = keccak256(keccak256(setupData) ‖ saltNonce)
address           = keccak256(0xff ‖ SafeProxyFactory ‖ salt ‖ proxyInitCodeHash)[12:]
```

**跨网络地址一致性条件。** 地址只取决于：工厂地址、SafeL2 地址、代理创建代码，以及 setupData 中引用的 MultiSend、SafeModuleSetup、Safe4337Module、SafeWebAuthnSharedSigner、SafeWebAuthnSignerFactory 的地址和 signer proxy 的创建代码。它不包含 chainId。所以在任何网络上，同一组创始钥匙得到同一个地址。账户要在某个网络上**可用**，该网络还需要：上述合约以相同字节码存在、EntryPoint v0.7、`0x100` 的 P256VERIFY 预编译。

**标准地址计算测试向量。** `vectors.json` 的 `addresses`：测试钥匙 i 的私钥为 `SHA-256("VELA-ACCOUNT-001 test key i")`。

| 钥匙                                            | 地址                                         |
| ----------------------------------------------- | -------------------------------------------- |
| 钥匙 1                                          | `0xFEF608d14C104eCC10E610cFF81759378338292E` |
| 钥匙 1、2                                       | `0x2a3421e3472F343fBaC0DEe7B87C4f309C81a41F` |
| 钥匙 1、2、3（以 1、3、2 的顺序给出，结果相同） | `0x0eAfDd9B06F60bee238c3Aeaec02e9838237d92a` |
| 钥匙 1–7                                        | `0xdCa89a2b7F0cA7C23D05407D12e2cC3fc8104c7F` |
| 钥匙 2、1、3（钥匙 2 为钥匙 0：另一个账户）     | `0x55005e8aD941D016211B37233323d2df387Ed286` |

每个向量都附有 saltNonce、setupData、CREATE2 salt、initCode 和额外 Owner 的地址。

### A.6 账户部署规范

**支持的区块链网络及 Chain ID。** 2026-12-14 逐一核验（`scripts/spec/verify-account-001-onchain.mjs`）：下列 33 个网络都有 A.3 的全部账户合约和共享 Signer，字节码与以太坊相同，并且 `0x100` 的 P256VERIFY 预编译对有效签名返回 1、对无效签名不返回 1。

| 网络                                                                                                                                                                                                  | Chain ID | 额外钥匙所需合约 |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ---------------- |
| Ethereum                                                                                                                                                                                              | 1        | 有               |
| BNB Chain                                                                                                                                                                                             | 56       | 有               |
| Base                                                                                                                                                                                                  | 8453     | 有               |
| Polygon                                                                                                                                                                                               | 137      | 有               |
| Arbitrum                                                                                                                                                                                              | 42161    | 有               |
| Avalanche                                                                                                                                                                                             | 43114    | 有               |
| Optimism                                                                                                                                                                                              | 10       | 有               |
| Monad                                                                                                                                                                                                 | 143      | **无**           |
| Robinhood Chain                                                                                                                                                                                       | 4663     | 有               |
| Arc                                                                                                                                                                                                   | 5042     | 有               |
| X Layer                                                                                                                                                                                               | 196      | **无**           |
| Mantle                                                                                                                                                                                                | 5000     | **无**           |
| Gnosis                                                                                                                                                                                                | 100      | 有               |
| Tempo                                                                                                                                                                                                 | 4217     | 有               |
| World Chain                                                                                                                                                                                           | 480      | **无**           |
| Celo                                                                                                                                                                                                  | 42220    | 有               |
| Unichain                                                                                                                                                                                              | 130      | **无**           |
| Ink                                                                                                                                                                                                   | 57073    | **无**           |
| Soneium                                                                                                                                                                                               | 1868     | **无**           |
| Kaia                                                                                                                                                                                                  | 8217     | 有               |
| Stable                                                                                                                                                                                                | 988      | 有               |
| MegaETH                                                                                                                                                                                               | 4326     | **无**           |
| Plume                                                                                                                                                                                                 | 98866    | **无**           |
| XRPL EVM                                                                                                                                                                                              | 1440000  | **无**           |
| 测试网：Sepolia 11155111、Base Sepolia 84532、Arbitrum Sepolia 421614、OP Sepolia 11155420、Polygon Amoy 80002、BNB Chain Testnet 97、Avalanche Fuji 43113、Arc Testnet 5042002、Tempo Moderato 42431 |          | 有               |

“无”表示 SafeWebAuthnSignerFactory 和 SafeWebAuthnSignerSingleton 不存在。在这些网络上，单钥匙账户完全可用；多钥匙账户可以部署且地址相同，但 setup 中的 `createSigner` 调用落在没有代码的地址上，额外钥匙的 signer proxy 没有被部署，所以**只有钥匙 0 能签名**。任何人都可以通过 Safe 的确定性部署工厂把工厂部署到这些网络上（地址相同），之后再调用 `createSigner` 补上代理，额外钥匙即可使用。

**合约部署地址。** 见 A.3、A.4。

**账户初始化参数。** 见 A.3。

**Counterfactual 账户规则。** 地址在部署前即可计算，任何网络上都可以向它转账。账户在某个网络上的第一笔 UserOperation 携带 initCode，在验证签名之前部署并初始化账户；由于额外钥匙的 signer proxy 在 setup 中部署，任何一把创始钥匙都可以签署这第一笔操作。

**以太坊记录（保存到以太坊）。** 账户在以太坊（chain 1）上的第一笔 UserOperation（无论其内容）部署账户，从此以太坊的状态就是账户配置的记录：`getOwners()`，共享 Signer 的 `getConfiguration(account)`，各代理的 `getConfiguration()`。Vela 客户端的规则：

- 以太坊上尚无代码时，只允许在以太坊上发送；其他网络的发送一律拒绝，并说明原因（`activation::submit_gate`）。消息签名不受此限（未部署账户以 ERC-6492 签名）。
- 以太坊上的部署状态由两个独立提供方的 `eth_getCode` 共同确认，或由账户本身部署操作的回执（含 EntryPoint 的 `AccountDeployed` 事件）确认；单一提供方的回答只算“未知”，未知不算已部署。
- 在其他网络上部署时，initCode 用从以太坊读出的钥匙集合构造，并检查它推导出的地址等于该账户；不相等即拒绝（`safe_config::key_set_step`、`user_op::init_code_for_account`）。

**账户部署交易格式。** 带 initCode 的 UserOperation（A.7），由 bundler 通过 `EntryPoint.handleOps` 提交，或由任何外部账户直接调用 `handleOps` 提交。

**部署结果验证方法。** `eth_getCode(account)` 的 keccak256 为 `0xd7d408ebcd99b2b70be43e20253d6d92a8ea8fab29bd3be7f55b10032331fb4c`；存储槽 0 为 SafeL2；`getThreshold()` = 1；`getModulesPaginated(0x1, 10)` = `[Safe4337Module]`；fallback handler 槽为 Safe4337Module；guard 槽为 0；按 A.4 读出每个 Owner 的钥匙，按 A.5 推导出的地址等于账户地址。

### A.7 交易与签名规范

**交易数据结构。** ERC-4337 v0.7 UserOperation：

| 字段                                                         | 值                                                                                                                                                                                     |
| ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sender`                                                     | 账户地址                                                                                                                                                                               |
| `nonce`                                                      | `EntryPoint.getNonce(sender, 0)`（key 0）                                                                                                                                              |
| `factory`、`factoryData`                                     | 未部署时为 initCode 的两部分，否则省略                                                                                                                                                 |
| `callData`                                                   | 单笔：`executeUserOp(to, value, data, 0)`（`0x7bb37428`）；多笔：`executeUserOp(MultiSend, 0, multiSend(packed), 1)`，其中每笔子交易都是 CALL（operation 0）。不使用 MultiSendCallOnly |
| `callGasLimit`、`verificationGasLimit`、`preVerificationGas` | 来自 bundler 的估算（Vela 的取值规则见 `user_op::in_band_gas_limits`）                                                                                                                 |
| `maxFeePerGas`、`maxPriorityFeePerGas`                       | 通过 Vela Relay 时为 0（见下文 Gas 支付）                                                                                                                                              |
| paymaster 字段                                               | 不使用                                                                                                                                                                                 |
| `signature`                                                  | 见下文                                                                                                                                                                                 |

**交易哈希计算规则。** 被签名的 SafeOp 哈希是 EIP-712 哈希，domain 为 `EIP712Domain(uint256 chainId,address verifyingContract)`，`verifyingContract` = Safe4337Module，类型为：

```text
SafeOp(address safe,uint256 nonce,bytes initCode,bytes callData,uint128 verificationGasLimit,uint128 callGasLimit,uint256 preVerificationGas,uint128 maxPriorityFeePerGas,uint128 maxFeePerGas,bytes paymasterAndData,uint48 validAfter,uint48 validUntil,address entryPoint)
```

其中 `initCode` 为 `factory ‖ factoryData`（无则为空），`paymasterAndData` 为空字节，`entryPoint` 为 EntryPoint v0.7。Vela 签名时 `validAfter = 0`、`validUntil = 当前时间 + 1800 秒`，从不签署永不过期的操作。EntryPoint 自己的 userOpHash（用于追踪）按 v0.7 `getUserOpHash` 计算，与 SafeOp 哈希不同。

**WebAuthn Challenge 构造规则。** challenge = SafeOp 哈希（32 字节）。站点的消息（`personal_sign`、EIP-712）先由 Safe4337Module 的 `isValidSignature` 规则包装为 SafeMessage：`keccak256(0x1901 ‖ domainSeparator(chainId, 账户地址) ‖ keccak256(abi.encode(keccak256("SafeMessage(bytes message)"), keccak256(abi.encode(bytes32 原哈希)))))`，challenge 为该哈希。

**Signer 签名编码规则。**

```text
userOp.signature = validAfter(6) ‖ validUntil(6) ‖ contractSignature
contractSignature = r(32) ‖ s(32) ‖ v(1) ‖ dataLength(32) ‖ data
  r    = verifier 地址（左侧补零）：钥匙 0 为 SafeWebAuthnSharedSigner，其余为该钥匙的 signer proxy
  s    = 65（动态数据的偏移，仅在只有一个签名时成立）
  v    = 0（合约签名）
  data = abi.encode(bytes authenticatorData, string clientDataFields, uint256 r, uint256 s)
```

validAfter、validUntil 为大端 6 字节，并已包含在 SafeOp 哈希中。EIP-1271 消息签名使用不带前 12 字节的 `contractSignature`；账户尚未部署时，再按 ERC-6492 包装为 `abi.encode(SafeProxyFactory, createProxyWithNonce 调用数据, contractSignature) ‖ 0x6492…6492`。

**多 Owner 签名规则。** 阈值为 1，每次只有一个签名；它来自签名钥匙对应的 verifier（共享 Signer 或该钥匙的代理）。

**交易提交与执行规则。** EntryPoint 调用账户（经 fallback 到 Safe4337Module）的 `validateUserOp`：模块从签名前 12 字节取出有效期，计算 SafeOp 哈希，调用 `Safe.checkSignatures`；通过后 EntryPoint 调用 `executeUserOp` 执行。超出有效期的操作被 EntryPoint 拒绝（AA22）。

**Gas 支付机制。** 账户用自己的余额付费，Vela 不代付。经 Vela Relay 提交时采用“带内付费”：`maxFeePerGas = maxPriorityFeePerGas = 0`，批处理的最后一笔是付给 relay 报价中 `recipient` 的普通 CALL（原生币转账，或 USDC、USDT、DAI、PYUSD 等的 `transfer(recipient, amount)`；Tempo 用 pathUSD）。Relay 的定价规则（`services/vela-relay/docs/fees.md`）：要求的金额 = `max(加价 × settlementGas × 上限价格, 最低费用 $0.01)`；客户端支付 `settlementGas × inBandFeePerGas[速度档]`，并且不低于报价的 `minimumAmount`。Vela 客户端拒绝高于自身链上读数 3 倍的报价。不经 relay 时，任何外部账户都可以直接调用 `EntryPoint.handleOps`，此时可以不带付费子交易。

### A.8 服务与通信规范

**Bundler 接口与 Relay 接口。** Vela Relay（默认 `https://vela-relay-cf.getvela.app`），JSON-RPC 2.0，`POST {relay}/{chainId}`，请求头 `x-vela-rpc-url` 告诉 relay 用哪个 RPC 读链。客户端使用的方法：

| 方法                               | 参数                      | 回答                                                                                                                                           |
| ---------------------------------- | ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `vela_getInBandGasQuote`           | `[{safeAddress}]`         | 每种付费资产一行：`asset`（native/erc20）、`recipient`、`feeToken`、`balance`、`decimals`、`symbol`、`usdBalance`、`usdPrice`、`minimumAmount` |
| `pimlico_getUserOperationGasPrice` | `[]`                      | 各速度档的 `maxFeePerGas`、`maxPriorityFeePerGas`、`inBandFeePerGas`                                                                           |
| `eth_estimateUserOperationGas`     | `[op, entryPoint]`        | `verificationGasLimit`、`callGasLimit`、`preVerificationGas`、`settlementGas`                                                                  |
| `eth_sendUserOperation`            | `[op, entryPoint, tier?]` | userOpHash                                                                                                                                     |
| `eth_getUserOperationReceipt`      | `[userOpHash]`            | 回执                                                                                                                                           |

REST：`GET /v1/treasury/{chainId}`、`GET /v1/account/{chainId}/{safe}`。op 采用 v0.7 非打包 JSON（数值为十六进制），relay 拒绝未知字段。估算时的签名必须与真实签名等长（客户端使用 flags 为 `0x05` 的 37 字节 authenticatorData 和假的 r、s）。

**RPC 接口。** 读链使用公共 RPC（网络列表内置于客户端，见 `scripts/chain-rpcs.json`）或用户自己的节点：`eth_getCode`、`eth_call`（`getNonce`、`getOwners`、`getConfiguration`、余额）、`eth_getLogs`（UserOperationEvent，topic `0x49628fd1471006c1482da88028e9ce4dbb080b815c9b0344d39e5a8e6ec1419f`）。

**必要的通信协议：SignThis。** 网页钱包的每个签名都在 SignThis 中确认（协议 `services/signthis/SPEC.md` v1）。请求说明 challenge 由什么构成（配方），页面自己构建 challenge、与 `expect` 比较、逐项展示后签名。Vela 只打开经过核验的页面：获取 `<origin>/b/<H>/sign.html`（无缓存、无凭证、不跟随重定向），其 SHA-256 必须等于一个固定版本 H：`624cc5a61d77c893e058363f7b51bd8f0b465396b88aa7fdbfcc82d8dd5e131f`（SignThis `25768ce`，当前打开的版本）或 `3226f51ea3223bd6b89af56cb2e9061fdcaa4f302c63467b993b12609bff6895`（`d405c34`）。答复只有在以下五条全部成立时才被接受：`requestHash` 与 `id` 对应本次请求；`signer.version` 是固定版本且 `signer.rpId` 等于请求的 rpId；clientDataJSON 的 challenge 等于核心自己计算的值、`type` 正确、`origin` 正是请求交给的那个部署；authenticatorData 以 `sha256(rpId)` 开头并含 UV 位；签名能用账户的某把钥匙验证。SignThis 的 Chrome 扩展 ID 为 `akjipodoldpmankbgdefhiljmfjeemhl`。

**独立部署规范。**

- Relay：`services/vela-relay`（Docker：`compose.yaml`，需要 Redis 和 Iggy；Cloudflare Worker 版本在 `services/vela-relay/vela-relay-cf`）。它从链目录读取各网络的 RPC（默认 `https://ethereum-data.getvela.app`，可用 `VELA_RELAY_CHAIN_DIRECTORY_URL` 替换），并从 Binance 读取原生币价格。
- SignThis：`services/signthis/DEPLOY.md`。部署在某个域名之下的页面只能为该域名的 passkey 签名。
- 网页钱包：`app-web/vela-wallet`；扩展由同一代码构建（`extension/build.mjs`）。部署在其他域名上的网页钱包使用该域名的 passkey。

**服务替换规则。** 设置 → 服务端点：relay 地址可以换成任何部署；SignThis 端点可以添加多个，每一个在每次签名前都按上述规则核验（Vela 自己的也不例外）。普通的 ERC-4337 bundler 不接受 `maxFeePerGas = 0` 的操作，因此不能直接替代 Vela Relay；替代方式是另一个 Vela Relay 部署，或用外部账户直接调用 `handleOps`。

### A.9 独立客户端与签名规范

**账户发现机制。**

1. 已保存到以太坊的账户：输入地址，读取以太坊上的 `getOwners()`，对 Owner 为共享 Signer 的调用 `getConfiguration(account)`，其余调用各自的 `getConfiguration()`；共享 Signer 的钥匙为钥匙 0，其余按 `x ‖ y` 排序；推导出的地址必须等于输入的地址。Owner 中出现既不是共享 Signer 也不是 Vela 代理的地址，或推导结果不等，则拒绝。
2. 2026 年 12 月之前创建的账户：只读查询 Gnosis（chain 100）上的旧密钥登记合约 WebAuthnP256PublicKeyRegistry `0x94fD1A891EB6c5F340622Baf2F3A0cb70A941EA9`（不再写入）。所用 ABI：`hasEntry(bytes publicKey)`；`getGroupsOfKey(bytes publicKey, uint256 offset, uint256 limit, bool newestFirst)` → `(uint256 total, uint256[] unitIds)`；`getUnit(uint256)` → `(string rpId, bytes metadata, bytes groupPublicKey, bytes32 contentHash, uint32 memberCount, uint256 createdAt)`；`getGroupMembers(uint256 unitId, uint256 offset, uint256 limit, bool newestFirst)` → `(uint256 total, uint256[] ids, (bytes publicKey, bytes attestation, bytes credentialId, bytes authenticatorAttachment, bytes transports, uint256 createdAt)[])`。公钥参数为 65 字节 `04 ‖ x ‖ y`；成员按创始顺序（升序）读取。metadata 是 JSON，其中的 `address` 只是声明：只有成员推导出的地址等于它时，该单元才算一个账户。
3. 从一次 passkey 签名恢复公钥：P-256 签名最多恢复出两个候选公钥；结合地址（单钥匙：候选推导出该地址），或结合登记合约，确定真正的钥匙。

**账户状态查询。** `eth_getCode`；`getOwners()`、`getThreshold()`；A.4 的 `getConfiguration`；`EntryPoint.getNonce(account, 0)`；各资产余额。

**必要账户信息的保存与恢复。** 已保存到以太坊的账户：只需地址和一把 passkey，其他一切都在链上。尚未保存到以太坊的多钥匙账户：钥匙集合只保存在创建它的浏览器中；丢失后只能逐一使用该账户的全部 passkey，由客户端按“子集 × 候选 × 钥匙 0”搜索出能推导出该地址的集合（`safe_config::recover_founding_keys`）。用户应保存：账户地址；多钥匙账户在保存到以太坊之前，还应保存全部创始公钥及哪一把是钥匙 0。passkey 的 `user.id` 中含有钱包名称。

**独立交易构建。** 按 A.5、A.7 构建 initCode、callData、SafeOp 哈希和签名。`scripts/spec/independent-client.mjs` 是一个只依据本规范编写的实现。

**可信签名环境。** SignThis（Vela 的部署、用户自己的部署或 SignThis Chrome 扩展），或 Vela Chrome 扩展内置的确认界面。

**域名失效后的签名路径。** rpId 为 `getvela.app` 的 passkey，可以在 Chromium 内核浏览器中通过持有 `getvela.app` 主机权限的扩展使用：Vela 扩展（自行分发，可从源代码构建），或把 rpId 设置为 `getvela.app` 的 SignThis 扩展。浏览器判断扩展能否使用该 rpId 依据的是主机权限，不访问该域名。自定义域名的钱包同理。

**独立交易提交。** 自己部署的 Vela Relay；或任何持有原生币的外部账户直接调用 `EntryPoint.handleOps([op], beneficiary)`。

### A.10 账户升级与迁移规范

**合约提供的能力。** Safe v1.4.1 允许账户在一笔由现有钥匙签名的操作中调用自身：`addOwnerWithThreshold`、`removeOwner`、`swapOwner`、`changeThreshold`、`enableModule`、`disableModule`、`setGuard`、`setFallbackHandler`；共享 Signer 的钥匙可以通过再次 DELEGATECALL `configure` 更换；新的 P-256 钥匙可以通过 `createSigner` 得到新的 signer proxy 再加入 Owner；任何实现 EIP-1271 的合约都可以成为 Owner。

**Owner 添加与移除、Signer 更换、签名阈值调整。** 合约层面可行（见上）。**Vela 客户端目前不实现其中任何一项**：没有更换钥匙的功能；dApp 发起的上述自调用和批处理中的任何 DELEGATECALL 都会被拒绝（`app::self_call_guard`）；账户的 Owner 一旦在链上被改变，从以太坊读出的钥匙集合就不再推导出账户地址，Vela 的登录和其他网络上的部署都会以“钥匙已在 Vela 之外被更改”拒绝。

**密码学算法迁移。** 需要新的 Signer 合约（EIP-1271）和支持新算法的认证器；WebAuthn 目前能产生的签名算法之外的算法，需要等待认证器支持。现有 Signer 只能使用 `0x100` 的 P256VERIFY 预编译。

**Safe 合约升级条件。** 代理指向的 singleton 只能由账户自己授权、通过 DELEGATECALL 到迁移合约更改；Vela 客户端不实现，并拒绝 dApp 发起的此类操作。

**账户地址保留条件。** 在已部署的网络上，更换 Owner 不改变地址。但地址永远承诺创始 setupData：在**尚未部署**该账户的网络上，任何人都可以用创始 initCode 部署它，部署后生效的是**创始钥匙**。因此一次钥匙更换必须在每个已部署的网络上分别执行；被替换的创始钥匙在所有尚未部署的网络上仍然有效。若创始钥匙泄露，应尽早在打算使用的每个网络上部署并完成更换，且不要在未部署的网络上接收资产。

**跨网络账户升级规则。** 每个网络上的账户相互独立，更改不会跨网络同步。本规范以以太坊上的配置为准，并要求它推导出账户地址；钥匙被更换的账户不再满足本规范，需要后续附录（VELA-ACCOUNT-002）定义其规则。

### A.11 验证规范

**密码学测试向量、Signer 地址计算测试向量、账户地址计算测试向量、交易签名测试向量。** `docs/spec/VELA-ACCOUNT-001/vectors.json`：7 把测试钥匙（私钥公开，不得在真实网络上向其地址转账）；1、2、3、7 把钥匙的账户（含完整 setupData、saltNonce、CREATE2 salt、initCode、signer proxy 地址）；两组经链上 `getSigner` 核对的 signer proxy 地址；一笔完整的首次 UserOperation（3 钥匙账户 `0x0eAfDd9B06F60bee238c3Aeaec02e9838237d92a`、以太坊、带内 ETH 付费），含 SafeOp 哈希 `0x1ddc37b0f5f729b97b7e3e996517e90928e95c5d3822bca8150e042bf20751dc`、EntryPoint userOpHash `0x8d2c584c352d7898cfe67250dda7adb9324534d1f1a7636c0371d8521f07d086`，以及钥匙 0（共享 Signer）与额外钥匙（signer proxy）各一个 WebAuthn 断言和签名编码；高 s 到低 s 的规范化；一个 SafeMessage 哈希；以及两个真实账户（以太坊 `0x88cCA0EeDbF2C4426110bbFc998F048689266894`，Gnosis `0x509eaA52ff83FCfa74148549EFb397B6B1dAe74a`）从链上读出的钥匙和由此推导出的地址。

**规范与代码的一致性（持续集成）。**

- `rust/crates/vela-core/tests/spec_account_001.rs`：parameters.json 中的每个地址、版本、选择器、类型字符串、有效期、rpId、服务默认值必须等于核心使用的值；vectors.json 必须由核心逐字节重新生成；向量中的签名必须能验证。
- `app-web/vela-wallet/src/lib/services/spec-account-001.test.ts`：网页钱包使用的合约地址、它在 TypeScript 中组装的签名（含 12 字节有效期前缀）、SafeOp 与 SafeMessage 哈希、以及它向浏览器请求的 WebAuthn 参数必须等于规范。
- `scripts/spec/independent-client.mjs`：一个只依据本规范编写的独立实现，离线重新计算全部向量（102 项）。

**合约部署及权限验证。** `scripts/spec/verify-account-001-onchain.mjs`（只读）。

**已知限制及验证结果。** 以下为 2026-12-14 的结果。“已兑现”只用于经过实际验证的部分。

| 原则                 | 结论             | 依据                                                                                                                                                                                                                                                                                                                                                                 |
| -------------------- | ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 4.1 跨网络地址一致性 | 部分兑现         | 已验证：地址公式不含 chainId；33 个网络上全部账户合约的字节码与以太坊相同，P256VERIFY 预编译可用；两个真实账户由链上钥匙推导出原地址。限制：10 个网络缺少 signer 工厂，多钥匙账户在那里只有钥匙 0 能签名（A.6）。                                                                                                                                                    |
| 4.2 服务独立性       | 部分兑现         | 已验证：relay、SignThis、网页钱包和扩展的源代码都在本仓库（MIT），可以自行部署；2026-12-14 在以太坊主网分叉上运行了本地 relay，经它提交的操作成功上链。限制：relay 默认依赖外部链目录（ethereum-data，不在本仓库，可替换）和 Binance 价格，并需要 Redis 与 Iggy；带内付费协议是 Vela 专有的，普通 bundler 不能替代；relay 对每个上游 RPC 调用只等 1 秒（不可配置）。 |
| 4.3 合约标准化       | 已兑现           | 账户中没有 Vela 编写的合约；地址与 Safe 官方部署记录一致；SafeProxyFactory、SafeL2、MultiSend 的字节码哈希与官方公布值一致。                                                                                                                                                                                                                                         |
| 4.4 密钥隔离         | 已兑现           | 三个真实账户的全部 Owner 都是 WebAuthn Signer，阈值 1，没有其他 Owner；客户端只通过 `navigator.credentials` 获取公钥和签名。                                                                                                                                                                                                                                         |
| 4.5 域名独立性       | 部分兑现         | 已验证：在 Chrome 中（虚拟认证器），Vela 扩展以 rpId `getvela.app` 完成签名，而 `getvela.app` 及其子域名的每个请求都以“域名无法解析”失败（`app-web/vela-wallet/e2e/extension-own-confirm.e2e.ts`）。未验证：真实的平台认证器（iCloud 钥匙串、Google 密码管理器、安全密钥）在该路径上的行为；非 Chromium 浏览器没有此路径。                                           |
| 4.6 密码学敏捷性     | 尚未兑现         | 合约层面可更换 Signer（A.10），但 Vela 客户端不实现更换，并拒绝钥匙被更换过的账户；未部署网络上创始钥匙始终有效。                                                                                                                                                                                                                                                    |
| 4.7 排他性控制权     | 已兑现（链上）   | 三个真实账户：Owner 只有 WebAuthn Signer，阈值 1，唯一 Module 为 Safe4337Module，无 Guard，fallback handler 为 Safe4337Module，singleton 为 SafeL2；开发者在任何合约中都没有角色。注意：控制 rpId 域名的人可以提供请求 passkey 签名的页面，但签名仍需用户在认证器上确认（5.5、4.9）。                                                                                |
| 4.8 客户端独立性     | 已兑现（已验证） | 一个只依据本规范编写的客户端重现了全部向量；在以太坊主网分叉上，它部署并使用了新的 1 钥匙与 2 钥匙账户（含额外钥匙经 signer proxy 签名），既通过直接调用 `handleOps`，也通过本地部署的 relay；向量中的 UserOperation 被 EntryPoint 原样接受。                                                                                                                        |
| 4.9 签名知情权       | 部分兑现         | 网页钱包的每个签名都在经哈希核验的 SignThis 中确认，页面自己构建 challenge 并区分事实与声明。Vela 扩展的内置确认界面与构建交易的是同一软件。                                                                                                                                                                                                                         |
| 开发者消失测试       | 尚未通过完整验证 | 各环节已分别验证：独立客户端、本地 relay、域名失效下的扩展签名（虚拟认证器）。尚未在一次测试中同时满足四个条件，也未用真实认证器验证。尚未保存到以太坊的多钥匙账户依赖本地数据或逐一使用全部 passkey。                                                                                                                                                               |

**独立服务部署测试、独立客户端兼容性测试、开发者消失测试。** 见上表。

### A.12 参考资料

- **合约源代码：** safe-global/safe-smart-account `v1.4.1`；safe-global/safe-modules `4337/v0.3.0`（Safe4337Module、SafeModuleSetup）与 `passkey/v0.2.1`（SafeWebAuthnSharedSigner、SafeWebAuthnSignerFactory、SafeWebAuthnSignerSingleton、SafeWebAuthnSignerProxy）；eth-infinitism/account-abstraction `v0.7.0`（EntryPoint）；地址记录：safe-global/safe-deployments、safe-global/safe-modules-deployments。
- **客户端源代码：** `rust/crates/vela-core`（`safe.rs`、`user_op.rs`、`webauthn.rs`、`safe_config.rs`、`registry_chain.rs`、`signthis/`），`app-web/vela-wallet`。
- **服务端源代码：** `services/vela-relay`、`services/signthis`。
- **构建及部署说明：** `services/vela-relay/README.md`、`services/signthis/DEPLOY.md`、`docs/RELEASING.md`。
- **安全审计报告：** Safe 合约及其模块的审计报告见各自仓库；Vela 自己的代码没有第三方审计。
- **公开测试结果：** 本附录 A.11；持续集成中的 `spec_account_001` 测试和独立客户端。
- **外部标准的固定版本：** ERC-4337（EntryPoint v0.7）、EIP-712、EIP-1271、ERC-6492、EIP-1014（CREATE2）、W3C WebAuthn Level 2（2021-04-08 推荐标准）、RIP-7212 与 EIP-7951（P256VERIFY）、SEC 1 v2（点编码）、RFC 6979（仅用于让测试向量可重现）。
- **独立保存：** 保存本页、`docs/spec/VELA-ACCOUNT-001/parameters.json`、`vectors.json` 以及上述合约源代码的对应版本，即可在没有 Vela 网站和仓库的情况下实现和验证本规范。

---

## 后续技术附录

当密码学算法、Safe 合约版本或其他影响账户独立实现的技术规范发生变化时，应追加新的技术附录。

新附录必须明确其适用范围、与历史规范的差异、兼容性、迁移条件及验证结果。

历史技术规范始终保留。

---

## 结语

Vela 所追求的可持续性，不是开发者必须持续存在，而是用户的账户不需要开发者持续存在。

Vela 的目标不是成为一个用户永远无法离开的钱包，而是成为一个用户随时可以离开的钱包。

**用户拥有账户，开发者提供工具。**

**账户的生命周期，不应受限于开发者的生命周期。**

---

Vela

[https://getvela.app/](https://getvela.app/)
