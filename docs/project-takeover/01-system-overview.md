# 01 — 系统全景 (System Overview)

> 接管审计日期:2026-07-02;**2026-09-11 按 spec 039 重写**(Expo / React Native 应用已退役并删除);**2026-12-06 按 spec 111 更新**(iOS / Android 应用、多签、通讯录、内置 dApp 浏览器,以及 ethereum-data / vela-currency / p256-index 三个服务均已移除;同日 D9 连桌面应用也移除)。所有结论基于源码/配置/实际运行结果,证据以 `文件:行号` 标注。

## 一句话介绍

Vela Wallet 是一个 **passkey(P-256/WebAuthn)签名的 ERC-4337 智能合约钱包**(Safe v1.4.1 + EntryPoint v0.7),无助记词,由**一个共享 Rust 核心 + 两个发布面**组成:Web 钱包(SvelteKit)和由同一份代码构建的浏览器扩展(Vela 自行分发:GitHub Release 下载后「加载已解压的扩展程序」,**不上 Chrome Web Store 或任何商店**)。iOS / Android 应用已在 spec 111(D8)移除、桌面应用在 D9 移除——创始人原则:应用商店绝不能成为一个人拿到自己资产的前提;手机上可直接用浏览器打开 Web 钱包。内置 24 条 EVM 网络(均为主网,核心 `network_admin.rs` 的 `BUILTIN_CHAINS`,网络信息随构建发布、不向任何服务查询;用户还可自行添加满足要求的网络),内置代币只有 USDC / USDT(USDT0)/ DAI,其余代币按地址自行添加;通过自营中继收取手续费获利。

## 用户与商业模型

- 目标用户:多链活跃转账者(见 `docs/marketing/100-marketing-leads.md`)
- 收入:**不靠下载收费**(两个发布面均免费,无任何商店上架);收入来自中继手续费(预留 gas × 3 × 所选速度价格,签名前显示;2026-09-22 按 spec 080 更正,原"约 2×"不对)
- 团队:单人创始人(开发/运维/发布同一人)

## 技术栈

| 层 | 技术 | 版本 | 证据 |
|---|---|---|---|
| 共享核心 | Rust:`vela-core`(crux 状态机 + 纯计算)、`vela-core-wasm`(wasm-bindgen,给 Web/扩展) | Rust 1.100.0 | `rust/Cargo.toml`, `.github/workflows/ci.yml` `rust` job |
| Web 壳 | SvelteKit 2 / Svelte 5(runes)/ TypeScript strict / Cloudflare Workers;同一份代码另构建 Chrome MV3 扩展 | Bun 1.4.2 + Node 22 | `app-web/vela-wallet/package.json`, `wrangler.jsonc`, `extension/build.mjs` |
| 站点/API 后端 | SvelteKit on Cloudflare Workers(仓库内子项目) | bun 管理 | `app-web/getvela.app/wrangler.jsonc` |
| 密码学 | 平台 passkey(浏览器 navigator.credentials:平台 passkey、安全钥匙、扫码用手机均由浏览器提供),私钥永不进壳 | — | `rust/crates/vela-core/src/webauthn.rs`, Web 壳的 passkey 执行器 |
| 链上账户 | Safe v1.4.1 + Safe4337Module + WebAuthn Signer + EntryPoint v0.7 | 合约地址硬编码(全链统一 CREATE2) | `rust/crates/vela-core/src/safe.rs`, `rust/crates/vela-core/src/safe_config.rs` |
| 工具包(`scripts/`) | npm:语料/头像生成器、npm 预言机(`i18next`、`identicons-esm`)、闸门脚本;根目录不放任何 npm 状态 | Node 22 | `scripts/package.json`(不构建任何 App;`npm --prefix scripts run <name>`) |
| 测试 | `cargo test`(核心)、vitest + Playwright(web)、`scripts/` 闸门脚本 | — | `.github/workflows/ci.yml` |

**注意:没有 viem/ethers 依赖** —— ABI 编码、EIP-712、RPC、Multicall 在 Rust 核心里(alloy-core 等固定版本 crate)。改动这些底层时务必跑核心的 conformance 语料(`cargo test --workspace --features vela-core/i18n-all,vela-core/dev-fixtures`)。

## 仓库布局(顶层)

```
rust/                共享核心:crates/vela-core(状态机、原语、i18n 语料与目录)、
                     vela-core-wasm;scripts/(wasm 构建、类型生成);
                     pkg-web/(提交的 wasm 产物)
app-web/vela-wallet/ Web 壳(SvelteKit,生产 Web 钱包;extension/ 为 Chrome 扩展构建)
app-web/getvela.app/ 官网 + API(bug-report、downloads 等)
app-web/trusted-signer/ 零构建的清晰签名静态页(见其 HANDOVER.md)
assets/i18n/         gen-i18n 生成的语言目录(英文 + 简体中文两种,spec 111 D7),Web 与闸门从此路径读
assets/wasm/vela_core_bg.<hash>.wasm  build:wasm 产物,app-web 的 sync-wasm 从此复制
scripts/             工具包(package.json 在此,根目录无 npm 文件):gen-i18n、gen-identicon-features、
                     verify-*-parity、gen-launch、check-expo-residue、
                     gen-app-icons.sh;onchain/ 为链上 e2e 脚本(bun)
docs/                设计/需求/测试/发布/接管文档;docs/design/ 是图标 SVG 源、启动动画场景(launch-scene.json)与插画的
                     唯一来源(仓库根目录没有 design/)
specs/               按落地顺序编号的功能规格(spec/plan/tasks/results)
```

根目录的 src、e2e、modules、plugins、targets、android、ios 已不存在(spec 039);app-ios、app-android、vela-core-uniffi 及 Swift/Kotlin 绑定与工具已不存在(spec 111 D8),app-desktop 也已不存在(spec 111 D9)。

## 关键外部依赖(运行时)

| 服务 | 用途 | 位置 |
|---|---|---|
| vela-relay(**独立仓库**) | 自营 4337 bundler,gas 报价权威 | `app-web/vela-wallet/src/lib/services/dapp-submit.ts`、`safe-transaction.ts` |
| 以太坊主网(经 RPC 池) | 账户的事实来源:`eth_getCode` 判断是否已激活;新设备「先填地址」登录时读 Safe 的 `getOwners()` 与各 WebAuthn 签名器的 `getConfiguration()` 取回公钥;Chainlink 价格 | 核心 + Web 壳的 RPC 执行器 |
| Gnosis 注册表**合约**(只读) | 仅用于 spec 111 之前创建、以太坊上还没有 Safe 的老钱包登录(D6);不再写入,也没有索引服务 | 核心 `registry_chain` 的合约读取 |
| getvela.app/api/* | bug-report GitHub 代理、下载镜像(`/api/downloads`)。钱包不再读汇率(spec 111:价格只来自以太坊主网的 Chainlink)。OG 图不再走 API:构建时由 `rust/vela-og`(wasm)渲染成静态 `/og/<页面路径>.png`(`vite.config.ts` 的 `ogImages`) | `app-web/getvela.app/src/routes/api/` |
| 公共 RPC 池 | 每链多端点评分/封禁/故障转移(规则在核心 `rpc_pool.rs`) | `src/lib/services/rpc-pool-endpoints.ts` |
| Chainlink(以太坊主网 `AggregatorV3`) | 价格:唯一来源,一张表在核心 `price_feeds.rs`;过期/为零/为负 = 「价格不可用」 | 经核心 | 经核心 |

WalletPair 中继与 remote-inject 桥已随 Expo 应用退役(创始人在 spec 027 裁定不做);dApp 通路是扩展注入的 EIP-1193/6963 provider,以及 Vela Connect(dApp 通过弹窗/重定向连接 Web 钱包,spec 109,`docs/vela-connect/PROTOCOL.md`)。

> **勘误(2026-09-22,spec 081 FR-015)**:官网曾有五条 `api/{wallet,transactions,nft,bundler,proxy}` 代理路由(Alchemy/Pimlico 转发 + 一个开放 fetch-and-pipe),经全仓 + vela-relay + p256-index 复核**零调用方**,已删除。**钱包从来不走 `getvela.app/api/bundler`**:bundler 的真实默认是 `https://vela-relay-cf.getvela.app`(核心 `service_defaults::BUNDLER_SERVICE_URL`,用户可在设置里覆盖)。(2026-12-06 注:官网 `app-web/getvela.app/src/routes/api/` 现只有 `bug-report` 与 `downloads`;`exchange-rate`、`peerconnect-token` 已随 spec 111 删除。)

## 关键数据流

1. **创建钱包**:核心 `create_wallet` 状态机 → 壳执行 passkey 注册(1–7 把创始钥匙,可选平台/跨设备/安全钥匙)→ 核心解析 attestation 提取 P-256 公钥 → 地址 = f(全部创始钥匙)(CREATE2,未部署)→ 钥匙集冻结即保存账户。**不上传任何服务**(spec 111 D3)。
2. **激活(以太坊优先,spec 111 D3/D4/B8)**:账户在以太坊主网上的第一笔 UserOp 即激活,其 `initCode` 部署 Safe 并把所有钥匙的公钥写上链;费用由账户自己的 ETH 付,经 Vela 中继作为普通 bundler 提交,**Vela 不赞助**。激活前可在任何网络收款,但只能发以太坊上的激活交易;其他网络的发送由核心拒绝并说明原因(激活闸门)。
3. **新设备登录(先填地址,spec 111 D5/B11/B13)**:「添加钱包」先输入地址 → 读以太坊上该 Safe 的 owners 与签名器配置得到钥匙集 K,校验 derive(K) == 地址 → 用本机任意一把 passkey 断言一次,能被 K 中某把钥匙验证即匹配。以太坊上没有 Safe 时:单钥匙钱包由断言恢复的公钥推导地址;spec 111 之前创建的老钱包只读 Gnosis 注册表合约(D6);未激活的多钥匙钱包须先在已有它的设备上激活。
4. **发送交易**:核心 `send` / `fee_policy` 机:构建 callData(单笔/split/sweep = MultiSend)→ 壳取 deployed/nonce/gas → bundler 报价优先 → EIP-712 SafeOp hash → passkey 签名 → 提交 bundler → `track` 机轮询回执;历史记录 pending-at-submit 持久化。
5. **dApp 签名**(扩展 provider / Vela Connect):`dapp_permissions` 决定谁能问 → 请求在侧栏/独立窗口(`/[locale]/request`)呈现 → 交易模拟 + ERC-7730 清晰签名 + 授权额度守卫(永不 unlimited)→ 同一 send 路径提交。
6. **状态持久化**:键均为 `vela.*`,格式与旧 Expo 应用逐字节兼容;Web 存 IndexedDB(`src/lib/services/storage.ts`)。账户仅存 credentialId/地址/公钥。

## 配置体系

- **没有 .env / EXPO_PUBLIC_* 体系**:壳内全部配置为代码内常量 + 用户在设置里的覆盖(RPC/bundler/服务端点,键 `vela.serviceEndpoints`)。
- getvela.app 子项目:本地密钥在 `.dev.vars`(已 gitignore),生产密钥走 `wrangler secret put`。spec 081 删掉五条代理路由后,**唯一还被读的 secret 是 `GITHUB_BUG_TOKEN`**(可选 `GITHUB_BUG_REPO`);`ALCHEMY_API_KEY` / `PIMLICO_API_KEY` / `BUNDLER_PROVIDER` 已无代码引用,可在 Cloudflare 面板删除。
- 设计 token 唯一来源 `docs/design-tokens.json`(Penpot 导出),各壳生成自己的 token 文件并有漂移闸门。

## 环境差异

| 环境 | 差异 |
|---|---|
| Web 开发/测试 | `/[locale]/parallel`(固定密钥集的平行空间,紫色徽章)、`/[locale]/gallery` 与 `/dev/gallery`(fixture 画廊)、`vela.*` 故障注入控制台(需 `localStorage['vela.dev.console']`,见 `src/lib/services/dev-console.ts`) |
| Web 生产(Worker) | 以上入口仍在代码中,由运行时门控;wasm 不进 Worker(每个 locale 页预渲染) |

## CI/CD

`.github/workflows/ci.yml`,PR 与 main 推送触发。主要 job:`app`(`scripts/` 工具闸门:语料/头像预言机再生成与 diff、启动动画场景检查、parity、Expo 残留检查)、`web`(app-web `bun run build`)、`site`(getvela.app `bun run check`)、`supply-chain`、`signing-page`、`web-core-reproducible`、`rust`(fmt/clippy/测试/wasm 金丝雀/web 产物一致/onboarding 类型一致)。原先的 `android`、`ios`、`ios-ui-gate` 与 Swift/Kotlin 语料 job 已随手机应用移除(spec 111 D8),`desktop` / `desktop-windows` 随桌面应用移除(D9);准确清单以 `ci.yml` 为准。

部署:Web 钱包由 Cloudflare 从 `app-web/vela-wallet` 自建 Worker `vela-wallet-web`(与 CI 无耦合,**CI 绿 ≠ 已发布**);官网手动 `bun run deploy`;扩展随 `release/vX.Y.Z` 发到 GitHub Releases,见 `05-deployment-runbook.md`。
