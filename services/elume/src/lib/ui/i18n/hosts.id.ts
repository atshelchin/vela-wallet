/**
 * Daftar host (#lib/hosts.ts) dalam Bahasa Indonesia: entri per `id` satu lawan satu, hanya bahasanya
 * yang berubah, bukan faktanya. Apa yang dikirim, kepada siapa, dan kapan, sama kalimat per kalimat
 * dengan bahasa Inggrisnya; bahasa Inggris tetap satu-satunya sumber, dan `/api/v1/config` tetap
 * menyajikannya. Entri yang kurang atau berlebih tidak lolos pemeriksaan tipe.
 *
 * Nama host, path, dan metode ditulis di dalam backtick (halaman menampilkannya sebagai kode).
 * `host` hanya diisi jika kolom host bahasa Inggris berisi keterangan (misalnya “(this site)”).
 */
import { ETHEREUM_DATA_REQUESTS as R, type HostId, type HostWords } from '#lib/hosts.ts';

/** Padanan `CHAIN_READS` bahasa Inggris: baris yang berulang ditulis sama. */
const CHAIN_READS =
	'pembacaan JSON-RPC: kode, slot storage, saldo, dan nonce alamat-alamat yang terlibat, panggilan view (`eth_call`) ke alamat itu, dan header blok; serta, untuk transaksi yang dimasukkan lewat hash atau tautannya (atau kondisi tepat sebelum sebuah transaksi), hash transaksi itu, untuk membaca transaksinya, bukti transaksinya, dan bloknya';

/** Padanan `BLOCK_TRACE`: hanya ditanyakan ke RPC publik, tidak pernah ke relay Elume (relay itu tidak menyediakan trace). */
const BLOCK_TRACE =
	'untuk kondisi tepat sebelum sebuah transaksi (transaksi yang dimasukkan lewat hash-nya, atau “kondisi pada” sebuah hash transaksi), trace blok: `debug_traceBlockByHash` dengan hash blok tersebut';

const NOTHING_ABOUT_YOU = 'tidak ada apa pun tentang Anda atau permintaan Anda';
const ONCE_A_DAY =
	'paling sering sekali sehari, saat daftar yang tersimpan sudah berumur lebih dari sehari';
const AFTER_INSPECT = 'hanya dari browser, setelah Periksa ditekan';
const FIVE_INSTANCES = '(Blockscout) lima instance di atas';

export const hostsId = {
	'site-rpc-relay': {
		host: '(situs ini) `/api/rpc`',
		use: 'relay RPC milik Elume, untuk pembacaan blockchain dan access list simulasi',
		sends: `${CHAIN_READS}; untuk simulasi, seluruh transaksi (from, to, value, calldata) dalam panggilan \`eth_createAccessList\`; untuk hash transaksi yang dimasukkan tanpa jaringannya, hash itu di setiap jaringan yang dilayani relay (\`eth_getTransactionByHash\`), untuk menemukannya`,
		when: 'setiap pemeriksaan di jaringan yang didukung, kecuali RPC Anda sendiri sudah menjawab'
	},
	'alchemy-relay-node': {
		use: 'node di balik relay RPC milik Elume (hanya meneruskan panggilan baca)',
		sends: `apa yang dikirim ke relay: ${CHAIN_READS}, dan seluruh transaksi dalam \`eth_createAccessList\`; tidak pernah trace`,
		when: 'setiap kali relay RPC Elume atau pemeriksaan di server membaca blockchain'
	},
	'own-rpc': {
		host: '(RPC Anda, jika Anda mengaturnya)',
		use: 'pembacaan blockchain dan access list, ditanyakan lebih dulu',
		sends: `${CHAIN_READS}; seluruh transaksi dalam \`eth_createAccessList\`; ${BLOCK_TRACE}`,
		when: 'saat Anda mengatur RPC'
	},
	'ethereum-data-chain': {
		use: 'data jaringan: daftar RPC publik jaringan itu, serta nama dan koin bawaannya (nama, simbol, desimal); tidak pernah file deskriptor ERC-7730',
		sends: `ID jaringan di URL (\`${R.chain}\`)`,
		when: 'saat mesin pemeriksa memerlukan RPC publik (relay Elume tidak tersedia, atau jaringan lain), dan untuk menamai jaringan dan koinnya'
	},
	'ethereum-data-logos': {
		use: `logo jaringan dan token (\`${R.logos}\`)`,
		sends: `ID jaringan, dan untuk logo token alamat token itu, di URL; ${AFTER_INSPECT}`,
		when: 'saat laporan yang menyebut jaringan atau token itu ditampilkan'
	},
	'ethereum-data-tokens': {
		use: `data token: nama, simbol, dan desimal sebuah token (\`${R.token}\`)`,
		sends: `ID jaringan dan alamat token di URL; ${AFTER_INSPECT}`,
		when: 'saat laporan menyebut sebuah token'
	},
	'ethereum-data-chain-index': {
		use: `daftar semua jaringan yang disebut direktori (ID jaringan, nama, nama singkat, simbol koin), untuk mencari jaringan berdasarkan nama di pemilih jaringan (\`${R.index}\`)`,
		sends: `${NOTHING_ABOUT_YOU}: seluruh file daftar, disimpan browser Anda selama sehari (sesuai header cache layanan itu); teks yang diketik di pemilih dicari di dalam halaman dan tidak pernah dikirim`,
		when: 'pertama kali sebuah field di bagian “Lainnya” pada pemilih jaringan mendapat fokus di sebuah halaman; selama salinan di browser Anda belum berumur sehari, salinan itulah yang dipakai'
	},
	'chain-data-public-rpcs': {
		host: '(RPC publik dari data jaringan)',
		use: 'pembacaan blockchain, sebagai cadangan',
		sends: `${CHAIN_READS}; ${BLOCK_TRACE}, hanya ditanyakan ke RPC publik karena relay Elume tidak menyediakan trace; tidak pernah seluruh transaksi (access list tidak pernah diminta dari RPC publik)`,
		when: 'hanya jika RPC Anda maupun relay Elume tidak menjawab, dan untuk trace blok; laporan menyebutkan RPC mana yang menjawab'
	},
	'publicnode-fallback': {
		use: 'RPC publik bawaan mesin pemeriksa (Ethereum, OP, BNB Chain, Gnosis, Unichain, Polygon, Soneium, Tempo, Robinhood Chain, Mantle, Arc, Base, Arbitrum, Celo, Avalanche, Sepolia), sebagai cadangan terakhir',
		sends: `${CHAIN_READS}; ${BLOCK_TRACE} (kebanyakan menolaknya); tidak pernah seluruh transaksi`,
		when: 'hanya jika tidak ada RPC publik dari data jaringan yang menjawab'
	},
	'sourcify-sources': {
		use: 'kode sumber kontrak terverifikasi, ABI, dan resolusi proksi (server Sourcify)',
		sends: 'ID jaringan dan setiap alamat kontrak (`GET /server/v2/contract/<chain>/<address>`)',
		when: 'untuk setiap kontrak yang terlibat dalam permintaan'
	},
	'blockscout-address': {
		use: 'profil alamat untuk setiap alamat yang disebut ringkasan laporan (siapa pemiliknya, apakah memiliki kode), termasuk penerima, di instance jaringan itu',
		sends: 'setiap alamat tersebut (`GET /api/v2/addresses/<address>`)',
		when: 'setiap pemeriksaan di Ethereum, OP Mainnet, Base, Arbitrum One, atau Sepolia'
	},
	'blockscout-profile': {
		host: `${FIVE_INSTANCES}, serta \`explorer.testnet.arc.io\`, \`api-explorer.linea.build\`, \`celo.blockscout.com\`, \`unichain.blockscout.com\`, \`soneium.blockscout.com\`, \`explorer.inkonchain.com\`, \`worldchain-mainnet.explorer.alchemy.com\``,
		use: 'sisa profil alamat: halaman pertama transaksinya (yang terlama lebih dulu: transaksi pertama dan jumlahnya), token ERC-20 yang dimilikinya (untuk alamat yang disebut permintaan), serta alamat dan transaksi pembuat kontraknya',
		sends:
			'setiap alamat yang diprofilkan (`GET /api/v2/addresses/<address>`, `…/transactions?sort=block_number&order=asc`, `…/tokens?type=ERC-20`)',
		when: 'setiap pemeriksaan, untuk paling banyak empat alamat yang disebut ringkasan laporan dan pembuat kontrak yang dipanggil, di jaringan yang memiliki instance yang dikenal Elume'
	},
	'sourcify-deployment': {
		use: 'catatan deployment sebuah kontrak (transaksi pembuatan, blok, pembuat kontrak) untuk profilnya',
		sends:
			'ID jaringan dan alamat kontrak (`GET /server/v2/contract/<chain>/<address>?fields=deployment`)',
		when: 'untuk setiap alamat yang diprofilkan yang memiliki kode'
	},
	'goplus-address-security': {
		use: 'API keamanan alamat milik GoPlus, layanan sumber tertutup yang menjawab tanpa kunci API; jawabannya ditampilkan sebagai klaim GoPlus (aktif secara bawaan; bisa dimatikan di pengaturan daftar)',
		sends:
			'setiap alamat yang diprofilkan, beserta ID jaringan (`GET /api/v1/address_security/<address>?chain_id=<id>`): alamat yang disebut ringkasan laporan dan zone dari order Seaport bertipe restricted, paling banyak empat per pemeriksaan; tidak pernah akun penanda tangan sendiri, dan tidak pernah pembuat sebuah kontrak',
		when: 'setiap pemeriksaan yang menyebut jaringan, selama pengaturannya aktif'
	},
	'uniswap-token-list': {
		use: 'daftar token Uniswap Labs Default (format Uniswap Token Lists), dan daftar token apa pun yang Anda tambahkan, di host-nya sendiri',
		sends: `${NOTHING_ABOUT_YOU}: seluruh file daftar (\`GET /\`), disimpan selama sehari`,
		when: ONCE_A_DAY
	},
	'github-address-lists': {
		use: 'daftar alamat: daftar deployment Safe dan Uniswap (daftar putih), file sanksi OFAC dari 0xB10C, dan file alamat ScamSniffer (daftar blokir)',
		sends: `${NOTHING_ABOUT_YOU}: seluruh file daftar (\`safe-global/safe-deployments\`, \`Uniswap/contracts\` \`deployments/json/<chain>.json\`, \`0xB10C/ofac-sanctioned-digital-currency-addresses\`, \`scamsniffer/scam-database\`), disimpan selama sehari; ID jaringan ada di nama file Uniswap`,
		when: ONCE_A_DAY
	},
	'blockscout-sources': {
		host: FIVE_INSTANCES,
		use: 'kode sumber kontrak terverifikasi, jika Sourcify tidak memilikinya',
		sends: 'alamat kontrak (`GET /api/v2/smart-contracts/<address>`)',
		when: 'untuk kontrak yang tidak dimiliki Sourcify, di jaringan-jaringan tersebut'
	},
	'sourcify-4byte': {
		use: 'nama signature fungsi untuk selector yang tidak dijelaskan ABI terverifikasi mana pun (basis data 4byte)',
		sends: 'hanya selector 4 byte (`GET …/lookup?function=<selector>`)',
		when: 'saat selector sebuah panggilan tidak ada di ABI terverifikasi'
	},
	'github-erc7730-registry': {
		use: 'file deskriptor clear-signing ERC-7730 (`ethereum/clear-signing-erc7730-registry`)',
		sends:
			'dua file indeks registri, lalu file deskriptor yang disebut indeks untuk kontrak atau domain EIP-712 permintaan itu (nama file-nya menunjukkan protokol mana)',
		when: 'setiap pemeriksaan panggilan kontrak atau pesan EIP-712'
	},
	'cow-app-data': {
		use: 'dokumen app data sebuah order CoW',
		sends: 'hanya hash appData order itu (`GET /<network>/api/v1/app_data/<hash>`)',
		when: 'untuk order CoW yang app data-nya tidak Anda berikan'
	},
	'solc-binaries': {
		use: 'kompiler solc, untuk mengompilasi ulang kode sumber terverifikasi sebuah kontrak di browser Anda',
		sends: 'versi kompiler (`GET list.json`, lalu build itu); tidak pernah kode sumbernya',
		when: 'saat kode sumber dikompilasi di browser (tidak pernah di server)'
	},
	'explain-sources': {
		host: `\`sourcify.dev\`, ${FIVE_INSTANCES}`,
		use: 'untuk penjelasan: file kode sumber lengkap kontrak yang dipanggil, dari layanan tempat laporan mengambil kode sumbernya, untuk membaca apa yang dilakukan fungsi yang dipanggil (bacaan yang sudah diverifikasi disimpan, satu per versi fungsi)',
		sends:
			'ID jaringan dan alamat kontrak yang dipanggil (`GET /server/v2/contract/<chain>/<address>?fields=sources,abi,compilation`, atau `/api/v2/smart-contracts/<address>`); dari server Elume, tidak pernah permintaan Anda',
		when: 'hanya saat Anda meminta penjelasan, pertama kali sebuah versi fungsi dibaca'
	},
	'openrouter-explain': {
		use: 'penjelasan AI (model penulis dan model pemeriksa)',
		sends:
			'butir-butir bukti laporan (fakta dan temuannya sebagai teks, beserta alamat dan jumlah yang disebutnya) dan bahasanya',
		when: 'hanya saat Anda meminta penjelasan'
	},
	'sub3-account': {
		use: 'masuk, paket langganan, dan pembayaran',
		sends:
			'alamat dompet Anda, pesan untuk masuk yang ditandatangani, serta pembacaan akses dan order Anda; tidak pernah permintaan yang Anda periksa',
		when: 'hanya untuk akun, penjelasan, dan API berbayar'
	},
	'analytics-page-views': {
		use: 'statistik kunjungan halaman untuk elume.dev (Rybbit, dijalankan oleh pemilik Elume): skrip pelacaknya, pengaturannya, dan satu catatan kunjungan untuk setiap halaman yang Anda buka',
		sends:
			'alamat halaman tanpa bagian setelah `#` (jadi tidak pernah permintaan dalam tautan laporan), hanya dengan parameter query milik Elume sendiri seperti `?lang=` dan tag kampanye (tidak pernah status masuk); judul halaman, perujuk (referrer) yang dilaporkan browser (kosong jika datang dari halaman Elume lain), bahasa dan ukuran layar, serta skor bot yang dihitung di halaman; seperti permintaan apa pun, alamat IP dan user agent; tidak pernah permintaan yang ditempel, alamat dompet, atau laporannya. Permintaan: `GET /api/script.js`, `GET /api/site/tracking-config/<site>` (ditanyakan Elume lebih dulu, untuk memastikan hanya kunjungan halaman yang aktif), `POST /api/track`; skrip ini menyimpan ID pengunjung acak di browser ini (localStorage `rybbit-visitor-id`), yang tidak dikirim bersama catatan kunjungan',
		when: 'setiap kali halaman dimuat di elume.dev, sebelum apa pun ditempel; tidak pernah di `/embed` atau di deployment lain, dan tidak jika browser Anda mengirim Global Privacy Control atau Do Not Track, atau setelah Anda menolaknya'
	},
	'client-sign-in-rpc': {
		host: '(node milik Elume di jaringan tempat sub3 menagih, bila ada; bila tidak, RPC yang disebut sub3 untuk jaringan itu: di sandbox `rpc.testnet.arc.io`)',
		use: 'memeriksa tanda tangan yang dipakai aplikasi untuk masuk, di jaringan tempat sub3 menagih (ERC-1271, atau ERC-6492 untuk akun yang belum di-deploy)',
		sends:
			'satu `eth_call` yang tidak men-deploy apa pun: alamat penanda tangan, hash pesan masuk, tanda tangannya, dan kode validator ERC-6492; tidak pernah permintaan yang Anda periksa',
		when: 'hanya ketika aplikasi masuk untuk kredensial klien (`POST /api/v1/clients`)'
	}
} satisfies Record<HostId, HostWords>;
