# sub3 架构（v2）

> 给维护者看。对外约定以 [INTERFACES.md](INTERFACES.md) 为准，本文只解释"为什么这样设计、东西放在哪、改的时候注意什么"。
> 旧版设计与演进过程见 [history/](history/)。

## 1. 一句话

sub3 是链上的极简 Stripe：

- **开发者**注册一个永久商号，建产品，在产品下卖三类项目：档位订阅、买断、积分包。
- **用户**用稳定币付款。付款在**同一笔交易**里拆分给商户和 sub3 treasury，合约不托管资金。
- **开发者的应用**只需要打开 sub3 的托管页（登录、结账），再调一个 HTTP 接口（`/v1/access`）。

## 2. 设计原则

1. **链上是唯一的真相**：商号、产品、价格、会员、凭证、统计都在合约里。sub3 后端只做读取、验签和缓存，没有数据库。
2. **没有管理员**：合约没有 owner。treasury 在部署时写死为 sub3 的 Safe 多签，换签名人在 Safe 里完成。
3. **不托管资金**：合约余额恒为 0，由不变量测试保证。
4. **不可升级**：要改规则就部署新合约（新的 CREATE2 salt），旧合约永远可读。
5. **身份靠商号，不靠钱包**：handle 永久不变。钱包、收款地址、网站都可以换。防冒充靠域名验证（`/.well-known/sub3.json`），而不是靠 handle 本身。
6. **接入只要打开 URL、调 HTTP**：扫码、加密通道、选链、付款都在 sub3 的托管页里完成。
7. **只有手动续费**：不自动扣款，不代付 gas。

## 3. 系统总览

```text
 开发者（人在 /dashboard 建商号和产品；写代码的人或 agent 读 /docs、/llms.txt；/sub3.mjs CLI 仅作可选的自动化）
        │ 注册商号、建产品、看统计（钱包直接写链）
        ▼
 ┌──────────────────────────────── website/（sub3.dev，SvelteKit）──────────────────────────────┐
 │ /dashboard 商户后台   /login 登录托管页   /checkout 结账托管页   /connect 手机钱包桥接页        │
 │ /llms.txt  /examples.txt  /examples/*  /sub3.mjs                                         │
 └───────────────┬──────────────────────────────────────────────┬────────────────────────────┘
                 │ HTTPS                                         │ WebSocket
                 ▼                                               ▼
 ┌──────────────────────────────── server/（sub3.dev，Rust Worker）─────────────────────────────┐
 │ /v1/*  只读 HTTP API（access / orders / products / merchants / stats / quote / auth / rpc）  │
 │ /relay/v1/<room>  两人房间 relay（PeerConnect v1，一个房间一个 Durable Object）              │
 └───────────────┬──────────────────────────────────────────────────────────────────────────┘
                 │ eth_call（只读）
                 ▼
 ┌──────────────────────────────── contracts/（Sub3Checkout v2）────────────────────────────────┐
 │ 商号 → 产品 → 项目（Tier / Lifetime / Pack）· 会员 · 订单凭证 · 四级统计 · Paid 事件         │
 │ 付款：payer ──net──▶ 商号 payTo，──fee──▶ treasury（Safe）                                  │
 └──────────────────────────────────────────────────────────────────────────────────────────┘
```

**环境**

| 环境 | 链 | 地址 | 用途 |
|---|---|---|---|
| production | Arc 主网（5042） | https://sub3.dev | 正式 |
| sandbox | Arc 测试网（5042002） | https://sub3.dev/sandbox | 给接入方测试；代码永远和 production 是同一份 |
| staging | Arc 测试网（用 sandbox 的合约） | https://staging.sub3.dev/sandbox | 给我们自己：下一个版本发布前先在这里验证 |
| local | Arc 测试网（单独的一份合约，treasury 是测试 EOA，见 `deployments/local.json`） | http://localhost:5317 | 本地开发：`npm run dev` |
| （测试用） | 本地 Anvil | | 自动化 e2e 测试：`npm run dev -- --anvil`，从不接触公共链 |

production 和 sandbox 由**同一个 Worker、同一次构建**提供：`server/src/lib.rs` 按路径前缀 `/sandbox` 区分环境
（`server/src/api/scope.rs`），sandbox 读 `SANDBOX_` 开头的变量和密钥（网络、站点、登录签名密钥），所以 sandbox
的会话永远不会被当成 production 的。网站全部预渲染，`website/scripts/build-sites.mjs` 用同一份代码构建两次
（sandbox 的 base 是 `/sandbox`）合并成 Worker 的静态文件。合约地址在所有链上相同（`0x5F7c…dF7`）；会话、订单、
积分绝不跨环境共享。

## 4. 合约要点

完整规则见 INTERFACES.md §1，这里只记录设计取舍：

| 决定 | 原因 |
|---|---|
| 档位只有月价，年付 = 12 个月按 10 个月收费 | 开发者需要设置的东西最少，不会出现"年付比月付贵"的配置错误；额度周期统一为 30 天 |
| 一年 = 360 天 | 正好是 12 个额度周期，后端不用处理零头 |
| 同档续费任何时候都可以，任何人都可以代付 | 月付转年付不用等；代付最多让对方白得一段时间，构不成伤害 |
| 升档只能本人操作，旧档剩余时间作废，不按比例折算 | 规则简单，链上无需折算；由结账页醒目告知 |
| 降档、同级换档要等到期 | 没有"预约下一期"，就不需要存第二个区间 |
| 删除 `notBefore` | 旧版允许别人把受益人的会员推到未来，导致受益人自己付了钱也用不上（已用 PoC 证实）。v2 不存在未来才开始的区间 |
| 统计用 `unchecked` | 统计计数器溢出时只会回绕，绝不能阻止付款 |
| 所有资金流动只发一个 `Paid` 事件 | 索引器只要加总一种事件，就能得到全部收入 |
| 合约约 19.9 KB（上限 24 KB），optimizer_runs 200 | runs 从 10000 降到 200，体积减少 4 KB，gas 只多约 0.1% |
| 构造参数只有 treasury，代币由 Safe `initialize` 一次 | 同一份字节码在每条链上地址相同；初始化权限只给 Safe，防止有人在我们还没上的链上，抢先用"我们的地址"配一个假代币 |
| gas：新客户首次付款约 54 万，续费约 33 万 | 按 Arc 约 25 gwei 计算，约 $0.013 和 $0.008 |

## 5. 传输层与钱包协议

这一部分在 v2 中没有变化，细节见 [history/architecture-v1.md](history/architecture-v1.md) §5–§6：

- `server/pair` 是从 peerconnect `91811e0` 移植的两人房间实现（Noise_IKpsk1，测试向量 `server/pair/test-vectors/v1.json`）。
- `server/pair-wasm` 编译给浏览器使用。产物提交在 `website/src/lib/pair/`，修改 pair 后必须重新构建，并提交新产物。
- WalletPair v2：DApp 端是 `/login`、`/checkout`、`/dashboard`，Wallet 端是 `/connect` 桥接页。`origin` 一律取自浏览器，不信任站点自己声明的值。
- 钱包结果未知时（页面被杀等），用同一个 orderId 重试，合约保证最多成功一次。

## 6. 目录

```text
docs/            INTERFACES.md（sub3 Specification v1，英文冻结清单；网站 /spec、/spec.md 直接渲染它）· ARCHITECTURE.md（本文）· history/（旧设计、评审记录）
interfaces/abi/  Sub3Checkout.v2.json —— ABI 唯一来源，server / website / examples 都从这里读
deployments/     <chainId>.json —— 每个环境的地址、salt、部署交易
contracts/       Solidity + Foundry（src/ script/ test/）
server/          Rust Worker：src/api（HTTP API）、src/relay.rs、pair/、pair-wasm/
website/         SvelteKit：托管页、商户后台、接入文档（src/lib/docs）、scripts/dev.mjs（本地全栈）
examples/        node/（可运行的完整接入示例）、cli/sub3.mjs（管理 CLI，也作为 /sub3.mjs 对外提供）
tools/indexer/   事件索引器：从 Paid 等事件重建统计，并与链上统计对账
scripts/         仓库级检查（check-interfaces.mjs：ABI、部署地址与配置一致性）
```

## 7. 常见改动怎么做

| 要改什么 | 步骤 |
|---|---|
| 合约 | 部署前随便改。改完运行 `forge inspect Sub3Checkout abi --json > ../interfaces/abi/Sub3Checkout.v2.json`，同步 INTERFACES.md，CI 会对比 ABI。上主网后只能出 v3 |
| HTTP API | 只增不改（INTERFACES.md §0）。新增字段后同步 INTERFACES.md、`website/src/lib/api.ts` 和 `integration.md` |
| 接入文档 | `website/src/lib/docs/integration.md` 就是 `/llms.txt`。其中的代码片段必须与 `examples/` 里的文件逐字一致，有测试校验 |
| 部署合约 | `tools/deployer`（网页，EIP-6963 钱包、Safe 初始化、Blockscout 验证）或 `contracts/script/Deploy.s.sol`（CREATE2）→ 写入 `deployments/<chainId>.json` → 更新 `server/wrangler.toml` 的 `NETWORK` / `SANDBOX_NETWORK` → 运行 `node scripts/check-interfaces.mjs` |
| 发布 | `cd website && npm run deploy:staging`，在 https://staging.sub3.dev/sandbox 验证，再 `npm run deploy`（网站和 API 一起，两个环境一起） |
| 更换 treasury | 不改合约，在 Safe 内部更换签名人 |

## 8. 风险

- **USDC 拉黑 treasury Safe**：所有付款的手续费转账都会失败，只能部署新合约并迁移。概率很低，接受。
- **知名品牌 handle 被抢注**：handle 只是标识，不代表可信。付款页同时显示"已验证域名"，用户应当认域名。上线时 sub3 自己先注册 `sub3` 等保留 handle。
- **单一 RPC**：API 读链失败时返回 502 `unavailable`。文档要求接入方把它当作"未知"，不能当作"未付费"。
