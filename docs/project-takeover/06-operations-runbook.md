> **勘误（2026-09-11，spec 039）**：本文写于 Expo / React Native 应用仍在仓库内的时期。该应用（`src/`、`e2e/`、`modules/`、`plugins/`、`targets/`）及其工具链已在 spec 039（`specs/039-retire-expo-tree/`）退役并删除；文中出现的 `src/**` 路径与 `npm run build:web`、`npx expo …`、`eas build`、`jest`、`playwright` 等根目录命令已不存在。现行实现与命令见 `app-web/vela-wallet` 的 README(`app-ios`、`app-android` 已在 spec 111 D8 删除,`app-desktop` 已在 D9 删除)，以及 `scripts/package.json` 里的工具脚本（根目录不放任何 npm 文件）。正文按原样保留，作为历史记录。

> **勘误(2026-12-06,spec 111)**:iOS / Android 应用、多签、通讯录(联系人)、内置 dApp 浏览器,以及 `ethereum-data`(链信息/代币列表)、`vela-currency`(汇率)、`p256-index`(公钥索引)三个服务均已移除。Vela 现只发 Web 钱包与由它构建、Vela 自行分发的浏览器扩展(不上任何商店;桌面应用也已在同日的 D9 移除);网络信息随构建内置,代币只内置 USDC / USDT(USDT0)/ DAI,价格只来自以太坊主网的 Chainlink;钱包在以太坊上的第一笔交易(激活,账户自付,Vela 不赞助)即是公钥的链上记录,新设备「先填地址」登录,Gnosis 注册表合约只为老钱包只读;语言只剩英文与简体中文。下文凡涉及上述已移除内容(含商店上架、付费下载、原生壳、索引服务恢复链路),均为历史,不是现状——现状见 01 / 02 / 05。

# 06 — 运维手册 (Operations Runbook)

## 可观测性现状(如实)

- **客户端无远程遥测/崩溃上报**(设计取向:隐私+单人团队)。诊断依赖:用户自己在 GitHub issues 里描述(钱包不发送任何报告,spec 111 D18)+ 控制台日志(带 `[Module]` 前缀)
- **getvela.app Worker**:Cloudflare 自带请求分析;建议开启 Workers Logs / Logpush(未配置,TODO)
- **告警:不存在**。建议最低配置:CF 上对 vela-relay(`vela-relay-cf.getvela.app`)5xx 率做告警(p256-index 已在 spec 111 移除;官网已无 API,bug report 接口随 D18 删除)
  - **勘误(2026-09-22,spec 081 FR-015)**:原文写「对 `/api/bundler` 5xx 率、Alchemy/Pimlico 用量阈值做告警」。那条路由零调用方,已随 `api/{wallet,transactions,nft,proxy}` 一并删除;钱包的 bundler 一直是自营中继 `https://vela-relay-cf.getvela.app`(核心 `network_admin.rs:154` 的 `DEFAULT_BUNDLER_SERVICE_URL`),要配告警就配它。项目**不再有** Alchemy/Pimlico 用量可言。

## 依赖服务与故障影响矩阵

| 服务挂了 | 用户看到什么 | App 内建降级 | 你要做什么 |
|---|---|---|---|
| 某链 RPC | 该链余额停更 | 缓存余额+多端点转移+封禁(`rpc-pool.ts`);429 只静默用缓存 | 通常自愈;必要时在设置里换 RPC 或推荐用户自配 |
| 所有内置 RPC(某链) | "网络异常"横幅 | `rpcFailedChains` 驱动 UI;缓存兜底 | 检查公共端点池;更新内置列表发版 |
| vela-relay | 发送失败(明确报错)、估算失败拒绝提交 | 3 重试+existingHash 恢复;大 calldata 直接拒绝 | 查 bundler 仓库/宿主;**gas 报价与错误文案都以它为权威** |
| getvela.app | **钱包发钱不受影响**(它不调用官网);官网页面打不开 | 无需降级:钱包不依赖官网(spec 111 D18 后官网已无 API) | `wrangler tail` 看 Worker 日志;`wrangler rollback` |
| 以太坊主网 RPC(全部端点) | 激活状态读不到(其他网络的发送被拒并提示重试)、新设备「添加钱包」读不到钥匙、价格显示「不可用」 | 多端点转移;`Unknown` 绝不当作已激活 | 检查公共端点池;用户可在设置里换以太坊 RPC |
| ERC-7730 registry | 清晰签名退化为 blind-sign 硬警告 | 本地描述符缓存 | 无需紧急处理(安全默认) |

## 常见故障排障

**"gas price too low" / 费率显示 "—"(Gnosis 高发)**
历史惨案区。原则:bundler 报价是权威,钱包 RPC 永不否决。查 `getBundlerGasQuote`(`safe-transaction.ts:1464`)与 bundler 侧 `pimlico_getUserOperationGasPrice`。回归测试在 `bundler-service.test.ts`。

**充值 modal 不弹 / 弹错**
`parseBundlerUnderfunded`(`bundler-service.ts:367`)字符串匹配 vela-relay 错误文案。两仓文案是否同步?

**用户报"余额清零"**
某链 RPC 失败绝不应清零(merge-by-chain 回归测试保护)。若真发生,查 `wallet-api.ts` 缓存合并逻辑。

**passkey 创建失败(特定设备)**
`validateCreateClientData` 会拒绝字段顺序不合规的提供方(**故意的**,Safe 合约要求)——不是 bug,让用户换 passkey 提供方。iOS CANCELLED 态 vs 无凭据态见 checklist C3。

**用户界面出现紫色 PARALLEL SPACE 徽章**
用户进入了测试空间(fixture 密钥,地址公开可花费)。指导:点徽章 → /parallel → 退出(恢复真实钱包缓存)。**告诫用户切勿向该空间地址收款。**

**汇率/价格为空**
`vela.nullPrice` 故障注入的生产等价物是价格源读不到:spec 111 起价格只来自以太坊主网的 Chainlink 喂价(核心 `price_feeds.rs`),喂价过期/为零/为负或以太坊 RPC 不通都显示「价格不可用」,绝不显示旧值。总额会少算——UI 有"价格不可用"处理。

## 模拟故障(开发环境复现)

浏览器控制台:`vela.failRpc(1)` / `vela.rateLimitRpc('all')` / `vela.slowRpc(3000)` / `vela.flakyRpc(0.5)` / `vela.nullPrice('all')` / `vela.clear()`。E2E 种子:`__VELA_FAULT_INIT__`。

## 密钥与凭据清单

| 凭据 | 位置 | 轮换 |
|---|---|---|
| ~~ALCHEMY_API_KEY / PIMLICO_API_KEY~~ | **已作废(2026-09-22,spec 081 FR-015)**:读它们的五条路由 `api/{wallet,transactions,nft,bundler,proxy}` 零调用方,已删除 | 无需轮换;若 CF 面板里还留着,直接 `wrangler secret delete` |
| ~~GITHUB_BUG_TOKEN~~ | **已作废(2026-12-15,spec 111 D18)**:bug report 路由已删除 | 无需轮换;在 GitHub 撤销该 PAT,CF 面板里若还留着可 `wrangler secret delete` |

## 灾难恢复

- **用户资金**:非托管,链上 Safe + 用户 passkey;任何服务全灭都不影响资金所有权
- **最坏场景**(spec 111 之后):Vela 的服务全灭 → 资金与账户记录都在链上;新设备凭钱包地址 + 一把 passkey 从以太坊读回钥匙即可添加,不依赖任何 Vela 服务(中继不可用时无法经 Vela 提交交易;可在设置里把中继端点指向自托管的 vela-relay)
- Web/API 均为无状态静态/Worker,重部署即恢复
