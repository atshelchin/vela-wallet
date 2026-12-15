---
title: 已停用的 Vela 扩展
description: 'Vela 不再有浏览器扩展。如果你装过它，请使用网页钱包，用同一个通行密钥登录：同样的钥匙打开同一个钱包。'
source: 2a5609c84800
---

# 已停用的 Vela 扩展

Vela 以前有一个从本站下载的 Chrome 扩展。它已经停用：Vela 就是 [wallet.getvela.app](https://wallet.getvela.app/)
上的网页钱包，扩展不会再有新版本。

## 如果你装过它

请使用 [wallet.getvela.app](https://wallet.getvela.app/)，**用同一个通行密钥登录**。扩展和网页钱包使用的是同样的
`getvela.app` 通行密钥，所以同样的钥匙打开同一个钱包、同一个地址，链上的一切都在。

扩展只保存在你浏览器里的东西——它的钱包列表、你的活动记录和已连接的网站——不会被复制过来。这些都不需要：用钱包的通行密钥
登录（或输入它的地址）就能再次添加钱包，dApp 会通过 Vela Connect 重新请求连接。

然后你就可以在 `chrome://extensions` 里移除扩展了。

**用你自己的域名创建的钱包。**扩展可以创建一个通行密钥属于你控制的域名、而不是 `getvela.app` 的钱包。网页钱包只能通过部署在
那个域名上的 SignThis 为这样的钱包签名：在移除扩展之前，先在那里部署 SignThis（[SignThis，以及自己部署](/zh/docs/clear-signing-self-host)），
并在**设置 → 服务节点 → 签名**里添加它。

## 现在在哪里签名

每一笔交易和每一条消息都在 SignThis 里确认——它的网页，或者如果你想把签名页装在浏览器里，
[SignThis 自己的扩展](/zh/docs/signthis-extension)。dApp 通过 Vela Connect 连接钱包。
