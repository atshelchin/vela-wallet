/**
 * Jawaban tetap dan format kalimat core dalam Bahasa Indonesia: kuncinya bahasa Inggris core
 * (`{}` slot nilainya), isinya templat yang ditampilkan halaman (`{v0}`, `{v1}`… nilai sesuai
 * urutan). File milik penulis lokal id (docs/locales.md).
 */
import type { ValueTemplates } from './values.ts';

export const VALUES_ID = {
	'yes: signed and sent to the network': 'ya: ditandatangani lalu dikirim ke jaringan',
	'not stated: a bare transaction object does not say whether it is sent or only signed':
		'tidak disebutkan: objek transaksi saja tidak menyatakan apakah transaksi ini dikirim atau hanya ditandatangani',
	succeeds: 'berhasil',
	'reverts: Error("{}")': 'gagal (revert): Error("{v0}")',
	none: 'tidak ada',
	'{} bytes': '{v0} byte',
	'{}': '{v0}',
	'not set': 'tidak diisi',
	'no: the code has no DELEGATECALL, so it runs only its own code':
		'bukan: kodenya tidak memiliki DELEGATECALL, jadi kontrak ini hanya menjalankan kodenya sendiri',
	'EIP-1967 proxy: runs the code of {}': 'proksi EIP-1967: menjalankan kode {v0}',
	'Safe proxy: runs the code of {}': 'proksi Safe: menjalankan kode {v0}',
	'every argument of the call is shown or marked hidden by the descriptor':
		'setiap argumen panggilan ditampilkan atau ditandai tersembunyi oleh file deskriptor',
	'every argument of the message is shown or marked hidden by the descriptor':
		'setiap argumen pesan ditampilkan atau ditandai tersembunyi oleh file deskriptor',
	'has code': 'memiliki kode',
	'no code': 'tidak memiliki kode',
	'{}: has code': '{v0}: memiliki kode',
	'{}: no code': '{v0}: tidak memiliki kode',
	'unchanged for your account: in this run, neither its native balance nor any token balance read (each token an event of the run names) changes':
		'{@who|signer:tidak berubah untuk akun Anda: dalam eksekusi ini, baik saldo koin bawaan maupun saldo token yang dibaca (setiap token yang disebut event dalam eksekusi ini) tidak berubah|observer:tidak berubah untuk akun pengirim: dalam eksekusi ini, baik saldo koin bawaan maupun saldo token yang dibaca (setiap token yang disebut event dalam eksekusi ini) tidak berubah}',
	'unchanged for the Safe: in this run, neither its native balance nor any token balance read (each token an event of the run names) changes':
		'tidak berubah untuk Safe ini: dalam eksekusi ini, baik saldo koin bawaan maupun saldo token yang dibaca (setiap token yang disebut event dalam eksekusi ini) tidak berubah',
	'none: read as a transaction because it has {}':
		'tidak ada: dibaca sebagai transaksi karena berisi {v0}',
	'none: read as an EIP-7702 authorization because it has {}':
		'tidak ada: dibaca sebagai otorisasi EIP-7702 karena berisi {v0}',
	"{}Sets the allowance of {} over the sender's tokens at {} to {}, unlimited in effect ({} raw units or more): it can then transfer them, at any time, until the allowance is spent or revoked. The function is identified by its {}-byte selector as {}; another function could share it, and its contract's code decides what it does.":
		'{v0} Menetapkan izin {v1} atas token milik pengirim di kontrak {v2} menjadi {v3}, pada praktiknya tanpa batas jumlah ({v4} unit mentah atau lebih): pihak itu lalu dapat memindahkannya kapan saja, sampai izinnya habis terpakai atau dicabut. Fungsi ini dikenali dari selector {v5} byte-nya sebagai {v6}; fungsi lain bisa memakai selector yang sama, dan kode kontraknyalah yang menentukan apa yang dilakukannya.',
	"Elume is set to trust the channel's verification instead of compiling: {}'s verification ({}) and ABI are taken on its word, not reproduced here.":
		'Elume diatur untuk memercayai verifikasi dari penyedia kode sumber alih-alih mengompilasi sendiri: verifikasi dari {v0} ({v1}) dan ABI-nya diterima hanya berdasarkan keterangannya, tidak dihasilkan ulang di sini.',
	'not on any list': 'tidak ada di daftar mana pun',
	'not checked: {} could not be loaded ({}: no list files here)':
		'tidak diperiksa: {v0} tidak dapat dimuat ({v1}: tidak ada file daftar di sini)',
	'{} serves verified sources': '{v0} menyediakan kode sumber terverifikasi',
	'no verified sources found': 'tidak ditemukan kode sumber terverifikasi',
	'as {} serves it, not reproduced ({} functions)':
		'seperti yang disediakan {v0}, tidak dihasilkan ulang ({v1} fungsi)',
	"{} bytes, as returned by Elume's RPC service (not proven)":
		'{v0} byte, menurut layanan RPC Elume (belum terbukti)',
	"none, as returned by Elume's RPC service (not proven)":
		'tidak ada, menurut layanan RPC Elume (belum terbukti)',
	'Deployer: {} sent the creation transaction':
		'Pembuat kontrak: {v0} mengirim transaksi pembuatannya',
	'Age: created {} days ({} blocks) before block {}':
		'Usia: dibuat {v0} hari ({v1} blok) sebelum blok {v2}',
	'Code: a contract ({} bytes of code)': 'Kode: sebuah kontrak (kode {v0} byte)',
	'Code: no code at this block: an account': 'Kode: tidak ada kode pada blok ini: sebuah akun',
	'Nonce: {} transactions sent': 'Nonce: {v0} transaksi terkirim',
	'Native balance: {} wei': 'Saldo koin bawaan: {v0} wei',
	'Name: {}': 'Nama: {v0}',
	'GoPlus: GoPlus sets none of its flag fields for this address':
		'GoPlus: GoPlus tidak mengisi satu pun field penanda untuk alamat ini',
	'Name not known: Blockscout gives it no name':
		'Nama tidak diketahui: Blockscout tidak memberinya nama',
	'Name not known: Blockscout: HTTP {}': 'Nama tidak diketahui: Blockscout: HTTP {v0}',
	'Name not known: Blockscout: no answer in time':
		'Nama tidak diketahui: Blockscout: tidak menjawab tepat waktu',
	'the deployer {}: Name not known: Blockscout gives it no name':
		'pembuat kontrak {v0}: Nama tidak diketahui: Blockscout tidak memberinya nama',
	"Transactions: {} or more (Blockscout's first page)":
		'Transaksi: {v0} atau lebih (halaman pertama Blockscout)',
	'answered ({})': 'sudah dijawab ({v0})',
	'Token holdings: no ERC-20 tokens': 'Token yang dimiliki: tidak ada token ERC-20',
	'First transaction: {} in block {} ({})': 'Transaksi pertama: {v0} di blok {v1} ({v2})'
} satisfies ValueTemplates;
