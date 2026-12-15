/**
 * Kata-kata kartu dalam Bahasa Indonesia (templat; diikat oleh `card.ts`). Baris kartu: Isi ·
 * Pihak lain · Simulasi (transaksi yang sudah dikirim: Eksekusi ulang) · Setelahnya. File milik
 * penulis lokal id (docs/locales.md).
 */
import type { CardTemplates } from './card.ts';

export const CARD_ID = {
	titleAs: {
		RunCodeAs: '{safe|true:Kode berjalan sebagai Safe|false:Kode berjalan sebagai akun itu}',
		CallAs: '{safe|true:Panggilan atas nama Safe|false:Panggilan atas nama akun itu}'
	},
	payments: '{n} pembayaran',
	total: 'total',
	gives: '{some|true:Memberikan {n} butir:|false:Memberikan:}',
	gets: 'Mendapatkan',
	moreGroups: '{tokens|true:+{n} lainnya|false:+{n} koleksi lainnya}',
	details: 'masing-masing',
	less: 'lebih sedikit',
	whose:
		'{whose|safe:{slot^} Safe|you:{@who|signer:{slot^} akun Anda|observer:{slot^} akun pengirim}|other:{slot^} {short}}',
	byEvent: 'Menurut event yang dipancarkan kontrak: ',
	agrees: 'Sama dengan “Isi” di atas',
	agreesLead:
		'Hasil {@who|signer:simulasi|observer:eksekusi ulang} sesuai dengan yang dikatakan baris pertama',
	deadlinePassed: 'waktu itu sudah lewat',
	signInNoExpiry:
		'pesan ini tidak mencantumkan waktu kedaluwarsa: tidak ada isi pesan yang mengakhiri proses masuk ini',
	otherLoses: 'Dalam eksekusi ulang, {account} kehilangan:',
	notExecuted: 'Tidak dapat ditentukan: panggilan ini tidak dijalankan (lihat langkah ②)',
	cannotSend:
		'Dalam bentuknya sekarang, node menolak transaksi ini sebelum menjalankannya: transaksi ini tidak bisa dikirim, dan tidak memakan biaya.',
	walletAmount: 'Jumlah',
	walletToken: 'Kontrak token',
	messageFrame:
		'Pesan yang akan ditandatangani, persis seperti yang ditulis permintaan (bukan kata-kata Elume):',
	hiddenChars:
		'Pesan ini berisi karakter tersembunyi atau karakter pengubah arah teks, yang ditampilkan di bawah sebagai kode escape \\u….',
	signInDomain:
		'nama situs hanyalah yang disebutkan pesan itu sendiri: Elume tidak dapat melihat situs mana yang meminta (dompet Anda dapat melihatnya)',
	failsReason: 'Gagal: alasan dari kontrak',
	argCount: '{n} argumen ›',
	// Berspasi: perubahan dibaca sebagai satu teks yang berisi nilainya.
	change: {
		add: ' menambahkan {value}',
		remove: ' menghapus {value}',
		grant: ' diberikan kepada {value}',
		revoke: ' dicabut dari {value}',
		change: {
			both: ' dari {before} menjadi {after}',
			after: ' menjadi {after}',
			before: ' tidak lagi {before}',
			none: ' berubah'
		},
		transfer: {
			both: ' berpindah dari {before} ke {after}',
			after: ' berpindah ke {after}',
			before: ' tidak lagi dimiliki {before}',
			none: ' berubah'
		}
	},
	delegate: 'Penerima delegasi',
	moreTokens: '+{n} token lainnya',
	moreMembers: '{n} lainnya',
	balanceUnread: 'saldo {token} tidak dapat dibaca',
	notObserved: 'tidak terlihat dalam eksekusi',
	observed: 'eksekusi menunjukkan {amount}',
	firstSeen: 'pertama kali terlihat {n} blok sebelumnya · transaksi pembuatannya tidak ditemukan',
	title: {
		AuthorizeTransfer: 'Otorisasi transfer',
		CancelAuthorization: 'Pembatalan otorisasi transfer',
		SignForContract: 'Tanda tangan untuk sebuah kontrak',
		ApproveSafeMessage: 'Persetujuan pesan Safe',
		AllowUnlimited: 'Pemberian izin',
		AllowUpTo: 'Pemberian izin',
		AllowAll: 'Izin atas semua',
		AllowOnce: 'Izin sekali pakai',
		AllowMany: 'Pemberian izin',
		AllowManyUnlimited: 'Pemberian izin',
		Revoke: 'Pencabutan izin',
		SendAsset: 'Pengiriman',
		SendMany: 'Pengiriman',
		ReceiveAsset: 'Penerimaan',
		Swap: 'Swap',
		Order: 'Order',
		OrderMany: 'Order',
		HandControl: 'Penyerahan kendali',
		NameDelegate: 'Penunjukan penerima delegasi',
		DelegateAccount: 'Delegasi akun',
		RunCodeAs:
			'{@who|signer:Kode berjalan sebagai akun Anda|observer:Kode berjalan sebagai akun pengirim}',
		CallAs: '{@who|signer:Panggilan atas nama Anda|observer:Panggilan atas nama pengirim}',
		CallFunction: 'Panggilan kontrak',
		CallUnknown: 'Panggilan kontrak',
		Deploy: 'Pembuatan kontrak',
		SignIn: 'Masuk ke situs',
		SignMessage: 'Tanda tangan pesan',
		SignRawHash: 'Tanda tangan hash mentah',
		Hook: 'Hook',
		Unclear: 'Belum terklasifikasi',
		DescribedCall: 'Panggilan kontrak'
	},
	unlimited: 'tanpa batas jumlah',
	labels: {
		content: 'Isi',
		party: 'Pihak lain',
		sim: '{@who|signer:Simulasi|observer:Eksekusi ulang}',
		later: 'Setelahnya'
	},
	role: {
		Spender: 'Pihak yang diberi izin',
		Operator: 'Operator',
		Recipient: 'Penerima',
		Via: 'Lewat',
		Site: 'Situs',
		contract: 'Kontrak',
		to: 'Ke'
	},
	sender: {
		signer: '{@who|signer:Penanda tangan|observer:Pengirim}',
		smartAccount: 'Akun cerdas'
	},
	noSender: {
		signer:
			'{@who|signer:Permintaan ini tidak menyebutkan penanda tangan|observer:Permintaan ini tidak menyebutkan pengirim}',
		smartAccount: 'Permintaan ini tidak menyebutkan akun cerdas'
	},
	unknownCall: 'fungsi yang tidak dikenali',
	identifying: 'Mengenali…',
	call: 'Panggil {fn}',
	batchTitle: '{n} panggilan, sesuai urutan berikut',
	callN: 'Panggilan {n}',
	you: '{@who|signer:Anda|observer:pengirim}',
	expired: 'sudah kedaluwarsa ({time})',
	neverExpires: 'tidak pernah kedaluwarsa',
	until: 'sampai {time}',
	delegationStays: [
		'Panggilan ini gagal, tetapi delegasinya tetap berlaku: sejak itu akun ini menjalankan kode kontrak delegasi',
		'',
		'Panggilan ini gagal, tetapi delegasinya tetap berlaku: sejak itu akun ini menjalankan kode di alamat delegasinya'
	],
	callPlain: 'Panggil',
	authored: 'ditulis sendiri oleh penerbit file deskriptor',
	callAccount: '{named|true:Panggilan {fn} milik akun cerdas|false:Panggilan ke akun cerdas}',
	claimMark: 'klaim sendiri',
	claimTitle: 'simbol yang dinyatakan token itu sendiri (lewat symbol()), bukan dari daftar',
	claimSay:
		'Klaim sendiri: kontrak token menyatakan simbol ini sendiri (lewat symbol()); tidak satu pun daftar yang ditanyakan mencantumkan alamat ini. Kontrak apa pun bisa menamai dirinya seperti ini.',
	implementationPoint:
		'Saat dieksekusi, {account} mengganti kontrak implementasinya menjadi {implementation}: sejak saat itu kode tersebut berjalan sebagai akun ini dan mengendalikannya, beserta semua isinya.',
	signerDelegated: [
		'{@who|signer:Akun Anda saat ini menjalankan kode kontrak delegasi|observer:Akun pengirim saat ini menjalankan kode kontrak delegasi}',
		' (delegasi EIP-7702)'
	],
	failFee:
		'{@who|signer:Jika tetap dikirim, transaksi ini gagal dan tetap memakan biaya jaringan|observer:Transaksi baru dengan panggilan ini akan gagal dan tetap memakan biaya jaringan}',
	lowBitsYou:
		'{@who|signer:Anda (20 byte terakhir angka ini adalah alamat Anda)|observer:pengirim (20 byte terakhir angka ini adalah alamat pengirim)}',
	amountPending:
		'jumlah belum dapat ditampilkan: token mana yang dimaksud bergantung pada jaringannya',
	refusedUndetermined:
		'Tidak dapat ditentukan: permintaan ini ditolak dalam eksekusi ini, dan apa yang berjalan setelah penolakan itu tidak dihitung',
	precompile:
		'{address} adalah precompile {name}: yang berjalan di sana adalah kode bawaan jaringan, dan tidak ada kode lain yang bisa dipasang di sana',
	laterNoCodeAt:
		'tidak memiliki kode di jaringan ini pada blok yang dibaca. Akun tanpa kode tetap bisa memakai izin ini jika ada yang memegang kunci pribadinya, dan kode bisa saja dipasang di sana nanti',
	unresolved: 'satuan tidak dapat ditentukan · nilai mentah {raw}',
	fieldWarning:
		'{kind|Other:catatan file deskriptor: {code}|UnknownAddress:nama alamat tidak dikenali|UnknownToken:token tidak dikenali|UnknownChain:jaringan tidak dikenali|UnknownEncoding:encoding tidak dikenali|UnknownNftCollection:koleksi NFT tidak dikenali|UnknownBlock:blok tidak dikenali|other:{raw}}',
	laterNoCode:
		'Sebuah alamat yang disebut dalam izin ini tidak memiliki kode di jaringan ini pada blok yang dibaca. Akun tanpa kode tetap bisa memakai izin ini jika ada yang memegang kunci pribadinya, dan kode bisa saja dipasang di sana nanti',
	cleaning: {
		removed: 'karakter tersembunyi atau pengubah arah teks dihapus: {chars}',
		cut: 'dipotong dari {n} karakter',
		charSep: ', ',
		sep: '; '
	}
} satisfies CardTemplates;
