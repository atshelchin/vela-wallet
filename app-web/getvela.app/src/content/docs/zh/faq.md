---
title: 常见问题
description: '关于托管、钥匙、恢复、网络、费用、Vela 能看到什么、开源，以及 Vela 不在了会怎样的简短回答。'
source: 4c089380b58f
---

# 常见问题

## Vela 是自托管的吗？

是的。你的钱包是一个 Safe 智能账户，只受你的钥匙控制，而钥匙留在你的设备、你的密码管理器或你的
安全密钥里。Vela 不持有任何钥匙，在账户上也没有任何角色，所以它自己无法动用、冻结或找回你的资金。但
请你的钥匙签名的软件是它写的——见[威胁模型](https://github.com/atshelchin/vela-wallet/blob/main/docs/SECURITY-MODEL.md)。

## 真的没有助记词吗？

真的没有。你的钥匙是通行密钥，而通行密钥没有可以抄下来或输入的秘密。见[通行密钥如何工作](/zh/docs/passkeys)。

## 创建钱包需要什么？

一台支持通行密钥的设备（带面容、指纹或 Windows Hello 的较新手机或电脑），或者两把硬件安全密钥。不需要邮箱、不需要注册账户、也不需要预先充值。创建时最多可以加七把钥匙；钱包保存到以太坊之后，还可以增加、移除或替换钥匙。见
[创建钱包](/zh/docs/create-wallet)。

## 手机丢了怎么办？

在新设备上用任意另一把钥匙登录：通过 iCloud 钥匙串或 Google 密码管理器同步过来的同一个通行密钥、
另一部手机，或你的安全密钥。如果那部手机上存着你唯一的钥匙、而且没有同步，钱包就无法恢复。剩下的钥匙少于所需签名数时，钱包同样无法再签名。见
[恢复与登录](/zh/docs/recovery)。

## 支持哪些网络和代币？

内置六条 EVM 网络——Ethereum、BNB Chain、Base、Polygon、Arbitrum 和 Arc，以及它们的测试网——
另外还可以添加任何满足要求的 EVM 网络。你用过、但 Vela 已不再内置的网络，会作为你添加的网络留在
列表里。支持原生币和 ERC-20 代币。每条网络上都是同一个地址。见[网络与手续费](/zh/docs/networks-and-fees)。

## 要花多少钱？

- **钱包本身：**网页钱包免费，不经过任何应用商店。你也可以从源码编译它。
- **每笔交易：**从你的钱包付给提交它的中继一笔手续费——默认是 Vela 的中继，你也可以换成其他中继
  或自己部署一个。它包含 gas 和中继的利润，最低约 0.01 美元。确切金额在你签名前显示在确认页上，
  并写在你签名的内容里。没有押金，也没有订阅费。[手续费怎么算](/zh/docs/networks-and-fees#fee)。
- **没有代币。**Vela 没有代币，也不打算发。

## 能用 Vela 连接 dApp 吗？

能，在支持 Vela Connect 的网站上：它在一个窗口里打开 wallet.getvela.app 上的网页钱包，请它在那里签名。
Vela 钱包里没有自带浏览器，也没有浏览器扩展。见[安装](/zh/docs/install#dapps)。

## 我装过 Vela 浏览器扩展，现在怎么办？

它已停用。请使用 [wallet.getvela.app](https://wallet.getvela.app/)，用同一个通行密钥登录：同样的钥匙打开同一个钱包、
同一个地址。然后你就可以移除扩展了。[更多说明，包括用你自己的域名创建的钱包](/zh/docs/vela-extension)。

## Vela 能看到什么、能做什么？

Vela 读不到你的钥匙，自己也动不了你的资金。钱包每笔交易都要用到的唯一一项服务是中继，它能看到你的
IP 地址、你的地址、你提交的操作，以及你的钱包使用的 RPC 节点。在网页上，每一次签名都在 SignThis 里确认，这个页面从
signthis.getvela.app 加载（除非你添加了自己部署的 SignThis），所以那台服务器也能看到你的 IP 地址。价格和钱包的钥匙通过 RPC 节点从以太坊
读取，而不是来自 Vela 的服务。哪些内容会公开在链上，见[创建钱包](/zh/docs/create-wallet#what-is-public)。完整、权威的说明
以[隐私政策](/privacy)为准。

## Vela 开源吗？

是的，全部开源，都采用 MIT 许可：网页钱包和它的核心、SignThis 和它的扩展，以及中继，代码都在
[GitHub](https://github.com/atshelchin/vela-wallet) 上。你可以运行自己的中继——
见[自托管指南](/zh/docs/self-hosting)。

## Vela 经过审计吗？

存放你资金的合约——Safe 及其模块、ERC-4337 EntryPoint——都经过审计。Vela 自己的代码没有，目前也
没有排期。见[审计与已知问题](/zh/docs/security-audits)。

## 如果 Vela 关门了呢？

你的资金留在链上你自己的 Safe 里。对于已有的钱包，SignThis 自己的扩展（包括你自己编译的扩展）在你自己运行的
网页钱包副本请求时，不依赖 getvela.app 也能用你的 Vela 通行密钥（`signthis.getvela.app`，旧钱包是 `getvela.app`）签名；每一项服务都是开源的、别人也能运行。[自托管指南](/zh/docs/self-hosting#if-getvela-app-disappears)
列出了每条路及其限制。

## 我的问题这里没有。

在 [GitHub](https://github.com/atshelchin/vela-wallet/issues) 上提 issue，或者通过
[X](https://x.com/realvelawallet)、[Telegram](https://t.me/velawallet) 联系我们。
