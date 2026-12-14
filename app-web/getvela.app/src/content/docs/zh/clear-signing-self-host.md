---
title: SignThis，以及运行你自己的部署
description: Vela 在哪里让你确认交易和消息、每个 SignThis 页面打开前如何校验，以及怎样让 Vela 使用你自己的部署。
source: b2ec441b5506
---

<script>
	import Callout from '#lib/components/Callout.svelte';
</script>

# SignThis，以及运行你自己的部署

Vela 会在你批准前解码每一笔交易，但解码和构建交易的是同一个应用。如果应用本身、或分发它的服务器被篡改，它可以给你看一样东西、签另一样东西。[Bybit](/zh/docs/bybit-attack) 就是这样出的事。

所以 Vela 让你在 **SignThis** 中确认：一个独立的单页签名器，它自己读取请求、展示每一部分，只签它展示过的内容。每次签名前都会逐字节校验这个页面。

<Callout type="info" title="最后核实于 2026 年 12 月">
Spec 111 B18。旧的可信签名页（sign.getvela.app）已停用；完整的威胁模型见 <a href="https://github.com/atshelchin/vela-wallet/blob/main/docs/SECURITY-MODEL.md">SECURITY-MODEL.md</a>。
</Callout>

## 在哪里确认

- **网页钱包只在 SignThis 中确认。** 它的代码每次访问都从服务器重新加载，所以它从不作为你确认的地方。
- **SignThis 有两种形态：**它的网页，或它自己的 Chrome 扩展——安装在你的电脑上，不是每次加载，并且不依赖 getvela.app 也能为它签名（[SignThis 扩展](/zh/docs/signthis-extension)）。扩展是按钱包选择的，适用于 getvela.app 钱包。

## SignThis 页面如何校验

SignThis 只有一种构建：同一版本的每个部署提供完全相同的文件。Vela 打开 SignThis 页面之前，会从版本地址 `https://<host>/b/<version>/sign.html` 下载页面、计算 SHA-256，只有当哈希是这个版本的 Vela 列出的发布版本时才打开。之后 Vela 只接受来自这个主机、这个版本的回复。页面不符的部署会被拒绝并说明原因，绝不打开。你自己的部署也按完全相同的方式校验。

## 哪个 SignThis 能为你的钱包签名

通行密钥属于一个域名。SignThis 页面只能使用它的主机所在域名的通行密钥——`signthis.getvela.app` 为 getvela.app 钱包签名。通行密钥属于你自己域名的钱包，需要部署在那个域名上的 SignThis。

## 运行你自己的部署

1. 在你掌控的主机上部署 SignThis 的官方发布版本（方法见 SignThis 自己的 DEPLOY.md；文件原样提供，路径保持不变）。
2. 在 Vela 中打开**设置 → 服务节点 → 签名**，添加它的地址，例如 `https://signthis.example.com`。
3. 如果希望 Vela 优先使用它，设为默认。Vela 会在默认节点能为钱包签名时使用它，否则使用第一个能签名的。

每一行都会显示它是否已校验、能否为你当前的钱包签名。Vela 自己的部署始终在列表中，不能移除。

## 请求解释

解释请求是 SignThis 的事：它可以链接到 **Elume**，由 Elume 在你签名前解释请求的作用。Vela 自己从不调用 Elume，也没有相关设置。

## 它不能防范什么

- 校验和你看到的页面是从同一主机的两次下载。如果主机给校验一份页面、给窗口另一份，这无法被发现。SignThis 自己的浏览器扩展不受此影响。
- 你允许访问 SignThis 主机的浏览器扩展可以修改页面。
- 掌控通行密钥域名的人可以放一个页面来请求它签名。高价值钱包请使用你自己掌控的域名。
