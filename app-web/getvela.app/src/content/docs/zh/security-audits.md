---
title: 审计与已知问题
description: 'Vela 依赖的每一个合约、谁审计了哪个版本、被审计的版本是否就是部署的版本、我们正在关注的未解决问题，以及哪些根本没有审计过。'
source: fb837976fa96
---

“已审计”是针对特定版本的特定代码的说法，所以本页引用了审计报告、提交和已部署的地址——同时也列出了哪些**没有**审计，这一点同样重要。

最后核实于 2026 年 11 月 8 日，基于提交 `eebc246f4` 和 v0.9.8 版本；那个分支带有的多签功能在发布前已被移除（spec 111，2026 年 12 月），只有它用到的合约也随之移除。下面每个审计日期和发现都对照所引报告核实过。如果你发现错误，告诉我们，我们会修正。报告漏洞请见[安全政策](https://github.com/mondaylabsltd/vela-wallet/blob/main/SECURITY.md)。“Vela 自身防护的不足”一节和安全公告表于 2026 年 11 月 12 日基于提交 `dff291256` 重新核查。威胁模型为每条论断引用了代码和测试，并列出所有已知的不足，见 [SECURITY-MODEL.md](https://github.com/mondaylabsltd/vela-wallet/blob/main/docs/SECURITY-MODEL.md)。

## 资金路径

每一个能接触到你资金的合约，都是第三方代码的标准部署，并有公开的审查报告。

### Safe v1.4.1——账户本身

你的钱包是一个 [Safe](https://github.com/safe-fndn/safe-smart-account/tree/v1.4.1) 代理合约，使用 SafeL2 单例和 SafeProxyFactory。批量交易通过 MultiSend 执行。

[Ackee Blockchain 审计了 Safe v1.4.0](https://github.com/safe-global/safe-smart-account/blob/main/docs/audit_1_4_0.md)（最终报告 2023 年 3 月 16 日，修复复查 3 月 28 日）：11 项发现，没有严重或高危；两项中危发现被确认但未作修改。审计范围是 SafeL2、SafeProxyFactory、CompatibilityFallbackHandler、MultiSendCallOnly 和 SignMessageLib。v1.4.1 与 v1.4.0 在功能上只有一行不同，是模块设置中的一个 ERC-4337 兼容性修复（[PR #572](https://github.com/safe-global/safe-smart-account/pull/572)）；Safe 咨询了 Ackee，结论是无需重新审计。MultiSend 自 v1.3.0 以来逻辑未变，[G0 Group 审计过](https://github.com/safe-global/safe-smart-account/tree/main/docs)该版本。所有地址都与 [safe-deployments](https://github.com/safe-global/safe-deployments) 一致。核心合约在 [Safe Foundation 漏洞赏金](https://docs.safefoundation.org/security/bug-bounty)范围内，最高一档奖励可达 1,000,000 美元。

2025 年的 Bybit 事件不是合约层面的问题：攻击者篡改了 Safe 网页界面所加载的 JavaScript，Safe 的[取证声明](https://safefoundation.org/blog/safe-ecosystem-foundation-statement)确认合约没有漏洞。[我们关于此事的页面](/zh/docs/bybit-attack)解释了为什么同一类攻击关系到每一个钱包界面，包括我们的。

### Safe4337Module v0.3.0——ERC-4337 适配器

部署在 `0x75cf11467937ce3F2f357CE24ffc3DBF8fD5c226`（Sourcify 完全匹配），同时被设为你的 Safe 的 fallback handler。经过三次审查——[报告在此](https://github.com/safe-global/safe-modules/blob/main/modules/4337/docs/v0.3.0/audit.md)：

- **Ackee Blockchain**，最终报告 2024 年 3 月：一项警告（使用了编译器优化器）已确认，没有更高级别的未解决问题。
- **Certora**，2026 年 8 月 6–11 日审查了 v0.3.0 的发布提交（`5931a27`，修复复查 `f877239`），范围限定为 Safe v1.4.1 及更高版本配合 EntryPoint v0.7：一项**中危**发现，已确认但在 v0.3.0 中**未修复**，即*授权变更不会使同一 bundle 中已经验证过的后续 UserOperation 失效*；见下文“已知问题”。另有三项信息级发现，其中一项已修复：README 中一个把 `validAfter` 和 `validUntil` 写反了的示例。
- **Nethermind**，报告日期 2026 年 8 月 7 日，审查同一提交：没有发现问题。报告称其覆盖的是该模块配合 Safe **v1.3.0** 的使用。Vela 在 Safe v1.4.1 上运行它，这正是 Certora 审查所覆盖的配置。

这两次审查虽然是近期的，但代码并不新：它们审查的是 2024 年 3 月发布、未作改动的 v0.3.0。在钱包部署时启用该模块的 SafeModuleSetup v0.3.0（`0x2dd6…5b47`）在两次审查的范围内。

该模块历史上有一个公开披露的问题：v0.1.0 没有对 `initCode` 和 `paymasterAndData` 签名，存在 gas 消耗攻击的可能，[已在 v0.2.0 修复](https://safefoundation.org/blog/strengthening-security-addressing-the-incident-of-the-canonical-4337-module)；Safe 表示 v0.1.0 没有在测试网以外使用过。Vela 使用 v0.3.0，配合 EntryPoint v0.7 和 Safe 1.4.1，正是该模块发布说明中描述的配置。

### Safe 通行密钥模块 v0.2.1——签名合约

你的第一把钥匙由位于 `0x94a4F6affBd8975951142c3999aEAB7ecee555c2` 的 **SafeWebAuthnSharedSigner** 验证。“Shared”（共享）指的是合约部署是共享的，就像 Safe 单例一样；你的钥匙并不共享。每个 Safe 都在自己的存储里保存自己的 P-256 公钥。

每把额外的钥匙都有自己的签名合约，由位于 `0x1d31F259eE307358a26dFb23EB365939E8641195` 的 **SafeWebAuthnSignerFactory** 创建，是指向位于 `0x4E27b51350e6c2083EE19011120F50DAfEc5CA50` 的 **SafeWebAuthnSigner 单例**的代理合约。

覆盖这些合约 v0.2.1 版本的审查（[报告](https://github.com/safe-global/safe-modules/blob/main/modules/passkey/docs/v0.2.1/audit.md)）：

- 一次 [Hats Finance 审计竞赛](https://github.com/safe-global/safe-modules/blob/main/modules/passkey/docs/v0.2.1/audit-competition-report-hats.md)（2024 年 6–7 月）：没有高危或中危发现；三项低危，全部修复。
- **Certora** 对发布提交的审查：没有新发现。（更早的 v0.2.0 审计提到共享签名合约当时还没审计过——它是在那次审计之后加入的。）
- **Nethermind**，报告日期 2026 年 8 月 7 日：没有发现问题。与 Certora 的审查不同，它的范围包括 SafeWebAuthnSharedSigner。和它的 4337 报告一样，它称覆盖的是配合 Safe v1.3.0 的使用。

自发布以来没有公开披露过合约层面的漏洞，通行密钥合约也在 Safe Foundation 赏金范围内。

通行密钥签名由链上的 **EIP-7951 / RIP-7212** 预编译合约验证，没有备用验证合约。启用一个网络之前，钱包会用一个真实签名检查这个预编译合约。有两点需要注意：最初的 RIP-7212 规范有一些边界情况上的缺陷，由 [EIP-7951](https://eips.ethereum.org/EIPS/eip-7951) 修正（只影响本就应该验证失败的输入，不影响格式正确的 WebAuthn 签名）；而且一次探测无法发现某条链的实现可能出现的所有偏差。

### EntryPoint v0.7——执行你的操作

部署在 `0x0000000071727De22E5E9d8BAf0edAc6f37da032`，即 [v0.7.0 标准发布版](https://github.com/eth-infinitism/account-abstraction/releases/tag/v0.7.0)。[由 OpenZeppelin 为以太坊基金会审计](https://www.openzeppelin.com/news/erc-4337-account-abstraction-incremental-audit)（2024 年 1 月）：没有严重或高危发现，五项中危，全部 24 项发现均已解决；修复复查的提交与发布版一致。它在以太坊基金会的 [ERC-4337 漏洞赏金](https://docs.erc4337.io/community/bug-bounty)范围内（最高 250,000 美元）。

## 我们正在关注的已知问题

### 同一 bundle 内的授权变更（Safe4337Module，Certora M-01）

EntryPoint 会先验证一个 bundle 里的所有操作，再执行其中任何一个。所以，如果一个操作移除了某个所有者，那么由该所有者签名、排在同一 bundle 后面的操作仍然能通过验证并执行。Safe 确认了这一点，没有修改 v0.3.0。

Vela 的钱包从不为 Vela 账户构建所有者变更，dApp 请求这类操作会被直接拒绝，所以 Vela 自身从不会触发这个问题。但对于通过其他 Safe 工具移除被盗钥匙的人来说，它仍然要紧：他们不能指望那把钥匙在同一个 bundle 内就被切断。

### 已签名操作被截获（v0.9 之前的 EntryPoint）

2026 年 2 月，研究人员[披露](https://erc4337.substack.com/p/improving-useroperation-execution)了一个影响 v0.9 之前所有 EntryPoint（包括 v0.7）的干扰和审查手段。在一个已签名操作被打包之前拿到它的人，可以在自己控制的调用中执行它，并迫使内部执行回滚：操作失败，需要重新签名。（由于 Vela 的手续费在操作内收取，手续费转账也会随之回滚，所以承担 gas 的是中继，而不是你。）它影响那些调用了有重入保护的合约、或可能因临时状态而回滚的操作；简单转账不受影响。如果反复针对提现流程使用，它可能让资金在一段时间内无法取出。它无法伪造签名，也无法改变资金去向。

Vela 的中继直接提交操作，而不经过共享 mempool，但一笔待处理的 `handleOps` 交易在公共 mempool 中仍然可见，所以这只是缩小了暴露面，而没有消除它。修复只存在于 EntryPoint v0.9（2025 年 11 月）中；v0.7 无法打补丁。迁移取决于 Safe 的 4337 模块何时支持 v0.9，届时本页会说明。

### Vela 自身防护的不足

这些不是合约层面的发现，而是钱包对你的保护比你可能以为的要少的地方。除非注明是有意的取舍，每一项都在跟踪修复：

- **如果你保留无限额授权，它就会照原样发出**——这是有意的取舍，因为设了上限的授权会破坏 Permit2 和批量兑换。“无限额”授权（2^128 及以上；在 v0.9.8 及更早版本中为 2^200，Permit2 为 2^152）会以红色显示，除非你设置上限，否则按 dApp 请求的原样发送。已签名的 permit 在任何地方都无法设置上限。
- **对 getvela.app 钱包来说，SignThis 不是权限边界。**网页钱包只在 SignThis 中确认，而且 Vela 会拒绝字节内容不属于它所列发布版的 SignThis 页面——你自己的部署也一样。但 getvela.app 域名上的代码可以直接请求 getvela.app 的通行密钥，所以一个被完全攻陷的钱包并不需要那个页面。
- **网站加载了一个第三方分析脚本**，与通行密钥同属一个域名，从脚本提供方的主机加载，没有固定哈希，网站也没有限制脚本的 Content-Security-Policy。网站禁止自己的页面使用通行密钥（通过 Permissions-Policy 响应头），所以这个脚本无法请求签名。但控制它的人可以修改它所运行的任何页面，包括下载链接。链设置页面在浏览器里保存一把部署者密钥，那个页面没有加载这个脚本；但这并不能让脚本碰不到那把密钥，因为网站的任何页面都能读取它。我们计划移除这个脚本，或改为提供一份固定哈希的副本。

## 哪些没有审计

- **Vela 自己的合约。**位于 `0x94fD1A891EB6c5F340622Baf2F3A0cb70A941EA9` 的[公钥注册表](https://github.com/mondaylabsltd/p256-index/tree/main/contracts)（Gnosis；在以太坊和 Base 上地址相同）、位于 `0x5266DfF591B9F9EecfEdb8E7EfEf6c687854edaf` 的最初注册表部署（它的地址是每条注册记录签名域的一部分），以及被它们取代的更早的索引（`0xdd93420BD49baaBdFF4A363DdD300622Ae87E9c3`，只读的历史记录）。它们都没有经过审计。它们不持有资金、没有所有者、不能升级；它们是发现层，不是授权层，而且 Vela 已不再向它们写入：只有 2026 年 12 月之前创建的钱包才通过它们找到。花钱的权力只来自你的 Safe 中配置的钥匙。现实中最坏的情况是钱包在新设备上更难找到，而不是钱被转走。
- **Multicall3。**它的 README [写明](https://github.com/mds1/multicall3)“This contract is unaudited.”（此合约未经审计。）Vela 只用它做批量读取——余额、代币信息、价格报价——从不用于授权或资金操作。
- **确定性部署合约**（Arachnid 的 CREATE2 代理和 Safe 的单例工厂）——生态标准、无状态，没有正式审计。如果缺少它们，Vela 的网络检查会以失败告终；它检查的是该地址上有代码，而不是逐字节一致。
- **Tempo。**Vela 默认显示的 20 个网络之一，没有原生币；Vela 在那里用 pathUSD 稳定币支付 gas。截至 2026 年 9 月，Tempo 的[安全政策](https://github.com/tempoxyz/.github/blob/main/SECURITY.md)称该协议仍在审计中，也没有正在进行的漏洞赏金。存放在 Tempo 上的资金和在那里支付的 gas 都承担这种链层面的风险；请把它当作列表中最新、最未经检验的链。
- **Vela 本身。**钱包、后端服务以及上面这些合约都没有经过第三方审计，也没有安排审计。这是本页最大的保留意见。详情见 [Vela is in alpha](/blog/vela-is-in-alpha)。请从小额开始，并阅读代码。

## 过去的安全问题

曾经影响或可能影响 Vela 用户的漏洞。每份安全公告都给出受影响的版本、修复提交、时间线和临时应对办法。全文：[docs/security/advisories](https://github.com/mondaylabsltd/vela-wallet/tree/main/docs/security/advisories)。公告发布后，也会出现在仓库的[安全公告](https://github.com/mondaylabsltd/vela-wallet/security/advisories)中。

| 编号          | 问题                                                                                                                 | 严重度 | 状态                                                                                                                                                                                                                                                     |
| ------------- | -------------------------------------------------------------------------------------------------------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| VELA-2026-001 | 一个类型化数据请求可能预览的是一条 EIP-712 消息，签的却是另一条。2026 年 9 月 29 日由外部报告。                      | 高     | 已在 v0.9.6 修复（2026 年 10 月 3 日）                                                                                                                                                                                                                   |
| VELA-2026-002 | 连接到某个 Vela 账户的网站，可以让它为该账户所拥有的 Safe（“父” Safe）批准或执行操作。2026 年 9 月 29 日由外部报告。 | 高     | 发布前已修复：多签功能从未带着这个问题发布。v0.9.8 及之前的已发布版本，只有当你的 Vela 账户是某个在别处创建的 Safe 的所有者时才受影响；修复会随下一个版本到达这些版本。自 2026 年 11 月 12 日（`f09326124`）起，修复也覆盖以非常规写法书写的 Safe 地址。 |
| VELA-2026-003 | getvela.app 的应用关联文件让开发版和演示版的 Android、iOS 应用能够请求 getvela.app 的通行密钥。由内部审查发现。      | 中     | 已于 2026 年 11 月 7 日修复并部署；没有已知的利用                                                                                                                                                                                                        |

没有让任何用户的钥匙或资金面临风险的内部事件，记录在 [docs/security/incidents.md](https://github.com/mondaylabsltd/vela-wallet/blob/main/docs/security/incidents.md) 中。

## 自己核实

下面每个地址都是标准的公开部署。可以对照 [safe-deployments](https://github.com/safe-global/safe-deployments)、[safe-modules-deployments](https://github.com/safe-global/safe-modules-deployments) 和 [EntryPoint 发布版](https://github.com/eth-infinitism/account-abstraction/releases/tag/v0.7.0)核实：

| 合约                                  | 地址                                         |
| ------------------------------------- | -------------------------------------------- |
| SafeL2 singleton v1.4.1               | `0x29fcB43b46531BcA003ddC8FCB67FFE91900C762` |
| SafeProxyFactory v1.4.1               | `0x4e1DCf7AD4e460CfD30791CCC4F9c8a4f820ec67` |
| MultiSend v1.4.1                      | `0x38869bf66a61cF6bDB996A6aE40D5853Fd43B526` |
| CompatibilityFallbackHandler v1.4.1 ¹ | `0xfd0732Dc9E303f09fCEf3a7388Ad10A83459Ec99` |
| SafeModuleSetup v0.3.0                | `0x2dd68b007B46fBe91B9A7c3EDa5A7a1063cB5b47` |
| Safe4337Module v0.3.0                 | `0x75cf11467937ce3F2f357CE24ffc3DBF8fD5c226` |
| SafeWebAuthnSharedSigner v0.2.1       | `0x94a4F6affBd8975951142c3999aEAB7ecee555c2` |
| SafeWebAuthnSignerFactory v0.2.1      | `0x1d31F259eE307358a26dFb23EB365939E8641195` |
| SafeWebAuthnSigner singleton v0.2.1   | `0x4E27b51350e6c2083EE19011120F50DAfEc5CA50` |
| EntryPoint v0.7                       | `0x0000000071727De22E5E9d8BAf0edAc6f37da032` |
| Multicall3                            | `0xcA11bde05977b3631167028862bE2a173976CA11` |
| 公钥注册表（Vela，未审计）            | `0x94fD1A891EB6c5F340622Baf2F3A0cb70A941EA9` |

¹ 添加网络时会检查。Vela 账户改用 4337 模块作为它的 fallback handler。
