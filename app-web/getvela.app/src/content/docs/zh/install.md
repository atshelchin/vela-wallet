---
title: 安装 Vela
description: '运行 Vela 的两种方式——网页钱包和浏览器扩展——扩展怎么安装、怎么更新，以及你的设备需要什么。不经过任何应用商店。'
source: ad1a638bd269
---

<script>
	import Callout from '#lib/components/Callout.svelte';
</script>

# 安装 Vela

Vela 有两种用法，打开的都是同一个地址、用的都是同一组钥匙。按需要选择，也可以两个都用。两者都免费。

|                | 是什么                                                               | 怎么获取                        |
| -------------- | -------------------------------------------------------------------- | ------------------------------- |
| **网页版**     | 任意较新浏览器里的 [wallet.getvela.app](https://wallet.getvela.app/) | 直接打开，不用安装              |
| **浏览器扩展** | 放在工具栏里的钱包，可连接 dApp                                      | 从“获取 Vela”页面下载后自己加载 |

Vela 不在任何应用商店里，也没有手机或桌面应用。这是有意的：应用商店绝不应该成为你取用自己资产的前提。
商店上架可能被既不是你、也不是我们的人推迟、修改或下架；而网页钱包和从本站下载的扩展，不会被这样拿走。
在手机上，请用浏览器里的网页钱包。

<a href="https://wallet.getvela.app/" target="_blank" rel="noopener" style="display:inline-block;margin:4px 0 8px;padding:11px 22px;border-radius:10px;background:#e8572a;color:#fff;font-weight:600;text-decoration:none;">打开网页钱包 →</a>

## 网页版

什么都不用装。打开 [wallet.getvela.app](https://wallet.getvela.app/)，创建钱包或登录即可。账户列表
保存在这个浏览器里；换一台设备，用你的任意一把钥匙重新登录就行。

## 浏览器扩展

<span id="extension"></span>

适用于 Chromium 系浏览器：Chrome、Edge 和 Brave（Chrome 122 及以上）。它把钱包放进工具栏，让 dApp
可以直接连接。扩展由 Vela 自己分发——不在 Chrome 应用商店上架，以后也不会——所以需要你手动安装一次：

1. 从[获取 Vela](/zh/get-started#extension) 下载扩展，解压到一个你会一直保留的文件夹。浏览器从那个
   文件夹运行扩展，所以不要删掉它。
2. 打开 `chrome://extensions`（Edge 用 `edge://extensions`，Brave 用 `brave://extensions`），开启
   **开发者模式**。
3. 点击**加载已解压的扩展程序**，选择那个文件夹。

**更新。**扩展会查看 Vela 的发布列表，有新版本时告诉你；它从不自己下载或安装任何东西。更新方法：

1. 下载新的 zip，解压到同一个文件夹，替换里面原有的内容。
2. 在 `chrome://extensions` 里，点 Vela 卡片上的重新加载按钮。

安装包带有固定的密钥，所以更新前后扩展的 ID 不变，你的钱包和已连接的网站都保持原样。更新时不要移除
扩展：移除扩展会删掉它在这个浏览器里保存的数据，你得重新添加钱包。

<Callout type="info" title="开发者模式提示是正常的">
Chrome 可能会提示你有处于开发者模式的扩展——在扩展页面上，有时也在启动时。凡是不是从它的商店安装的扩展，
Chrome 都会这样提示，可以直接关掉。请确认你加载的文件夹来自 getvela.app 或 GitHub 发布页（见
<a href="#核对你下载到的东西">核对你下载到的东西</a>）。
</Callout>

它就是同一个钱包：扩展和网页钱包使用同样的 `getvela.app` 通行密钥，所以同样的钥匙打开同一个地址。

## 核对你下载到的东西

[GitHub 发布页](https://github.com/atshelchin/vela-wallet/releases)上的每个版本都带有一个 `SHA256SUMS`
文件。校验值只能告诉你两个文件一模一样，却不能告诉你这个文件是谁做的——
何况那份校验值清单，就挂在下载链接的同一个页面上。所以我们附在每个版本上的每个文件（包括扩展的 zip）还带一份**构建证明**：
发布工作流会签署一份声明，写明文件、提交和这次运行，由 GitHub 保存。
用 [GitHub CLI](https://cli.github.com) 一条命令就能核对（先用 `gh auth login` 登录一次；核对本身免费）：

```bash
gh attestation verify vela-wallet-extension-X.Y.Z.zip --repo atshelchin/vela-wallet
```

0.9.12 及更早的版本发布时，仓库名还是 `mondaylabsltd/vela-wallet`，构建证明里记的是这个名字，
核对它们时用 `--repo mondaylabsltd/vela-wallet`。

它会告诉你这个文件由谁、从哪个提交构建，核不上就报错。
这个答案不需要你的电脑先信任我们：签名是 GitHub 在发布时做的，别人把文件重新传到某个地方，是签不出来的。

在这项功能启用之前发布的安装包，只有校验值。

## 用 Vela 连接 dApp

<span id="dapps"></span>

dApp 连接 Vela 的方式，和连接任何浏览器钱包一样（EIP-1193 和 EIP-6963）：

- 在电脑浏览器里，通过 **Vela 浏览器扩展**；
- 在支持 **Vela Connect** 的网站上，通过网页钱包：网站在一个窗口里打开 wallet.getvela.app，你在那里确认，
  不用安装任何东西。

Vela 钱包里没有自带浏览器，也不支持 WalletConnect。dApp 发来的每一个请求，都会在
你签名前被解码并展示给你——见[清晰签名](/zh/docs/clear-signing)。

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
[签名钥匙与安全密钥](/zh/docs/signers)列出了网页钱包和浏览器扩展支持哪些种类的钥匙。

## 仅有的官方地址

- **getvela.app**——本站，以及浏览器扩展的下载
- **wallet.getvela.app**——网页钱包
- **github.com/atshelchin/vela-wallet**——代码和发布包

<Callout type="warning" title="安装前先核对">
如果有任何东西把你引到别处去“安装 Vela”或“验证钱包”，请停下——应用商店也一样：Vela 没有在任何商店上架，
那里叫“Vela”的应用都不是我们的。Vela 从不索要助记词——它根本没有助记词。
</Callout>

下一步：[创建钱包](/zh/docs/create-wallet)。
