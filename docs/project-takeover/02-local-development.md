# 02 — 本地开发 (Local Development)

> 2026-09-11 按 spec 039 重写:Expo / React Native 应用已退役。2026-12-06 按 spec 111 更新:iOS / Android 壳及其 uniffi 绑定已移除(D8),桌面壳也已移除(D9)。本文只描述现存的唯一一个壳(Web 钱包 + 由它构建的扩展)、共享核心与 `scripts/` 里的工具包(根目录不放任何 npm 文件)。

## 前置

- **Node 22 + npm ≥ 9**(根目录工具包);**Bun 1.4.2**(两个 Web 应用;钱包版本在其 `packageManager` 字段)
- **Rust 1.100.0**(`rustup`),加 `wasm32-unknown-unknown` target 与 `wasm-pack 0.15`(仅在改动核心后需要重建 wasm)
- 无需任何私有凭据即可开发钱包本体(RPC 走公共池;bundler 走内置的自营中继 `https://vela-relay-cf.getvela.app`,默认值在核心 `rust/crates/vela-core/src/service_defaults.rs` 的 `BUNDLER_SERVICE_URL`,设置里可覆盖)
  - 勘误(spec 081 FR-015):此处原写「bundler 走内置 `getvela.app/api/bundler` 代理」——那条路由从无调用方,已随另外四条一并删除。

## 从零启动

```bash
# 工具包在 scripts/(4 个依赖),根目录不放 npm 文件;不构建任何 App
npm ci --prefix scripts

# Web 壳(生产 Web 钱包)
cd app-web/vela-wallet && bun install && bun run dev        # http://localhost:5173
# 新 clone 上先跑一次 bun run dev / bun run build / bun run sync:wasm 再跑 bun run check:
# static/ 里的 wasm 副本不入库,由 sync-wasm 生成,`check` 只校验不生成

```

## 常用命令与门禁

工具包(`scripts/package.json`;下表命令在根目录写作 `npm --prefix scripts run <name>`,或 `cd scripts` 后 `npm run <name>`;每条脚本都先切回仓库根再执行):

| 命令 | 用途 |
|---|---|
| `gen:i18n` | 语料 → Rust 目录 + `assets/i18n`(改语料必须一起提交产物;加键要改脚本里的路径计数) |
| `lint:i18n` / `verify:i18n` | 语料缺陷登记 / Rust i18n 与 `i18next` 的 parity |
| `gen:identicon-features` / `verify:identicon` | 头像图形表再生成 / 与 `identicons-esm` 的 parity |
| `dump:vectors` | 从 npm 预言机重导 identicon/i18n 语料向量(CI 要求零 diff) |
| `gen:core-types` | Rust 枚举 → `app-web/vela-wallet/src/lib/*/generated`(CI 要求零 diff) |
| `build:wasm` / `verify:wasm` | 重建 `rust/pkg-web` + `assets/wasm/vela_core_bg.<hash>.wasm`(**改过 `rust/` 下任何 Rust 源文件或 `Cargo.toml`,连注释都算,推送前必须重建**)/ 用发布产物回放语料 |
| `gen:launch` / `lint:launch` | 由启动动画场景生成代码 / 检查生成结果是否最新 |
| `check:expo-residue` | Expo 残留检查(删掉的路径、根目录 npm 文件、依赖、CI 步骤、文档里的死命令) |

门禁(提交前跑自己改过的部分):

| 部分 | 命令 |
|---|---|
| app-web | `bun run check && bun run lint && bun run test:unit -- --run && bun run build`;e2e:`bun run test:e2e`(起真实 worker,截图落在 e2e 的 __screenshots__ 目录,生成物,不入库) |
| rust(核心) | `cargo test --workspace --features vela-core/i18n-all,vela-core/dev-fixtures`(少了 feature 会红,见 ci.yml 注释) |

## 测试环境:Parallel Space

- Web:`/[locale]/parallel`。**唯一差异是签名密钥** —— 用固定的公开测试 P-256 密钥集替代真实 passkey,其余(地址推导、链上验签、全部界面)与生产一致(`app-web/vela-wallet/src/lib/dev/parallel-space.ts`);激活时全局紫色 PARALLEL SPACE 徽章(`ParallelSpaceBadge.svelte`)。(spec 111 D4 之后任何空间都没有 gas 赞助。)
- 核心测试:`vela-core` 的 `dev-fixtures` feature 提供同一密钥集的软件签名器(仅 `cargo test`)。
- **fixture 私钥是公开的,对应地址永远不能放真实资金。** 金标测试 Safe 见 `docs/PARALLEL-SPACE.md`。
- 真网只读巡检与真发钱的步骤:`docs/PARALLEL-SPACE.md`。

## 故障注入(Web)

浏览器控制台 `vela.help()`:`vela.failRpc/rateLimitRpc/slowRpc/flakyRpc/nullPrice/clear/status`(`app-web/vela-wallet/src/lib/services/fault-injection.ts`);控制台由 `localStorage['vela.dev.console']` 门控(`src/lib/services/dev-console.ts`)。

## getvela.app 子项目(官网 + API)

```bash
cd app-web/getvela.app
bun install
# spec 081 删掉五条 Alchemy/Pimlico 代理路由后,本地开发官网不再需要任何 key。
# 只有想真实提交 bug-report 才建 .dev.vars 并填 GITHUB_BUG_TOKEN;
# 不填时该路由返回 503 not_configured,客户端会回退到预填 GitHub URL——这正是要测的分支。
bun run dev                      # SvelteKit dev
bunx wrangler deploy             # 部署(需 Cloudflare 账号;生产密钥用 wrangler secret put)
```

类型检查用它自己的 `bun run check`(需先 `svelte-kit sync` 生成 `$types`)。

## 数据存储(本地)

- Web:钱包记录在 IndexedDB(库 `vela`、store `kv`,`app-web/vela-wallet/src/lib/services/storage.ts`),键前缀 `vela.*`:`vela.accounts`(仅公开数据:credentialId/地址/公钥)、`vela.transactionHistory`、`vela.customTokens`、`vela.networkConfig` 等;onboarding 的四个键与 `vela.serviceEndpoints` 留在 localStorage。清空重置:设置 → 存储,或浏览器清站点数据。
- **无私钥、无助记词** —— 密钥在平台 passkey 或安全钥匙里;清掉本地数据后,在「添加钱包」里输入钱包地址,再用任意一把创始钥匙断言即可找回(钱包须已在以太坊上激活;单钥匙钱包与 spec 111 之前创建的老钱包例外,见 01「关键数据流」)。
