---
title: 安装 Vela
description: 'Vela 就是网页钱包：不用安装，也不经过任何应用商店。你的设备需要什么、dApp 怎么连接，以及可选的 SignThis 扩展。'
source: a8cc927a47b6
---

<script>
	import Callout from '#lib/components/Callout.svelte';
</script>

# 安装 Vela

什么都不用装。Vela 就是 [wallet.getvela.app](https://wallet.getvela.app/) 上的网页钱包：在任意较新的浏览器里
打开它，创建钱包或登录即可。它是免费的。账户列表保存在这个浏览器里；换一台设备，用你的任意一把钥匙重新登录就行。

Vela 不在任何应用商店里，没有手机或桌面应用，也没有 Vela 自己的浏览器扩展。这是有意的：应用商店绝不应该成为
你取用自己资产的前提。商店上架可能被既不是你、也不是我们的人推迟、修改或下架。在手机上，请用浏览器里的网页钱包。

<a href="https://wallet.getvela.app/" target="_blank" rel="noopener" style="display:inline-block;margin:4px 0 8px;padding:11px 22px;border-radius:10px;background:#e8572a;color:#fff;font-weight:600;text-decoration:none;">打开网页钱包 →</a>

<span id="extension"></span>

**可选：SignThis 的扩展。**每一次签名都在 SignThis 里确认——一个不属于钱包的签名页。它也有一个自己的 Chrome
扩展，安装时即固定，即使 getvela.app 没有响应，也能用你 getvela.app 的通行密钥签名。你不需要它。如果你想用：
[SignThis 扩展](/zh/docs/signthis-extension)。如果你以前装过 Vela 自己的扩展，它已停用：[该怎么办](/zh/docs/vela-extension)。

## 核对你下载到的东西

只有一样可以下载，而且是可选的：SignThis 的扩展。
[GitHub 发布页](https://github.com/atshelchin/vela-wallet/releases)上的每个版本都带有一个 `SHA256SUMS`
文件。校验值只能告诉你两个文件一模一样，却不能告诉你这个文件是谁做的——
何况那份校验值清单，就挂在下载链接的同一个页面上。所以我们附在每个版本上的每个文件还带一份**构建证明**：
发布工作流会签署一份声明，写明文件、提交和这次运行，由 GitHub 保存。
用 [GitHub CLI](https://cli.github.com) 一条命令就能核对（先用 `gh auth login` 登录一次；核对本身免费）：

```bash
gh attestation verify signthis-extension-<H>.zip --repo atshelchin/vela-wallet
```

0.9.12 及更早的版本发布时，仓库名还是 `mondaylabsltd/vela-wallet`，构建证明里记的是这个名字，
核对它们时用 `--repo mondaylabsltd/vela-wallet`。

它会告诉你这个文件由谁、从哪个提交构建，核不上就报错。
这个答案不需要你的电脑先信任我们：签名是 GitHub 在发布时做的，别人把文件重新传到某个地方，是签不出来的。
你也可以自己编译这个扩展来比对：构建是可复现的。

## 用 Vela 连接 dApp

<span id="dapps"></span>

支持 **Vela Connect** 的网站会在一个窗口里打开 wallet.getvela.app 上的网页钱包（或者跳转过去再跳回来），你在那里确认，
不用安装任何东西。Vela 钱包里没有自带浏览器，没有浏览器扩展，也不支持 WalletConnect。dApp 发来的每一个请求，
都会在你签名前被解码并展示给你——见[清晰签名](/zh/docs/clear-signing)。

## 你的设备需要什么

Vela 用**通行密钥**签名，近几年的设备几乎都支持：

| 设备              | 支持情况                                                |
| ----------------- | ------------------------------------------------------- |
| iPhone、iPad、Mac | iOS / iPadOS 16 及以上，macOS 上较新的 Safari 或 Chrome |
| Android           | 带 Google Play 服务的较新 Android，或一把 USB 安全密钥  |
| Windows           | Chrome 或 Edge 配合 Windows Hello，或一把安全密钥       |
| Linux             | 一把安全密钥，或身边的手机（扫二维码）                  |

这张表说的是你用来签名的设备，而不是哪个应用：在手机或平板上，请用它浏览器里的网页钱包。如果你的设备本身
无法保存通行密钥，可以用另一部手机或硬件安全密钥。
[签名钥匙与安全密钥](/zh/docs/signers)列出了网页钱包支持哪些种类的钥匙。

## 仅有的官方地址

- **getvela.app**——本站
- **wallet.getvela.app**——网页钱包
- **signthis.getvela.app**——SignThis，你在这里确认
- **github.com/atshelchin/vela-wallet**——代码和发布包

<Callout type="warning" title="安装前先核对">
如果有任何东西把你引到别处去“安装 Vela”或“验证钱包”，请停下——应用商店也一样：Vela 没有在任何商店上架，
那里叫“Vela”的应用都不是我们的。Vela 从不索要助记词——它根本没有助记词。
</Callout>

下一步：[创建钱包](/zh/docs/create-wallet)。
