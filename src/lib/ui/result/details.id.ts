/**
 * Rincian sebuah pernyataan dalam Bahasa Indonesia (templat: `details.ts` memilih setiap kalimat
 * dengan kode yang sama untuk setiap lokal, lalu mengisinya). `fixed` dikunci dengan teks bahasa
 * Inggris core untuk setiap judul. File milik penulis lokal id (docs/locales.md).
 */
import type { DetailsText } from './details.ts';

export const DETAILS_ID = {
	sep: { list: ', ', clause: '; ', comma: ', ', end: '.' },
	field: {
		Code: 'Kode',
		Nonce: 'Nonce',
		Balance: 'Saldo koin bawaan',
		Name: 'Nama',
		Creation: 'Dibuat',
		Age: 'Usia',
		Deployer: 'Pembuat kontrak',
		Transactions: 'Transaksi',
		FirstTransaction: 'Transaksi pertama',
		Tokens: 'Token yang dimiliki',
		ExplorerMark: 'Tanda dari block explorer',
		GoPlus: 'GoPlus'
	},
	rawUnits: '{n} unit mentah token {token}',
	channelToday: ' (sesuai data penyedia kode sumber hari ini)',
	profile: {
		delegated: 'menjalankan kode milik {delegate} (delegasi EIP-7702)',
		contract: 'sebuah kontrak (kode {bytes} byte)',
		account: 'tidak ada kode pada blok ini: sebuah akun',
		nonceContract: '{n} (untuk kontrak: jumlah kontrak yang dibuatnya, ditambah satu)',
		nonceAccount: '{n} transaksi terkirim',
		creationTx: 'dalam transaksi {hash}',
		creationBlock: 'blok {block}',
		creationCalled: 'transaksi ke {address}',
		age: 'dibuat {days} hari ({blocks} blok) sebelum blok {block}',
		deployer: '{address} mengirim transaksi pembuatannya',
		transactionsAtLeast: '{n} atau lebih (halaman pertama Blockscout)',
		noFirstTransaction: 'tidak ada yang tercantum',
		firstTransaction: '{hash}{inBlock|true: di blok {block}|false:}{dated|true: ({time})|false:}',
		noTokens: 'tidak ada token ERC-20',
		moreTokens: ', dan lainnya',
		goplusSource: ' (data_source: {sources})',
		goplusNoFlag:
			'Jawaban GoPlus tidak mengisi satu pun field penanda untuk alamat ini; GoPlus hanya menandai alamat yang ada dalam catatannya',
		goplusFlag: '{field}: {answer}',
		goplus: 'GoPlus menjawab {flags}{source}',
		row: '{whose}{name}: {value}',
		gap: '{whose}{name} tidak diketahui: {why}',
		deployerOf: 'pembuat kontrak {address}: '
	},
	refusal: {
		UsageLimit: 'batas pemakaian tercapai',
		MethodNotOffered: 'tidak menyediakan metode ini',
		StatePruned: 'state sudah dipangkas (pruned)',
		AnswerTooLarge: 'jawabannya terlalu besar',
		Timeout: 'waktu habis',
		Other: 'menolak'
	},
	refusalOf: '{endpoint}: {refusal}',
	more: '{endpoint} menjawab{coded|true: (kode kesalahan {code})|false:} (apa adanya): “{message}”',
	SignInUriHost:
		'Pesan ini menyebut {domain} sebagai situsnya, dan URI-nya, {uri}, berada di {host}: sesi yang dibuka lewat pesan ini milik {host}, bukan {domain}.',
	SignInResourceHosts:
		'Selain domainnya, {domain}, pesan ini memberikan akses ke resource di {hosts}.',
	SignInNoExpiry:
		'Pesan ini tidak menyebutkan Expiration Time, jadi sesi yang dimulainya tidak memiliki akhir yang disebutkan.',
	SignInLongExpiryFromBlock:
		'Pesan ini tidak menyebutkan Issued At; dihitung dari blok yang dibaca, {block}{dated|true: ({time})|false:}, pesan ini kedaluwarsa pada {expires}: sesi yang dibuka lewat pesan ini bisa tetap berlaku satu tahun atau lebih.',
	SignInLongExpiry:
		'Diterbitkan pada {issued}, pesan ini kedaluwarsa pada {expires}: sesi yang dibuka lewat pesan ini bisa tetap berlaku satu tahun atau lebih.',
	TypedDataOtherChain:
		'Permintaan ini menyebut jaringan {request} di samping data terstruktur; domainnya menyebut jaringan {domain}. Tanda tangan ini diperiksa di jaringan {domain}, apa pun jaringan yang sedang dipakai dompet.',
	PastDeadline:
		'{forToken|true:Untuk token {token}, waktu|false:Waktu} {deadline} lebih awal dari waktu blok {block} ({blockTime}).',
	DelegatecallTargets:
		'Kumpulan panggilan ini melakukan DELEGATECALL ke {targets}: kode itu berjalan sebagai Safe itu sendiri, dengan kendali atas storage dan asetnya.',
	InitCode: 'Init code pembuatan kontrak, {bytes} byte.',
	NoDatabaseNameFits:
		'Basis data signature memiliki {n} nama untuk {selector}, tetapi tidak satu pun yang argumennya sesuai dengan panjang calldata: fungsinya tidak dapat dikenali.',
	ZoneWithoutCode: 'Zone order ini, {zone}, tidak memiliki kode pada blok {block}.',
	ZoneSeaport11:
		'{head} Menurut kode Seaport 1.1 yang dipublikasikan, zone sebuah order terbatas harus menyetujui setiap pengeksekusi selain pembuat order dan zone itu sendiri; akun tanpa kode tidak menyetujui siapa pun, jadi hanya pembuat order atau pemegang kunci zone yang dapat mengeksekusinya (sampai kode dipasang di sana).',
	ZoneSeaport:
		'{head} Menurut kode Seaport {version} yang dipublikasikan, zone sebuah order terbatas harus menyetujui setiap eksekusi yang tidak dikirimnya sendiri, termasuk eksekusi oleh pembuat order; akun tanpa kode tidak menyetujui siapa pun, jadi hanya pemegang kunci zone, yang mengirim sebagai zone, yang dapat mengeksekusinya (sampai kode dipasang di sana).',
	AllowanceAtBlock:
		'Pada blok {block}, izin {spender} untuk token {token} sebesar {amount} unit mentah{expires|true:, kedaluwarsa {time}|false:}.',
	proxyWhen: {
		ChannelTodayElumeAtPinnedBlock:
			'Penyedia kode sumber menjawab hari ini; Elume membaca blok yang diminta.',
		BothNow: 'Keduanya membaca kondisi saat ini.',
		Unknown: ''
	},
	proxyNone: 'tidak ada',
	ProxyReadingsDisagree:
		'{channel} menyatakan kontrak ini {kind} dengan kontrak implementasi {implementations}; Elume membaca {own}{atBlock|true: (blok {block})|false:}. {when}',
	earlierWhat: ' ({accounts} akun, {slots} slot storage)',
	EarlierApplied: '{n} transaksi sebelumnya di blok {block} sudah diterapkan{what}.',
	EarlierNotApplied:
		'{n} transaksi sebelumnya di blok {block} tidak diterapkan.{why|refused: {refused}|node: Jawaban node (apa adanya): “{node}”|other:}',
	AuthorizationAllChains:
		'chainId otorisasi ini adalah 0: otorisasi ini berlaku di semua jaringan, dan di jaringan mana pun akan mendelegasikan akun kepada kode milik {delegate}.',
	nonceAt: ' (blok {block})',
	nonceOnChain:
		' Nilai ini dibaca di jaringan {chain}; otorisasi ini berlaku di semua jaringan, dan di jaringan lain keadaannya bisa berbeda.',
	nonceStanding: {
		AlreadyUsed:
			'Nonce-nya {signed}; nonce akun{atBlock|true:{at}|false:} adalah {current}: sudah terpakai, jadi otorisasi ini tidak akan berlaku.',
		UsableNow:
			'Nonce-nya {signed}, sama dengan nonce akun{atBlock|true:{at}|false:}: otorisasi ini bisa langsung berlaku jika dikirim oleh pihak lain.',
		UsableInOwnTransaction:
			'Nonce-nya {signed}, satu di atas nonce akun{at}, {current}: otorisasi ini bisa berlaku dalam transaksi yang dikirim akun itu sendiri.',
		LaterNonce:
			'Nonce-nya {signed}, lebih besar dari nonce akun{at}, {current}: otorisasi ini baru bisa berlaku setelah nonce-nonce sebelumnya terpakai.',
		NotDetermined:
			'Nonce-nya {signed}; nonce akun tidak dapat ditentukan (penanda tangannya tidak diketahui, atau nonce-nya tidak dibaca), jadi apakah otorisasi ini bisa berlaku tidak diketahui.'
	},
	DelegationAssumed:
		'Permintaan ini dibaca seolah-olah akun menjalankan kode milik {delegate} (diasumsikan, tidak dibaca).',
	OtherEvents:
		'{n} log bukan event token standar; apa yang mungkin dilaporkannya tidak ditampilkan.',
	RegistryUnread:
		'Registri ERC-7730 tidak dapat dibaca ({reason}): tidak ada yang ditampilkan di sini berdasarkan file deskriptor.',
	envOwnHeader: 'waktu, coinbase, dan keacakan blok diambil dari header blok itu sendiri',
	envShifted:
		'waktu blok (+{seconds} dtk), coinbase, dan keacakan diambil dari blok tempat kondisi dibaca',
	envEthereums: ' (milik Ethereum; nilai jaringan {chain} sendiri bisa berbeda)',
	RunEnvironment:
		'Tidak ada biaya gas yang ditagih (GASPRICE dan BASEFEE bernilai 0), padahal permintaan yang sebenarnya tetap membayar gas; nonce akun pengirim tidak diperiksa; {header}. Aturan: {rules}{other}.',
	ordersNamed: '; begitu pula untuk {n} alamat yang disebut dalam kode kontrak delegasinya',
	OrdersRefused:
		'Ditolak: saat alamat lain meminta akun ini, lewat {tried}, mengirim 1 wei kepada alamat itu, akun ini tidak melakukannya{named} (diuji; fungsi dan pemanggil lain tidak dicoba).',
	Precompile:
		'{address} adalah precompile ({name}): di sana berjalan kode bawaan jaringan, tidak ada kontrak yang bisa dipasang di sana, dan nilai yang dikirim ke sana tidak bisa diambil kembali.',
	NoCodeAt: '{role^} {address} tidak memiliki kode pada blok {block}.',
	signerIsSender: ', yaitu pengirim',
	signerNotSender:
		', bukan pengirim: otorisasi ini mendelegasikan akun tersebut, bukan akun pengirim',
	signerForm: {
		YParity: '',
		LegacyV: ' (diberikan dengan v legacy = {v}, dibaca sebagai parity v − 27)',
		HighS:
			' (nilai s-nya di separuh atas: ditolak seperti yang tertulis, tetapi sah setelah s dibalik ke bentuk rendahnya)'
	},
	AuthorizationSigner: '{signer}{who}{form}.',
	AuthorizationHighS:
		'Otorisasi {index} ditandatangani dengan nilai s yang tinggi. Protokol menolaknya seperti yang tertulis (EIP-2), tetapi siapa pun yang memegangnya bisa membalik s ke bentuk rendahnya, dan hasilnya otorisasi yang sah milik {signer}: delegasinya tetap bisa terjadi.{given|true: Dalam transaksi ini, otorisasi itu diberikan seperti yang tertulis, jadi otorisasi ini dilewati.|false:}',
	SafeSignsMessage:
		'Jika dieksekusi, Safe {safe} akan menandai sebuah pesan {bytes} byte (hash SafeMessage {hash}) sebagai sudah ditandatangani: sejak itu pemeriksaan ERC-1271-nya menerima pesan itu sebagai tanda tangan Safe, tanpa ada pemilik yang menandatangani lagi.{mayBeHash|true: Pesan ini berukuran 32 byte: bisa saja itu hash dari apa pun, jadi apa yang diterima Safe tidak bisa dibaca dari pesan itu.|false:}',
	TrailingBytes:
		'Ada {bytes} byte calldata setelah semua argumen yang ditampilkan: kode di alamat itu bisa membacanya, dan tidak ada apa pun di sini yang menunjukkan isinya.',
	DutchAuctionAt:
		'{now} pada waktu blok {block}{dated|true: ({time})|false:}; jumlahnya bergerak dari {startAmount} pada {start} menjadi {endAmount} pada {end}{zero|true:, saat jumlahnya nol|false:}.',
	DutchAuction:
		'Butir imbalan {item} turun dari {startAmount} menjadi {endAmount} antara {start} dan {end}{zero|true:: jika dieksekusi menjelang akhir, butir ini (hampir) tidak membayar apa pun|false:}.',
	proceedsNone:
		'{@who|signer:Anda tidak menerima bagian apa pun|observer:pengirim tidak menerima bagian apa pun}',
	proceedsSome:
		'{@who|signer:Anda menerima paling sedikit {amount}|observer:pengirim menerima paling sedikit {amount}}',
	proceedsEach:
		'paling sedikit {other} masuk ke {recipient}, {share} dari yang dibayarkan order ini dalam token itu ({mine})',
	ProceedsMaterial: '{list^}.',
	ProceedsFee:
		'{list^}: 1% atau kurang, sisanya dibayarkan kepada {@who|signer:Anda|observer:pengirim}, jadi ini biaya, bukan bagian dari hasil.',
	SignerDelegated:
		'{account} menjalankan kode milik {delegate}{atBlock|true: pada blok {block}|false:}.',
	readHash: ' ({hash})',
	readChain: ' di jaringan {chain}',
	ReadAtFirst:
		'Blok {block}{h}{chain}, induk dari blok transaksi {tx}: kondisi awal simulasi (transaksi ini yang pertama di bloknya).',
	ReadAtApplied:
		'Tepat sebelum transaksi {tx} (indeks {position} di blok {next}){chain}: kondisi setelah blok {block}, ditambah transaksi-transaksi sebelumnya di blok itu.',
	ReadAtNotApplied:
		'Kondisi setelah blok {block}{h}{chain}, bukan tepat sebelum transaksi {tx} (indeks {position} di blok {next}): {indexed|true:{index} |false:}transaksi sebelumnya di blok itu tidak diterapkan.',
	ReadAt: 'blok {block}{h}{chain}{latest|true:, blok terbaru saat pemeriksaan dimulai|false:}',
	channel: {
		SaysVerified: 'menyatakan terverifikasi{said|true: ({text})|false:}',
		NotVerified: 'tidak terverifikasi',
		NoAnswer: 'tidak ada jawaban yang bisa dipakai{said|true: ({text})|false:}',
		NotForThisChain: 'tidak mencakup jaringan ini',
		NotAsked: 'tidak ditanyakan'
	},
	channelOf: '{channel}: {what}',
	SourcesFound: '{contract} di {channel}, {language}, kompiler {compiler}{today}',
	calledWhose: { implementation: 'kontrak implementasi', contract: 'kontrak ini' },
	channelUnnamed: 'penyedia kode sumber',
	CalledReproduced:
		'{signature} (hash-nya dihitung di sini dari ABI {whose} yang dihasilkan ulang)',
	CalledFunction:
		'{signature}, dari ABI {whose}. Signature ini memang menghasilkan hash {selector}, tetapi ABI asalnya adalah klaim {channel}, tidak dihasilkan ulang di sini.',
	DecodedReproduced:
		'didekode di sini dengan ABI dari kode sumber yang menghasilkan ulang kode di blockchain (nama dari kode sumber itu)',
	Decoded:
		'Didekode di sini dengan ABI yang disediakan {channel}, yang tidak dihasilkan ulang di sini: tipe dan nama parameternya adalah klaim penyedia itu.',
	fixed: {
		'No verified sources':
			'Dari penyedia yang menjawab, tidak ada yang memiliki kode sumber untuk kode ini, jadi apa yang dilakukannya tidak bisa dibaca.',
		'What a simulation cannot promise':
			'Kondisi blockchain bisa berubah sebelum permintaan ini masuk blok (saldo, harga, izin, transaksi lain yang masuk lebih dulu), jadi hasilnya bisa berbeda meskipun setiap angka di atas tepat untuk kondisi tempat simulasi dijalankan.',
		"Events are the tokens' own account":
			'Event token dipancarkan sesuai pilihan kontrak token itu sendiri, dan balanceOf, symbol(), serta decimals() juga kode milik token itu: kontrak bisa memancarkan atau menjawab apa saja. Perubahan koin bawaan berasal dari state hasil simulasi itu sendiri.',
		'Upgradeable proxy':
			'Kode yang dijalankan disimpan di proksi, jadi siapa pun yang mengendalikannya bisa menggantinya dengan kode lain kapan saja. Keterangan berikut menjelaskan keadaannya saat ini.',
		'Delegates the account (EIP-7702)':
			'Transaksi ini membawa otorisasi EIP-7702: setiap otorisasi yang diterapkan protokol mengganti kode akun penanda tangannya dengan kontrak yang tercantum, dan kontrak itu lalu mengendalikan semua yang dimiliki akun tersebut. Apakah masing-masing diterapkan disebutkan di setiap otorisasi.',
		'What the signed authorization does':
			'Setelah ditandatangani, tuple ini menjadi otorisasi yang bisa dimasukkan siapa pun yang memegangnya ke dalam transaksi EIP-7702 (tipe 4), yang dikirim dari akun mana pun: protokol lalu mengganti kode akun penanda tangan dengan kode kontrak delegasi, dan kode itu mengendalikan semua yang dimiliki akun tersebut, sampai ada otorisasi lain yang menggantikannya.',
		'Transaction type: not stated':
			'Tidak ada tipe dan tidak ada field khusus tipe: dompet yang menentukan.',
		'Names shown for addresses':
			'Nama dan simbol token berasal dari kontrak token itu sendiri, dan nama ENS dari reverse record yang sudah diperiksa balik: kontrak bisa menamai dirinya apa saja. Alamatnya ditampilkan di samping setiap nama.',
		'What the items are worth':
			'Harga tidak diketahui di sini: bandingkan apa yang diberikan order ini dengan apa yang kembali kepada pembuat order.',
		'Who the spender is':
			'Apakah pihak yang diberi izin adalah kontrak yang dikenal, atau akun milik seseorang, tidak diperiksa di sini.',
		'What accepts this signature':
			'Tanda tangan pesan diperiksa oleh kode atau layanan mana pun yang menerimanya; permintaan ini tidak menyebutkan yang mana, jadi tidak dapat ditentukan tanda tangan ini akan diterima sebagai apa.',
		'Where this signature is used':
			'Tidak ada apa pun dalam tanda tangan pesan yang mengikatnya ke situs, kontrak, atau jaringan tertentu kecuali jika teksnya sendiri menyebutkannya; dari permintaan ini tidak dapat ditentukan di mana tanda tangan ini akan dipakai.',
		'Looks like Sign-In with Ethereum (EIP-4361)':
			'Baris pertamanya berformat sign-in. Domain yang disebutnya belum dicocokkan dengan situs yang meminta tanda tangan, dan sisa pesannya belum diurai.'
	}
} satisfies DetailsText;
