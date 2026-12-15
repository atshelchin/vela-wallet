---
title: SignThis 扩展
description: 'SignThis 自己的 Chrome 扩展：它有什么用、怎么从发布包或源码安装，以及 Vela 钱包怎么用它。可选。'
source: 0995a8569bb5
---

<script>
	import Callout from '#lib/components/Callout.svelte';
</script>

# SignThis 扩展

Vela 让你在 **SignThis** 里确认每一笔交易和每一条消息——一个不属于钱包的签名页（见
[SignThis](/zh/docs/clear-signing-self-host)）。大多数人用它的网页 `signthis.getvela.app` 就够了，不需要别的。

SignThis 也有一个**自己的 Chrome 扩展**。它是可选的。它带来的不同：

- **安装时即固定。**签名页就在你的浏览器里，不会每次都重新下发给你。钱包仍然在每次签名前按哈希核对它，只接受它固定的版本。
- **不依赖域名也能用你的通行密钥。**扩展用你的 Vela 通行密钥（`signthis.getvela.app`，2026 年 12 月 15 日之前创建的钱包是 `getvela.app`）签名，不向 `getvela.app` 请求任何东西。
  即使这个域名哪天不再响应，扩展依然能签名。这是[白皮书](/zh/docs/whitepaper)原则 4.5，已经核验了什么写在它的附录 A.11 里。

这是 SignThis 的扩展，不是 Vela 的。Vela 没有自己的浏览器扩展：钱包就是
[wallet.getvela.app](https://wallet.getvela.app/) 上的网页钱包。

## 安装

适用于 Chromium 系浏览器：Chrome、Edge 和 Brave（122 及以上）。它不在 Chrome 应用商店上架，以后也不会：
应用商店绝不应该挡在你和你的资产之间。你需要手动安装一次。

**1. 拿到安装包——从发布包，或从源码。**

- **从发布包。**每个 [Vela 版本](https://github.com/atshelchin/vela-wallet/releases)都附带
  `signthis-extension-<H>.zip`——以签名页哈希 `H` 的前几位命名——由这个版本自己的提交构建，并带有
  `SHA256SUMS` 文件和构建证明。把它解压到一个你会一直保留的文件夹：浏览器从那个文件夹运行扩展。
- **从源码。**用 [Bun](https://bun.sh) 1.4.4，在仓库的一份副本里：

  ```sh
  cd services/signthis
  bun run build:extension
  ```

  安装包会写到 `services/signthis/dist/extension`。构建是可复现的：它会打印签名页的哈希 `H`，和发布包的一样。

**2. 加载它。**打开 `chrome://extensions`（Edge 用 `edge://extensions`，Brave 用 `brave://extensions`），开启
**开发者模式**，点击**加载已解压的扩展程序**，选择那个文件夹。

**3. 允许它为 Vela 的通行密钥签名。**点击扩展的工具栏图标。它的页面会打开，列出它为哪些通行密钥域名签名：`getvela.app`（2026 年 12 月 15 日之前创建的钱包）和 `signthis.getvela.app`（之后的每个钱包）。
逐个选择 **允许**。Chrome 会询问是否允许扩展“读取和更改你在该域名上的数据”：这是 Chrome
在允许扩展使用某个网站的通行密钥之前要求的权限的说法。扩展不发出任何网络请求，也没有能读取网站内容的脚本。

无论来自发布包还是源码，扩展的 ID 在每次安装时都是 `akjipodoldpmankbgdefhiljmfjeemhl`：安装包里带有固定它的公钥。

<Callout type="info" title="开发者模式提示是正常的">
Chrome 可能会提示你有处于开发者模式的扩展。凡是不是从它的商店安装的扩展，它都会这样提示，可以直接关掉。
</Callout>

## 在钱包里使用

当网页钱包在你的浏览器里发现这个扩展、并且是它接受的版本时，会为你的钱包提示一次。你也可以在
**设置 → 服务节点 → 签名 → 这个钱包使用 SignThis 扩展**里打开或关闭它。它适用于 Vela 钱包。通行密钥属于 `getvela.app` 的钱包（2026 年 12 月 15 日之前创建）只在这里签名：任何网页都不会请求这些通行密钥。在“设置 → 钥匙”中可以把这样的钱包迁移到新的通行密钥。

此后你确认时，打开的是扩展的窗口，而不是网页。其他都一样：你在那里核对请求、用通行密钥确认，钱包只接受来自扩展来源的回答。

更新时，把新版本的文件放进同一个文件夹，然后在 `chrome://extensions` 里点它卡片上的重新加载按钮。如果扩展是钱包不接受的版本，
钱包会告诉你，并在那之前改用网页。
