/**
 * Bahasa Indonesia untuk ringkasan (mode Sederhana): setiap kalimat, keterangan, dan kondisi sebagai
 * templat (src/lib/locale/text/template.ts), dipilih dan diisi oleh `variants.ts`. Pemilih sudut
 * pandang (`{@who|signer:…|observer:…}`) menyapa orang yang akan menandatangani (“Anda”), atau
 * menceritakan transaksi yang sudah dikirim (“transaksi ini”, “pengirim”).
 *
 * Nilai di dalam slot (nama, alamat, simbol, jumlah) tidak pernah diberi imbuhan: kepemilikan
 * ditulis “{asset} milik {owner}”, “{symbol} Anda”. Bilangan tidak berubah bentuk (“{n} panggilan”).
 * Jumlah: “paling banyak” (≤), “paling sedikit” (≥); “tanpa batas jumlah” menyangkut jumlah, bukan
 * waktu; “sampai” untuk batas waktu, “sebelum” bila batas itu sendiri sudah tidak berlaku.
 */
export const BRIEF_ID = {
	w: {
		noone: 'alamat yang tidak disebutkan di baris ini (lihat langkah ①)',
		tokens: 'token',
		you: '{@who|signer:Anda|observer:pengirim}',
		yourAccount: '{@who|signer:akun Anda|observer:akun pengirim}',
		balanceAt:
			'{@who|signer:{all|true:seluruh |false:}token dari kontrak {at} {owned|true:milik {owner}|false:milik Anda}|observer:{all|true:seluruh |false:}token dari kontrak {at} {owned|true:milik {owner}|false:milik pengirim}}',
		assets: 'aset',
		thisAccount: '{safe|true:Safe itu|false:akun itu}',
		nativeNote: 'koin bawaan: koin milik jaringan permintaan ini (jaringan belum dipilih)',
		prose: '{text}',
		sep: ' · ',
		contains: 'Isinya (tidak ada yang benar-benar terjadi):',
		notHappening: 'yang hendak dilakukan permintaan ini; dalam simulasi ini, hal itu tidak terjadi',
		customError: 'custom error {name}',
		near: '{hasDiff|true:{near} ({diff})|false:{near}}',
		nearDiff:
			'{units} {wei|true:wei|false:unit dasar} {less|true:lebih sedikit|false:lebih banyak}',
		callIndex: 'panggilan {n}',
		verbatim: '{text} (kata-kata Elume sendiri)',
		owned: '{asset} milik {owner}',
		yours: '{@who|signer:{asset} milik Anda|observer:{asset} milik pengirim}',
		leg: '{amount}{hasAsset|true: {asset}|false:}',
		raw: '{digits} unit mentah{hasAsset|true: {asset}|false:}',
		unlimited: 'tanpa batas jumlah',
		safe: 'Safe {address}',
		tokenPending: 'sebuah token (namanya sedang dibaca)',
		tokenAt: 'token dari kontrak {address}',
		tokensAt: 'token dari kontrak {address}',
		describedBy:
			'menurut file deskriptor ERC-7730 yang diterbitkan {hasOwner|true:{owner}|false:penerbit yang tidak disebutkan namanya}{via|true: untuk kontrak implementasi yang dijalankan proksi ini|false:} · {attested|true:sudah disahkan|false:belum disahkan}',
		field: '{label}: {value}',
		unresolved: 'satuannya tidak dapat ditentukan (mentah: {raw})',
		undisplayed: 'argumen yang tidak ditampilkan file deskriptor: {names}',
		notEffective: 'belum berlaku sekarang',
		controlAny: 'pengaturan kendali',
		safeVersion: '{hasVersion|true:Safe {version}|false:Safe}',
		innerCall:
			'{how|delegate:DELEGATECALL ke {target}{named|true:, {name}|false:}|named:memanggil {name} di {target}|selector:memanggil {target}, dibaca dari selector sebagai {name}|other:memanggil {target}}',
		payment: '{amount} untuk {to}',
		payments: '{list}{hasMore|true:; +{more} lainnya|false:}',
		giveMany: '{asset} ×{n}',
		gives: '{list}{more|=0:|other:, +{more} kelompok lainnya}',
		proceed: '{amount} untuk {to}{hasShare|true: ({share})|false:}',
		itemsAbove: 'butir-butir di atas',
		aSource: 'sebuah penyedia kode sumber',
		explorerName: '{name} (nama dari block explorer)',
		tagged: ' {tag}',
		sentence: '{x^}'
	},
	join: {
		writes: {
			sep: ', ',
			last: '{head} dan {last}'
		},
		changes: ', ',
		split: ', ',
		subjects: ', ',
		times: '; ',
		args: ', ',
		allowances: '; ',
		names: ', ',
		payments: '; ',
		gives: ', ',
		proceeds: '; ',
		lead: '; ',
		syms: ', ',
		each: ', '
	},
	allow: {
		unlimitedCapped:
			'{@who|signer:Anda mengizinkan {whom} memindahkan {owned|true:token milik {owner}|false:token milik Anda} yang pada praktiknya tanpa batas jumlah: paling banyak {amount}.|observer:Transaksi ini mengizinkan {whom} memindahkan {owned|true:token milik {owner}|false:token milik pengirim} yang pada praktiknya tanpa batas jumlah: paling banyak {amount}.}',
		upToCapped:
			'{@who|signer:Anda mengizinkan {whom} memindahkan paling banyak {amount} {owned|true:milik {owner}|false:milik Anda}.|observer:Transaksi ini mengizinkan {whom} memindahkan paling banyak {amount} {owned|true:milik {owner}|false:milik pengirim}.}',
		unlimitedAll:
			'{@who|signer:Anda mengizinkan {whom} memindahkan {unnamed|true:{balance}|false:seluruh {asset}}, tanpa batas jumlah.|observer:Transaksi ini mengizinkan {whom} memindahkan {unnamed|true:{balance}|false:seluruh {asset}}, tanpa batas jumlah.}',
		upToAll:
			'{@who|signer:Anda mengizinkan {whom} memindahkan {unnamed|true:{balance}|false:{hasAmount|true:seluruh |false:}{asset}}.|observer:Transaksi ini mengizinkan {whom} memindahkan {unnamed|true:{balance}|false:{hasAmount|true:seluruh |false:}{asset}}.}',
		allNote: 'jumlah {amount}',
		all: '{@who|signer:Anda mengizinkan {whom} memindahkan {unnamed|true:{balance}|false:seluruh {asset}}.|observer:Transaksi ini mengizinkan {whom} memindahkan {unnamed|true:{balance}|false:seluruh {asset}}.}',
		onceAny:
			'{@who|signer:Anda mengizinkan {whom} mengambil {asset} berapa pun jumlahnya, satu kali.|observer:Transaksi ini mengizinkan {whom} mengambil {asset} berapa pun jumlahnya, satu kali.}',
		onceUpTo:
			'{@who|signer:Anda mengizinkan {whom} mengambil paling banyak {amount} {owned|true:milik {owner}|false:milik Anda}, satu kali.|observer:Transaksi ini mengizinkan {whom} mengambil paling banyak {amount} {owned|true:milik {owner}|false:milik pengirim}, satu kali.}',
		once: '{@who|signer:Anda mengizinkan {whom} mengambil {asset}, satu kali.|observer:Transaksi ini mengizinkan {whom} mengambil {asset}, satu kali.}',
		revokeNote: 'batas izin diatur menjadi {amount}',
		revoke:
			'{@who|signer:Anda mencabut izin {whom} atas {asset}.|observer:Transaksi ini mencabut izin {whom} atas {asset}.}'
	},
	run: {
		unread: 'saldo {token} tidak dapat dibaca',
		balances: 'saldo: {list}',
		changesInAll: 'total {n} perubahan',
		changesIn: 'perubahannya ada di {owner}',
		controlAny: 'mengubah kode yang dijalankan sebuah akun, atau siapa yang mengelolanya',
		grants: '{n} izin',
		grant:
			'Izin yang berlaku: {unlimited|true:{unnamed|true:{symbol} tanpa batas jumlah|false:{hasSymbol|true:{symbol}|false:token} tanpa batas jumlah}|false:{hasAmount|true:{amount}|false:{hasSymbol|true:{symbol}|false:sebuah izin}}}{hasSpender|true: untuk {spender}|false:}',
		readBack: 'izin yang dibaca ulang: {amount}',
		revocations: 'total {n} pencabutan izin',
		revoked:
			'Izin dicabut: {hasSpender|true:{spender}|false:pihak yang diberi izin} tidak lagi dapat memindahkan {hasSymbol|true:{symbol}|false:token itu}',
		nonce:
			'nonce otorisasi {n}: {used|yes:sudah terpakai (tanda tangan ini tidak dapat dipakai)|no:belum terpakai|other:apakah sudah terpakai tidak dapat ditentukan}'
	},
	order: {
		toYou: '{@who|signer:{n} untuk Anda|observer:{n} untuk pengirim}',
		toOthers: '{n} untuk alamat lain',
		pays: 'pihak yang mengeksekusinya membayar {n} butir{hasSplit|true:: {split}|false:}',
		paysSplit: 'pihak yang mengeksekusinya membayar: {split}'
	},
	limits: {
		inlineReason: 40
	},
	line: {
		SendAsset:
			'{@who|signer:{owned|true:{owner^} mengirim|false:Anda mengirim} {what} kepada {to}.|observer:{owned|true:{owner^} mengirim|false:Transaksi ini mengirim} {what} kepada {to}.}',
		ReceiveAsset:
			'{@who|signer:Anda menerima {what}{hasFrom|true: dari {from}|false:}.|observer:Pengirim menerima {what}{hasFrom|true: dari {from}|false:}.}',
		SwapOther: 'token lain',
		SwapVia: 'lewat {via}',
		Swap: '{@who|signer:Anda menukar {give} dengan {get}.|observer:Transaksi ini menukar {give} dengan {get}.}',
		Order:
			'{@who|signer:Anda membuat order: menjual {give}{hasGet|true: dengan imbalan {get}|false:}.|observer:Transaksi ini membuat order: menjual {give}{hasGet|true: dengan imbalan {get}|false:}.}',
		OrderManyItemsFrom: '{items} butir dari {kinds} koleksi',
		OrderManyItems: '{items} butir',
		OrderManyAmong: 'di antaranya {asset}',
		OrderMany:
			'{@who|signer:Anda membuat order: menjual {what} sekaligus{hasGet|true:, dengan total imbalan {get}|false:}.|observer:Transaksi ini membuat order: menjual {what} sekaligus{hasGet|true:, dengan total imbalan {get}|false:}.}',
		HandControl:
			'{@who|signer:Anda menyerahkan kendali atas {hasWhose|true:{whose}|false:akun ini} kepada {to}.|observer:Transaksi ini menyerahkan kendali atas {hasWhose|true:{whose}|false:akun ini} kepada {to}.}',
		NameDelegate:
			'{@who|signer:Anda mengizinkan {controller} bertindak atas nama {hasWhose|true:{whose}|false:Anda} di {hasScope|true:{scope}|false:sebuah kontrak}{hasAmount|true:, paling banyak {amount}|false:}.|observer:Transaksi ini mengizinkan {controller} bertindak atas nama {hasWhose|true:{whose}|false:pengirim} di {hasScope|true:{scope}|false:sebuah kontrak}{hasAmount|true:, paling banyak {amount}|false:}.}',
		DelegateAccountThis: 'akun ini',
		DelegateAccount:
			'{@who|signer:Anda menyerahkan kendali atas {whose} kepada kode di {delegate}{hasN|true: (dalam {n} otorisasi)|false:}{hasBefore|true:, menggantikan kode milik {before} yang saat ini dijalankan akun tersebut|false:}.|observer:Transaksi ini menyerahkan kendali atas {whose} kepada kode di {delegate}{hasN|true: (dalam {n} otorisasi)|false:}{hasBefore|true:, menggantikan kode milik {before} yang saat ini dijalankan akun tersebut|false:}.}',
		AuthorizeTransfer:
			'{@who|signer:Anda menandatangani otorisasi transfer{hasGive|true: untuk {give}|false:}{hasOwner|true: dari {owner}|false:} kepada {to}, sekali pakai{ends|true:, hanya berlaku sebelum {until}|false:, tidak pernah kedaluwarsa}{hasBy|true:, dan hanya dapat dijalankan oleh {by}|false:} (EIP-3009).|observer:Penanda tangan menandatangani otorisasi transfer{hasGive|true: untuk {give}|false:}{hasOwner|true: dari {owner}|false:} kepada {to}, sekali pakai{ends|true:, hanya berlaku sebelum {until}|false:, tidak pernah kedaluwarsa}{hasBy|true:, dan hanya dapat dijalankan oleh {by}|false:} (EIP-3009).}',
		CancelAuthorization:
			'{@who|signer:Anda menandatangani pembatalan otorisasi transfer yang belum terpakai (EIP-3009): setelah dibatalkan, otorisasi itu tidak dapat dipakai.|observer:Penanda tangan menandatangani pembatalan otorisasi transfer yang belum terpakai (EIP-3009): setelah dibatalkan, otorisasi itu tidak dapat dipakai.}',
		SignForContract:
			'Ini tanda tangan untuk {hasVerifier|true:{verifier}|false:sebuah kontrak}{hasType|true: (tipe: {type})|false:}; apa yang dilakukan kontrak itu dengan tanda tangan ini setelah menerimanya tidak dibaca di sini.',
		ApproveSafeMessage:
			'{named|true:Safe {safe}|false:Safe ini} akan menganggap pesan {hasType|true:{type} |false:}ini sudah ditandatangani{hasThreshold|true: (ambang batas {threshold}{hasOwners|true: dari {owners} pemilik|false:})|false:}.',
		DescribedMessageUnread:
			'{@who|signer:Anda menandatangani data terstruktur{hasType|true: {type}|false:}{hasVerifier|true: untuk {verifier}|false:}; Elume tidak dapat mengetahui siapa yang menerimanya dan apa yang dilakukannya kemudian.|observer:Penanda tangan menandatangani data terstruktur{hasType|true: {type}|false:}{hasVerifier|true: untuk {verifier}|false:}; Elume tidak dapat mengetahui siapa yang menerimanya dan apa yang dilakukannya kemudian.}',
		PrimaryTypeNote: 'tipe utama {type}',
		DescribedMessage:
			'File deskriptor membaca tanda tangan ini sebagai “{title}”{hasVerifier|true:, untuk {verifier}|false:}.',
		ValueWord: 'nilai',
		ValueToPrecompile:
			'{@who|signer:Anda mengirim {what} ke precompile {precompile}: alamat ini menjalankan kode bawaan jaringan, kontrak tidak dapat dipasang di alamat ini, dan apa yang dikirim ke sana tidak bisa diambil kembali.|observer:Transaksi ini mengirim {what} ke precompile {precompile}: alamat ini menjalankan kode bawaan jaringan, kontrak tidak dapat dipasang di alamat ini, dan apa yang dikirim ke sana tidak bisa diambil kembali.}',
		Precompile:
			'Pihak lain adalah precompile {precompile}: alamat ini menjalankan kode bawaan jaringan, kontrak tidak dapat dipasang di alamat ini, dan nilai yang dikirim ke sana tidak bisa diambil kembali.',
		RunCodeAsWithNote: '',
		RunCodeAs:
			'{@who|signer:Anda mengizinkan {hasWhose|true:{whose}|false:akun Anda} menjalankan kode di {code} sebagai dirinya sendiri{hasGive|true:, dengan {give}|false:}.|observer:Transaksi ini mengizinkan {hasWhose|true:{whose}|false:akun pengirim} menjalankan kode di {code} sebagai dirinya sendiri{hasGive|true:, dengan {give}|false:}.}',
		CallAs:
			'{@who|signer:{hasWhose|true:Anda membuat {whose} memanggil|false:Anda memanggil} {to}{hasGive|true:, dengan {give}|false:}.|observer:{hasWhose|true:Transaksi ini membuat {whose} memanggil|false:Transaksi ini memanggil} {to}{hasGive|true:, dengan {give}|false:}.}',
		CallUnknown:
			'{@who|signer:Anda memanggil {to}; Elume tidak dapat mengetahui apa yang dilakukannya.|observer:Transaksi ini memanggil {to}; Elume tidak dapat mengetahui apa yang dilakukannya.}',
		CallFunction:
			'{@who|signer:{hasFn|true:Anda memanggil {fn} di {to}.|false:Anda memanggil {to}.}|observer:{hasFn|true:Transaksi ini memanggil {fn} di {to}.|false:Transaksi ini memanggil {to}.}}',
		Deploy:
			'{@who|signer:Anda membuat kontrak baru{hasTarget|true:: {target}|false:}.|observer:Transaksi ini membuat kontrak baru{hasTarget|true:: {target}|false:}.}',
		SignInSite: 'sebuah situs',
		SignIn:
			'{@who|signer:{hasHost|true:Anda masuk ke {site}, tetapi URI pesannya berada di {host}: sesi ini milik {host}.|false:Anda masuk ke {site}.}|observer:{hasHost|true:Penanda tangan masuk ke {site}, tetapi URI pesannya berada di {host}: sesi ini milik {host}.|false:Penanda tangan masuk ke {site}.}}',
		SignMessageNote:
			'Elume tidak dapat mengetahui siapa yang menerima tanda tangan ini dan apa yang dilakukannya',
		SignMessage:
			'{@who|signer:Anda menandatangani sebuah pesan{hasVerifier|true: untuk {verifier}|false:}.|observer:Penanda tangan menandatangani sebuah pesan{hasVerifier|true: untuk {verifier}|false:}.}',
		SignRawHashNote:
			'isinya bisa saja hash sebuah transaksi atau transaksi Safe: menandatanganinya bisa berarti menyetujui transaksi tersebut',
		SignRawHash:
			'{@who|signer:Anda menandatangani hash mentah 32 byte.|observer:Penanda tangan menandatangani hash mentah 32 byte.}',
		Hook: 'Saat order ini dieksekusi, panggilan ke {target} juga dijalankan.',
		NothingMoves:
			'{@who|signer:Tidak ada yang keluar dari {hasAccount|true:{account}|false:dompet Anda}.|observer:Tidak ada yang keluar dari {hasAccount|true:{account}|false:dompet pengirim}.}',
		RevertsCall: 'panggilan {n} gagal',
		Reverts:
			'Simulasi pada kondisi blockchain saat ini menunjukkan transaksi ini gagal{short|true:: {why}|false:}.',
		Refused: 'Pada kondisi blockchain saat ini, EntryPoint menolak operasi ini.',
		SkippedAuthorization:
			'Jaringan melewati otorisasi ini{hasBy|true: yang ditandatangani {by}|false:}: otorisasi ini tidak berlaku{hasReason|true: ({reason})|false:}.',
		ExpiredNote: 'sudah kedaluwarsa {time}',
		Expired: 'Tanda tangan ini sudah kedaluwarsa dan tidak bisa dipakai lagi.',
		DomainMismatch:
			'Token ini tidak akan menerima tanda tangan ini: domain separator-nya bukan yang ditandatangani.',
		NonceUsed:
			'Nonce tanda tangan ini sudah terpakai: pada kondisi blockchain saat ini, tanda tangan ini tidak bisa dipakai lagi.',
		NotYetEffective: 'Tanda tangan ini belum berlaku{hasReason|true:: {reason}|false:}.',
		CanMoveOnlyAsNote: 'izin {amount}',
		CanMoveOnlyAs:
			'{@who|signer:{spender^} {hasRole|true:{role}|false:tidak memindahkan aset Anda atas kemauannya sendiri}.|observer:{spender^} {hasRole|true:{role}|false:tidak memindahkan aset pengirim atas kemauannya sendiri}.}',
		CanTakeAllUntilRevokedAt:
			'{spender^} dapat mengambil {balance} kapan saja{sig|true:: mencabut izin tidak membatalkan tanda tangan ini sebelum dipakai; tanda tangan ini baru tidak bisa dipakai setelah kedaluwarsa atau setelah nonce-nya terpakai|false:, sampai izinnya dicabut}.',
		CanTakeAllUntilRevoked:
			'{@who|signer:{spender^} dapat mengambil seluruh {symbol} {owned|true:milik {owner}|false:Anda} kapan saja{sig|true:: mencabut izin tidak membatalkan tanda tangan ini sebelum dipakai; tanda tangan ini baru tidak bisa dipakai setelah kedaluwarsa atau setelah nonce-nya terpakai|false:, sampai izinnya dicabut}.|observer:{spender^} dapat mengambil seluruh {symbol} {owned|true:milik {owner}|false:milik pengirim} kapan saja{sig|true:: mencabut izin tidak membatalkan tanda tangan ini sebelum dipakai; tanda tangan ini baru tidak bisa dipakai setelah kedaluwarsa atau setelah nonce-nya terpakai|false:, sampai izinnya dicabut}.}',
		CanTakeUpToUntil:
			'{@who|signer:Selama izinnya berlaku, {spender} dapat mengambil paling banyak {what} dari {owned|true:{owner}|false:Anda}.|observer:Selama izinnya berlaku, {spender} dapat mengambil paling banyak {what} dari {owned|true:{owner}|false:pengirim}.}',
		RevokedCannotMoveAt: 'Setelah izinnya dicabut, {whom} tidak lagi dapat memindahkan {balance}.',
		RevokedCannotMove:
			'{@who|signer:Setelah izinnya dicabut, {whom} tidak lagi dapat memindahkan {symbol} {owned|true:milik {owner}|false:Anda}.|observer:Setelah izinnya dicabut, {whom} tidak lagi dapat memindahkan {symbol} {owned|true:milik {owner}|false:milik pengirim}.}',
		CounterpartyUnnamed:
			'Elume tidak mengenal {subject}: Elume tidak memiliki nama untuk alamat ini.',
		NoCodeNowMany:
			'{n} alamat tidak memiliki kode kontrak pada blok ini; kode tetap bisa dipasang di sana nanti, dan Elume tidak dapat mengetahui seperti apa kodenya.',
		NoCodeNow:
			'{subject^} tidak memiliki kode kontrak pada blok ini; kode tetap bisa dipasang di sana nanti, dan Elume tidak dapat mengetahui seperti apa kodenya.',
		FirstSeenAt: 'pertama kali terlihat {time}',
		BlockReadAt: 'blok ini: {time}',
		NewUnlistedSeen:
			'Pihak lain, {subject}, tidak ada di daftar mana pun; pertama kali terlihat {blocks} blok{hasAbout|true: (sekitar {about})|false:} sebelum blok ini, dan transaksi pembuatannya tidak ditemukan.',
		NewUnlisted:
			'Pihak lain, {subject}, dibuat {age|unknown:tidak lama sebelum blok ini|zero:kurang dari sehari sebelum blok ini|other:{days} hari sebelum blok ini} dan tidak ada di daftar mana pun.',
		DelegatedAccountOther: 'alamat lain',
		DelegatedAccount: '{subject^} adalah akun yang mendelegasikan kodenya kepada {to}.'
	},
	role: {
		'Amount.Give': 'memberikan {v}',
		'Amount.Get': 'mendapatkan {v}',
		'Amount.Permitted': 'izin {v}',
		'Amount.Min': 'paling sedikit {v} (dari argumen kontrak untuk jumlah minimum yang diterima)',
		'Amount.Max': 'dibayar paling banyak {v}',
		'Amount.Quoted': 'kuotasi {v}',
		'Amount.Total': 'total {v}',
		'Asset.Give': 'memberikan {v}',
		'Asset.Get': 'mendapatkan {v}',
		'Asset.Permitted': 'terkait {v}',
		'Party.Spender': 'pihak yang diberi izin {v}',
		'Party.Recipient': 'penerima {v}',
		'Party.Sender': 'pengirim {v}',
		'Party.Operator': 'operator {v}',
		'Party.Delegate': 'penerima delegasi {v}',
		'Party.Controller': 'penerima kendali {v}',
		'Party.Target': 'memanggil {v}',
		'Party.Via': 'lewat {v}',
		'Party.Verifier': 'diperiksa oleh {v}',
		'Party.Site': 'situs {v}',
		'Party.Scope': 'di {v}',
		'Party.Subject': 'tentang {v}',
		'Party.PreviousDelegate': 'menggantikan penerima delegasi saat ini, {v}',
		'Account.Owner': 'akun: {v}',
		'Account.Signer': 'penanda tangan {v}',
		'Time.Expires': 'kedaluwarsa {v}',
		'Time.UsableUntil': 'tanda tangan dapat dipakai sampai {v}',
		'Time.ReadAt': 'dibaca pada {v}',
		'Time.FirstSeen': 'pertama kali terlihat {v}',
		'Time.BlockRead': 'blok ini: {v}',
		'Count.Members': '{v} anggota',
		'Count.Items': '{v} butir',
		'Count.Collections': '{v} koleksi',
		'Text.Reason': 'alasan: {v}',
		'Text.Title': '{v}',
		'Text.DelegatedTo': 'didelegasikan kepada {v}',
		'Text.EventAmount': 'event mencatat {v}',
		'Count.CallIndex': 'panggilan {v}',
		Revert: '{v}',
		Skip: '{v}',
		NotYet: '{v}',
		Note: '{v}',
		Args: 'argumen: {v}',
		NotRun: 'tidak disimulasikan: {v}',
		Source: '{v}',
		Declared: '{v}',
		Inferred: '{v}',
		'Count.Args': '{v} argumen',
		'Count.Changes': '{v} perubahan',
		'Count.CodeRead': 'kode dibaca untuk {v} kontrak',
		'Count.Calls': '{v} panggilan',
		'Count.Statements': '{v} pernyataan',
		'Count.Descriptors': '{v} file deskriptor ERC-7730',
		'Count.Generic': '{v} batasan yang berlaku untuk setiap eksekusi',
		'Count.Others': '{v} tindakan lain, di langkah-langkah di bawah',
		Proceeds: 'hasil: {v}',
		'Text.Function': 'fungsi {v}',
		'Text.Change': 'perubahan {v}',
		'Text.Selector': 'selector {v}',
		Abi: '{v}',
		'Count.TokenClaims': '{v} keterangan token tentang dirinya sendiri',
		'Count.Consideration': '{v} butir yang diminta dibayar',
		'Count.ConsiderationToOfferer':
			'{@who|signer:{v} di antaranya untuk Anda|observer:{v} di antaranya untuk pengirim}',
		'Count.ConsiderationToOthers': '{v} di antaranya untuk pihak lain',
		'Count.FirstSeenBlocks':
			'pertama kali terlihat {v} blok sebelumnya; transaksi pembuatannya tidak ditemukan',
		'Text.PrimaryType': 'tipe utama {v}',
		InnerCall: 'transaksi Safe: {v}',
		SafeVersion: '{v}',
		Balance: 'perubahan saldo: {v}',
		BalanceUnread: 'saldo {v} tidak dapat dibaca',
		'Count.AgeDays': 'dibuat {v} hari sebelum blok ini',
		Payments: 'pembayaran: {v}',
		Gives: 'memberikan {v}',
		Control: 'kendali atas {v}',
		ControlWrite: '{v}',
		Allowances: 'masing-masing: {v}',
		Described: 'menurut file deskriptor: {v}',
		Fields: '{v}',
		Undisplayed: '{v}',
		Compared: '{v}',
		Outcome: '{v}',
		NoCode: '{v} tidak memiliki kode pada blok ini',
		CurrentNonce: 'Safe berada pada nonce {v}',
		AuthorizationNonce: 'nonce otorisasi {v}',
		'Party.Caller': 'hanya {v} yang dapat mengirimkannya',
		'Time.UsableFrom': 'dapat dipakai mulai {v}',
		'Count.Contracts': '{v} kontrak',
		Precompile: 'precompile {v}',
		'Text.UriHost': 'URI-nya berada di {v}',
		'Count.Threshold': '{v} tanda tangan diperlukan',
		'Count.Owners': '{v} pemilik',
		'Count.Specific':
			'{v|=0:tidak ada hal tak diketahui yang khusus untuk permintaan ini|other:{v} hal tak diketahui yang khusus untuk permintaan ini}',
		'Count.Cited':
			'{v|=0:tidak satu pun disebut di ringkasan|other:{v} di antaranya disebut di ringkasan}'
	},
	notRun: {
		NoNetwork: 'jaringan belum dipilih',
		Pending: 'masih berjalan',
		Failed: 'simulasi tidak dapat dilakukan (sebagian pembacaan gagal atau pemeriksaan terhenti)',
		NotRunnable: 'ini bukan panggilan yang bisa dijalankan',
		Inconclusive: 'hasilnya tidak dapat dipastikan'
	},
	namedBy: {
		ElumeTable: 'fungsi dan argumen dibaca dengan tabel Elume',
		SignatureDatabase: 'nama fungsi ditebak dari basis data signature publik',
		ChannelAbi: 'fungsi dan argumen dibaca dengan ABI yang disediakan sebuah penyedia kode sumber',
		ReproducedAbi: 'fungsi dan argumen dibaca dengan kode sumber yang dihasilkan ulang di sini',
		ListedCode: 'fungsi dan argumen dibaca dengan kontrak yang terdaftar di Elume'
	},
	validation: {
		InsufficientFunds: 'pengirim tidak dapat membayarnya',
		Nonce: 'nonce-nya tidak cocok',
		GasLimit: 'batas gasnya terlalu rendah',
		Other: 'jaringan menolaknya sebelum dijalankan'
	},
	skip: {
		BadSignature: 'tidak ada kunci yang dapat dipulihkan dari tanda tangannya',
		WrongNonce: 'nonce-nya tidak cocok',
		WrongChain: 'jaringannya tidak cocok',
		NonceOrCode: 'nonce-nya tidak cocok, atau akun penanda tangan sudah memiliki kode lain',
		NotDetermined: 'alasannya tidak dapat ditentukan',
		Other: 'lihat mode Pro untuk alasannya'
	},
	notYet: {
		NoApprovalToPermit2:
			'{@who|signer:Anda belum memberi izin kepada Permit2 untuk token ini|observer:pengirim belum memberi izin kepada Permit2 untuk token ini}',
		NoApprovalToConduit:
			'Seaport (atau conduit-nya) belum diberi izin untuk memindahkan butir yang diberikan order ini',
		NotOwner: 'penanda tangan tidak memiliki butir-butir ini',
		EarlierNonce: 'masih ada tanda tangan dengan nonce lebih awal yang belum terpakai'
	},
	outcome: {
		NonceUsed: 'nonce-nya sudah terpakai',
		Expired: 'tanda tangan ini sudah kedaluwarsa',
		Skipped: 'otorisasi ini dilewati',
		DomainMismatch: 'domain separator-nya bukan yang ditandatangani',
		NotYetEffective: 'belum berlaku',
		Refused: 'EntryPoint menolaknya',
		Reverts: 'gagal'
	},
	control: {
		Implementation: 'kode yang dijalankannya',
		Owner: 'kepemilikannya',
		Owners: 'para pemiliknya',
		Threshold: 'ambang batas tanda tangannya',
		Module: 'modul-modulnya',
		Guard: 'guard-nya',
		FallbackHandler: 'fallback handler-nya',
		Delegate: 'hak penerima delegasi',
		Admin: 'hak admin-nya',
		Role: 'sebuah peran',
		Assets: 'asetnya',
		Settings: 'pengaturannya'
	},
	controlSlot: {
		SafeImplementation: 'implementasi',
		Eip1967Implementation: 'implementasi',
		Eip1967Admin: 'admin',
		Eip1967Beacon: 'beacon'
	},
	controlEvent: {
		OwnershipTransferred: 'kepemilikan',
		OwnershipTransferStarted: 'calon pemilik',
		AdminChanged: 'admin',
		Upgraded: 'implementasi',
		BeaconUpgraded: 'beacon',
		RoleGranted: 'peran',
		RoleRevoked: 'peran',
		AddedOwner: 'pemilik',
		RemovedOwner: 'pemilik',
		ChangedThreshold: 'ambang batas',
		ChangedMasterCopy: 'implementasi',
		EnabledModule: 'modul',
		DisabledModule: 'modul',
		ChangedGuard: 'guard',
		ChangedFallbackHandler: 'fallback handler'
	},
	condition: {
		InThisSimulation: 'dalam simulasi ini',
		NotOnThisState: 'tidak terjadi pada kondisi blockchain saat ini',
		IfUnitIsReceivedToken:
			'jumlah minimum dibaca dalam satuan token yang diterima: ini hanya benar jika argumen kontrak memang dalam satuan itu',
		AssetsBelongTo:
			'{@who|signer:aset ini milik {hasAccount|true:{account}|false:akun lain}, bukan milik Anda|observer:aset ini milik {hasAccount|true:{account}|false:akun lain}, bukan milik pengirim}',
		OnlyOnceExecuted:
			'menandatangani saja tidak mengubah apa pun; perubahan baru terjadi setelah {hasKind|true:{kind}|false:akun} tersebut mengeksekusinya',
		AsOfBlock: 'pada blok {block}',
		NoCodeAtThisBlock: 'kode tetap bisa dipasang di sana nanti',
		RawUnits: 'unit mentah: desimal token belum diterapkan',
		PerElumeList: 'nama dan desimal dari daftar token Elume; token itu sendiri belum dibaca',
		OnlyWithZoneApproval:
			'hanya pembuat order, atau pihak yang disetujui {hasZone|true:{zone}|false:zone tersebut}, yang dapat mengeksekusinya',
		NotStatedWhetherSent:
			'objek yang ditempel tidak menyebutkan apakah transaksi ini dikirim atau hanya ditandatangani',
		UsableUntil:
			'{never|true:tanda tangan ini tidak pernah kedaluwarsa|false:tanda tangan dapat dipakai sampai {time}}',
		AmountsDiffer: 'jumlah yang keluar sedikit berbeda dari jumlah yang diminta',
		OnlyIfItBecomesEffective:
			'hanya setelah tanda tangan ini berlaku{hasReason|true: (saat ini: {reason})|false:}',
		AcceptsAnyAmount: 'batas minimum hasilnya nol: berapa pun jumlah yang kembali tetap diterima',
		FeesAside: 'tidak termasuk biaya',
		PerChannelAbi:
			'dibaca dengan ABI yang disediakan {hasChannel|true:{channel}|false:sebuah penyedia kode sumber}',
		PerChainDirectory: 'nama jaringan dan koinnya berasal dari keterangan direktori jaringan',
		DelegationStays:
			'panggilan ini gagal, tetapi delegasinya tetap berlaku: sejak itu akun ini menjalankan kode milik {hasDelegate|true:{delegate}|false:penerima delegasi}',
		AlreadyExpired:
			'izin ini sudah kedaluwarsa{hasAt|true: ({at})|false:}: izin ini tidak dapat dipakai',
		AmountIsWholeBalance:
			'{@who|signer:ini seluruh saldo {you|true:Anda|false:pembayar} saat itu{hasBlock|true: (blok {block})|false:}|observer:ini seluruh saldo {you|true:pengirim|false:pembayar} saat itu{hasBlock|true: (blok {block})|false:}}',
		PerTokenEvent:
			'menurut event milik token{hasToken|true: {token}|false:} itu sendiri, bukan hasil pembacaan kondisinya',
		SignInNoExpiration:
			'pesan tidak menyebut waktu kedaluwarsa: pesan itu tidak menyebut kapan sesi ini berakhir',
		SignInDomainNotChecked:
			'situs yang disebut pesan hanyalah klaim pesan itu sendiri: hanya dompet yang melihat situs mana yang sebenarnya meminta',
		SignInAccountNotSigner:
			'{@who|signer:pesan menyebut {account} sebagai akun yang masuk, bukan Anda|observer:pesan menyebut {account} sebagai akun yang masuk, bukan pengirim}'
	},
	note: {
		Permit2MovesOnlyWhatOwnersGrant:
			'{@who|signer:Permit2 adalah kontrak izin yang dipakai bersama oleh banyak aplikasi: kontrak ini memindahkan {asset} Anda untuk sebuah aplikasi hanya dalam batas izin atau permit bertanda tangan yang Anda berikan kepada aplikasi itu, termasuk yang Anda berikan sebelumnya.|observer:Permit2 adalah kontrak izin yang dipakai bersama oleh banyak aplikasi: kontrak ini memindahkan {asset} milik pengirim untuk sebuah aplikasi hanya dalam batas izin atau permit bertanda tangan yang diberikan pengirim kepada aplikasi itu, termasuk yang diberikan sebelumnya.}',
		UniversalRouterPaysFromCaller:
			'{@who|signer:Universal Router adalah router perdagangan milik Uniswap: router ini hanya dapat memakai token Anda di dalam transaksi perdagangan yang Anda kirim, dan hanya sebanyak yang diminta perdagangan itu.|observer:Universal Router adalah router perdagangan milik Uniswap: router ini hanya dapat memakai token milik pengirim di dalam transaksi perdagangan yang dikirim pengirim, dan hanya sebanyak yang diminta perdagangan itu.}',
		MultiSendCallOnlyCallsOnly:
			'MultiSendCallOnly adalah alat kumpulan panggilan milik Safe: alat ini hanya menjalankan panggilan-panggilan ini secara berurutan, dan tidak menjalankan kode lain sebagai Safe.',
		CowRelayerOnlyForSettlement:
			'{@who|signer:Ini vault relayer milik CoW Protocol: kontrak ini memindahkan {asset} Anda hanya saat CoW menyelesaikan (settle) order yang Anda tanda tangani.|observer:Ini vault relayer milik CoW Protocol: kontrak ini memindahkan {asset} milik pengirim hanya saat CoW menyelesaikan (settle) order yang ditandatangani pengirim.}'
	},
	noteShort: {
		Permit2MovesOnlyWhatOwnersGrant:
			'{@who|signer:tidak mengambil {asset} Anda dengan sendirinya: kontrak ini memindahkannya hanya untuk aplikasi yang juga Anda beri izin di dalam Permit2 (izin atau permit bertanda tangan), sebatas yang Anda izinkan di sana|observer:tidak mengambil {asset} milik pengirim dengan sendirinya: kontrak ini memindahkannya hanya untuk aplikasi yang juga diberi izin oleh pengirim di dalam Permit2 (izin atau permit bertanda tangan), sebatas yang diizinkan pengirim di sana}',
		UniversalRouterPaysFromCaller:
			'{@who|signer:hanya dapat memakai token Anda di dalam perdagangan yang Anda kirim, dan hanya sebanyak yang diminta perdagangan itu|observer:hanya dapat memakai token milik pengirim di dalam perdagangan yang dikirim pengirim, dan hanya sebanyak yang diminta perdagangan itu}',
		MultiSendCallOnlyCallsOnly:
			'hanya menjalankan panggilan-panggilan ini secara berurutan, dan tidak menjalankan kode lain sebagai Safe',
		CowRelayerOnlyForSettlement:
			'{@who|signer:memindahkan {asset} Anda hanya saat CoW menyelesaikan order yang Anda tanda tangani|observer:memindahkan {asset} milik pengirim hanya saat CoW menyelesaikan order yang ditandatangani pengirim}'
	},
	revertKind: {
		ErrorString: 'alasan dari kontrak: {t}',
		CustomError: 'kontrak gagal (revert) dengan custom error {t}',
		Panic: 'kontrak mengalami panic ({t})',
		Halt: 'eksekusi berhenti ({t})',
		NoData: 'kontrak gagal (revert) tanpa alasan',
		Validation: '{t}',
		Other: '{t}'
	},
	codeRead: {
		Verified: 'kode diperiksa: sama dengan yang dipublikasikan protokol ini',
		Rpc: 'kode dibaca dari blockchain',
		Claim: 'kode menurut keterangan pihak ketiga'
	},
	known: {
		matches: 'Pihak lain adalah {name} · kodenya sama dengan yang dipublikasikan',
		differs:
			'Elume mencatat alamat ini sebagai {name}, tetapi kode yang dibaca di sini berbeda dari yang tercatat.',
		notRead: 'Pihak lain adalah {name} menurut daftar Elume · kodenya tidak diperiksa kali ini',
		noHash:
			'Pihak lain adalah {name} menurut daftar Elume · tidak ada kode yang tercatat untuk dibandingkan',
		source:
			'Pihak lain menyebut dirinya {name} · nama dari kode sumbernya ({reproduced|true:dihasilkan ulang di sini|false:menurut Sourcify})',
		onList:
			'Pihak lain adalah {name} · dinamai oleh {lists|=0:sebuah daftar|=1:daftar {names}|other:daftar {names}}, menurut klaim {hasPubs|true:{pubs}|false:penerbitnya}'
	},
	tag: {
		Listed: '{matches|true:[protokol terdaftar]|false:[terdaftar, kodenya berbeda]}',
		NamedBySource: '[nama dari kode sumbernya]',
		OnList: '[dinamai oleh sebuah daftar]',
		Unnamed: '[tidak dikenal Elume]'
	},
	tagNote: {
		Listed:
			'{matches|true:pihak lain: protokol yang terdaftar di Elume|false:pihak lain: terdaftar, tetapi kodenya berbeda}',
		NamedBySource: 'pihak lain: nama dari kode sumbernya',
		OnList:
			'pihak lain: dinamai oleh {hasLists|true:{lists}|false:sebuah daftar} (klaim penerbitnya)',
		Unnamed: 'pihak lain: alamat yang tidak dikenal Elume'
	},
	namedByChannel: 'fungsi dan argumen dibaca dengan ABI yang disediakan {channel}',
	source:
		'{standing|Reproduced:kode sumber dari {channel}, dihasilkan ulang di sini|ChannelSays:kode sumber dari {channel}|NotFound:kode sumber tidak ditemukan|other:kode sumber tidak diperiksa}',
	allowance: {
		token: '{unnamed|true:token dari kontrak {at}|false:{symbol}}',
		expired: 'sudah kedaluwarsa ({time})',
		never: 'tidak pernah kedaluwarsa',
		until: 'sampai {time}'
	},
	compared: {
		same: 'Tafsiran: eksekusi ini menghasilkan {received}; jika {argument} dalam satuan token itu, permintaan ini meminta paling sedikit {least}{scaled|true: (nilai {rawLeast} pada {argument} adalah angka yang sama, dalam unit mentah token)|false:}{hasShort|true:, sehingga kurang {short}|false:}',
		other:
			'eksekusi ini menerima {received}: {hasShort|true:kurang {short} dari jumlah minimum {least}|false:kurang dari jumlah minimum {least}} yang ditetapkan permintaan ini{scaled|true: (nilai {rawLeast} pada {argument} adalah angka yang sama, dalam unit mentah token)|false:}'
	},
	controlWrite: {
		lead: '{byEvent|true:menurut event yang dipancarkan kontrak: |false:}',
		of: '{@who|signer:{slot} {yours|true:akun Anda|false:{account}}|observer:{slot} {yours|true:akun pengirim|false:{account}}}',
		add: '{lead}{hasV|true:{account} menambahkan {v} ke daftar {slot}|false:{of} bertambah satu}',
		remove:
			'{lead}{hasV|true:{account} menghapus {v} dari daftar {slot}|false:{of} berkurang satu}',
		transfer:
			'{lead}{of} {state|both:berpindah dari {before} ke {after}|after:berpindah ke {after}|before:tidak lagi dimiliki {before}|other:dialihkan}',
		grant: '{lead}{account} memberikan {role}{hasV|true: kepada {v}|false:}',
		revoke: '{lead}{account} mencabut {role}{hasV|true: dari {v}|false:}',
		change:
			'{lead}{of} {state|both:berubah dari {before} menjadi {after}|after:menjadi {after}|before:tidak lagi {before}|other:berubah}',
		role: '{hasRole|true:peran {role}|false:sebuah peran}'
	},
	declaration: {
		descriptorRegistry:
			'{attested|true:file deskriptor ERC-7730 yang sudah disahkan menjelaskan panggilan ini|false:file deskriptor ERC-7730 dari registri (belum disahkan) menjelaskan panggilan ini}',
		descriptorTemplate: 'templat ERC-20 membaca panggilan ini dari selector-nya',
		descriptorListedToken:
			'sebuah daftar token menyebut nama tokennya, dan templat ERC-20 membaca panggilannya',
		descriptorNone: 'tidak ada file deskriptor ERC-7730 yang terdaftar untuknya',
		descriptorNotRead: 'tidak ada file deskriptor ERC-7730 yang dibaca',
		descriptor: 'sebuah file deskriptor ERC-7730',
		sourceReproduced: 'kode sumbernya, dari {channel}, dihasilkan ulang di sini',
		sourceChannel: '{channel} menyediakan kode sumbernya',
		sourceNotFound: 'tidak ada kode sumber yang dipublikasikan untuknya',
		sourceNotChecked: 'kode sumbernya tidak diperiksa',
		source: 'kode sumbernya',
		name: {
			ContractName: 'kode sumbernya menamainya {name}',
			SelfDeclared: 'kontrak ini menyebut dirinya {name}',
			Ens: 'nama ENS-nya {name}',
			KnownProtocol: 'namanya {name}',
			ExplorerName: 'sebuah block explorer menamainya {name} (klaim explorer itu, tidak diperiksa)'
		},
		nameOther: 'namanya {name}',
		listsBlocked:
			'{n|=1:daftar {names} (daftar blokir) mencantumkannya|other:daftar {names} (daftar blokir) mencantumkannya}',
		listsOn: '{n|=1:daftar {names} mencantumkannya|other:daftar {names} mencantumkannya}',
		coverage: {
			OnNoList: 'tidak ada daftar yang mencantumkannya',
			NotOnLoadedLists: 'daftar yang berhasil dimuat tidak mencantumkannya',
			NoListEnabled: 'tidak ada daftar yang diaktifkan',
			Listed: 'sebuah daftar mencantumkannya'
		},
		coverageOther: 'sebuah daftar mencantumkannya',
		tokensNameThemselves:
			'{n|=1:nama satu token hanya berasal dari token itu sendiri|other:nama {n} token hanya berasal dari token itu sendiri}',
		explorerProfiles:
			'{n|=1:sebuah block explorer membuat profil satu alamat|other:sebuah block explorer membuat profil {n} alamat}',
		claims: '{n|=1:satu klaim dari pihak ketiga|other:{n} klaim dari pihak ketiga}',
		other: 'pihak ketiga menyatakan sesuatu tentangnya',
		namedReproduced:
			'kode sumbernya, dari {channel} dan dihasilkan ulang di sini, menamainya {name}',
		namedChannel: '{channel} menyediakan kode sumbernya, yang menamainya {name}',
		namedOther: '{clause}; kode sumbernya menamainya {name}'
	},
	inference: {
		which: '{hasCall|true:panggilan {call}|false:panggilan ini}',
		callNamed: {
			ElumeTable: '{which} dibaca sebagai {name}, dengan tabel fungsi Elume',
			SignatureDatabase:
				'{which} dianggap sebagai {name}, tebakan dari basis data signature publik',
			ChannelAbi: '{which} dibaca sebagai {name}, dengan ABI yang disediakan {channel}',
			ReproducedAbi:
				'{which} dibaca sebagai {name}, dengan kode sumber yang dihasilkan ulang di sini',
			ListedCode: '{which} dibaca sebagai {name}, dengan ABI kontrak yang terdaftar di Elume'
		},
		callNamedOther: '{which} dibaca sebagai {name}',
		aChannel: 'sebuah penyedia kode sumber',
		selectorUnderDelegatecall:
			'selector-nya sama dengan milik {signature}; kode yang benar-benar dijalankan adalah kode di alamat tujuan',
		readFromSelector: 'apa yang dilakukan panggilan ini dibaca dari selector 4 byte-nya',
		requestKind: 'jenis permintaan dibaca dari field-nya',
		runReading: 'event dan perubahan selama eksekusi dibaca dengan aturan praktis',
		other: '{n} tafsiran lainnya',
		own: 'tafsiran Elume sendiri atas permintaan ini'
	},
	head: {
		CallsFunction: '{hasFn|true:Memanggil {fn}{hasTo|true: di {to}|false:}|false:Memanggil {to}}',
		CallsUnnamed:
			'Memanggil fungsi tanpa nama{hasSel|true: {sel}|false:}{hasTo|true: di {to}|false:}',
		SendsValue: 'Mengirim koin bawaan kepada {to}',
		SignsTypedDataInner: '{what} · {inner}',
		SignsTypedData:
			'{@who|signer:Anda menandatangani data terstruktur{hasType|true: {type}|false:}{hasVerifier|true: untuk {verifier}|false:}{hasInner|true:; transaksi Safe: {inner}|false:}|observer:Penanda tangan menandatangani data terstruktur{hasType|true: {type}|false:}{hasVerifier|true: untuk {verifier}|false:}{hasInner|true:; transaksi Safe: {inner}|false:}}',
		SignsMessage:
			'{@who|signer:Anda menandatangani sebuah pesan|observer:Penanda tangan menandatangani sebuah pesan}',
		SignsRawHash:
			'{@who|signer:Anda menandatangani hash mentah 32 byte|observer:Penanda tangan menandatangani hash mentah 32 byte}',
		FactsOnly: 'Yang dinyatakan permintaan, sebagaimana dibaca atau dihitung',
		RunReverts: 'Gagal{hasWhy|true:: {why}|false:}',
		RunSucceedsPays: 'membayar {n} pihak lain',
		RunSucceedsNone:
			'{power|true:Transaksi ini sendiri tidak memindahkan aset; apa yang diizinkannya kemudian ada di bagian “Setelahnya” pada kartu|false:{@who|signer:Berhasil; saldo {other|true:milik {owner}|false:Anda} tidak berubah|observer:Berhasil; saldo {other|true:milik {owner}|false:pengirim} tidak berubah}}',
		RunSucceedsOther: 'Berhasil; {owner}: {list}',
		RunSucceedsList: 'Berhasil: {list}',
		RunNotRun:
			'{stopped|true:Berhenti di tengah jalan|false:Tidak dijalankan}{hasWhy|true:: {why}|false:}',
		NoRunForSignature: 'Tanda tangan tidak disimulasikan',
		NotEffectiveNow: '{full|true:Belum berlaku sekarang: {why}|false:{x^}}',
		DeclaredDefault: 'pihak ketiga menyatakan sesuatu tentangnya',
		NothingDeclared: 'Tidak ada pihak ketiga yang menyatakan apa pun tentangnya',
		NothingInferred: 'Elume tidak menafsirkan apa pun di sini',
		SpecificNote: '{n} hal yang khusus untuk permintaan ini',
		GenericNote: '{n} batasan yang berlaku untuk setiap eksekusi',
		SpecificUnknowns: 'Sebagian dari yang dilakukan permintaan ini tidak dapat ditentukan',
		NothingSpecific: 'Tidak ada hal tak diketahui yang khusus untuk permintaan ini',
		NothingUnknown: 'Tidak ada yang tidak diketahui'
	},
	overview: {
		each: 'masing-masing: {list}',
		manyMore: '{first}, dan {more} lainnya',
		manyOf:
			'{@who|signer:{at|true:saldo {list} {owned|true:milik {owner}|false:milik Anda}|false:{hasList|true:{list}|false:token} {owned|true:milik {owner}|false:milik Anda}}|observer:{at|true:saldo {list} {owned|true:milik {owner}|false:milik pengirim}|false:{hasList|true:{list}|false:token} {owned|true:milik {owner}|false:milik pengirim}}}',
		many: '{@who|signer:{unlimited|true:Anda mengizinkan {whom} memindahkan seluruh {of}, tanpa batas jumlah.|false:Anda mengizinkan {whom} memindahkan {of}.}|observer:{unlimited|true:Transaksi ini mengizinkan {whom} memindahkan seluruh {of}, tanpa batas jumlah.|false:Transaksi ini mengizinkan {whom} memindahkan {of}.}}',
		changesInAll: 'total {n} perubahan',
		SendManyPays: '{pays}',
		SendManyEach: 'masing-masing: {list}',
		SendMany:
			'{@who|signer:Anda mengirim {hasTotal|true:{total}|false:{asset}}{hasN|true: dalam {n} pembayaran|false:}{hasTo|true: kepada {to}|false:}.|observer:Transaksi ini mengirim {hasTotal|true:{total}|false:{asset}}{hasN|true: dalam {n} pembayaran|false:}{hasTo|true: kepada {to}|false:}.}',
		HandControl:
			'{@who|signer:{by|none:Anda menyerahkan|yours:Dari {whose}, Anda menyerahkan|other:Anda membuat {whose} menyerahkan} {target} kepada {to}{hasControl|true:: {control}|false:}.|observer:{by|none:Transaksi ini menyerahkan|yours:Dari {whose}, pengirim menyerahkan|other:Transaksi ini membuat {whose} menyerahkan} {target} kepada {to}{hasControl|true:: {control}|false:}.}',
		RunEmitsApproval:
			'{@who|signer:Dalam eksekusi ini, event milik token{hasSymbol|true: {symbol}|false:}{hasTarget|true: ({target})|false:} sendiri mencatat izin {size|unlimited:tanpa batas jumlah |amount:sebesar {amount} |other:}dari Anda kepada {spender}.|observer:Dalam eksekusi ini, event milik token{hasSymbol|true: {symbol}|false:}{hasTarget|true: ({target})|false:} sendiri mencatat izin {size|unlimited:tanpa batas jumlah |amount:sebesar {amount} |other:}dari pengirim kepada {spender}.}',
		Unclear: 'Tidak ada apa pun dalam permintaan ini yang menyatakan apa yang dilakukannya.',
		Batch: '{hasN|true:{n} panggilan|false:Beberapa panggilan}, sesuai urutan berikut:',
		DescribedCall:
			'File deskriptor membacanya sebagai “{title}”{hasFn|true: ({fn})|false:}{hasTo|true:, sebuah panggilan ke {to}|false:}.',
		RunSucceeds:
			'{@who|signer:{state|count:Dompet Anda: {n} perubahan|list:Dompet Anda: {list}|power:Transaksi ini sendiri tidak memindahkan aset; apa yang diizinkannya kemudian ada di bagian “Setelahnya”|other:Berhasil; saldo Anda tidak berubah}|observer:{state|count:Dompet pengirim: {n} perubahan|list:Dompet pengirim: {list}|power:Transaksi ini sendiri tidak memindahkan aset; apa yang diizinkannya kemudian ada di bagian “Setelahnya”|other:Berhasil; saldo pengirim tidak berubah}}',
		WhenExecuted:
			'{state|count:Setelah dieksekusi: {n} perubahan|list:Setelah dieksekusi: {list}|power:Setelah dieksekusi, transaksi ini sendiri tidak memindahkan aset; apa yang diizinkannya kemudian ada di bagian “Setelahnya”.|other:Setelah dieksekusi, tidak ada perubahan saldo yang terbaca.}',
		Reverts: '{hasWhy|true:Gagal: {why}|false:Gagal: kontrak menghentikan eksekusinya (revert)}',
		OffChainSignature:
			'{@who|signer:{hasSpender|true:Saat Anda menandatangani, tanda tangan tidak dijalankan dan tidak dikirim ke blockchain; {spender} dapat memakainya nanti (lihat “Setelahnya”).|false:Saat Anda menandatangani, tanda tangan tidak dijalankan dan tidak dikirim ke blockchain.}|observer:{hasSpender|true:Saat ditandatangani, tanda tangan tidak dijalankan dan tidak dikirim ke blockchain; {spender} dapat memakainya nanti (lihat “Setelahnya”).|false:Saat ditandatangani, tanda tangan tidak dijalankan dan tidak dikirim ke blockchain.}}',
		Sentence: '{x^}.',
		NotSimulated:
			'{state|Pending:Sedang menyimulasikan…|Inconclusive:Eksekusi berhenti di tengah jalan: {why}|other:Tidak disimulasikan: {why}}',
		MaySpendAllAbove:
			'{@who|signer:{spender^} dapat mengambil seluruh saldo {owned|true:milik {owner}|false:milik Anda} untuk {above} token di atas kapan saja{sig|true:: mencabut izin tidak membatalkan tanda tangan ini sebelum dipakai; tanda tangan ini baru tidak bisa dipakai setelah kedaluwarsa atau setelah nonce-nya terpakai|false:, sampai izinnya dicabut}.|observer:{spender^} dapat mengambil seluruh saldo {owned|true:milik {owner}|false:milik pengirim} untuk {above} token di atas kapan saja{sig|true:: mencabut izin tidak membatalkan tanda tangan ini sebelum dipakai; tanda tangan ini baru tidak bisa dipakai setelah kedaluwarsa atau setelah nonce-nya terpakai|false:, sampai izinnya dicabut}.}',
		MaySpendAllMore: '{first} dan lainnya (total {total} token)',
		MaySpendAllUntilRevoked:
			'{@who|signer:{spender^} dapat mengambil seluruh {at|true:saldo {list}|false:{list}} {owned|true:milik {owner}|false:milik Anda} kapan saja{sig|true:: mencabut izin tidak membatalkan tanda tangan ini sebelum dipakai; tanda tangan ini baru tidak bisa dipakai setelah kedaluwarsa atau setelah nonce-nya terpakai|false:, sampai izinnya dicabut}.|observer:{spender^} dapat mengambil seluruh {at|true:saldo {list}|false:{list}} {owned|true:milik {owner}|false:milik pengirim} kapan saja{sig|true:: mencabut izin tidak membatalkan tanda tangan ini sebelum dipakai; tanda tangan ini baru tidak bisa dipakai setelah kedaluwarsa atau setelah nonce-nya terpakai|false:, sampai izinnya dicabut}.}',
		MaySpendUpToAbove:
			'{@who|signer:{spender^} dapat mengambil dari {owned|true:{owner}|false:Anda}, untuk setiap token di atas ({above} token), paling banyak sebesar izinnya masing-masing.|observer:{spender^} dapat mengambil dari {owned|true:{owner}|false:pengirim}, untuk setiap token di atas ({above} token), paling banyak sebesar izinnya masing-masing.}',
		MayControl:
			'{@who|signer:{hasOwner|true:Setelah {owner} menyerahkannya, {controller} dapat mengendalikan {hasT|true:{t}|false:akun Anda} sejak saat itu{hasControl|true:: {control}|false:}.|false:{controller^} dapat mengendalikan {hasT|true:{t}|false:akun Anda} sejak saat itu{hasControl|true:: {control}|false:}.}|observer:{hasOwner|true:Setelah {owner} menyerahkannya, {controller} dapat mengendalikan {hasT|true:{t}|false:akun pengirim} sejak saat itu{hasControl|true:: {control}|false:}.|false:{controller^} dapat mengendalikan {hasT|true:{t}|false:akun pengirim} sejak saat itu{hasControl|true:: {control}|false:}.}}',
		MayActAsDelegate:
			'{@who|signer:{controller^} dapat bertindak atas nama {hasWhose|true:{whose}|false:Anda}{hasWhere|true: di {where}|false:} sejak saat itu.|observer:{controller^} dapat bertindak atas nama {hasWhose|true:{whose}|false:pengirim}{hasWhere|true: di {where}|false:} sejak saat itu.}',
		MayRunAsAccount:
			'{@who|signer:{called|true:Saat dieksekusi, kode di {code} berjalan sebagai {hasOwner|true:{owner}|false:akun Anda}: kode ini dapat melakukan apa saja yang dapat dilakukan akun itu, termasuk memindahkan semua isinya.|false:Kode di {code} dapat berjalan sebagai {hasOwner|true:{owner}|false:akun Anda}: kode ini dapat melakukan apa saja yang dapat dilakukan akun itu, termasuk memindahkan semua isinya.}|observer:{called|true:Saat dieksekusi, kode di {code} berjalan sebagai {hasOwner|true:{owner}|false:akun pengirim}: kode ini dapat melakukan apa saja yang dapat dilakukan akun itu, termasuk memindahkan semua isinya.|false:Kode di {code} dapat berjalan sebagai {hasOwner|true:{owner}|false:akun pengirim}: kode ini dapat melakukan apa saja yang dapat dilakukan akun itu, termasuk memindahkan semua isinya.}}',
		MayFill:
			'{hasUntil|true:Berlaku sampai {until}: order ini|false:Order ini} dapat dieksekusi{hasVia|true: lewat {via}|false:}{hasGives|true:; pihak yang mengeksekusinya mengambil {gives}|false:}.',
		MayUseSignature:
			'{@who|signer:Tanda tangan {hasSigner|true:dari {signer}|false:Anda} dapat dipakai nanti.|observer:Tanda tangan {hasSigner|true:dari {signer}|false:pengirim} dapat dipakai nanti.}',
		MayMoveEveryToken:
			'{@who|signer:{operator^} dapat memindahkan setiap token {collection} yang dipegang {hasOwner|true:{owner}|false:akun Anda}, termasuk yang diterima kemudian, sampai izin itu dicabut.|observer:{operator^} dapat memindahkan setiap token {collection} yang dipegang {hasOwner|true:{owner}|false:akun pengirim}, termasuk yang diterima kemudian, sampai izin itu dicabut.}',
		MayTransferWithSignature:
			'{by|payee:Hanya penerima, {caller}, yang dapat mengirimkannya untuk memindahkan|caller:Hanya {caller} yang dapat mengirimkannya untuk memindahkan|other:Siapa pun yang memegang tanda tangan ini dapat memindahkan} {hasWhat|true:{what}|false:token tersebut}{hasOwner|true: dari {owner}|false:} kepada {to}{hasFrom|true: setelah {from}|false:}{never|true:|false:{hasFrom|true: dan|false:} sebelum {until}}, satu kali{never|true: (tidak pernah kedaluwarsa)|false:}.'
	},
	listNames: {
		'OFAC sanctions': 'Daftar sanksi OFAC',
		'Safe deployments': 'Deployment Safe',
		'Uniswap deployments': 'Deployment Uniswap'
	}
};
