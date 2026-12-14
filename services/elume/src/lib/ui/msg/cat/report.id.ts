/**
 * Pesan core, bagian laporan permintaan: templat Bahasa Indonesia untuk setiap id. Disebarkan ke
 * `ID` (`../id.ts`). ID jaringan berupa angka, jadi ditulis “jaringan dengan ID {x}”.
 */
import type { MsgKey, Template } from '../types.ts';

export const ID_REPORT = {
	EnvelopeReadAsTransaction: 'tidak ada: dibaca sebagai transaksi karena berisi {fields}',
	EnvelopeReadAsTypedData:
		'tidak ada: dibaca sebagai data terstruktur EIP-712 karena berisi {fields}',
	EnvelopeReadAsUserOperation:
		'tidak ada: dibaca sebagai UserOperation ERC-4337 karena berisi {fields}',
	EnvelopeReadAsSafeExport:
		'tidak ada: dibaca sebagai transaksi Safe (seperti yang diekspor antarmuka Safe) karena berisi {fields}',
	EnvelopeReadAsAuthorization:
		'tidak ada: dibaca sebagai otorisasi EIP-7702 karena berisi {fields}',
	EnvelopeReadAsAuthorizationList:
		'tidak ada: dibaca sebagai daftar otorisasi EIP-7702 berisi satu otorisasi karena berisi {fields}',
	RequestValue: '{text}',
	AsIdent: '{ident}',
	ValueNotSet: 'tidak diisi',
	ByteCount: '{n} byte',
	ByteCountSelector: '{bytes} (selector {selector})',
	BroadcastNotStated:
		'tidak disebutkan: objek transaksi saja tidak menyatakan apakah transaksi ini dikirim atau hanya ditandatangani',
	BroadcastYes: 'ya: ditandatangani lalu dikirim ke jaringan',
	BroadcastNo: 'tidak: hanya ditandatangani; siapa pun yang menerimanya dapat mengirimnya nanti',
	ToNoRecipient: 'tidak ada (tidak ada field penerima)',
	NativeAmountEth: '{amount} ETH',
	NativeAmountCoin: '{amount} koin bawaan jaringan ini (18 desimal)',
	TxTypeNotStated: 'Tidak ada tipe dan tidak ada field khusus tipe: dompet yang menentukan.',
	TxTypeFromGasPrice: 'Diambil dari “type”, atau dari “gasPrice”.',
	TxTypeFromAccessList: 'Diambil dari “type”, atau dari “accessList”.',
	TxTypeFromFeeFields: 'Diambil dari “type”, atau dari field biaya EIP-1559.',
	TxTypeFromBlobFields: 'Diambil dari “type”, atau dari field blob.',
	TxTypeFromAuthorizationList: 'Diambil dari “type”, atau dari daftar otorisasi.',
	CallSummary: 'ke {to} · nilai {value} · calldata {calldata}',
	TypedDataFlatV1: 'daftar datar nilai bertipe (v1)',
	SignerNotStated: 'tidak disebutkan',
	ContentUtf8Text: 'teks UTF-8',
	ContentBytesNotText: 'byte yang bukan teks terbaca, {bytes}',
	TupleUnsigned: 'tidak ada: tuple ini belum ditandatangani',
	SignatureIsAnothers:
		'Tanda tangan tuple ini menghasilkan alamat {who}, bukan akun yang diminta menandatanganinya: tuple ini mendelegasikan akun milik {who}.',
	SignedAuthorizationDoes:
		'Setelah ditandatangani, tuple ini menjadi otorisasi yang bisa dimasukkan siapa pun yang memegangnya ke dalam transaksi EIP-7702 (tipe 4), yang dikirim dari akun mana pun: protokol lalu mengganti kode akun penanda tangan dengan kode kontrak delegasi, dan kode itu mengendalikan semua yang dimiliki akun tersebut, sampai ada otorisasi lain yang menggantikannya.',
	WhatAcceptsSignature:
		'Tanda tangan pesan diperiksa oleh kode atau layanan mana pun yang menerimanya; permintaan ini tidak menyebutkan yang mana, jadi tidak dapat ditentukan tanda tangan ini akan diterima sebagai apa.',
	WhereSignatureUsed:
		'Tidak ada apa pun dalam tanda tangan pesan yang mengikatnya ke situs, kontrak, atau jaringan tertentu kecuali jika teksnya sendiri menyebutkannya; dari permintaan ini tidak dapat ditentukan di mana tanda tangan ini akan dipakai.',
	SubmittedNotStated: 'tidak disebutkan: operasi ini ditempel tanpa konteks lain',
	SubmittedToBundler: 'eth_sendUserOperation (RPC bundler)',
	SubmittedAsTypedData: 'tanda tangan EIP-712 atas operasi ini',
	TreatedAsUserOperation:
		'Tipe utama {primary} adalah format tanda tangan yang dikenal untuk operasi ERC-4337 (EntryPoint v0.8+, atau modul 4337 milik Safe), jadi permintaan ini diklasifikasikan menurut apa yang akan dilakukan operasinya. Dasarnya hanya nama dan field tipe tersebut.',
	DeploysAccountYes: 'ya (initCode / factory diisi)',
	DeploysAccountEip7702:
		'tidak: initCode berisi penanda EIP-7702 (EntryPoint v0.8+), jadi pengirimnya akun EIP-7702',
	DeploysAccountNo: 'tidak',
	FactoryChoosesAccount:
		'EntryPoint memanggil factory dan mewajibkannya membuat tepat akun pengirim yang disebutkan di sini; apakah factory melakukannya bergantung pada kodenya, yang dijalankan oleh simulasi di bawah.',
	EntryPointCanonical:
		'Alamat ini cocok dengan deployment EntryPoint resmi. Namun, belum diverifikasi apakah kontrak di alamat ini pada jaringan ini memang deployment tersebut.',
	EntryPointUnrecognized:
		'Alamat {address} bukan salah satu deployment EntryPoint resmi (v0.6 sampai v0.9). Operasi ini akan divalidasi oleh kode yang belum dikenali di sini.',
	EntryPointNotStated:
		'Permintaan ini tidak menyebutkan EntryPoint, jadi versinya tidak diketahui.',
	AccountCallInterpretedByCode:
		'callData ditafsirkan oleh kode akun cerdas, yang berbeda untuk setiap implementasi akun; isinya ditampilkan di bawah hanya jika registri ERC-7730 menjelaskan akun tersebut.',
	BadChecksum:
		'{n|=1:Alamat {addresses} ditulis|other:{n} alamat ({addresses}) ditulis} dengan campuran huruf besar dan kecil yang tidak sesuai dengan checksum EIP-55: salah ketik atau suntingan manual bisa menghasilkan ini. Alamat dibaca dari digit heksadesimalnya; apakah ini alamat yang dimaksud tidak diketahui.',
	DuplicateKeys:
		'{n|=1:Kunci {keys} disebut|other:{n} kunci ({keys}) masing-masing disebut} dua kali dalam satu objek JSON data terstruktur. Parser hanya menyimpan salah satunya (kebanyakan parser menyimpan yang terakhir, seperti di sini), jadi apa yang ditampilkan halaman dan apa yang ditandatangani dompet bisa berbeda.',
	HiddenCharacters:
		'Teksnya mengandung {points}: karakter yang tidak terlihat atau membalik arah tampilan teks, jadi apa yang terlihat di layar bisa berbeda dari apa yang ditandatangani.',
	NoteParamsSwapped:
		'Alamat penanda tangan dan datanya tertukar dibandingkan spesifikasi metode ini. Dompet menerima urutan ini, meskipun spesifikasinya menempatkan keduanya sebaliknya.',
	NoteNoDomainSeparator:
		'eth_signTypedData v1 tidak mengikat tanda tangan ke aplikasi, kontrak, atau jaringan mana pun: apa pun yang menerima field ini akan menerima tanda tangan ini.',
	NoteDomainWithoutChainId:
		'Tanda tangan ini tidak terikat ke satu jaringan dan mungkin bisa dipakai ulang di jaringan lain.',
	NoteLooksLikeHash:
		'32 byte yang akan ditandatangani tidak bisa dibaca. Jika isinya hash, bisa saja itu hash dari apa pun, termasuk transaksi.',
	NoteBlindSigning:
		'eth_sign meminta tanda tangan atas 32 byte yang maknanya tidak bisa ditunjukkan oleh permintaan ini. Spesifikasi JSON-RPC dan geth menambahkan "\\x19Ethereum Signed Message:\\n32" di depannya sebelum menandatangani; sebagian dompet menandatangani byte apa adanya, dan hash mentah yang ditandatangani dengan cara itu bisa saja hash sebuah transaksi. Cara mana yang dipakai dompet ini tidak dapat ditentukan dari permintaan, begitu pula apa yang diizinkan oleh byte tersebut.',
	NoteDelegatesAccount:
		'Transaksi ini membawa otorisasi EIP-7702: setiap otorisasi yang diterapkan protokol mengganti kode akun penanda tangannya dengan kontrak yang tercantum, dan kontrak itu lalu mengendalikan semua yang dimiliki akun tersebut. Apakah masing-masing diterapkan disebutkan di setiap otorisasi.',
	AuthorizationNWouldBeSkipped:
		'Otorisasi {n} akan dilewati oleh protokol: {why}. Otorisasi ini tidak menghasilkan delegasi.',
	AuthorizationWouldBeSkipped:
		'Otorisasi ini akan dilewati oleh protokol: {why}. Otorisasi ini tidak menghasilkan delegasi.',
	AuthorizationNUndetermined: 'Otorisasi {n}: {why}.',
	AuthorizationUndetermined: '{why}.',
	TupleParityNot01: 'nilai y parity tuple ini {parity}, bukan 0 atau 1',
	TupleHighS: 'nilai s tuple ini berada di separuh atas orde kurva, yang ditolak EIP-7702 (EIP-2)',
	TupleRsOutOfRange: 'nilai r atau s tuple ini nol atau tidak lebih kecil dari orde kurva',
	TupleParityInvalid: 'nilai y parity tuple ini bukan 0 atau 1',
	TupleNoKey: 'tanda tangannya tidak menghasilkan kunci mana pun',
	TupleIncomplete: 'tanda tangannya tidak lengkap (r, s, dan yParity semuanya diperlukan)',
	TupleRsTooLong: 'nilai r atau s tuple ini tidak muat dalam 32 byte',
	TupleAddressInvalid: 'alamatnya bukan alamat yang valid',
	TupleNoNonce:
		'permintaan ini tidak menyebutkan nonce tuple ini, padahal nonce ikut ditandatangani: siapa penanda tangannya tidak dapat ditentukan',
	TupleNonceTooLarge: 'nonce tuple ini tidak muat dalam 64 bit',
	TupleNonceMax: 'nonce tuple ini 2^64 − 1, nilai yang ditolak EIP-7702',
	TupleNoChainId:
		'permintaan ini tidak menyebutkan chainId tuple ini, padahal chainId ikut ditandatangani: siapa penanda tangannya tidak dapat ditentukan',
	TupleOtherChain:
		'tuple ini ditandatangani untuk jaringan dengan ID {signed}, sedangkan transaksinya untuk jaringan dengan ID {tx}',
	TupleChainUnnamed:
		'tuple ini ditandatangani untuk jaringan dengan ID {signed}, sedangkan transaksinya tidak menyebutkan jaringan',
	AuthorizationDelegateOnEvery: 'delegasikan kepada {address} di semua jaringan (ID jaringan 0)',
	AuthorizationDelegateOnChain: 'delegasikan kepada {address} di jaringan dengan ID {id}',
	AuthorizationDelegateOnUnstated: 'delegasikan kepada {address} di jaringan yang tidak disebutkan',
	AuthorizationClearOnEvery: 'hapus delegasi akun (alamat nol) di semua jaringan (ID jaringan 0)',
	AuthorizationClearOnChain: 'hapus delegasi akun (alamat nol) di jaringan dengan ID {id}',
	AuthorizationClearOnUnstated:
		'hapus delegasi akun (alamat nol) di jaringan yang tidak disebutkan',
	TupleNonceNotCurrent:
		'tuple ini ditandatangani untuk nonce {signed}, sedangkan nonce akun pada blok {block} adalah {current}: {sender|true:akun itu sendiri yang mengirim transaksi ini, jadi tuple harus memuat {need}|false:tuple harus memuat {need}}',
	SiweAccountNotSigner:
		'Pesan menyebut {account} sebagai akun yang sign-in, sedangkan permintaan meminta {signer} menandatanganinya: tanda tangannya akan milik {signer}, atas pesan yang menyebut akun lain.',
	NoCodeSoNoGrant:
		'Pada blok {block}, alamat yang dipanggil tidak punya kode, jadi panggilan ini tidak menjalankan apa pun di sana dan tidak memberi izin atau memindahkan apa pun. Jika dibaca menurut fungsi yang disebut datanya, panggilan ini akan berupa: {reading}'
} satisfies Partial<Record<MsgKey, Template>>;
