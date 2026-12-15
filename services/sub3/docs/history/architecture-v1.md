# sub3 系统架构（v0.10）

> 来源：`draft.md`（2026-10-27）、WalletPair Core v2 / EVM 规范（`/Volumes/data/production/walletpair/spec`）、PeerConnect v1 规范（`/Volumes/data/production3/peerconnect/SPEC.md`）。
> 域名：`sub3.dev`。标 ⚠️ 的是需要上链/上手验证的事实。
>
> | 版本 | 变更 |
> |---|---|
> | v0.2–v0.3 | 不做 SDK，只有文档；加入手机钱包 dApp 浏览器里的桥接页 |
> | v0.4–v0.6 | 传输层按 PeerConnect v1 自己实现（只做两人房间）；登录、付款做成托管页；只部署两个服务 |
> | v0.5–v0.7 | 尝试过"开发者不上链"的几种方案：域名上的 `sub3.json`、按价格派生的 planKey、开发者签名、sub3 签名授权。每一种都要额外证明"这个计划是谁的、什么价格"，各有漏洞（冒名、改价后老用户失效、换域名失效、要保护签名私钥），全部放弃 |
> | **v0.8** | **开发者在 sub3.dev 用钱包登录，直接在链上创建产品和计划。** 合约自己记录产品的 owner、收款地址和价格，不再需要 `sub3.json`、域名验证、签名私钥或数据库。合约同时维护统计数据和分页列表，供开发者后台直接读链。合约已实现，43 个测试通过 |
> | **v0.9** | **订阅与可重复购买的积分包共存。** sub3 记录并验证购买凭证，开发者后端管理额度、积分余额与扣减；详见 §15。旧合约能力不变，新部署通过显式能力标记开启积分包 |
> | **v0.10** | **公开环境仅支持 Arc 主网和 Arc 测试网沙盒**，支付与登录按环境隔离；确定同账号全价重开周期的升级规则，升级功能仍待实现，见 [UPGRADES.md](UPGRADES.md) |

---

## 1. 需求

**一句话**：sub3 是一个链上的、极简的 Stripe。开发者在 sub3.dev 用钱包登录，在链上创建产品和订阅计划，然后把一段提示词交给 agent，就能给自己的网站或应用接入 **钱包登录 + 订阅支付 + 订阅状态查询**。用户付的稳定币扣掉手续费后，**在同一笔交易里**直接进开发者钱包。

| 维度 | 需求 |
|---|---|
| 网络 / 代币 | Arc Mainnet（5042）·USDC 用于正式环境；Arc Testnet（5042002）·测试 USDC 用于隔离沙盒 |
| 定价 | 最低 $0.10；手续费 1% + $0.05（$0.10 时占 51%，有意如此） |
| 续费 | 只有手动续费，不自动扣款 |
| gas | 都由各自付：开发者付创建产品的 gas，用户付付款的 gas。不做代付 |
| 开发者 | sub3.dev 钱包登录（没有账户系统）→ 链上创建产品 → 复制提示词给 agent |
| 开发者后台 | sub3.dev 上的纯前端，所有数据直接读链 |
| 终端用户 | 用手机 EVM 钱包扫码登录和付款。钱包侧消息遵循 **WalletPair v2**；传输层由 sub3 按 **PeerConnect v1** 自己实现 |
| 交付形式 | 不做 SDK，开发者接入只靠文档（`llms.txt` + 接口说明） |
| 后端 | Rust，部署到 Cloudflare Workers |
| 状态查询 | 免费、无鉴权的公开接口；也可以直接读链 |

---

## 2. 设计原则

1. **链上是唯一的真相**：产品、计划、价格、收款地址、订阅、统计都在合约里。sub3 后端只做读取、验签、缓存，没有数据库。
2. **谁的产品由链上 owner 决定**：只有产品 owner 能改价格和收款地址，任何人都只能按链上的价格付款。
3. **合约不托管资金**：付款在一笔交易里拆分给收款地址和 treasury，合约余额恒为 0。
4. **合约不可升级、费率写死**：可变的只有 treasury 地址（由 treasury Safe 控制）。
5. **接入只需要打开 URL 和调 HTTP**：扫码、加密通道、和钱包对话、选链、付款都在 sub3 的托管页里完成。
6. **只用标准**：钱包侧只用 WalletPair Core + `eip155` 函数（EIP-191 / 712 / 1193 / 5792 / 6963）。
7. **自己掌握全部基础设施**：relay、传输层、托管页都由 sub3 自己实现和部署，不依赖 peerconnect.dev。

---

## 3. 系统总览

```text
 开发者                                  ① 网站  sub3.dev（SvelteKit，纯前端）
 ┌──────────────────────────┐          ┌──────────────────────────────────────────┐
 │ 浏览器：sub3.dev/dashboard│─────────▶│ /dashboard  开发者后台：钱包登录、创建产品、 │
 │  钱包登录、创建产品         │          │             改价格、看统计（全部直接读链）   │
 └──────────────────────────┘          │ /login      用户登录（WalletPair DApp 端） │
 开发者的产品（任意语言）                  │ /checkout   用户付款（WalletPair DApp 端） │
 ┌──────────────────────────┐ 弹窗/重定向│ /connect    手机桥接页（WalletPair Wallet 端，│
 │ 打开 /login、/checkout    │─────────▶│             在钱包 dApp 浏览器里运行）       │
 │ 服务端：验 JWT、查状态      │◀─────────│ 落地页、文档、llms.txt                      │
 └────────────┬─────────────┘   回调    └────────┬──────────────────┬──────────────┘
              │ HTTPS                            │ HTTPS            │ WebSocket
              ▼                                  ▼                  ▼
 ┌────────────────────────────────────────────────────────────────────────────────┐
 │ ② 服务端  api.sub3.dev（Rust workers-rs，一个 Worker）                             │
 │   /v1/status  /v1/auth  /v1/rpc  /v1/chains  /v1/products …   HTTP API（无数据库）  │
 │   /relay/v1/<room_id>   两人房间 relay：每个房间 ID 一个 Durable Object（Hibernation）│
 └──────────────────────────────────┬─────────────────────────────────────────────┘
                                    │ eth_call（只读）
                                    ▼
 ┌────────────────────────────────────────────────────────────────────────────────┐
 │ Sub3Checkout 合约（4 条链同一地址）                                                │
 │   产品注册表 · 计划 · 订阅区间 · 统计与分页列表                                       │
 │   付款：payer ──net──▶ 产品 payTo   ──fee──▶ treasury                               │
 └────────────────────────────────────────────────────────────────────────────────┘
```

| | 目录 | 内容 | 技术 | 部署 |
|---|---|---|---|---|
| ① 网站 | `website/` | 落地页、文档、`llms.txt`；开发者后台 `/dashboard`；托管页 `/login`、`/checkout`、`/connect` | SvelteKit（已有脚手架），传输层用 `server/pair` 编译出的 wasm | `sub3.dev` |
| ② 服务端 | `server/` | HTTP API（§8）+ relay（§5），同一个 Worker | Rust `workers-rs`；relay 用 Durable Object + WebSocket Hibernation | `api.sub3.dev` |
| 合约 | `contracts/` | Sub3Checkout | Solidity 0.8.30 + Foundry + OpenZeppelin 5.4 | 开通的每条链，同一地址 |

**sub3 不做的**：SDK、发布的包、钱包（不保管私钥、不签名）、账户系统、数据库、签名私钥、group / 多人房间、免 gas 代付、自动扣款。

---

## 4. 合约：Sub3Checkout（`contracts/src/Sub3Checkout.sol`）

### 4.1 数据模型

```text
产品 Product   productId = keccak256(abi.encode(创建者地址, salt))
  owner        只有 owner 能改产品和计划；两步转移（transferProductOwnership → acceptProductOwnership）
  payTo        收款地址，owner 随时可改
  name         ≤ 64 字节

计划 Plan      planId = 开发者自选的 bytes32，约定为 keccak256("pro") 这样的计划标识
  price        每期价格，6 位小数 USD，≥ $0.10
  period       每期秒数；0 = 一次性买断（永久）
  active       是否在售；停售不影响已有订阅
  name         ≤ 64 字节；每个产品最多 32 个计划

订阅 Subscription  按 (productId, planId, 用户) 记录一个区间 [start, end)
  只有 start ≤ now < end 时才算有效
```

- **同一个钱包、同一个 salt，在每条链上得到的 productId 都相同**，所以跨链查询状态时用的是同一个 ID。
- **改价格、改周期、换收款地址都不影响老用户**：订阅按 `(productId, planId, 用户)` 记录，和价格、收款地址无关。
- 和域名无关，所以换域名也不影响任何东西。

### 4.2 接口

```solidity
// 开发者
function createProduct(bytes32 salt, address payTo, string name, PlanInput[] plans) returns (bytes32 productId);
function setProduct(bytes32 productId, address payTo, string name);                   // onlyProductOwner
function setPlan(bytes32 productId, bytes32 planId, uint96 price, uint32 period, bool active, string name);
function transferProductOwnership(bytes32 productId, address newOwner);
function acceptProductOwnership(bytes32 productId);

// 用户
function subscribe(bytes32 productId, bytes32 planId, uint16 periods, address beneficiary,
                   uint96 expectedPrice, uint32 expectedPeriod, uint64 notBefore, bytes32 orderId)
    returns (uint64 startsAt, uint64 expiresAt);
function subscribeWithPermit(..., uint256 deadline, uint8 v, bytes32 r, bytes32 s);   // EIP-2612

// 查询
function getProduct(bytes32) view returns (owner, pendingOwner, payTo, name);
function planIdsOf(bytes32) view returns (bytes32[]);
function getPlan(bytes32, bytes32) view returns (price, period, active, name);
function subscriptionOf(bytes32 productId, bytes32 planId, address user) view returns (uint64 start, uint64 end);
function isActive(bytes32 productId, bytes32 planId, address user) view returns (bool);
function quote(uint96 price, uint16 periods) pure returns (total, fee, net);

// 后台：统计与分页（列表按时间顺序，最新的在最后）
function globalStats() view returns (uint256 products, Stats totals);
function productStats(bytes32 productId) view returns (Stats);
function planStats(bytes32 productId, bytes32 planId) view returns (Stats);
function allProducts(uint256 offset, uint256 limit) view returns (bytes32[] page, uint256 total);
function productsOf(address owner, uint256 offset, uint256 limit) view returns (bytes32[], uint256);
function productsSubscribedBy(address user, uint256 offset, uint256 limit) view returns (bytes32[], uint256);
function subscribers(bytes32 productId, uint256 offset, uint256 limit) view returns (address[], uint256);
function payments(bytes32 productId, uint256 offset, uint256 limit) view returns (Payment[], uint256);

// sub3（合约 owner = treasury Safe）
function setTreasury(address);   // renounceOwnership 被禁用
```

`Stats` 只占一个存储槽：`revenue`（用户付的总额）、`fees`、`payments`（笔数）、`subscribers`（不同受益人数）。开发者实收 = `revenue - fees`。"当前有效订阅数"会随时间变化，链上不维护，由后台分页读取 `subscribers` 后用 `subscriptionOf` 计算。

### 4.3 规则

| 项 | 规则 |
|---|---|
| 金额 | `total = price × periods`；`fee = total / 100 + 50_000`（1% 向下取整，按笔收一次 5¢）；`net = total − fee` |
| 下限 | `price ≥ $0.10`；`1 ≤ periods ≤ 120`；买断时 `periods == 1` |
| 价格保护 | `subscribe` 必须带上用户同意的 `expectedPrice` 和 `expectedPeriod`，和链上计划不一致就回滚。owner 不能在用户付款前偷偷涨价 |
| 区间 | 生效中或预约中的区间：`end += period × periods`，`start` 不变。已过期或从未付过：`start = max(now, notBefore)`，`end = start + period × periods`。买断：`end = type(uint64).max`，从现在起生效，再买就回滚 |
| `notBefore` | 跨链续费用（§7.5）。区间要到 `start` 才生效，所以填得再晚也只是推迟自己买到的时间，换不来免费时长 |
| `orderId` | 每个付款人的 orderId 只能用一次，重试最多扣款一次（§6.4） |
| 资金流 | `transferFrom(payer → payTo, net)` + `transferFrom(payer → treasury, fee)`，合约不留余额 |
| 合约权限 | 合约 owner 只能改 treasury；没有 pause，不可升级；费率是 `constant`；代币地址是 `immutable` |

### 4.4 安全性检查（测试覆盖）

| 攻击或误用 | 结果 | 测试 |
|---|---|---|
| 直接调合约，用更低的价格或更长的周期 | `TermsChanged` 回滚 | `test_rejectsChangedTerms` |
| owner 在用户付款前涨价 | `TermsChanged` 回滚，用户不会多付 | `test_rejectsChangedTerms` |
| 冒充开发者，改别人产品的价格或收款地址 | `NotProductOwner` | `test_onlyProductOwnerManagesIt` |
| 用同一个 salt 创建"同名"产品 | 得到另一个 productId，和原产品无关 | `test_productIdIsDeterministicPerCreatorAndSalt` |
| `notBefore` 设到很远的将来 | 区间到 `start` 才生效，换不来免费时长 | `test_attack_farFutureNotBeforeGrantsNothingEarly`、`testFuzz_activeTimeNeverExceedsPaidTime` |
| 重复使用 orderId | `OrderUsed` | `test_orderIdCannotBeReused` |
| 资金守恒 | 付款人付出 = 收款地址 + treasury；合约余额恒为 0；统计和余额一致 | `testFuzz_splitConservesFunds`、3 个不变量测试 |
| permit 被抢先提交 | allowance 已经够时照常付款 | `test_subscribeWithPermitSurvivesFrontRunPermit` |

### 4.5 gas

`test/Gas.t.sol`（`forge test --match-contract GasTest --isolate -vv`），产品已经有过付款时测得的执行 gas（不含 21k 交易基础费）：

| 操作 | gas | Ethereum 主网（1 gwei，ETH $3000） |
|---|---:|---:|
| 新用户第一次付款 | ≈ 278k | ≈ $0.9 |
| 续费 | ≈ 167k | ≈ $0.55 |
| 创建产品（含 2 个计划） | ≈ 380k | ≈ $1.2 |

大部分开销来自后台需要的统计和付款记录（每笔 2 个存储槽）。此处为历史 gas 基准，不作为 Arc 的实际费用报价。积分包版本合约约 17.5 KB（上限 24 KB）。

### 4.6 链与代币

| 网络 | 用途 | CAIP-2 | USDC ERC-20 地址 | gas |
|---|---|---|---|---|
| Arc Mainnet | 正式使用 | `eip155:5042` | `0x3600000000000000000000000000000000000000` | USDC |
| Arc Testnet | 沙盒测试 | `eip155:5042002` | `0x3600000000000000000000000000000000000000` | 测试 USDC |

网络参数以 [Arc 官方文档](https://docs.arc.io/arc/references/connect-to-arc) 为准。
USDC ERC-20 接口为 6 位小数，原生 gas 计量为 18 位；两种接口使用同一余额，不能相加。
生产 API 通过 `SUB3_ENVIRONMENT=production` 只允许主网，沙盒通过 `sandbox` 只允许测试网；
主网与测试网的支付、订阅、积分、订单和登录 issuer 不合并。
钱包在登录签名前切到对应 Arc 网络，服务器也校验签名消息的 Chain ID。其他公开网络不启用。

### 4.7 部署

`contracts/script/Deploy.s.sol`：用一个全新 EOA，在每条链上都以 nonce 0 部署，所以各链合约地址相同（CREATE 地址只取决于部署者和 nonce）。脚本内置断言，已在本地 anvil 上验证：
- 部署者已经用过（nonce ≠ 0）就拒绝，否则各链地址会不一致；
- treasury 在目标链上没有代码，或者 Safe 的 threshold / owner 数对不上，就拒绝（测试网可以用 `ALLOW_EOA_TREASURY=true` 跳过）。

**已部署**

| 网络 | Sub3Checkout | 代币 | 部署交易 |
|---|---|---|---|
| Arc Testnet（5042002） | `0xCC327d39B93510595acdcf32a17e4ec6cb61A418` | USDC `0x3600…0000`（6 位，支持 EIP-2612） | `0xf857da2a51ce76063b14d42695a4b692a392d9d16344c86c45a6de989d94d32d` |

部署者 `0x6f1E2b851dEDc83A783539d1fDbD3c73D55ca37e`（私钥在 `contracts/.env`，不提交）。它在其他链上的 nonce 仍是 0，所以在其他链上部署时，合约也是这个地址。冒烟测试（2026-10-27）：在 Arc 测试网上创建产品、approve、subscribe，经 API 查询为 active；$0.10 的付款给 treasury 带来 $0.051 的手续费。

**treasury = owner = `0xEf33771897CadcA768DE0e267dE4c328EBA0f7De`**。2026-10-27 查到的链上状态：

| 网络 | 状态 |
|---|---|
| Ethereum | Safe v1.5.0，2-of-3 |
| Base、Tempo | 没有代码（Safe 未部署） |
| Arc | 主网未查到（公开 RPC 地址待确认）；**Arc Testnet 上已存在**，v1.5.0、2-of-3，owner 与 Ethereum 上相同 |

主网上线前，要先用 Safe Wallet 的"添加网络"把这个 Safe 部署到同一地址，并确认 owner 和 threshold 一致；部署不了的链就换一个 treasury 地址。

---

## 5. 传输层：在 sub3 里实现 PeerConnect v1（两人房间）

### 5.1 范围

照 `peerconnect/SPEC.md` 实现，**和 PeerConnect v1 的线上格式保持一致**。这样 sub3 满足 WalletPair Core 的前提（消息走 PeerConnect v1），也能用 peerconnect 的测试向量验证实现。

| 实现 | 不实现 |
|---|---|
| 房间：room secret、invite ID / pair ID 推导、邀请格式、房间记录 | `GROUP.md` 的全部内容：多人 group、QUIC / WebTransport、语音、视频 |
| relay 协议：HELLO / JOIN / PRESENCE、两个座位、新连接替换旧连接（4409）、转发、keepalive、关闭码 | FFI 绑定、Linux / Docker 版 relay、其他语言的客户端 |
| 握手：`Noise_IKpsk1_25519_ChaChaPoly_SHA256`、身份固定、配对 | 发布 npm / crates 包 |
| 消息流：分块、编号、ACK、断线续传、流控窗口、结束房间；重连循环、从 invite ID 换到 pair ID | |

**进度**：`server/pair` 已经从 peerconnect（commit `91811e0`）移植了两人房间部分，去掉了 group 相关的代码和关闭码。15 个测试全部通过，包括和 snow 的 Noise 实现逐字节比对，以及 PeerConnect v1 测试向量（`server/pair/test-vectors/v1.json`）。

### 5.2 代码结构

```text
server/
├── Cargo.toml          # Rust workspace
├── wrangler.toml       # 一个 Worker：路由、Durable Object（Room）、secrets
├── src/
│   ├── lib.rs          # 入口：/relay/* 升级为 WebSocket 交给 Room DO，其余交给 API 路由
│   ├── relay.rs        # Room DO：JOIN 验签、两个座位、PRESENCE、转发、关闭码；
│   │                   #   ping/pong 用 setWebSocketAutoResponse，不唤醒 DO；超时用 DO alarm
│   └── api/            # status、auth、rpc、chains、products、quote
├── pair/               # 传输层核心库，不含 IO（已完成）
└── pair-wasm/          # 给浏览器用的 wasm-bindgen 接口；WebSocket IO 在 JS 一侧
```

relay 挂在 `/relay` 下，所以邀请里的 relay 地址是 `wss://api.sub3.dev/relay`。每个房间是独立的 Durable Object，API 请求不经过 DO。

### 5.3 一致性验证

- 复现 PeerConnect v1 测试向量的每一个字节（已通过）。
- 本地 CI 互通测试：sub3 的客户端连 peerconnect 的参考 relay，peerconnect 的参考客户端连 sub3 的 relay。
- 移植 peerconnect 的故障模拟测试：丢弃配对确认、配对中途重启邀请方、4409 替换、relay 重启。

---

## 6. WalletPair：sub3 在两端各实现一个角色

### 6.1 角色

| WalletPair 角色 | 由谁实现 | 运行在哪里 |
|---|---|---|
| DApp 端（inviter） | `sub3.dev/login`、`/checkout`、`/dashboard` | 电脑（或手机）浏览器里的 sub3 页面。它服务很多个开发者站点，所以**每个请求都带 `origin`**（Core §3.1） |
| Wallet 端（joiner） | `sub3.dev/connect` 桥接页 + 钱包本身 | 手机钱包的 dApp 浏览器。桥接页负责协议，私钥、确认、签名、广播由钱包完成 |
| Relay | `wss://api.sub3.dev/relay` | Cloudflare |

### 6.2 DApp 端托管页

- **配对只做一次，所有站点共用**：房间记录保存在 `sub3.dev` 的 `localStorage` 里（弹窗是顶层页面，不受第三方存储分区影响）。
- **按站点授权**（Core §8 Origins）：某个站点第一次使用已有会话时，托管页先在电脑上询问"允许 app.example 使用你的钱包会话吗？"。
- **`origin` 取自浏览器**：弹窗模式取 `postMessage` 的 `event.origin`；重定向模式取 `return` URL 的 origin。SIWE 的 `domain`、手机上显示的来源都用这个值。
- 只读调用（余额、`getPlan`、`subscriptionOf`、模拟、回执、gas 估算）走 `api.sub3.dev/v1/rpc`（EVM §3）。
- 页面在手机上直接打开、而且已经有注入钱包（EIP-6963）时，直接用这个钱包，不走传输层。

### 6.3 二维码与桥接页（`/connect`）

二维码内容是 sub3 自己的 https 链接，配对邀请放在 fragment 里：

```text
https://sub3.dev/connect#<PeerConnect 邀请：wss://api.sub3.dev/relay#q3V0…，做 URL 编码>
```

这是 sub3 自己的约定，不改动 WalletPair 规范。
- 用钱包 App 自带的扫码器扫：直接在 dApp 浏览器里打开桥接页（⚠️ 需要逐个钱包验证）。
- 用系统相机扫：会在普通浏览器里打开，桥接页提示用钱包 App 扫码，或者把链接复制到钱包的 dApp 浏览器里。
- invite 放在 fragment 里，不会发到服务器；读出后立刻用 `history.replaceState` 抹掉。
- **支持所有注入式钱包**：通过 EIP-6963 发现 provider，发现多个就让用户选，一个都没有时回退到 `window.ethereum`。

### 6.4 桥接页要满足的 Wallet 端规范

| 规范条款 | 做法 |
|---|---|
| §4.1 连接确认 | 显示请求来源（`origin`）和 DApp 的 name / icon；用户批准后调 `eth_requestAccounts`，返回 state |
| §4.3 `state` 事件 | 监听 `accountsChanged` / `chainChanged`，有变化就发送完整 state；页面重新加载后也发一次 |
| §8 Inputs | 桥接页不自己解释要签的内容，交给钱包按字节解码展示 |
| §6 不重复执行 | 每个有副作用的请求，转发给钱包**之前**先在 `localStorage` 记下"进行中 + id"，拿到结果后写入响应；重复的 id 直接重放记录 |
| §6 的缺口 | `eth_sendTransaction` 由钱包广播，桥接页没法在广播前拿到 hash；页面中途被杀时结果未知，返回 `-32603`。**由合约的 `orderId` 兜底**：托管页用同一个 orderId 重试，链上最多成功一次 |
| EVM §2 切链 | 转发 `wallet_switchEthereumChain`；收到 4902 时托管页发 `wallet_addEthereumChain`（对应 Arc 环境的参数由 API 提供） |
| §8 Resources | 同时等待用户处理的请求不超过 N 个，超出返回 `-32005` |
| §2.4 会话结束 | room 关闭时删除房间记录和响应记录 |

**移动端限制**：dApp 浏览器切到后台通常会被挂起，桥接页必须在前台才能处理请求。请求在电脑端排队，桥接页回到前台、重连后按顺序处理。

---

## 7. 开发者流程与接入协议

### 7.1 在 sub3.dev 创建产品（`/dashboard`）

1. 用钱包登录：扫码连接手机钱包，或者直接用浏览器插件钱包。没有账户系统，后台只是"连上了哪个钱包"。
2. 选择要开通的网络（一个或多个），填产品名、收款地址、计划（名称、价格、周期）。
3. 每条选中的链发一笔 `createProduct` 交易，gas 由开发者付。同一个钱包 + 同一个 salt，各链的 productId 相同。
4. 以后可以在后台改价格、停售计划、换收款地址、在新的链上开通、把产品转给别的钱包。
5. 后台显示的数据全部直接读链：产品列表（`productsOf`）、总收入和手续费（`productStats`）、每个计划的数据（`planStats`）、付款记录（`payments` 分页）、订阅者及其状态（`subscribers` + `subscriptionOf`）。多条链的数据在前端汇总。
6. 后台生成提示词：

```text
Add Sub3 wallet login and paid subscriptions to this project.
Read and follow https://sub3.dev/llms.txt.
Product: 0x<productId>
Plans: pro
Lock behind "pro": <描述要付费的功能>
```

### 7.2 登录

```text
https://sub3.dev/login?v=1&nonce=<可选，开发者自己生成的随机串>&statement=<可选>&return=<可选>
```

| 模式 | 适用 | 结果怎么回来 |
|---|---|---|
| 弹窗（推荐用于网页） | 前端 `window.open(url)` | 托管页先给 opener 发 `{type:"sub3:ready"}`；opener 回 `{type:"sub3:login", ...}`；完成后托管页把结果 `postMessage` 给 `event.origin` |
| 重定向 | 服务端渲染的网站 | 跳回 `return#sub3=<base64url(JSON)>`，用 fragment，结果不进服务器日志 |
| 原生 App / CLI | 任意语言 | 打开系统浏览器，`return` 填 `http://127.0.0.1:<port>/cb` 或自定义 scheme（RFC 8252） |

结果：

```json
{
  "address": "0xd8da…6045",
  "siwe": { "message": "app.example wants you to sign in…", "signature": "0x…" },
  "token": "eyJ…"
}
```

- **SIWE 消息的 `domain` 是 `sub3.dev`，开发者站点的 origin 写在 `Resources` 里**：签名发生在 `sub3.dev/connect` 页面上，如果 `domain` 写开发者的域名，MetaMask 等钱包会提示"签名的域名和当前网页不一致"的钓鱼警告。这相当于"用 sub3 登录 app.example"。消息格式：

  ```text
  sub3.dev wants you to sign in with your Ethereum account:
  0xAbC…（EIP-55）

  Sign in to https://app.example with sub3.

  URI: https://sub3.dev/login
  Version: 1
  Chain ID: 8453
  Nonce: <64 位十六进制，来自 /v1/auth/nonce>
  Issued At: 2026-10-27T15:06:40Z
  Resources:
  - https://app.example
  ```
- `token` 是 sub3 签发的 JWT（EdDSA，`iss` = `https://sub3.dev`，`sub` = 小写地址，`aud` = `Resources` 里的站点 origin，7 天）。开发者后端用任意 JWT 库加 `https://api.sub3.dev/.well-known/jwks.json` 验证，并检查 `aud`。JWT 签名私钥只证明"这个地址登录过这个站点"，和资金无关，可以随时轮换（JWKS 带 `kid`）。
- 不想信任 sub3 的话，可以直接验证 `siwe`：检查 `domain` 是 `sub3.dev`、`Resources` 的第一项是自己的 origin、nonce 是自己发出的，再验 EIP-191 签名（合约钱包用 ERC-1271）。

### 7.3 付款

```text
https://sub3.dev/checkout?v=1&product=0x<productId>&plan=pro&periods=1&user=<可选，受益地址>&return=<可选>
```

- 托管页从链上读取产品名、收款地址、计划价格和周期，以及产品开通了哪些链；读取用户在这些链上的余额，让用户选网络。**链接里没有价格和收款地址，改链接参数也改不了。**
- 结果：`{ txHash, chainId, productId, planId, expiresAt }`。**开发者必须以 `/v1/status` 或链上数据为准**，回调只是通知"可以去查了"。
- `user` 不填时受益人就是付款钱包；填了而且不一样时，托管页醒目提示"你在为另一个地址付款"。
- 续费就是再打开一次付款链接。

### 7.4 托管页内部的付款步骤

```mermaid
sequenceDiagram
  participant H as sub3.dev/checkout（DApp 端）
  participant W as /connect 桥接页 + 手机钱包
  participant A as api.sub3.dev
  participant C as Sub3Checkout
  H->>A: /v1/rpc 读产品、计划、各链余额、gas 估算；/v1/status 拿跨链到期时间 → notBefore
  H->>H: 显示结账界面：产品、收款地址、价格、手续费明细，用户选网络
  H->>W: wallet_switchEthereumChain（4902 时 wallet_addEthereumChain）
  H->>W: wallet_getCapabilities
  alt 支持 EIP-5792 原子批次
    H->>W: wallet_sendCalls [approve(精确金额), subscribe]
  else 代币支持 permit
    H->>W: eth_signTypedData_v4(Permit) → eth_sendTransaction(subscribeWithPermit)
  else 兜底
    H->>W: eth_sendTransaction(approve 精确金额) → eth_sendTransaction(subscribe)
  end
  W-->>H: tx hash
  H->>A: /v1/status?…&tx=（等回执、清缓存）
  H-->>H: 把结果回调给开发者站点
```

硬性要求：只请求精确金额的 approve；`subscribe` 带上展示给用户的 `expectedPrice` / `expectedPeriod`；发交易前先 `eth_call` 模拟；交易的 `chainId` 填当前链；orderId 重试时复用同一个。

### 7.5 状态查询

```text
GET https://api.sub3.dev/v1/status?product=0x<productId>&plan=pro&user=0x<address>
```

```json
{
  "product": "0x…", "plan": "pro", "user": "0x…", "active": true, "expiresAt": 1767225600,
  "chains": {
    "eip155:8453": { "start": 1764633600, "end": 1767225600 },
    "eip155:5042": null
  },
  "partial": false, "checkedAt": 1764633600
}
```

**跨链合并**：每条开通的链各有一个区间，区间首尾相接或重叠就连起来：

```text
cur = now
repeat:
  对每个 start ≤ cur < end 的区间：cur = max(cur, end)
until cur 不再变化
active = cur > now；expiresAt = active ? cur : 0
```

公开环境各只有一个 Arc 网络，主网和测试网不合并。通用区间合并逻辑保留用于同一网络的新旧合约兼容：旧合约还剩 20 天时，新的续费从旧到期日开始。

**直接读链**：文档同时给出 `subscriptionOf` 的 ABI、合约地址和各链 RPC，按上面的方法合并即可；只开通一条链时直接调 `isActive`。sub3 宕机时开发者照样能查。

### 7.6 文档里必须强调的规则

- **只在前端检查订阅可以被绕过**：项目有后端时，付费内容必须在服务端用 JWT + `/v1/status`（或直接读链）校验。
- 订阅的判断依据是 `(productId, planId, 用户)`，**不要**用"这个用户有没有给我的收款地址付过钱"来判断。
- 到期前给用户一个"续费"入口，也就是再打开一次付款链接。

---

## 8. 公开 API（`api.sub3.dev`，无数据库）

所有接口免费、无鉴权、CORS `*`，按 IP 限流。

| 路由 | 用途 |
|---|---|
| `GET /v1/status`、`POST /v1/status/batch` | 订阅状态（§7.5） |
| `GET /v1/products/{productId}` | 各链上的产品信息和计划，汇总成一份（给托管页、后台和 agent 自检用） |
| `GET /v1/quote?price&periods` | total / fee / net |
| `GET /v1/chains` | 合约地址、代币地址、`wallet_addEthereumChain` 参数 |
| `POST /v1/rpc/{chainId}` | 只读 JSON-RPC 代理，方法白名单：`eth_call`、`eth_getBalance`、`eth_blockNumber`、`eth_chainId`、`eth_estimateGas`、`eth_gasPrice`、`eth_maxPriorityFeePerGas`、`eth_feeHistory`、`eth_getTransactionReceipt`、`eth_getTransactionByHash` |
| `POST /v1/auth/nonce`、`POST /v1/auth/verify` | SIWE → JWT（nonce 无状态：HMAC(时间戳‖随机数)，5 分钟有效；合约钱包走 ERC-1271，仅在签名指定且属于当前 Arc 环境的链验证；尚未部署的账户（ERC-6492）暂不支持） |
| `GET /.well-known/jwks.json` | JWT 公钥 |

Worker 的变量 `SITE_ORIGIN`：托管登录页所在的站点（生产为 `https://sub3.dev`，测试网为 workers.dev 上的站点）。SIWE 的 `domain`、`URI` 和 JWT 的 `iss` 都由它决定，网站从 `/v1/auth/nonce` 读取，不写死。状态查询的缓存按 `(product, plan, user)` 分键，带 `tx=` 的查询会刷新它，所以付款后开发者的第一次查询就能看到结果。

Worker 的 secrets：`RPC_<chainId>`（逗号分隔，按顺序尝试）、`AUTH_SECRET`（nonce 的 HMAC 密钥）、`JWT_KEYS`（`[{"kid","seed"}]`，第一个用来签名，全部都发布到 JWKS，所以轮换时旧 token 在旧 key 下架之前仍然有效）。

实现要点：各链并行 `eth_call`；某条链失败时返回 `partial: true`（文档建议默认 fail-closed）；CF Cache 存 30 秒，带 `tx=` 时等回执再清缓存；每条链配主备两个 RPC。

---

## 9. 费用模型

| 价格 | 手续费 (1% + 5¢) | 开发者到手 | 费率 |
|---:|---:|---:|---:|
| $0.10 | $0.051 | $0.049 | 51% |
| $1.00 | $0.06 | $0.94 | 6% |
| $5.00 | $0.10 | $4.90 | 2% |
| $20.00 | $0.25 | $19.75 | 1.25% |

按笔收费，一次买 N 期只收一次 5¢。手续费从开发者那份里扣，用户付的就是标价，gas 另付。

---

## 10. 安全

| 威胁 | 对策 |
|---|---|
| 少付钱、改价格、改收款地址 | 价格和收款地址只来自链上产品，只有 owner 能改；`subscribe` 校验 `expectedPrice` / `expectedPeriod`（§4.4） |
| 冒名开发者 | 冒名者只能建一个自己的产品（另一个 productId），和原产品无关。这就是普通的钓鱼，托管页显示产品名、收款地址和请求来源 |
| 重复扣款 | 合约 `orderId` + WalletPair §6 的 id 机制 |
| 合约漏洞 | 不托管资金、不可升级；单元测试 + fuzz + 不变量测试；上线前审计 |
| 开发者钱包被盗 | 攻击者可以改价格、把收款地址改成自己的、转走产品。和任何钱包被盗一样；建议收入较多的开发者用 Safe 多签作产品 owner |
| 钓鱼站点冒充登录 | SIWE domain、手机端显示的来源、JWT `aud` 都绑定浏览器给出的 origin |
| **`sub3.dev` 被注入恶意脚本** | 托管页和桥接页能向用户钱包发起请求，房间记录存在这个 origin 下，所以**整个 sub3.dev** 都按高安全标准对待：全站严格 CSP（`script-src 'self'`，`connect-src` 只允许 `https://api.sub3.dev` 和 `wss://api.sub3.dev`），不加载任何第三方脚本，依赖锁定版本，构建可复现 |
| treasury 私钥泄露 | 只影响已经收到的手续费；owner Safe 可以把 treasury 换成新地址 |
| 传输层实现出错 | PeerConnect 测试向量 + 互通测试 + 故障模拟。资金安全不依赖传输层：交易内容由钱包展示，参数由合约约束 |
| invite 泄露 | 只显示在屏幕上；放在 fragment 里，读完立即抹掉；配对后换到 pair ID |
| 公开 API 被滥用 | 缓存、按 IP 限流；数据本来就在链上 |
| relay 被滥用 | 按客户端地址限制连接数；每个房间一个 DO，问题只影响这个房间 |

---

## 11. 仓库结构

```text
sub3/
├── draft.md
├── ARCHITECTURE.md
├── contracts/          # Foundry：Sub3Checkout（已完成）
├── website/            # ① 服务：sub3.dev——落地页、给 agent 的接入指南（src/lib/docs/integration.md → /llms.txt）、/dashboard、/login、/checkout、/connect
└── server/             # ② 服务：api.sub3.dev——API + relay；pair/（已完成）、pair-wasm/
```

WalletPair 消息层（codec、dispatch、EVM 规则）参考 walletpair 仓库的 `walletpair-extension/src/lib/walletpair/*` 和 `src/wallet/*`，移植到 `website/src/lib/walletpair/`。

---

## 12. 分期

| 阶段 | 内容 | 状态 |
|---|---|---|
| **1 合约** | Sub3Checkout、测试、部署脚本 | ✅ 完成（43 个测试）；待测试网部署和审计 |
| **2 传输层** | `server/pair`、`pair-wasm`（输出到 `website/src/lib/pair/`）、relay（Durable Object） | ✅ 完成。端到端测试：sub3 客户端 ↔ sub3 relay，以及和 PeerConnect 参考客户端互通（`server/tests/`） |
| **3 API** | status、products、quote、chains、rpc、auth（SIWE → JWT，含 ERC-1271） | ✅ 完成。13 个单元测试；在本地 anvil + `wrangler dev` 上端到端验证（`server/tests/auth.e2e.sh`） |
| **4 网站** | `/connect`、`/login`、`/checkout`、`/dashboard`、落地页 | ✅ 完成。浏览器端到端测试（`website/tests/e2e/flow.mjs`）：后台用浏览器钱包在链上创建产品 → 另一个 origin 的站点用文档里的弹窗代码登录，"手机"扫码、经过真实 relay 用 WalletPair 签名 → 付款（approve + subscribe）→ 状态 active → 后台看到这笔付款 |
| **5 文档** | `llms.txt`、接入文档、提示词生成 | ✅ 完成。`website/src/lib/docs/integration.md` 发布为 `/llms.txt`（给人看的说明就是首页，不另设文档页）；提示词由后台生成 |
| **6 测试网上线** | Arc Testnet：合约、`sub3-api-testnet`、`sub3-testnet`（workers.dev） | ✅ 完成。`website/tests/e2e/testnet.mjs` 在公网上用真实交易跑通全流程；待用真实手机钱包逐个验证 |
| **7 主网上线** | 各主网部署合约（先部署 treasury Safe）；`sub3.dev` 与 `api.sub3.dev` 路由 | 待做 |
| 以后 | webhook、更多统计视图 | — |

完成标准：在几个常见的注入式钱包里扫码登录并付款都能走通；用 2–3 种 agent 和技术栈，从粘贴提示词开始，只靠文档完成接入并收到第一笔款。

---

## 13. 风险

| 项 | 影响 |
|---|---|
| 钱包 dApp 浏览器的差异 | ⚠️ 逐个验证：扫码器能不能打开 https 链接、WASM 和 WebSocket 是否可用、切到后台后能保持多久、EIP-6963 / 5792 支持、能否添加 Arc 主网及测试网 |
| 桥接页必须保持在前台 | 体验上的主要短板 |
| PeerConnect v1 规范仍是草案 | 锁定 peerconnect commit `91811e0`；规范变了再决定是否跟进 |
| Arc 的代币与钱包特性 | 决定付款时能不能用 permit |
| 开发者要在每条链上有 gas | 在后台写清楚各链需要什么 gas 代币，以及大概要多少 |

---

## 14. 已定事项

| 事项 | 决定 |
|---|---|
| 产品与计划 | 开发者在 sub3.dev 用钱包登录后，**在链上创建**；按需开通网络，一个也行 |
| 开发者后台 | 纯前端，所有数据直接读链；合约提供统计和分页查询 |
| 手续费 | 1% + 5¢，$0.10 时占 51% 是有意的 |
| 续费 | 只有手动续费 |
| gas | 开发者、用户各付各的，不做代付 |
| 登录 / 付款 | sub3 托管页 |
| 传输层 | 自己实现，和 PeerConnect v1 线上格式保持一致；只做两人房间 |
| WalletPair | 不修改规范，不发布包 |
| 钱包 | 所有注入式钱包（EIP-6963），通过 `sub3.dev/connect` 桥接 |
| 网络 | 仅 Arc Mainnet·USDC（正式）与 Arc Testnet·测试 USDC（沙盒），两环境完全隔离 |
| 部署 | 两个服务：`website/`（sub3.dev）、`server/`（api.sub3.dev，API + relay） |
| treasury / 合约 owner | `0xEf33771897CadcA768DE0e267dE4c328EBA0f7De`（先完成 §4.7 的检查） |

## 15. 订阅与积分包（2026-11-11）

产品的计划列表现在包含订阅、永久买断、积分包。原有 Plan 和订阅 ABI 保持不变；
`creditsPerPack(productId, planId) > 0` 表示积分包，其 period 必须为 0。
同一部署内的计划不能在订阅与积分包之间转换。跨链和迁移时也应保留原计划类型，新增积分包使用新的 key。

- `createProductWithCredits` 在一次交易中创建混合计划；`setCreditPlan` 新增、编辑或停售积分包。
- `buyCredits` 接收 1–120 的包数、受益地址、预期价格和积分数、非零订单 ID。价格或积分变更会使旧报价失败。
  每笔付款仍按 1% + $0.05 分账且资金不托管。积分包不创建或延长订阅。
- 订单与订阅共用 `(payer, orderId)` 防重放。`creditPurchaseOf` 保存购买当时的 product、plan、受益人、
  包数、单价、每包积分、时间和区块高度；`creditOrdersOf` 按产品和受益用户分页列出订单，支持回调丢失后的恢复。
  订单中的数量和价格不受后续改价、停售、产品所有权转移影响。
- `GET /v1/purchases?chain&payer&order` 返回订单快照和确认深度；
  `GET /v1/purchases?chain&product&user[&offset&limit]` 返回购买历史。两者不缓存，不提供余额或扣减。
  `confirmed` 使用链配置的确认深度，默认 12、最少 1；确认数降低重组风险，不等价于最终性保证。
- 开发者后端验证身份、部署地址、产品、积分包和受益人后，在一个数据库事务中以
  `(chainId, contract, payer, orderId)` 为唯一键记录发放并增加余额。重复请求成功但不再增加余额。
  购买历史用于恢复回调丢失和重试待确认订单。订阅额度与额外购买积分分别记账，消耗采用原子扣减。
- `/checkout` 对积分包返回 `type: credits` 与订单标识。前端回调仅用于触发后端验证。
  查询失败后重试沿用订单；刷新后即使付款钱包余额不足，也能检查已成功的订单。

**部署迁移**：合约不可升级。链配置显式指定 `creditPacks: true` 才调用新 ABI；原部署默认 false。
将新地址设为 `contract`，旧地址放入 `legacyContracts`；支持积分的旧地址同时放入 `legacyCreditContracts` 以便分页补单，配置合适的 `purchaseConfirmations`。
独立订阅模式可使用相同 creator 和 salt 保持 ID 并承接旧到期时间；会员模式优先使用新产品 ID，旧权益的迁移需单独实现。后台只列主部署上的产品。
`/v1/status` 合并主部署和旧部署的订阅区间，旧部署读取失败同样标记 partial，续费可承接旧订阅到期时间。
不得移除仍需履约的旧合约（包括永久买断）。

运行 `website/tests/e2e/credits.mjs` 可在隔离的 Anvil、Worker 和浏览器中验证混合产品、反复购买、
零余额刷新后恢复、确认深度、历史订单、修改积分包后的历史凭证和旧合约续费。


## 16. 同账号立即升级的确定规则

详见 [UPGRADES.md](UPGRADES.md)。已确定全价购买新套餐、付款时重开周期、原订阅所有剩余时间和当期额度作废、额外购买积分保留；付款前必须明确展示并获得用户确认。降级和同档月/年切换在已付期限结束后购买，不预约扣款。

新合约通过 createMembershipProduct 显式启用，具有唯一有效套餐、单调递增 generation/revision、固定已购 period/tier；upgrade 原子全价替换并校验 revision 和目标条款。API /v1/membership 返回确认后的当前套餐和稳定 cycleId，收银台负责条款展示与显式确认。已有独立计划的 subscribe 不能充当升级。业务后端只同步明确的当前周期、幂等发放和原子扣减，不计算差价或旧权益折现。永久买断与旧合约订阅不能被隐式覆盖。


## 17. 可运行业务接入参考

[examples/README.md](examples/README.md) 提供 login、subscription、lifetime、credits、hybrid 五种模式。
不计量的订阅只查权威会员状态，不需要积分库；计量模式复用 SQLite 事务账本，包括幂等发放、持久补单游标、
待确认队列、原子预留、已知失败返还和跨周期隔离。浏览器回调只触发同步；业务后端负责实际余额。
/examples.txt 暴露白名单内的完整示例源码，dashboard 提示词指向它。
