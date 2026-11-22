# 为应用接入 sub3

面向开发者的分步接入指南。如果由 AI 编程助手编写代码，第 1 步由您自己完成，然后把控制台为您的产品显示的那句话交给它：

> 按照 https://sub3.dev/llms.txt 为这个应用接入 sub3，我的产品是 acme/app。

[llms.txt](https://sub3.dev/llms.txt) 把整个接入过程写在一个文件里，供 AI 编程助手使用。两者所依赖的合约和 API 已在[技术规范](https://sub3.dev/spec)中定稿，不会再变。

## 最终效果

用户用加密钱包登录，在 Arc 上用 USDC 向您付款，可以用手机钱包（扫描二维码），也可以用浏览器钱包。每笔付款都在链上分账：价格扣除 sub3 手续费（1% + US$0.05）后，在同一笔交易中直接进入您的钱包，sub3 从不托管资金。您的应用打开两个托管页面 `/login` 和 `/checkout`，服务器调用一个公开 API，查询每个用户可以使用哪些内容。不需要账户、API 密钥、SDK 或 webhook。

一个产品（例如 `acme/app`）可以销售三类商品：

| 类型         | 说明                                                                                                                                              |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| **会员套餐** | 带等级的按月订阅，12 个月按 10 个月计费。每个用户在一个产品中只有一个会员套餐：换到更高等级即为升级，立即生效；更低等级要等当前套餐到期后才开始。 |
| **永久商品** | 一次购买，永久拥有。                                                                                                                              |
| **积分包**   | 可以购买任意次数。每笔付款都是一张付款凭证，由您的服务器把其中的积分加到自己维护的余额中。                                                        |

**先用沙箱。** 在[沙箱环境](%SANDBOX_SITE%)中构建并测试所有功能：它运行在 Arc Testnet 上，使用从 https://faucet.circle.com 领取的免费测试 USDC，不涉及任何真实资金。端到端跑通后，在 [sub3.dev](%PRODUCTION_SITE%) 上创建同样的商户 ID 和产品，再切换一项设置（第 7 步）。示例中这项设置是 `SUB3_ENVIRONMENT`：`sandbox`（默认值）使用 `%SANDBOX_SITE%`，`production` 使用 `%PRODUCTION_SITE%`；两者分别是各自环境中托管页面和 API 共用的基础 URL。下文步骤中的 URL 都是正式环境的；在沙箱中，它们以 `%SANDBOX_SITE%` 开头。

## 1. 在控制台创建商户 ID 和产品

即使由 AI 编程助手编写代码，这一步也要由您本人用自己的钱包完成：商户 ID 和产品决定了钱付到哪里、由谁控制。AI 编程助手永远不需要您的钱包或私钥。

1. 打开[沙箱控制台](%SANDBOX_SITE%/dashboard)并连接钱包。从 https://faucet.circle.com 领取免费测试 USDC：注册费和网络费都用它支付，Arc 的网络费以 USDC 计收。
2. 选择**注册商户**，填写商户 ID（`@acme`）、网站和收款地址。
3. 创建产品（`acme/app`），添加会员套餐、永久商品和积分包。

商户 ID 是您在 sub3 上的永久名称，一次性费用 US$20，归您的钱包所有。产品归在它名下，产品中的商品就是用户购买的内容。控制台的产品页面会显示要交给 AI 编程助手的那句话。

选名称之前需要了解：

- 商户 ID、产品标识和商品标识都是**永久**的。名称、价格、网站和收款地址可以修改。
- 价格以美元计，最低 US$0.10。会员套餐的价格按月计算。
- 一个产品最多 32 个商品。商品只能停售，不能删除；停售的商品不影响用户已经购买的内容。
- 沙箱和正式环境的商户 ID 分别注册。尽早在 [sub3.dev](%PRODUCTION_SITE%/dashboard) 注册，以免名称被他人占用。

<details>
<summary>进阶：用命令行自动完成设置</summary>

如果想用脚本完成设置，可选的 CLI 能在您自己的终端里完成同样的操作。它只有一个文件，需要 Node 22+ 和 `viem`，并用您钱包的私钥签名，所以要自己运行，绝不要把私钥交给 AI 编程助手：

```sh
curl -fsSO https://sub3.dev/sub3.mjs && npm install viem
export SUB3_ENVIRONMENT=sandbox   # then production when you go live
export SUB3_PRIVATE_KEY=0x…       # the merchant owner's wallet; never put it in a prompt or a file in git
node sub3.mjs merchant register acme --url https://acme.com --pay-to 0xYourPayoutAddress
node sub3.mjs product create acme/app --name "Acme App" \
  --tier basic:1:5:Basic --tier pro:2:20:Pro --lifetime forever:99:Forever --pack credits:5:1000:"1000 credits"
```

每条命令默认只做模拟，打印将要执行的操作；加上 `--send` 才会广播。完整步骤见 [create-product.md](https://sub3.dev/examples/create-product.md)。

</details>

## 2. 显示 Logo

登录页和收银台会向用户显示收款方是谁。要在这里显示您的 Logo，在打开这些页面的网站上提供以下文件，路径为 `/.well-known/sub3.json`：

```json
{ "merchant": "acme", "logo": "/logo.svg" }
```

- 您的任何网站，只要打开托管页面并提供此文件，都会在那里显示自己的 Logo。它不必是商户网站：一个商户 ID 可以对应任意多个产品网站，每个网站各有自己的文件。
- 在您的商户网站（注册时填写的 URL）上，收银台还会显示带已验证标记 ✓ 的 `@acme`；控制台的**域名验证**卡片会显示验证状态。
- `logo` 可以是同一主机上的路径，也可以是任意主机上的 `https://` URL（CDN 或您的主站）：PNG、JPEG、WebP 或 SVG，最大 256 KB。网站必须使用 HTTPS，所以先部署再检查。sub3 会把结果缓存 10 分钟。
- **绝不要为了让产品网站生效而修改商户网站。** 它是您在收银台上的身份，在这个商户 ID 下销售的每个应用都用它。

Node 示例在 [`node/app.mjs`](https://sub3.dev/examples/node/app.mjs) 中提供这个文件。

## 3. 添加登录

把 [`node/public/sub3.js`](https://sub3.dev/examples/node/public/sub3.js) 复制到前端。其中的 `openSub3` 把用户带到托管页面，托管页面完成后带着结果把用户送回您的页面；`readSub3Result()` 读取这个结果。设置 `redirect: false` 时，它改为在弹窗中打开页面，返回的 Promise 以结果 resolve；这时要在点击事件中调用它，否则浏览器会拦截弹窗。

摘自 [`node/public/app.js`](https://sub3.dev/examples/node/public/app.js)：

```js
const options = () => ({ site: config.site, redirect: !$('popup').checked });

// Sign in from a click. merchant=acme lets the page show your site's logo (from its /.well-known/sub3.json).
async function signIn() {
	const handle = config.product.split('/')[0];
	await receive(await openSub3(`/login?merchant=${handle}`, options()));
}
```

用户连接钱包并签名一条消息，不产生任何费用。结果为 `{ address, token, expiresAt }`。用户回到您的页面后，`readSub3Result()` 在页面加载时从 URL 中读取结果。结果放在 URL 片段中，会替换原有的 `#hash`，所以使用 hash 路由（`#/page`）的应用应改用弹窗。

把 token 以 `Authorization: Bearer <token>` 的形式发送到您的服务器，并在服务器上验证。它是 EdDSA JWT，有效期 7 天，由 `https://sub3.dev/.well-known/jwks.json` 中的密钥签名。摘自 [`node/sub3.mjs`](https://sub3.dev/examples/node/sub3.mjs)（`npm install jose`）：

```js
const { payload } = await jwtVerify(token, keys.get(config.api), {
	algorithms: ['EdDSA'],
	issuer: config.site,
	audience: config.origin
});
```

- `issuer` 是 sub3 站点（`https://sub3.dev`，沙箱中为 `%SANDBOX_SITE%`）；`audience` 是您页面的确切源（origin）：协议、主机和端口，不带路径，也不带末尾斜杠。
- 用户 ID 是 `sub`，即小写的钱包地址。
- token 无效表示“需要重新登录”（401）。如果无法获取 sub3 的密钥，返回 503，并保持用户的登录状态。
- 打开弹窗的页面不要带 `Cross-Origin-Opener-Policy: same-origin` 响应头。

## 4. 添加付款按钮

收银台就是一个指向 `/checkout` 的链接，带上产品、商品和已登录的用户。摘自 [`node/public/app.js`](https://sub3.dev/examples/node/public/app.js)：

```js
// Buy from a click. The checkout page chooses purchase, renewal or upgrade from the chain.
async function buy(item, units) {
	const path = checkoutPath(config.product, item.key, { units, user: account.user });
	await receive(await openSub3(path, options()));
}
```

`units` 对会员套餐表示月数（12 个月为一年，按 10 个月计费），对积分包表示包数；永久商品忽略此参数。收银台会读取链上数据，判断这次点击的含义：

| 用户的会员状态                           | 收银台的处理                               |
| ---------------------------------------- | ------------------------------------------ |
| 没有，或已过期                           | 立即开始新的会员                           |
| 生效中，且是同一会员套餐                 | 续费：时长加在末尾                         |
| 生效中，等级低于此套餐，且由用户本人付款 | 立即升级，按全价计费；旧套餐的剩余时长作废 |
| 其他情况（不是更高等级，或由他人付款）   | 当前会员到期后才能购买                     |

结果中包含订单信息（`payer`、`orderId`）。**它只是一个刷新信号**：把它发送到您的服务器，由服务器查询订单并重新读取访问权限。服务器端代码摘自 [`node/sub3.mjs`](https://sub3.dev/examples/node/sub3.mjs)：

```js
// After a checkout result: never trust it, look the order up. Returns { pending: true } until the payment
// is confirmed (ask the browser to retry). Refreshes the cached access either way.
export async function afterCheckout(config, db, user, { payer, orderId }) {
	if (!/^0x[0-9a-fA-F]{40}$/.test(payer) || !/^0x[0-9a-fA-F]{64}$/.test(orderId))
		throw problem(400, 'Invalid order');
	const order = await sub3(config, `/v1/orders/${payer}/${orderId}`).catch((error) => {
		if (error.status === 404) return null; // not visible yet: retry, never ask the user to pay again
		throw error;
	});
	if (order && (order.user.toLowerCase() !== user || order.product !== config.product))
		throw problem(403, 'This order is not for this product and account');
	if (order?.confirmed) await creditPack(config, db, user, order);
	await getAccess(config, user, { fresh: true });
	return { pending: !order?.confirmed };
}
```

## 5. 在服务器上检查访问权限

在提供任何付费内容之前，服务器先请求 `GET https://sub3.dev/v1/access?product=acme/app&user=0x…`。这是唯一的权益检查，返回结果包含一个用户在一个产品上的全部信息：

```json
{
	"product": "acme/app",
	"user": "0x…",
	"membership": {
		"active": true,
		"tier": "pro",
		"level": 2,
		"start": 1800000000,
		"end": 1802592000,
		"cycle": { "id": "0x…", "index": "0", "start": 1800000000, "end": 1802592000 }
	},
	"lifetime": ["forever"]
}
```

- **会员套餐。** 在 `start <= now < end` 期间访问有效。读取 `tier` 和 `level`，而不是“最后买的东西”：升级会立即替换会员套餐。如果用户从未订阅，`membership` 为 `null`。
- **额度周期。** 如果会员套餐包含每月配额，按 `cycle.id` 发放。周期从 `start` 起每 30 天一个；新周期自动从零开始。续费沿用当前周期；升级会开始新周期，因此更高的配额立即可用。
- **永久商品。** `lifetime` 列出用户拥有的永久商品。

把返回结果转换成您应用的规则。最常见的是全站付费墙：拥有任一生效中会员套餐或任一永久商品的用户都可以进入（下面的 `paid`），不需要商品标识。只有当套餐之间确实有区别时，才使用等级或标识。摘自 [`node/config.mjs`](https://sub3.dev/examples/node/config.mjs)：

```js
// What the user may do now, from GET /v1/access and the rules above.
export function entitlements(access, now = Math.floor(Date.now() / 1000)) {
	const m = access.membership;
	const member = m?.active && m.end > now ? m : null;
	const cycle = member?.cycle && member.cycle.end > now ? member.cycle : null;
	const ownsLifetime = access.lifetime.length > 0;
	return {
		paid: Boolean(member) || ownsLifetime, // the whole-site paywall: any active tier or any lifetime item
		tier: member?.tier ?? null,
		level: member?.level ?? 0,
		end: member?.end ?? null,
		cycle: cycle?.id ?? null, // allowance is granted once per cycle id; an upgrade starts a new one
		allowance: cycle ? allowanceFor(member.level) : 0n,
		premium: (member?.level ?? 0) >= premiumLevel || ownsLifetime,
		lifetime: access.lifetime
	};
}
```

每个用户的结果缓存 30 到 60 秒，付款后重新读取；[`node/sub3.mjs`](https://sub3.dev/examples/node/sub3.mjs) 中的 `getAccess` 两者都已实现。如果 sub3 无法应答（超时、429 或 502），结果就是未知：重试，并且**绝不能当作“未付款”**。

## 6. 销售积分包

积分包付款是一张链上付款凭证，由 `(chainId, contract, payer, orderId)` 唯一标识。sub3 不保存余额：您的服务器把凭证中的 `credits` 加到用户余额中，**只加一次**，并且与记录这张凭证在同一个数据库事务中完成。摘自 [`node/ledger.mjs`](https://sub3.dev/examples/node/ledger.mjs)：

```js
// Adds a confirmed pack receipt's credits exactly once, keyed by (chainId, contract, payer, orderId).
// The receipt and the balance commit together; a second call for the same receipt changes nothing.
export function creditOrder(db, order) {
	if (!/^[1-9]\d*$/.test(order.credits)) throw problem(503, 'Unexpected receipt from sub3');
	const user = order.user.toLowerCase();
	return db.transaction(() => {
		const changes = db.run(
			`INSERT INTO receipts (chain_id, contract, payer, order_id, user, credits)
			VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING`,
			order.chainId,
			order.contract.toLowerCase(),
			order.payer.toLowerCase(),
			order.orderId.toLowerCase(),
			user,
			order.credits
		);
		if (changes === 0) return false; // already credited
		setCredits(db, user, credits(db, user) + BigInt(order.credits));
		return true;
	});
}
```

用户有时付款后不等结果返回就关闭窗口，或者在另一台设备上付款。在用户登录时以及每次打开余额时，用 `GET /v1/orders?product=acme/app&user=0x…` 列出该用户的订单，并按同一流程为每个已确认的积分包发放积分；[`node/sub3.mjs`](https://sub3.dev/examples/node/sub3.mjs) 中的 `syncPacks` 就是这样做的。积分是十进制字符串：使用 `BigInt`，不要用 `Number`。

## 7. 正式上线

沙箱和正式环境是相互独立的网络，站点、API、合约和会话都各自独立。任何内容都不会自动迁移：上线就是在正式环境中重新完成第 1 步，再切换一项设置。

1. **在沙箱中端到端测试。** 登录，用测试 USDC 购买每个商品，检查访问权限和积分。如需不依赖钱包的自动化测试，让后端对接 [`testing/fake-sub3.mjs`](https://sub3.dev/examples/testing/fake-sub3.mjs) 中的模拟 sub3 API（[用法](https://sub3.dev/examples/testing/README.md)）。
2. **在正式环境中创建同样的商户 ID 和产品。** 在[正式环境控制台](%PRODUCTION_SITE%/dashboard)中注册同一个商户 ID，并用相同的产品标识和商品标识创建产品。这需要支付真实的 US$20。
3. **切换应用。** 设置 `SUB3_ENVIRONMENT=production`，应用就会改用 `%PRODUCTION_SITE%`，不再使用 `%SANDBOX_SITE%`。代码中的其他部分都不用改。通过 HTTPS 提供服务，并把真实的源设为 token 的 audience（`APP_ORIGIN`）。登录只在这个确切的源上有效：预览 URL、`workers.dev` 地址和自定义域名是不同的源，所以只保留一个，关闭其他的或把它们重定向过去。
4. **保持隔离。** 沙箱和正式环境之间绝不能共享会话、账本或数据库：沙箱中的购买绝不能解锁任何真实内容。
5. **检查 Logo**：从正式环境的网站打开登录页面查看。

## 下一步

- [技术规范](https://sub3.dev/spec)：已定稿的合约、API 和托管页面，所有集成都依赖它们。
- [llms.txt](https://sub3.dev/llms.txt)：把整个接入过程写在一个文件里，供您的 AI 编程助手使用，附完整的 API 参考。
- [Node 示例](https://sub3.dev/examples/node/README.md)：可以直接运行的应用，包含登录、会员套餐、一个永久商品和积分包。
- [Cloudflare 示例](https://sub3.dev/examples/cloudflare/README.md)：同一个应用运行在 Workers 上，用 Durable Object 作为账本。
- [无钱包测试](https://sub3.dev/examples/testing/README.md)：供后端端到端测试使用的模拟 sub3 API。
- [自动购买的智能体](https://sub3.dev/examples/agent/README.md)：预览功能。拥有自己钱包的智能体会在您的应用提示积分用完时，用 x402 链接购买积分包。
- [全部示例文件](https://sub3.dev/examples.txt)，以及在 React、Vue、Svelte、Next.js 等框架中[各部分代码放在哪里](https://sub3.dev/examples/frameworks.md)。
