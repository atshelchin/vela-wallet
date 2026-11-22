# 為您的 App 串接 sub3

這是一份給開發者的逐步串接指南。如果由 AI 程式助理撰寫程式碼，請自行完成步驟 1，再把管理後台為您的產品顯示的那句話交給它：

> 請參考 https://sub3.dev/llms.txt，為這個 App 串接 sub3，我的產品是 acme/app。

[llms.txt](https://sub3.dev/llms.txt) 把整個串接流程整理成一個檔案，供 AI 代理使用。兩者依據的合約與 API 都定義在[規格](https://sub3.dev/spec)中，且已凍結。

## 您將打造的功能

您的使用者以加密貨幣錢包登入，並在 Arc 上用 USDC 付款給您，可以使用手機錢包（掃描 QR Code）或瀏覽器錢包。每筆付款都在鏈上拆分：價格扣除 sub3 手續費（1% + US$0.05）後，在同一筆交易中直接進入您的錢包，sub3 從不經手資金。您的 App 會開啟兩個代管頁面 `/login` 和 `/checkout`，您的伺服器則透過一個公開 API 查詢每位使用者可以使用哪些內容。不需要帳號、API 金鑰、SDK 或 webhook。

一個產品（例如 `acme/app`）可以販售三種商品：

| 類型         | 運作方式                                                                                                                                          |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| **會員方案** | 有等級的月訂閱。12 個月只收 10 個月的費用。每位使用者在一個產品中只能有一個會員方案：升級到更高等級會立即生效；降到較低等級則要等目前的方案到期。 |
| **永久商品** | 購買一次，永久擁有。                                                                                                                              |
| **點數包**   | 可以重複購買任意次數。每筆付款都是一張收據；您的伺服器會把其中的點數加到自行記錄的餘額中。                                                        |

**先用沙盒**。所有功能都先在[沙盒](%SANDBOX_SITE%)上開發和測試：沙盒執行於 Arc Testnet，使用 https://faucet.circle.com 提供的免費測試用 USDC，完全不會動到真實資金。整個流程都能順利運作後，再到 [sub3.dev](%PRODUCTION_SITE%) 建立相同的商家 ID 與產品，並切換一項設定（步驟 7）。在範例中，這項設定是 `SUB3_ENVIRONMENT`：`sandbox`（預設值）使用 `%SANDBOX_SITE%`，`production` 使用 `%PRODUCTION_SITE%`；兩者分別是代管頁面與 API 共用的基礎網址。以下步驟中的網址都是正式環境的；在沙盒上則改以 `%SANDBOX_SITE%` 開頭。

## 1. 在管理後台建立商家 ID 與產品

即使由 AI 程式助理撰寫程式碼，這一步也請您用自己的錢包親自完成：商家 ID 與產品決定了款項流向哪裡、由誰控制。AI 代理永遠不需要您的錢包或私鑰。

1. 開啟[沙盒管理後台](%SANDBOX_SITE%/dashboard)並連結錢包。到 https://faucet.circle.com 領取免費的測試用 USDC：它可以支付註冊費和網路手續費，Arc 的網路手續費以 USDC 收取。
2. 選擇 **註冊商家**：填入您的商家 ID（`@acme`）、網站，以及接收付款的地址。
3. 建立產品（`acme/app`），並加入會員方案、永久商品和點數包。

商家 ID 是您在 sub3 上的永久名稱，只需支付一次 US$20，並歸您的錢包所有。產品歸在商家 ID 底下，使用者購買的則是產品中的商品。管理後台的產品頁面會顯示要交給 AI 程式助理的那句話。

決定名稱前，請先了解：

- 商家 ID、產品識別碼與商品識別碼都是**永久的**。名稱、價格、網站和收款地址則可以變更。
- 價格以美元計，最低 US$0.10。會員方案的價格是月費。
- 一個產品最多 32 個商品。商品只能停售，無法刪除；停售的商品仍會保留使用者已購買的內容。
- 沙盒和正式環境的商家 ID 是分開註冊的。請盡早在 [sub3.dev](%PRODUCTION_SITE%/dashboard) 註冊，保住您的名稱。

<details>
<summary>進階：用命令列自動完成設定</summary>

如果想用腳本完成設定，可以在自己的終端機使用選用的 CLI，效果相同。它是一個檔案，需要 Node 22+ 與 `viem`，並以您錢包的私鑰簽署，所以請自己執行，絕對不要把私鑰交給 AI 代理：

```sh
curl -fsSO https://sub3.dev/sub3.mjs && npm install viem
export SUB3_ENVIRONMENT=sandbox   # then production when you go live
export SUB3_PRIVATE_KEY=0x…       # the merchant owner's wallet; never put it in a prompt or a file in git
node sub3.mjs merchant register acme --url https://acme.com --pay-to 0xYourPayoutAddress
node sub3.mjs product create acme/app --name "Acme App" \
  --tier basic:1:5:Basic --tier pro:2:20:Pro --lifetime forever:99:Forever --pack credits:5:1000:"1000 credits"
```

每個指令都只會模擬並印出它將執行的動作；加上 `--send` 才會廣播。完整操作說明請見 [create-product.md](https://sub3.dev/examples/create-product.md)。

</details>

## 2. 顯示您的 Logo

登入與結帳頁面會讓使用者知道自己在跟誰交易。若要在這些頁面顯示您的 Logo，請從開啟這些頁面的網站，在 `/.well-known/sub3.json` 提供這個檔案：

```json
{ "merchant": "acme", "logo": "/logo.svg" }
```

- 您任何一個會開啟代管頁面並提供這個檔案的網站，都會在頁面上顯示自己的 Logo。它不必是您商家的網站：一個商家 ID 可以有任意數量的產品網站，各自放一份檔案。
- 在您商家的網站（註冊時填的網址）上，結帳頁面還會顯示 `@acme` 與已驗證的 ✓；管理後台的 **網域驗證** 卡片會顯示驗證狀態。
- `logo` 是同一主機上的路徑，或任何主機（CDN、您的主網站）上的 `https://` 網址：PNG、JPEG、WebP 或 SVG，最大 256 KB。網站必須使用 HTTPS，所以請先部署再檢查。sub3 會將結果快取 10 分鐘。
- **絕對不要為了讓某個產品網站正常運作而變更商家的網站**。在您以這個商家 ID 販售的每個 App 中，它都是您在結帳頁面上的身分。

Node 範例在 [`node/app.mjs`](https://sub3.dev/examples/node/app.mjs) 中提供這個檔案。

## 3. 加入登入功能

把 [`node/public/sub3.js`](https://sub3.dev/examples/node/public/sub3.js) 複製到您的前端。其中的 `openSub3` 會將使用者帶到代管頁面，頁面完成後會帶著結果回到您的頁面；`readSub3Result()` 負責讀取結果。設定 `redirect: false` 時，它會改以彈出式視窗開啟頁面，並以結果 resolve；這時請在點擊事件中呼叫它，否則瀏覽器會封鎖彈出式視窗。

摘自 [`node/public/app.js`](https://sub3.dev/examples/node/public/app.js)：

```js
const options = () => ({ site: config.site, redirect: !$('popup').checked });

// Sign in from a click. merchant=acme lets the page show your site's logo (from its /.well-known/sub3.json).
async function signIn() {
	const handle = config.product.split('/')[0];
	await receive(await openSub3(`/login?merchant=${handle}`, options()));
}
```

使用者連結錢包並簽署一則訊息，不需任何費用。結果是 `{ address, token, expiresAt }`。使用者回到您的頁面後，`readSub3Result()` 會在頁面載入時從網址讀取結果。結果放在網址的 fragment 中，會取代原有的 `#hash`，所以使用 hash 路由（`#/page`）的 App 應該改用彈出式視窗。

將 token 以 `Authorization: Bearer <token>` 傳送到您的伺服器，並在伺服器端驗證。它是 EdDSA JWT，效期 7 天，以 `https://sub3.dev/.well-known/jwks.json` 中的金鑰簽署。摘自 [`node/sub3.mjs`](https://sub3.dev/examples/node/sub3.mjs)（`npm install jose`）：

```js
const { payload } = await jwtVerify(token, keys.get(config.api), {
	algorithms: ['EdDSA'],
	issuer: config.site,
	audience: config.origin
});
```

- `issuer` 是 sub3 網站（`https://sub3.dev`，沙盒上為 `%SANDBOX_SITE%`）；`audience` 是您頁面的確切 origin：scheme、host 和 port，不含路徑，結尾也沒有斜線。
- 使用者 ID 是 `sub`，也就是小寫的錢包地址。
- token 無效代表「請重新登入」（401）。如果無法取得 sub3 的金鑰，請回應 503，並讓使用者維持登入狀態。
- 開啟彈出式視窗的頁面，回應標頭不要設定 `Cross-Origin-Opener-Policy: same-origin`。

## 4. 加入結帳按鈕

結帳就是一個指向 `/checkout` 的連結，帶有產品、商品和已登入的使用者。摘自 [`node/public/app.js`](https://sub3.dev/examples/node/public/app.js)：

```js
// Buy from a click. The checkout page chooses purchase, renewal or upgrade from the chain.
async function buy(item, units) {
	const path = checkoutPath(config.product, item.key, { units, user: account.user });
	await receive(await openSub3(path, options()));
}
```

`units` 是會員方案的月數（12 代表一年，收 10 個月的費用）或點數包的包數；永久商品會忽略這個值。結帳頁面會讀取鏈上資料，決定這次點擊代表什麼：

| 使用者的會員資格                           | 結帳頁面                                   |
| ------------------------------------------ | ------------------------------------------ |
| 沒有，或已到期                             | 立即開始新的會員資格                       |
| 生效中，且是同一個方案                     | 續訂：時間加在目前到期日之後               |
| 生效中，等級低於此方案，且由使用者本人付款 | 立即升級，以全額計費；舊方案的剩餘時間作廢 |
| 其他情況（不是更高等級，或由他人付款）     | 要等目前的會員資格結束後才能購買           |

結果會指出訂單（`payer`、`orderId`）。**它只是要求重新整理的訊號**：請將它傳到您的伺服器，由伺服器查詢訂單並重新讀取存取權限。伺服器端的程式碼摘自 [`node/sub3.mjs`](https://sub3.dev/examples/node/sub3.mjs)：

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

提供任何付費內容前，您的伺服器會查詢 `GET https://sub3.dev/v1/access?product=acme/app&user=0x…`。這是唯一的權限檢查，回應包含了單一使用者在單一產品中的所有資訊：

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

- **會員方案**。在 `start <= now < end` 期間享有存取權限。請讀取 `tier` 和 `level`，不要依據「最後一次購買的項目」：升級會立即取代原本的方案。如果使用者從未訂閱，`membership` 為 `null`。
- **額度週期**。如果會員方案包含每月額度，請依 `cycle.id` 發放。週期從 `start` 起每 30 天一期；新週期會自動從零開始。續訂會延續目前的週期；升級則會開始新的週期，因此較高的額度可以立即使用。
- **永久商品**。`lifetime` 列出使用者擁有的永久商品。

把回應轉換成您 App 的規則。最常見的情況是全站付費牆：只要有生效中的會員方案或任何永久商品（下方的 `paid`）就能進入，不需要用到商品識別碼。只有方案之間真正有差異的部分，才需要用到等級或識別碼。摘自 [`node/config.mjs`](https://sub3.dev/examples/node/config.mjs)：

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

每位使用者的回應快取 30 到 60 秒，結帳後則重新讀取最新資料；[`node/sub3.mjs`](https://sub3.dev/examples/node/sub3.mjs) 中的 `getAccess` 兩者都會處理。如果 sub3 無法回應（逾時、429 或 502），代表結果未知：請重試，**絕對不要當成「未付款」處理**。

## 6. 販售點數包

點數包的付款是鏈上的一張收據，以 `(chainId, contract, payer, orderId)` 識別。sub3 不記錄餘額：您的伺服器要在記錄收據的同一個資料庫交易中，把收據的 `credits` 加到使用者的餘額，而且**只能加一次**。摘自 [`node/ledger.mjs`](https://sub3.dev/examples/node/ledger.mjs)：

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

使用者有時會在付款後、結果傳回前就關閉視窗，或是從其他裝置付款。在使用者登入時，以及每次開啟餘額時，請用 `GET /v1/orders?product=acme/app&user=0x…` 列出他們的訂單，並透過同一套流程為每個已確認的點數包加點；[`node/sub3.mjs`](https://sub3.dev/examples/node/sub3.mjs) 中的 `syncPacks` 就是做這件事。點數是十進位字串：請使用 `BigInt`，不要使用 `Number`。

## 7. 正式上線

沙盒和正式環境是不同的網路，網站、API、合約和登入工作階段也各自獨立。任何東西都不會沿用：正式上線就是在正式環境再做一次步驟 1，並切換一項設定。

1. **在沙盒上完整測試整個流程**。登入、用測試用 USDC 購買每項商品，並檢查存取權限與點數。若要進行不需錢包的自動化測試，可以讓您的後端連接 [`testing/fake-sub3.mjs`](https://sub3.dev/examples/testing/fake-sub3.mjs) 中的模擬 sub3 API（[做法](https://sub3.dev/examples/testing/README.md)）。
2. **在正式環境建立相同的商家 ID 與產品**。在[正式環境管理後台](%PRODUCTION_SITE%/dashboard)註冊相同的商家 ID，並以相同的產品識別碼與商品識別碼建立產品。這需要支付真實的 US$20。
3. **切換您的 App**。設定 `SUB3_ENVIRONMENT=production`，讓它改用 `%PRODUCTION_SITE%`，而不是 `%SANDBOX_SITE%`。程式碼的其他部分都不需要變更。透過 HTTPS 提供服務，並以您真正的 origin 作為 token 的 audience（`APP_ORIGIN`）。登入只能在那個確切的 origin 上運作：預覽網址、`workers.dev` 網址和自訂網域都是不同的 origin，所以請只提供其中一個，其他的關閉或重新導向。
4. **將兩者分開**。絕對不要在沙盒和正式環境之間共用登入工作階段、帳本或資料庫：沙盒中的購買絕對不能解鎖任何真實內容。
5. **檢查您的 Logo**：從正式網站開啟登入頁面確認。

## 下一步

- [規格](https://sub3.dev/spec)：已凍結的合約、API 和代管頁面，所有串接都以此為依據。
- [llms.txt](https://sub3.dev/llms.txt)：把整個串接流程整理成一個檔案，供您的 AI 程式助理使用，並附完整的 API 參考。
- [Node 範例](https://sub3.dev/examples/node/README.md)：可直接執行的 App，包含登入、會員方案、一項永久商品和點數包。
- [Cloudflare 範例](https://sub3.dev/examples/cloudflare/README.md)：同一個 App 部署在 Workers 上，以 Durable Object 作為帳本。
- [不需錢包的測試](https://sub3.dev/examples/testing/README.md)：模擬的 sub3 API，用於後端的端對端測試。
- [會自行購買的 AI 代理](https://sub3.dev/examples/agent/README.md)：預覽功能。擁有自己錢包的 AI 代理，會在您的 App 告知點數用完時，透過 x402 連結購買點數包。
- [所有範例檔案](https://sub3.dev/examples.txt)，以及在 React、Vue、Svelte、Next.js 等框架中[各部分該放在哪裡](https://sub3.dev/examples/frameworks.md)。
