# Uygulamanıza sub3 ekleyin

Geliştiriciler için adım adım bir rehber. Kodu bir kodlama ajanı yazacaksa 1. adımı kendiniz yapın, ardından ajana
panelin ürününüz için gösterdiği cümleyi verin:

> https://sub3.dev/llms.txt adresindeki adımları izleyerek acme/app ürünüm için bu uygulamaya sub3’ü ekle.

[llms.txt](https://sub3.dev/llms.txt), bu entegrasyonun ajanlar için tek dosyada toplanmış hâlidir. İkisinin de
dayandığı sözleşme ve API, [spesifikasyonda](https://sub3.dev/spec) sabitlenmiştir.

## Ne oluşturacaksınız

Kullanıcılarınız bir kripto cüzdanla giriş yapar ve size Arc üzerinde USDC ile öder; bunu bir telefon cüzdanından
(QR kodu okutarak) ya da bir tarayıcı cüzdanından yapabilirler. Her ödeme zincir üzerinde bölünür: fiyattan sub3
komisyonu (%1 + $0,05) düşüldükten sonra kalan tutar aynı işlemde doğrudan cüzdanınıza gider ve sub3 hiçbir zaman
para tutmaz. Uygulamanız sub3’ün barındırdığı iki sayfayı, `/login` ve `/checkout` sayfalarını açar; sunucunuz da
her kullanıcının neleri kullanabileceğini herkese açık tek bir API’ye sorar. Hesap, API anahtarı, SDK ya da webhook
yoktur.

`acme/app` gibi bir ürün üç tür paket satabilir:

| Tür              | Nasıl çalışır                                                                                                                                                                                                 |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Üyelik planı** | Seviyesi olan aylık bir abonelik. 12 ay, 10 ay fiyatına. Bir kullanıcının her üründe tek bir planı olur: daha yüksek seviye, hemen başlayan bir yükseltmedir; daha düşük seviye ise süre bitene kadar bekler. |
| **Ömür boyu**    | Bir kez satın alınır, süresiz sahip olunur.                                                                                                                                                                   |
| **Kredi paketi** | İstenildiği kadar satın alınabilir. Her ödeme bir makbuzdur; sunucunuz bu makbuzun kredilerini kendi tuttuğu bakiyeye ekler.                                                                                  |

**Önce sandbox.** Her şeyi [sandbox](%SANDBOX_SITE%) üzerinde, yani test ortamında geliştirip test edin: Arc
Testnet üzerinde https://faucet.circle.com adresinden alınan ücretsiz test USDC’siyle çalışır ve oradaki hiçbir
şey gerçek paraya dokunmaz. Her şey baştan sona çalıştığında aynı kullanıcı adını ve ürünü
[sub3.dev](%PRODUCTION_SITE%) üzerinde oluşturur ve tek bir ayarı değiştirirsiniz (7. adım). Örneklerde bu ayar
`SUB3_ENVIRONMENT` değişkenidir: `sandbox` (varsayılan) `%SANDBOX_SITE%` adresini, `production` ise
`%PRODUCTION_SITE%` adresini kullanır; her biri hem barındırılan sayfaların hem de API’nin temel URL’sidir.
Aşağıdaki adımlarda geçen URL’ler canlı ortama aittir; sandbox’ta bunlar `%SANDBOX_SITE%` ile başlar.

## 1. Panelde kullanıcı adınızı ve ürününüzü oluşturun

Kodu bir kodlama ajanı yazsa bile bu adımı kendi cüzdanınızla kendiniz yapın: paranın nereye gideceğini ve kimin
kontrol edeceğini kullanıcı adınız ve ürününüz belirler. Bir ajanın cüzdanınıza ya da anahtarına hiçbir zaman
ihtiyacı olmaz.

1. [Sandbox panelini](%SANDBOX_SITE%/dashboard) açın ve cüzdanınızı bağlayın. https://faucet.circle.com
   adresinden ücretsiz test USDC’si alın: kayıt ücretini ve Arc’ın USDC olarak aldığı ağ ücretlerini bununla
   ödersiniz.
2. **Satıcı kaydı oluştur** seçeneğini seçin: kullanıcı adınızı (`@acme`), web sitenizi ve ödemeleri alacak
   adresi girin.
3. Bir ürün (`acme/app`) oluşturun ve üyelik planlarını, ömür boyu paketlerini ve kredi paketlerini ekleyin.

Kullanıcı adınız, sub3’teki kalıcı adınızdır; bir kerelik $20 tutar ve sahibi cüzdanınızdır. Ürünler onun altında
yer alır; kullanıcıların satın aldığı şey de bu ürünlerin paketleridir. Paneldeki ürün sayfası, kodlama ajanınıza
vereceğiniz cümleyi gösterir.

Ad seçmeden önce bilmeniz gerekenler:

- Kullanıcı adları, ürün anahtarları ve paket anahtarları **kalıcıdır**. Adlar, fiyatlar, web siteniz ve tahsilat
  adresi değiştirilebilir.
- Fiyatlar dolar cinsindendir ve en az $0,10 olur. Üyelik planının fiyatı aylıktır.
- Bir üründe en fazla 32 paket olabilir. Paketler silinmez, yalnızca satıştan kaldırılır; satıştan kaldırılan bir
  paket, daha önce satın alınmış olanları korur.
- Kullanıcı adları sandbox’ta ve canlı ortamda ayrı ayrı kaydedilir. Adınızı korumak için onu erkenden
  [sub3.dev](%PRODUCTION_SITE%/dashboard) üzerinde kaydedin.

<details>
<summary>İleri düzey: kurulumu komut satırından otomatikleştirin</summary>

Kurulumu bir betikle yapmak isterseniz isteğe bağlı CLI aynı işi kendi terminalinizden yapar. Node 22+ ve `viem`
gerektiren tek bir dosyadır ve cüzdanınızın anahtarıyla imzalar; bu yüzden onu kendiniz çalıştırın ve anahtarı
hiçbir zaman bir ajana vermeyin:

```sh
curl -fsSO https://sub3.dev/sub3.mjs && npm install viem
export SUB3_ENVIRONMENT=sandbox   # then production when you go live
export SUB3_PRIVATE_KEY=0x…       # the merchant owner's wallet; never put it in a prompt or a file in git
node sub3.mjs merchant register acme --url https://acme.com --pay-to 0xYourPayoutAddress
node sub3.mjs product create acme/app --name "Acme App" \
  --tier basic:1:5:Basic --tier pro:2:20:Pro --lifetime forever:99:Forever --pack credits:5:1000:"1000 credits"
```

Her komut yalnızca simülasyon yapar ve ne yapacağını yazdırır; işlemi göndermek için `--send` ekleyin. Adım adım
anlatımın tamamı [create-product.md](https://sub3.dev/examples/create-product.md) dosyasındadır.

</details>

## 2. Logonuzu gösterin

Giriş ve ödeme sayfaları, kullanıcıya kiminle işlem yaptığını gösterir. Logonuzun orada görünmesi için bu
sayfaları açan sitede şu dosyayı `/.well-known/sub3.json` yolunda yayımlayın:

```json
{ "merchant": "acme", "logo": "/logo.svg" }
```

- Barındırılan sayfaları açan ve bu dosyayı sunan her siteniz, orada kendi logosunu gösterir. Bu sitenin
  satıcı hesabınızın web sitesi olması gerekmez: tek bir kullanıcı adının, her biri kendi dosyasına sahip istediği kadar
  ürün sitesi olabilir.
- Satıcınızın web sitesinde (kayıt sırasında girdiğiniz URL), ödeme sayfası ayrıca `@acme` kullanıcı adını
  doğrulanmış ✓ işaretiyle gösterir; durumunu paneldeki **Alan adı doğrulama** kartında görebilirsiniz.
- `logo`, aynı sunucuda bir yol ya da herhangi bir sunucuda (bir CDN, ana siteniz) bir `https://` URL’sidir: en
  fazla 256 KB boyutunda PNG, JPEG, WebP veya SVG. Site HTTPS üzerinde olmalıdır; bu yüzden kontrol etmeden önce
  yayına alın. sub3 sonucu 10 dakika boyunca önbellekte tutar.
- **Bir ürün sitesini çalıştırmak için satıcı hesabınızın web sitesini asla değiştirmeyin.** Bu adres, kullanıcı adı
  altında sattığınız her uygulamada ödeme sayfasındaki kimliğinizdir.

Node örneği bu dosyayı [`node/app.mjs`](https://sub3.dev/examples/node/app.mjs) içinden sunar.

## 3. Giriş ekleyin

[`node/public/sub3.js`](https://sub3.dev/examples/node/public/sub3.js) dosyasını ön yüzünüze kopyalayın. İçindeki
`openSub3`, kullanıcıyı barındırılan bir sayfaya gönderir; bu sayfa kullanıcıyı sonuçla birlikte sizin sayfanıza
geri getirir ve sonucu `readSub3Result()` okur. `redirect: false` ile sayfa bunun yerine bir açılır pencerede açılır
ve fonksiyon sonuçla birlikte döner; bu durumda onu bir tıklamadan çağırın, aksi hâlde tarayıcı açılır pencereyi
engeller.

[`node/public/app.js`](https://sub3.dev/examples/node/public/app.js) dosyasından:

```js
const options = () => ({ site: config.site, redirect: !$('popup').checked });

// Sign in from a click. merchant=acme lets the page show your site's logo (from its /.well-known/sub3.json).
async function signIn() {
	const handle = config.product.split('/')[0];
	await receive(await openSub3(`/login?merchant=${handle}`, options()));
}
```

Kullanıcı bir cüzdan bağlar ve bir mesaj imzalar; bunun hiçbir ücreti yoktur. Sonuç `{ address, token, expiresAt }`
biçimindedir. Kullanıcı sayfanıza geri döner ve sayfa yüklenirken `readSub3Result()` sonucu URL’den okur. Sonuç URL
fragment’ında gelir ve mevcut `#hash` değerinin yerini alır; bu yüzden hash yönlendirmesi (`#/page`) kullanan bir
uygulama açılır pencereyi kullanmalıdır.

Token’ı sunucunuza `Authorization: Bearer <token>` olarak gönderin ve orada doğrulayın. Bu, 7 gün geçerli bir EdDSA
JWT’dir ve `https://sub3.dev/.well-known/jwks.json` adresindeki anahtarlarla imzalanır.
[`node/sub3.mjs`](https://sub3.dev/examples/node/sub3.mjs) dosyasından (`npm install jose`):

```js
const { payload } = await jwtVerify(token, keys.get(config.api), {
	algorithms: ['EdDSA'],
	issuer: config.site,
	audience: config.origin
});
```

- `issuer` sub3 sitesidir (`https://sub3.dev`, sandbox’ta ise `%SANDBOX_SITE%`); `audience`, sayfanızın tam
  origin’idir: şema, host ve port; yol ya da sondaki eğik çizgi olmadan.
- Kullanıcı kimliği `sub` alanıdır: küçük harfle yazılmış cüzdan adresi.
- Geçersiz bir token “tekrar giriş yapın” demektir (401). sub3’ün anahtarları alınamazsa 503 döndürün ve
  kullanıcının oturumunu açık tutun.
- Açılır pencereyi açan sayfayı `Cross-Origin-Opener-Policy: same-origin` ile sunmayın.

## 4. Ödeme butonları ekleyin

Ödeme, ürünü, paketi ve giriş yapmış kullanıcıyı belirten bir `/checkout` bağlantısıdır.
[`node/public/app.js`](https://sub3.dev/examples/node/public/app.js) dosyasından:

```js
// Buy from a click. The checkout page chooses purchase, renewal or upgrade from the chain.
async function buy(item, units) {
	const path = checkoutPath(config.product, item.key, { units, user: account.user });
	await receive(await openSub3(path, options()));
}
```

`units`, üyelik planı için ay sayısı (12 bir yıldır ve 10 ay olarak faturalanır), kredi paketi için paket
sayısıdır; ömür boyu paketlerde dikkate alınmaz. Ödeme sayfası zinciri okur ve tıklamanın ne anlama geldiğine
karar verir:

| Kullanıcının üyeliği                                                   | Ödeme sayfası                                                     |
| ---------------------------------------------------------------------- | ----------------------------------------------------------------- |
| yok ya da süresi dolmuş                                                | hemen yeni bir üyelik başlatır                                    |
| etkin, aynı plan                                                       | süreyi uzatır: yeni süre mevcut sürenin sonuna eklenir            |
| bu plandan daha düşük bir seviyede etkin ve ödemeyi kullanıcı yapıyor  | hemen, tam fiyatla yükseltir; eski planın kalan süresi kaybedilir |
| diğer tüm durumlar (daha yüksek bir seviye değil ya da başkası ödüyor) | mevcut üyelik bittikten sonra kullanılabilir                      |

Sonuç siparişi belirtir (`payer`, `orderId`). **Bu yalnızca yenileme sinyalidir**: sonucu sunucunuza gönderin;
sunucu siparişi sorgular ve erişimi yeniden okur. Sunucuda,
[`node/sub3.mjs`](https://sub3.dev/examples/node/sub3.mjs) dosyasından:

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

## 5. Erişimi sunucunuzda kontrol edin

Ücretli herhangi bir şeyden önce sunucunuz `GET https://sub3.dev/v1/access?product=acme/app&user=0x…` isteğini
yapar. Erişim hakkını kontrol etmenin tek yolu budur ve yanıt, bir kullanıcı ve ürünle ilgili her şeyi içerir:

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

- **Üyelik planları.** Erişim `start <= now < end` olduğu sürece geçerlidir. “Son satın alınan şeyi” değil, her
  zaman `tier` ve `level` değerlerini okuyun: yükseltme planı hemen değiştirir. Kullanıcı hiç abone olmadıysa
  `membership` değeri `null` olur.
- **Kota dönemleri.** Bir plan aylık kota içeriyorsa kotayı her `cycle.id` için verin. Dönemler `start` anından
  itibaren 30 günlük sürelerdir; yeni bir dönem kendiliğinden sıfırdan başlar. Süre uzatma mevcut dönemi korur;
  yükseltme yeni bir dönem başlatır, böylece daha yüksek kota hemen kullanılabilir.
- **Ömür boyu.** `lifetime`, kullanıcının sahip olduğu ömür boyu paketleri listeler.

Yanıtı uygulamanızın kurallarına dönüştürün. En yaygın durum olan site genelindeki bir ödeme duvarı için etkin bir
planı ya da herhangi bir ömür boyu paketi olan herkesi içeri alın (aşağıdaki `paid`); paket anahtarlarına gerek
yoktur. Seviyeleri veya anahtarları yalnızca planlarınız arasında gerçekten farklı olan şeyler için kullanın.
[`node/config.mjs`](https://sub3.dev/examples/node/config.mjs) dosyasından:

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

Yanıtı her kullanıcı için 30 ila 60 saniye önbellekte tutun ve bir ödemeden sonra yeniden okuyun;
[`node/sub3.mjs`](https://sub3.dev/examples/node/sub3.mjs) içindeki `getAccess` ikisini de yapar. sub3 yanıt
veremezse (zaman aşımı, 429 ya da 502), yanıt bilinmiyordur: tekrar deneyin ve **bunu asla “ödenmedi” olarak
yorumlamayın**.

## 6. Kredi paketi satışı

Bir paket ödemesi zincir üzerinde bir makbuzdur ve `(chainId, contract, payer, orderId)` ile tanımlanır. sub3
bakiye tutmaz: sunucunuz makbuzun `credits` değerini, makbuzu kaydettiği veritabanı işleminin içinde, kullanıcının
bakiyesine **tam olarak bir kez** ekler. [`node/ledger.mjs`](https://sub3.dev/examples/node/ledger.mjs)
dosyasından:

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

Kullanıcılar bazen ödeme yapıp sonuç gelmeden pencereyi kapatır ya da başka bir cihazdan öder. Girişte ve
kullanıcı bakiyesini her açtığında siparişlerini `GET /v1/orders?product=acme/app&user=0x…` ile listeleyin ve
onaylanmış her paketi aynı yoldan kredilendirin; [`node/sub3.mjs`](https://sub3.dev/examples/node/sub3.mjs)
içindeki `syncPacks` bunu yapar. Krediler ondalık dizelerdir: `Number` değil, her zaman `BigInt` kullanın.

## 7. Canlıya geçin

Sandbox ve canlı ortam; siteleri, API’leri, sözleşmeleri ve oturumları ayrı olan ayrı ağlardır. Hiçbir şey
aktarılmaz: canlıya geçmek, 1. adımı canlı ortamda tekrarlamak ve tek bir ayarı değiştirmek demektir.

1. **Sandbox’ta baştan sona test edin.** Giriş yapın, her paketi test USDC’siyle satın alın, erişimi ve kredileri
   kontrol edin. Cüzdan olmadan otomatik testler için arka ucunuzu
   [`testing/fake-sub3.mjs`](https://sub3.dev/examples/testing/fake-sub3.mjs) içindeki sahte sub3 API’sine karşı
   çalıştırın ([nasıl](https://sub3.dev/examples/testing/README.md)).
2. **Aynı kullanıcı adını ve ürünü canlı ortamda oluşturun.** [Canlı ortam panelinde](%PRODUCTION_SITE%/dashboard)
   aynı kullanıcı adını kaydedin ve ürünü aynı ürün anahtarı ve paket anahtarlarıyla oluşturun. Bu adım
   gerçek parayla $20 tutar.
3. **Uygulamanızı canlı ortama geçirin.** `SUB3_ENVIRONMENT=production` ayarını yapın; bu, uygulamayı `%SANDBOX_SITE%` yerine
   `%PRODUCTION_SITE%` adresine yönlendirir. Kodda başka hiçbir şey değişmez. Uygulamayı HTTPS üzerinden, token
   audience’ı olarak gerçek origin’inizle (`APP_ORIGIN`) sunun. Giriş yalnızca tam olarak bu origin’de çalışır: bir
   önizleme URL’si, bir `workers.dev` adresi ve özel bir alan adı farklı origin’lerdir; bu yüzden birini sunun,
   diğerlerini kapatın ya da yönlendirin.
4. **Ortamları ayrı tutun.** Sandbox ile canlı ortam arasında oturumları, hesap defterlerini ya da veritabanlarını
   asla paylaşmayın: sandbox’taki bir satın alma hiçbir zaman gerçek bir şeyin kilidini açmamalıdır.
5. Canlı sitenizden girişi açarak **logonuzu kontrol edin**.

## Sonraki adımlar

- [Spesifikasyon](https://sub3.dev/spec): her entegrasyonun dayandığı, sabitlenmiş sözleşme, API ve barındırılan
  sayfalar.
- [llms.txt](https://sub3.dev/llms.txt): bu entegrasyon, tam API referansıyla birlikte, kodlama ajanınız için tek
  dosyada.
- [Node örneği](https://sub3.dev/examples/node/README.md): giriş, üyelik planları, bir ömür boyu paket ve kredi
  paketleri içeren, çalıştırılabilir bir uygulama.
- [Cloudflare örneği](https://sub3.dev/examples/cloudflare/README.md): aynı uygulama, Durable Object hesap
  defteriyle Workers üzerinde.
- [Cüzdansız test](https://sub3.dev/examples/testing/README.md): arka ucunuzun uçtan uca testleri için sahte bir
  sub3 API’si.
- [Kendi kendine satın alan bir ajan](https://sub3.dev/examples/agent/README.md): bir önizleme. Kendi cüzdanı olan
  bir ajan, uygulamanız kredisinin bittiğini söylediğinde bir x402 bağlantısı üzerinden kredi paketi satın alır.
- [Tüm örnek dosyalar](https://sub3.dev/examples.txt) ve React, Vue, Svelte, Next.js ile diğer framework’lerde
  [parçaların nereye konacağı](https://sub3.dev/examples/frameworks.md).
