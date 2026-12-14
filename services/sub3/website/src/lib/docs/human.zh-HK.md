# 為你的 App 加入 sub3

這是給開發者的逐步指南。如果由 AI 編程助手編寫程式碼，請自行完成第 1 步，然後把控制台為你的產品顯示的那句話交給它：

> 按照 https://sub3.dev/llms.txt，為這個 App 加入 sub3，我的產品是 acme/app。

[llms.txt](https://sub3.dev/llms.txt) 把整個整合流程寫在一個檔案內，供 AI 代理使用。本指南與 llms.txt 所依賴的合約及 API 已在[規範](https://sub3.dev/spec)中凍結。

## 你將會建立甚麼

你的用戶用加密貨幣錢包登入，並在 Arc 上以 USDC 付款給你，可以用手機錢包（掃描 QR code）或瀏覽器錢包。每筆付款都在鏈上分賬：價格扣除 sub3 手續費（1% + US$0.05）後，在同一筆交易中直接轉入你的錢包，sub3 從不持有資金。你的 App 會開啟兩個託管頁面 `/login` 及 `/checkout`，你的伺服器則透過一個公開 API 查詢每位用戶可使用的內容。不需要帳戶、API 密鑰、SDK 或 webhook。

一個產品（例如 `acme/app`）可以出售三類商品：

| 類型         | 運作方式                                                                                                                            |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| **會員計劃** | 設有級別的按月訂閱，12 個月按 10 個月收費。每位用戶在每個產品只有一個會員計劃：較高級別屬升級，即時生效；較低級別須待到期後才開始。 |
| **永久**     | 一次購買，永久擁有。                                                                                                                |
| **點數包**   | 可購買任意次數。每筆付款都是一張收據；你的伺服器把其點數加到自行記錄的餘額中。                                                      |

**先用沙盒。** 請在[沙盒](%SANDBOX_SITE%)上建立及測試所有功能：沙盒運行於 Arc Testnet，使用可在 https://faucet.circle.com 免費領取的測試用 USDC，不會涉及任何真實資金。整個流程運作正常後，在 [sub3.dev](%PRODUCTION_SITE%) 建立相同的商戶 ID 及產品，再切換一項設定（第 7 步）。在範例中，這項設定是 `SUB3_ENVIRONMENT`：`sandbox`（預設值）使用 `%SANDBOX_SITE%`，`production` 使用 `%PRODUCTION_SITE%`；每個都同時是託管頁面及 API 的基本 URL。以下步驟中的 URL 屬正式環境；在沙盒上則改以 `%SANDBOX_SITE%` 開頭。

## 1. 在控制台建立商戶 ID 及產品

即使由 AI 編程助手編寫程式碼，這一步也要由你本人用自己的錢包完成：商戶 ID 及產品決定款項的去向及控制權。AI 代理永遠不需要你的錢包或其私鑰。

1. 開啟[沙盒控制台](%SANDBOX_SITE%/dashboard)並連接錢包。在 https://faucet.circle.com 免費領取測試用 USDC：用來支付註冊費及網絡費用，Arc 的網絡費用以 USDC 收取。
2. 選擇 **註冊商戶**：填寫你的商戶 ID（`@acme`）、網站及收款地址。
3. 建立產品（`acme/app`），並加入其會員計劃、永久商品及點數包。

商戶 ID 是你在 sub3 上的永久名稱，須一次性支付 US$20，由你的錢包擁有。產品歸於商戶 ID 之下，產品內的商品就是用戶購買的項目。控制台的產品頁面會顯示給 AI 編程助手的那句話。

命名前值得留意：

- 商戶 ID、產品識別碼及商品識別碼都是**永久**的。名稱、價格、網站及收款地址則可以更改。
- 價格以美元計，最低 US$0.10。會員計劃的價格按月計算。
- 每個產品最多 32 項商品。商品只可停用，不會刪除；停用後，用戶已購買的項目仍然有效。
- 沙盒與正式環境的商戶 ID 分開註冊。請及早在 [sub3.dev](%PRODUCTION_SITE%/dashboard) 註冊，保留你的名稱。

<details>
<summary>進階：用命令列自動完成設定</summary>

如果想用腳本完成設定，可選用的 CLI 能在你自己的終端機做到同樣的事。它只是一個檔案，需要 Node 22+ 及 `viem`，並以你錢包的私鑰簽署，因此請自行執行，切勿把私鑰交給 AI 代理：

```sh
curl -fsSO https://sub3.dev/sub3.mjs && npm install viem
export SUB3_ENVIRONMENT=sandbox   # then production when you go live
export SUB3_PRIVATE_KEY=0x…       # the merchant owner's wallet; never put it in a prompt or a file in git
node sub3.mjs merchant register acme --url https://acme.com --pay-to 0xYourPayoutAddress
node sub3.mjs product create acme/app --name "Acme App" \
  --tier basic:1:5:Basic --tier pro:2:20:Pro --lifetime forever:99:Forever --pack credits:5:1000:"1000 credits"
```

每個指令只會模擬並列出將會執行的操作；加上 `--send` 才會廣播。完整教學見 [create-product.md](https://sub3.dev/examples/create-product.md)。

</details>

## 2. 顯示你的標誌

登入及付款頁面會顯示用戶正在與誰交易。如要在頁面上顯示你的標誌，請在開啟這些頁面的網站上，於 `/.well-known/sub3.json` 提供以下檔案：

```json
{ "merchant": "acme", "logo": "/logo.svg" }
```

- 你任何一個開啟託管頁面並提供此檔案的網站，都會在頁面上顯示其自己的標誌。它不必是你商戶的網站：一個商戶 ID 可以有任意數量的產品網站，各自提供自己的檔案。
- 在你商戶的網站（你註冊的 URL）上，付款頁面亦會顯示 `@acme` 及已驗證的 ✓；控制台的 **域名驗證** 卡片會顯示其狀態。
- `logo` 是同一主機上的路徑，或任何主機（CDN、你的主網站）上的 `https://` URL：PNG、JPEG、WebP 或 SVG，最大 256 KB。網站必須使用 HTTPS，因此請先部署再檢查。sub3 會把結果快取 10 分鐘。
- **切勿為了讓產品網站運作而更改商戶的網站。** 對於你在此商戶 ID 下出售的每個 App，它都是你在付款頁面上的身份。

Node 範例在 [`node/app.mjs`](https://sub3.dev/examples/node/app.mjs) 中提供此檔案。

## 3. 加入登入功能

把 [`node/public/sub3.js`](https://sub3.dev/examples/node/public/sub3.js) 複製到你的前端。其中的 `openSub3` 會把用戶帶到託管頁面，完成後再帶同結果返回你的頁面；`readSub3Result()` 負責讀取結果。設定 `redirect: false` 時，它會改為在彈出視窗中開啟頁面，並以結果 resolve；此時請在點擊事件中調用它，否則瀏覽器會封鎖彈出視窗。

取自 [`node/public/app.js`](https://sub3.dev/examples/node/public/app.js)：

```js
const options = () => ({ site: config.site, redirect: !$('popup').checked });

// Sign in from a click. merchant=acme lets the page show your site's logo (from its /.well-known/sub3.json).
async function signIn() {
	const handle = config.product.split('/')[0];
	await receive(await openSub3(`/login?merchant=${handle}`, options()));
}
```

用戶連接錢包並簽署一則訊息，不收任何費用。結果為 `{ address, token, expiresAt }`。用戶返回你的頁面後，`readSub3Result()` 會在頁面載入時從 URL 讀取結果。結果放在 URL fragment 中，並會取代原有的 `#hash`，因此使用 hash 路由（`#/page`）的 App 應改用彈出視窗。

把 token 以 `Authorization: Bearer <token>` 傳送到你的伺服器，並在伺服器上驗證。它是 EdDSA JWT，有效期 7 天，以 `https://sub3.dev/.well-known/jwks.json` 上的密鑰簽署。取自 [`node/sub3.mjs`](https://sub3.dev/examples/node/sub3.mjs)（`npm install jose`）：

```js
const { payload } = await jwtVerify(token, keys.get(config.api), {
	algorithms: ['EdDSA'],
	issuer: config.site,
	audience: config.origin
});
```

- `issuer` 是 sub3 網站（`https://sub3.dev`，沙盒上則為 `%SANDBOX_SITE%`）；`audience` 是你頁面的確切 origin：scheme、主機及連接埠，不含路徑或結尾斜線。
- 用戶 ID 是 `sub`，即小寫的錢包地址。
- token 無效代表「請重新登入」（401）。如果無法取得 sub3 的密鑰，請回應 503，並保持用戶的登入狀態。
- 開啟彈出視窗的頁面，不要以 `Cross-Origin-Opener-Policy: same-origin` 提供。

## 4. 加入付款按鈕

付款就是一條指向 `/checkout` 的連結，附帶產品、商品及已登入的用戶。取自 [`node/public/app.js`](https://sub3.dev/examples/node/public/app.js)：

```js
// Buy from a click. The checkout page chooses purchase, renewal or upgrade from the chain.
async function buy(item, units) {
	const path = checkoutPath(config.product, item.key, { units, user: account.user });
	await receive(await openSub3(path, options()));
}
```

`units` 是會員計劃的月數（12 即一年，按 10 個月收費）或點數包的數量；永久商品會忽略此參數。付款頁面會讀取鏈上數據，再決定這次點擊的意思：

| 用戶的會籍                                   | 付款頁面                                       |
| -------------------------------------------- | ---------------------------------------------- |
| 沒有，或已到期                               | 即時開始新會籍                                 |
| 生效中，且為同一會員計劃                     | 續期：時間加到結束日之後                       |
| 生效中，級別低於此會員計劃，且由用戶本人付款 | 即時升級，按全價收費；舊會員計劃的剩餘時間作廢 |
| 其他情況（並非更高級別，或由他人付款）       | 須待目前的會籍結束後才可購買                   |

結果會指明訂單（`payer`、`orderId`）。**它只是一個提示你更新的信號**：把它傳送到你的伺服器，由伺服器查詢訂單並重新讀取存取權限。伺服器端取自 [`node/sub3.mjs`](https://sub3.dev/examples/node/sub3.mjs)：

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

## 5. 在伺服器上檢查存取權限

在提供任何付費內容之前，你的伺服器會查詢 `GET https://sub3.dev/v1/access?product=acme/app&user=0x…`。這是唯一的權益檢查，回應包含某位用戶在某個產品的全部資料：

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

- **會員計劃。** 在 `start <= now < end` 期間享有存取權限。請讀取 `tier` 及 `level`，切勿依據「最後購買的項目」：升級會即時取代原有的會員計劃。如果用戶從未訂閱，`membership` 為 `null`。
- **額度週期。** 如果會員計劃包含每月配額，請按 `cycle.id` 發放。週期是從 `start` 起計的 30 日；新週期會自動由零開始。續期會保留目前的週期；升級則會開始新週期，因此較高的配額即時可用。
- **永久。** `lifetime` 列出用戶擁有的永久商品。

把回應轉換成你 App 的規則。最常見的情況是全站付費牆：讓任何持有生效中會員計劃或任何永久商品的用戶進入（下面的 `paid`），無須用到商品識別碼。只有在各個計劃之間確實有分別時，才需要用到級別或識別碼。取自 [`node/config.mjs`](https://sub3.dev/examples/node/config.mjs)：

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

為每位用戶把回應快取 30 至 60 秒，並在付款後重新讀取最新回應；[`node/sub3.mjs`](https://sub3.dev/examples/node/sub3.mjs) 中的 `getAccess` 兩者都會處理。如果 sub3 無法回應（逾時、429 或 502），結果即屬未知：請重試，**切勿當作「未付款」處理**。

## 6. 出售點數包

點數包付款是一張鏈上收據，以 `(chainId, contract, payer, orderId)` 識別。sub3 不記錄任何餘額：你的伺服器須在記錄收據的同一個數據庫交易中，把收據的 `credits` 加到用戶的餘額，而且**只加一次**。取自 [`node/ledger.mjs`](https://sub3.dev/examples/node/ledger.mjs)：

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

用戶有時會在付款後、結果送達前關閉視窗，或在另一部裝置上付款。每當用戶登入或查看餘額時，請用 `GET /v1/orders?product=acme/app&user=0x…` 列出其訂單，並以同一流程為每個已確認的點數包加入點數；[`node/sub3.mjs`](https://sub3.dev/examples/node/sub3.mjs) 中的 `syncPacks` 就是做這件事。點數是十進制字串：請使用 `BigInt`，切勿使用 `Number`。

## 7. 正式推出

沙盒與正式環境是兩個獨立的網絡，網站、API、合約及登入 session 都各自分開。所有東西都不會轉移過去：正式推出即是在正式環境重做第 1 步，再切換一項設定。

1. **在沙盒上完成端對端測試。** 登入、以測試用 USDC 購買每項商品，並檢查存取權限及點數。如需不用錢包的自動化測試，可讓你的後端連接 [`testing/fake-sub3.mjs`](https://sub3.dev/examples/testing/fake-sub3.mjs) 中的模擬 sub3 API（[做法](https://sub3.dev/examples/testing/README.md)）。
2. **在正式環境建立相同的商戶 ID 及產品。** 在[正式環境控制台](%PRODUCTION_SITE%/dashboard)註冊相同的商戶 ID，並以相同的產品識別碼及商品識別碼建立產品。這需要支付真實的 US$20。
3. **切換你的 App。** 設定 `SUB3_ENVIRONMENT=production`，讓它改為指向 `%PRODUCTION_SITE%` 而非 `%SANDBOX_SITE%`。程式碼的其他部分都不用改。以 HTTPS 提供 App，並以你的真實 origin 作為 token 的 audience（`APP_ORIGIN`）。登入只會在這個確切的 origin 上運作：預覽 URL、`workers.dev` 地址及自訂域名都是不同的 origin，因此只提供其中一個，其餘的請關閉或重新導向。
4. **保持兩者分隔。** 切勿在沙盒與正式環境之間共用登入 session、帳本或數據庫：沙盒中的購買絕不能解鎖任何真實內容。
5. **檢查你的標誌**：從你的正式網站開啟登入頁面。

## 下一步

- [規範](https://sub3.dev/spec)：每個整合都依賴的已凍結合約、API 及託管頁面。
- [llms.txt](https://sub3.dev/llms.txt)：把整個整合流程寫在一個檔案內，供你的 AI 編程助手使用，並附完整 API 參考。
- [Node 範例](https://sub3.dev/examples/node/README.md)：可直接執行的 App，包含登入、會員計劃、一項永久商品及點數包。
- [Cloudflare 範例](https://sub3.dev/examples/cloudflare/README.md)：同一個 App 在 Workers 上運行，以 Durable Object 作為帳本。
- [不用錢包的測試](https://sub3.dev/examples/testing/README.md)：供你的後端進行端對端測試的模擬 sub3 API。
- [自行購買的 AI 代理](https://sub3.dev/examples/agent/README.md)：預覽功能。當你的 App 表示點數已用完時，擁有自己錢包的 AI 代理會透過 x402 連結購買點數包。
- [所有範例檔案](https://sub3.dev/examples.txt)，以及在 React、Vue、Svelte、Next.js 等框架中[各部分應放在哪裏](https://sub3.dev/examples/frameworks.md)。
