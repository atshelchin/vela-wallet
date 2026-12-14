---
title: 自托管指南
description: 'Vela 替你运行的每一样东西、各自的作用，以及怎样换成你自己的——中继和钱包本身——哪些根本不需要服务，还有那一样无法替换的东西，以及没有 getvela.app 时怎么办。'
source: e30ffa06bd56
---

<script>
	import Callout from '#lib/components/Callout.svelte';
</script>

# 自托管指南

你的钱在链上的一个 Safe 合约里，由你的钥匙控制。Vela 在你的 Safe 上不持有任何钥匙、不担任任何角色，所以它运行的任何东西都无法单独转走或冻结你的钱；不过，向你的钥匙请求签名的软件，确实是它编写和提供的。Vela 运行的是让钱包用起来方便的那套机制：提交你交易的中继、SignThis，以及钱包本身。钱包需要的其他一切都来自链上：网络信息内置在钱包里，价格从以太坊上的 Chainlink 喂价读取，钱包的钥匙由它自己的 Safe 记录在以太坊上。

本页逐一列出这些部分、缺了它会怎样，以及如何运行你自己的。它也讲到那一样你无法替换的东西——你的通行密钥所属的域名——以及 getvela.app 消失时该怎么办。

<Callout type="info" title="本页写给谁">
你需要熟悉终端、Docker 或 Cloudflare Workers，以及给链上地址充值。日常使用 Vela 不需要这里的任何内容。
</Callout>

## 全景

| 部分                    | 作用                                                         | Vela 的默认                    | 能换成你自己的吗？                                                                  | 缺了它                                 |
| ----------------------- | ------------------------------------------------------------ | ------------------------------ | ----------------------------------------------------------------------------------- | -------------------------------------- |
| **中继**                | 接收你签好的操作、支付 gas、提交上链，并收取你签名同意的费用 | `vela-relay-cf.getvela.app`    | 可以——运行 [vela-relay](#relay) 并让钱包指向它                                      | 无法发送                               |
| **SignThis**            | 在一个每次签名前都会校验的页面上，展示你要签的内容并签名     | `signthis.getvela.app`         | 只能部署在你的通行密钥所属的域名上——见 [SignThis](/zh/docs/clear-signing-self-host) | 网页钱包无法签名                       |
| **你在以太坊上的 Safe** | 你钱包钥匙的记录：它的所有者和每把钥匙的公钥                 | 它在以太坊上的第一笔交易       | 不需要——它就是你自己的合约                                                          | —                                      |
| **网络**                | 每个网络的名称、币种、RPC 端点、区块浏览器和图标             | 内置在钱包里                   | 无需替换——其他网络可以在设置里添加                                                  | —                                      |
| **价格**                | 以你的显示货币计的价值                                       | 以太坊上的 Chainlink 喂价      | 无需替换——通过你的以太坊 RPC 节点读取                                               | 价值显示为不可用；以币计的数量不受影响 |
| **RPC 节点**            | 读取余额、模拟交易、读取价格和钱包钥匙                       | 每个网络的公共端点             | 可以——按网络在 设置 → 网络 中设置                                                   | Vela 会在端点之间自动切换              |
| **钱包本身**            | 钱包                                                         | wallet.getvela.app、正式发布版 | 可以——[自己构建](#web-app)                                                          | —                                      |
| **getvela.app**         | 你的通行密钥所属的域名                                       | —                              | **不能**——见[下文](#if-getvela-app-disappears)                                      | —                                      |

2026 年 12 月之前创建的钱包，在 Gnosis 上的公钥**注册表合约**（`0x94fD…1EA9`）里也有一条记录。这个合约没有所有者，Vela 也不再向它写入；在新设备上添加这类钱包时，钱包会通过你的 RPC 节点直接读取它。

还有几项第三方服务也会被访问，它们不属于 Vela：解码交易时作为最后手段使用的公共函数选择器数据库（sourcify、openchain、4byte），用来显示你的安全密钥型号的认证器目录，以及你扫二维码用手机签名时 Apple 和 Google 的隧道服务器。

## 唯一无法替换的东西：通行密钥的域名

<span id="if-getvela-app-disappears"></span>

通行密钥属于创建它时所在的网站。Vela 的钥匙是为 `getvela.app` 创建的。浏览器只把它们提供给 getvela.app 及其子域名上的页面（或 getvela.app 声明为关联的来源）。在页面之外，规则要宽松一些：Chrome 允许拥有 getvela.app 权限的扩展使用它们——SignThis 自己的扩展正是这样做的，这也是你运行什么软件很重要的原因。由此得出两点。

**把网页钱包复制到你自己的域名上，就是另一个钱包。**从 `wallet.example.com` 提供的同一份代码，会为 `wallet.example.com` 创建通行密钥——新的钥匙，因此也是新的地址。它自己无法为在 wallet.getvela.app 创建的钱包签名。这样的副本仍然有用：用于你在那里创建的钱包，或者从零开始自己运行整套系统。

**对于已有的钱包，即使 getvela.app 下线或消失，以下方式仍能签名：**

| 入口                                                                                                                | 能用的钥匙                                                                                       | 从哪里获取                                                           |
| ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------- |
| **SignThis 的 Chrome 扩展**（Chrome、Edge、Brave），由你自己运行、设置为 `getvela.app` 通行密钥的网页钱包副本来请求 | 浏览器能接触到的任何钥匙：本设备的通行密钥、USB 安全密钥（电脑支持时也可用 NFC）、扫二维码的手机 | [SignThis 扩展](/zh/docs/signthis-extension)：发布压缩包，或自己构建 |

这个扩展之所以能使用 `getvela.app` 的钥匙，是因为 Chrome 允许拥有某个网站权限的扩展使用该网站的通行密钥；这个权限由浏览器在本地检查，扩展不向该网站发出任何请求。它需要一个钱包来请求它：从任何地方提供的网页钱包副本，只要告诉它账户的通行密钥属于 `getvela.app`——目前是一个开发者设置，在签名前设置 `window.__VELA_WEBAUTHN_PROXY_RPID__ = 'getvela.app'`。此后这个副本会把每次签名都交给扩展。在一次使用 Chrome 虚拟认证器、所有发往 getvela.app 的请求都失败的测试中，一个已有账户就这样完成了签名，签名在它的公钥下验证通过（[白皮书 A.11](/zh/docs/whitepaper)）；还没有用真实认证器试过，也没有在域名真正消失的情况下试过。

[SignThis](/zh/docs/clear-signing-self-host) 的网页不是这个入口：部署在你自己域名上的 SignThis，只能用为那个域名创建的通行密钥签名。

<Callout type="warning" title="控制域名的人就能请求签名">
任何由 getvela.app 或其子域名提供的页面——或者将来控制这个域名的任何人——都可以请求你的钥匙签名，而系统弹窗显示的是“getvela.app”，不是交易内容。所有地方的通行密钥都是这样工作的。正因如此，Vela 的网站禁止它自己的页面使用通行密钥。这也是 SignThis 扩展重要的原因：它自带代码，安装时即固定。默认情况下钱包仍会使用 getvela.app 下的服务，比如中继。
</Callout>

## 让钱包指向你的中继

网页钱包把每个服务地址都放在 **设置 → 服务节点** 里，每项服务一行：中继、签名（SignThis）和 AI 智能体。打开**中继**，点**更改**，输入你的中继地址。地址是你自己的时，会出现**重置**，用来换回 Vela 的；列表下方的**全部重置**会把中继和 SignThis 列表都恢复为 Vela 自己的。钱包会调用 `/api/health` 并显示一个标记，只有当端点自称 `vela-relay` 并返回 `status: "ok"` 时才是绿色。无论如何它都会保存你输入的内容——请等到变绿。更改后的端点在下一次调用时就生效，不用等下次启动。

钱包里已经没有链数据、通行密钥索引或法币汇率的设置项了：这些服务已经取消，取代它们的只有链本身。

## 运行你自己的中继

<span id="relay"></span>

中继就是 [vela-relay](https://github.com/atshelchin/vela-wallet/tree/main/services/vela-relay)（Rust，MIT 许可）。一个部署服务所有链：钱包调用 `https://your-relay/<chainId>`。它必须是 vela-relay——钱包用一个 Vela 专用的方法请求手续费报价，通用的 ERC-4337 bundler 没有实现这个方法。

**你需要**

- 要么是 Docker，外加你已经在运行的 Redis 和 [Iggy](https://iggy.apache.org) 服务器；要么是开通了 **Workers Paid** 的 Cloudflare 账户，并在你的机器上装好 Node.js 和 Rust 工具链（带 `wasm32-unknown-unknown` target）。
- 一个 `OPERATOR_SECRET`（十六进制，至少 32 字节）。它会派生出一个金库地址和一组 relayer 地址，在每条链上都相同。务必保密：它控制着中继的资金。
- 你想服务的每条链上的 gas：把该链的币（Tempo 上是 pathUSD）发到你的金库地址。金库会给 relayer 补充资金。

**Docker**

```sh
git clone https://github.com/atshelchin/vela-wallet
cd vela-wallet/services/vela-relay
cp .env.example .env
# in .env: VELA_RELAY_IGGY_URL, VELA_RELAY_REDIS_URL, OPERATOR_SECRET,
# and VELA_RELAY_IMAGE set to a release image you trust (see docs/docker.md)
docker compose pull relay
docker compose up -d --no-build
curl --fail http://127.0.0.1:4567/readyz
```

两种方式都可以：用发布的镜像最快，而 `docker compose up --build` 会从你能读到的源码构建出同样的东西。不用 Docker 的话，`cargo run --release --bin vela-relay` 可以直接运行它。

**Cloudflare Workers**

```sh
cd vela-relay/vela-relay-cf
npx wrangler queues create vela-relay-ops
npx wrangler queues create vela-relay-dlq
npx wrangler secret put OPERATOR_SECRET
npx wrangler deploy
```

**检查一下**

```sh
curl https://your-relay/api/health        # {"service":"vela-relay","status":"ok",…}
curl https://your-relay/v1/treasury/1     # your treasury address on Ethereum, and whether it needs gas
```

然后在 **服务节点 → 中继** 中填入 `https://your-relay`。

**需要知道的**

- 钱包支付的手续费会进入你的金库。无论你用哪个中继，钱包计算手续费的方式都一样（见[网络与费用](/zh/docs/networks-and-fees)）。
- 在更改中继之前添加的自定义网络，会保留它添加时的中继地址。
- 对你的钱包来说，中继只是一个普通的 bundler：它不代付任何费用。你的钱包在以太坊上的第一笔交易——也就是把它保存到以太坊的那笔——和其他交易一样，从钱包自己的余额里支付（在以太坊上：ETH，或一种支持的稳定币——USDC、USDT、DAI 或 PYUSD）。中继的 README 列出了你所运行版本的各项设置，包括它从哪里读取每条链的信息。
- 运行在你自己机器或局域网上的网络（`localhost`、`192.168.…`）只能由能访问到它的中继来服务。在只有你能访问的中继上，设置 `VELA_RELAY_ALLOW_PRIVATE_RPC=true`，并把节点地址填进 `VELA_RELAY_EXECUTOR_RPC_URLS`；中继的 [RPC 说明](https://github.com/atshelchin/vela-wallet/blob/main/services/vela-relay/docs/rpc.md)解释了这两项。Vela 自己的中继从不调用私有地址。

## 哪些不需要服务

<span id="index"></span>
<span id="chain-data"></span>
<span id="exchange-rates"></span>

Vela 以前运行的三项服务已经取消，也没有什么需要你自托管来替代：

- **在新设备上找到你的钱包。**你输入钱包地址。钱包从以太坊读取那个 Safe 的所有者和每把钥匙的公钥，检查这些钥匙能否推导出你输入的地址，然后请你的一个通行密钥签名；签名必须能用其中一把钥匙验证通过。有多把钥匙、但还没保存到以太坊的钱包，只有用上它的每一个通行密钥才能添加：钱包会检查它们合起来能否推导出这个地址。还没保存的单钥匙钱包，仅凭签名就能识别。2026 年 12 月之前创建的钱包，仅凭通行密钥就能从 Gnosis 上的注册表合约找到，无需输入地址。整个过程不询问任何索引服务。
- **网络信息。**Vela 自带的网络，连同它们的币种、端点、区块浏览器和图标，都内置在钱包里。你添加的网络，由你输入的内容描述。
- **价格。**以你的显示货币计的价值来自以太坊主网上的 Chainlink 喂价，通过你的以太坊 RPC 节点读取。超过心跳周期没有更新的喂价显示为不可用，绝不会显示一个过时的数字。

## 自己构建钱包

<span id="web-app"></span>

所有代码都在[同一个仓库](https://github.com/atshelchin/vela-wallet)里（MIT 许可）。README 列出了各自的构建步骤；简要来说：

| 形态          | 构建                                                                                                                              | 能为你在 getvela.app 已有的钱包签名吗？                                          |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| 网页钱包      | `cd app-web/vela-wallet && bun install && bun run build`；部署为 Cloudflare Worker                                                | 单靠它不能——在你的域名上它是另一个钱包（见上文）                                 |
| SignThis 扩展 | `cd services/signthis && bun run build:extension`，然后在 `chrome://extensions` 以“加载已解压的扩展程序”方式加载 `dist/extension` | 能，用任何钥匙都可以，前提是有钱包请求它（[见上文](#if-getvela-app-disappears)） |

## 添加 Vela 没有自带的网络

Vela 可以在任何具备 P-256 预编译合约以及它所检查的标准合约的 EVM 链上运行。在 **设置 → 添加网络** 中输入链 ID、名称、币种符号和 RPC URL 即可添加。[链设置](/zh/chain-setup)会告诉你一条链缺少什么，并部署任何人都能部署的那些；[网络与费用](/zh/docs/networks-and-fees)解释了具体要求。检查中包括多钥匙钱包需要的那两个合约，并会单独标出——缺少它们的链仍然能运行单钥匙钱包。在以太坊以外的任何网络上，钱包都根据从以太坊读到的钥匙来构建部署，所以请先把钱包保存到以太坊。

## 做完这些之后，仍然指向 Vela 的东西

即使你替换了上面的一切，还剩下这些：

- 用来显示安全密钥型号的**认证器目录**——只影响显示；钱包会退回到一个通用名称。

以下这些不属于 Vela：公共选择器数据库、Apple 和 Google 的手机登录隧道，以及你选择的任何 RPC 服务商。

下一篇：[SignThis，以及如何运行你自己的](/zh/docs/clear-signing-self-host)。
