# 앱에 sub3 연동하기

개발자를 위한 단계별 가이드예요. 코딩 에이전트에게 코드를 맡긴다면 1단계는 직접 하고, 대시보드가 제품마다
보여 주는 문장을 에이전트에게 건네세요.

> https://sub3.dev/llms.txt 문서를 따라 내 제품 acme/app용으로 이 앱에 sub3를 연동해 주세요.

[llms.txt](https://sub3.dev/llms.txt)는 에이전트를 위해 이 연동 내용을 파일 하나에 담은 문서예요. 둘 다 기반으로 하는
컨트랙트와 API는 [명세](https://sub3.dev/spec)에 고정돼 있어요.

## 만들게 될 것

사용자는 가상자산 지갑으로 로그인하고, 휴대폰 지갑(QR 코드 스캔)이나 브라우저 지갑으로 Arc에서 USDC로
결제해요. 결제 금액은 온체인에서 나뉘어요. 가격에서 sub3 수수료(1% + US$0.05)를 뺀 금액이 같은 트랜잭션 안에서
내 지갑으로 바로 들어오고, sub3는 자금을 보관하지 않아요. 앱은 호스팅 페이지 두 개(`/login`,
`/checkout`)를 열고, 서버는 공개 API 하나에 사용자마다 무엇을 이용할 수 있는지 물어봐요. 계정, API 키, SDK, 웹훅은 없어요.

`acme/app` 같은 제품 하나로 세 종류의 상품을 판매할 수 있어요.

| 유형            | 작동 방식                                                                                                                                                                                                |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **플랜**        | 등급이 있는 월 구독이에요. 12개월 요금은 10개월분이에요. 사용자는 제품마다 플랜을 하나만 이용할 수 있어요. 더 높은 등급은 바로 시작되는 업그레이드이고, 더 낮은 등급은 기존 플랜이 끝날 때까지 기다려요. |
| **평생 이용권** | 한 번 구매로 평생 이용해요.                                                                                                                                                                              |
| **크레딧 팩**   | 몇 번이든 구매할 수 있어요. 결제마다 영수증이 남고, 서버가 그 크레딧을 직접 관리하는 잔액에 더해요.                                                                                                      |

**먼저 샌드박스에서.** 모든 것을 [샌드박스](%SANDBOX_SITE%)에서 만들고 테스트하세요. 샌드박스는 Arc Testnet에서
돌아가고, https://faucet.circle.com 에서 받은 무료 테스트 USDC를 쓰며, 실제 돈은 전혀 오가지 않아요. 처음부터
끝까지 잘 작동하면 [sub3.dev](%PRODUCTION_SITE%)에서 같은 판매자 ID와 제품을 만들고 설정 하나만 바꾸면 돼요(7단계).
예제에서는 그 설정이 `SUB3_ENVIRONMENT`예요. `sandbox`(기본값)는 `%SANDBOX_SITE%`를, `production`은
`%PRODUCTION_SITE%`를 써요. 각각 호스팅 페이지와 API 모두의 기본 URL이에요. 아래 단계의 URL은 운영 환경
기준이고, 샌드박스에서는 대신 `%SANDBOX_SITE%`로 시작해요.

## 1. 대시보드에서 판매자 ID와 제품 만들기

코딩 에이전트가 코드를 작성하더라도 이 단계는 내 지갑으로 직접 하세요. 판매자 ID와 제품에 따라 돈이 어디로 가고
누가 관리하는지가 정해지기 때문이에요. 에이전트에게는 지갑도, 지갑 키도 필요 없어요.

1. [샌드박스 대시보드](%SANDBOX_SITE%/dashboard)를 열고 지갑을 연결하세요. https://faucet.circle.com 에서
   무료 테스트 USDC를 받으세요. 이 USDC로 등록비와 네트워크 수수료를 내요. Arc는 네트워크 수수료를 USDC로 받아요.
2. **판매자 등록하기**를 선택하고 판매자 ID(`@acme`), 웹사이트, 결제 금액을 받을 주소를 입력하세요.
3. 제품(`acme/app`)을 만들고 플랜, 평생 이용권, 크레딧 팩을 추가하세요.

판매자 ID는 sub3에서 쓰는 영구적인 이름이에요. 등록할 때 US$20를 한 번 내고, 내 지갑이 소유해요. 제품은 그 아래에
만들고, 사용자가 구매하는 것은 제품의 상품이에요. 대시보드의 제품 페이지에 코딩 에이전트에게 건넬 문장이 표시돼요.

이름을 정하기 전에 알아 두면 좋은 점:

- 판매자 ID, 제품 키, 상품 키는 **영구적**이에요. 이름, 가격, 웹사이트, 정산 주소는 바꿀 수 있어요.
- 가격은 달러 기준이고 최소 US$0.10이에요. 플랜 가격은 월 단위예요.
- 제품 하나에 상품은 최대 32개예요. 상품은 판매 중지만 할 수 있고 삭제되지 않아요. 판매를 중지해도 이미
  구매한 사람의 구매는 그대로 유지돼요.
- 판매자 ID는 샌드박스와 운영 환경에 따로 등록해요. 이름을 지키려면 [sub3.dev](%PRODUCTION_SITE%/dashboard)에
  일찍 등록해 두세요.

<details>
<summary>고급: 명령줄로 설정 자동화하기</summary>

설정을 스크립트로 처리하고 싶다면, 선택 사항인 CLI로 내 터미널에서 같은 작업을 할 수 있어요. Node 22 이상과
`viem`이 필요한 파일 하나이고, 내 지갑 키로 서명해요. 그러니 직접 실행하고, 키는 절대 에이전트에게 주지 마세요.

```sh
curl -fsSO https://sub3.dev/sub3.mjs && npm install viem
export SUB3_ENVIRONMENT=sandbox   # then production when you go live
export SUB3_PRIVATE_KEY=0x…       # the merchant owner's wallet; never put it in a prompt or a file in git
node sub3.mjs merchant register acme --url https://acme.com --pay-to 0xYourPayoutAddress
node sub3.mjs product create acme/app --name "Acme App" \
  --tier basic:1:5:Basic --tier pro:2:20:Pro --lifetime forever:99:Forever --pack credits:5:1000:"1000 credits"
```

각 명령은 시뮬레이션만 하고 무엇을 할지 출력해요. 실제로 브로드캐스트하려면 `--send`를 붙이세요. 전체 과정은
[create-product.md](https://sub3.dev/examples/create-product.md)에 있어요.

</details>

## 2. 로고 표시하기

로그인 페이지와 결제 페이지는 사용자가 누구와 거래하는지 보여 줘요. 그곳에 내 로고를 넣으려면, 이 페이지들을
여는 사이트에서 `/.well-known/sub3.json` 경로로 이 파일을 제공하세요.

```json
{ "merchant": "acme", "logo": "/logo.svg" }
```

- 호스팅 페이지를 열면서 이 파일을 제공하는 내 사이트라면 어디든 그 사이트의 로고가 표시돼요. 판매자
  웹사이트가 아니어도 돼요. 판매자 ID 하나에 제품 사이트를 몇 개든 둘 수 있고, 사이트마다 파일을 따로 두면 돼요.
- 판매자 웹사이트(등록한 URL)에서는 결제 페이지에 `@acme`와 인증 표시 ✓도 함께 표시돼요. 상태는 대시보드의
  **도메인 인증** 카드에서 볼 수 있어요.
- `logo`는 같은 호스트의 경로이거나, 어느 호스트든(CDN, 메인 사이트) `https://` URL이에요. PNG, JPEG, WebP,
  SVG 형식에 256 KB 이하여야 해요. 사이트가 HTTPS여야 하니 배포한 뒤에 확인하세요. sub3는 결과를 10분 동안
  캐시해요.
- **제품 사이트가 작동하게 하려고 판매자 웹사이트를 바꾸지 마세요.** 판매자 웹사이트는 이 판매자 ID로 파는 모든 앱의
  결제 페이지에서 내 신원을 나타내요.

Node 예제는 [`node/app.mjs`](https://sub3.dev/examples/node/app.mjs)에서 이 파일을 제공해요.

## 3. 로그인 추가하기

[`node/public/sub3.js`](https://sub3.dev/examples/node/public/sub3.js)를 프런트엔드에 복사하세요. 이 파일의
`openSub3`는 사용자를 호스팅 페이지로 보내고, 호스팅 페이지는 결과와 함께 사용자를 내 페이지로 돌려보내요.
결과는 `readSub3Result()`로 읽어요. `redirect: false`를 주면 대신 팝업으로 페이지를 열고 결과를 반환해요. 이때는
클릭 이벤트에서 호출해야 해요. 그렇지 않으면 브라우저가 팝업을 차단해요.

[`node/public/app.js`](https://sub3.dev/examples/node/public/app.js)에서:

```js
const options = () => ({ site: config.site, redirect: !$('popup').checked });

// Sign in from a click. merchant=acme lets the page show your site's logo (from its /.well-known/sub3.json).
async function signIn() {
	const handle = config.product.split('/')[0];
	await receive(await openSub3(`/login?merchant=${handle}`, options()));
}
```

사용자는 지갑을 연결하고 메시지에 서명해요. 비용은 들지 않아요. 결과는 `{ address, token, expiresAt }`이에요.
사용자가 내 페이지로 돌아오면, 페이지가 로드될 때 `readSub3Result()`가 URL에서 결과를 읽어요. 결과는 URL
프래그먼트로 전달되고 기존 `#hash`를 덮어쓰기 때문에, 해시 라우팅(`#/page`)을 쓰는 앱은 팝업을 쓰세요.

토큰은 `Authorization: Bearer <token>` 형식으로 서버에 보내고, 서버에서 검증하세요. 토큰은 EdDSA JWT이고, 7일
동안 유효하며, `https://sub3.dev/.well-known/jwks.json`의 키로 서명돼 있어요.
[`node/sub3.mjs`](https://sub3.dev/examples/node/sub3.mjs)에서(`npm install jose`):

```js
const { payload } = await jwtVerify(token, keys.get(config.api), {
	algorithms: ['EdDSA'],
	issuer: config.site,
	audience: config.origin
});
```

- `issuer`는 sub3 사이트(`https://sub3.dev`, 샌드박스에서는 `%SANDBOX_SITE%`)예요. `audience`는 내 페이지의
  정확한 오리진이에요. 스킴, 호스트, 포트까지 포함하고,
  경로나 끝의 슬래시는 넣지 않아요.
- 사용자 ID는 `sub`이고, 소문자로 된 지갑 주소예요.
- 올바르지 않은 토큰은 “다시 로그인”을 뜻해요(401). sub3의 키를 가져올 수 없으면 503으로 응답하고 사용자의
  로그인은 유지하세요.
- 팝업을 여는 페이지에 `Cross-Origin-Opener-Policy: same-origin`을 설정하지 마세요.

## 4. 결제 버튼 추가하기

결제는 제품, 상품, 로그인한 사용자를 담은 `/checkout` 링크예요.
[`node/public/app.js`](https://sub3.dev/examples/node/public/app.js)에서:

```js
// Buy from a click. The checkout page chooses purchase, renewal or upgrade from the chain.
async function buy(item, units) {
	const path = checkoutPath(config.product, item.key, { units, user: account.user });
	await receive(await openSub3(path, options()));
}
```

`units`는 플랜이면 개월 수(12는 1년이고 10개월분이 청구돼요), 크레딧 팩이면 팩 수예요. 평생 이용권에서는
무시돼요. 결제 페이지는 체인을 읽고 클릭이 무엇을 뜻하는지 정해요.

| 사용자의 멤버십                                         | 결제 페이지의 처리                                           |
| ------------------------------------------------------- | ------------------------------------------------------------ |
| 없음, 또는 만료됨                                       | 지금 새 멤버십을 시작해요                                    |
| 이용 중, 같은 플랜                                      | 연장해요. 기간이 끝에 더해져요                               |
| 이 플랜보다 낮은 등급을 이용 중이고, 사용자 본인이 결제 | 바로 정가로 업그레이드해요. 기존 플랜의 남은 기간은 사라져요 |
| 그 밖의 경우(더 높은 등급이 아니거나, 다른 사람이 결제) | 현재 멤버십이 끝난 뒤에 가능해요                             |

결과에는 주문 정보(`payer`, `orderId`)가 담겨요. **이 결과는 새로고침하라는 신호일 뿐이에요.** 결과를 서버로 보내면,
서버가 주문을 조회하고 이용 권한을 다시 읽어요. 서버 쪽 코드는
[`node/sub3.mjs`](https://sub3.dev/examples/node/sub3.mjs)에서:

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

## 5. 서버에서 이용 권한 확인하기

유료 기능을 제공하기 전에 서버는 `GET https://sub3.dev/v1/access?product=acme/app&user=0x…`를 호출해요. 이것이
유일한 이용 권한 확인이고, 응답에는 사용자 한 명과 제품 하나에 관한 모든 정보가 담겨 있어요.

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

- **플랜.** `start <= now < end`인 동안 이용 권한이 있어요. “마지막으로 구매한 것”이 아니라 `tier`와 `level`을
  읽으세요. 업그레이드하면 플랜이 바로 바뀌어요. 사용자가 구독한 적이 없으면 `membership`은 `null`이에요.
- **제공량 주기.** 플랜에 월 제공량이 포함돼 있다면 `cycle.id`마다 지급하세요. 주기는 `start`부터 30일 단위이고,
  새 주기는 자동으로 0부터 시작해요. 연장하면 현재 주기가 유지되고, 업그레이드하면 새 주기가 시작돼서 더 높은
  제공량을 바로 쓸 수 있어요.
- **평생 이용권.** `lifetime`에는 사용자가 보유한 평생 이용권이 나열돼요.

응답을 내 앱의 규칙으로 바꾸세요. 가장 흔한 경우인 사이트 전체 유료화라면, 이용 중인 플랜이나 평생 이용권이
하나라도 있는 사람을 들여보내면 돼요(아래의 `paid`). 상품 키는 필요 없어요. 등급이나 키는 플랜마다 실제로
달라지는 부분에만 쓰세요. [`node/config.mjs`](https://sub3.dev/examples/node/config.mjs)에서:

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

응답은 사용자마다 30–60초 동안 캐시하고, 결제 직후에는 새로 읽으세요.
[`node/sub3.mjs`](https://sub3.dev/examples/node/sub3.mjs)의 `getAccess`가 둘 다 처리해요. sub3가 응답하지
못하면(타임아웃, 429, 502) 결과를 알 수 없는 상태예요. 다시 시도하고, **절대 “결제 안 함”으로 처리하지 마세요**.

## 6. 크레딧 팩 판매하기

팩 결제는 온체인 영수증이고, `(chainId, contract, payer, orderId)`로 식별해요. sub3는 잔액을 관리하지 않아요.
서버가 영수증의 `credits`를 사용자 잔액에 **정확히 한 번** 더해야 하고, 영수증을 기록하는 데이터베이스
트랜잭션 안에서 함께 처리해야 해요. [`node/ledger.mjs`](https://sub3.dev/examples/node/ledger.mjs)에서:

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

사용자가 결제한 뒤 결과가 오기 전에 창을 닫거나, 다른 기기에서 결제하는 경우도 있어요. 로그인할 때와 사용자가
잔액을 열 때마다 `GET /v1/orders?product=acme/app&user=0x…`로 주문 목록을 가져오고, 확정된 팩마다 같은
경로로 크레딧을 더하세요. [`node/sub3.mjs`](https://sub3.dev/examples/node/sub3.mjs)의 `syncPacks`가 이 일을
해요. 크레딧은 10진수 문자열이에요. `Number`가 아니라 `BigInt`를 쓰세요.

## 7. 운영 전환하기

샌드박스와 운영 환경은 사이트, API, 컨트랙트, 세션이 모두 분리된 별도의 네트워크예요. 아무것도 넘어가지
않아요. 운영 전환이란 운영 환경에서 1단계를 다시 하고 설정 하나를 바꾸는 거예요.

1. **샌드박스에서 처음부터 끝까지 테스트하세요.** 로그인하고, 테스트 USDC로 상품을 하나씩 구매하고, 이용 권한과
   크레딧을 확인하세요. 지갑 없이 자동화 테스트를 하려면 백엔드를
   [`testing/fake-sub3.mjs`](https://sub3.dev/examples/testing/fake-sub3.mjs)의 가짜 sub3 API에 연결해 실행하세요
   ([방법](https://sub3.dev/examples/testing/README.md)).
2. **운영 환경에 같은 판매자 ID와 제품을 만드세요.** [운영 대시보드](%PRODUCTION_SITE%/dashboard)에서 같은 판매자
   ID를 등록하고, 같은 제품 키와 상품 키로 제품을 만드세요. 이때는 실제로 US$20가 들어요.
3. **앱을 전환하세요.** `SUB3_ENVIRONMENT=production`을 설정하면 앱이 `%SANDBOX_SITE%` 대신
   `%PRODUCTION_SITE%`를 바라봐요. 코드에서 다른 부분은 바뀌지 않아요. HTTPS로 제공하고, 실제 오리진을 토큰의
   audience(`APP_ORIGIN`)로 쓰세요. 로그인은 그 오리진에서만 정확히 작동해요. 미리보기 URL, `workers.dev` 주소,
   커스텀 도메인은 서로 다른 오리진이니, 하나만 제공하고 나머지는 끄거나 리디렉션하세요.
4. **둘을 분리해 두세요.** 샌드박스와 운영 환경 사이에 세션, 원장, 데이터베이스를 절대 공유하지 마세요.
   샌드박스 구매로 실제 기능이 열리는 일은 절대 없어야 해요.
5. 운영 사이트에서 로그인을 열어 **로고를 확인하세요**.

## 다음 단계

- [명세](https://sub3.dev/spec): 모든 연동이 기반으로 하는 고정된 컨트랙트, API, 호스팅 페이지.
- [llms.txt](https://sub3.dev/llms.txt): 코딩 에이전트를 위해 이 연동 내용을 파일 하나에 담은 것으로, 전체 API
  레퍼런스를 포함해요.
- [Node 예제](https://sub3.dev/examples/node/README.md): 로그인, 플랜, 평생 이용권, 크레딧 팩을 갖춘 실행 가능한 앱.
- [Cloudflare 예제](https://sub3.dev/examples/cloudflare/README.md): 같은 앱을 Workers와 Durable Object 원장으로
  구현한 것.
- [지갑 없이 테스트하기](https://sub3.dev/examples/testing/README.md): 백엔드의 엔드 투 엔드 테스트용 가짜 sub3 API.
- [스스로 구매하는 에이전트](https://sub3.dev/examples/agent/README.md): 미리보기예요. 앱이 크레딧이 떨어졌다고 알리면,
  자기 지갑을 가진 에이전트가 x402 링크로 크레딧 팩을 구매해요.
- [전체 예제 파일](https://sub3.dev/examples.txt), 그리고 React, Vue, Svelte, Next.js 등 여러 프레임워크에서
  [각 부분을 어디에 두는지](https://sub3.dev/examples/frameworks.md).
