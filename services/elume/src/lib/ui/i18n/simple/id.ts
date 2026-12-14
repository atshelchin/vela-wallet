/**
 * Kata-kata mode Sederhana di sekitar gambar, pemilih jaringan, layar kesalahan, dan alat-alatnya,
 * dalam Bahasa Indonesia. Kalimatnya sendiri menampilkan ringkasan dari core (src/lib/brief/words.id.ts).
 * Istilah ditulis sama seperti di glosarium (src/lib/ui/i18n/glossary/id.ts), agar garis bawah
 * glosarium menemukannya.
 */
import type { SimpleMessages } from './types.ts';
import { pluralFor } from '../format.ts';

const p = pluralFor('id');

export const simpleId: SimpleMessages = {
	code: 'id',
	mode: { label: 'Tampilan', simple: 'Sederhana', pro: 'Pro' },
	native: (s) => (s ? `${s} (koin bawaan jaringan ini)` : 'koin bawaan'),
	nativeAlone: 'koin bawaan',
	// Bahasa Indonesia tidak membedakan bentuk jamak: angka + kata benda.
	arrayItems: (n) => `${p.number(n)} butir`,
	tokenPending: 'sebuah token (namanya sedang dibaca)',
	kindPlain: {
		Transaction: 'Transaksi',
		'Typed data (EIP-712)': 'Pesan untuk ditandatangani',
		'Message (personal_sign)': 'Pesan untuk ditandatangani',
		'Raw signature (eth_sign)': 'Pesan untuk ditandatangani',
		'ERC-4337 user operation': 'Operasi akun cerdas',
		'Batch of calls (EIP-5792)': 'Kumpulan panggilan',
		'EIP-7702 authorization': 'Otorisasi EIP-7702'
	},
	backToSimple: 'Kembali ke Sederhana',
	safeLater: {
		revoke:
			'Menandatangani saja tidak mengubah apa pun; setelah Safe mengeksekusinya, izinnya dicabut.',
		grant:
			'Menandatangani saja tidak mengubah apa pun; izinnya baru berlaku setelah Safe mengeksekusinya.',
		control:
			'Menandatangani saja tidak mengubah apa pun; kendali baru diserahkan setelah Safe mengeksekusinya.',
		moves:
			'Menandatangani saja tidak mengubah apa pun; aset baru berpindah setelah Safe mengeksekusinya.'
	},
	safe: 'Safe ',
	standing: {
		expired: (d) =>
			`Tanda tangan ini sudah kedaluwarsa${d ? ` (batas waktu ${d})` : ''}: pada kondisi blockchain saat ini, tanda tangan ini tidak bisa dipakai lagi.`,
		nonceUsed:
			'Nonce tanda tangan ini sudah terpakai: pada kondisi blockchain saat ini, tanda tangan ini tidak bisa dipakai lagi.',
		notYet: (why) =>
			why ? `Tanda tangan ini belum berlaku: ${why}.` : 'Tanda tangan ini belum berlaku.',
		ignored: () =>
			'Jaringan akan melewati otorisasi ini: otorisasi ini tidak berlaku (alasannya ada di bawah).',
		reasons: {
			NoApprovalToPermit2: 'Penanda tangan belum memberi izin kepada Permit2 untuk token ini',
			NoApprovalToConduit:
				'Seaport (atau conduit-nya) belum diberi izin untuk memindahkan butir yang diberikan order ini',
			NotOwner: 'penanda tangan tidak memiliki butir-butir ini',
			EarlierNonce: 'masih ada tanda tangan dengan nonce lebih awal yang belum terpakai'
		},
		was: ' Isinya: ',
		ifEffective: ' Jika berlaku: ',
		caption: {
			Expired: 'kedaluwarsa: tidak bisa dipakai lagi',
			NonceUsed: 'nonce terpakai: tidak bisa dipakai lagi',
			NotYetEffective: 'belum berlaku',
			Ignored: 'dilewati oleh jaringan'
		}
	},
	skipped: (w) =>
		({
			simulated: 'Kali ini tidak ada simulasi yang dijalankan (alasannya ada di mode Pro).',
			read: 'Kali ini tidak ada yang dibaca dari blockchain (alasannya ada di mode Pro).',
			checked: 'Kali ini kontraknya tidak diperiksa (alasannya ada di mode Pro).',
			rendered:
				'Kali ini tidak ada file deskriptor ERC-7730 yang dipakai (alasannya ada di mode Pro).'
		})[w],
	moreItems: (n) => `${p.number(n)} hal lain dalam permintaan ini`,
	fewer: 'Tampilkan lebih sedikit',
	watch: 'Perlu diperhatikan',
	moreArgs: (n) => `${p.number(n)} argumen lainnya`,
	watchMore: (n) => `${p.number(n)} lainnya`,
	means: 'Artinya',
	unsure: (n) => `${p.number(n)} hal yang tidak dapat dipastikan Elume`,
	checking: 'Masih diperiksa: ini bisa berubah.',
	howKnown: 'Dari mana Elume tahu?',
	failsCaption: 'Tidak akan terjadi',
	unglossedUnknown: (n) =>
		n === 1
			? 'Salah satunya belum memiliki penjelasan sederhana: lihat di mode Pro'
			: `${p.number(n)} di antaranya belum memiliki penjelasan sederhana: lihat di mode Pro`,
	signingMovesNothing: 'menandatangani ini saja tidak memindahkan aset apa pun',
	noBrief:
		'Rekaman ini tidak memiliki bacaan sederhana: mesin Elume tidak menghasilkannya saat rekaman dibuat.',
	unglossed: (n) =>
		n === 1
			? 'Satu temuan lagi yang belum memiliki penjelasan sederhana dari Elume'
			: `${p.number(n)} temuan lagi yang belum memiliki penjelasan sederhana dari Elume`,
	raw: {
		raw: 'Permintaan mentah',
		reading: 'Bacaan Elume',
		label: 'Tampilkan',
		formatted: 'Seperti yang ditempel, disusun agar mudah dibaca',
		expand: 'Tampilkan semua',
		collapse: 'Ciutkan',
		copy: 'Salin permintaan',
		typed: 'Data terstruktur, diuraikan',
		typedNote:
			'Pesan yang sama, hanya diberi indentasi ulang agar mudah dibaca: teks data terstruktur di params diurai lalu dicetak ulang.',
		copyTyped: 'Salin data terstruktur'
	},
	legend: {
		solid: 'garis utuh: terjadi saat transaksi masuk blok',
		dashed: 'garis putus-putus: bisa terjadi nanti'
	},
	flow: {
		label: 'Siapa mendapat apa',
		you: 'Anda',
		yourAccount: 'Akun Anda',
		yourAsset: (s) => `${s} Anda`,
		ownedAsset: (o, s) => `${s} milik ${o}`,
		someone: 'Seseorang',
		anyone: 'Siapa pun yang mengeksekusinya',
		newContract: 'Kontrak baru',
		canUse: 'dapat memindahkan',
		unlimited: 'tanpa batas jumlah',
		upTo: (a) => `paling banyak ${a}`,
		forever: 'tidak pernah kedaluwarsa',
		until: (d) => `sampai ${d}`,
		once: 'satu kali',
		control: 'kendali',
		signIn: 'masuk',
		signature: 'tanda tangan',
		call: 'panggilan',
		deploy: 'pembuatan kontrak',
		revoke: 'izin dicabut',
		about: 'sekitar',
		atLeast: 'paling sedikit',
		nothingMoves: 'Tidak ada yang keluar dari dompet Anda saat menandatangani.',
		nothingMovesAccount: 'Tidak ada yang keluar dari akun itu ketika permintaan ini dijalankan.',
		hookBefore: 'sebelum perdagangan',
		hookAfter: 'sesudah perdagangan',
		runsCode: 'menjalankan kodenya sebagai dirinya sendiri',
		items: (n, k) => (k ? `${p.number(n)} butir (${p.number(k)} koleksi)` : `${p.number(n)} butir`),
		knownCaption: {
			listed: 'kodenya sama dengan yang dipublikasikan',
			differs: 'kodenya berbeda dari yang tercatat',
			source: 'nama dari kode sumbernya',
			unnamed: 'Elume tidak mengenal alamat ini'
		}
	},
	network: {
		ask: 'Permintaan ini tidak menyebut jaringan: pilih satu untuk menyimulasikannya',
		anyChain:
			'Otorisasi ini memiliki ID jaringan 0: otorisasi ini berlaku di setiap jaringan tempat nonce akunnya cocok. Pilih jaringan untuk menyimulasikannya',
		more: 'Tampilkan lebih banyak',
		fewer: 'Tampilkan lebih sedikit',
		other: 'Lainnya',
		chainId: 'ID jaringan',
		rpc: 'URL RPC (opsional)',
		run: 'Simulasikan',
		last: (name) => `Terakhir dipakai: ${name}`,
		useLast: (name) => `Simulasikan di ${name}`,
		change: 'Ganti',
		chosen: (name) => `Jaringan yang Anda pilih: ${name}`,
		linked: (name) => `Jaringan dari tautan yang Anda buka: ${name}`,
		recorded: (name) => `Jaringan sesuai rekaman: ${name}`,
		badChain: 'ID jaringan harus berupa angka',
		search: 'Cari jaringan berdasarkan nama atau ID jaringan',
		noMatch: 'Tidak ada jaringan dengan nama itu; masukkan ID jaringannya di bawah',
		notListed:
			'Tidak ada di daftar? Masukkan ID jaringannya (tercantum di pengaturan jaringan dompet Anda).',
		loading: 'Memuat daftar lengkap jaringan; jaringan dari daftar bawaan Elume sudah bisa dicari.',
		unreachable:
			'Daftar lengkap jaringan tidak dapat dimuat, jadi pencarian hanya mencakup jaringan dari daftar bawaan Elume. Untuk jaringan lain, masukkan ID jaringannya di bawah.',
		closest: 'Tidak ada jaringan dengan nama persis itu; yang paling mirip:',
		testnet: 'testnet',
		notRuled: (name) =>
			`Elume tidak memiliki aturan khusus untuk ${name}: simulasi berjalan dengan aturan Ethereum saat ini dan menyebutkannya.`
	},
	failure: {
		known: {
			'Not valid JSON': {
				title: 'Permintaan ini terpotong atau rusak',
				body: 'Awalnya seperti permintaan yang disalin dari dompet, tetapi tidak bisa dibaca sampai akhir. Salin lagi seluruhnya.',
				// Kata-kata core berbahasa Inggris: tampilkan semuanya, karena itu bukan bahasa antarmuka.
				whole: true
			},
			'Not a request': {
				title: 'Ini bukan permintaan',
				body: 'Elume membaca satu transaksi atau permintaan tanda tangan yang disalin dari dompet (sepotong JSON).',
				whole: true
			},
			'Not a signature request': {
				title: 'Metode ini tidak meminta tanda tangan',
				body: 'Metode ini tidak meminta Anda menandatangani atau mengirim apa pun. Elume membaca transaksi, tanda tangan data terstruktur, pesan, dan UserOperation.'
			},
			'Malformed parameters': {
				title: 'Parameternya tidak dapat dipakai',
				body: 'Metodenya dikenali, tetapi parameternya tidak lengkap atau bentuknya salah.'
			},
			'Not a request Elume reads': {
				title: 'Elume tidak mengenali objek ini',
				body: 'Objek ini tidak memiliki "method", dan bentuknya tidak seperti transaksi, kumpulan panggilan (wallet_sendCalls), data terstruktur EIP-712, UserOperation, atau ekspor transaksi Safe.',
				whole: true
			},
			'This batch of calls cannot be read': {
				title: 'Kumpulan panggilan ini tidak dapat dibaca',
				body: 'Ini terlihat seperti kumpulan panggilan dari dompet (wallet_sendCalls), tetapi ada satu bagiannya yang salah.',
				whole: true
			},
			'More than one way to read it': {
				title: 'Objek ini bisa dibaca dengan lebih dari satu cara',
				body: 'Objek ini tidak menyebutkan jenis permintaannya dan cocok dengan beberapa format, jadi Elume tidak menebak. Tempel seluruh permintaannya, beserta "method"-nya.'
			},
			'Calldata only': {
				title: 'Ini hanya data panggilan',
				body: 'Alamat kontrak tujuannya tidak ada. Tambahkan alamat itu dan Elume akan membacanya sebagai transaksi; tambahkan juga penanda tangannya untuk menyimulasikannya.',
				whole: true
			},
			'A raw transaction': {
				title: 'Ini transaksi mentah yang sudah ditandatangani',
				body: 'Transaksi mentah yang sudah ditandatangani belum bisa dibaca. Sebagai gantinya, tempel data transaksi yang disalin dari dompet (JSON).'
			}
		},
		original: 'Rinciannya, dalam kata-kata Elume',
		to: 'Dikirim ke (alamat kontrak)',
		from: 'Penanda tangan (opsional, untuk simulasi)',
		wrap: 'Baca sebagai transaksi',
		badAddress: 'Alamat harus terdiri dari 0x dan 40 digit heksadesimal',
		example: 'Lihat contoh',
		selector: (s) => `Diawali nomor fungsi ${s}.`,
		arg: (n) => `argumen ${n}`,
		decoded: (sig, from) =>
			`Menurut ${from}, isinya terbaca sebagai ${sig} (tanpa kontrak tujuannya, apa yang sebenarnya dilakukannya tidak diketahui):`,
		standing: {
			Reproduced: 'ABI yang dihasilkan ulang dari kode sumber kontrak di sini',
			Channel: 'antarmuka kontrak dari penyedia kode sumber',
			Database: 'basis data signature (nomor yang sama bisa mewakili fungsi lain)',
			ListedCode: 'kode protokol yang tercatat di Elume'
		},
		notRequest: {
			address: {
				title: 'Ini alamat, bukan permintaan',
				body: 'Alamat saja tidak berisi apa pun untuk ditandatangani, jadi tidak ada yang bisa dibaca di sini.'
			},
			key: {
				title: 'Ini tampak seperti kunci pribadi',
				body: 'Isinya 64 digit heksadesimal tanpa 0x, bentuk yang dipakai untuk menampilkan kunci pribadi. Jika ini kunci pribadi, jangan tempel di mana pun, termasuk di sini: siapa pun yang memilikinya menguasai akunnya. Elume tidak pernah memintanya, dan tidak mengirim isi ini ke mana pun.',
				lookup: 'Ini hash transaksi: cari transaksinya'
			},
			oddHex: {
				title: 'Hex ini terpotong',
				body: 'Jumlah digit hex-nya ganjil, padahal setiap byte terdiri dari dua digit: ada bagian yang hilang. Salin lagi seluruhnya.'
			},
			text: {
				title: 'Ini teks, bukan permintaan yang disalin dari dompet',
				body: 'Jika sebuah situs meminta Anda menandatangani teks ini sebagai pesan, Elume dapat membacanya sebagai pesan itu.',
				signer: 'Akun yang diminta menandatangani (alamat Anda)',
				signerNamed:
					'Teks ini menyebut alamat ini; ubah jika akun lain yang diminta menandatangani.',
				inspect: 'Periksa sebagai pesan untuk ditandatangani',
				developers:
					'Untuk developer: ini bukan JSON, hex, hash transaksi, atau tautan block explorer.'
			},
			reads:
				'Elume membaca permintaan yang disalin dari dompet, hash transaksi (0x dan 64 digit hex), atau tautan ke transaksi di block explorer.'
		}
	},
	glossary: { close: 'Tutup', terms: 'Istilah di sini:' },
	copyJson: 'Salin JSON laporan',
	block: (n) => `Kondisi setelah blok ${n}`,
	blockBefore: (b, i, p) =>
		i === 0
			? `Kondisi tepat sebelum transaksi pertama di blok ${b}${p ? `; blok induk ${p}` : ''}`
			: `Kondisi tepat sebelum transaksi ke-${i + 1} (indeks ${i}) di blok ${b}${p ? `; blok induk ${p}` : ''}`,
	jsonCopied: 'Disalin',
	jsonWhat: 'JSON laporan'
};
