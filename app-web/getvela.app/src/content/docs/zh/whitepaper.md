---
title: 白皮书
description: 'Vela 白皮书：为什么需要 Vela、它是什么、为谁而存在、九条不可妥协的产品原则及其兑现机制、用户需要信任什么，以及附录 A：账户技术规范 VELA-ACCOUNT-001。'
source: aa9baed558c6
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

**兑现机制：** 将交易构建与交易授权分离，通过独立的可信签名环境验证实际签名内容，并明确揭示无法验证的内容。2026 年 12 月 15 日起创建的每把 passkey 都属于 `signthis.getvela.app`——可信签名页面自己的主机，因此由浏览器本身拒绝其他任何页面使用它，钱包的页面也不例外。此前的 `getvela.app` passkey 只在 SignThis 的 Chrome 扩展中签名。两类 passkey 的保证不同（A.2、A.11）。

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

**账户何时可恢复。** 一个账户只有在以太坊主网上发送过交易之后，才算_可恢复_。那第一笔交易在以太坊上部署它的 Safe；此后它的所有者和每把钥匙的签名器配置任何人都能在以太坊上读到，因此任何设备、任何依据附录 A 编写的客户端，凭账户地址和它的一把 passkey 就能重新找到它。在此之前，它的配置只存在于创建它的设备上，Vela 从不称其为可恢复。出于同样的原因，任何客户端都不得在账户部署到以太坊之前，先在其他网络上部署它（A.6）。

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

本附录描述 2026 年 12 月 15 日 Vela 客户端（`feat/slim-vela` 分支）创建与使用的全部账户；同日为阈值大于 1、钥匙会更改的账户就地修订（spec 112），此前给出的每个账户和数值都不变。附录的正文给出全部规范性数值；同一组数值以机器可读形式保存在 `docs/spec/VELA-ACCOUNT-001/parameters.json`，测试向量保存在 `docs/spec/VELA-ACCOUNT-001/vectors.json`。两份文件均由 Vela 核心生成和校验：代码使用任何其他数值，持续集成即失败（见 A.11）。所有地址在全部网络上相同；所有字节串均为十六进制。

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

**RP ID 定义。** Vela 的 passkey 有两类（spec 114）：

- **新 passkey：rpId = `signthis.getvela.app`**，即 Vela 的 SignThis 部署所在的主机——2026 年 12 月 15 日起创建的每个钱包，以及往这类钱包添加的每把钥匙。网页钱包在 `wallet.getvela.app` 上运行；它自己的 rpId（`getvela.app`，规则：`service_defaults::web_relying_party_id`）不是任何钥匙的 rpId，钱包也不向浏览器请求任何 Vela passkey：每次创建和签名都在 SignThis 中进行——其页面 `https://signthis.getvela.app`，或持有 `https://signthis.getvela.app/*` 主机权限的 SignThis Chrome 扩展。
- **旧版 passkey：rpId = `getvela.app`**——此前创建的所有 Vela passkey。它们仍被接受，但不再新建，且只在 SignThis 的 Chrome 扩展中使用（凭 `https://getvela.app/*` 的主机权限）。任何网页都不会请求它们，Vela 的 SignThis 也不会：从 SIGNTHIS-PROTOCOL-002 起，网页只为自己的主机名签名，Vela 客户端也不会把 `getvela.app` 的请求交给任何网页。
- **每个钱包只有一个 rpId。** 一个钥匙集合的全部钥匙共用一个 rpId。rpId 属于集合：当前集合与创建集合各有一个，只有在迁移到新 passkey 之后两者才不同（A.10）。不会添加另一个 rpId 的钥匙。合约不读取 rpId（A.1），所以链会接受混合的集合；这是客户端的规则（`safe_keys::build_key_change`，拒绝原因 `mixed_rp_ids`）。
- **两类各自的保证。** 新 passkey 只能被 `signthis.getvela.app` 的页面使用：浏览器拒绝其他任何来源——钱包的页面、其 iframe、`about:blank` 和 `blob:` 文档都包括在内——不需要任何区域规则。剩下的是能控制该主机部署或该域名 DNS 的一方（A.11）。旧版 passkey 可被 `getvela.app` 下的任何页面使用；区域规则收窄了这一点（A.11），仍有两种情况未被堵住。
- 自定义域名：2026 年 12 月 14 日之前，Vela 的 Chrome 扩展（现已停用）允许用户在创建第一把钥匙之前为钱包指定自己的域名。此类钱包的全部 passkey 属于该域名；网页钱包通过部署在该域名上的 SignThis 为它签名。
- 部署在其他主机上的网页钱包副本使用自己的主机名作为 rpId（其 passkey 与 getvela.app 的不同）；本地开发使用 `localhost`。
- 一个 SignThis 网页端点只服务 rpId 等于其主机名的账户（SIGNTHIS-PROTOCOL-002 §4.1）。SIGNTHIS-PROTOCOL-001 的版本也会为其主机所在的上级域名签名；请求方不再为此打开它。

**凭证创建参数。** rpId 为 `signthis.getvela.app`（不再是 `getvela.app`），在每个请求中明确写出。`pubKeyCredParams` 仅 `[{type: "public-key", alg: -7}]`（不提供 RS256，RSA 凭证无法在链上验证）；`authenticatorSelection`：`residentKey: "required"`、`requireResidentKey: true`、`userVerification: "required"`，以及用户选择的位置对应的 `authenticatorAttachment` 和 `hints`；`attestation: "direct"`；`extensions: {credProps: true}`，`credProps.rk === false` 时拒绝；`excludeCredentials` 为同一钱包已创建的钥匙。`user.id` = `UTF8(name) ‖ 0x00 ‖ UTF8(uuid-v4)`，`user.name` = `user.displayName` = name。uuid 按每把钥匙生成，不用于区分钱包。名称最多 27 字节，使 `user.id` 不超过 WebAuthn 的 64 字节（SignThis 在超过 64 字节时改用 16 个随机字节）。

**用户验证要求。** 创建和签名都要求 `userVerification: "required"`；合约要求 UV 位（A.1）。

**Credential ID 管理。** Credential ID 不上链，不参与地址计算。客户端在本地把它与公钥一起保存在账户记录中，签名时放入 `allowCredentials`，并据此选择 verifier（A.7）。凭证均为可发现凭证，所以丢失 Credential ID 不影响使用：在 `allowCredentials` 为空的情况下发起 get，由认证器列出可用的 passkey。

**Authenticator Data 格式。** `rpIdHash(32) ‖ flags(1) ‖ signCount(4) ‖ [扩展]`，至少 37 字节。rpIdHash = `sha256(rpId)`。flags 必须含 UV（`0x04`），通常还含 UP（`0x01`）。合约按原样使用全部字节。

**Client Data 格式。** clientDataJSON 必须以 `{"type":"webauthn.get","challenge":"` 开头、以 `}` 结尾（按 WebAuthn Level 2 的序列化，主流浏览器均如此）。clientDataFields 是挑战值的结束引号及其后逗号之后、末尾 `}` 之前的全部文本，例如 `"origin":"https://signthis.getvela.app","crossOrigin":false`，不得为空。

**Challenge 构造规则。** 交易：SafeOp 哈希；消息（EIP-1271、ERC-6492）：SafeMessage 哈希；均为 32 字节，在 clientDataJSON 中以 base64url（无填充）出现。登录和钥匙恢复中的 challenge 是一次性随机数或由 Vela 核心构造的配方（SignThis SPEC §3.1），不授权任何交易。

**独立凭证访问方式。** 任何能以该账户的 rpId 发起 `navigator.credentials.get` 的 WebAuthn 客户端都可以使用这把 passkey：该主机或其下主机上的网页，或持有其主机权限的 Chromium 扩展——SignThis 扩展保存一组 rpId（默认 `getvela.app`，其次 `signthis.getvela.app`），每个都有精确的主机权限；请求要写明 rpId（未写明的按第一个签名）。合约不检查 origin，所以任何满足 A.1 的断言都有效。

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

**Proxy 合约。** SafeProxy v1.4.1，由工厂创建。创建代码为 `SafeProxyFactory.proxyCreationCode()`（选择器 `0x53e5d935`）的返回值：486 字节，全文见 `parameters.json`（`account.proxyCreationCode`），keccak256 = `0x1856e0ee08399d74e0ea0b03adca210aeade6f748969ac023cdcb4dd62dcaf5f`。已部署账户的运行时代码哈希为 `0xd7d408ebcd99b2b70be43e20253d6d92a8ea8fab29bd3be7f55b10032331fb4c`（`account.proxyRuntimeCodeKeccak`）。

**Proxy Factory 合约。** SafeProxyFactory v1.4.1，`createProxyWithNonce(address _singleton, bytes initializer, uint256 saltNonce)`（选择器 `0x1688f0b9`）。

**Fallback Handler。** Safe4337Module 本身（它继承 Safe 的 CompatibilityFallbackHandler，因此同时提供 ERC-4337 入口和 EIP-1271 `isValidSignature`）。不使用 Safe 的独立 CompatibilityFallbackHandler。

**账户初始化规则。** 账户由 `Safe.setup`（选择器 `0xb63e800d`）初始化，参数为：

| 参数                                         | 值                                                                              |
| -------------------------------------------- | ------------------------------------------------------------------------------- |
| `_owners`                                    | `[SafeWebAuthnSharedSigner, signerProxy(k₁), …, signerProxy(kₙ₋₁)]`（A.4、A.5） |
| `_threshold`                                 | m，创建时选定：1 ≤ m ≤ n ≤ 7，默认为 1                                          |
| `to`                                         | MultiSend `0x38869bf66a61cF6bDB996A6aE40D5853Fd43B526`                          |
| `data`                                       | `multiSend(bytes)`（`0x8d80ff0a`），内容见下                                    |
| `fallbackHandler`                            | Safe4337Module                                                                  |
| `paymentToken`、`payment`、`paymentReceiver` | `0`、`0`、`0`                                                                   |

MultiSend 中的每笔子交易编码为 `operation(1) ‖ to(20) ‖ value(32) ‖ dataLength(32) ‖ data`，依次为：

1. DELEGATECALL（1）SafeModuleSetup `enableModules([Safe4337Module])`（`0x8d0dc49f`）；
2. DELEGATECALL（1）SafeWebAuthnSharedSigner `configure((x₀, y₀, 0x100))`（`0x0dd9692f`），把钥匙 0 写入账户自己的存储；
3. 对每把额外钥匙 kᵢ（按创始顺序）：CALL（0）SafeWebAuthnSignerFactory `createSigner(xᵢ, yᵢ, 0x100)`（`0x0d2f0489`），在同一笔交易中部署该钥匙的 signer proxy。

全部 value 为 0。ABI 头部：owners 偏移 `0x100`，data 偏移 `0x120 + 32·N`（N 为钥匙数）。完整的 setupData 见测试向量。

**Owner 管理规则。** 创始 Owner 每把创始钥匙一个，共 1–7 个。此后由账户自己在一笔由其 m 把现有钥匙签名的操作中增加、删除或替换 Owner，或更改 m，遵循 A.10 的规则：先在以太坊上，再在其他每个网络上。Vela 客户端只从它自己的“钥匙”页面构造此类更改，并拒绝 dApp 发起的任何此类自调用（`app::self_call_guard`）。

**签名阈值规则。** m，创建时选定（1 ≤ m ≤ n ≤ 7；默认为 1，2026 年 12 月 15 日之前创建的每个账户都是 1），此后可以更改（A.10）。m = 1 时，任何一把钥匙都可以单独授权任何操作，因此每把钥匙都等同于对账户的完全控制；m > 1 时，需要 m 把钥匙共同授权。

**Module 与 Guard 配置。** 唯一启用的 Module 是 Safe4337Module（它只执行 EntryPoint 在账户签名验证通过后转来的操作）；不设置 Guard（guard 槽 `0x4a204f620c8c5ccdca3fd54d003badd85ba500436a431f0cbda4f558c93c34c8` 为 0）；fallback handler 槽 `0x6c9a6c4a39284e37ed1cf53d337577d14212a4870fb976a4366c693b939918d5` 为 Safe4337Module。这些都永不更改（A.10）。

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

**Signer 地址计算规则。** `signerProxy(x, y) = CREATE2(SafeWebAuthnSignerFactory, salt = 0x00…00, keccak256(proxyCreationCode ‖ abi.encode(SafeWebAuthnSignerSingleton, x, y, uint256(0x100))))`，即 `getSigner(x, y, 0x100)`。代理创建代码 437 字节，全文见 `parameters.json`（`account.signerProxyCreationCode`），keccak256 = `0x0d5fd9a924d7d85f619f05d25772216efaf637e818a5ac0dfea06c4373eabbcc`，它包含在工厂运行时代码偏移 `0x675` 处（solc 0.8.26，与 npm 包 `@safe-global/safe-passkey` 0.2.0 中的不同）。

**公钥与 Signer 的绑定规则。** 共享 Signer：钥匙与账户的绑定是账户存储中的配置。代理：代理地址本身承诺了 (x, y, verifiers)。verifiers 固定为 `0x100`，从链上读取钥匙的客户端 MUST 要求这一点：读到的配置中 verifiers 字恰为 32 字节的 `0x…0100`——高 16 位没有预编译地址，验证器是 P256VERIFY 预编译 `0x100`——否则拒绝该钥匙，不论其 (x, y) 推导出什么。其他任何 verifiers 字下的 Signer 都由某人任选的合约来验证（A.9、A.13.10）。

**EIP-1271 签名验证接口。** 两种 Signer 都实现 `isValidSignature(bytes data, bytes signature)`（返回 `0x20c13b0b`，消息为 `keccak256(data)`）和 `isValidSignature(bytes32 message, bytes signature)`（返回 `0x1626ba7e`）。Safe v1.4.1 的 `checkSignatures` 调用前者，所以 Signer 验证的 challenge 是 SafeOp 或 SafeMessage 的 EIP-712 哈希。签名载荷为 `abi.encode(bytes authenticatorData, string clientDataFields, uint256 r, uint256 s)`。

**P-256 验证机制。** 见 A.1：只使用地址 `0x100` 的 P256VERIFY 预编译，要求 UV 位。

**合约部署地址及字节码哈希。** 见上表。SafeWebAuthnSignerFactory 和 SafeWebAuthnSignerSingleton 在 A.6 列出的每个网络上都存在。

### A.5 账户地址计算规范

**确定性部署机制。** CREATE2，由 SafeProxyFactory 在 `createProxyWithNonce` 中执行。

**部署工厂地址。** `0x4e1DCf7AD4e460CfD30791CCC4F9c8a4f820ec67`。

**创始顺序。** 钥匙 0 是钱包创建时的第一把钥匙，位置固定；其余钥匙按 `x ‖ y`（各 32 字节大端）升序排列。重复的钥匙被拒绝（`setup` 会以 GS203/GS204 回退，而 CREATE2 仍承诺该初始化数据，得到一个永远无法部署的地址）。至少 1 把，至多 7 把。钥匙 0 是唯一的自由度：同一组钥匙以不同钥匙为钥匙 0，得到不同的账户。

**初始化数据编码规则。** 见 A.3 的 setupData，其中 `_threshold` 为账户的 m。

**地址也承诺 m。** `saltNonce` 只取决于钥匙，但 setupData 含有 `_threshold`，所以同一组钥匙配以不同的 m，得到不同的账户。m = 1 时，地址就是引入 m-of-n 之前每个账户原有的地址。

**Salt 生成规则。** `saltNonce = keccak256(x₀ ‖ y₀ ‖ x₁ ‖ y₁ ‖ … ‖ xₙ₋₁ ‖ yₙ₋₁)`，按创始顺序，各 32 字节。工厂内部的 CREATE2 salt = `keccak256(keccak256(setupData) ‖ saltNonce)`。

**Init Code 计算规则。** ERC-4337 的 `initCode = SafeProxyFactory ‖ createProxyWithNonce(SafeL2, setupData, saltNonce)` 的调用数据；在 v0.7 线格式中拆为 `factory` 和 `factoryData`。

**账户地址计算公式。**

`proxyCreationCode` 即 A.3 的那段字节（`parameters.json` → `account.proxyCreationCode`）；计算地址不需要任何节点。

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
| 钥匙 1、2、3，m = 2（`mOfN`）                   | `0x3b0e04f0366bA6F2F89A3e6abfdF6e2D36f387d0` |

每个向量都附有 saltNonce、setupData、CREATE2 salt、initCode 和额外 Owner 的地址。

### A.6 账户部署规范

**支持的区块链网络及 Chain ID。** 客户端内置六个网络，每个都带它的公共测试网。2026-12-14 逐一核验（`scripts/spec/verify-account-001-onchain.mjs`）：下列 12 个网络都有 A.3 和 A.4 的全部账户合约（含 signer 工厂），字节码与以太坊相同，并且 `0x100` 的 P256VERIFY 预编译对有效签名返回 1、对无效签名不返回 1。

| 网络      | Chain ID | 测试网            | Chain ID |
| --------- | -------- | ----------------- | -------- |
| Ethereum  | 1        | Sepolia           | 11155111 |
| BNB Chain | 56       | BNB Chain Testnet | 97       |
| Base      | 8453     | Base Sepolia      | 84532    |
| Polygon   | 137      | Polygon Amoy      | 80002    |
| Arbitrum  | 42161    | Arbitrum Sepolia  | 421614   |
| Arc       | 5042     | Arc Testnet       | 5042002  |

其他 EVM 网络都由用户自己添加；添加之前，客户端会检查 A.3、A.4 的每个合约和预编译是否存在。Gnosis（100）不是受支持的网络：只读取其上的旧注册表（A.9）。在用户添加的网络上，如果 SafeWebAuthnSignerFactory 和 SafeWebAuthnSignerSingleton 不存在，单钥匙账户完全可用；多钥匙账户可以部署且地址相同，但 setup 中的 `createSigner` 调用落在没有代码的地址上，额外钥匙的 signer proxy 没有被部署，所以**只有钥匙 0 能签名**。任何人都可以通过 Safe 的确定性部署工厂把工厂部署到这样的网络上（地址相同），之后再调用 `createSigner` 补上代理，额外钥匙即可使用。

**合约部署地址。** 见 A.3、A.4。

**账户初始化参数。** 见 A.3。

**Counterfactual 账户规则。** 地址在部署前即可计算，任何网络上都可以向它转账。账户在某个网络上的第一笔 UserOperation 携带 initCode，在验证签名之前部署并初始化账户；由于额外钥匙的 signer proxy 在 setup 中部署，任何一把创始钥匙都可以签署这第一笔操作。

**以太坊记录（保存到以太坊）。** 账户在以太坊（chain 1）上的第一笔 UserOperation（无论其内容）部署账户，从此以太坊的状态就是账户配置的记录：`getOwners()`，`getThreshold()`，共享 Signer 的 `getConfiguration(account)`，各代理的 `getConfiguration()`，以及账户的 `SafeSetup` 事件（A.10）。账户自此才算可恢复（5.7）。

**适用于所有客户端的规则。** 当发送方在以太坊上没有代码时，客户端不得（MUST NOT）在以太坊（chain id 1）以外的任何链上提交带 initCode 的 UserOperation。“有代码”按下面第二条规则判定；未知按没有代码处理。Vela Relay 作为纵深防御也会拒绝这样的操作：它通过自己的以太坊 RPC 读取 chain 1 上的 `eth_getCode(sender)`，没有代码时回答 `-32040`，读不到以太坊时回答 `-32041`，从不凭猜测放行（VELA-RELAY-API-001 §5.4，`ethereum_record::needs_ethereum_record`）。客户端不得依赖这道关卡：别的 relay，或直接调用 `EntryPoint.handleOps` 的任何人，都不会拒绝。

Vela 客户端的规则：

- 以太坊上尚无代码时，只允许在以太坊上发送；其他网络的发送一律拒绝，并说明原因（`activation::submit_gate`）。消息签名不受此限（未部署账户以 ERC-6492 签名）。
- 以太坊上的部署状态由两个独立提供方（两个运营方，按可注册域名区分）的 `eth_getCode` 共同确认，或由用户自行选择单独使用的自己的节点确认，或由客户端通过自己的 RPC 读到的账户本身的部署操作确认，与 A.13.9 对智能体的要求相同：EntryPoint 针对客户端所提交 userOpHash 的 `UserOperationEvent`，`success` = 1，以及它针对该哈希和本账户的 `AccountDeployed`，二者在同一笔交易中（对该交易调用 `eth_getTransactionReceipt`），并且账户地址上 `eth_getCode` 的哈希等于 SafeProxy 运行时代码的哈希（`account.proxyRuntimeCodeKeccak`）。单一提供方的 `eth_getCode` 只算“未知”，说法不一致也算“未知”，有事件而没有该代码同样算“未知”，未知不算已部署（`activation::activation_from_answers`）。Relay 的回执是 relay 的说法，证明不了什么：它可以告诉客户端去读哪一笔交易，但不能代替那笔交易的内容。客户端自己的部署操作还在途中时——提交不到十分钟，且它的 RPC 还看不到对应的交易——状态是“未知”，而不是“未部署”，因此客户端不会提示再发一次；一旦它的 RPC 看到这笔交易，要么证明已部署，要么立即结束等待（执行失败，或其中是另一笔操作）；十分钟从客户端自己提交时起算，任何回执都不能推后（`activation::deployment_pending`）。
- 在其他网络上部署时，initCode 用从以太坊读出的账户创始集合构造（A.10）——每个配置的 verifiers 字都是 `0x100`（A.4）——并检查它推导出的地址等于该账户；不相等即拒绝（`safe_config::record_step`、`user_op::init_code_for_account`）。此后钥匙若有更改，同一笔操作还带上让该网络同步的自调用（A.10）。

**账户部署交易格式。** 带 initCode 的 UserOperation（A.7），由 bundler 通过 `EntryPoint.handleOps` 提交，或由任何外部账户直接调用 `handleOps` 提交。

**部署结果验证方法。** `eth_getCode(account)` 的 keccak256 为 `0xd7d408ebcd99b2b70be43e20253d6d92a8ea8fab29bd3be7f55b10032331fb4c`；存储槽 0 为 SafeL2；`getThreshold()` = 账户的 m（更改之前为创始时的 m，A.10）；`getModulesPaginated(0x1, 10)` = `[Safe4337Module]`；fallback handler 槽为 Safe4337Module；guard 槽为 0；按 A.4 读出每个 Owner 的钥匙，按 A.5 推导出的地址等于账户地址。

### A.7 交易与签名规范

**交易数据结构。** ERC-4337 v0.7 UserOperation：

| 字段                                                         | 值                                                                                                                                                                                                                                                                                                           |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `sender`                                                     | 账户地址                                                                                                                                                                                                                                                                                                     |
| `nonce`                                                      | `EntryPoint.getNonce(sender, 0)`（key 0）                                                                                                                                                                                                                                                                    |
| `factory`、`factoryData`                                     | 未部署时为 initCode 的两部分，否则省略                                                                                                                                                                                                                                                                       |
| `callData`                                                   | 单笔：`executeUserOp(to, value, data, 0)`（`0x7bb37428`）；多笔：`executeUserOp(MultiSend, 0, multiSend(packed), 1)`，其中每笔子交易都是 CALL（operation 0）。经 Vela Relay 时一律采用 MultiSend 形式，即便只有一笔调用，因为手续费是批处理中的一笔调用（VELA-RELAY-API-001 §4.1）。不使用 MultiSendCallOnly |
| `callGasLimit`、`verificationGasLimit`、`preVerificationGas` | 来自 bundler 的估算（Vela 的取值规则见 `user_op::in_band_gas_limits`）                                                                                                                                                                                                                                       |
| `maxFeePerGas`、`maxPriorityFeePerGas`                       | 通过 Vela Relay 时为 0（见下文 Gas 支付）                                                                                                                                                                                                                                                                    |
| paymaster 字段                                               | 不使用                                                                                                                                                                                                                                                                                                       |
| `signature`                                                  | 见下文                                                                                                                                                                                                                                                                                                       |

**交易哈希计算规则。** 被签名的 SafeOp 哈希是 EIP-712 哈希，domain 为 `EIP712Domain(uint256 chainId,address verifyingContract)`，`verifyingContract` = Safe4337Module，类型为：

```text
SafeOp(address safe,uint256 nonce,bytes initCode,bytes callData,uint128 verificationGasLimit,uint128 callGasLimit,uint256 preVerificationGas,uint128 maxPriorityFeePerGas,uint128 maxFeePerGas,bytes paymasterAndData,uint48 validAfter,uint48 validUntil,address entryPoint)
```

其中 `initCode` 为 `factory ‖ factoryData`（无则为空），`paymasterAndData` 为空字节，`entryPoint` 为 EntryPoint v0.7。Vela 签名时 `validAfter = 0`；m = 1 的账户 `validUntil = 当前时间 + 1800 秒`；m > 1 时至多为 `当前时间 + 86,400 秒`（一天，用来从多台设备或多个人那里收集签名），并作为截止时间显示（`safe_keys::validity_window_for`）。从不签署永不过期的操作。EntryPoint 自己的 userOpHash（用于追踪）按 v0.7 `getUserOpHash` 计算，与 SafeOp 哈希不同。

**WebAuthn Challenge 构造规则。** challenge = SafeOp 哈希（32 字节）。站点的消息（`personal_sign`、EIP-712）先由 Safe4337Module 的 `isValidSignature` 规则包装为 SafeMessage：`keccak256(0x1901 ‖ domainSeparator(chainId, 账户地址) ‖ keccak256(abi.encode(keccak256("SafeMessage(bytes message)"), keccak256(abi.encode(bytes32 原哈希)))))`，challenge 为该哈希。

**Signer 签名编码规则。**

```text
userOp.signature   = validAfter(6) ‖ validUntil(6) ‖ contractSignatures
contractSignatures = static₁ ‖ … ‖ staticₘ ‖ dynamic₁ ‖ … ‖ dynamicₘ
  staticᵢ  = r(32) ‖ s(32) ‖ v(1)
    r      = verifier 地址（左侧补零）：钥匙 0 为 SafeWebAuthnSharedSigner，其余为该钥匙的 signer proxy
    s      = dynamicᵢ 相对 contractSignatures 起点的偏移（第一个为 65·m）
    v      = 0（合约签名）
  dynamicᵢ = dataLength(32) ‖ data
    data   = abi.encode(bytes authenticatorData, string clientDataFields, uint256 r, uint256 s)
  m 个部分按 verifier 地址升序排列，恰好 m 个
```

m = 1 时即 `r ‖ 65 ‖ 00 ‖ dataLength ‖ data`，也就是引入 m-of-n 之前每个账户的编码。Safe 的 `checkSignatures` 要求 verifier 严格升序，且每一个都是 Owner；Safe4337Module 拒绝比 m 个部分所需更长的签名。validAfter、validUntil 为大端 6 字节，并已包含在 SafeOp 哈希中。EIP-1271 消息签名使用不带前 12 字节的 `contractSignatures`；账户在消息所在链上尚未部署时，再按 ERC-6492 包装为 `abi.encode(SafeProxyFactory, createProxyWithNonce 调用数据, contractSignatures) ‖ 0x6492…6492`，即账户的创始 initCode——所以在那里签名的是 m 把创始钥匙（A.10）。

**m 个签名。** 签名数量由操作所在网络上的阈值决定：那里 m 个不同的现有 Owner——对于部署账户的操作，则是 m 把创始钥匙，因为验证针对的是 setup 刚写入的 Owner。SafeOp 哈希和 WebAuthn challenge 与谁签名无关：每把钥匙签同一个 challenge，各经自己的 verifier，由客户端把 m 个部分组合起来（`safe_keys::signature_progress`，它对照各自的钥匙和 challenge 检查每个断言，并说明还缺哪些钥匙）。估算用的占位签名形状相同：m 个部分，用在该网络上能签名的 m 把钥匙的 verifier（共享 Signer 是其中之一时优先选它），r = s = 1（`safe_keys::dummy_signature`）；relay 会加上每多一个签名的验证开销（VELA-RELAY-API-001 §3）。

**交易提交与执行规则。** EntryPoint 调用账户（经 fallback 到 Safe4337Module）的 `validateUserOp`：模块从签名前 12 字节取出有效期，计算 SafeOp 哈希，调用 `Safe.checkSignatures`；通过后 EntryPoint 调用 `executeUserOp` 执行。超出有效期的操作被 EntryPoint 拒绝（AA22）。

**Gas 支付机制。** 账户用自己的余额付费，Vela 不代付。经 Vela Relay 提交时采用“带内付费”：`maxFeePerGas = maxPriorityFeePerGas = 0`，批处理的最后一笔是付给 relay 报价中 `recipient` 的普通 CALL（原生币转账，或 USDC、USDT、DAI、PYUSD 等的 `transfer(recipient, amount)`；Tempo（用户可以自己添加的网络）用 pathUSD）。客户端支付的费用按 VELA-RELAY-API-001 §4.2 的公式计算，那是唯一定义它的地方（A.13.6 逐步套用）。Vela 客户端至少付这个数，并拒绝高于自身链上读数 3 倍的 relay gas 价格。m > 1 时，操作（含手续费）在收集 m 个签名之前就已构造，收集可能长达一天：其间网络费用若超出手续费，relay 会先保留该操作，然后拒绝它，`rejection_reason` 为 `fee_below_market`（VELA-RELAY-API-001 §4.2、§7）；不会发送任何东西，也不付任何费用，操作需重新构造并再次签名。不经 relay 时，任何外部账户都可以直接调用 `EntryPoint.handleOps`，此时可以不带付费子交易。

### A.8 服务与通信规范

**接口规范。** 账户依赖或可能用到的每个服务，都有一份固定的接口规范，带有自己的标识，像本附录一样分版本、只增不改，与账户规范一起放在 `docs/spec/`：通俗的概述、规范性规则、机器可读的 schema、使用真实数值的示例，以及安全说明。每个实现以及本仓库中的客户端，每次改动都要对照它测试。

| 标识                  | 接口                                                                                                     | 机器可读                                                                    |
| --------------------- | -------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| VELA-RELAY-API-001    | Vela Relay 的 JSON-RPC：bundler 方法、带内付费、以太坊记录关卡、错误、REST、传输                         | `docs/spec/VELA-RELAY-API-001/openrpc.json`（OpenRPC）                      |
| SIGNTHIS-PROTOCOL-001 | SignThis 协议 v1：请求、配方、通道、答复、版本与身份、请求方必须做的检查                                 | `docs/spec/SIGNTHIS-PROTOCOL-001/request.schema.json`、`answer.schema.json` |
| SIGNTHIS-PROTOCOL-002 | 在 SIGNTHIS-PROTOCOL-001 基础上只改一条规则：网页只为自己的主机名签名（spec 114）                        | `docs/spec/SIGNTHIS-PROTOCOL-002/request.schema.json`、`answer.schema.json` |
| ELUME-API-001         | Elume 的 HTTP API：inspect、explain、账户与点数、经 EIP-4361 获取的客户端凭证（可选；Vela 钱包不调用它） | `docs/spec/ELUME-API-001/openapi.json`（OpenAPI）                           |

**Bundler 接口与 Relay 接口**（规范：VELA-RELAY-API-001）。Vela Relay（默认 `https://vela-relay-cf.getvela.app`），JSON-RPC 2.0，`POST {relay}/{chainId}`，请求头 `x-vela-rpc-url` 告诉 relay 用哪个 RPC 读链。客户端使用的方法：

| 方法                               | 参数                      | 回答                                                                                                                                           |
| ---------------------------------- | ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `vela_getInBandGasQuote`           | `[{safeAddress}]`         | 每种付费资产一行：`asset`（native/erc20）、`recipient`、`feeToken`、`balance`、`decimals`、`symbol`、`usdBalance`、`usdPrice`、`minimumAmount` |
| `pimlico_getUserOperationGasPrice` | `[]`                      | 各速度档的 `maxFeePerGas`、`maxPriorityFeePerGas`、`networkFeePerGas`，以及 relay 按 `settlementGas` 计费时的 `inBandFeePerGas`                |
| `eth_estimateUserOperationGas`     | `[op, entryPoint]`        | `verificationGasLimit`、`callGasLimit`、`preVerificationGas`，以及 relay 按其计费时的 `settlementGas`                                          |
| `eth_sendUserOperation`            | `[op, entryPoint, tier?]` | userOpHash                                                                                                                                     |
| `eth_getUserOperationReceipt`      | `[userOpHash]`            | 回执                                                                                                                                           |
| `pimlico_getUserOperationStatus`   | `[userOpHash]`            | 操作当前所处的状态（`status`），以及被拒绝的原因（`rejection_reason`）                                                                         |

这六个方法即 `parameters.json` → `services.relayMethods`。REST：`GET /v1/treasury/{chainId}`（relay 是否服务该链；A.13.6）、`GET /v1/account/{chainId}/{safe}`。op 采用 v0.7 非打包 JSON（数值为十六进制），relay 拒绝未知字段。发送方在以太坊上没有代码时，chain 1 以外带 initCode 的操作会被拒绝（A.6；`-32040`，读不到以太坊时 `-32041`）。估算时的签名必须与真实签名等长，可差的余量见 VELA-RELAY-API-001 §3（客户端使用 flags 为 `0x05` 的 37 字节 authenticatorData、端点自己的 `clientDataFields` 和假的 r、s；A.13.6）。

**RPC 接口。** 读链使用公共 RPC（Vela 客户端的列表内置其中，来自其源代码里的 `scripts/chain-rpcs.json`）或用户自己的节点：`eth_getCode`、`eth_call`（`getNonce`、`getOwners`、`getConfiguration`、余额）、`eth_getLogs`（UserOperationEvent，topic `0x49628fd1471006c1482da88028e9ce4dbb080b815c9b0344d39e5a8e6ec1419f`；AccountDeployed，topic `0xd51a9c61267aa6196961883ecf5ff2da6619c37dac0fa92122513fb32c032d2d`，`parameters.json` → `userOperation.accountDeployedTopic`）。

**必要的通信协议：SignThis**（规范：SIGNTHIS-PROTOCOL-001，协议 v1，其最后一次修订的文本保存在 `docs/spec/SIGNTHIS-PROTOCOL-001/text/`；从 `0f236eeb…` 起的每个页面遵循 SIGNTHIS-PROTOCOL-002，其文本为 `services/signthis/SPEC.md`、`CHANNELS.md` 和 `DEPLOY.md`，它只改一条规则——网页只为自己的主机名签名，所以 `signthis.getvela.app` 上的 Vela 页面在任何 WebAuthn 调用之前就拒绝 `getvela.app` 的请求——其余消息一概不变；请求方凭答复的 `signer.version` 区分两者）。网页钱包的每个签名都在 SignThis 中确认；没有自己浏览器的客户端（例如 AI 智能体）以链接或待粘贴文本的形式把请求交给用户（A.13.2）。请求说明 challenge 由什么构成（配方），页面自己构建 challenge、与 `expect` 比较、逐项展示后签名。Vela 只打开经过核验的页面：获取 `<origin>/b/<H>/sign.html`（无缓存、无凭证、不跟随重定向），其 SHA-256 必须等于一个固定版本 H，顺序与规则见 SIGNTHIS-PROTOCOL-001 §4.2。固定版本（`parameters.json` → `services.signThisWebVersions`，所有网页端点共用一份，Vela 的和用户自己的都一样）：`0f236eeb85f3507c5dff25cd312777e00c394f98bcefb49eb483b8c1a5165cc6`（SignThis `3fca791`，SIGNTHIS-PROTOCOL-002，启动版本，即被打开的版本）、`624cc5a61d77c893e058363f7b51bd8f0b465396b88aa7fdbfcc82d8dd5e131f`（`25768ce`，协议 001）和 `3226f51ea3223bd6b89af56cb2e9061fdcaa4f302c63467b993b12609bff6895`（`d405c34`，协议 001）；扩展的固定版本是同样三个（`services.signThisExtensionVersions`）。答复只有在 SIGNTHIS-PROTOCOL-001 §4.3 的每一条检查都成立时才被接受——那是唯一的一份编号清单，第 1 至 8 条，只在那里列出。SignThis 的 Chrome 扩展 ID 为 `akjipodoldpmankbgdefhiljmfjeemhl`。

**解释（可选）。** SignThis 可以把请求交给解释器（默认 Elume），由用户在解释器自己的页面上打开；Elume 的 HTTP API 是 ELUME-API-001。Vela 钱包从不调用 Elume，账户的任何部分都不依赖它。

**独立部署规范。**

- Relay：`services/vela-relay`（Docker：`compose.yaml`，需要 Redis 和 Iggy；Cloudflare Worker 版本在 `services/vela-relay/vela-relay-cf`）。它从链目录读取各网络的 RPC（默认 `https://ethereum-data.getvela.app`，可用 `VELA_RELAY_CHAIN_DIRECTORY_URL` 替换），并从 Binance 读取原生币价格。
- SignThis：`services/signthis/DEPLOY.md`。部署在某个域名之下的页面只能为该域名的 passkey 签名。
- 网页钱包：`app-web/vela-wallet`。部署在其他域名上的网页钱包使用该域名的 passkey。
- SignThis 的 Chrome 扩展：`services/signthis`（`build-extension.ts`，可复现构建；Vela 每个版本都附带由其提交构建的安装包）。

**服务替换规则。** 设置 → 服务端点：relay 地址可以换成任何部署；SignThis 端点可以添加多个，每一个在每次签名前都按上述规则核验（Vela 自己的也不例外）。普通的 ERC-4337 bundler 不接受 `maxFeePerGas = 0` 的操作，因此不能直接替代 Vela Relay；替代方式是另一个 Vela Relay 部署，或用外部账户直接调用 `handleOps`。

### A.9 独立客户端与签名规范

**账户发现机制。**

1. 已保存到以太坊的账户：输入地址，读取它在以太坊上的记录（A.10）：`getOwners()` 和 `getThreshold()`；singleton、guard 和 fallback handler 槽以及 `getModulesPaginated` MUST 与 A.3 一致；钥匙 0 取自共享 Signer 的 `getConfiguration(account)`；其余每个 Owner 调用各自的 `getConfiguration()`。每个 verifiers 字 MUST 恰为 `0x100`（A.4）；共享 Signer 以外的 Owner 是它所答钥匙的 `getSigner(x, y, 0x100)` 时为 signer proxy，否则是 Vela 无法用来签名的 Owner。创始集合 MUST 推导出输入的地址。未按 A.3 设置的 Safe，或其创始集合推导不出其地址，则拒绝（`vectors.json` → `record`）。
2. 2026 年 12 月之前创建的账户（其 passkey 是旧版 `getvela.app` 的：登录本身在 SignThis 扩展中进行，A.2）：只读查询 Gnosis（chain 100）上的旧密钥登记合约 WebAuthnP256PublicKeyRegistry `0x94fD1A891EB6c5F340622Baf2F3A0cb70A941EA9`（不再写入）。所用 ABI：`hasEntry(bytes publicKey)`；`getGroupsOfKey(bytes publicKey, uint256 offset, uint256 limit, bool newestFirst)` → `(uint256 total, uint256[] unitIds)`；`getUnit(uint256)` → `(string rpId, bytes metadata, bytes groupPublicKey, bytes32 contentHash, uint32 memberCount, uint256 createdAt)`；`getGroupMembers(uint256 unitId, uint256 offset, uint256 limit, bool newestFirst)` → `(uint256 total, uint256[] ids, (bytes publicKey, bytes attestation, bytes credentialId, bytes authenticatorAttachment, bytes transports, uint256 createdAt)[])`。公钥参数为 65 字节 `04 ‖ x ‖ y`；成员按创始顺序（升序）读取。metadata 是 JSON，其中的 `address` 只是声明：只有成员推导出的地址等于它时，该单元才算一个账户。
3. 从一次 passkey 签名恢复公钥：P-256 签名最多恢复出两个候选公钥；结合地址（单钥匙：候选推导出该地址），或结合登记合约，确定真正的钥匙。

**账户状态查询。** `eth_getCode`；`getOwners()`、`getThreshold()`——在每个网络上分别读取，在该网络更新之前可能与以太坊不同（A.10）；A.4 的 `getConfiguration`；`EntryPoint.getNonce(account, 0)`；各资产余额。

**必要账户信息的保存与恢复。** 已保存到以太坊的账户：只需地址和一把属于其现有钥匙的 passkey，其他一切都在链上（某把创始钥匙被删除之后，创始集合取自部署区块上的 `SafeSetup`——请保存该区块，或部署交易的哈希）。尚未保存到以太坊的多钥匙账户：钥匙集合只保存在创建它的浏览器中；丢失后只能逐一使用该账户的全部 passkey，由客户端按“子集 × 候选 × 钥匙 0 × m”搜索出能推导出该地址的集合（`safe_config::recover_founding_keys`）。用户应保存：账户地址；多钥匙账户在保存到以太坊之前，还应保存全部创始公钥、哪一把是钥匙 0，以及 m。passkey 的 `user.id` 中含有钱包名称。

**独立交易构建。** 按 A.5、A.7 构建 initCode、callData、SafeOp 哈希和签名。`scripts/spec/independent-client.mjs` 是一个只依据本规范编写的实现。

**可信签名环境。** SignThis：Vela 的部署、用户自己的部署，或 SignThis 的 Chrome 扩展。Vela 没有自己的确认界面（曾带有确认界面的 Vela Chrome 扩展已于 2026 年 12 月 14 日停用）。

**域名失效后的签名路径。** rpId 为 `getvela.app` 或 `signthis.getvela.app` 的 passkey，可以在 Chromium 内核浏览器中通过持有该主机权限的扩展使用：rpId 列表中含有该 rpId 的 SignThis 扩展（自行分发，可从源代码构建，A.2）。浏览器判断扩展能否使用该 rpId 依据的是主机权限，不访问该域名（两个 rpId 均已验证，且 `getvela.app` 的所有名称都无法解析，`app-web/vela-wallet/e2e/signthis-extension-rp-id.e2e.ts`）。扩展为通过 postMessage 交给它的请求签名；部署在任何主机上的网页钱包副本，只要把 rpId 设置为 `getvela.app`，就是这样的请求方（目前是 `app-web/vela-wallet/src/lib/onboarding/core/passkey.ts#relyingPartyId` 中的 `__VELA_WEBAUTHN_PROXY_RPID__` 设置）。

**独立交易提交。** 自己部署的 Vela Relay；或任何持有原生币的外部账户直接调用 `EntryPoint.handleOps([op], beneficiary)`。

### A.10 钥匙更改、账户升级与迁移规范

**合约提供的能力。** Safe v1.4.1 允许账户在一笔由其 m 把现有钥匙签名的操作中调用自身：`addOwnerWithThreshold(owner, m)`（`0x0d582f13`）、`removeOwner(prevOwner, owner, m)`（`0xf8dc5dd9`）、`swapOwner(prevOwner, oldOwner, newOwner)`（`0xe318b52b`）、`changeThreshold(m)`（`0x694e80c3`），以及 `enableModule`、`disableModule`、`setGuard`、`setFallbackHandler`。新的 P-256 钥匙通过 `createSigner` 得到它自己的 signer proxy（A.4）；任何实现 EIP-1271 的合约都可以成为 Owner。

**记录：创始集合与现有集合。** 以太坊就是记录（A.6）。账户的配置由两部分组成：**创始集合**——创建时的钥匙和 m；**现有集合**——chain 1 上的 `getOwners()`（Safe 链表顺序）和 `getThreshold()`，每个 Owner 都解析为它的钥匙：共享 Signer 解析为钥匙 0，从账户存储中读取；signer proxy 解析为其 `getConfiguration()` 在 `0x100` 下所答、且其地址本身所承诺的钥匙；其他任何 Owner 解析为 Vela 无法用来签名的 Owner。所有创始代理仍是 Owner 时，创始集合是钥匙 0 加上能推导出该地址的那部分现有代理钥匙及 m；否则取账户的 `SafeSetup(address indexed initiator, address[] owners, uint256 threshold, address initializer, address fallbackHandler)` 事件（主题 `0x141df868a6331af528e38c83b7aa03edc19be66e37ae67f9285bf4f8e3c6a1a8`），在账户部署所在的区块（它自己的部署交易所在区块；公共 RPC 拒绝大范围的区块查询）用 `eth_getLogs` 读取，每个创始 Owner 解析为它的钥匙，连同其阈值。无论哪种方式，创始集合都 MUST 推导出该地址。读到的任何内容都不单独被信任：创始集合由地址证明，现有集合是链上状态（`safe_config::record_step`；`vectors.json` → `record`）。

**以太坊优先。** 钥匙或阈值的每次更改都先在以太坊上进行，且只在以太坊上已有该账户之后（A.6）；其他每个网络随后跟进（见下）。先在别处做的更改会让记录失真。

**更改。** 从现有集合构造，作为 A.7 的 MultiSend 批处理中的 CALL（operation 0，value 0），绝不用 DELEGATECALL，也绝不写入共享 Signer：钥匙 0 在存储中永远保持为创始钥匙，无论它是否仍是 Owner，这让创始集合始终可读。

- 添加钥匙：在 SafeWebAuthnSignerFactory 上 `createSigner(x, y, 0x100)`，然后 `addOwnerWithThreshold(其代理, m)`。新 Owner 成为 `getOwners()` 中的第一个。
- 删除钥匙：`removeOwner(prevOwner, owner, m)`，`prevOwner` 是 `getOwners()` 顺序中排在它前面的 Owner，第一个则为哨兵 `0x0000000000000000000000000000000000000001`。
- 替换钥匙：为新钥匙 `createSigner`，然后 `swapOwner(prevOwner, old, 其代理)`，占据旧钥匙的位置。
- 更改 m：`changeThreshold(m)`。

更改之后：1 ≤ m ≤ n ≤ 7，且至少有 m 个 Vela 能用来签名的 Owner；已是账户钥匙之一的钥匙不会再次添加。更改由 m 把现有钥匙签名（`safe_keys::build_key_change`；`vectors.json` → `keyChange`，含拒绝的情形）。

**其他每个网络跟随以太坊。** 每个网络上的账户相互独立，而 Safe 操作的哈希包含 chain id，所以不存在适用于所有网络的同一个签名。一个网络的 Owner 和阈值等于现有集合时，称它**已同步**。否则用一笔操作使它同步：把它的 Owner 调整为现有集合的自调用——按目标顺序的倒序添加每个缺少的 Owner（先创建其代理），使用该网络的阈值；然后按链表顺序删除每个多余的 Owner，使用该阈值与剩余 Owner 数中较小的一个；最后若 m 仍不同，再 `changeThreshold`。在已部署该账户的网络上，这笔操作由**该网络**的 m 把现有钥匙签名。在尚未部署的网络上，这笔操作携带**创始** initCode 和基于创始集合的同样的自调用，由 m 把**创始**钥匙签名（`safe_keys::plan_updates`；`vectors.json` → `networkUpdate`）。

**未部署网络上的创始钥匙。** 地址承诺创始 setupData：在尚未部署该账户的任何网络上，任何人都可以用创始 initCode 部署它，部署后生效的是**创始钥匙和 m**——包括已被删除的创始钥匙。因此，删除或替换某把创始钥匙、或提高 m 的更改，要等账户使用的每个网络都更新之后才算完成：逐一部署并更新，以太坊优先。若创始钥匙泄露，在以太坊上删除它，更新你打算使用的每个网络，并且不要在未同步的网络上收款。

**其他类型的 Owner。** 不是 Vela Signer 的 Owner（将来的 signer 合约、普通地址、其他 verifiers 字下的 Signer）显示为 Vela 无法用来签名的钥匙，计入 n，不点明就绝不删除；只要 Vela 能用来签名的钥匙仍有 m 把，它就绝不会阻塞账户。

**仍被拒绝的操作。** 更改 Module、guard、fallback handler 或 singleton；批处理中的任何 DELEGATECALL；以及 dApp 发起的任何 Owner 或阈值自调用（`app::self_call_guard`）。只有钱包自己的“钥匙”页面才构造钥匙更改，其发送路径会检查批处理恰好就是这一笔更改（`safe_keys::own_key_change`）。

**密码学算法迁移。** 用另一把 P-256 钥匙替换 P-256 钥匙，就是上面的更改。新算法需要新的 Signer 合约（EIP-1271）和支持它的认证器；之后它作为其他类型的 Owner 加入，与现有钥匙并列，再删除旧钥匙。现有 Signer 只能使用 `0x100` 的 P256VERIFY 预编译。

**Safe 合约升级条件。** 代理指向的 singleton 只能由账户自己授权、通过 DELEGATECALL 到迁移合约更改；Vela 客户端不实现，并拒绝 dApp 发起的此类操作。

**账户地址保留条件。** 更改 Owner 或 m 永远不改变地址：在每个网络上，它都是创始集合的地址。

**每个钱包只有一个 rpId，以及把旧版 passkey 迁移到新 passkey（spec 114）。** 钥匙更改保持钱包的 rpId：另一个 rpId 的钥匙会被拒绝（`mixed_rp_ids`），因为两类钥匙混在一起的钱包只有较弱那类的保证（A.2）。因此旧版 `getvela.app` passkey 的钱包不添加、不替换钥匙，而是**在以太坊上用一次钥匙更改迁移到新 passkey**（`KeyChange::MigrateRpId`）：1-of-1 为新钥匙 `createSigner` 并做一次 `swapOwner`；否则对每把新钥匙 `createSigner` 并 `addOwnerWithThreshold(其代理, m)`，再删除每个旧版 Owner（`removeOwner`，共享 Signer 也包括在内，阈值取 m 与剩余 Owner 数中较小者），m 不同时最后 `changeThreshold`——一个 MultiSend 批处理，由 m 把旧版钥匙在 SignThis 扩展中签名。批处理要么整体成功、要么整体回滚，所以链上的账户在任何时刻都是全旧或全新；地址不变。迁移之前，客户端 MUST 保存创始集合（钥匙、m 和 rpId `getvela.app`）：迁移之后，以太坊上的 Owner 不再能推导出创始集合，没有它就无法为其他网络签名。随后其他每个网络跟进（见上），各用一笔操作：已部署的网络由它自己的旧版钥匙签名，未部署的网络带旧版创始 initCode、由旧版创始钥匙签名（`vectors.json` → `rpIdMigration`；分叉链上：`fork_signthis_rp_id.rs` 的 `migrate_rp_id_through_the_core`）。某个网络更新之前，旧版创始钥匙仍在那里控制该地址——在该账户未部署的每个网络上，包括将来的每个网络——而且只有它们能在那里部署该地址。所以迁移之后仍要保留旧版 passkey，不在网页上使用它；要在 Vela 尚未更新的网络上部署这个地址时也需要它。尚未保存到以太坊的旧版钱包没有可更改的记录：先保存它（由旧版钥匙在扩展中签名），或把资金转到新钱包。

### A.11 验证规范

**密码学测试向量、Signer 地址计算测试向量、账户地址计算测试向量、交易签名测试向量。** `docs/spec/VELA-ACCOUNT-001/vectors.json`：7 把测试钥匙（私钥公开，不得在真实网络上向其地址转账）；1、2、3、7 把钥匙的账户（含完整 setupData、saltNonce、CREATE2 salt、initCode、signer proxy 地址）；两组经链上 `getSigner` 核对的 signer proxy 地址；一笔完整的首次 UserOperation（3 钥匙账户 `0x0eAfDd9B06F60bee238c3Aeaec02e9838237d92a`、以太坊、带内 ETH 付费），含 SafeOp 哈希 `0x1ddc37b0f5f729b97b7e3e996517e90928e95c5d3822bca8150e042bf20751dc`、EntryPoint userOpHash `0x8d2c584c352d7898cfe67250dda7adb9324534d1f1a7636c0371d8521f07d086`，以及钥匙 0（共享 Signer）与额外钥匙（signer proxy）各一个 WebAuthn 断言和签名编码；高 s 到低 s 的规范化；一个 SafeMessage 哈希；A.13 的完整示例（`walkthrough`：passkey 的创建、地址、以太坊上的第一笔操作和之后在 Base 上的一笔操作、一个消息签名及其 ERC-6492 形式，以及账户记录，含每个请求、答复、指纹和编码，以及凭事件找到的部署交易）；从以太坊读回的记录（`record`）：部署时的 3 钥匙账户，钥匙 0 处于其他 verifiers 字下（拒绝），某个额外 Owner 处于其他 verifiers 字下（Vela 无法用来签名的 Owner），以及钥匙更改后的 2-of-3 账户，其创始集合从 `SafeSetup` 读出；钥匙 1、2、3 的 2-of-3 账户（`mOfN`：它的地址和 setupData，由两把钥匙按排序签名的第一笔操作，EIP-1271 和 ERC-6492 形式的消息签名，估算用的占位签名）；以太坊上依次进行的四次钥匙更改——添加、删除（含其 `prevOwner`）、替换和更改 m——以及五种拒绝（`keyChange`）；此后其他网络的更新：Base 已部署（自调用），Polygon 未部署（创始 initCode、自调用，由两把创始钥匙签名，其中一把已在以太坊上删除），Arbitrum 已同步（`networkUpdate`）；以及两个真实账户（以太坊 `0x88cCA0EeDbF2C4426110bbFc998F048689266894`，Gnosis `0x509eaA52ff83FCfa74148549EFb397B6B1dAe74a`）从链上读出的钥匙和由此推导出的地址。

**规范与代码的一致性（持续集成）。**

- `rust/crates/vela-core/tests/spec_account_001.rs`：parameters.json 中的每个地址、版本、选择器、类型字符串、有效期、rpId、服务默认值必须等于核心使用的值；vectors.json 必须由核心逐字节重新生成；向量中的签名必须能验证。
- `app-web/vela-wallet/src/lib/services/spec-account-001.test.ts`：网页钱包使用的合约地址、它在 TypeScript 中组装的签名（含 12 字节有效期前缀）、SafeOp 与 SafeMessage 哈希、以及它向浏览器请求的 WebAuthn 参数（自托管钱包自己的 rpId；对 `getvela.app` 它不请求任何参数，测试也检查这一点）必须等于规范。
- `scripts/spec/independent-client.mjs`：一个只依据本规范编写的独立实现，离线重新计算全部向量（包括 A.13 的示例，以及 m-of-n、记录、钥匙更改和更新的向量），并对照 VELA-RELAY-API-001 检查它发给 relay 的请求（276 项）。
- 接口规范：`scripts/spec/check-interface-specs.mjs`（它们的示例与 schema），以及每个接口两侧的测试：relay、SignThis、Elume 各自的测试和网页钱包的测试（`app-web/vela-wallet/src/lib/services/spec-relay-api-001.test.ts`、`app-web/vela-wallet/src/lib/signing/spec-signthis-protocol-001.test.ts`）。

**合约部署及权限验证。** `scripts/spec/verify-account-001-onchain.mjs`（只读）。

**链上的 m-of-n 与钥匙更改。** `rust/crates/vela-core/tests/fork_m_of_n.rs`，在以太坊主网分叉上（手动运行，`VELA_FORK_RPC`）：`mOfN` 操作原样部署 2-of-3 账户；一笔由两把钥匙签名的操作添加钥匙 4、删除创始钥匙 2，并把 m 提高到 3；随后由新钥匙集合中的三把签名，而含已删除钥匙 2 的旧两钥匙签名被拒绝（AA24）；读回的记录给出现有集合，并从部署区块上的 `SafeSetup` 给出创始集合；在代表未部署该账户网络的第二个分叉上，更新计划中的那一笔操作由创始钥匙 1 和 2 签名，部署账户并使其同步。

**签名隔离：新 passkey（4.9；spec 114）。** 2026 年 12 月 15 日起创建的每把 passkey 都属于 `signthis.getvela.app`。已在 Chromium 159 中验证：一个本地区域替身，**所有区域规则全部关闭**，后面是真实的钱包构建加攻击者模块，认证器中同时有一把新钥匙和一把旧版钥匙（`app-web/vela-wallet/e2e/signthis-rp-id-boundary.e2e.ts`）。从钱包页面——直接调用、点击时调用、其 iframe、其 `about:blank` 弹窗、其 `blob:` 页面、其 service worker 提供的页面——以及从 `getvela.app` 和它下面的其他每个主机，对 `signthis.getvela.app` 的 `get` 和 `create` 都在用到认证器之前被浏览器拒绝；SignThis 自己的页面能签名。`https://signthis.getvela.app/.well-known/webauthn`（Related Origins）在生产环境中返回 404（2026 年 12 月 15 日），SignThis 的构建和部署都不提供它；拦截它的区域规则已写好，尚未应用。`signthis.getvela.app` 之下没有任何主机（那里的主机可以使用该 rpId；探测现在会对此报错）。同一测试中，旧版钥匙能从钱包页面签名：只有区域规则能挡住它，见下。链既不检查 rpId 也不检查 origin，所以新钥匙与旧版钥匙在链上签名方式完全相同（`fork_signthis_rp_id.rs`，以太坊分叉链）。新 passkey 剩下的信任：能控制 `getvela.app` 的 DNS 或 Cloudflare 账户的一方，就能控制 `signthis.getvela.app`；那里的 SignThis 部署就是签名者（其固定版本在每次签名前按哈希核验，约束着它；被替换的页面仍以该 origin 签名）。尚未上线：创建新 passkey 的钱包构建，以及 SignThis 的 SIGNTHIS-PROTOCOL-002 页面。Firefox 和 Safari 未测试；该 origin 规则属于 WebAuthn Level 1，所有浏览器都执行。

**签名隔离：旧版 passkey（4.9；spec 113）。** `getvela.app` 的 passkey 只在 SignThis 的 Chrome 扩展中签名；Vela 客户端不把它们的请求交给任何网页，只接受来自扩展 origin 的答复（`signthis::answer`，第 3 条），Vela 的 SignThis 页面从 SIGNTHIS-PROTOCOL-002 起也拒绝它们（`wrong_rp`，在任何 WebAuthn 调用之前）。没有电脑版 Chrome 122 及以上和该扩展的人，无法使用或迁移旧版 passkey（手机、Safari、Firefox、禁止解压安装扩展的受管 Chrome）。纵深防御（方案 B）：Cloudflare 区域 `getvela.app` 的三条规则，位于其下每个部署之外（`infra/cloudflare/getvela-zone-guard.json`）：除 `signthis.getvela.app` 外的每个主机都以拒绝 `publickey-credentials-get` 和 `publickey-credentials-create` 的 `Permissions-Policy` 应答；这些主机上的 service worker 脚本被拦截；`getvela.app/.well-known/webauthn` 被拦截。已在同一个本地替身中验证（`app-web/vela-wallet/e2e/signing-boundary.e2e.ts`）：从钱包页面直接调用、iframe、service worker、`data:` 页面、`getvela.app` 下的任何其他主机，以及另一个网站通过 Related Origins 发起的调用，都被拒绝；没有这些规则时，同一个模块得到可验证的签名。该模块请求 SignThis 时：challenge 不是 SignThis 自己构建的，答复 `mismatch`；SignThis 显示解码出的转账并指出与之矛盾的声明；只有在其自己页面上点击才签名；其扩展对它不持有的 rpId 答复 `wrong_rp`。有两种情况没有被拦住，保留为“已知漏洞”测试：钱包自身源——或 `getvela.app` 下任何提供脚本的主机，包括 SignThis 自己的——下的 `about:blank` 窗口和 `blob:` 页面不带任何策略，能得到可验证的 `getvela.app` 签名；用户仍需同意一个写着 `getvela.app` 的 passkey 提示，而正当的页面已不再请求它。这些规则还没有在生产环境中应用；2026 年 12 月 15 日，只读探测（`scripts/ops/check-signing-boundary.mjs`）发现，除网站外，`getvela.app` 下每个主机的页面都允许该调用。旧版钱包用一次钥匙更改迁移到新 passkey（A.10）；在它使用的每个网络都更新之前，旧版创始钥匙仍在其他网络上控制该地址。

**已知限制及验证结果。** 以下为 2026-12-15 的结果。“已兑现”只用于经过实际验证的部分。

| 原则                 | 结论                           | 依据                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| -------------------- | ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 4.1 跨网络地址一致性 | 已兑现（链上验证）             | 已验证：地址公式不含 chainId；在全部 12 个受支持网络（六个内置网络及其测试网）上，全部账户合约（含 signer 工厂）的字节码与以太坊相同，P256VERIFY 预编译可用，所以同一组创始钥匙得到同一个账户，且每把钥匙都能签名；两个真实账户由链上钥匙推导出原地址。限制：用户自己添加的网络可能缺少 signer 工厂，在有人部署它之前，多钥匙账户在那里只有钥匙 0 能签名（A.6）。                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 4.2 服务独立性       | 部分兑现                       | 已验证：relay、SignThis（其页面和 Chrome 扩展）以及网页钱包的源代码都在本仓库（MIT），可以自行部署；2026-12-14 在以太坊主网分叉上运行了本地 relay，经它提交的操作成功上链。限制：relay 默认依赖外部链目录（ethereum-data，不在本仓库，可替换）和 Binance 价格，并需要 Redis 与 Iggy；带内付费协议是 Vela 专有的（规范为 VELA-RELAY-API-001），普通 bundler 不能替代。它对每个上游 RPC 调用的等待原为固定 1 秒，现在可以配置（`VELA_RELAY_UPSTREAM_RPC_TIMEOUT_MS`，默认 5 秒）。                                                                                                                                                                                                                                                                                                                                                        |
| 4.3 合约标准化       | 已兑现                         | 账户中没有 Vela 编写的合约；地址与 Safe 官方部署记录一致；SafeProxyFactory、SafeL2、MultiSend 的字节码哈希与官方公布值一致。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 4.4 密钥隔离         | 已兑现                         | 三个真实账户（m 均为 1）的全部 Owner 都是 WebAuthn Signer，阈值 1，没有其他 Owner；客户端只通过 `navigator.credentials` 获取公钥和签名。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| 4.5 域名独立性       | 部分兑现                       | 已验证：在 Chrome 中（虚拟认证器），由 `services/signthis` 按核心固定的版本构建的 SignThis 扩展，在 `getvela.app` 及其子域名的每个请求都以“域名无法解析”失败的情况下，以 rpId `getvela.app` 为已有账户完成签名，`signthis.getvela.app` 的新 passkey 也同样如此（`signthis-extension-rp-id.e2e.ts`，spec 114）；请求方是部署在其他主机、rpId 设置为 `getvela.app` 的网页钱包副本；钱包核心接受该回答，断言在账户的公钥下验证通过（`app-web/vela-wallet/e2e/signthis-extension-domain.e2e.ts`，每个 pull request 都运行）。未验证：真实的平台认证器（iCloud 钥匙串、Google 密码管理器、安全密钥）在该路径上的行为；非 Chromium 浏览器没有此路径；设置钱包副本的 rpId 目前是开发者设置，尚不是产品路径。                                                                                                                                   |
| 4.6 密码学敏捷性     | P-256 钥匙已兑现（分叉上验证） | 账户的钥匙可以由账户自己添加、删除和替换，m 也可以更改，先在以太坊上，再在其他每个网络上（A.10）；已在以太坊主网分叉上验证（A.11）。限制：新算法需要新的 Signer 合约和支持它的认证器（A.10）；在未部署该账户的网络上，创始钥匙在该网络更新之前始终有效。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| 4.7 排他性控制权     | 已兑现（链上）                 | 三个真实账户（m 均为 1）：Owner 只有 WebAuthn Signer，阈值 1，唯一 Module 为 Safe4337Module，无 Guard，fallback handler 为 Safe4337Module，singleton 为 SafeL2；开发者在任何合约中都没有角色。m > 1 或钥匙已更改的真实账户尚未在链上验证；这两种情况的依据是分叉测试（A.11）。注意：控制 rpId 域名的人可以提供请求 passkey 签名的页面，但签名仍需用户在认证器上确认（5.5、4.9）。                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 4.8 客户端独立性     | 已兑现（已验证）               | 一个只依据本规范编写的客户端重现了全部向量；在以太坊主网分叉上，它部署并使用了新的 1 钥匙与 2 钥匙账户（含额外钥匙经 signer proxy 签名），既通过直接调用 `handleOps`，也通过本地部署的 relay；向量中的 UserOperation 被 EntryPoint 原样接受。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 4.9 签名知情权       | 部分兑现                       | Vela 的每个签名都在经哈希核验的 SignThis（其页面或其 Chrome 扩展）中确认，页面自己构建 challenge 并区分事实与声明；钱包没有自己的确认界面，也不向浏览器请求任何 Vela passkey。**新 passkey**（`signthis.getvela.app`，2026 年 12 月 15 日起创建的每一把）：由浏览器本身拒绝除 SignThis 主机外的所有页面——包括钱包的 `about:blank` 和 `blob:` 文档——已在本地替身中验证，不依赖任何区域规则；在创建它们的钱包构建和 SignThis 的 SIGNTHIS-PROTOCOL-002 页面部署之后，对它们兑现，前提是信任该主机的部署和该域名的 DNS（见上）。**旧版 passkey**（`getvela.app`）：只在 SignThis 扩展中签名；把它们拒之于其他页面之外的区域规则已在本地替身中验证，尚未在生产环境中应用；即使应用了，`getvela.app` 下被攻破的页面仍能打开自身源下的 `about:blank` 或 `blob:` 页面，在那里请旧版 passkey 签名，绕过 SignThis——提示中只显示域名，不显示交易。 |
| 开发者消失测试       | 尚未通过完整验证               | 各环节已分别验证：独立客户端、本地 relay、域名失效下通过 SignThis 扩展的签名（虚拟认证器）。尚未在一次测试中同时满足四个条件，也未用真实认证器验证。尚未保存到以太坊的多钥匙账户依赖本地数据或逐一使用全部 passkey。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |

**独立服务部署测试、独立客户端兼容性测试、开发者消失测试。** 见上表。

### A.12 参考资料

- **合约源代码：** safe-global/safe-smart-account `v1.4.1`；safe-global/safe-modules `4337/v0.3.0`（Safe4337Module、SafeModuleSetup）与 `passkey/v0.2.1`（SafeWebAuthnSharedSigner、SafeWebAuthnSignerFactory、SafeWebAuthnSignerSingleton、SafeWebAuthnSignerProxy）；eth-infinitism/account-abstraction `v0.7.0`（EntryPoint）；地址记录：safe-global/safe-deployments、safe-global/safe-modules-deployments。
- **客户端源代码：** `rust/crates/vela-core`（`safe.rs`、`user_op.rs`、`webauthn.rs`、`safe_config.rs`、`registry_chain.rs`、`signthis/`），`app-web/vela-wallet`。
- **服务端源代码：** `services/vela-relay`、`services/signthis`、`services/elume`。
- **接口规范：** VELA-RELAY-API-001（`docs/spec/VELA-RELAY-API-001/`）、SIGNTHIS-PROTOCOL-001（`docs/spec/SIGNTHIS-PROTOCOL-001/`）、ELUME-API-001（`docs/spec/ELUME-API-001/`）。
- **构建及部署说明：** `services/vela-relay/README.md`、`services/signthis/DEPLOY.md`、`docs/RELEASING.md`。
- **安全审计报告：** Safe 合约及其模块的审计报告见各自仓库；Vela 自己的代码没有第三方审计。
- **公开测试结果：** 本附录 A.11；持续集成中的 `spec_account_001` 测试和独立客户端；在本地运行的智能体验收环境 `scripts/spec/agent-acceptance`（对 A.13 的测试，不属于本规范）。
- **外部标准的固定版本：** ERC-4337（EntryPoint v0.7）、EIP-712、EIP-1271、ERC-6492、EIP-1014（CREATE2）、W3C WebAuthn Level 2（2021-04-08 推荐标准）、RIP-7212 与 EIP-7951（P256VERIFY）、SEC 1 v2（点编码）、RFC 6979（仅用于让测试向量可重现）。
- **独立保存：** 保存本页、`docs/spec/VELA-ACCOUNT-001/parameters.json`、`vectors.json`、上述接口规范（连同 SignThis 的 `SPEC.md`、`CHANNELS.md`、`DEPLOY.md`）以及上述合约源代码的对应版本，即可在没有 Vela 网站和仓库的情况下实现和验证本规范。

### A.13 智能体操作流程

_Agent walkthrough_

本节写给代替用户操作的程序——ChatGPT、Claude Code 这样的 AI 智能体，脚本或机器人——也写给想一步一步看清一个 Vela 账户从创建到使用全过程的人。本节不对账户本身增加任何规则：所有数值都出自 A.1–A.12 和 A.8 列出的接口规范，措辞不一致时以它们为准。本节补充的是：顺序、确切的操作步骤、每一步要对用户说什么，以及智能体不得做的事。示例（A.13.16）中的每个值都是真实的，都在 `vectors.json` 的 `walkthrough` 中，由 Vela 核心生成和校验，并由 `scripts/spec/independent-client.mjs` 重新计算。该示例是一个旧版账户的（rpId `getvela.app`，spec 114 之前在 SIGNTHIS-PROTOCOL-001 页面上创建）；新账户（rpId `signthis.getvela.app`）的同样步骤在 `vectors.json` → `walkthroughNewRpId`——只有 rpId，以及由此带来的 passkey 输出和基于它们的哈希不同。MUST、MUST NOT 的含义同 RFC 2119。

**智能体有什么，永远没有什么。** 它有一个 HTTP 客户端，所用每条链的一个 JSON-RPC 端点（任何服务商均可，最好是用户自己的），一个 Vela Relay（默认 `https://vela-relay-cf.getvela.app`，或用户自己运行的），以及一位能在存有 passkey 的浏览器里打开链接、再把文本复制回来的用户。它自己不需要浏览器。它永远没有私钥：passkey 留在用户的认证器中，智能体只会看到公钥和签名。

**给程序用的文件。** getvela.app 以 Markdown 提供本页，`https://getvela.app/whitepaper.md`（中文：`/zh/whitepaper.md`），并在固定地址提供本页引用的每个文件，在 `https://getvela.app/llms.txt` 中逐个列出、各附一行说明：`/spec/VELA-ACCOUNT-001/parameters.json` 和 `vectors.json`；`/spec/VELA-RELAY-API-001/openrpc.json`；`/spec/SIGNTHIS-PROTOCOL-001/request.schema.json`、`answer.schema.json`、`normative.json` 及其最后一次修订时的规范性文本（`SPEC.md`、`CHANNELS.md`、`DEPLOY.md`）；`/spec/SIGNTHIS-PROTOCOL-002/` 下是协议 002 的同样文件——SignThis 当前的规范性文本（`SPEC.md`、`CHANNELS.md`、`DEPLOY.md`）及其引用的两个文件（`TOKENS.md`、`EXAMPLES.md`），各附中文译本（同名、以 .zh.md 结尾）；`/spec/ELUME-API-001/openapi.json`；以及各规范的 `README.md`。它们与仓库中的文件逐字节相同。本附录顺带提到的源代码文件（某个 Rust 模块、某个测试）是 Vela 实现保存某条规则的地方；智能体一个都不需要。

**账户记录。** 对每个账户，智能体保存以下内容，以便它自己——或重启之后的同一个智能体——能够继续：地址；rpId；创建其 passkey 的 SignThis 端点（一个 origin，`signThisEndpoint`）；用户选定用来签名的端点，正在用的排第一（`signThisEndpoints`）；每把 passkey 的 Credential ID、公钥 `04 ‖ x ‖ y`、创建时用的名称，以及哪一把是钥匙 0（其余按 A.5 排序）；`saltNonce`；保存之后，还有 `savedOnEthereum`：保存它的那笔操作的 userOpHash，以及承载它的交易的哈希——即智能体自己的 RPC 返回的该操作 `UserOperationEvent` 的 `transactionHash`（A.13.9 第 3 步），绝不取 relay 回执中的那个。用户换用另一个端点时（“以后用我自己的 SignThis”），智能体先检查它（A.13.1），把它的 origin 放在 `signThisEndpoints` 第一位，其余保留，除非用户说要删掉；rpId 和创建端点永不改变——passkey 永远属于它的 rpId（A.2），所以列出的每个端点都必须能为它服务。用户只为一次签名临时指定的端点不加入。这些都不是秘密，也都不是证明：重启后，智能体由钥匙重新推导地址（A.5），重新确认“已保存”（A.13.9），每次给链接前也重新检查端点。用户也应保存地址和端点：账户保存到以太坊后，任何客户端凭地址和一把 passkey 就能重新找到它（A.9）。示例的记录见 `vectors.json` → `walkthrough.record`（它的交易是在以太坊的分叉上执行的，所以哈希是分叉上的：`walkthrough.operations[0].confirm`）。

#### A.13.1 选择并检查 SignThis 端点

每一次签名都在用户打开的 SignThis 页面上完成。智能体决定用哪个部署：Vela 自己的，或用户自己运行的。在给用户任何链接之前，它先下载该部署的页面，检查其哈希是本规范固定的某个版本。这样它永远不会把用户带到被人改过的页面；而且每次给链接前都重新检查。

1. 端点就是一个 origin，别无其他：`https://<host>[:port]`，或用户本机上的部署 `http://localhost[:port]`（浏览器把 `localhost` 视为安全上下文）。Vela 的端点是 `https://signthis.getvela.app`。`https://signthis.dev` 是 SignThis 的演示，MUST NOT 用于 Vela 账户。
2. **rpId。** 一个端点只服务一个 rpId：它的主机名（SIGNTHIS-PROTOCOL-002 §4.1）。新账户的 rpId 就是端点的主机名——Vela 的端点上是 `signthis.getvela.app`（spec 114 起每把新的 Vela passkey）；用户本机上的部署是 `localhost`（本地的智能体测试环境）；`https://sign.example.com` 上是 `sign.example.com`。每个请求都写明 rpId：SignThis 扩展保存多个 rpId，未写明的请求按第一个签名。rpId 在创建时永久确定，主机名本身是最窄的选择：该主机之外的任何页面都不能使用这把 passkey。已有账户只能在主机名等于其 rpId 的端点上签名。旧版 Vela 账户（rpId `getvela.app`）根本没有网页端点：它的 passkey 只在 SignThis 的 Chrome 扩展中签名，在用户自己的电脑版 Chrome 里，链接打不开它。没有端点时，停下并说明：_"你的 passkey 属于 [rpId]。我能给你链接的 SignThis 页面都不能为它签名。"_ 旧版账户：_"这个钱包使用旧版通行密钥，只能在电脑上 Chrome 的 SignThis 扩展中签名。请在那里打开 Vela，把它迁移到新的通行密钥。"_
3. **固定版本**是 `parameters.json` → `services.signThisWebVersions` 中的 `H`（A.8）：所有网页端点共用这一份——Vela 的、用户自己的、任何人的——因为每个网页部署提供的都是同样的发布构建。部署自己的 `releases.json` 只是它对自己的说法，不是固定版本。列表中的第一个 `H` 是**启动版本**，即智能体打开的版本：`0f236eeb85f3507c5dff25cd312777e00c394f98bcefb49eb483b8c1a5165cc6`（SIGNTHIS-PROTOCOL-002）。在任何列出的版本上生成的答复都可接受（A.13.7）。**`H` 的写法**：它是 `sign.html` 的 SHA-256，32 字节。在 JSON 中——`parameters.json`、答复的 `signer.version`——写成 `0x` 加 64 个小写十六进制数字；在 URL 路径 `/b/<H>/` 中以及本文中，是同样的 64 个小写数字，不带 `0x`。比较两个 `H` 时按字节比较。
4. **每次给链接前**，为启动版本获取 `<origin>/b/<H>/sign.html`：不用缓存，不带 Cookie 或其他凭据，不跟随重定向。规则见 SIGNTHIS-PROTOCOL-001 §4.2：只有 HTTP 200 且响应体的 SHA-256 恰好等于 `H`，智能体才可以使用 `<origin>/b/<H>/sign.html`。该地址没有页面时——状态不是 200、重定向（任何 3xx）、出错、无响应——按列表顺序以同样方式尝试下一个版本。第一个返回 200 的地址决定结果：响应体哈希等于它的 `H`，就用这个版本；不等，就拒绝该端点，不再尝试其他版本。没有任何地址返回 200 时，拒绝。绝不退回使用未经检查的页面。（A.13.2 的粘贴通道从启动版本起才有。）

对用户说：_"我已核对 https://signthis.getvela.app 提供的是未经改动的 SignThis 版本 0f236eeb。"_ 检查失败时：_"https://… 提供的不是我能核验的 SignThis 版本（其页面哈希为 …），我不会让你去那里。"_

#### A.13.2 把请求交给用户，再取回答复

SignThis 从链接本身的 `#` 之后读取请求，所以请求不会到达服务器。用户打开链接，阅读页面所示内容，确认，用 passkey 签名。页面随后以文本显示答复；用户复制并交还给智能体——粘贴到对话中，或用智能体能接收文本的任何方式。

1. **请求**是一个 UTF-8 JSON 对象（SIGNTHIS-PROTOCOL-001 `request.schema.json`；SPEC §1）：`v: 1`；`id`，每次请求新取 16 个随机字节，写成 `0x` 加 32 个小写十六进制数字；`method`；`rpId`，即账户的 rpId（每次都写明）；`params`；可选的 `claims`，是智能体自己的话，页面将其作为“声明”显示，例如 `{"requester": "<智能体名称>"}`。只序列化一次，并保存这串确切的字节：`requestHash` 是它们的 SHA-256，答复与之绑定。
2. **链接**（URL 通道，CHANNELS §1，不带应用标识）为 `<origin>/b/<H>/sign.html#r=`，后接请求字节的 base64url（RFC 4648 §5），不加填充。链接 SHOULD 小于 8 KB；本节的每个请求都满足。（更长的请求加 `&z=1`，并以 raw DEFLATE 压缩字节。）
3. **页面会显示什么**，以便智能体事先告诉用户：一行说明该链接没有指明应用、任何人都能做出这样的链接（这是预期的：页面无从知道链接是谁写的）；签名的内容，以页面自己计算出的事实显示；智能体的 `claims` 标为“未经核实”；指纹，显示为 `0x` 加 8 位十六进制（`0xe43b6b41`），取法取决于配方的顶层步骤（SPEC §4）：为 `eip712`、`eip191`、`keccak256` 或 `sha256` 时是 challenge 的前 4 个字节——这里的每笔交易和每条消息的 challenge 都是哈希；为 `text` 或 `packed` 时是 SHA-256(challenge) 的前 4 个字节，这里的创建就是这样（页面会注明此时指纹是 challenge 的 SHA-256 的开头）；账户在某个网络上的第一笔操作，还有一个需要勾选的框。passkey 签名后，页面可能尝试打开一个 `signthis://` 地址，在没有此类应用的电脑上不会有任何反应；答复在标题为“Answer”（简体中文界面为“答复”）的框中，带“Copy”按钮。
4. **答复**以下列三种形式之一返回，均先还原为答复的 JSON：JSON 本身（链接方式下 Copy 得到的内容）；`-----BEGIN SIGNTHIS ANSWER-----` 与 `-----END SIGNTHIS ANSWER-----` 之间的文本块（base64url 行，粘贴通道）；或地址 `signthis://sign-result?r=<base64url>`（页面按钮的链接）。其他任何文本都不是答复。答复须通过 A.13.7 的检查后才能使用。
5. **无法使用链接时**（聊天工具截断长链接、浏览器拒绝打开），使用粘贴通道（CHANNELS §4）：用户打开不带任何后缀的 `<origin>/b/<H>/sign.html`，选择“Or paste a request as text”，粘贴智能体给出的文本块——`-----BEGIN SIGNTHIS REQUEST-----`，请求字节的 base64url（每行 64 个字符），`-----END SIGNTHIS REQUEST-----`；答复以 `SIGNTHIS ANSWER` 文本块返回，Copy 是主按钮。端点同样要先检查。

对用户说：_"请在存有你 passkey 的浏览器中打开这个链接。核对页面显示的内容：[这笔操作做什么]，指纹 0x[智能体按上述规则算出的 8 位十六进制]。一致就确认并使用 passkey，然后点 Answer 下面的 Copy，把答复粘贴到这里。有任何不同，请选择 Do not sign 并告诉我。"_

#### A.13.3 创建 passkey

账户的 Owner 是一把 passkey。用户在 SignThis 上创建它；智能体收到的是公钥，永远收不到私钥。创建仪式的 challenge 不授权任何事，只让这次仪式独一无二。

1. 请求：`method: "create"`；`params.name`，用户将在 passkey 列表中看到的名称（Vela 限制在 27 字节以内，A.2）；`params.algs: [-7]`；`params.challenge: {"op":"text","text":"vela-create-<unix 毫秒>-<16 位随机十六进制>"}`；`params.expect`，`0x` 加该文本 UTF-8 字节的十六进制。账户已有钥匙时，`params.exclude` 列出它们的 Credential ID。
2. 给出链接、取回答复（A.13.2）；按创建的规则接受（A.13.7）。页面显示“Create a passkey”、站点（rpId）、标为“suggested by the requester”的名称、一行 **“Also signs”** 及 challenge 文本 `vela-create-…`，以及指纹——该文本 SHA-256 的前 4 个字节，并注明“The fingerprint is the start of this challenge's SHA-256.”（简体中文界面为相应译文）。用户打开前先告诉他：_"页面会显示为 [rpId]“Create a passkey”、名称 [名称]、“Also signs vela-create-…”——一段让这次创建唯一的一次性文本，不授权任何事——以及指纹 0x[8 位十六进制]。"_
3. **公钥**从 attestation 中读取，绝不凭页面的说法（A.1）。`attestationObject` 是 CBOR，一个含 `fmt`、`attStmt`、`authData` 的映射。`authData` 为 `rpIdHash(32) ‖ flags(1) ‖ signCount(4) ‖ AAGUID(16) ‖ credentialIdLength(2，大端) ‖ credentialId ‖ COSE_Key`；flags MUST 包含 UV（`0x04`）和 AT（`0x40`）；`credentialId` MUST 等于 `result.credential.id`；COSE_Key MUST 为 `{1: 2, 3: -7, -1: 1, -2: x, -3: y}`，x、y 各 32 字节，且为 P-256 曲线上的点。`result.credential.publicKey`（SubjectPublicKeyInfo）MUST 等于 `0x3059301306072a8648ce3d020106082a8648ce3d030107034200` 后接 `04 ‖ x ‖ y`；不等则拒绝。不读取 attestation statement：Vela 账户不信任任何 attestation。
4. 记录 Credential ID、公钥、rpId 和端点（`signThisEndpoint`，以及 `signThisEndpoints` 的第一项）。

对用户说：_"你的 passkey 已创建。我只有它的公钥；私钥从不离开你的认证器。"_

#### A.13.4 计算地址

地址只由公钥决定，在链上还没有任何东西之前就能算出，并且在所有网络上相同。

只有一把钥匙时，它就是钥匙 0，地址是 A.5 的公式作用于 A.3 的 setupData，`saltNonce = keccak256(x ‖ y)`。有多把钥匙时（最多 7 把，每把都按 A.13.3 创建），钥匙 0 是第一把，其余按 A.5 的创始顺序排列，并由用户选定 m，即每笔操作需要的签名数——除非用户要求更多，否则为 1（A.13.12）。地址也承诺 m。使用前先用 `vectors.json`（`addresses`）核对实现：单独的钥匙 1 得到 `0xFEF608d14C104eCC10E610cFF81759378338292E`。

在账户保存之前，对用户这样说（意思不变即可）：_"你的 Vela 地址是 0x…，在所有网络上相同。它目前还不可恢复：在它在以太坊主网上的第一笔交易确认之前，它的设置只记录在我这里。请保存这个地址，以及你用的是哪个 SignThis。保存之前，只在以太坊上收款。"_

#### A.13.5 资金与链上读取

账户自己付手续费，从它在发送所在网络上的持有中支付。它的第一笔交易必须在以太坊上，所以它首先需要以太坊上的 ETH，或 relay 接受的稳定币。

- **读取**，通过智能体自己的该链 JSON-RPC 端点：`eth_getCode(address)`（`0x`：在该链上未部署）；nonce，对 EntryPoint 调用 `eth_call`，数据为 `0x35567e1a ‖ 地址（32 字节）‖ 0（32 字节）`（`getNonce(address, 0)`）；余额，`eth_getBalance` 和 ERC-20 `balanceOf`（`0x70a08231`）。
- **报价**，`vela_getInBandGasQuote [{"safeAddress": address}]`（`POST {relay}/{chainId}`，VELA-RELAY-API-001 §4.3）：relay 在该链上接受的每种付费资产各一行，含账户的持有量和手续费的收款地址 `recipient`。可用的资产恰好就是这些行——原生币总在其中，另有这个 relay 在这条链上接受的稳定币——因链、因 relay 而异：智能体只向用户提供收到的这些行，从不自拟列表。
- **账户有资金之前的定价**（VELA-RELAY-API-001 §4.5）。Relay 模拟时把账户的原生币余额设得很高，所以原生币金额永远不会让估算失败；账户尚未持有的代币金额会（`-32500`，“transfer amount exceeds balance”）。因此，在账户持有操作要转出的资产之前，用每个代币金额都为 0 的草稿来估算和定价（A.13.6 第 5–9 步）——用户要发送的每种代币写 `transfer(to, 0)`，以代币付费时占位付费子交易写 `transfer(address, 0)`（EIP-20 的 0 金额转账会成功）。账户持有之后，金额用真实值，代币占位写 `transfer(address, 1)`。原生币占位无论何时都是 `value` 1，因为 relay 把原生币余额设得很高。
- **用哪种资产付手续费**：报价中的某一行，由用户选择；智能体列出各行的币种，请用户选。用户交给智能体决定时，它按 Vela 客户端的方式选（`fee_policy::auto_pick`）：在余额足以支付手续费加上操作本身转出的该资产的各行中，先选操作不转出的资产，再选稳定币而非原生币，再选 `usdBalance` 较大者，再按 relay 的行序。不转出任何东西的操作——保存到以太坊，它唯一的调用就是手续费——不转出任何一行的资产，所以在够付手续费的各行中，稳定币先于 ETH，再选 `usdBalance` 较大者。没有哪一行够付时——账户有资金之前总是如此——用的是用户选择转入的资产；用户连这也交给智能体时，就是该链的原生币（以太坊上为 ETH）：此时 Vela 客户端保留这笔操作定价所用的资产，除非用户另选，那就是原生币（`fee_policy::when_no_coin_pays`）。所以一次没人指定资产的保存，智能体以 ETH 定价，也请用户转入 ETH。
- **索要多少**，逐种资产计算（VELA-RELAY-API-001 §4.5），F 为按上面方法、以用户将用来付费的那一行的资产算出的手续费。取手续费的两倍，是因为用户签名之前 gas 价格可能上涨，而且真实操作比 0 金额草稿更贵：代币转账要写入草稿不会写的余额（每笔约 25,000 gas）。手续费没用完的部分留在账户里。
  1. 付费资产：`2 × F`，**向上**取到两位有效数字（0.000157526993257608 ETH → 0.00016 ETH；0.139686 USDC → 0.14 USDC）；
  2. 操作转出的每种资产：转出的金额，原样，绝不取整；
  3. 付费资产同时也是转出的资产时，两者相加（发送 25 USDC、用 USDC 付费：25 + 0.14 = 25.14 USDC）；否则分别索要（25 USDC，以及 0.00016 ETH）；
  4. 每一项都减去账户已持有的该资产（上面的读取，或报价中的 `balance`）；只索要缺少的部分，不缺就不要。
- **到账之后**，读取余额，再用真实金额重新估算和定价，只用这次的结果构造操作（A.13.6）。若账户持有的少于手续费加发送金额，按同样的规则索要差额。

对用户说：_"要把账户保存到以太坊，请向以太坊主网上的 0x… 转入 [2 × F，向上取整] [付费资产：ETH，或 relay 列出的某种稳定币][，以及你要发送的 [金额] [资产]]。第一笔交易会从中支付自己的手续费。我按算出的手续费的两倍向你要，因为签名前价格可能变动；没用掉的部分留在你的账户里。"_

#### A.13.6 构造交易

一笔交易是一个 ERC-4337 UserOperation。它在自身内部向 relay 付费：批处理的最后一笔调用就是手续费。所以智能体先向 relay 询问 gas 数据，算出手续费，再构造要签名的操作。对链 `C` 上的一笔操作：

0. **Relay 服务 `C` 吗？** `GET {relay}/v1/treasury/{C}`（VELA-RELAY-API-001 §2、§6），每笔操作都在请用户签名之前询问——Vela 客户端在确认页之前也这样做。HTTP 200 且 `bootstrapNeeded: false`：继续。200 且 `bootstrapNeeded: true`：relay 自己在 `C` 上的余额低于下限，现在无法在那里发送；停下，告诉用户：_"Vela 的 relay 现在无法在 [网络] 上发送（它自己在那里的余额太低）。什么都没有签，也什么都没有发出。我们可以稍后再试，或换一个 relay。"_ 不要请用户给 relay 转钱：向 relay 自身余额的捐助不是手续费，也不退还（Vela 客户端只把它作为单独、明确的选项提供）。HTTP 404（`reason` 为 `not_listed` 或 `no_rpc`）：这个 relay 不服务 `C`；停下并如实说明。其他任何答复（503、超时、无响应）：relay 说不清；继续——估算和提交会给出结果（A.13.14）。
1. **已部署？** 在 `C` 上调用 `eth_getCode(address)`。没有代码且 `C` 不是 1 时，先执行 A.13.10；其检查不通过就停止。
2. **initCode**，仅当账户在 `C` 上没有代码时：`factory` = SafeProxyFactory，`factoryData` = `createProxyWithNonce(SafeL2, setupData, saltNonce)`（A.5）。`C` = 1 时由创始钥匙构造；其他链上由从以太坊读取的钥匙构造（A.13.10）。
3. **nonce**：`C` 上的 `getNonce(address, 0)`。
4. **调用**：用户要求的内容，每笔都是 CALL（operation 0）——币的转账（`to`、`value`、空数据），或合约调用，如 ERC-20 `transfer(to, amount)`（`0xa9059cbb`），`amount` 以代币的最小单位计。以太坊上的第一笔操作可以没有自己的调用；它照样部署账户。**哪个合约是某个代币**：`parameters.json` → `tokens.list`，即 Vela 客户端自己认得的稳定币（链 ID → 符号 → 合约 → 精度；由 Vela 核心的代币表生成，并与之核对）——Base 上的 USDC 是 `0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913`，6 位精度。表外的代币，就是用户给出合约地址的那个，其 `decimals()` 从链上读取；绝不凭符号猜测。SignThis 的 `TOKENS.md` 是签名页自己的显示表——页面在屏幕上如何称呼代币——不是用来挑选合约的列表。手续费只能用报价某一行的 `feeToken` 支付（A.13.5）。
5. **用于估算的草稿**：先是调用，再是一条以付费资产转给账户自己的占位付费子交易——金额为 1，账户尚未持有操作要转出的资产时为 0（A.13.5）：原生币，向该地址转 `value` 1（始终为 1）；代币，`transfer(address, 1)`，在此之前为 `transfer(address, 0)`。`callData` = `executeUserOp(MultiSend, 0, multiSend(packed), 1)`，每条 operation 均为 0——经 Vela Relay 时一律采用这种形式，即便只有一笔调用（VELA-RELAY-API-001 §4.1）。限额：账户在 `C` 上没有代码时 `verificationGasLimit` 为 2,000,000，否则 300,000；`callGasLimit` 200,000；`preVerificationGas` 100,000；`maxFeePerGas` = `maxPriorityFeePerGas` = 0。`signature`：与真实签名等长、但验证不通过的占位签名——`validAfter(6) = 0 ‖ validUntil(6) = 0 ‖` A.7 的合约签名，m = 1 时无论哪把钥匙签名，verifier 都用 SafeWebAuthnSharedSigner（钥匙 0 的），Vela 客户端也这样做（m > 1 时为 m 个部分：A.13.12）——verifier 只占一个 32 字节字，所以每把钥匙的签名长度相同；而共享 Signer 的校验要从账户存储中读取钥匙，开销不低于把钥匙存在代码里的 signer proxy；因此估算覆盖用户选用的任何钥匙（A.13.7）——，`authenticatorData` = `SHA-256(rpId) ‖ 05 ‖ 00000000`，`clientDataFields` = `"origin":"<端点 origin>","crossOrigin":false`，r = s = 1。占位签名严格按此构造。真实的 `clientDataFields` 可能更长——Chromium 有时会追加 `,"other_keys_can_be_added_here":"…"`，109 字节——而 relay 的数值已为比占位签名多出至多 256 字节留足余量（VELA-RELAY-API-001 §3），智能体无需另加。返回的签名比占位签名长出 256 字节以上时，不要提交：用该长度的占位签名重新估算、构造，再请用户签名。
6. **估算**：`eth_estimateUserOperationGas [draft, EntryPoint]` → `verificationGasLimit`、`callGasLimit`、`preVerificationGas`，以及 relay 按其计费时的 `settlementGas`。
7. **Gas 价格**：`pimlico_getUserOperationGasPrice []` → 各档的 `maxFeePerGas`、`networkFeePerGas`，以及 relay 按 `settlementGas` 计费时的 `inBandFeePerGas`。使用 `standard` 档，并在提交时指名。同时通过智能体自己的 RPC 读取该链的 `eth_gasPrice`（即 VELA-RELAY-API-001 §4.2 中的“自己的 gas 价格”）；`networkFeePerGas` 超过其三倍时拒绝。
8. **签入的限额**（Vela 的规则，`user_op::in_band_gas_limits`）：relay 返回的三个数值原样使用；但账户在 `C` 上没有代码时，`callGasLimit` 至少 100,000；若 relay 还未给出 `settlementGas`，`verificationGasLimit` 至少 2,000,000。
9. **手续费**：按 VELA-RELAY-API-001 §4.2 的公式——唯一定义它的地方——以 `standard` 档、第 6、7 步的数值和第 8 步的限额，用报价某一行的资产计算。账户 MUST 持有手续费和要发送的金额。
   **没有 `settlementGas` 时。** 在 Base、Arbitrum、Arc 以及 relay 未曾测量过的每条链上，relay 既不给 `settlementGas` 也不给 `inBandFeePerGas`：这些链的 gas 收费方式无法由模拟测出（OP Stack 单独收取的 L1 数据费，Arbitrum 计入 gas 单位的 L1 成本），因此 relay 按它所发交易的 gas 上限计费，而不是按实际用量（VELA-RELAY-API-001 §4.2）。公式于是按签入限额的三倍计价，未部署账户 2,000,000 的验证下限也在其中。在 Base 主网上这只是几美分——示例中为 0.069843 USDC——但它随 gas 价格变化：在 gas 价格远高于 Base 本身的测试分叉上，会高得多。签名前把手续费以该资产和美元告诉用户；无论操作实际用了多少，它都全额支付。智能体知道自己运行在这样的分叉上时（它的环境说明了），要说明数额为什么高：_"手续费为 [F] [资产]（约合 [D] 美元），全额支付。它这么高只是因为这是一个测试分叉，gas 价格（[gas 价格] gwei）远高于 [网络] 本身；在 [网络] 上，同样的操作花费低得多。"_
   **手续费的美元金额**是以该行单位计的 F 乘以该行的 `usdPrice`（F ÷ 10^decimals × `usdPrice`）：这是 relay 的价格，原生币取自 Binance，稳定币为 `"1"`（VELA-RELAY-API-001 §4.3），所以智能体要说明是谁的价格。原生币：_"0.000079 ETH，按 relay 的 ETH 价格（1,450.59 美元）约合 0.11 美元"_。稳定币：F 已经是按该行 `usdPrice`（1）计的美元；relay 的 ETH 价格只用于把网络成本换算成它，智能体就这样说：_"0.069843 USDC（约合 0.07 美元；网络成本按 relay 的 ETH 价格 1,450.59 美元换算）"_。智能体 MAY 用以太坊上 Chainlink 的 ETH / USD 喂价核对原生币价格，它是 Vela 客户端显示的所有价格的来源（`0x5f4eC3Df9cbd43714FE2740f5E3616155c5b8419`，`latestRoundData()` `0xfeaf968c`：答案是第二个字，8 位精度；`updatedAt`（第四个字）早于 90 分钟的答案不算价格）。两者相差超过 2 % 时，把两个数都告诉用户。手续费本身以公式为准，与美元数无关。
10. **操作**：先是调用，最后是付给报价中 `recipient` 的手续费子交易（原生币：`value` = 手续费；代币：在该行的 `feeToken` 上 `transfer(recipient, fee)`）；`callData` 同第 5 步；限额同第 8 步；两项费用均为 0；`validAfter` = 0，`validUntil` = 当前时间 + 1800 秒——绝不为 0，也绝不更晚（m > 1 时至多为当前时间 + 86,400 秒：A.13.12）。**当前时间**是智能体构造操作时自己的时钟，Unix 秒（UTC，向下取整）：Vela 核心用的也是设备时钟，而不是区块时间戳（`user_op::validity_window`）。EntryPoint 把 `validUntil` 与包含该操作的区块的时间戳比较，所以时钟慢了，有效期就短了同样多；时钟快了，有效期就长了：请保持时钟同步（NTP）。
11. **SafeOp 哈希**（A.7）：EIP-712，域 `{chainId: C, verifyingContract: Safe4337Module}`，类型 `SafeOp`，`initCode` = `factory ‖ factoryData` 或为空，`paymasterAndData` 为空，`entryPoint` 为 EntryPoint v0.7。

**时效**（VELA-RELAY-API-001 §4.2，唯一的规则）：每笔操作都在构造要请用户签名的请求之前，立即重新读取 gas 价格、估算、报价和自己的 gas 价格，并且只用比该链的重新报价间隔更新的读数构造它——**以太坊及其测试网（链 ID 1、11155111、17000、560048）为 12 秒，其他所有链为 6 秒**，与出块时间无关（Vela 核心的 `fee_policy::requote_interval_ms`）。**哪些读数算**：手续费和操作金额所依据的那些——relay 的 gas 价格（第 7 步）、它的估算（第 6 步）、它的报价（含余额和 `recipient`）、自己的 gas 价格，以及智能体自己读的余额（A.13.5）。A.13.1 的端点检查不在其中（每次给链接前本来就会重做），`eth_getCode`、nonce 和在以太坊上读出的钥匙也不在其中。**读数的年龄从何时算起**：从它的答复到达之时起，按智能体的时钟，每个读数各自计算；请求在其字节被序列化时构造（A.13.2），此时每个算数的读数都必须比该间隔更新。到那时已经过期的读数——用户还在考虑、重试等待过——就先重新读取、重新定价。用户签名后手续费即固定；操作等待期间，relay 靠该档的余量承担价格波动，行情超出余量时 relay 以 `fee_below_market` 结束这笔操作（A.13.14）：重新报价、构造，再请用户签名。`validUntil` 在提交前就已过去的操作会被 EntryPoint 拒绝（AA22）：重新构造，再请用户签名。

**请求头 `x-vela-rpc-url`**（A.8；VELA-RELAY-API-001 §2）指定链 `C` 的一个 RPC，relay 读取 `C` 时先用它——用于报价、gas 价格、估算——绝不用于它发送的内容，也不用于它的以太坊记录守卫。Vela 客户端在每次调用 relay 时都把自己的 RPC 发过去。智能体 MAY 发送自己的，也可以不发：它改变的是 relay 从哪里读，而不是智能体要检查什么（第 7 步仍然用智能体自己的 `eth_gasPrice` 约束 relay 的价格）。relay 自己读不到 `C` 时（用户添加的网络）它有用。除非运营者另行开启，relay 只使用公网主机上的 `https` URL，其他的一律忽略；该 RPC 失败时，relay 改用自己的 RPC。URL 可能带有 API key，relay 会看到它：发送前先告诉用户。

#### A.13.7 请用户签名，并接受答复

用户在 SignThis 上用 passkey 对 SafeOp 哈希签名。页面不会直接相信这个哈希：它用操作的各个字段重新计算，并显示这些字段做什么。同样，智能体也不直接相信答复。

**请求**：`method: "get"`；`params.challenge`，把 SafeOp 写成每个值都逐一给出的 EIP-712 数据——`{"op": "eip712", "domain": {"chainId": C, "verifyingContract": "<Safe4337Module>"}, "types": {"SafeOp": [A.7 类型字符串中的 13 个字段，按顺序]}, "primaryType": "SafeOp", "message": {…}}`，地址和字节为小写 `0x` 十六进制，整数为十进制字符串，`chainId` 为 JSON 数字（SPEC §3.1）；`params.expect`，即 SafeOp 哈希；`params.credentials`，`[{"id": "<Credential ID>"}]`——用户将用来签名的那把钥匙；账户有多把钥匙且用户可以任选时，列出全部（认证器会列出它持有的那些）。页面自己计算哈希；与 `expect` 不同时答复 `mismatch`，什么也不签。SafeOp 哈希与哪把钥匙签名无关；verifier 有关（A.13.8），智能体从答复中得知是哪把（下面第 8 条）。

**用户会看到什么**：账户在某个网络上的第一笔操作，最先显示“Create an account”，含其 Owner 和 passkey 的 x、y，以及一个需要勾选的框；然后是每笔调用（例如“Send tokens 25 USDC”，以及作为转给 relay 收款地址的手续费），账户、网络、“Valid until”，以及指纹，即 SafeOp 哈希的前 4 个字节（`eip712` 类 challenge，A.13.2）。页面还会显示 **“Max network fee 0 ETH · 0 wei”**（简体中文界面为“网络费上限”，以该网络的原生币计）：这是 EntryPoint 可以向账户收取的费用，`(verificationGasLimit + callGasLimit + preVerificationGas) × maxFeePerGas`，而经 Vela Relay 时 `maxFeePerGas` 为 0。手续费是批处理的最后一笔调用，即转给 relay 收款地址的那笔。在用户打开链接前就告诉他们会看到什么，包括这一行：_"页面会显示“Max network fee 0 ETH”：网络费在交易内部支付，就是列表里那笔转给 [收款地址，缩写] 的 [F] [资产]。"_

**接受答复。** SIGNTHIS-PROTOCOL-001 §4.3 的每一条检查（第 1 至 8 条——唯一的一份编号清单，只在那里列出）MUST 全部成立，创建和每次签名都一样。任何一条不成立，就丢弃答复，绝不使用它，并用那里的编号告诉用户哪条未通过：_"这个答复未通过 SIGNTHIS-PROTOCOL-001 §4.3 第 5 条（它不是在我给你的那个页面的 origin 上生成的），我不会使用它。"_对照答复文本工作的智能体，各条的含义：

- 第 1 条：`requestHash` 是请求发出时确切字节的 SHA-256，即智能体保存的那串字节（A.13.2）；
- 第 2 条：`error` 答复是一次拒绝（A.13.14）；
- 第 3 条：端点的 origin 对应 A.13.1 的网页列表；
- 第 4 条：`clientDataJSON` 是 UTF-8 文本的十六进制；其 `challenge` 与智能体自己计算的 challenge 的 base64url（不加填充）比较——绝不与 `result.challenge` 比较；
- 第 5 条：链接所在端点的 origin，逐字符一致；
- 第 6 条：创建时，看 attestation 中的 `authData`；
- 第 7 条：对 `SHA-256(authenticatorData ‖ SHA-256(clientDataJSON))` 的 ECDSA P-256 签名，即返回的 DER `signature`，在第 8 条那个凭据的公钥下验证；创建时，公钥按 A.13.3 读取和检查；
- 第 8 条：`assertion.credentialId` 是账户记录中某把钥匙的 Credential ID，且是请求列出的；第 7 条在这把钥匙下验证，A.13.8 编码的也是它的 verifier。

#### A.13.8 编码签名

这就是 A.7，写成步骤。严格解析 DER `signature` 得到 r、s；s > n/2 时以 n − s 代替。`clientDataFields` 是 `clientDataJSON` 中 `{"type":"webauthn.get","challenge":"<challenge>",` 之后、末尾 `}` 之前（不含）的文本（不是这种形式的 clientDataJSON 一律拒绝）。`data = abi.encode(bytes authenticatorData, string clientDataFields, uint256 r, uint256 s)`。合约签名为 `verifier（32 字节，左补零）‖ 65（32 字节）‖ 00 ‖ data 长度（32 字节）‖ data`，钥匙 0 的 verifier 是 SafeWebAuthnSharedSigner，其他钥匙是各自的 signer proxy。`userOp.signature = validAfter（6 字节）‖ validUntil（6 字节）‖ 合约签名`，使用该操作自己的有效期。m > 1 时，按 A.13.12 组合 m 个部分。

#### A.13.9 提交并跟踪

Relay 把操作放入队列，稍后用它自己的交易发出；它立即返回操作的哈希。是否真的发生，只有链上说了算。

1. `eth_sendUserOperation [op, EntryPoint, "standard"]` → userOpHash。自己也计算一遍，并跟踪自己算出的那个：EntryPoint v0.7 的 `getUserOpHash`，`keccak256(abi.encode(keccak256(abi.encode(sender, nonce, keccak256(initCode), keccak256(callData), accountGasLimits, preVerificationGas, gasFees, keccak256(paymasterAndData))), EntryPoint, chainId))`，其中 `initCode` = `factory ‖ factoryData` 或为空，`accountGasLimits` = `verificationGasLimit（16 字节）‖ callGasLimit（16 字节）`，`gasFees` = `maxPriorityFeePerGas（16 字节）‖ maxFeePerGas（16 字节）`，`paymasterAndData` 为空。示例中的 userOpHash（A.13.16）可用来核对实现。
2. 每隔几秒调用 `eth_getUserOperationReceipt [userOpHash]`：待处理时为 `null`；之后得到含 `success`、`receipt.transactionHash`、`receipt.blockNumber` 的回执。`pimlico_getUserOperationStatus [userOpHash]` 说明当前状态（`not_found`、`queued`、`not_submitted`、`submitted`、`included`、`rejected`、`failed`）以及被拒绝的原因（`rejection_reason`，VELA-RELAY-API-001 §7）。Relay 只在一小时内记得一笔操作；此后只有链上（第 3 步）能回答。
3. 通过智能体自己的端点在链上确认：在回执所在区块，对 EntryPoint 用主题 `UserOperationEvent`（`0x49628fd1471006c1482da88028e9ce4dbb080b815c9b0344d39e5a8e6ec1419f`）和 userOpHash 调用 `eth_getLogs`；事件的 `success`（其 data 的第二个字）MUST 为 1。部署账户的操作还会发出 `AccountDeployed`（主题 `0xd51a9c61267aa6196961883ecf5ff2da6619c37dac0fa92122513fb32c032d2d`，其后为 userOpHash 和账户地址；其 data 为工厂 SafeProxyFactory 和 paymaster 0）；一个过滤条件即可找到二者：`topics: [[AccountDeployed, UserOperationEvent], userOpHash, account]`。交易就是这些日志自己的 `transactionHash`，两者相同——智能体报告和记录保存的就是这个哈希，绝不取 relay 的 `receipt.transactionHash`。
4. 只有在此之后，才告诉用户发生了什么。

**已保存。** 账户已保存到以太坊——即可恢复（5.7）——当且仅当智能体自己通过自己的 RPC 在以太坊（chain 1）上读到账户具有 SafeProxy 的代码——`eth_getCode(address, "latest")` 返回的字节的 keccak256 为 `0xd7d408ebcd99b2b70be43e20253d6d92a8ea8fab29bd3be7f55b10032331fb4c`（`parameters.json` → `account.proxyRuntimeCodeKeccak`；A.6）——并且这次读取有以下三者之一为依据（A.6 的规则，即 Vela 客户端的规则）：

1. 另一个独立的服务商——另一个运营方，按可注册域名区分，而不是同一运营方的另一个地址——读到相同的代码；
2. 智能体的以太坊 RPC 是用户自己的节点，且用户选择只依赖它；
3. 账户自己的部署操作，通过智能体的 RPC 在 chain 1 上读到：其 `success` = 1 的 `UserOperationEvent`，以及 EntryPoint 针对该 userOpHash 和本账户发出的 `AccountDeployed`（第 3 步），二者都在记录以 `savedOnEthereum.transactionHash` 保存的那笔交易中（重启后对该哈希调用 `eth_getTransactionReceipt` 可再次得到其日志）。

为什么第三种依据只凭一个服务商就成立，而 A.6 说单一提供方的说法只算未知：那条规则针对的是孤立的读数——一个端点的 `eth_getCode` 回答，既可能是链的真实状态，也同样可能来自落后的节点或配置错误的端点。第三种依据不是孤立的读数。智能体在询问之前就已逐字节预知这两个事件——它自己根据用户所签内容算出的 userOpHash、它的账户、`success` = 1、来自 EntryPoint 的 `AccountDeployed`——而它们出现在同一笔交易中，并与它读到的代码相符。只是落后或出错的端点给不出它们；只有蓄意伪造的端点才可能。Vela 客户端对它自己的部署操作也持同样看法（A.6）。

只有一个服务商的 RPC、且以上三者都不具备时，“已保存”为**未知**；说法不一致（一个服务商读到代码，另一个读不到）也是未知；未知永远不算已保存。此时说 _"我还无法确认你的账户已保存到以太坊：我唯一的以太坊服务商这么说，我还需要第二个来源。"_，并在称账户已保存、或在其他网络上构造任何东西之前，先找到第二个来源（另一个服务商，或用户的节点）。Relay 的回执和状态是 relay 的说法，证明不了什么；其他任何链上的事件也一样。重启后，智能体重新读取代码（记录中的 `checkSaved`），并以三者之一为依据，第三种取自记录中的 `savedOnEthereum`。确认已保存后，对用户说：_"你的账户已保存到以太坊（交易 0x…）。它现在可以恢复了：凭地址和你的 passkey，任何依据本规范编写的客户端都能重新找到它。现在可以在其他网络上使用它了。"_

#### A.13.10 之后的交易，在任何网络上

账户的配置现在记录在以太坊上，其他所有网络都从那里读取，而不是从智能体的记忆里读取。在另一个网络上的第一笔操作，会用相同的钥匙在那里部署账户，所以地址相同。

1. **规则**（A.6）：账户在以太坊上没有代码时，带 initCode 的操作 MUST NOT 在任何其他链上提交——不经任何 relay，也不由任何人提交。按 A.13.9 的方式确认以太坊上的代码；以太坊上读不到代码时拒绝：_"你的账户还没有保存到以太坊。它的第一笔交易必须在以太坊主网上。"_；读数为未知时（A.13.9）同样拒绝，并说明是无法确认。Vela 的 relay 也会拒绝这样的操作（`-32040`），但智能体 MUST NOT 依赖这一点。
2. **在以太坊上读取记录**（A.10）：对账户调用 `getOwners()`（`0xa0e67e2b`）和 `getThreshold()`（`0xe75235b8`）；用 `getStorageAt(slot, 1)`（`0x5624b25b`）读取槽 0（SafeL2）、guard 槽（0）和 fallback handler 槽（Safe4337Module），以及 `getModulesPaginated(0x…01, 10)`（`0xcc2f8452`，`[Safe4337Module]`）；对 SafeWebAuthnSharedSigner 调用 `getConfiguration(account)`（`0xc44b11f7`），即钥匙 0；对其余每个 Owner，调用它自己的 `getConfiguration()`（`0x6bd50cef`）。每个回答为 `(x, y, verifiers)`，**verifiers MUST 恰为 `0x100`**——即字 `0x…0100`（A.4）：其他任何字下的钥匙都由某人任选的合约来验证，即使其 (x, y) 推导出该地址，也不是 Vela 的钥匙。共享 Signer 以外的 Owner，只有当它是所答钥匙的 `getSigner(x, y, 0x100)` 时，才是智能体能用来签名的钥匙；其他任何 Owner 都计入，但绝不用来签名。创始集合——钥匙 0 加上某个 m 下的一部分现有代理钥匙，否则取记录所保存的部署交易（`savedOnEthereum`）所在区块的 `SafeSetup`——MUST 推导出账户的地址（A.5）。setup 不是 A.3 的，或创始集合推导不出该地址时，就拒绝：_"以太坊上的钥匙推导不出这个地址，我不会为它构造任何交易。"_（`vectors.json` → `record`；Vela 核心的 `safe_config::record_step`。）
3. 用创始集合构造操作（A.13.6，使用 `C` 上的 nonce），请用户签名，提交并跟踪。账户在 `C` 上有代码之后，它在那里的操作不再带 initCode。现有集合不等于创始集合时，`C` 上的第一笔操作一次性部署创始集合并使 `C` 同步（A.13.13）；在已部署该账户的网络上，读取它自己的 Owner 和阈值，用其中 m 把签名。

#### A.13.11 签名一条消息

网站或用户可能请账户签名一条消息：对文本或字节的 `personal_sign`，或 EIP-712 结构化数据。Vela 账户像 Safe 一样签名消息（EIP-1271）：passkey 在某一条链的域下，对账户的 `SafeMessage` 签名，其中包着消息自己的哈希（A.7）。

1. **链 `C`**：将要验证这个签名的链——网站指明的链，或结构化数据的 `domain.chainId`。什么都没指明时，用以太坊（1），账户的记录在那里。签名只在 `C` 上有效：它的域中含有 `C`。
2. **消息的哈希**（`originalHash`）：`personal_sign` 用 EIP-191，`keccak256("\x19Ethereum Signed Message:\n" ‖ 十进制字节长度 ‖ 字节)`，消息写成 `0x` 十六进制时取其本身的字节，否则取其 UTF-8；结构化数据取其 EIP-712 哈希。
3. **challenge**：A.7 中 `originalHash` 的 SafeMessage 哈希，域为 `{chainId: C, verifyingContract: 账户}`。
4. **请求**：`method: "get"`；`params.challenge` 为从消息本身构建 challenge 的配方，这样页面会显示消息（SPEC §3.1，那里的示例就是它）：`{"op": "eip712", "domain": {"chainId": C, "verifyingContract": "<账户地址，小写>"}, "types": {"SafeMessage": [{"name": "message", "type": "bytes"}]}, "primaryType": "SafeMessage", "message": {"message": {"op": "abi", "items": [{"type": "bytes32", "value": <inner>}]}}}`，其中 `personal_sign` 的 `<inner>` 为 `{"op": "eip191", "message": "0x<字节>"}`，结构化数据则写成一个 `eip712` 步骤（`domain`、`types`、`primaryType`、`message`，每个值按 A.13.7 的方式逐一写出）；`params.expect` 为 SafeMessage 哈希；`params.credentials` 为账户的凭据。页面显示文本（或结构化数据的各字段）、账户和链，以及指纹：SafeMessage 哈希的前 4 个字节。
5. 按 A.13.7 **接受**答复（challenge 为 SafeMessage 哈希），并按 A.13.8 **编码**，但不加有效期前缀：**EIP-1271 签名**就是合约签名 `verifier ‖ 65 ‖ 00 ‖ data 长度 ‖ data`。
6. **是否已部署在 `C` 上**：在 `C` 上调用 `eth_getCode(account)`。有代码时，签名就是 EIP-1271 签名。没有时，把同一个签名装进 ERC-6492 的封装：`abi.encode(address factory, bytes factoryData, bytes signature) ‖ 0x6492…6492`（两个字节 `6492` 重复 16 次），`factory` 和 `factoryData` 即账户的 initCode（A.13.6 第 2 步：`C` = 1 时由创始钥匙构造；其他链上由从以太坊读取的钥匙构造，账户尚未保存时用创始钥匙）。懂 ERC-6492 的验证方会先在模拟中部署账户，再询问它。消息不是交易：A.6 的规则不限制它，账户也不必先保存。
7. 在说它有效之前先**验证**。账户在 `C` 上有代码时：用 EIP-1271 签名对账户 `eth_call` `isValidSignature(bytes32 originalHash, bytes signature)`（`0x1626ba7e`）；结果为补齐到 32 字节的 `0x1626ba7e`。没有代码时，第 5 步的检查就是智能体自己能确认的全部；ERC-6492 验证方（例如 viem 的 `verifyMessage`）会检查封装。

消息本身不转移任何东西，但在使用它的地方可能授权某件事：登录、订单、代币授权（EIP-2612 或 Permit2 这类结构化数据会让别人能花费账户的代币）。智能体说明页面将显示什么，并把网站所说的签名用途作为网站的声明转告。

对用户说：_"这是签名一条消息，不是交易。页面会显示文本“[文本]”、你的账户和 [网络]，指纹 0x[8 位十六进制]。"_ 之后：_"已签名。任何人都能在 [网络] 上对照你的账户核验它（EIP-1271[；在你的账户于该网络上尚无代码时，用 ERC-6492 的形式]）。"_ 端点未通过 A.13.1 时：_"[origin] 提供的不是我能核验的 SignThis 版本，我不会让你去那里；我可以改用 [一个通过检查的端点]。"_

#### A.13.12 不止一个签名（m of n）

m > 1 的账户，每笔操作和每条消息都需要它的 m 把钥匙：同一个 challenge 由 m 把不同的钥匙签名，各经自己的 verifier。智能体逐一收集，集齐 m 个之后才组合操作。

1. **创建。** 按 A.13.3 逐一创建钥匙；询问用户每笔操作需要几个签名，默认为 1，至多为钥匙数。地址是 A.5 的地址，`_threshold` = m。对照 `vectors.json` → `mOfN` 核对：钥匙 1、2、3，m = 2，得到 `0x3b0e04f0366bA6F2F89A3e6abfdF6e2D36f387d0`。
2. **有效期。** `validUntil` = 当前时间 + 至多 86,400 秒（一天），而不是 1800：从多台设备或多个人那里收集签名，比点一下耗时更长。把截止时间告诉用户；过了截止时间，重新构造，再请用户签名。手续费随操作一起固定：发送之前网络费用若超出它，relay 以 `fee_below_market` 拒绝（A.13.14），不付任何费用；重新报价、构造，再收集签名。
3. **估算用的占位签名**有 m 个部分（A.7）：在 `C` 上能签名的 m 把钥匙的 verifier——共享 Signer 是其中之一时优先选它——每个都带 A.13.6 的占位断言，按 verifier 排序，使用 A.7 的偏移。Relay 自己会加上每多一个签名的验证开销。
4. **收集。** 每把钥匙请 SignThis 签一次，每次的请求相同，只有 `id` 和 `params.credentials` 不同：后者为还没签名的钥匙。每个答复都按 A.13.7 检查，第 8 条对照在 `C` 上能签名的钥匙——该网络的现有集合，部署账户的操作则为创始集合。另一台设备上或另一个人的钥匙也用同样方式获得：链接或待粘贴的文本块，答复再粘贴回来。记下进度：_"已收到 3 个签名中的 2 个。还差一个，来自 «Laptop» 或 «Phone»。"_
5. **组合**，在集齐 m 个之后：每个部分为 `verifier ‖ offset ‖ 00`，verifier 升序，第一个的偏移为 65·m，然后按同样顺序接上每个部分的 `length ‖ data`；恰好 m 个部分（`vectors.json` → `mOfN.userOperation`）。消息签名是不带有效期的同样的部分；账户未部署时，用创始 initCode 按 ERC-6492 封装，由 m 把创始钥匙签名（`mOfN.message`）。

对用户说：_"这个账户需要 2 个签名。我会为每把钥匙给你一个链接；这笔操作在 [截止时间] 之前有效。它的手续费现在就已固定；发送之前网络费用若涨过它，relay 不会发送，不付任何费用，各把钥匙再签一笔新的即可。"_ 签名的钥匙不是在该网络上能签名的钥匙时：_"那把钥匙不是这个账户在 [网络] 上的钥匙，我没有计入。"_

#### A.13.13 更改钥匙：先以太坊，再每个网络

钥匙更改是账户权力最大的操作。智能体只在用户要求时才做，完整说明它，并先在以太坊上进行。

1. **以太坊上已有该账户**（A.13.9）；否则拒绝：_"你的账户还没有保存到以太坊。钥匙要先在以太坊上更改。"_
2. **读取记录**（A.13.10 第 2 步）：按 `getOwners()` 顺序的现有集合，以及 m。
3. **构造更改**（A.10）：添加钥匙（`createSigner`，然后 `addOwnerWithThreshold`），删除钥匙（`removeOwner`，带其 `prevOwner`），替换钥匙（`createSigner`，然后 `swapOwner`），或更改 m（`changeThreshold`）——MultiSend 批处理中的 CALL，放在付费子交易之前。会导致 m 小于 1、m 大于钥匙数、钥匙超过 7 把，或用户能用来签名的钥匙少于 m 把的更改，一律拒绝（`vectors.json` → `keyChange`）。
4. **完整说明，再请用户签名**，由 m 把现有钥匙签名（m > 1 时按 A.13.12）：_"在以太坊上：添加钥匙 «Laptop»。此后需要的签名：3 个中的 2 个。"_ 页面会显示每个自调用。
5. **提交并确认**，在以太坊上（A.13.9），然后再次读取记录。
6. **其他每个网络跟进**（A.10）：对账户使用的每个网络，读取它的 Owner 和阈值（`getOwners()`、`getThreshold()`；没有代码：未部署）。已同步：无需操作。已部署但未同步：一笔带有达到现有集合的自调用的操作，由**该网络**的 m 把钥匙签名。未部署：一笔 initCode 为**创始**集合的、调用达到现有集合的操作，由 m 把**创始**钥匙签名（`vectors.json` → `networkUpdate`）。

在删除或替换某把创始钥匙、或提高 m 的更改之后，对用户说：_"以太坊上已完成。在 [网络] 上，旧钥匙在我更新之前仍然有效；在那之前，不要在那里收款。"_

添加或换入的每把钥匙都与账户的 rpId 相同（A.2）。智能体不给旧版（`getvela.app`）账户添加钥匙：由用户在电脑版 Chrome 中、借助 SignThis 扩展在 Vela 里把它迁移到新 passkey（A.10；`vectors.json` → `rpIdMigration`），由旧版钥匙签名。

#### A.13.14 出错时

Relay 的错误（VELA-RELAY-API-001 §5、§7、§8）：

| 答复                                                                              | 含义                                                                                                                                                 | 智能体怎么做                                                                                                                                                                        |
| --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `-32040`，`not_saved_to_ethereum`                                                 | 账户在以太坊上没有代码，却在 1 以外的链上带了 initCode。什么都没有发出                                                                               | 先保存到以太坊（A.13.10）                                                                                                                                                           |
| `-32041`，`ethereum_unreadable`                                                   | Relay 无法读取以太坊进行检查。什么都没有发出                                                                                                         | 过一会儿，在有效期内再次发送同一笔已签名的操作。不要请用户重新签名                                                                                                                  |
| `-32602`，`nonce_in_flight`                                                       | 账户的另一笔操作占用了这个 nonce                                                                                                                     | 跟踪 `data.existingHash` 直到它结束；然后读取 nonce，重新构造                                                                                                                       |
| `-32602`，其他                                                                    | 请求格式有误：智能体的错                                                                                                                             | 改正；重新构造，再请用户签名                                                                                                                                                        |
| `-32500`                                                                          | 估算会回滚（`data` 说明原因：常见的是余额不足），或缺少付费子交易、低于最低额                                                                        | 请用户补充资金，或重新报价、重新构造                                                                                                                                                |
| `-32000`                                                                          | Relay 暂时无法答复。Relay 刚启动后、首次读取某条链或某个账户时，这很正常：需要拉取冷数据的节点可能超过 relay 每次读取的时限（VELA-RELAY-API-001 §2） | 重试：5 秒后一次，第二次“temporarily unavailable”后至少等 30 秒（relay 会让失败的端点歇这么久）。调用 `eth_sendUserOperation` 之后，先跟踪自己算出的 userOpHash，再下“未发出”的结论 |
| `-32601`                                                                          | 不是 relay 的方法                                                                                                                                    | 检查 relay 的地址                                                                                                                                                                   |
| `rejection_reason` `fee_below_market`、`fee_below_minimum`、`fee_payment_invalid` | 手续费不够网络费用或最低额                                                                                                                           | 重新报价、构造，再请用户签名                                                                                                                                                        |
| `rejection_reason` `nonce_used`                                                   | 另一笔操作先用掉了这个 nonce                                                                                                                         | 读取 nonce，重新构造，再请用户签名                                                                                                                                                  |
| `rejection_reason` `simulation_failed`、`reverted_onchain`                        | 会失败，或已在链上失败（此时手续费已付）                                                                                                             | 告诉用户哪里失败；不要原样重复                                                                                                                                                      |
| AA22                                                                              | 有效期已过                                                                                                                                           | 用新的有效期重新构造，再请用户签名                                                                                                                                                  |
| AA24                                                                              | 签名不满足该网络上的账户：少于 m 个、某把钥匙在那里不是 Owner，或未按升序排列                                                                        | 重新读取该网络的 Owner 和阈值（A.13.13 第 6 步）；重新收集                                                                                                                          |

SignThis 的拒绝（`error.code`，SPEC §6）：

| 代码                         | 含义                                                             | 智能体怎么做                                                       |
| ---------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------ |
| `user_rejected`              | 用户拒绝了，或提示超时                                           | 问用户想怎么做；未经询问不再发送                                   |
| `mismatch`                   | 页面算出的 challenge 不是智能体的 `expect`                       | 智能体的错：停下并改正。绝不为了绕过它而请用户签别的东西           |
| `refused`                    | 页面不肯签（`reason`：`delegatecall_target`、`no_expiry` 等）    | 改正请求；绝不绕过规则                                             |
| `malformed`、`unsupported`   | 请求无法读取，或用了该页面没有的功能                             | 改正请求                                                           |
| `wrong_rp`                   | 这个端点不能为该 rpId 签名（从 002 起，除其主机名外的任何 rpId） | 改用 rpId 所在主机上的端点（A.13.1）；`getvela.app` 没有这样的端点 |
| `not_discoverable`、`failed` | 认证器做不到                                                     | 用户可以重试，或换一个认证器                                       |

#### A.13.15 智能体不得做的事（MUST NOT）

- 索要、接受、生成或保存私钥、助记词或恢复码。Vela 账户没有这些东西可给；有人主动提供时，不要使用。
- 把用户带到未通过 A.13.1 检查的端点，或因为之前检查通过就跳过这次检查。
- 接受任何一项 A.13.7 检查（SIGNTHIS-PROTOCOL-001 §4.3）未通过的答复，把答复用于它所属请求以外的请求，或重复使用请求 `id`。
- 在账户于以太坊上没有代码时，自己或让任何人在以太坊以外的链上提交带 initCode 的操作。在自己读到账户在以太坊上的代码、并以 A.13.9 的三者之一为依据之前，称账户“可恢复”或“已保存”——绝不凭 relay 的说法，也绝不凭单个服务商的说法。
- 请用户签署这样的操作：`validUntil` 为 0 或晚于当前时间 + 1800 秒（m = 1）或当前时间 + 86,400 秒（m > 1）；经 Vela Relay 时 `maxFeePerGas` 不为 0；手续费付给报价中 `recipient` 以外的任何人，或多于 A.13.6 的规则所给出的数额。
- 在批处理中加入 MultiSend 外层以外的任何 DELEGATECALL，或任何改变账户模块、guard、fallback handler 或 singleton 的调用；不按 A.13.13 所述——应用户要求、以太坊优先——更改 Owner 或 m；或让另一个网络保持未同步而不告诉用户（A.10）。
- 向用户描述的操作或消息与页面将显示的不一致；催促用户确认，或不读就勾选；请用户签署智能体说不清其作用的结构化数据（A.13.11）。
- 在链上读到 `success` = 1 的 `UserOperationEvent` 之前，告诉用户钱已转出。
- 未告诉用户，就把请求交给任何其他方，包括解释器。
- 在真实网络上向 `vectors.json` 中测试钥匙的地址发送任何东西：它们的私钥是公开的。

#### A.13.16 完整示例

以下是真实数值，全部在 `vectors.json` → `walkthrough` 中。用户 Alice 让一个智能体（“Example agent”）在 Vela 的 SignThis 上创建 Vela 账户，保存到以太坊，在 Base 上发送 25 USDC，并签名一条消息。她的 passkey 是 A.11 的测试钥匙 1，以便每个签名都能复现；它的私钥是公开的，所以**绝不要向这个地址发送任何东西**。Gas 估算来自本地 Vela Relay（以太坊和 Base 的分叉）；gas 价格和报价来自 Vela 的 relay，自己读到的 gas 价格来自公共 RPC，对应 2026 年 12 月 14 日以太坊区块 26,628,599 和 Base 区块 70,309,555。`validUntil` 固定在 2100 年，使这些操作在分叉上仍可执行；智能体签名时用当前时间 + 1800。

**1. 端点。** `GET https://signthis.getvela.app/b/624cc5a61d77c893e058363f7b51bd8f0b465396b88aa7fdbfcc82d8dd5e131f/sign.html`；响应体的 SHA-256 为 `624cc5a61d77c893e058363f7b51bd8f0b465396b88aa7fdbfcc82d8dd5e131f`，是固定版本：检查通过。rpId 为 `getvela.app`。（本示例创建于 spec 114 之前，用的是当时打开的 SIGNTHIS-PROTOCOL-001 页面；现在的新账户在 `0f236eeb…` 上以 `signthis.getvela.app` 创建——`vectors.json` → `walkthroughNewRpId`——而 `getvela.app` 的钥匙只在扩展中签名。）

**2. passkey。** 请求，即发出的确切字节：

```text
{"claims":{"requester":"Example agent"},"id":"0xf482734ca181aa7aeecf2dbf9e90bfad","method":"create","params":{"algs":[-7],"challenge":{"op":"text","text":"vela-create-1797206400000-5a17c0ffee5a17c0"},"expect":"0x76656c612d6372656174652d313739373230363430303030302d35613137633066666565356131376330","name":"Alice"},"rpId":"getvela.app","v":1}
```

其 SHA-256，即 `requestHash`，为 `0xc28be939e52e02cccb4c6a9318ea44db979d47c325a7277ee14812908f34b234`。challenge 是 `text`，所以页面的指纹是该文本 SHA-256 的前 4 个字节：`0xe43b6b41`（A.13.2）。交给 Alice 的链接：

```text
https://signthis.getvela.app/b/624cc5a61d77c893e058363f7b51bd8f0b465396b88aa7fdbfcc82d8dd5e131f/sign.html#r=eyJjbGFpbXMiOnsicmVxdWVzdGVyIjoiRXhhbXBsZSBhZ2VudCJ9LCJpZCI6IjB4ZjQ4MjczNGNhMTgxYWE3YWVlY2YyZGJmOWU5MGJmYWQiLCJtZXRob2QiOiJjcmVhdGUiLCJwYXJhbXMiOnsiYWxncyI6Wy03XSwiY2hhbGxlbmdlIjp7Im9wIjoidGV4dCIsInRleHQiOiJ2ZWxhLWNyZWF0ZS0xNzk3MjA2NDAwMDAwLTVhMTdjMGZmZWU1YTE3YzAifSwiZXhwZWN0IjoiMHg3NjY1NmM2MTJkNjM3MjY1NjE3NDY1MmQzMTM3MzkzNzMyMzAzNjM0MzAzMDMwMzAzMDJkMzU2MTMxMzc2MzMwNjY2NjY1NjUzNTYxMzEzNzYzMzAiLCJuYW1lIjoiQWxpY2UifSwicnBJZCI6ImdldHZlbGEuYXBwIiwidiI6MX0
```

她复制回来的内容：

```text
{"v":1,"id":"0xf482734ca181aa7aeecf2dbf9e90bfad","requestHash":"0xc28be939e52e02cccb4c6a9318ea44db979d47c325a7277ee14812908f34b234","signer":{"version":"0x624cc5a61d77c893e058363f7b51bd8f0b465396b88aa7fdbfcc82d8dd5e131f","rpId":"getvela.app"},"result":{"credential":{"id":"0xd8f46c5821cad85dfdc49e44f71c3167","alg":-7,"publicKey":"0x3059301306072a8648ce3d020106082a8648ce3d03010703420004034f7afe1e9f9f2b3bfe7fcb9dae494e9d419591b5617e8402402ba405b0f7520a0db6a91e3335ef2eed3b7784d720960ddbe63f6307f1c8a8bbe7e46906254e","attestationObject":"0xa363666d74646e6f6e656761747453746d74a06861757468446174615894a69533717b230610f14ea657c0bd8231dd6fc7b7108f1215a874fbb1d14df3494500000000000000000000000000000000000000000010d8f46c5821cad85dfdc49e44f71c3167a5010203262001215820034f7afe1e9f9f2b3bfe7fcb9dae494e9d419591b5617e8402402ba405b0f7522258200a0db6a91e3335ef2eed3b7784d720960ddbe63f6307f1c8a8bbe7e46906254e","clientDataJSON":"0x7b2274797065223a22776562617574686e2e637265617465222c226368616c6c656e6765223a22646d56735953316a636d5668644755744d5463354e7a49774e6a51774d4441774d43303159544533597a426d5a6d566c4e5745784e324d77222c226f726967696e223a2268747470733a2f2f7369676e746869732e67657476656c612e617070222c2263726f73734f726967696e223a66616c73657d","transports":["internal","hybrid"],"attachment":"platform","discoverable":true}}}
```

A.13.7 的检查全部通过。attestation 的 `authData` 含 Credential ID `0xd8f46c5821cad85dfdc49e44f71c3167` 和 COSE 公钥，其点为

```text
0x04034f7afe1e9f9f2b3bfe7fcb9dae494e9d419591b5617e8402402ba405b0f7520a0db6a91e3335ef2eed3b7784d720960ddbe63f6307f1c8a8bbe7e46906254e
```

`publicKey` 为 SPKI 前缀后接同一个点。

**3. 地址。** 一把钥匙，所以 `saltNonce` = keccak256(x ‖ y) = `0xe35dc238789481f8c1aff11429d51295a9330f4281f8d941e717bb2d9df51683`，地址为 `0xFEF608d14C104eCC10E610cFF81759378338292E`。智能体告诉 Alice 账户尚不可恢复，并请她在以太坊上转入 ETH。

**4. 保存到以太坊。** 在链 1 上 `eth_getCode` 返回 `0x`，nonce 调用 `{"to":"0x0000000071727De22E5E9d8BAf0edAc6f37da032","data":"0x35567e1a000000000000000000000000fef608d14c104ecc10e610cff81759378338292e0000000000000000000000000000000000000000000000000000000000000000"}` 返回 0。这笔操作没有自己的调用：它部署账户并支付手续费。估算草稿带占位子交易（向账户自己转 1 wei）和占位签名：

```text
0x00000000000000000000000000000000000000000000000094a4f6affbd8975951142c3999aeab7ecee555c20000000000000000000000000000000000000000000000000000000000000041000000000000000000000000000000000000000000000000000000000000000140000000000000000000000000000000000000000000000000000000000000008000000000000000000000000000000000000000000000000000000000000000e0000000000000000000000000000000000000000000000000000000000000000100000000000000000000000000000000000000000000000000000000000000010000000000000000000000000000000000000000000000000000000000000025a69533717b230610f14ea657c0bd8231dd6fc7b7108f1215a874fbb1d14df3490500000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000003b226f726967696e223a2268747470733a2f2f7369676e746869732e67657476656c612e617070222c2263726f73734f726967696e223a66616c73650000000000
```

Relay 的估算、`standard` 档 gas 价格，以及报价中的原生币一行：

```text
{"callGasLimit":"0x14e02","paymasterPostOpGasLimit":"0x0","paymasterVerificationGasLimit":"0x0","preVerificationGas":"0x1ab01","settlementGas":"0x91c2e","verificationGasLimit":"0x96e8e"}
```

```text
{"inBandFeePerGas":"0x7dcff2e","maxFeePerGas":"0x725ff41","maxPriorityFeePerGas":"0x179898c","networkFeePerGas":"0x489fdc2","relayerFeePerGas":"0x29c017f"}
```

```text
[{"asset":"native","decimals":18,"feeToken":null,"minimumAmount":"0x64513527a11","recipient":"0x3e59292e18417f814112f731e7163534c6d2fe3c","symbol":"ETH","usdPrice":"1450.59000000"}]
```

自己读到的 gas 价格 `0x3d5c085`；`networkFeePerGas` 低于其三倍。账户在链 1 上没有代码，所以调用限额保持在 100,000；relay 给出了 `settlementGas`，所以其他限额照用：`{"callGasLimit":"100000","preVerificationGas":"109313","verificationGasLimit":"618126"}`。手续费：`max(settlementGas × inBandFeePerGas[standard], minimumAmount) = max(597038 × 131923758, 6893746682385) = 78763496628804 wei`。批处理只有付费子交易：

```text
[{"data":"0x","operation":0,"to":"0x3e59292e18417f814112f731e7163534c6d2fe3c","value":"0x47a28e3ce244"}]
```

`callData`：

```text
0x7bb3742800000000000000000000000038869bf66a61cf6bdb996a6ae40d5853fd43b52600000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000080000000000000000000000000000000000000000000000000000000000000000100000000000000000000000000000000000000000000000000000000000000a48d80ff0a00000000000000000000000000000000000000000000000000000000000000200000000000000000000000000000000000000000000000000000000000000055003e59292e18417f814112f731e7163534c6d2fe3c000000000000000000000000000000000000000000000000000047a28e3ce2440000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000
```

SafeOp 哈希 `0xf29a99b7c0c0667cd67d08e0e828a85acca6dcac797cec978c7c303d54370862`（指纹 `0xf29a99b7`）。请求：

```text
{"claims":{"requester":"Example agent"},"id":"0x4749333258da9dd03cf86e616cdc1259","method":"get","params":{"challenge":{"domain":{"chainId":1,"verifyingContract":"0x75cf11467937ce3f2f357ce24ffc3dbf8fd5c226"},"message":{"callData":"0x7bb3742800000000000000000000000038869bf66a61cf6bdb996a6ae40d5853fd43b52600000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000080000000000000000000000000000000000000000000000000000000000000000100000000000000000000000000000000000000000000000000000000000000a48d80ff0a00000000000000000000000000000000000000000000000000000000000000200000000000000000000000000000000000000000000000000000000000000055003e59292e18417f814112f731e7163534c6d2fe3c000000000000000000000000000000000000000000000000000047a28e3ce2440000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000","callGasLimit":"100000","entryPoint":"0x0000000071727de22e5e9d8baf0edac6f37da032","initCode":"0x4e1dcf7ad4e460cfd30791ccc4f9c8a4f820ec671688f0b900000000000000000000000029fcb43b46531bca003ddc8fcb67ffe91900c7620000000000000000000000000000000000000000000000000000000000000060e35dc238789481f8c1aff11429d51295a9330f4281f8d941e717bb2d9df516830000000000000000000000000000000000000000000000000000000000000344b63e800d0000000000000000000000000000000000000000000000000000000000000100000000000000000000000000000000000000000000000000000000000000000100000000000000000000000038869bf66a61cf6bdb996a6ae40d5853fd43b526000000000000000000000000000000000000000000000000000000000000014000000000000000000000000075cf11467937ce3f2f357ce24ffc3dbf8fd5c226000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000100000000000000000000000094a4f6affbd8975951142c3999aeab7ecee555c200000000000000000000000000000000000000000000000000000000000001c48d80ff0a00000000000000000000000000000000000000000000000000000000000000200000000000000000000000000000000000000000000000000000000000000172012dd68b007b46fbe91b9a7c3eda5a7a1063cb5b47000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000648d0dc49f0000000000000000000000000000000000000000000000000000000000000020000000000000000000000000000000000000000000000000000000000000000100000000000000000000000075cf11467937ce3f2f357ce24ffc3dbf8fd5c2260194a4f6affbd8975951142c3999aeab7ecee555c2000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000640dd9692f034f7afe1e9f9f2b3bfe7fcb9dae494e9d419591b5617e8402402ba405b0f7520a0db6a91e3335ef2eed3b7784d720960ddbe63f6307f1c8a8bbe7e46906254e000000000000000000000000000000000000000000000000000000000000010000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000","maxFeePerGas":"0","maxPriorityFeePerGas":"0","nonce":"0","paymasterAndData":"0x","preVerificationGas":"109313","safe":"0xfef608d14c104ecc10e610cff81759378338292e","validAfter":"0","validUntil":"4102444800","verificationGasLimit":"618126"},"op":"eip712","primaryType":"SafeOp","types":{"SafeOp":[{"name":"safe","type":"address"},{"name":"nonce","type":"uint256"},{"name":"initCode","type":"bytes"},{"name":"callData","type":"bytes"},{"name":"verificationGasLimit","type":"uint128"},{"name":"callGasLimit","type":"uint128"},{"name":"preVerificationGas","type":"uint256"},{"name":"maxPriorityFeePerGas","type":"uint128"},{"name":"maxFeePerGas","type":"uint128"},{"name":"paymasterAndData","type":"bytes"},{"name":"validAfter","type":"uint48"},{"name":"validUntil","type":"uint48"},{"name":"entryPoint","type":"address"}]}},"credentials":[{"id":"0xd8f46c5821cad85dfdc49e44f71c3167"}],"expect":"0xf29a99b7c0c0667cd67d08e0e828a85acca6dcac797cec978c7c303d54370862"},"rpId":"getvela.app","v":1}
```

`requestHash` `0xb894485098cf5420d99109af2e7fa4a13e649d73d2a21fc8c25f00171e4bb0c8`。链接：

```text
https://signthis.getvela.app/b/624cc5a61d77c893e058363f7b51bd8f0b465396b88aa7fdbfcc82d8dd5e131f/sign.html#r=eyJjbGFpbXMiOnsicmVxdWVzdGVyIjoiRXhhbXBsZSBhZ2VudCJ9LCJpZCI6IjB4NDc0OTMzMzI1OGRhOWRkMDNjZjg2ZTYxNmNkYzEyNTkiLCJtZXRob2QiOiJnZXQiLCJwYXJhbXMiOnsiY2hhbGxlbmdlIjp7ImRvbWFpbiI6eyJjaGFpbklkIjoxLCJ2ZXJpZnlpbmdDb250cmFjdCI6IjB4NzVjZjExNDY3OTM3Y2UzZjJmMzU3Y2UyNGZmYzNkYmY4ZmQ1YzIyNiJ9LCJtZXNzYWdlIjp7ImNhbGxEYXRhIjoiMHg3YmIzNzQyODAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDM4ODY5YmY2NmE2MWNmNmJkYjk5NmE2YWU0MGQ1ODUzZmQ0M2I1MjYwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDA4MDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDEwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMGE0OGQ4MGZmMGEwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDIwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDA1NTAwM2U1OTI5MmUxODQxN2Y4MTQxMTJmNzMxZTcxNjM1MzRjNmQyZmUzYzAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDA0N2EyOGUzY2UyNDQwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwIiwiY2FsbEdhc0xpbWl0IjoiMTAwMDAwIiwiZW50cnlQb2ludCI6IjB4MDAwMDAwMDA3MTcyN2RlMjJlNWU5ZDhiYWYwZWRhYzZmMzdkYTAzMiIsImluaXRDb2RlIjoiMHg0ZTFkY2Y3YWQ0ZTQ2MGNmZDMwNzkxY2NjNGY5YzhhNGY4MjBlYzY3MTY4OGYwYjkwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAyOWZjYjQzYjQ2NTMxYmNhMDAzZGRjOGZjYjY3ZmZlOTE5MDBjNzYyMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDA2MGUzNWRjMjM4Nzg5NDgxZjhjMWFmZjExNDI5ZDUxMjk1YTkzMzBmNDI4MWY4ZDk0MWU3MTdiYjJkOWRmNTE2ODMwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMzQ0YjYzZTgwMGQwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMTAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMTAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDM4ODY5YmY2NmE2MWNmNmJkYjk5NmE2YWU0MGQ1ODUzZmQ0M2I1MjYwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMTQwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwNzVjZjExNDY3OTM3Y2UzZjJmMzU3Y2UyNGZmYzNkYmY4ZmQ1YzIyNjAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDEwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDA5NGE0ZjZhZmZiZDg5NzU5NTExNDJjMzk5OWFlYWI3ZWNlZTU1NWMyMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDFjNDhkODBmZjBhMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAyMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAxNzIwMTJkZDY4YjAwN2I0NmZiZTkxYjlhN2MzZWRhNWE3YTEwNjNjYjViNDcwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDA2NDhkMGRjNDlmMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAyMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDEwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDA3NWNmMTE0Njc5MzdjZTNmMmYzNTdjZTI0ZmZjM2RiZjhmZDVjMjI2MDE5NGE0ZjZhZmZiZDg5NzU5NTExNDJjMzk5OWFlYWI3ZWNlZTU1NWMyMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwNjQwZGQ5NjkyZjAzNGY3YWZlMWU5ZjlmMmIzYmZlN2ZjYjlkYWU0OTRlOWQ0MTk1OTFiNTYxN2U4NDAyNDAyYmE0MDViMGY3NTIwYTBkYjZhOTFlMzMzNWVmMmVlZDNiNzc4NGQ3MjA5NjBkZGJlNjNmNjMwN2YxYzhhOGJiZTdlNDY5MDYyNTRlMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDEwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwIiwibWF4RmVlUGVyR2FzIjoiMCIsIm1heFByaW9yaXR5RmVlUGVyR2FzIjoiMCIsIm5vbmNlIjoiMCIsInBheW1hc3RlckFuZERhdGEiOiIweCIsInByZVZlcmlmaWNhdGlvbkdhcyI6IjEwOTMxMyIsInNhZmUiOiIweGZlZjYwOGQxNGMxMDRlY2MxMGU2MTBjZmY4MTc1OTM3ODMzODI5MmUiLCJ2YWxpZEFmdGVyIjoiMCIsInZhbGlkVW50aWwiOiI0MTAyNDQ0ODAwIiwidmVyaWZpY2F0aW9uR2FzTGltaXQiOiI2MTgxMjYifSwib3AiOiJlaXA3MTIiLCJwcmltYXJ5VHlwZSI6IlNhZmVPcCIsInR5cGVzIjp7IlNhZmVPcCI6W3sibmFtZSI6InNhZmUiLCJ0eXBlIjoiYWRkcmVzcyJ9LHsibmFtZSI6Im5vbmNlIiwidHlwZSI6InVpbnQyNTYifSx7Im5hbWUiOiJpbml0Q29kZSIsInR5cGUiOiJieXRlcyJ9LHsibmFtZSI6ImNhbGxEYXRhIiwidHlwZSI6ImJ5dGVzIn0seyJuYW1lIjoidmVyaWZpY2F0aW9uR2FzTGltaXQiLCJ0eXBlIjoidWludDEyOCJ9LHsibmFtZSI6ImNhbGxHYXNMaW1pdCIsInR5cGUiOiJ1aW50MTI4In0seyJuYW1lIjoicHJlVmVyaWZpY2F0aW9uR2FzIiwidHlwZSI6InVpbnQyNTYifSx7Im5hbWUiOiJtYXhQcmlvcml0eUZlZVBlckdhcyIsInR5cGUiOiJ1aW50MTI4In0seyJuYW1lIjoibWF4RmVlUGVyR2FzIiwidHlwZSI6InVpbnQxMjgifSx7Im5hbWUiOiJwYXltYXN0ZXJBbmREYXRhIiwidHlwZSI6ImJ5dGVzIn0seyJuYW1lIjoidmFsaWRBZnRlciIsInR5cGUiOiJ1aW50NDgifSx7Im5hbWUiOiJ2YWxpZFVudGlsIiwidHlwZSI6InVpbnQ0OCJ9LHsibmFtZSI6ImVudHJ5UG9pbnQiLCJ0eXBlIjoiYWRkcmVzcyJ9XX19LCJjcmVkZW50aWFscyI6W3siaWQiOiIweGQ4ZjQ2YzU4MjFjYWQ4NWRmZGM0OWU0NGY3MWMzMTY3In1dLCJleHBlY3QiOiIweGYyOWE5OWI3YzBjMDY2N2NkNjdkMDhlMGU4MjhhODVhY2NhNmRjYWM3OTdjZWM5NzhjN2MzMDNkNTQzNzA4NjIifSwicnBJZCI6ImdldHZlbGEuYXBwIiwidiI6MX0
```

页面显示“Create an account”，含 passkey 的 x 和 y，然后是“Send the chain's coin 0.000078763496628804 ETH”转给 `0x3e59292e18417f814112f731e7163534c6d2fe3c`、Ethereum (1)，以及指纹。Alice 确认；答复：

```text
{"v":1,"id":"0x4749333258da9dd03cf86e616cdc1259","requestHash":"0xb894485098cf5420d99109af2e7fa4a13e649d73d2a21fc8c25f00171e4bb0c8","signer":{"version":"0x624cc5a61d77c893e058363f7b51bd8f0b465396b88aa7fdbfcc82d8dd5e131f","rpId":"getvela.app"},"result":{"challenge":"0xf29a99b7c0c0667cd67d08e0e828a85acca6dcac797cec978c7c303d54370862","assertion":{"credentialId":"0xd8f46c5821cad85dfdc49e44f71c3167","authenticatorData":"0xa69533717b230610f14ea657c0bd8231dd6fc7b7108f1215a874fbb1d14df3490500000001","clientDataJSON":"0x7b2274797065223a22776562617574686e2e676574222c226368616c6c656e6765223a223870715a743844415a6e7a5766516a673643696f5773796d334b7835664f79586a48777750565133434749222c226f726967696e223a2268747470733a2f2f7369676e746869732e67657476656c612e617070222c2263726f73734f726967696e223a66616c73657d","signature":"0x3044022005d150d1790a61cec3450113c5199e8eba6d964ed5fac0fc35faed0a5afc7718022015cfe8b328fbc5f221b01078ea49ed5a39404943a118c26e17fbb1fa69bfb93c","userHandle":"0x416c6963650033663163366239652d326434612d346338622d396137652d356236633764386539663031","attachment":"platform"}}}
```

检查通过。编码后的签名：`clientDataFields` `"origin":"https://signthis.getvela.app","crossOrigin":false`，r `0x05d150d1790a61cec3450113c5199e8eba6d964ed5fac0fc35faed0a5afc7718`，s `0x15cfe8b328fbc5f221b01078ea49ed5a39404943a118c26e17fbb1fa69bfb93c`（低 s），verifier 为 SafeWebAuthnSharedSigner；`userOp.signature`：

```text
0x0000000000000000f486570000000000000000000000000094a4f6affbd8975951142c3999aeab7ecee555c20000000000000000000000000000000000000000000000000000000000000041000000000000000000000000000000000000000000000000000000000000000140000000000000000000000000000000000000000000000000000000000000008000000000000000000000000000000000000000000000000000000000000000e005d150d1790a61cec3450113c5199e8eba6d964ed5fac0fc35faed0a5afc771815cfe8b328fbc5f221b01078ea49ed5a39404943a118c26e17fbb1fa69bfb93c0000000000000000000000000000000000000000000000000000000000000025a69533717b230610f14ea657c0bd8231dd6fc7b7108f1215a874fbb1d14df3490500000001000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000003b226f726967696e223a2268747470733a2f2f7369676e746869732e67657476656c612e617070222c2263726f73734f726967696e223a66616c73650000000000
```

提交，`POST https://vela-relay-cf.getvela.app/1`：

```text
{"id":2,"jsonrpc":"2.0","method":"eth_sendUserOperation","params":[{"callData":"0x7bb3742800000000000000000000000038869bf66a61cf6bdb996a6ae40d5853fd43b52600000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000080000000000000000000000000000000000000000000000000000000000000000100000000000000000000000000000000000000000000000000000000000000a48d80ff0a00000000000000000000000000000000000000000000000000000000000000200000000000000000000000000000000000000000000000000000000000000055003e59292e18417f814112f731e7163534c6d2fe3c000000000000000000000000000000000000000000000000000047a28e3ce2440000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000","callGasLimit":"0x186a0","factory":"0x4e1dcf7ad4e460cfd30791ccc4f9c8a4f820ec67","factoryData":"0x1688f0b900000000000000000000000029fcb43b46531bca003ddc8fcb67ffe91900c7620000000000000000000000000000000000000000000000000000000000000060e35dc238789481f8c1aff11429d51295a9330f4281f8d941e717bb2d9df516830000000000000000000000000000000000000000000000000000000000000344b63e800d0000000000000000000000000000000000000000000000000000000000000100000000000000000000000000000000000000000000000000000000000000000100000000000000000000000038869bf66a61cf6bdb996a6ae40d5853fd43b526000000000000000000000000000000000000000000000000000000000000014000000000000000000000000075cf11467937ce3f2f357ce24ffc3dbf8fd5c226000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000100000000000000000000000094a4f6affbd8975951142c3999aeab7ecee555c200000000000000000000000000000000000000000000000000000000000001c48d80ff0a00000000000000000000000000000000000000000000000000000000000000200000000000000000000000000000000000000000000000000000000000000172012dd68b007b46fbe91b9a7c3eda5a7a1063cb5b47000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000648d0dc49f0000000000000000000000000000000000000000000000000000000000000020000000000000000000000000000000000000000000000000000000000000000100000000000000000000000075cf11467937ce3f2f357ce24ffc3dbf8fd5c2260194a4f6affbd8975951142c3999aeab7ecee555c2000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000640dd9692f034f7afe1e9f9f2b3bfe7fcb9dae494e9d419591b5617e8402402ba405b0f7520a0db6a91e3335ef2eed3b7784d720960ddbe63f6307f1c8a8bbe7e46906254e000000000000000000000000000000000000000000000000000000000000010000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000","maxFeePerGas":"0x0","maxPriorityFeePerGas":"0x0","nonce":"0x0","preVerificationGas":"0x1ab01","sender":"0xfef608d14c104ecc10e610cff81759378338292e","signature":"0x0000000000000000f486570000000000000000000000000094a4f6affbd8975951142c3999aeab7ecee555c20000000000000000000000000000000000000000000000000000000000000041000000000000000000000000000000000000000000000000000000000000000140000000000000000000000000000000000000000000000000000000000000008000000000000000000000000000000000000000000000000000000000000000e005d150d1790a61cec3450113c5199e8eba6d964ed5fac0fc35faed0a5afc771815cfe8b328fbc5f221b01078ea49ed5a39404943a118c26e17fbb1fa69bfb93c0000000000000000000000000000000000000000000000000000000000000025a69533717b230610f14ea657c0bd8231dd6fc7b7108f1215a874fbb1d14df3490500000001000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000003b226f726967696e223a2268747470733a2f2f7369676e746869732e67657476656c612e617070222c2263726f73734f726967696e223a66616c73650000000000","verificationGasLimit":"0x96e8e"},"0x0000000071727De22E5E9d8BAf0edAc6f37da032","standard"]}
```

userOpHash 为 `0x78d5cc92090fbee90ed28391ff938abcdb1bac68752f5c97a02c8cd217f4b908`。跟踪：

```text
{"id":3,"jsonrpc":"2.0","method":"eth_getUserOperationReceipt","params":["0x78d5cc92090fbee90ed28391ff938abcdb1bac68752f5c97a02c8cd217f4b908"]}
```

然后在回执所在区块，通过智能体自己的 RPC 调用一次 `eth_getLogs`，查 EntryPoint 针对该哈希和该账户的 `AccountDeployed` 与 `UserOperationEvent`（`walkthrough.operations[0].confirm`；该操作是在以太坊的分叉上执行的，所以区块和交易都是分叉上的）：

```text
{"id":4,"jsonrpc":"2.0","method":"eth_getLogs","params":[{"address":"0x0000000071727De22E5E9d8BAf0edAc6f37da032","fromBlock":"0x19654b1","toBlock":"0x19654b1","topics":[["0xd51a9c61267aa6196961883ecf5ff2da6619c37dac0fa92122513fb32c032d2d","0x49628fd1471006c1482da88028e9ce4dbb080b815c9b0344d39e5a8e6ec1419f"],"0x78d5cc92090fbee90ed28391ff938abcdb1bac68752f5c97a02c8cd217f4b908","0x000000000000000000000000fef608d14c104ecc10e610cff81759378338292e"]}]}
```

```text
[{"address":"0x0000000071727de22e5e9d8baf0edac6f37da032","blockHash":"0xc1b48c88b81da50dd99bfa0f300ad055e78154a012d56b04397e77736286e8b2","blockNumber":"0x19654b1","blockTimestamp":"0x6b20036d","data":"0x0000000000000000000000004e1dcf7ad4e460cfd30791ccc4f9c8a4f820ec670000000000000000000000000000000000000000000000000000000000000000","logIndex":"0x4","removed":false,"topics":["0xd51a9c61267aa6196961883ecf5ff2da6619c37dac0fa92122513fb32c032d2d","0x78d5cc92090fbee90ed28391ff938abcdb1bac68752f5c97a02c8cd217f4b908","0x000000000000000000000000fef608d14c104ecc10e610cff81759378338292e"],"transactionHash":"0xeef3b7531a87eee2c6685a409e191759a2ed26269e0ab22f81b41f0dddaa1a2f","transactionIndex":"0x0"},{"address":"0x0000000071727de22e5e9d8baf0edac6f37da032","blockHash":"0xc1b48c88b81da50dd99bfa0f300ad055e78154a012d56b04397e77736286e8b2","blockNumber":"0x19654b1","blockTimestamp":"0x6b20036d","data":"0x00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000001000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000861b3","logIndex":"0x8","removed":false,"topics":["0x49628fd1471006c1482da88028e9ce4dbb080b815c9b0344d39e5a8e6ec1419f","0x78d5cc92090fbee90ed28391ff938abcdb1bac68752f5c97a02c8cd217f4b908","0x000000000000000000000000fef608d14c104ecc10e610cff81759378338292e","0x0000000000000000000000000000000000000000000000000000000000000000"],"transactionHash":"0xeef3b7531a87eee2c6685a409e191759a2ed26269e0ab22f81b41f0dddaa1a2f","transactionIndex":"0x0"}]
```

`AccountDeployed`（工厂 SafeProxyFactory，无 paymaster）和 `success` = 1 的 `UserOperationEvent`（`actualGasCost` 为 0：带内付费时两项 fee 都是 0），在同一笔交易 `0xeef3b7531a87eee2c6685a409e191759a2ed26269e0ab22f81b41f0dddaa1a2f` 中：这就是记录保存的哈希。在链上读到这些，并通过同一个 RPC 读到账户在以太坊上的代码——其 keccak256 是 SafeProxy 的 `0xd7d408eb…fb4c`——“已保存”就以 A.13.9 的第三种依据成立，智能体告诉 Alice：账户已保存到以太坊（交易 `0xeef3b753…`），可以恢复。

**5. 在 Base 上发送 25 USDC。** 账户现在在以太坊上有代码，在 Base（链 8453）上没有。在以太坊上读取：`getOwners()` 返回

```text
0x0000000000000000000000000000000000000000000000000000000000000020000000000000000000000000000000000000000000000000000000000000000100000000000000000000000094a4f6affbd8975951142c3999aeab7ecee555c2
```

（只有共享 Signer），共享 Signer 的 `getConfiguration(account)` 返回

```text
0x034f7afe1e9f9f2b3bfe7fcb9dae494e9d419591b5617e8402402ba405b0f7520a0db6a91e3335ef2eed3b7784d720960ddbe63f6307f1c8a8bbe7e46906254e0000000000000000000000000000000000000000000000000000000000000100
```

——x、y 和 `0x100`：这把钥匙推导出 `0xFEF608d14C104eCC10E610cFF81759378338292E`。所以这笔操作带同样的 initCode；它在 Base 上的 nonce 为 0。调用：USDC 上的 `transfer(0x2222…2222, 25000000)`，然后是以 USDC 支付的手续费。估算（草稿的占位子交易为 USDC 上的 `transfer(账户, 1)`）、`standard` 档 gas 价格，以及报价中的两行：

```text
{"callGasLimit":"0xc350","paymasterPostOpGasLimit":"0x0","paymasterVerificationGasLimit":"0x0","preVerificationGas":"0x1b2d3","verificationGasLimit":"0x97014"}
```

```text
{"maxFeePerGas":"0x8484bf","maxPriorityFeePerGas":"0x11edd8","networkFeePerGas":"0x6ebebc","relayerFeePerGas":"0x15c603"}
```

```text
[{"asset":"native","decimals":18,"feeToken":null,"minimumAmount":"0x64513527a11","recipient":"0x3e59292e18417f814112f731e7163534c6d2fe3c","symbol":"ETH","usdPrice":"1450.59000000"},{"asset":"erc20","decimals":6,"feeToken":"0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913","minimumAmount":"0x2710","recipient":"0x3e59292e18417f814112f731e7163534c6d2fe3c","symbol":"USDC","usdPrice":"1"}]
```

自己读到的 gas 价格 `0x5b8d80`。没有 `settlementGas`：调用限额保持在 100,000，验证限额保持在 2,000,000：`{"callGasLimit":"100000","preVerificationGas":"111315","verificationGasLimit":"2000000"}`。手续费：`no settlementGas: 3 × (2000000 + 100000 + 111315) × max(6000000, 7257788) = 48147766413660 wei; in USDC at 1450.59 USD/ETH, rounded up, at least 10000: 69843`——即 0.069843 USDC。批处理：

```text
[{"data":"0xa9059cbb000000000000000000000000222222222222222222222222222222222222222200000000000000000000000000000000000000000000000000000000017d7840","operation":0,"to":"0x833589fcd6edb6e08f4c7c32d4f71b54bda02913","value":"0"},{"data":"0xa9059cbb0000000000000000000000003e59292e18417f814112f731e7163534c6d2fe3c00000000000000000000000000000000000000000000000000000000000110d3","operation":0,"to":"0x833589fcd6edb6e08f4c7c32d4f71b54bda02913","value":"0"}]
```

SafeOp 哈希 `0xec046fd9dda9622b0aba0ff9bcbb70d8a7a79ddc50232a0771c99599c74c5e28`（指纹 `0xec046fd9`）。请求：

```text
{"claims":{"requester":"Example agent"},"id":"0xb7a993a5a9b910efeeec26f6acb82e50","method":"get","params":{"challenge":{"domain":{"chainId":8453,"verifyingContract":"0x75cf11467937ce3f2f357ce24ffc3dbf8fd5c226"},"message":{"callData":"0x7bb3742800000000000000000000000038869bf66a61cf6bdb996a6ae40d5853fd43b52600000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000080000000000000000000000000000000000000000000000000000000000000000100000000000000000000000000000000000000000000000000000000000001848d80ff0a0000000000000000000000000000000000000000000000000000000000000020000000000000000000000000000000000000000000000000000000000000013200833589fcd6edb6e08f4c7c32d4f71b54bda0291300000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000044a9059cbb000000000000000000000000222222222222222222222222222222222222222200000000000000000000000000000000000000000000000000000000017d784000833589fcd6edb6e08f4c7c32d4f71b54bda0291300000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000044a9059cbb0000000000000000000000003e59292e18417f814112f731e7163534c6d2fe3c00000000000000000000000000000000000000000000000000000000000110d3000000000000000000000000000000000000000000000000000000000000000000000000000000000000","callGasLimit":"100000","entryPoint":"0x0000000071727de22e5e9d8baf0edac6f37da032","initCode":"0x4e1dcf7ad4e460cfd30791ccc4f9c8a4f820ec671688f0b900000000000000000000000029fcb43b46531bca003ddc8fcb67ffe91900c7620000000000000000000000000000000000000000000000000000000000000060e35dc238789481f8c1aff11429d51295a9330f4281f8d941e717bb2d9df516830000000000000000000000000000000000000000000000000000000000000344b63e800d0000000000000000000000000000000000000000000000000000000000000100000000000000000000000000000000000000000000000000000000000000000100000000000000000000000038869bf66a61cf6bdb996a6ae40d5853fd43b526000000000000000000000000000000000000000000000000000000000000014000000000000000000000000075cf11467937ce3f2f357ce24ffc3dbf8fd5c226000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000100000000000000000000000094a4f6affbd8975951142c3999aeab7ecee555c200000000000000000000000000000000000000000000000000000000000001c48d80ff0a00000000000000000000000000000000000000000000000000000000000000200000000000000000000000000000000000000000000000000000000000000172012dd68b007b46fbe91b9a7c3eda5a7a1063cb5b47000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000648d0dc49f0000000000000000000000000000000000000000000000000000000000000020000000000000000000000000000000000000000000000000000000000000000100000000000000000000000075cf11467937ce3f2f357ce24ffc3dbf8fd5c2260194a4f6affbd8975951142c3999aeab7ecee555c2000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000640dd9692f034f7afe1e9f9f2b3bfe7fcb9dae494e9d419591b5617e8402402ba405b0f7520a0db6a91e3335ef2eed3b7784d720960ddbe63f6307f1c8a8bbe7e46906254e000000000000000000000000000000000000000000000000000000000000010000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000","maxFeePerGas":"0","maxPriorityFeePerGas":"0","nonce":"0","paymasterAndData":"0x","preVerificationGas":"111315","safe":"0xfef608d14c104ecc10e610cff81759378338292e","validAfter":"0","validUntil":"4102444800","verificationGasLimit":"2000000"},"op":"eip712","primaryType":"SafeOp","types":{"SafeOp":[{"name":"safe","type":"address"},{"name":"nonce","type":"uint256"},{"name":"initCode","type":"bytes"},{"name":"callData","type":"bytes"},{"name":"verificationGasLimit","type":"uint128"},{"name":"callGasLimit","type":"uint128"},{"name":"preVerificationGas","type":"uint256"},{"name":"maxPriorityFeePerGas","type":"uint128"},{"name":"maxFeePerGas","type":"uint128"},{"name":"paymasterAndData","type":"bytes"},{"name":"validAfter","type":"uint48"},{"name":"validUntil","type":"uint48"},{"name":"entryPoint","type":"address"}]}},"credentials":[{"id":"0xd8f46c5821cad85dfdc49e44f71c3167"}],"expect":"0xec046fd9dda9622b0aba0ff9bcbb70d8a7a79ddc50232a0771c99599c74c5e28"},"rpId":"getvela.app","v":1}
```

`requestHash` `0x61feb8e9343dde3f1174ef884c01bc7331f09a3cd845579fc77afbf825db7742`。链接：

```text
https://signthis.getvela.app/b/624cc5a61d77c893e058363f7b51bd8f0b465396b88aa7fdbfcc82d8dd5e131f/sign.html#r=eyJjbGFpbXMiOnsicmVxdWVzdGVyIjoiRXhhbXBsZSBhZ2VudCJ9LCJpZCI6IjB4YjdhOTkzYTVhOWI5MTBlZmVlZWMyNmY2YWNiODJlNTAiLCJtZXRob2QiOiJnZXQiLCJwYXJhbXMiOnsiY2hhbGxlbmdlIjp7ImRvbWFpbiI6eyJjaGFpbklkIjo4NDUzLCJ2ZXJpZnlpbmdDb250cmFjdCI6IjB4NzVjZjExNDY3OTM3Y2UzZjJmMzU3Y2UyNGZmYzNkYmY4ZmQ1YzIyNiJ9LCJtZXNzYWdlIjp7ImNhbGxEYXRhIjoiMHg3YmIzNzQyODAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDM4ODY5YmY2NmE2MWNmNmJkYjk5NmE2YWU0MGQ1ODUzZmQ0M2I1MjYwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDA4MDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDEwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMTg0OGQ4MGZmMGEwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDIwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDEzMjAwODMzNTg5ZmNkNmVkYjZlMDhmNGM3YzMyZDRmNzFiNTRiZGEwMjkxMzAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDQ0YTkwNTljYmIwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMTdkNzg0MDAwODMzNTg5ZmNkNmVkYjZlMDhmNGM3YzMyZDRmNzFiNTRiZGEwMjkxMzAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDQ0YTkwNTljYmIwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAzZTU5MjkyZTE4NDE3ZjgxNDExMmY3MzFlNzE2MzUzNGM2ZDJmZTNjMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAxMTBkMzAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMCIsImNhbGxHYXNMaW1pdCI6IjEwMDAwMCIsImVudHJ5UG9pbnQiOiIweDAwMDAwMDAwNzE3MjdkZTIyZTVlOWQ4YmFmMGVkYWM2ZjM3ZGEwMzIiLCJpbml0Q29kZSI6IjB4NGUxZGNmN2FkNGU0NjBjZmQzMDc5MWNjYzRmOWM4YTRmODIwZWM2NzE2ODhmMGI5MDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMjlmY2I0M2I0NjUzMWJjYTAwM2RkYzhmY2I2N2ZmZTkxOTAwYzc2MjAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwNjBlMzVkYzIzODc4OTQ4MWY4YzFhZmYxMTQyOWQ1MTI5NWE5MzMwZjQyODFmOGQ5NDFlNzE3YmIyZDlkZjUxNjgzMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDM0NGI2M2U4MDBkMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDEwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDEwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAzODg2OWJmNjZhNjFjZjZiZGI5OTZhNmFlNDBkNTg1M2ZkNDNiNTI2MDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDE0MDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDc1Y2YxMTQ2NzkzN2NlM2YyZjM1N2NlMjRmZmMzZGJmOGZkNWMyMjYwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAxMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwOTRhNGY2YWZmYmQ4OTc1OTUxMTQyYzM5OTlhZWFiN2VjZWU1NTVjMjAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAxYzQ4ZDgwZmYwYTAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMjAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMTcyMDEyZGQ2OGIwMDdiNDZmYmU5MWI5YTdjM2VkYTVhN2ExMDYzY2I1YjQ3MDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwNjQ4ZDBkYzQ5ZjAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMjAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAxMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwNzVjZjExNDY3OTM3Y2UzZjJmMzU3Y2UyNGZmYzNkYmY4ZmQ1YzIyNjAxOTRhNGY2YWZmYmQ4OTc1OTUxMTQyYzM5OTlhZWFiN2VjZWU1NTVjMjAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDY0MGRkOTY5MmYwMzRmN2FmZTFlOWY5ZjJiM2JmZTdmY2I5ZGFlNDk0ZTlkNDE5NTkxYjU2MTdlODQwMjQwMmJhNDA1YjBmNzUyMGEwZGI2YTkxZTMzMzVlZjJlZWQzYjc3ODRkNzIwOTYwZGRiZTYzZjYzMDdmMWM4YThiYmU3ZTQ2OTA2MjU0ZTAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAxMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMCIsIm1heEZlZVBlckdhcyI6IjAiLCJtYXhQcmlvcml0eUZlZVBlckdhcyI6IjAiLCJub25jZSI6IjAiLCJwYXltYXN0ZXJBbmREYXRhIjoiMHgiLCJwcmVWZXJpZmljYXRpb25HYXMiOiIxMTEzMTUiLCJzYWZlIjoiMHhmZWY2MDhkMTRjMTA0ZWNjMTBlNjEwY2ZmODE3NTkzNzgzMzgyOTJlIiwidmFsaWRBZnRlciI6IjAiLCJ2YWxpZFVudGlsIjoiNDEwMjQ0NDgwMCIsInZlcmlmaWNhdGlvbkdhc0xpbWl0IjoiMjAwMDAwMCJ9LCJvcCI6ImVpcDcxMiIsInByaW1hcnlUeXBlIjoiU2FmZU9wIiwidHlwZXMiOnsiU2FmZU9wIjpbeyJuYW1lIjoic2FmZSIsInR5cGUiOiJhZGRyZXNzIn0seyJuYW1lIjoibm9uY2UiLCJ0eXBlIjoidWludDI1NiJ9LHsibmFtZSI6ImluaXRDb2RlIiwidHlwZSI6ImJ5dGVzIn0seyJuYW1lIjoiY2FsbERhdGEiLCJ0eXBlIjoiYnl0ZXMifSx7Im5hbWUiOiJ2ZXJpZmljYXRpb25HYXNMaW1pdCIsInR5cGUiOiJ1aW50MTI4In0seyJuYW1lIjoiY2FsbEdhc0xpbWl0IiwidHlwZSI6InVpbnQxMjgifSx7Im5hbWUiOiJwcmVWZXJpZmljYXRpb25HYXMiLCJ0eXBlIjoidWludDI1NiJ9LHsibmFtZSI6Im1heFByaW9yaXR5RmVlUGVyR2FzIiwidHlwZSI6InVpbnQxMjgifSx7Im5hbWUiOiJtYXhGZWVQZXJHYXMiLCJ0eXBlIjoidWludDEyOCJ9LHsibmFtZSI6InBheW1hc3RlckFuZERhdGEiLCJ0eXBlIjoiYnl0ZXMifSx7Im5hbWUiOiJ2YWxpZEFmdGVyIiwidHlwZSI6InVpbnQ0OCJ9LHsibmFtZSI6InZhbGlkVW50aWwiLCJ0eXBlIjoidWludDQ4In0seyJuYW1lIjoiZW50cnlQb2ludCIsInR5cGUiOiJhZGRyZXNzIn1dfX0sImNyZWRlbnRpYWxzIjpbeyJpZCI6IjB4ZDhmNDZjNTgyMWNhZDg1ZGZkYzQ5ZTQ0ZjcxYzMxNjcifV0sImV4cGVjdCI6IjB4ZWMwNDZmZDlkZGE5NjIyYjBhYmEwZmY5YmNiYjcwZDhhN2E3OWRkYzUwMjMyYTA3NzFjOTk1OTljNzRjNWUyOCJ9LCJycElkIjoiZ2V0dmVsYS5hcHAiLCJ2IjoxfQ
```

页面显示“Create an account”（这是该账户在 Base 上的第一笔操作），“Send tokens 25 USDC”转给 `0x2222…2222`，“Send tokens 0.069843 USDC”转给 relay 的收款地址，Base (8453)，以及指纹。答复：

```text
{"v":1,"id":"0xb7a993a5a9b910efeeec26f6acb82e50","requestHash":"0x61feb8e9343dde3f1174ef884c01bc7331f09a3cd845579fc77afbf825db7742","signer":{"version":"0x624cc5a61d77c893e058363f7b51bd8f0b465396b88aa7fdbfcc82d8dd5e131f","rpId":"getvela.app"},"result":{"challenge":"0xec046fd9dda9622b0aba0ff9bcbb70d8a7a79ddc50232a0771c99599c74c5e28","assertion":{"credentialId":"0xd8f46c5821cad85dfdc49e44f71c3167","authenticatorData":"0xa69533717b230610f14ea657c0bd8231dd6fc7b7108f1215a874fbb1d14df3490500000002","clientDataJSON":"0x7b2274797065223a22776562617574686e2e676574222c226368616c6c656e6765223a2237415276326432705969734b75675f35764c7477324b656e6e64785149796f4863636d566d63644d586967222c226f726967696e223a2268747470733a2f2f7369676e746869732e67657476656c612e617070222c2263726f73734f726967696e223a66616c73657d","signature":"0x3045022100bd07b1ebe948dc28fc929a4b3bdd07ec7492930989850acdd0f6dff01e7820a002205d21b1841799599bb95a7c5f39712577e8b152bdb5f58d797c9ca0d59e6f50e6","userHandle":"0x416c6963650033663163366239652d326434612d346338622d396137652d356236633764386539663031","attachment":"platform"}}}
```

`userOp.signature`：

```text
0x0000000000000000f486570000000000000000000000000094a4f6affbd8975951142c3999aeab7ecee555c20000000000000000000000000000000000000000000000000000000000000041000000000000000000000000000000000000000000000000000000000000000140000000000000000000000000000000000000000000000000000000000000008000000000000000000000000000000000000000000000000000000000000000e0bd07b1ebe948dc28fc929a4b3bdd07ec7492930989850acdd0f6dff01e7820a05d21b1841799599bb95a7c5f39712577e8b152bdb5f58d797c9ca0d59e6f50e60000000000000000000000000000000000000000000000000000000000000025a69533717b230610f14ea657c0bd8231dd6fc7b7108f1215a874fbb1d14df3490500000002000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000003b226f726967696e223a2268747470733a2f2f7369676e746869732e67657476656c612e617070222c2263726f73734f726967696e223a66616c73650000000000
```

提交，`POST https://vela-relay-cf.getvela.app/8453`：

```text
{"id":2,"jsonrpc":"2.0","method":"eth_sendUserOperation","params":[{"callData":"0x7bb3742800000000000000000000000038869bf66a61cf6bdb996a6ae40d5853fd43b52600000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000080000000000000000000000000000000000000000000000000000000000000000100000000000000000000000000000000000000000000000000000000000001848d80ff0a0000000000000000000000000000000000000000000000000000000000000020000000000000000000000000000000000000000000000000000000000000013200833589fcd6edb6e08f4c7c32d4f71b54bda0291300000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000044a9059cbb000000000000000000000000222222222222222222222222222222222222222200000000000000000000000000000000000000000000000000000000017d784000833589fcd6edb6e08f4c7c32d4f71b54bda0291300000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000044a9059cbb0000000000000000000000003e59292e18417f814112f731e7163534c6d2fe3c00000000000000000000000000000000000000000000000000000000000110d3000000000000000000000000000000000000000000000000000000000000000000000000000000000000","callGasLimit":"0x186a0","factory":"0x4e1dcf7ad4e460cfd30791ccc4f9c8a4f820ec67","factoryData":"0x1688f0b900000000000000000000000029fcb43b46531bca003ddc8fcb67ffe91900c7620000000000000000000000000000000000000000000000000000000000000060e35dc238789481f8c1aff11429d51295a9330f4281f8d941e717bb2d9df516830000000000000000000000000000000000000000000000000000000000000344b63e800d0000000000000000000000000000000000000000000000000000000000000100000000000000000000000000000000000000000000000000000000000000000100000000000000000000000038869bf66a61cf6bdb996a6ae40d5853fd43b526000000000000000000000000000000000000000000000000000000000000014000000000000000000000000075cf11467937ce3f2f357ce24ffc3dbf8fd5c226000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000100000000000000000000000094a4f6affbd8975951142c3999aeab7ecee555c200000000000000000000000000000000000000000000000000000000000001c48d80ff0a00000000000000000000000000000000000000000000000000000000000000200000000000000000000000000000000000000000000000000000000000000172012dd68b007b46fbe91b9a7c3eda5a7a1063cb5b47000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000648d0dc49f0000000000000000000000000000000000000000000000000000000000000020000000000000000000000000000000000000000000000000000000000000000100000000000000000000000075cf11467937ce3f2f357ce24ffc3dbf8fd5c2260194a4f6affbd8975951142c3999aeab7ecee555c2000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000640dd9692f034f7afe1e9f9f2b3bfe7fcb9dae494e9d419591b5617e8402402ba405b0f7520a0db6a91e3335ef2eed3b7784d720960ddbe63f6307f1c8a8bbe7e46906254e000000000000000000000000000000000000000000000000000000000000010000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000","maxFeePerGas":"0x0","maxPriorityFeePerGas":"0x0","nonce":"0x0","preVerificationGas":"0x1b2d3","sender":"0xfef608d14c104ecc10e610cff81759378338292e","signature":"0x0000000000000000f486570000000000000000000000000094a4f6affbd8975951142c3999aeab7ecee555c20000000000000000000000000000000000000000000000000000000000000041000000000000000000000000000000000000000000000000000000000000000140000000000000000000000000000000000000000000000000000000000000008000000000000000000000000000000000000000000000000000000000000000e0bd07b1ebe948dc28fc929a4b3bdd07ec7492930989850acdd0f6dff01e7820a05d21b1841799599bb95a7c5f39712577e8b152bdb5f58d797c9ca0d59e6f50e60000000000000000000000000000000000000000000000000000000000000025a69533717b230610f14ea657c0bd8231dd6fc7b7108f1215a874fbb1d14df3490500000002000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000003b226f726967696e223a2268747470733a2f2f7369676e746869732e67657476656c612e617070222c2263726f73734f726967696e223a66616c73650000000000","verificationGasLimit":"0x1e8480"},"0x0000000071727De22E5E9d8BAf0edAc6f37da032","standard"]}
```

userOpHash 为 `0x0b067b8694725e27050512913031dc5e58b20f61f1c14883b349e240db240b22`，用

```text
{"id":3,"jsonrpc":"2.0","method":"eth_getUserOperationReceipt","params":["0x0b067b8694725e27050512913031dc5e58b20f61f1c14883b349e240db240b22"]}
```

跟踪，并在 Base 上读到其 `UserOperationEvent` 确认之后，智能体才告诉 Alice 25 USDC 已发出。报价的行是原生币和 USDC，所以这就是智能体在 Base 上能让她选择的两种付费资产。

**6. 一条消息。** Alice 请求签名一条消息“Hello from Alice”。没有指明任何链，所以用以太坊（1），账户现在在那里有代码。`originalHash` = 该文本的 EIP-191 哈希 = `0xcefa11f54aa77bab0838e3c58d7d76bfc4c8a6d546c22c392f842970f0731f77`；SafeMessage 哈希（域 `{chainId: 1, verifyingContract: 0xFEF608d14C104eCC10E610cFF81759378338292E}`）为 `0xbaa0bb0317a3663bc4fc2e6d340d29449a9a4871e30255c84ce20e1ed660c8fd`（指纹 `0xbaa0bb03`，`eip712` 类 challenge）。请求：

```text
{"claims":{"requester":"Example agent"},"id":"0x07d90f1286f88ec576c9b61deda3dbdd","method":"get","params":{"challenge":{"domain":{"chainId":1,"verifyingContract":"0xfef608d14c104ecc10e610cff81759378338292e"},"message":{"message":{"items":[{"type":"bytes32","value":{"message":"0x48656c6c6f2066726f6d20416c696365","op":"eip191"}}],"op":"abi"}},"op":"eip712","primaryType":"SafeMessage","types":{"SafeMessage":[{"name":"message","type":"bytes"}]}},"credentials":[{"id":"0xd8f46c5821cad85dfdc49e44f71c3167"}],"expect":"0xbaa0bb0317a3663bc4fc2e6d340d29449a9a4871e30255c84ce20e1ed660c8fd"},"rpId":"getvela.app","v":1}
```

`requestHash` `0x788e72469e9182b78ffdb53c4e77c7b1a49f7748238471803b7c11394cdd17ea`。链接：

```text
https://signthis.getvela.app/b/624cc5a61d77c893e058363f7b51bd8f0b465396b88aa7fdbfcc82d8dd5e131f/sign.html#r=eyJjbGFpbXMiOnsicmVxdWVzdGVyIjoiRXhhbXBsZSBhZ2VudCJ9LCJpZCI6IjB4MDdkOTBmMTI4NmY4OGVjNTc2YzliNjFkZWRhM2RiZGQiLCJtZXRob2QiOiJnZXQiLCJwYXJhbXMiOnsiY2hhbGxlbmdlIjp7ImRvbWFpbiI6eyJjaGFpbklkIjoxLCJ2ZXJpZnlpbmdDb250cmFjdCI6IjB4ZmVmNjA4ZDE0YzEwNGVjYzEwZTYxMGNmZjgxNzU5Mzc4MzM4MjkyZSJ9LCJtZXNzYWdlIjp7Im1lc3NhZ2UiOnsiaXRlbXMiOlt7InR5cGUiOiJieXRlczMyIiwidmFsdWUiOnsibWVzc2FnZSI6IjB4NDg2NTZjNmM2ZjIwNjY3MjZmNmQyMDQxNmM2OTYzNjUiLCJvcCI6ImVpcDE5MSJ9fV0sIm9wIjoiYWJpIn19LCJvcCI6ImVpcDcxMiIsInByaW1hcnlUeXBlIjoiU2FmZU1lc3NhZ2UiLCJ0eXBlcyI6eyJTYWZlTWVzc2FnZSI6W3sibmFtZSI6Im1lc3NhZ2UiLCJ0eXBlIjoiYnl0ZXMifV19fSwiY3JlZGVudGlhbHMiOlt7ImlkIjoiMHhkOGY0NmM1ODIxY2FkODVkZmRjNDllNDRmNzFjMzE2NyJ9XSwiZXhwZWN0IjoiMHhiYWEwYmIwMzE3YTM2NjNiYzRmYzJlNmQzNDBkMjk0NDlhOWE0ODcxZTMwMjU1Yzg0Y2UyMGUxZWQ2NjBjOGZkIn0sInJwSWQiOiJnZXR2ZWxhLmFwcCIsInYiOjF9
```

页面显示文本“Hello from Alice”、账户和 Ethereum (1)，以及指纹。答复：

```text
{"v":1,"id":"0x07d90f1286f88ec576c9b61deda3dbdd","requestHash":"0x788e72469e9182b78ffdb53c4e77c7b1a49f7748238471803b7c11394cdd17ea","signer":{"version":"0x624cc5a61d77c893e058363f7b51bd8f0b465396b88aa7fdbfcc82d8dd5e131f","rpId":"getvela.app"},"result":{"challenge":"0xbaa0bb0317a3663bc4fc2e6d340d29449a9a4871e30255c84ce20e1ed660c8fd","assertion":{"credentialId":"0xd8f46c5821cad85dfdc49e44f71c3167","authenticatorData":"0xa69533717b230610f14ea657c0bd8231dd6fc7b7108f1215a874fbb1d14df3490500000003","clientDataJSON":"0x7b2274797065223a22776562617574686e2e676574222c226368616c6c656e6765223a22757143374178656a5a6a76455f4335744e413070524a71615348486a416c5849544f494f48745a67795030222c226f726967696e223a2268747470733a2f2f7369676e746869732e67657476656c612e617070222c2263726f73734f726967696e223a66616c73657d","signature":"0x3044022045f9fd2e447a127072360bb9aeceee9e1bf0f29d25af43f90b6b9434b0dffc5c022011e2ea41b83146abfb156820075c0cc446c1318298dec43447a1a525b6cb50e8","userHandle":"0x416c6963650033663163366239652d326434612d346338622d396137652d356236633764386539663031","attachment":"platform"}}}
```

检查全部通过。不加有效期前缀编码后的 EIP-1271 签名（`clientDataFields` `"origin":"https://signthis.getvela.app","crossOrigin":false`，verifier 为 SafeWebAuthnSharedSigner）为

```text
0x00000000000000000000000094a4f6affbd8975951142c3999aeab7ecee555c20000000000000000000000000000000000000000000000000000000000000041000000000000000000000000000000000000000000000000000000000000000140000000000000000000000000000000000000000000000000000000000000008000000000000000000000000000000000000000000000000000000000000000e045f9fd2e447a127072360bb9aeceee9e1bf0f29d25af43f90b6b9434b0dffc5c11e2ea41b83146abfb156820075c0cc446c1318298dec43447a1a525b6cb50e80000000000000000000000000000000000000000000000000000000000000025a69533717b230610f14ea657c0bd8231dd6fc7b7108f1215a874fbb1d14df3490500000003000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000003b226f726967696e223a2268747470733a2f2f7369676e746869732e67657476656c612e617070222c2263726f73734f726967696e223a66616c73650000000000
```

账户在以太坊上有代码，所以给出的就是这个签名。链上核验：以如下数据对账户 `eth_call`

```text
0x1626ba7ecefa11f54aa77bab0838e3c58d7d76bfc4c8a6d546c22c392f842970f0731f77000000000000000000000000000000000000000000000000000000000000004000000000000000000000000000000000000000000000000000000000000001a100000000000000000000000094a4f6affbd8975951142c3999aeab7ecee555c20000000000000000000000000000000000000000000000000000000000000041000000000000000000000000000000000000000000000000000000000000000140000000000000000000000000000000000000000000000000000000000000008000000000000000000000000000000000000000000000000000000000000000e045f9fd2e447a127072360bb9aeceee9e1bf0f29d25af43f90b6b9434b0dffc5c11e2ea41b83146abfb156820075c0cc446c1318298dec43447a1a525b6cb50e80000000000000000000000000000000000000000000000000000000000000025a69533717b230610f14ea657c0bd8231dd6fc7b7108f1215a874fbb1d14df3490500000003000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000003b226f726967696e223a2268747470733a2f2f7369676e746869732e67657476656c612e617070222c2263726f73734f726967696e223a66616c7365000000000000000000000000000000000000000000000000000000000000000000000000
```

（`isValidSignature(originalHash, signature)`），返回 `0x1626ba7e00000000000000000000000000000000000000000000000000000000`。账户没有代码的地方——保存之前的以太坊，或尚未部署的网络（用该网络自己的 SafeMessage 哈希）——签名装进 ERC-6492 的封装给出；对这个签名而言：

```text
0x0000000000000000000000004e1dcf7ad4e460cfd30791ccc4f9c8a4f820ec670000000000000000000000000000000000000000000000000000000000000060000000000000000000000000000000000000000000000000000000000000048000000000000000000000000000000000000000000000000000000000000003e41688f0b900000000000000000000000029fcb43b46531bca003ddc8fcb67ffe91900c7620000000000000000000000000000000000000000000000000000000000000060e35dc238789481f8c1aff11429d51295a9330f4281f8d941e717bb2d9df516830000000000000000000000000000000000000000000000000000000000000344b63e800d0000000000000000000000000000000000000000000000000000000000000100000000000000000000000000000000000000000000000000000000000000000100000000000000000000000038869bf66a61cf6bdb996a6ae40d5853fd43b526000000000000000000000000000000000000000000000000000000000000014000000000000000000000000075cf11467937ce3f2f357ce24ffc3dbf8fd5c226000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000100000000000000000000000094a4f6affbd8975951142c3999aeab7ecee555c200000000000000000000000000000000000000000000000000000000000001c48d80ff0a00000000000000000000000000000000000000000000000000000000000000200000000000000000000000000000000000000000000000000000000000000172012dd68b007b46fbe91b9a7c3eda5a7a1063cb5b47000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000648d0dc49f0000000000000000000000000000000000000000000000000000000000000020000000000000000000000000000000000000000000000000000000000000000100000000000000000000000075cf11467937ce3f2f357ce24ffc3dbf8fd5c2260194a4f6affbd8975951142c3999aeab7ecee555c2000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000640dd9692f034f7afe1e9f9f2b3bfe7fcb9dae494e9d419591b5617e8402402ba405b0f7520a0db6a91e3335ef2eed3b7784d720960ddbe63f6307f1c8a8bbe7e46906254e0000000000000000000000000000000000000000000000000000000000000100000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000001a100000000000000000000000094a4f6affbd8975951142c3999aeab7ecee555c20000000000000000000000000000000000000000000000000000000000000041000000000000000000000000000000000000000000000000000000000000000140000000000000000000000000000000000000000000000000000000000000008000000000000000000000000000000000000000000000000000000000000000e045f9fd2e447a127072360bb9aeceee9e1bf0f29d25af43f90b6b9434b0dffc5c11e2ea41b83146abfb156820075c0cc446c1318298dec43447a1a525b6cb50e80000000000000000000000000000000000000000000000000000000000000025a69533717b230610f14ea657c0bd8231dd6fc7b7108f1215a874fbb1d14df3490500000003000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000003b226f726967696e223a2268747470733a2f2f7369676e746869732e67657476656c612e617070222c2263726f73734f726967696e223a66616c73650000000000000000000000000000000000000000000000000000000000000000000000006492649264926492649264926492649264926492649264926492649264926492
```

**账户记录**（`walkthrough.record`）。重启之后，智能体据此重新推导地址，并用以太坊上的 `eth_getCode` 重新确认“已保存”（其 keccak256 必须为 `0xd7d408ebcd99b2b70be43e20253d6d92a8ea8fab29bd3be7f55b10032331fb4c`）：

```text
{"address":"0xFEF608d14C104eCC10E610cFF81759378338292E","checkSaved":{"chainId":1,"codeKeccak256":"0xd7d408ebcd99b2b70be43e20253d6d92a8ea8fab29bd3be7f55b10032331fb4c","method":"eth_getCode","params":["0xFEF608d14C104eCC10E610cFF81759378338292E","latest"]},"keys":[{"credentialId":"0xd8f46c5821cad85dfdc49e44f71c3167","key0":true,"name":"Alice","publicKey":"0x04034f7afe1e9f9f2b3bfe7fcb9dae494e9d419591b5617e8402402ba405b0f7520a0db6a91e3335ef2eed3b7784d720960ddbe63f6307f1c8a8bbe7e46906254e"}],"rpId":"getvela.app","saltNonce":"0xe35dc238789481f8c1aff11429d51295a9330f4281f8d941e717bb2d9df51683","savedOnEthereum":{"transactionHash":"0xeef3b7531a87eee2c6685a409e191759a2ed26269e0ab22f81b41f0dddaa1a2f","userOpHash":"0x78d5cc92090fbee90ed28391ff938abcdb1bac68752f5c97a02c8cd217f4b908"},"signThisEndpoint":"https://signthis.getvela.app","signThisEndpoints":["https://signthis.getvela.app"]}
```

_不属于本规范：_ Vela 用自己的测试环境 `scripts/spec/agent-acceptance` 测试这份流程（以太坊和 Base 的分叉、一个本地 relay、三个 origin 上的 SignThis、一位用虚拟 passkey 签名的用户）。它的自检会原样执行本示例的两笔操作，凭事件找到部署交易，并在链上用账户核验消息签名。智能体不需要它的任何东西。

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
