# アプリにsub3を導入する

開発者向けのステップごとのガイドです。コードをコーディングエージェントに書かせる場合は、手順1をご自身で済ませてから、ダッシュボードにプロダクトごとに表示される次の一文をエージェントに渡してください。

> https://sub3.dev/llms.txt の手順に従って、このアプリにsub3を導入してください。プロダクトはacme/appです。

[llms.txt](https://sub3.dev/llms.txt)は、この導入手順をエージェント向けに1ファイルにまとめたものです。どちらも前提とするコントラクトとAPIは、[仕様](https://sub3.dev/spec)で固定されています。

## 作るもの

ユーザーは暗号資産ウォレットでログインし、Arc上のUSDCで支払います。使うのはスマホのウォレット（QRコードを読み取って接続）か、ブラウザウォレットです。支払いはオンチェーンで分配され、価格からsub3手数料（1% + $0.05）を差し引いた額が、同じトランザクションでご自身のウォレットに直接届きます。sub3が資金を預かることはありません。アプリはホスト型ページ`/login`と`/checkout`の2つを開き、サーバーは公開APIに各ユーザーが何を利用できるかを問い合わせます。アカウント、APIキー、SDK、Webhookはいずれも不要です。

`acme/app`のようなプロダクトでは、3種類の商品を販売できます。

| 種類                 | 仕組み                                                                                                                                                                                                      |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **プラン**           | レベル付きの月額サブスクリプション。12か月分は10か月分の料金です。ユーザーが持てるプランはプロダクトごとに1つで、上位レベルへのアップグレードはすぐに始まり、下位レベルへの変更は期限が切れるまで待ちます。 |
| **買い切り**         | 1回購入すれば、期限なく所有できます。                                                                                                                                                                       |
| **クレジットパック** | 何度でも購入できます。支払いはそれぞれ1件の支払い記録になり、サーバーはそのクレジットを自分で管理する残高に加算します。                                                                                     |

**まずはサンドボックスで。** すべての構築とテストは[サンドボックス](%SANDBOX_SITE%)で行います。サンドボックスはArc Testnet上で動き、テスト用USDCは https://faucet.circle.com で無料で入手できます。サンドボックスでの操作が実際の資金に影響することはありません。一通り動作したら、[sub3.dev](%PRODUCTION_SITE%)で同じ販売者IDとプロダクトを作成し、設定を1つ切り替えます（手順7）。サンプルではその設定が`SUB3_ENVIRONMENT`で、`sandbox`（デフォルト）なら`%SANDBOX_SITE%`、`production`なら`%PRODUCTION_SITE%`を使います。それぞれがホスト型ページとAPIの両方のベースURLです。以下の手順のURLは本番環境のものです。サンドボックスでは代わりに`%SANDBOX_SITE%`で始まります。

## 1. ダッシュボードで販売者IDとプロダクトを作成する

コードをコーディングエージェントに書かせる場合でも、この手順はご自身のウォレットを使ってご自身で行ってください。販売者IDとプロダクトによって、代金の届き先と管理者が決まるためです。エージェントがウォレットやその秘密鍵を必要とすることはありません。

1. [サンドボックスのダッシュボード](%SANDBOX_SITE%/dashboard)を開き、ウォレットを接続します。無料のテスト用USDCを https://faucet.circle.com で入手してください。登録料と、ArcがUSDCで徴収するネットワーク手数料の支払いに使います。
2. **販売者を登録**を選び、販売者ID（`@acme`）、Webサイト、支払いを受け取るアドレスを入力します。
3. プロダクト（`acme/app`）を作成し、プラン、買い切り商品、クレジットパックを追加します。

販売者IDはsub3上での固定の名前です。登録料は$20（1回のみ）で、所有者はご自身のウォレットになります。プロダクトはその下に作成し、プロダクトの商品をユーザーが購入します。ダッシュボードのプロダクトページには、コーディングエージェントに渡す一文が表示されます。

名前を決める前に、次の点を知っておいてください。

- 販売者ID、プロダクトキー、商品キーは**変更できません**。名前、価格、Webサイト、受取アドレスは変更できます。
- 価格はドル建てで、最低$0.10です。プランの価格は月額です。
- 1つのプロダクトに登録できる商品は32件までです。商品は無効化はできても削除はできず、無効化した商品もすでに購入された分はそのまま有効です。
- 販売者IDはサンドボックスと本番環境で別々に登録します。名前を確保するには、早めに[sub3.dev](%PRODUCTION_SITE%/dashboard)で登録してください。

<details>
<summary>上級：コマンドラインでセットアップを自動化する</summary>

セットアップをスクリプト化したい場合は、オプションのCLIを使えば、同じ操作をご自身のターミナルから実行できます。Node 22以上と`viem`が必要な1つのファイルで、ウォレットの秘密鍵で署名します。そのためご自身で実行し、秘密鍵は決してエージェントに渡さないでください。

```sh
curl -fsSO https://sub3.dev/sub3.mjs && npm install viem
export SUB3_ENVIRONMENT=sandbox   # then production when you go live
export SUB3_PRIVATE_KEY=0x…       # the merchant owner's wallet; never put it in a prompt or a file in git
node sub3.mjs merchant register acme --url https://acme.com --pay-to 0xYourPayoutAddress
node sub3.mjs product create acme/app --name "Acme App" \
  --tier basic:1:5:Basic --tier pro:2:20:Pro --lifetime forever:99:Forever --pack credits:5:1000:"1000 credits"
```

各コマンドは実行内容をシミュレーションして表示するだけです。実際に送信するには`--send`を付けます。詳しい手順は[create-product.md](https://sub3.dev/examples/create-product.md)にあります。

</details>

## 2. ロゴを表示する

ログインページと決済ページには、ユーザーが誰とやり取りしているかが表示されます。そこにロゴを出すには、それらのページを開くサイトから、次のファイルを`/.well-known/sub3.json`で配信します。

```json
{ "merchant": "acme", "logo": "/logo.svg" }
```

- ホスト型ページを開き、このファイルを配信しているサイトであれば、どのサイトでもそのサイトのロゴが表示されます。販売者のWebサイトである必要はありません。1つの販売者IDでいくつでもプロダクトサイトを持て、それぞれが自分のファイルを持ちます。
- 販売者のWebサイト（登録したURL）では、決済ページに`@acme`と認証済みの✓も表示されます。状況はダッシュボードの**ドメイン認証**カードで確認できます。
- `logo`には同じホスト上のパス、または任意のホスト（CDNやメインサイト）の`https://`のURLを指定します。形式はPNG、JPEG、WebP、SVGのいずれかで、256 KB以内です。サイトはHTTPSで配信されている必要があるため、デプロイしてから確認してください。sub3は結果を10分間キャッシュします。
- **プロダクトサイトを動かすために、販売者のWebサイトを変更しないでください。** 販売者のWebサイトは、その販売者IDで販売するすべてのアプリで、決済ページでの身元を示すものです。

Nodeのサンプルでは、[`node/app.mjs`](https://sub3.dev/examples/node/app.mjs)からこのファイルを配信しています。

## 3. ログインを追加する

[`node/public/sub3.js`](https://sub3.dev/examples/node/public/sub3.js)をフロントエンドにコピーします。その`openSub3`はユーザーをホスト型ページに移動させ、ページは結果を持ってユーザーを元のページに戻します。結果は`readSub3Result()`で読み取ります。`redirect: false`を指定すると、代わりにポップアップでページを開き、結果を返します。その場合はクリック操作から呼び出してください。そうしないと、ブラウザがポップアップをブロックします。

[`node/public/app.js`](https://sub3.dev/examples/node/public/app.js)から抜粋します。

```js
const options = () => ({ site: config.site, redirect: !$('popup').checked });

// Sign in from a click. merchant=acme lets the page show your site's logo (from its /.well-known/sub3.json).
async function signIn() {
	const handle = config.product.split('/')[0];
	await receive(await openSub3(`/login?merchant=${handle}`, options()));
}
```

ユーザーはウォレットを接続してメッセージに署名します。費用はかかりません。結果は`{ address, token, expiresAt }`です。ユーザーが元のページに戻ると、ページの読み込み時に`readSub3Result()`がURLから結果を読み取ります。結果はURLのフラグメントで届き、既存の`#hash`を置き換えます。そのため、ハッシュルーティング（`#/page`）を使うアプリではポップアップを使ってください。

トークンは`Authorization: Bearer <token>`としてサーバーに送り、サーバー側で検証します。トークンはEdDSAのJWTで、有効期間は7日間です。署名には`https://sub3.dev/.well-known/jwks.json`の鍵が使われています。[`node/sub3.mjs`](https://sub3.dev/examples/node/sub3.mjs)から抜粋します（`npm install jose`が必要です）。

```js
const { payload } = await jwtVerify(token, keys.get(config.api), {
	algorithms: ['EdDSA'],
	issuer: config.site,
	audience: config.origin
});
```

- `issuer`はsub3のサイト（`https://sub3.dev`、サンドボックスでは`%SANDBOX_SITE%`）です。`audience`はページの正確なオリジンで、スキーム、ホスト、ポートからなり、パスや末尾のスラッシュは含みません。
- ユーザーIDは`sub`で、小文字のウォレットアドレスです。
- 無効なトークンは「もう一度ログインしてください」（401）を意味します。sub3の鍵を取得できない場合は503を返し、ユーザーのログイン状態は維持してください。
- ポップアップを開くページを`Cross-Origin-Opener-Policy: same-origin`付きで配信しないでください。

## 4. 決済ボタンを追加する

決済は、プロダクト、商品、ログイン中のユーザーを指定した`/checkout`へのリンクです。[`node/public/app.js`](https://sub3.dev/examples/node/public/app.js)から抜粋します。

```js
// Buy from a click. The checkout page chooses purchase, renewal or upgrade from the chain.
async function buy(item, units) {
	const path = checkoutPath(config.product, item.key, { units, user: account.user });
	await receive(await openSub3(path, options()));
}
```

`units`は、プランなら月数（12は1年で、10か月分の料金）、パックならパック数です。買い切り商品では無視されます。決済ページはチェーンを読み取り、クリックの意味を判断します。

| ユーザーのメンバーシップ                                 | 決済ページの動作                                         |
| -------------------------------------------------------- | -------------------------------------------------------- |
| なし、または期限切れ                                     | 新しいメンバーシップをすぐに開始                         |
| 有効で、同じプラン                                       | 更新。期間は終了日の後に追加                             |
| このプランより低いレベルで有効、かつユーザー本人が支払う | 全額ですぐにアップグレード。旧プランの残り期間は失われる |
| それ以外（上位レベルでない、または別の人が支払う）       | 現在のメンバーシップの終了後に利用可能                   |

結果には注文（`payer`、`orderId`）が含まれます。**これは更新の合図にすぎません。** 結果をサーバーに送り、サーバーで注文を照会してアクセスを読み直します。サーバー側のコードを[`node/sub3.mjs`](https://sub3.dev/examples/node/sub3.mjs)から抜粋します。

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

## 5. サーバーでアクセスを確認する

有料の機能を提供する前に、サーバーは`GET https://sub3.dev/v1/access?product=acme/app&user=0x…`に問い合わせます。利用権の確認はこれだけで、1人のユーザーと1つのプロダクトについてのすべてがレスポンスに含まれます。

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

- **プラン。** `start <= now < end`の間、アクセスが有効です。「最後に購入したもの」ではなく、`tier`と`level`を読み取ってください。アップグレードするとプランはすぐに置き換わります。一度もメンバーシップに登録していないユーザーでは、`membership`は`null`です。
- **利用枠のサイクル。** プランに月ごとの利用枠がある場合は、`cycle.id`ごとに付与します。サイクルは`start`から始まる30日間の期間で、新しいサイクルは自動的にゼロから始まります。更新では現在のサイクルが続きます。アップグレードでは新しいサイクルが始まるため、上位の利用枠をすぐに使えます。
- **買い切り。** `lifetime`には、ユーザーが所有する買い切り商品が並びます。

このレスポンスを、アプリのルールに変換します。最も一般的なサイト全体のペイウォールでは、有効なプランか買い切り商品を1つでも持つユーザーを通します（下の`paid`）。商品キーは必要ありません。レベルやキーは、プランごとに本当に違う部分にだけ使ってください。[`node/config.mjs`](https://sub3.dev/examples/node/config.mjs)から抜粋します。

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

レスポンスはユーザーごとに30〜60秒キャッシュし、決済の後は最新の値を読み直します。[`node/sub3.mjs`](https://sub3.dev/examples/node/sub3.mjs)の`getAccess`が両方を行います。sub3が応答できない場合（タイムアウト、429、502）、結果は不明です。再試行し、**決して「未払い」として扱わないでください**。

## 6. クレジットパックを販売する

パックの支払いはオンチェーンの支払い記録で、`(chainId, contract, payer, orderId)`で識別されます。sub3は残高を管理しません。サーバーは、支払い記録の`credits`をユーザーの残高に**ちょうど1回だけ**加算します。加算は、支払い記録を保存するのと同じデータベーストランザクションの中で行います。[`node/ledger.mjs`](https://sub3.dev/examples/node/ledger.mjs)から抜粋します。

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

ユーザーは、支払った後に結果が届く前にウィンドウを閉じたり、別の端末から支払ったりすることがあります。ログイン時と、ユーザーが残高を開くたびに、`GET /v1/orders?product=acme/app&user=0x…`で注文を一覧し、確定済みのパックを同じ処理で加算してください。[`node/sub3.mjs`](https://sub3.dev/examples/node/sub3.mjs)の`syncPacks`がこれを行います。クレジットは10進数の文字列です。`Number`ではなく、必ず`BigInt`を使ってください。

## 7. 本番公開する

サンドボックスと本番環境は別々のネットワークで、サイト、API、コントラクト、セッションもそれぞれ別です。引き継がれるものはありません。本番公開とは、本番環境で手順1をもう一度行い、設定を1つ切り替えることです。

1. **サンドボックスで一通りテストする。** ログインし、テスト用USDCで各商品を購入し、アクセスとクレジットを確認します。ウォレットを使わない自動テストでは、[`testing/fake-sub3.mjs`](https://sub3.dev/examples/testing/fake-sub3.mjs)のフェイクsub3 APIに対してバックエンドを動かします（[方法](https://sub3.dev/examples/testing/README.md)）。
2. **本番環境で同じ販売者IDとプロダクトを作成する。** [本番環境のダッシュボード](%PRODUCTION_SITE%/dashboard)で同じ販売者IDを登録し、同じプロダクトキーと商品キーでプロダクトを作成します。こちらでは実際に$20がかかります。
3. **アプリを切り替える。** `SUB3_ENVIRONMENT=production`を設定すると、接続先が`%SANDBOX_SITE%`から`%PRODUCTION_SITE%`に変わります。コードのほかの部分は変わりません。HTTPSで配信し、実際のオリジンをトークンのaudience（`APP_ORIGIN`）にします。ログインはそのオリジンでしか機能しません。プレビューURL、`workers.dev`のアドレス、カスタムドメインはそれぞれ別のオリジンなので、1つだけで配信し、ほかは無効にするかリダイレクトしてください。
4. **両者を分けておく。** サンドボックスと本番環境の間で、セッション、台帳、データベースを共有しないでください。サンドボックスでの購入が、本番の何かを利用可能にすることがあってはなりません。
5. **ロゴを確認する。** 本番サイトからログインを開いて確認します。

## 次のステップ

- [仕様](https://sub3.dev/spec)：すべての導入が前提とする、固定されたコントラクト、API、ホスト型ページ。
- [llms.txt](https://sub3.dev/llms.txt)：この導入手順をコーディングエージェント向けに1ファイルにまとめたもの。APIの完全なリファレンス付き。
- [Nodeのサンプル](https://sub3.dev/examples/node/README.md)：ログイン、プラン、買い切り商品、クレジットパックを備えた、そのまま動くアプリ。
- [Cloudflareのサンプル](https://sub3.dev/examples/cloudflare/README.md)：同じアプリをWorkersとDurable Objectの台帳で構成したもの。
- [ウォレットなしでのテスト](https://sub3.dev/examples/testing/README.md)：バックエンドのエンドツーエンドテスト用のフェイクsub3 API。
- [自分で購入するエージェント](https://sub3.dev/examples/agent/README.md)：プレビュー版。自分のウォレットを持つエージェントが、アプリからクレジットが尽きたと伝えられると、x402リンクでクレジットパックを購入します。
- [すべてのサンプルファイル](https://sub3.dev/examples.txt)と、React、Vue、Svelte、Next.jsなどのフレームワークでの[各部品の配置場所](https://sub3.dev/examples/frameworks.md)。
