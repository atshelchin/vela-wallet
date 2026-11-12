# sub3 约定接口（冻结清单）

本文件是 sub3 所有**对外约定**的唯一权威来源。合约、API、托管页面、示例和文档都以这里为准；代码与本文不一致时，按 bug 处理。

## 0. 变更政策（先读这一节）

| 级别 | 含义 | 允许的变更 |
|---|---|---|
| 🔒 永久冻结 | 已部署到链上，或第三方会长期保存的数据格式 | 不能改。只能发布新版本（新合约 + 新 salt / 新路径 `/v2`），旧版本继续服务 |
| 🧊 冻结（v1 内只增不改） | HTTP API、托管页面参数、消息格式 | 只能**新增**字段、参数、接口；不能改名、删除、改变含义或类型 |
| ✏️ 可变 | 页面外观、文案、内部实现 | 随时可改 |

规则：

1. **生效时间**：🔒 和 🧊 从主网（Arc 5042）部署那一刻起生效。在此之前（只有本地和测试网）可以直接修改，但每次修改都要同步更新本文件。
2. **改动冻结项之前**，先在 `CHANGELOG`（下方第 9 节）写清楚理由和兼容方案。
3. **客户端必须忽略不认识的字段**：新增字段时，接入方不需要改代码。

---

## 1. 链上合约 🔒

- 源码：`contracts/src/Sub3Checkout.sol`
- ABI：`interfaces/abi/Sub3Checkout.v2.json`（由 `forge inspect` 生成，CI 校验它与源码一致）
- 地址：`deployments/<chainId>.json`

### 1.1 部署

| 项 | 值 |
|---|---|
| 方式 | CREATE2，经通用工厂 `0x4e59b44847b379578588920cA78FbF26c0B4956C`（Arachnid 无密钥部署） |
| salt | `keccak256("sub3.checkout.v2")` |
| 构造参数 | 只有 `treasury` |
| 地址 | 只取决于 salt、字节码和 treasury。只要 Safe 在各链地址相同，合约**在每条链上地址相同**，与谁来部署无关 |
| 初始化 | 部署后由 treasury（Safe）调用一次 `initialize(token)`，设定本链稳定币（支持 6–18 位小数）。初始化之前任何购买和注册都会 revert `NotInitialized` |
| 管理员 | 无。没有 owner、不可升级、不可暂停。`initialize` 只能调用一次，之后 treasury 没有任何特权，只负责收手续费 |
| treasury | 部署时写死的 sub3 Safe 多签；更换签名人在 Safe 内部完成。上新链前，先用 Safe 官方工厂以相同参数部署出同一个 Safe 地址 |
| 编译设置 | `contracts/foundry.toml`（solc 0.8.30、via_ir、optimizer_runs 200、无 metadata hash）。改动任何一项都会改变地址 |
| 新版本 | 新合约、新 salt（如 `sub3.checkout.v3`）。旧合约永远可读 |

### 1.2 ID 推导（任何人都能从可读 key 算出）

| ID | 公式 | 例 |
|---|---|---|
| merchantId | `keccak256(bytes(handle))` | `keccak256("acme")` |
| productId | `keccak256(bytes(handle + "/" + productKey))` | `keccak256("acme/app")` |
| itemId | `keccak256(bytes(itemKey))`，在产品内唯一 | `keccak256("pro")` |
| orderId | 付款人自选的非零 bytes32，在同一付款人下唯一 | — |
| 订单唯一键 | `(chainId, contract, payer, orderId)` | — |

key 的规则：只能包含 `a-z`、`0-9`、`-`，不能以 `-` 开头或结尾。handle 为 3–32 位，产品 key 和项目 key 为 1–32 位。**handle 和 key 一经创建，永久不变。**

### 1.3 经济参数（常量）

| 常量 | 值 |
|---|---|
| 手续费 | 每笔 1%（向下取整）+ `feeFlat()`（$0.05） |
| `minPrice()` | $0.10 |
| `merchantFee()` | $20，全额进 treasury |
| `MONTH` | 30 天 |
| 年 | 12 个月 = 360 天，收 10 个月的钱。规则：每满 12 个月只收 10 个月，例如 14 个月收 12 个月 |
| `MAX_UNITS` | 120（单笔最多 120 个月或 120 个积分包） |
| `MAX_ITEMS` | 每个产品 32 个项目 |

金额单位：本链稳定币的最小单位。美元常量按代币精度换算（乘以 `10^(decimals−6)`），因此 Arc、Base、Polygon 上 6 位小数的 USDC，以及 BSC 上 18 位小数的 USDC，都使用同一份合约。

### 1.4 模型与规则

**商号（Merchant）**

| 字段 | 是否可改 |
|---|---|
| handle | 永久不变 |
| owner | 可改，两步转移：`transferMerchant` → `acceptMerchant` |
| payTo（收款地址） | 可改 |
| url | 可改 |

商号下所有产品的收入都付给 `payTo`。

**产品** 属于商号，key 永久不变，name 可改。产品下有三类**项目（Item）**，项目的 `kind` 永不改变；项目只能停售（`active=false`），不能删除：

| kind | 值 | 字段 | 购买函数 | 规则 |
|---|---|---|---|---|
| Registration | 0 | — | — | 只出现在 `Paid` 事件里（商号注册费） |
| Tier（档位） | 1 | `level`>0，`price`=月价 | `subscribe` / `upgrade` | 每个用户在一个产品下只有一个会员（Membership） |
| Lifetime（买断） | 2 | `price` | `buyLifetime` | 每个受益人只能买一次，永久拥有，与档位无关 |
| Pack（积分包） | 3 | `price`，`credits`>0 | `buyPack` | 可重复购买，链上只存凭证，积分由商户在链下记账 |

**会员（Membership）规则**：

| 操作 | 函数 | 规则 |
|---|---|---|
| 首次购买，或到期后购买任意档位 | `subscribe` | 新的 generation，`start = 现在` |
| 同档续费（月付转年付也算） | `subscribe` | 任何时候都可以，任何人都可以代付；在 `end` 上加时间，generation 不变 |
| 有效期内买另一个档位 | `subscribe` | revert `TierMismatch` |
| 升档：level 严格更高 | `upgrade` | 只能受益人本人操作；从现在开始，全价，旧档剩余时间作废、不退款；必须传入 `expectedRevision` |
| 降档或同级换档 | — | 等当前会员到期后再 `subscribe` |

会员的有效区间是 `[start, end)`。额度周期（allowance cycle）是从 `start` 起每 `MONTH` 一段。

每次支付都带 `expected*` 参数（价格、积分数）。商户改价后，旧的结账页面会 revert `TermsChanged`。

### 1.5 事件（索引器依赖，🔒）

| 事件 | 用途 |
|---|---|
| `Paid(merchantId, productId, beneficiary, payer, kind, itemId, units, amount, fee, orderId)` | 所有资金流动只发这一个事件，商号注册也算（此时 productId=0、orderId=0、amount=fee=20e6）。把它加总就是全部收入：商户净收入 = amount − fee，sub3 收入 = fee |
| `MembershipChanged(productId, user, tierId, action, generation, revision, start, end, orderId)` | 会员变化。action：1=purchase，2=renewal，3=upgrade |
| `MerchantRegistered`、`MerchantUpdated`、`MerchantTransferStarted`、`MerchantTransferred` | 商号生命周期 |
| `ProductCreated`、`ProductUpdated`、`ItemSet` | 产品与项目生命周期 |

### 1.6 函数、错误与 view

函数签名、错误名和 view 函数的返回结构**全部以 ABI JSON 为准**，这里不重复列出。读接口时要注意：

- `orderOf(payer, orderId)` 返回 `paidAt == 0` 表示订单不存在。
- `membershipOf` 返回 `(Membership, active)`；`tierId == 0` 表示从未订阅。
- 统计计数器溢出时回绕而不是 revert，永远不会阻止付款。

---

## 2. HTTP API v1 🧊

Base URL：

| 环境 | 地址 |
|---|---|
| 生产 | `https://api.sub3.dev` |
| 沙盒 | 见 `deployments/5042002.json` 的 `api` 字段 |

通用约定：

- **参数格式**：
  - `product` 可以写成 `acme/app`，也可以写成 `0x` 开头的 productId。
  - `item` 可以写成 key（`pro`），也可以写成 `0x` 开头的 itemId。
  - 地址大小写不敏感。
- **金额**：同时给出显示字符串 `"5.00"` 和整数单位字符串 `"5000000"`，字段名后缀分别为无后缀和 `Units`。`*Units` 是稳定币的最小单位，精度见 `/v1/network` 的 `decimals`。
- **时间**：Unix 秒（数字）。
- **错误**：响应体 `{"error": "<给人看的说明>", "code": "<机器可读>"}`。

| HTTP | code | 接入方应当 |
|---|---|---|
| 400 | `bad_request` | 修正参数 |
| 401 | `unauthorized` | 重新登录 |
| 403 | `forbidden` | — |
| 404 | `unknown_merchant` / `unknown_product` / `unknown_item` / `unknown_order` / `not_found` | 按"不存在"处理 |
| 413 | `too_large` | — |
| 429 | `rate_limited` | 带 `Retry-After` 头，稍后重试 |
| 502 | `unavailable` | 读链失败。**按"未知"处理，不能当作"未付费"** |
| 500 | `internal` | — |

- **限流**：每个 IP 每分钟最多 600 次读请求，RPC 代理 300 次，登录 60 次。服务端接入方应把 `/v1/access` 的结果缓存 30–60 秒，结账完成后再强制刷新。

### 2.1 `GET /v1/network`

当前环境的链和合约信息。

```json
{ "environment": "production|sandbox|local", "chainId": 5042, "name": "Arc", "token": "0x…", "symbol": "USDC", "decimals": 6,
  "contract": "0x…", "explorer": "https://…", "addEthereumChain": { … }, "confirmations": 1, "testnet": false }
```

### 2.2 商号

**`GET /v1/merchants/{handle}`**

```json
{ "handle": "acme", "merchantId": "0x…", "owner": "0x…", "pendingOwner": "0x000…", "payTo": "0x…",
  "url": "https://acme.com", "registeredAt": 1800000000,
  "verified": { "domain": "acme.com", "logo": "https://api.sub3.dev/v1/merchants/acme/logo" } }
```

`verified` 为 `null` 表示未通过域名验证（规则见第 4 节）。

**`GET /v1/merchants/{handle}/logo`**

- 已验证时，返回 logo 图片字节（代理并缓存）。
- 未验证时返回 404。

**`GET /v1/merchants/{handle}/products`**

```json
{ "products": [ { "key": "app", "productId": "0x…", "name": "App" } ] }
```

**`GET /v1/merchants?owner=0x…`**

```json
{ "merchants": [ "acme", … ] }
```

### 2.2a `GET /v1/sites?origin=https://app.acme.com&merchant=acme`

来源网站（打开登录页或结账页的网站，origin 由浏览器给出）是否声明自己属于这个商号，以及它的 logo。规则见第 4 节。

```json
{ "origin": "https://app.acme.com", "merchant": "acme", "verified": true, "domain": "app.acme.com",
  "logo": "https://api.sub3.dev/v1/sites/logo?origin=…&merchant=acme" }
```

`verified` 为 false 时，`domain` 和 `logo` 为 `null`。`GET /v1/sites/logo?origin=…&merchant=…` 返回 logo 图片字节，未通过时返回 404。

### 2.3 `GET /v1/products/{handle}/{key}`

也接受 `/v1/products/0x<productId>`。

```json
{ "product": "acme/app", "productId": "0x…", "key": "app", "name": "App",
  "merchant": { …同 2.2，不含 products… },
  "items": [ { "key": "pro", "itemId": "0x…", "kind": "tier|lifetime|pack", "name": "Pro", "active": true,
               "level": 2, "price": "20.00", "priceUnits": "20000000", "credits": "0" } ],
  "chainId": 5042, "contract": "0x…", "token": "0x…" }
```

- `level` 只有 tier 非零，`credits` 只有 pack 非零。
- tier 的 `price` 是月价；年价等于 `price × 10`。

### 2.4 `GET /v1/access?product=acme/app&user=0x…[&view=confirmed|latest]`

**判断一个用户能用什么，只调这一个接口。**

```json
{ "product": "acme/app", "productId": "0x…", "user": "0x…",
  "membership": null | { "active": true, "tier": "pro", "tierId": "0x…", "level": 2,
      "start": 0, "end": 0, "generation": "1", "revision": "3",
      "cycle": { "id": "0x…", "index": "0", "start": 0, "end": 0 } | null },
  "lifetime": [ "forever" ],
  "chainId": 5042, "contract": "0x…", "blockNumber": 123, "confirmed": true, "checkedAt": 1800000000 }
```

- `membership` 为 `null` 表示从未订阅。会员过期后这里仍会返回，但 `active` 为 false。
- `cycle.id` 的计算公式：`keccak256(abi.encode(chainId, contract, productId, user, generation, index))`。
  - 后端在同一个 `cycle.id` 内只发放一次周期额度。
  - 升档会开启新的 generation，因此 `cycle.id` 一定会变。
- `view` 默认为 `confirmed`，即按达到确认数的区块读取；`latest` 读取最新块，供结账页刷新使用。

### 2.5 订单凭证

**`GET /v1/orders/{payer}/{orderId}`**

单笔订单的凭证，任意 kind 都适用。不存在时返回 404 `unknown_order`。

```json
{ "payer": "0x…", "orderId": "0x…", "product": "acme/app", "productId": "0x…", "item": "credits", "itemId": "0x…",
  "kind": "tier|lifetime|pack", "action": "purchase|renewal|upgrade", "user": "0x…", "units": 3,
  "credits": "3000", "amount": "30.00", "amountUnits": "30000000", "paidAt": 0, "blockNumber": 0,
  "generation": "0", "revision": "0",
  "confirmations": 2, "requiredConfirmations": 1, "confirmed": true, "chainId": 5042, "contract": "0x…" }
```

**`GET /v1/orders?product=acme/app&user=0x…[&offset=0&limit=50]`**

某个用户作为受益人的全部订单，不论由谁付款。用于找回丢失的回调。`limit` 取 1–100。按付款先后排序（最早的在前），新订单只会追加在末尾，所以可以保存 `nextOffset`，下次从那里继续读。

```json
{ "total": "3", "offset": 0, "limit": 50, "nextOffset": "3", "orders": [ …同上… ] }
```

### 2.6 `GET /v1/quote?product=acme/app&item=pro&units=12`

```json
{ "units": 12, "total": "100.00", "fee": "1.05", "net": "98.95",
  "totalUnits": "100000000", "feeUnits": "1050000", "netUnits": "98950000" }
```

### 2.7 `GET /v1/stats[?merchant=acme | ?product=acme/app]`

| 参数 | 返回 |
|---|---|
| 无参数 | 全局：`{ "merchants": 1, "products": 1, "revenue": "…", "revenueUnits": "…", "fees": …, "payments": 0, "customers": 0 }` |
| `merchant` | 该商号的同名字段，外加 `products` 数量 |
| `product` | 该产品的同名字段，外加 `items: [ { "key", "revenue", "revenueUnits", "payments", "customers" } ]` |

### 2.8 登录与 RPC（与原 v1 相同）

| 接口 | 说明 |
|---|---|
| `POST /v1/auth/nonce` | → `{nonce, issuedAt, expiresAt, domain, uri}` |
| `POST /v1/auth/verify` | 请求体 `{message, signature}` → `{address, audience, token, expiresAt}` |
| `GET /.well-known/jwks.json` | 公钥集合 |
| `POST /v1/rpc/{chainId}` | 只读 JSON-RPC 代理，`eth_call` 的目标只能是 sub3 合约或稳定币 |
| `/relay/v1/<room>` | PeerConnect v1 中继（见第 6 节） |

JWT 的约定：

- 算法 `EdDSA`，`kid` 用于轮换密钥。
- `iss` = 站点 origin。
- `aud` = 接入方 origin。
- `sub` = 小写地址。
- 有效期 7 天。

**SIWE 文本模板 🧊**：以 `server/src/api/auth.rs` 为准，`website/src/lib/siwe.ts` 必须逐字节一致。

---

## 3. 托管页面 🧊

站点：

| 环境 | 地址 |
|---|---|
| 生产 | `https://sub3.dev` |
| 沙盒 | 见 `deployments/5042002.json` 的 `site` 字段 |

### 3.1 打开方式与回传

页面有两种打开方式：

- **弹窗**：页面向 `window.opener` 发送 `{type:"sub3:ready"}`，接入方回复 `{type:"sub3:hello"}`。页面以 `MessageEvent.origin` 认定站点，之后结果只发给这个 origin：
  - 成功：`{type:"sub3:result", result}`
  - 取消：`{type:"sub3:cancel", reason}`
- **跳转**：通过 `return=<url>` 参数指定。页面以该 URL 的 origin 认定站点，结果追加到 URL 的 fragment 中：
  - 成功：`#sub3=<base64url(JSON)>`
  - 取消：`#sub3_error=<urlencoded reason>`

### 3.2 `/login`

参数：`?return=…[&merchant=acme]`

- 如果传了 `merchant`，且来源网站的 `/.well-known/sub3.json` 写明了这个商号（第 4 节），页面显示来源网站的 logo；否则只显示 origin。
- 返回结果：`{ "address", "token", "expiresAt" }`。

### 3.3 `/checkout`

参数：`?product=acme/app&item=pro[&units=1][&user=0x…][&return=…]`

**`units`**：

| item 类型 | 含义 | 默认值 |
|---|---|---|
| tier | 月数（12 即年付） | 1 |
| pack | 包数 | 1 |
| lifetime | 忽略 | — |

**`user`**：受益人，默认是付款钱包。

页面根据链上状态决定动作：

| 状态 | 动作 |
|---|---|
| 未订阅或已过期 | 购买 |
| 当前同档 | 续费 |
| 当前档位更低，且付款人就是受益人 | 升档，页面会醒目告知剩余时间作废，用户确认后才能付款 |
| 其他情况 | 显示"到期后才能更换"，并给出到期日 |

页面始终显示商号身份（logo、@handle、已验证域名）。

返回结果：

```json
{ "type": "tier|lifetime|pack", "action": "purchase|renewal|upgrade", "product": "acme/app", "productId": "0x…",
  "item": "pro", "itemId": "0x…", "user": "0x…", "payer": "0x…", "orderId": "0x…", "units": 1,
  "txHash": "0x…", "chainId": 5042, "contract": "0x…" }
```

结账结果只是一个"去刷新"的提示。接入方必须用 `/v1/access` 或 `/v1/orders/{payer}/{orderId}` 核验，不能直接相信回调内容。

---

## 4. 商号与产品网站的验证 🧊

两种身份，同一种文件：

| 身份 | 网址从哪来 | 显示在 |
|---|---|---|
| 商号 | 链上登记的商号 `url`（商号所有者设置） | 结账页"付给谁"：商号 logo、@handle、域名 ✓ |
| 产品网站 | 打开登录页或结账页的来源网站，origin 由浏览器给出，无需设置 | 结账页"买什么"、登录页：该网站自己的 logo 和域名 |

两者都通过读取该网站的 `/.well-known/sub3.json` 来验证，文件里的 `merchant` 必须等于商号的 handle。一个商号下可以有任意多个产品网站，各自放这个文件即可。来源网站可以声称属于任何商号，但付款永远只付给链上的商号，所以这个声明只影响展示，不影响资金去向；商号自己的 ✓ 才是信任依据。

以下规则对两者相同：

1. 商号的 `url` 必须是 `https://` 开头。验证域名 `domain` 取 url 的 host。
   例外：仅在本地开发环境（`SUB3_ENVIRONMENT=local`）中，也接受 `http://localhost[:端口]` 和 `http://127.0.0.1[:端口]`，方便部署前预览 logo。沙盒和生产环境永远只接受 HTTPS。
2. sub3 读取 `https://<domain>/.well-known/sub3.json`，内容为：
   ```json
   { "merchant": "acme", "logo": "/logo.png" }
   ```
3. 以下条件全部满足才算验证通过：
   - `merchant` 等于 handle。
   - `logo` 是以 `/` 开头的相对路径，或者 host 与 `domain` 相同的 `https` 绝对地址。
   - logo 是 `png`、`jpeg`、`webp` 或 `svg` 图片，大小不超过 256 KB。
4. 验证结果缓存 10 分钟。

为什么不直接读 `/logo.png`：冒充者可以把 url 填成别人的网站，借用对方的 logo。只有真正控制域名的人才能放置 `sub3.json`，所以要求这个文件。

---

## 5. 接入入口（给 agent 和人）🧊

以下 URL 路径不变：

| 路径 | 内容 |
|---|---|
| `/llms.txt` | 完整的接入指南，一次抓取即可 |
| `/examples.txt` | 示例文件清单 |
| `/examples/<path>` | 单个示例文件 |
| `/sub3.mjs` | 管理 CLI（注册商号、建产品、设项目、查统计），依赖 `viem` |

---

## 6. 传输协议 🔒

- PeerConnect v1：中继路径 `/relay/v1/<room>`，线上格式锁定在 `server/pair/test-vectors/v1.json`，由测试强制校验。
- WalletPair v2：消息格式与上游 `83b45d7` 保持一致（见 `website/src/lib/walletpair/README.md`）。

---

## 7. 浏览器存储键 🧊

| 键 | 存储 | 用途 |
|---|---|---|
| `sub3.bridge.sessions.v1` | localStorage | 钱包桥会话 |
| `sub3.dapp.room.v1` | localStorage | 配对房间 |
| `sub3.dapp.sites.v1` | localStorage | 已授权站点 |
| `sub3.order.v2.<key>` | sessionStorage | 支付重试时复用同一个 orderId，防止重复扣款 |

改名会导致丢失会话，或在重试时重复扣款。需要改结构时，换一个新的版本后缀，并迁移旧数据。

---

## 8. 部署配置

- `deployments/<chainId>.json` 记录 `{ abiVersion, address, salt, token, treasury, deployTx, block, api, site }`。
- `server/wrangler.toml` 的 `NETWORK` 必须与它一致，由 CI 校验。

---

## 9. CHANGELOG

| 日期 | 变更 |
|---|---|
| 2026-11-12 | 构造参数只保留 treasury，代币由 Safe 调用 `initialize` 设定，支持 6–18 位小数，各链地址一致；美元常量改为 `feeFlat()` / `minPrice()` / `merchantFee()` |
| 2026-11-12 | v2 合约与 API v1 定稿（尚未上主网）。去掉 owner、`notBefore`、旧的独立计划模式；新增商号、三类项目、统一的 `Paid` 事件、`/v1/access` 与 `/v1/orders` |
