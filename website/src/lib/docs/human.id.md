# Tambahkan sub3 ke aplikasi Anda

Panduan langkah demi langkah untuk developer. Jika kodenya ditulis oleh agen coding, kerjakan langkah 1 sendiri,
lalu berikan kalimat yang ditampilkan dasbor untuk produk Anda kepada agen tersebut:

> Tambahkan sub3 ke aplikasi ini untuk produk saya acme/app, dengan mengikuti https://sub3.dev/llms.txt.

[llms.txt](https://sub3.dev/llms.txt) berisi seluruh integrasi ini dalam satu file, untuk agen. Kontrak dan API
yang menjadi dasar keduanya sudah dibekukan di [spesifikasi](https://sub3.dev/spec).

## Yang akan Anda bangun

Pengguna Anda masuk dengan dompet kripto dan membayar Anda dalam USDC di Arc, dari dompet di ponsel (dengan
memindai kode QR) atau dompet di browser. Setiap pembayaran dibagi on-chain: harga dikurangi biaya sub3
(1% + US$0,05) langsung masuk ke dompet Anda dalam transaksi yang sama, dan sub3 tidak pernah menyimpan dana.
Aplikasi Anda membuka dua halaman yang di-host sub3, `/login` dan `/checkout`, dan server Anda bertanya ke satu
API publik apa saja yang boleh dipakai setiap pengguna. Tidak ada akun, kunci API, SDK, maupun webhook.

Satu produk, misalnya `acme/app`, dapat menjual tiga jenis item:

| Jenis               | Cara kerjanya                                                                                                                                                                                                                             |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Paket langganan** | Langganan bulanan dengan level. 12 bulan seharga 10. Setiap pengguna memiliki satu paket langganan per produk: level yang lebih tinggi adalah upgrade yang langsung berlaku; level yang lebih rendah menunggu hingga masa aktif berakhir. |
| **Seumur hidup**    | Dibeli sekali, dimiliki selamanya.                                                                                                                                                                                                        |
| **Paket kredit**    | Bisa dibeli berkali-kali. Setiap pembayaran adalah bukti pembayaran; server Anda menambahkan kreditnya ke saldo yang dikelolanya sendiri.                                                                                                 |

**Mulai dari sandbox.** Bangun dan uji semuanya di [sandbox](%SANDBOX_SITE%): sandbox berjalan di Arc Testnet
dengan USDC uji coba gratis dari https://faucet.circle.com, dan tidak ada yang menyentuh uang sungguhan. Setelah
semuanya berjalan dari awal sampai akhir, buat ID merchant dan produk yang sama di [sub3.dev](%PRODUCTION_SITE%)
dan ubah satu pengaturan (langkah 7). Dalam contoh, pengaturan itu adalah `SUB3_ENVIRONMENT`: `sandbox` (default)
memakai `%SANDBOX_SITE%`, `production` memakai `%PRODUCTION_SITE%`; masing-masing adalah base URL untuk halaman
yang di-host sekaligus API. URL pada langkah-langkah di bawah adalah URL produksi; di sandbox, URL tersebut
diawali `%SANDBOX_SITE%`.

## 1. Buat ID merchant dan produk Anda di dasbor

Kerjakan sendiri, dengan dompet Anda sendiri, meskipun kodenya ditulis oleh agen coding: ID merchant dan produk
Anda menentukan ke mana uang mengalir dan siapa yang mengendalikannya. Agen tidak pernah membutuhkan dompet Anda
atau kuncinya.

1. Buka [dasbor sandbox](%SANDBOX_SITE%/dashboard) dan hubungkan dompet Anda. Ambil USDC uji coba gratis dari
   https://faucet.circle.com: USDC ini membayar biaya pendaftaran dan biaya jaringan, yang di Arc ditagih dalam
   USDC.
2. Pilih **Daftarkan merchant**: ID merchant Anda (`@acme`), situs web Anda, dan alamat yang menerima pembayaran.
3. Buat produk (`acme/app`), lalu tambahkan paket langganan, item seumur hidup, dan paket kreditnya.

ID merchant adalah nama permanen Anda di sub3; biayanya US$20 sekali bayar dan dimiliki oleh dompet Anda. Produk
berada di bawahnya, dan item-itemnya adalah yang dibeli pengguna. Halaman produk di dasbor menampilkan kalimat
untuk agen coding Anda.

Yang perlu diketahui sebelum memilih nama:

- ID merchant, kunci produk, dan kunci item bersifat **permanen**. Nama, harga, situs web, dan alamat penerimaan
  bisa diubah.
- Harga dalam dolar, minimal US$0,10. Harga paket langganan berlaku per bulan.
- Satu produk maksimal memiliki 32 item. Item dinonaktifkan, tidak pernah dihapus, dan item yang dinonaktifkan
  tetap mempertahankan apa yang sudah dibeli orang.
- ID merchant didaftarkan terpisah di sandbox dan di produksi. Daftarkan ID Anda di
  [sub3.dev](%PRODUCTION_SITE%/dashboard) sejak awal agar namanya tetap milik Anda.

<details>
<summary>Lanjutan: otomatiskan penyiapan dari command line</summary>

Jika ingin membuat skrip penyiapan, CLI opsional melakukan hal yang sama dari terminal Anda sendiri. CLI ini
berupa satu file yang membutuhkan Node 22+ dan `viem`, dan menandatangani dengan kunci dompet Anda, jadi
jalankan sendiri dan jangan pernah memberikan kuncinya kepada agen:

```sh
curl -fsSO https://sub3.dev/sub3.mjs && npm install viem
export SUB3_ENVIRONMENT=sandbox   # then production when you go live
export SUB3_PRIVATE_KEY=0x…       # the merchant owner's wallet; never put it in a prompt or a file in git
node sub3.mjs merchant register acme --url https://acme.com --pay-to 0xYourPayoutAddress
node sub3.mjs product create acme/app --name "Acme App" \
  --tier basic:1:5:Basic --tier pro:2:20:Pro --lifetime forever:99:Forever --pack credits:5:1000:"1000 credits"
```

Setiap perintah hanya menyimulasikan dan menampilkan apa yang akan dilakukannya; tambahkan `--send` untuk
benar-benar mengirimkannya. Panduan lengkapnya ada di
[create-product.md](https://sub3.dev/examples/create-product.md).

</details>

## 2. Tampilkan logo Anda

Halaman masuk dan halaman pembayaran menunjukkan dengan siapa pengguna bertransaksi. Untuk menampilkan logo Anda
di sana, sajikan file ini dari situs yang membuka halaman tersebut, di `/.well-known/sub3.json`:

```json
{ "merchant": "acme", "logo": "/logo.svg" }
```

- Setiap situs Anda yang membuka halaman yang di-host dan menyajikan file ini akan menampilkan logonya sendiri di
  sana. Situs itu tidak harus situs web merchant Anda: satu ID merchant bisa memiliki berapa pun situs produk,
  masing-masing dengan file-nya sendiri.
- Di situs web merchant Anda (URL yang Anda daftarkan), halaman pembayaran juga menampilkan `@acme` dengan tanda
  ✓ terverifikasi; kartu **Verifikasi domain** di dasbor menampilkan statusnya.
- `logo` adalah path di host yang sama, atau URL `https://` di host mana pun (CDN, situs utama Anda): PNG, JPEG,
  WebP, atau SVG, maksimal 256 KB. Situs harus memakai HTTPS, jadi lakukan deploy sebelum memeriksa. sub3
  menyimpan hasilnya di cache selama 10 menit.
- **Jangan pernah mengubah situs web merchant Anda demi membuat situs produk berfungsi.** Situs itu adalah
  identitas Anda di halaman pembayaran untuk setiap aplikasi yang Anda jual dengan ID merchant tersebut.

Contoh Node menyajikan file ini dari [`node/app.mjs`](https://sub3.dev/examples/node/app.mjs).

## 3. Tambahkan fitur masuk

Salin [`node/public/sub3.js`](https://sub3.dev/examples/node/public/sub3.js) ke frontend Anda. Fungsi
`openSub3` di dalamnya mengarahkan pengguna ke halaman yang di-host, yang kemudian membawa mereka kembali ke
halaman Anda dengan hasilnya; `readSub3Result()` membaca hasil tersebut. Dengan `redirect: false`, halaman
dibuka di pop-up dan fungsi ini mengembalikan hasilnya; dalam hal ini, panggil dari sebuah klik, karena jika tidak,
browser akan memblokir pop-up-nya.

Dari [`node/public/app.js`](https://sub3.dev/examples/node/public/app.js):

```js
const options = () => ({ site: config.site, redirect: !$('popup').checked });

// Sign in from a click. merchant=acme lets the page show your site's logo (from its /.well-known/sub3.json).
async function signIn() {
	const handle = config.product.split('/')[0];
	await receive(await openSub3(`/login?merchant=${handle}`, options()));
}
```

Pengguna menghubungkan dompet dan menandatangani sebuah pesan; tidak ada biayanya. Hasilnya adalah
`{ address, token, expiresAt }`. Pengguna kembali ke halaman Anda, dan `readSub3Result()` membaca hasil itu dari
URL saat halaman dimuat. Hasil dikirim lewat fragmen URL dan menggantikan `#hash` yang ada, jadi aplikasi yang
memakai hash routing (`#/page`) sebaiknya memakai pop-up.

Kirim token ke server Anda sebagai `Authorization: Bearer <token>` dan verifikasi di sana. Token ini adalah JWT
EdDSA, berlaku 7 hari, ditandatangani dengan kunci di `https://sub3.dev/.well-known/jwks.json`. Dari
[`node/sub3.mjs`](https://sub3.dev/examples/node/sub3.mjs) (`npm install jose`):

```js
const { payload } = await jwtVerify(token, keys.get(config.api), {
	algorithms: ['EdDSA'],
	issuer: config.site,
	audience: config.origin
});
```

- `issuer` adalah situs sub3 (`https://sub3.dev`, atau `%SANDBOX_SITE%` di sandbox); `audience` adalah origin
  persis halaman Anda: skema, host, dan port, tanpa path atau garis miring di akhir.
- ID pengguna adalah `sub`, yaitu alamat dompet dalam huruf kecil.
- Token yang tidak valid berarti “masuk lagi” (401). Jika kunci sub3 tidak dapat diambil, jawab dengan 503 dan
  biarkan pengguna tetap masuk.
- Jangan sajikan halaman yang membuka pop-up dengan `Cross-Origin-Opener-Policy: same-origin`.

## 4. Tambahkan tombol pembayaran

Pembayaran adalah tautan ke `/checkout` dengan produk, item, dan pengguna yang sedang masuk. Dari
[`node/public/app.js`](https://sub3.dev/examples/node/public/app.js):

```js
// Buy from a click. The checkout page chooses purchase, renewal or upgrade from the chain.
async function buy(item, units) {
	const path = checkoutPath(config.product, item.key, { units, user: account.user });
	await receive(await openSub3(path, options()));
}
```

`units` adalah jumlah bulan untuk paket langganan (12 berarti setahun, ditagih seharga 10) atau jumlah paket
kredit; item seumur hidup mengabaikannya. Halaman pembayaran membaca blockchain dan menentukan arti klik
tersebut:

| Langganan pengguna                                                             | Halaman pembayaran                                                      |
| ------------------------------------------------------------------------------ | ----------------------------------------------------------------------- |
| tidak ada, atau sudah berakhir                                                 | memulai langganan baru sekarang                                         |
| aktif, paket langganan yang sama                                               | memperpanjangnya: waktu ditambahkan di akhir                            |
| aktif di level yang lebih rendah dari paket ini, dan pengguna yang membayar    | langsung meng-upgrade, dengan harga penuh; sisa waktu paket lama hangus |
| kondisi lainnya (bukan level yang lebih tinggi, atau orang lain yang membayar) | tersedia setelah langganan yang berjalan berakhir                       |

Hasilnya menyebutkan pesanan (`payer`, `orderId`). **Hasil ini hanya sinyal untuk memuat ulang**: kirimkan ke
server Anda, yang lalu mencari pesanan tersebut dan membaca ulang akses. Di server, dari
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

## 5. Periksa akses di server Anda

Sebelum memberikan apa pun yang berbayar, server Anda bertanya ke
`GET https://sub3.dev/v1/access?product=acme/app&user=0x…`. Ini satu-satunya pemeriksaan hak akses, dan
jawabannya memuat semua hal tentang satu pengguna dan satu produk:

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

- **Paket langganan.** Akses berlaku selama `start <= now < end`. Baca `tier` dan `level`, jangan pernah “apa
  yang terakhir dibeli”: upgrade langsung menggantikan paket langganan. `membership` bernilai `null` jika
  pengguna belum pernah berlangganan.
- **Siklus kuota.** Jika paket langganan menyertakan kuota bulanan, berikan kuota itu per `cycle.id`. Siklus
  adalah periode 30 hari sejak `start`; siklus baru otomatis dimulai dari nol. Perpanjangan mempertahankan siklus
  yang berjalan; upgrade memulai siklus baru, sehingga kuota yang lebih besar langsung tersedia.
- **Seumur hidup.** `lifetime` mencantumkan item seumur hidup yang dimiliki pengguna.

Ubah jawaban itu menjadi aturan aplikasi Anda. Untuk paywall seluruh situs, kasus yang paling umum, izinkan siapa
pun yang memiliki paket langganan aktif atau item seumur hidup apa pun (`paid` di bawah); kunci item tidak
diperlukan. Gunakan level atau kunci hanya untuk hal yang benar-benar berbeda antarpaket Anda. Dari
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

Simpan jawabannya di cache selama 30 sampai 60 detik per pengguna, dan baca ulang setelah pembayaran; `getAccess`
di [`node/sub3.mjs`](https://sub3.dev/examples/node/sub3.mjs) melakukan keduanya. Jika sub3 tidak dapat
menjawab (timeout, 429, atau 502), jawabannya tidak diketahui: coba lagi, dan **jangan pernah menganggapnya
“belum bayar”**.

## 6. Jual paket kredit

Pembayaran paket kredit adalah bukti pembayaran on-chain, yang dikenali dari `(chainId, contract, payer, orderId)`.
sub3 tidak menyimpan saldo: server Anda menambahkan `credits` dari bukti pembayaran itu ke saldo pengguna
**tepat satu kali**, dalam transaksi database yang sama dengan pencatatan bukti pembayarannya. Dari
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

Kadang pengguna membayar lalu menutup jendela sebelum hasilnya tiba, atau membayar dari perangkat lain. Saat
pengguna masuk dan setiap kali mereka membuka saldonya, ambil daftar pesanan mereka dengan
`GET /v1/orders?product=acme/app&user=0x…` dan tambahkan kredit setiap paket yang sudah dikonfirmasi lewat jalur
yang sama; `syncPacks` di [`node/sub3.mjs`](https://sub3.dev/examples/node/sub3.mjs) melakukan hal ini. Kredit
berupa string desimal: gunakan `BigInt`, jangan pernah `Number`.

## 7. Beralih ke produksi

Sandbox dan produksi adalah jaringan terpisah, dengan situs, API, kontrak, dan sesi masing-masing. Tidak ada yang
terbawa: beralih ke produksi berarti mengulang langkah 1 di produksi dan mengubah satu pengaturan.

1. **Uji dari awal sampai akhir di sandbox.** Masuk, beli setiap item dengan USDC uji coba, lalu periksa akses
   dan kreditnya. Untuk pengujian otomatis tanpa dompet, jalankan backend Anda dengan API sub3 tiruan di
   [`testing/fake-sub3.mjs`](https://sub3.dev/examples/testing/fake-sub3.mjs)
   ([caranya](https://sub3.dev/examples/testing/README.md)).
2. **Buat ID merchant dan produk yang sama di produksi.** Di [dasbor produksi](%PRODUCTION_SITE%/dashboard),
   daftarkan ID merchant yang sama dan buat produk dengan kunci produk dan kunci item yang sama. Biayanya
   US$20 sungguhan.
3. **Alihkan aplikasi Anda.** Atur `SUB3_ENVIRONMENT=production`, yang mengarahkannya ke `%PRODUCTION_SITE%`,
   bukan `%SANDBOX_SITE%`. Tidak ada bagian kode lain yang berubah. Sajikan lewat HTTPS dengan origin asli Anda
   sebagai audience token (`APP_ORIGIN`). Fitur masuk hanya berfungsi di origin yang persis itu: URL preview,
   alamat `workers.dev`, dan domain kustom adalah origin yang berbeda, jadi sajikan satu saja dan nonaktifkan
   atau alihkan yang lain.
4. **Pisahkan keduanya.** Jangan pernah berbagi sesi, ledger, atau database antara sandbox dan produksi:
   pembelian di sandbox tidak boleh membuka apa pun yang sungguhan.
5. **Periksa logo Anda** dengan membuka halaman masuk dari situs produksi Anda.

## Selanjutnya

- [Spesifikasi](https://sub3.dev/spec): kontrak, API, dan halaman yang di-host yang sudah dibekukan dan menjadi
  dasar setiap integrasi.
- [llms.txt](https://sub3.dev/llms.txt): integrasi ini dalam satu file untuk agen coding Anda, lengkap dengan
  referensi API.
- [Contoh Node](https://sub3.dev/examples/node/README.md): aplikasi siap jalan dengan fitur masuk, paket
  langganan, item seumur hidup, dan paket kredit.
- [Contoh Cloudflare](https://sub3.dev/examples/cloudflare/README.md): aplikasi yang sama di Workers dengan ledger
  Durable Object.
- [Pengujian tanpa dompet](https://sub3.dev/examples/testing/README.md): API sub3 tiruan untuk pengujian
  end-to-end backend Anda.
- [Agen yang membeli sendiri](https://sub3.dev/examples/agent/README.md): pratinjau. Agen dengan dompetnya sendiri
  membeli paket kredit lewat tautan x402 ketika aplikasi Anda memberi tahu bahwa kreditnya habis.
- [Semua file contoh](https://sub3.dev/examples.txt), dan [tempat setiap bagian dipasang](https://sub3.dev/examples/frameworks.md)
  di React, Vue, Svelte, Next.js, dan framework lainnya.
