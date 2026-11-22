# Tích hợp sub3 vào ứng dụng của bạn

Hướng dẫn từng bước cho lập trình viên. Nếu AI lập trình viết mã cho bạn, hãy tự làm bước 1, rồi đưa cho nó câu
lệnh mà bảng điều khiển hiển thị cho sản phẩm của bạn:

> Tích hợp sub3 vào ứng dụng này cho sản phẩm acme/app của tôi, theo hướng dẫn tại https://sub3.dev/llms.txt.

[llms.txt](https://sub3.dev/llms.txt) gói toàn bộ phần tích hợp này trong một tệp, dành cho agent. Hợp đồng và
API mà cả hai dựa vào đã được cố định trong [đặc tả](https://sub3.dev/spec).

## Bạn sẽ xây dựng gì

Người dùng đăng nhập bằng ví crypto và thanh toán cho bạn bằng USDC trên Arc, từ ví trên điện thoại (bằng cách
quét mã QR) hoặc ví trên trình duyệt. Mỗi khoản thanh toán được chia on-chain: giá bán trừ phí sub3 (1% + 0,05 US$)
chuyển thẳng vào ví bạn trong cùng giao dịch, và sub3 không bao giờ giữ tiền. Ứng dụng của bạn mở hai trang do
sub3 lưu trữ, `/login` và `/checkout`, còn máy chủ của bạn hỏi một API công khai xem mỗi người dùng được dùng
những gì. Không cần tài khoản, khóa API, SDK hay webhook.

Một sản phẩm, ví dụ `acme/app`, có thể bán ba loại gói:

| Loại               | Cách hoạt động                                                                                                                                                                                                 |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Gói thành viên** | Trả theo tháng, có cấp. 12 tháng có giá bằng 10 tháng. Mỗi người dùng có một gói thành viên cho mỗi sản phẩm: lên cấp cao hơn là nâng cấp, có hiệu lực ngay; xuống cấp thấp hơn phải chờ gói hiện tại hết hạn. |
| **Gói trọn đời**   | Mua một lần, dùng mãi mãi.                                                                                                                                                                                     |
| **Gói credit**     | Mua bao nhiêu lần cũng được. Mỗi lần thanh toán là một biên nhận; máy chủ của bạn cộng số credit trong đó vào số dư mà máy chủ tự lưu.                                                                         |

**Bắt đầu với sandbox.** Hãy xây dựng và kiểm thử mọi thứ trên [môi trường sandbox](%SANDBOX_SITE%): môi trường này chạy
trên Arc Testnet với USDC thử nghiệm miễn phí từ https://faucet.circle.com, và không đụng đến tiền thật. Khi mọi
thứ đã chạy trọn vẹn, bạn tạo cùng ID người bán và sản phẩm trên [sub3.dev](%PRODUCTION_SITE%) rồi đổi một thiết
lập (bước 7). Trong các ví dụ, thiết lập đó là `SUB3_ENVIRONMENT`: `sandbox` (mặc định) dùng `%SANDBOX_SITE%`,
`production` dùng `%PRODUCTION_SITE%`; mỗi địa chỉ là URL gốc của cả các trang do sub3 lưu trữ lẫn API. Các URL
trong những bước dưới đây là của môi trường chính thức; trên sandbox, chúng bắt đầu bằng `%SANDBOX_SITE%`.

## 1. Tạo ID người bán và sản phẩm trong bảng điều khiển

Hãy tự làm bước này bằng ví của chính bạn, kể cả khi AI lập trình viết mã: ID người bán và sản phẩm quyết định
tiền chuyển về đâu và ai nắm quyền kiểm soát. Agent không bao giờ cần đến ví của bạn hay khóa của ví.

1. Mở [bảng điều khiển sandbox](%SANDBOX_SITE%/dashboard) và kết nối ví. Nhận USDC thử nghiệm miễn phí tại
   https://faucet.circle.com: số USDC này dùng để trả phí đăng ký và phí mạng, vì Arc thu phí mạng bằng USDC.
2. Chọn **Đăng ký người bán**: ID người bán của bạn (`@acme`), trang web và địa chỉ nhận tiền.
3. Tạo một sản phẩm (`acme/app`) rồi thêm các gói thành viên, gói trọn đời và gói credit.

ID người bán là tên cố định của bạn trên sub3; phí đăng ký là 20 US$, trả một lần, và ID thuộc về ví của bạn. Các
sản phẩm nằm dưới ID này, và các gói của sản phẩm là thứ người dùng mua. Trang sản phẩm trong bảng điều khiển
hiển thị câu lệnh dành cho AI lập trình của bạn.

Nên biết trước khi chọn tên:

- ID người bán, khóa sản phẩm và khóa của gói là **cố định**. Tên, giá, trang web và địa chỉ nhận tiền thì đổi
  được.
- Giá tính bằng đô la, tối thiểu 0,10 US$. Giá của gói thành viên là giá mỗi tháng.
- Mỗi sản phẩm có tối đa 32 gói. Gói chỉ có thể ngừng bán, không bao giờ bị xóa, và gói đã ngừng bán vẫn giữ
  nguyên những gì người dùng đã mua.
- ID người bán được đăng ký riêng trên sandbox và trên môi trường chính thức. Hãy đăng ký sớm trên
  [sub3.dev](%PRODUCTION_SITE%/dashboard) để giữ tên.

<details>
<summary>Nâng cao: tự động hóa việc thiết lập bằng dòng lệnh</summary>

Nếu muốn viết script cho phần thiết lập, CLI (không bắt buộc) làm được việc tương tự ngay trong terminal của bạn.
CLI là một tệp duy nhất, cần Node 22+ và `viem`, và ký bằng khóa ví của bạn, nên hãy tự chạy và không bao giờ đưa
khóa cho agent:

```sh
curl -fsSO https://sub3.dev/sub3.mjs && npm install viem
export SUB3_ENVIRONMENT=sandbox   # then production when you go live
export SUB3_PRIVATE_KEY=0x…       # the merchant owner's wallet; never put it in a prompt or a file in git
node sub3.mjs merchant register acme --url https://acme.com --pay-to 0xYourPayoutAddress
node sub3.mjs product create acme/app --name "Acme App" \
  --tier basic:1:5:Basic --tier pro:2:20:Pro --lifetime forever:99:Forever --pack credits:5:1000:"1000 credits"
```

Mỗi lệnh chỉ mô phỏng và in ra những gì sẽ làm; thêm `--send` để gửi thật lên mạng. Hướng dẫn đầy đủ có tại
[create-product.md](https://sub3.dev/examples/create-product.md).

</details>

## 2. Hiển thị logo của bạn

Trang đăng nhập và trang thanh toán cho người dùng biết họ đang giao dịch với ai. Để logo của bạn xuất hiện ở đó,
hãy phục vụ tệp này từ trang web mở các trang đó, tại `/.well-known/sub3.json`:

```json
{ "merchant": "acme", "logo": "/logo.svg" }
```

- Bất kỳ trang web nào của bạn mở các trang do sub3 lưu trữ và phục vụ tệp này đều hiển thị logo riêng của nó ở
  đó. Trang đó không cần là trang web của người bán: một ID người bán có thể có bao nhiêu trang sản phẩm cũng
  được, mỗi trang có tệp riêng.
- Trên trang web của người bán (URL bạn đã đăng ký), trang thanh toán còn hiển thị `@acme` kèm dấu ✓ đã xác minh;
  thẻ **Xác minh tên miền** trong bảng điều khiển cho biết trạng thái.
- `logo` là một đường dẫn trên cùng host, hoặc một URL `https://` trên bất kỳ host nào (một CDN, trang chính của
  bạn): PNG, JPEG, WebP hoặc SVG, tối đa 256 KB. Trang web phải chạy HTTPS, nên hãy triển khai trước khi kiểm tra.
  sub3 lưu kết quả trong bộ nhớ đệm 10 phút.
- **Đừng bao giờ đổi trang web của người bán chỉ để một trang sản phẩm chạy được.** Đó là danh tính của bạn tại
  trang thanh toán, cho mọi ứng dụng bạn bán dưới ID người bán này.

Ví dụ Node phục vụ tệp này từ [`node/app.mjs`](https://sub3.dev/examples/node/app.mjs).

## 3. Thêm đăng nhập

Sao chép [`node/public/sub3.js`](https://sub3.dev/examples/node/public/sub3.js) vào frontend của bạn. Hàm
`openSub3` trong đó đưa người dùng đến một trang do sub3 lưu trữ, rồi trang này đưa họ trở lại trang của bạn kèm
kết quả; `readSub3Result()` đọc kết quả đó. Với `redirect: false`, hàm sẽ mở trang trong cửa sổ bật lên và trả về
kết quả; khi đó hãy gọi hàm từ một cú nhấp chuột, nếu không trình duyệt sẽ chặn cửa sổ bật lên.

Trích từ [`node/public/app.js`](https://sub3.dev/examples/node/public/app.js):

```js
const options = () => ({ site: config.site, redirect: !$('popup').checked });

// Sign in from a click. merchant=acme lets the page show your site's logo (from its /.well-known/sub3.json).
async function signIn() {
	const handle = config.product.split('/')[0];
	await receive(await openSub3(`/login?merchant=${handle}`, options()));
}
```

Người dùng kết nối ví và ký một tin nhắn, không mất phí. Kết quả là `{ address, token, expiresAt }`. Người dùng
quay lại trang của bạn, và `readSub3Result()` đọc kết quả từ URL khi trang tải. Kết quả nằm trong fragment của
URL và thay thế mọi `#hash`, vì vậy ứng dụng dùng hash routing (`#/page`) nên mở bằng cửa sổ bật lên.

Gửi token lên máy chủ dưới dạng `Authorization: Bearer <token>` và xác minh ở đó. Đây là JWT EdDSA, có hiệu lực 7
ngày, được ký bằng các khóa tại `https://sub3.dev/.well-known/jwks.json`. Trích từ
[`node/sub3.mjs`](https://sub3.dev/examples/node/sub3.mjs) (`npm install jose`):

```js
const { payload } = await jwtVerify(token, keys.get(config.api), {
	algorithms: ['EdDSA'],
	issuer: config.site,
	audience: config.origin
});
```

- `issuer` là trang sub3 (`https://sub3.dev`, hoặc `%SANDBOX_SITE%` trên sandbox); `audience` là origin chính xác
  của trang bạn: scheme, host và port, không có đường dẫn hay dấu gạch chéo ở cuối.
- ID người dùng là `sub`, tức địa chỉ ví viết thường.
- Token không hợp lệ nghĩa là “hãy đăng nhập lại” (401). Nếu không lấy được khóa của sub3, hãy trả về 503 và giữ
  phiên đăng nhập của người dùng.
- Đừng phục vụ trang mở cửa sổ bật lên với `Cross-Origin-Opener-Policy: same-origin`.

## 4. Thêm nút thanh toán

Mỗi lần thanh toán là một liên kết đến `/checkout`, kèm sản phẩm, gói và người dùng đã đăng nhập. Trích từ
[`node/public/app.js`](https://sub3.dev/examples/node/public/app.js):

```js
// Buy from a click. The checkout page chooses purchase, renewal or upgrade from the chain.
async function buy(item, units) {
	const path = checkoutPath(config.product, item.key, { units, user: account.user });
	await receive(await openSub3(path, options()));
}
```

`units` là số tháng với gói thành viên (12 là một năm, tính giá 10 tháng) hoặc số gói với gói credit; gói trọn
đời bỏ qua tham số này. Trang thanh toán đọc blockchain và quyết định cú nhấp đó nghĩa là gì:

| Gói thành viên của người dùng                                       | Trang thanh toán                                                      |
| ------------------------------------------------------------------- | --------------------------------------------------------------------- |
| chưa có, hoặc đã hết hạn                                            | bắt đầu gói thành viên mới ngay                                       |
| còn hiệu lực, cùng gói                                              | gia hạn: thời gian được cộng vào cuối                                 |
| còn hiệu lực ở cấp thấp hơn gói này, và chính người dùng thanh toán | nâng cấp ngay, với giá đầy đủ; thời gian còn lại của gói cũ sẽ bị mất |
| mọi trường hợp khác (không phải cấp cao hơn, hoặc người khác trả)   | chỉ mua được sau khi gói thành viên hiện tại kết thúc                 |

Kết quả cho biết đơn hàng (`payer`, `orderId`). **Kết quả chỉ là tín hiệu để làm mới**: hãy gửi lên máy chủ, để
máy chủ tra cứu đơn hàng và đọc lại quyền truy cập. Trên máy chủ, trích từ
[`node/sub3.mjs`](https://sub3.dev/examples/node/sub3.mjs):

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

## 5. Kiểm tra quyền truy cập trên máy chủ

Trước mọi tính năng trả phí, máy chủ của bạn gọi `GET https://sub3.dev/v1/access?product=acme/app&user=0x…`. Đây là
cách kiểm tra quyền duy nhất, và câu trả lời chứa mọi thông tin về một người dùng với một sản phẩm:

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

- **Gói thành viên.** Quyền truy cập có hiệu lực khi `start <= now < end`. Hãy đọc `tier` và `level`, đừng bao giờ
  dựa vào “thứ mua gần nhất”: nâng cấp sẽ thay gói ngay lập tức. `membership` là `null` nếu người dùng chưa từng
  đăng ký.
- **Chu kỳ hạn mức.** Nếu gói thành viên có hạn mức theo tháng, hãy cấp hạn mức theo `cycle.id`. Mỗi chu kỳ dài 30
  ngày, tính từ `start`; chu kỳ mới tự bắt đầu lại từ 0. Gia hạn giữ nguyên chu kỳ hiện tại; nâng cấp bắt đầu chu
  kỳ mới, nên hạn mức cao hơn có ngay.
- **Trọn đời.** `lifetime` liệt kê các gói trọn đời người dùng sở hữu.

Chuyển câu trả lời thành quy tắc của ứng dụng. Với paywall cho toàn bộ trang, trường hợp phổ biến nhất, hãy cho
vào bất kỳ ai có gói thành viên còn hiệu lực hoặc bất kỳ gói trọn đời nào (`paid` bên dưới); không cần đến khóa của
gói. Chỉ dùng cấp hay khóa cho những gì thực sự khác nhau giữa các gói. Trích từ
[`node/config.mjs`](https://sub3.dev/examples/node/config.mjs):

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

Lưu câu trả lời trong bộ nhớ đệm 30 đến 60 giây cho mỗi người dùng, và đọc mới sau mỗi lần thanh toán; `getAccess`
trong [`node/sub3.mjs`](https://sub3.dev/examples/node/sub3.mjs) làm cả hai việc. Nếu sub3 không trả lời được
(hết thời gian chờ, lỗi 429 hoặc 502), câu trả lời là chưa biết: hãy thử lại, và **đừng bao giờ coi đó là “chưa
thanh toán”**.

## 6. Bán gói credit

Mỗi lần thanh toán gói credit là một biên nhận on-chain, định danh bằng `(chainId, contract, payer, orderId)`.
sub3 không lưu số dư: máy chủ của bạn cộng `credits` của biên nhận vào số dư của người dùng **đúng một lần**, trong
cùng giao dịch cơ sở dữ liệu ghi lại biên nhận đó. Trích từ
[`node/ledger.mjs`](https://sub3.dev/examples/node/ledger.mjs):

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

Có khi người dùng thanh toán rồi đóng cửa sổ trước khi nhận được kết quả, hoặc thanh toán từ thiết bị khác. Khi
đăng nhập và mỗi lần người dùng mở số dư của họ, hãy liệt kê các đơn hàng bằng
`GET /v1/orders?product=acme/app&user=0x…` và cộng credit cho từng gói credit đã được xác nhận theo cùng cách đó;
`syncPacks` trong [`node/sub3.mjs`](https://sub3.dev/examples/node/sub3.mjs) làm việc này. Credit là chuỗi số
thập phân: hãy dùng `BigInt`, đừng bao giờ dùng `Number`.

## 7. Chạy chính thức

Sandbox và môi trường chính thức là hai mạng riêng, với trang web, API, hợp đồng và phiên đăng nhập riêng. Không
có gì được chuyển sang: chạy chính thức nghĩa là làm lại bước 1 trên môi trường chính thức và đổi một thiết lập.

1. **Kiểm thử trọn vẹn trên sandbox.** Đăng nhập, mua từng gói bằng USDC thử nghiệm, rồi kiểm tra quyền truy cập
   và credit. Để kiểm thử tự động mà không cần ví, hãy chạy backend với API sub3 giả lập trong
   [`testing/fake-sub3.mjs`](https://sub3.dev/examples/testing/fake-sub3.mjs)
   ([cách dùng](https://sub3.dev/examples/testing/README.md)).
2. **Tạo cùng ID người bán và sản phẩm trên môi trường chính thức.** Trong
   [bảng điều khiển chính thức](%PRODUCTION_SITE%/dashboard), đăng ký cùng ID người bán và tạo sản phẩm với cùng
   khóa sản phẩm và khóa của các gói. Lần này bạn trả 20 US$ thật.
3. **Chuyển ứng dụng sang môi trường chính thức.** Đặt `SUB3_ENVIRONMENT=production` để ứng dụng dùng
   `%PRODUCTION_SITE%` thay cho `%SANDBOX_SITE%`. Không phải đổi gì khác trong mã. Phục vụ ứng dụng qua HTTPS, với
   origin thật làm audience của token (`APP_ORIGIN`). Đăng nhập chỉ hoạt động trên đúng origin đó: URL preview,
   địa chỉ `workers.dev` và tên miền riêng là các origin khác nhau, nên hãy chỉ phục vụ một origin và tắt hoặc
   chuyển hướng các origin còn lại.
4. **Tách riêng hai môi trường.** Đừng bao giờ dùng chung phiên đăng nhập, sổ cái hay cơ sở dữ liệu giữa sandbox và
   môi trường chính thức: một giao dịch mua trên sandbox không bao giờ được mở khóa thứ gì thật.
5. **Kiểm tra logo** bằng cách mở trang đăng nhập từ trang web chính thức của bạn.

## Tiếp theo

- [Đặc tả](https://sub3.dev/spec): hợp đồng, API và các trang do sub3 lưu trữ đã được cố định, mà mọi bản tích
  hợp đều dựa vào.
- [llms.txt](https://sub3.dev/llms.txt): toàn bộ phần tích hợp này trong một tệp cho AI lập trình của bạn, kèm tài
  liệu tham khảo API đầy đủ.
- [Ví dụ Node](https://sub3.dev/examples/node/README.md): một ứng dụng chạy được, có đăng nhập, gói thành viên, gói
  trọn đời và gói credit.
- [Ví dụ Cloudflare](https://sub3.dev/examples/cloudflare/README.md): cùng ứng dụng đó chạy trên Workers, với sổ
  cái dùng Durable Object.
- [Kiểm thử không cần ví](https://sub3.dev/examples/testing/README.md): API sub3 giả lập cho các bài kiểm thử đầu
  cuối của backend.
- [Agent tự mua hàng](https://sub3.dev/examples/agent/README.md): bản xem trước. Một agent có ví riêng mua gói
  credit qua liên kết x402 khi ứng dụng của bạn báo rằng nó đã hết credit.
- [Tất cả tệp ví dụ](https://sub3.dev/examples.txt), và [đặt từng phần ở đâu](https://sub3.dev/examples/frameworks.md)
  trong React, Vue, Svelte, Next.js và các framework khác.
