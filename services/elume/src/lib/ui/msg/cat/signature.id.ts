/**
 * Pesan core, bagian tanda tangan (permit, Permit2, order, Safe, EIP-3009): templat Bahasa
 * Indonesia untuk setiap id. Disebarkan ke `ID` (`../id.ts`). “Tidak dibaca di sini” berarti
 * belum diperiksa, bukan “tidak ada”; “tanpa batas jumlah” menyangkut jumlah, bukan waktu.
 */
import type { MsgKey, Template } from '../types.ts';

const SAFE_LIBRARY =
	'Kode alamat tujuan adalah {name} (hash-nya sama dengan yang dipublikasikan safe-deployments): library yang dipublikasikan Safe untuk dipanggil lewat DELEGATECALL,';
const RUNS_AS_SAFE =
	'Library ini berjalan sebagai Safe, jadi apa yang dilakukannya dilakukan oleh Safe itu sendiri.';

export const ID_SIGNATURE = {
	SigTheTypedDataCouldNotBeRead: 'Isinya bukan JSON yang valid.',
	SigWhoSignsIt:
		'Permintaan ini tidak menyebutkan penanda tangannya, jadi di sini tidak dapat ditentukan apakah penanda tangan adalah pemilik token atau order ini, dan apakah hasilnya masuk ke penanda tangan.',
	SigNoPracticalDeadline: 'Tanda tangan ini dapat dikirimkan kapan saja sampai nonce-nya terpakai.',
	SigWhichTokenThisIs:
		'Nama, simbol, dan desimal token ini tidak dibaca di sini; jumlahnya dalam unit mentah.',
	SigWhetherTheNonceIsCurrent:
		'Tanda tangan ini hanya dapat dipakai selama nonce pemilik di token tersebut sama dengan yang ditandatangani; nonce itu tidak dibaca di sini.',
	SigWhoTheSpenderIs:
		'Apakah pihak yang diberi izin adalah kontrak yang dikenal, atau akun milik seseorang, tidak diperiksa di sini.',
	SigNoPracticalDeadline2:
		'Otorisasi ini dapat dikirimkan kapan saja sampai otorisasi itu dipakai atau dibatalkan.',
	SigWhetherTheTokenHonoursThis:
		'Apakah kontrak di alamat verifikasi menerapkan EIP-3009 sesuai spesifikasinya ditentukan oleh kodenya.',
	SigDataMayBeAHash:
		'Pesan di dalamnya berukuran 32 byte: bisa saja itu hash dari apa pun (transaksi, pesan lain), yang tidak ditunjukkan oleh permintaan ini.',
	SigWhatTheInnerMessageIs:
		'Byte-nya ditampilkan di atas; maknanya ditentukan oleh pihak yang meminta dan tidak ditafsirkan di sini.',
	SigNoDeadline:
		'Expiry 0: tanda tangan ini dapat dikirimkan kapan saja sampai nonce-nya terpakai.',
	SigWhichTokenThisIs2: 'Nama dan simbol token ini tidak dibaca di sini.',
	SigWhetherTheNonceIsCurrent2: 'Nonce pemegang di token tersebut tidak dibaca di sini.',
	SigWhetherPermit2MayMoveTheseTokens:
		'Permit2 hanya dapat memindahkan token jika penanda tangan sudah memberi izin kepada Permit2 untuk token itu (izin ERC-20); hal itu tidak dibaca di sini.',
	SigWhetherTheNoncesAreCurrent:
		'Setiap nonce yang ditandatangani harus sama dengan nonce Permit2 saat ini untuk pemilik, token, dan pihak yang diberi izin ini; tidak dibaca di sini.',
	SigWhichTokensTheseAre:
		'Nama, simbol, dan desimal tidak dibaca di sini; jumlahnya dalam unit mentah.',
	SigWhetherPermit2MayMoveTheseTokens2:
		'Permit2 hanya dapat memindahkan token jika penanda tangan sudah memberi izin kepada Permit2 untuk token itu; tidak dibaca di sini.',
	SigWhetherTheNonceIsUnused:
		'Nonce Permit2 hanya sekali pakai, dalam urutan apa pun; apakah nonce ini sudah terpakai tidak dibaca di sini.',
	SigNothingGuaranteedInReturn:
		'Setiap output untuk penanda tangan memiliki nilai minimum 0: sebuah eksekusi order bisa saja tidak membayar apa pun kepada penanda tangan.',
	SigWhetherPermit2MayMoveTheseTokens3:
		'Permit2 hanya dapat memindahkan token jika pihak yang melakukan swap sudah memberi izin kepada Permit2 untuk token itu; tidak dibaca di sini.',
	SigWhoOwnsTheSafe:
		'Apakah penanda tangan termasuk pemilik Safe, dan berapa ambang batas tanda tangan Safe, tidak dibaca di sini.',
	SigWhetherTheNonceIsCurrent3:
		'Nonce Safe saat ini tidak dibaca di sini; nonce di masa depan tetap dapat dipakai nanti.',
	SigWhatTheDelegatecallDoesBeyondOneRun:
		'Kode yang dijalankan lewat DELEGATECALL bertindak sebagai Safe itu sendiri. Simulasi menjalankannya sekali, pada kondisi satu blok; apa yang dilakukan kode itu pada kondisi lain, atau nanti lewat apa yang diubahnya, tidak diketahui.',
	SigNothingComesBackToTheOfferer:
		'Tidak ada butir imbalan (consideration) yang dibayarkan kepada pembuat order: siapa pun yang mengeksekusi order ini mengambil butir yang ditawarkan, dan pembayaran apa pun masuk ke pihak lain.',
	SigWhatTheItemsAreWorth:
		'Harga tidak diketahui di sini: bandingkan apa yang diberikan order ini dengan apa yang kembali kepada pembuat order.',
	SigWhichTokenIdsACriteriaItemCovers:
		'Butir criteria cocok dengan ID mana pun di bawah sebuah Merkle root (atau ID mana pun, untuk root 0); ID mana saja yang tercakup tidak dapat ditentukan di sini.',
	SigWhetherTheCounterIsCurrent:
		'Counter pembuat order di Seaport tidak dibaca di sini; menaikkannya membatalkan order ini.',
	SigWhetherTheItemsCanMove:
		'Seaport (atau conduit-nya) memerlukan izin dari pembuat order untuk setiap token yang ditawarkan; tidak dibaca di sini.',
	SigWhatTheAppDataSays:
		'App data adalah hash dari dokumen yang disimpan di luar blockchain; dokumen itu bisa berisi hook yang dijalankan di sekitar settlement dan biaya partner. Isinya hanya dibaca dari dokumen yang hash-nya, dihitung di sini, sama dengan yang ditandatangani (lihat bagian app data).',
	SigWhetherTheTokensCanMove:
		'Settlement memerlukan izin dari pemilik kepada vault relayer CoW Protocol untuk token yang dijual; hal itu tidak dibaca di sini.',
	SigTheOrderNeverExpires: 'Maker traits order ini tidak menetapkan waktu kedaluwarsa.',
	SigWhatTheOrderSExtensionOrInteractionsDo:
		'Order ini membawa ekstensi atau panggilan interaksi (terikat dalam salt-nya); apa yang dilakukannya tidak ditafsirkan di sini.',
	SigWhetherTheTokensCanMove2:
		'Router memerlukan izin dari pembuat order untuk aset yang ditawarkannya; tidak dibaca di sini.',
	UnlimitedPermit2Allowance:
		'{spender} dapat memindahkan seluruh token {token} yang dimiliki penanda tangan, sampai izinnya kedaluwarsa.',
	AllowanceLastsUntil:
		'{until|TimeNeverLargest:Izin untuk token {token} tidak kedaluwarsa. Kedaluwarsa: {until}.|other:Izin untuk token {token} berlaku sampai {until}.}',
	SpenderCouldTakeAllOwners:
		'{spender} dapat memindahkan seluruh token milik pemilik, sekarang maupun nanti.',
	SpenderCouldTakeAllHolders:
		'{spender} dapat memindahkan seluruh token milik pemegangnya, sekarang maupun nanti.',
	DelegatecallRunsAsSafe:
		'Kode di {to} akan berjalan sebagai Safe itu sendiri, dengan kendali penuh atas storage dan asetnya.',
	DelegatecallReadsAsTokenCall:
		'Datanya {name}, yang terbaca seperti panggilan token biasa. Namun, dengan DELEGATECALL, yang berjalan adalah kode milik {to} sendiri, sebagai Safe: apa pun yang dilakukan kode itu dengan nama {name}, kode itu bisa menulis ulang storage Safe (pemiliknya, implementasinya) atau memindahkan asetnya.',
	ChangesTheSafeItself:
		'Transaksi ini memanggil {name} milik Safe itu sendiri: panggilan ini mengubah siapa yang mengendalikan Safe atau apa yang dapat bertindak atas namanya.',
	OneOwnerAlone:
		'Panggilan ini menetapkan ambang batas tanda tangan Safe menjadi 1: sejak saat itu, satu pemilik mana pun dapat mengeksekusi apa saja dari Safe sendirian.',
	OneOwnerAloneAdded:
		'Panggilan ini menetapkan ambang batas tanda tangan Safe menjadi 1: sejak saat itu, satu pemilik mana pun, termasuk pemilik yang ditambahkannya ({added}), dapat mengeksekusi apa saja dari Safe sendirian.',
	TokenSymbolDecimals: '{symbol}, {decimals} desimal',
	TokenSymbolNoDecimals: '{symbol} (desimal tidak dilaporkan)',
	TokenNoSymbolDecimals: 'simbol tidak dilaporkan, {decimals} desimal',
	TokenAnswersNeither: 'tidak menjawab symbol() maupun decimals(): mungkin bukan token',
	AddressNamed: '{address} ({name})',
	FormatIs: '{format}',
	AmountUnlimited: 'tanpa batas jumlah',
	RawUnitsParen: '{n} (unit mentah)',
	AmountAtBlock: '{amount} pada blok {block}',
	SignedIsWholeBalance:
		'jumlah yang ditandatangani sama dengan seluruh saldo token ini milik pembayar pada blok {block}',
	BalanceUndetermined: 'tidak dapat ditentukan: token ini tidak menjawab balanceOf',
	AuthorizationStateUnused:
		'belum terpakai pada blok {block}: authorizationState bernilai false, jadi token akan menerimanya satu kali',
	AuthorizationStateUsed:
		'authorizationState bernilai true pada blok {block}: nonce ini sudah terpakai atau dibatalkan, jadi token tidak lagi menerima tanda tangan ini.',
	AuthorizationStateUnanswered:
		'Kontrak ini tidak menjawab authorizationState(authorizer, nonce): apakah otorisasi ini sudah terpakai tidak dapat ditentukan, dan kontrak ini mungkin tidak menerapkan EIP-3009.',
	TokenNonceCurrent: 'saat ini: {nonce} adalah nonce berikutnya yang ditunggu token',
	TokenNonceUsed:
		'Token menunggu nonce {nonce}; nonce tanda tangan ini, {signed}, sudah terpakai, jadi tanda tangan ini tidak bisa dikirimkan lagi.',
	TokenNonceLater:
		'Token menunggu nonce {nonce}; tanda tangan ini (nonce {signed}) baru dapat dipakai setelah nonce-nonce sebelumnya terpakai.',
	TokenNonceUnanswered:
		'Kontrak ini tidak menjawab nonces(owner): kontrak ini mungkin tidak menerapkan permit ini.',
	DomainMatches:
		'cocok dengan {getter} milik kontrak itu sendiri: domain yang ditandatangani permintaan ini sama dengan yang diperiksa kontrak ini (apakah domain ini terikat ke satu jaringan ditentukan oleh domain itu sendiri, seperti disebutkan di atas)',
	DomainDiffers:
		'{getter} milik kontrak ini bernilai {theirs}, bukan {computed} yang dihitung dari permintaan: tanda tangan atas permintaan ini tidak akan lolos verifikasi di sana (nama, versi, jaringan, atau kontraknya berbeda).',
	DomainUnanswered: 'Kontrak ini tidak menjawab {getter}.',
	Permit2NotApproved:
		'Penanda tangan belum memberi izin kepada Permit2 untuk token {token}: selama transaksi yang memberi izin kepada Permit2 untuk token itu belum dikirim, tanda tangan ini tidak dapat memindahkannya.',
	NonceCurrent: 'saat ini: {nonce}',
	NonceUnused: 'belum terpakai',
	Permit2NonceUsed:
		'{who} menunggu nonce {nonce} untuk token dan pihak yang diberi izin ini; nonce yang ditandatangani, {signed}, tidak bisa dipakai lagi.',
	Permit2NonceLater:
		'{who} menunggu nonce {nonce}; nonce yang ditandatangani, {signed}, belum dapat dipakai.',
	Permit2NonceMarkedUsed:
		'{who} sudah menandai nonce tanda tangan ini sebagai terpakai: tanda tangan ini tidak bisa dipakai lagi.',
	SignerNotSafeOwner:
		'{signer} tidak termasuk pemilik Safe: Safe tidak menghitung tanda tangan ini.',
	NoGetOwners: 'Kontrak verifikasi tidak menjawab getOwners().',
	SafeThresholdNeeded: '{n} tanda tangan diperlukan',
	SafeNonceCurrent: 'saat ini: {nonce}, transaksi berikutnya yang akan dieksekusi',
	SafeNonceAlreadyUsed:
		'Nonce Safe adalah {nonce}: transaksi dengan nonce {signed} sudah dieksekusi, jadi transaksi ini tidak bisa lagi dieksekusi.',
	SafeNonceLater:
		'Nonce Safe adalah {nonce}: transaksi ini (nonce {signed}) baru bisa dieksekusi setelah transaksi-transaksi sebelumnya.',
	NftNotOfferers:
		'{collection} #{id} dimiliki oleh {owner}, bukan pembuat order: order ini tidak bisa dieksekusi selama kepemilikannya tetap begitu.',
	OperatorMayMoveItems: '{operator} boleh memindahkan butir milik pembuat order dari koleksi ini',
	OperatorNotApproved:
		'Pembuat order belum memberi izin kepada {operator} untuk {collection}: butir yang ditawarkan tidak bisa dipindahkan sampai izin itu diberikan, jadi order ini tidak bisa dieksekusi dalam kondisinya sekarang.',
	OperatorUnanswered:
		'{collection} tidak menjawab isApprovedForAll: apakah butirnya bisa dipindahkan tidak diketahui.',
	SeaportCancelled:
		'Counter pembuat order bernilai {counter}, bukan {signed} yang ditandatangani: Seaport tidak lagi menerima order ini.',
	NoGetCounter: 'Kontrak verifikasi tidak menjawab getCounter().',
	PartyNoCode: '{address}: tidak ada kode pada blok {block}',
	PartyNoCodeSigner: '{address}: tidak ada kode pada blok {block} (penanda tangan)',
	PartyDelegated: '{address}: akun yang didelegasikan (EIP-7702) kepada {delegate}',
	PartyContract: '{address}: kontrak (kode {bytes} byte)',
	CodeIsPublishedHere:
		'{name}: kodenya sama dengan deployment {kind} yang dipublikasikan ({address}), dan ini memang alamat tersebut',
	CodeIsPublishedElsewhere:
		'{name}: kodenya sama dengan deployment {kind} yang dipublikasikan ({address}), dipasang ulang di alamat ini',
	DeadlineInDays: 'sekitar {days} hari dari waktu blok {block} ({time}), dibaca di blockchain',
	DeadlineUnderADay: 'kurang dari sehari dari waktu blok {block} ({time}), dibaca di blockchain',
	WhatIsSignedUndetermined:
		'Tidak dapat ditentukan: ekspor ini tidak menyebutkan Safe mana di jaringan mana ({fields} tidak diberikan), padahal digest yang ditandatangani para pemilik dihitung dari keduanya.',
	FieldsNotSigned:
		'{n|=1:{fields} adalah field yang tidak dideklarasikan oleh tipe mana pun, jadi field ini|other:{fields} adalah field yang tidak dideklarasikan oleh tipe mana pun, jadi field-field ini} tidak termasuk yang ditandatangani, meskipun sebuah halaman bisa saja menampilkannya.',
	FormatNotRecognized:
		'Apa yang diizinkan tanda tangan ini ditentukan oleh kode di {contract}: field pesan ditampilkan di atas, tetapi maknanya tidak ditafsirkan di sini.',
	FormatNotRecognizedNoContract:
		'Apa yang diizinkan tanda tangan ini ditentukan oleh kode kontrak yang memeriksanya: field pesan ditampilkan di atas, tetapi maknanya tidak ditafsirkan di sini.',
	DomainNoChainId:
		'Domain ini tidak memiliki chainId, jadi tanda tangan yang sama berlaku di setiap jaringan tempat kontrak verifikasi menerima domain ini.',
	DomainChainNotSigned:
		'Domain ini menyebut sebuah jaringan, tetapi tipenya tidak mencakup chainId, jadi jaringan itu tidak ikut ditandatangani: tanda tangan yang sama berlaku di setiap jaringan tempat kontrak verifikasi menerima domain ini.',
	OrderBuysPaidElsewhere:
		'Apa yang dibeli order ini dibayarkan kepada {receiver}, bukan kepada penanda tangan.',
	OrderReceivesPaidElsewhere:
		'Apa yang diterima order ini dibayarkan kepada {receiver}, bukan kepada penanda tangan.',
	LibraryMultiSendCallOnly: `${SAFE_LIBRARY} yang menjalankan panggilan dalam kumpulan ini satu per satu, masing-masing dari Safe, dan menolak seluruh kumpulan jika salah satunya DELEGATECALL. ${RUNS_AS_SAFE}`,
	LibraryMultiSend: `${SAFE_LIBRARY} yang menjalankan panggilan dalam kumpulan ini satu per satu, masing-masing dari Safe. ${RUNS_AS_SAFE}`,
	LibrarySignMessageLib: `${SAFE_LIBRARY} yang menandai sebuah pesan sebagai sudah ditandatangani oleh Safe (untuk pemeriksaan EIP-1271), di storage Safe. ${RUNS_AS_SAFE}`,
	LibraryCreateCall: `${SAFE_LIBRARY} yang membuat sebuah kontrak, dengan Safe sebagai pembuatnya. ${RUNS_AS_SAFE}`,
	LibrarySafeMigration: `${SAFE_LIBRARY} yang memindahkan Safe ke singleton Safe lain yang dipublikasikan, dan bisa mengatur fallback handler-nya. ${RUNS_AS_SAFE}`,
	LibrarySafeToL2Migration: `${SAFE_LIBRARY} yang memindahkan Safe ke versi L2 dari singleton-nya. ${RUNS_AS_SAFE}`,
	LibraryWithBatch:
		'{library} Kumpulan ini berisi {n} panggilan, tidak ada yang berupa DELEGATECALL; simulasi menunjukkan apa yang dilakukannya.',
	UnlimitedPermit2Expired:
		'Tanda tangan ini memberikan izin tanpa batas jumlah untuk token {token}, tetapi izin itu sudah kedaluwarsa pada {at}, sebelum blok yang dibaca: tidak ada yang bisa memindahkan apa pun dengan izin tersebut.',
	GrantHolds: '{meaning} Ini berlaku jika {rests}.',
	GrantMeansPermit:
		'Siapa pun yang memegang tanda tangan ini dapat mengirimkannya ke kontrak token. Dengan itu, izin untuk {spender} atas token milik {owner} ditetapkan menjadi {unlimited|true:tanpa batas jumlah|false:{amount} unit mentah} (menggantikan izin yang ada), dan pihak yang diberi izin kemudian dapat memindahkan paling banyak sejumlah itu, kapan saja: izinnya sendiri tidak kedaluwarsa, dan batas waktu hanya membatasi sampai kapan tanda tangan ini dapat dikirimkan.',
	GrantMeansTransferAuth:
		'{receive|true:Hanya {to} (penerima, sebagai pemanggil receiveWithAuthorization) yang dapat mengirimkan tanda tangan ini|false:Siapa pun yang memegang tanda tangan ini dapat mengirimkannya} ke kontrak token, lalu kontrak token memindahkan {unlimited|true:jumlah tanpa batas|false:{amount} unit mentah} token tersebut dari {from} ke {to}, satu kali saja: setelah itu nonce ini terpakai. Tanda tangan ini hanya dapat dikirimkan setelah waktu pada baris “Dapat dipakai setelah” dan sebelum waktu pada baris “Dapat dipakai sebelum”.',
	GrantMeansSafeMessage:
		'Begitu jumlah pemilik Safe (alamat: {safe}) yang menandatangani ini mencapai ambang batas tanda tangannya, Safe menjawab isValidSignature (ERC-1271) untuk pesan di dalamnya sebagai pesan yang ditandatangani Safe: kontrak mana pun yang menerima tanda tangan Safe atas pesan itu kemudian bertindak berdasarkan pesan tersebut. Arti pesan di dalamnya tidak dinyatakan oleh pesan itu sendiri.',
	GrantMeansAuthority:
		'Siapa pun yang memegang tanda tangan ini dapat mengirimkannya ke kontrak tujuan ({at}, fungsi {function}), lalu {who} dapat bertindak atas nama {signer|true:penanda tangan|false:{owner}} di sana: {scope}',
	GrantMeansAuthorityRevoked:
		'Siapa pun yang memegang tanda tangan ini dapat mengirimkannya ke kontrak tujuan ({at}, fungsi {function}), lalu hak {who} untuk bertindak atas nama {signer|true:penanda tangan|false:{owner}} di sana dicabut.',
	ScopeComet:
		'di Compound III (Comet; allowBySig ada di ekstensi CometExt miliknya), manager dapat menarik dan mentransfer aset dasar dan agunan akun ini, serta meminjam atas beban akun ini (hasPermission milik Comet).',
	ScopeMorpho:
		'di Morpho Blue, alamat yang diberi otorisasi dapat menarik aset, meminjam, dan menarik agunan atas nama akun ini (_isSenderAuthorized milik Morpho).',
	ScopeAave:
		'di Aave V3, penerima delegasi dapat meminjam dengan kredit pemberi delegasi, paling banyak sejumlah yang ditandatangani (delegasi kredit): utangnya menjadi tanggungan pemberi delegasi.',
	GrantMeansCancelAuth:
		'Siapa pun yang memegang tanda tangan ini dapat mengirimkannya ke kontrak token, lalu kontrak token menandai otorisasi milik {authorizer} dengan nonce ini sebagai terpakai: otorisasi itu tidak dapat dikirimkan lagi.',
	GrantMeansDaiAllowed:
		'Siapa pun yang memegang tanda tangan ini dapat mengirimkannya ke kontrak token. Dengan itu, batas penggunaan izin untuk {spender} atas token milik {holder} ditetapkan menjadi uint256 terbesar (tanpa batas jumlah), dan pihak yang diberi izin dapat memakainya kapan saja.',
	GrantMeansDaiRevoked:
		'Siapa pun yang memegang tanda tangan ini dapat mengirimkannya untuk menetapkan batas penggunaan izin untuk {spender} atas token milik {holder} menjadi 0.',
	GrantMeansPermit2Allowance:
		'Siapa pun yang memegang tanda tangan ini dapat mengirimkannya ke Permit2 sampai batas waktu tanda tangan. Setelah itu Permit2 mengizinkan {spender} memindahkan {unlimited|true:token {token} tanpa batas jumlah|false:paling banyak {amount} unit mentah token {token}} dari penanda tangan, melalui Permit2, sampai izinnya kedaluwarsa; setiap transfer mengurangi batas penggunaannya{largest|true:, kecuali izin tanpa batas, yang tidak pernah berkurang|false:}.',
	GrantMeansPermit2Transfer:
		'Hanya {spender} yang dapat memakai tanda tangan ini, satu kali, sampai batas waktunya, untuk memindahkan {unlimited|true:token {token} tanpa batas jumlah|false:paling banyak {amount} unit mentah token {token}} dari penanda tangan ke alamat yang dipilihnya: penerima tidak termasuk dalam hal yang ditandatangani.',
	GrantMeansUniswapXRejected:
		'Reactor menolak order ini sebagaimana ditandatangani: {reasons}. Reactor tidak dapat memakai tanda tangan ini, jadi tidak ada yang dipindahkan dengan tanda tangan ini.',
	GrantMeansUniswapX:
		'Sampai batas waktu order, pengeksekusi dapat meminta reactor mengeksekusi order ini, satu kali: reactor mengambil {unlimited|true:token {token} tanpa batas jumlah|false:paling banyak {amount} unit mentah token {token}} dari {swapper} melalui Permit2 dan memberikannya kepada pengeksekusi, {pays|UniswapXPaysNothing:yang tidak perlu membayar apa pun sebagai gantinya (order ini tidak memiliki output)|other:yang dalam transaksi yang sama wajib membayar {pays}}; jika ada output yang kurang, seluruh eksekusi gagal (revert). Dalam batas-batas ini, jumlahnya bergantung pada kapan order dieksekusi{cosigner|true: dan pada cosigner|false:}.',
	UniswapXPays:
		'{unlimited|true:jumlah tanpa batas|false:paling sedikit {amount} unit mentah} token {token} untuk {to}',
	UniswapXPaysNothing: 'tidak ada (order ini tidak memiliki output)',
	UxRejectInputAbove:
		'jumlah awal pada input lebih besar daripada jumlah akhirnya (IncorrectAmounts)',
	UxRejectOutputBelow:
		'jumlah awal salah satu output lebih kecil daripada jumlah akhirnya (IncorrectAmounts)',
	UxRejectBothDecay:
		'input dan salah satu output sama-sama memiliki kurva penurunan (InputAndOutputDecay)',
	UxRejectEndBeforeStart: 'penurunannya berakhir sebelum dimulai (OrderEndTimeBeforeStartTime)',
	UxRejectDeadlineBeforeEnd:
		'batas waktunya lebih awal daripada akhir penurunan (DeadlineBeforeEndTime)',
	UxRejectCurve: 'salah satu kurva penurunan memiliki lebih dari 16 titik (InvalidDecayCurve)',
	UxRejectReactor:
		'order ini menyebut {reactor} sebagai reactor, bukan pihak yang diberi izin (InvalidReactor)',
	UxRejectToken:
		'transfer yang ditandatangani adalah token {signed}, bukan token {input} yang menjadi input order ini',
	UxRejectAmount:
		'transfer yang ditandatangani paling banyak {signed} unit mentah, bukan input terbesar order ini ({input})',
	UxRejectNonce: 'nonce yang ditandatangani bukan nonce order ini',
	UxRejectDeadline: 'batas waktu yang ditandatangani bukan batas waktu order ini',
	UxRejectedNotFillable:
		'{reasons^}. Yang ditunjukkan order ini bukan yang dapat dieksekusi: reactor menyusun transfer dari order dan memeriksanya, jadi tanda tangan ini tidak dapat dipakai untuk order ini.',
	GrantMeansSafeTx:
		'Tanda tangan ini adalah persetujuan satu pemilik untuk transaksi persis ini (nonce ini). Setelah cukup banyak pemilik menyetujuinya (ambang batas tanda tangan Safe), siapa pun dapat mengeksekusinya, dan Safe {delegate|true:melakukan DELEGATECALL ke alamat {to}|false:memanggil alamat {to}}{data|true: dengan data di atas|false:}{paid|true:, lalu membayar pengembalian gas kepada {receiver}: {refund}|false:}.',
	GrantMeansSeaportRestricted:
		'{offerer|true:Pembuat order|false:Zone itu sendiri}, atau siapa pun yang disetujui zone {zone}, dapat mengeksekusi order ini selama masih berlaku (order terbatas, sebagaimana Seaport mendefinisikan FULL_RESTRICTED dan PARTIAL_RESTRICTED) dan menerima setiap butir yang ditawarkan dari pembuat order, asalkan setiap butir imbalan (consideration) dibayarkan kepada penerimanya dalam eksekusi yang sama.',
	GrantMeansSeaportOpen:
		'Siapa pun yang mengeksekusi order ini selama masih berlaku (siapa saja: jenis order tidak membatasinya) menerima setiap butir yang ditawarkan dari pembuat order, asalkan setiap butir imbalan (consideration) dibayarkan kepada penerimanya dalam eksekusi yang sama.',
	GrantMeansCowSell:
		'Sampai order ini kedaluwarsa, solver dapat menyelesaikan (settle) order ini: paling banyak {sell_amount} unit mentah token {sell} (ditambah biaya paling banyak {fee}) dijual untuk paling sedikit {buy_amount} unit mentah token {buy}, dibayarkan kepada {owner|true:pemilik order|false:{to}}.',
	GrantMeansCowBuy:
		'Sampai order ini kedaluwarsa, solver dapat menyelesaikan (settle) order ini: tepat {buy_amount} unit mentah token {buy} dibeli, dibayarkan kepada {owner|true:pemilik order|false:{to}}, dengan paling banyak {sell_amount} unit mentah token {sell} (ditambah biaya paling banyak {fee}).',
	GrantMeansCowKindUnknown:
		'Jenis order ini {kind}, bukan sell maupun buy: kontrak settlement menolaknya.',
	GrantMeansOneInchExtension:
		'Pihak yang boleh mengeksekusi order ini (lihat di atas) dapat, sampai order kedaluwarsa, mengambil aset pembuat order dengan menyerahkan aset yang diminta order; order ini memiliki ekstensi yang dapat mengubah jumlahnya, jadi kurs yang ditandatangani bukan batas (lihat di bawah).',
	GrantMeansOneInch:
		'Pihak yang boleh mengeksekusi order ini (lihat di atas) dapat, sampai order kedaluwarsa, mengambil aset pembuat order dengan menyerahkan aset yang diminta order, sesuai kurs yang ditandatangani; eksekusi sebagian mengambil bagian yang proporsional, kecuali order ini melarang eksekusi sebagian.',
	RestsEip2612: 'token ini menerapkan EIP-2612 sesuai spesifikasi EIP tersebut',
	RestsEip3009: 'token ini menerapkan EIP-3009 sesuai spesifikasi EIP tersebut',
	RestsSafeFallbackHandler:
		'fallback handler Safe ini adalah CompatibilityFallbackHandler milik Safe, sebagaimana dipublikasikan Safe',
	RestsPublishedSource: 'kontrak ini menerapkan hal ini sesuai kode sumber yang dipublikasikannya',
	RestsDaiPermit:
		'token ini menerapkan permit milik DAI (allowed: uint256 terbesar, selain itu 0; expiry 0: tidak kedaluwarsa)',
	RestsPermit2Allowance:
		'kontrak verifikasi adalah Permit2, sebagaimana dipublikasikan (AllowanceTransfer)',
	RestsPermit2Signature:
		'kontrak verifikasi adalah Permit2, sebagaimana dipublikasikan (SignatureTransfer)',
	RestsNotPermit2:
		'kontrak verifikasi berperilaku seperti Permit2, padahal di sini tidak demikian (lihat risikonya)',
	RestsUniswapX:
		'pihak yang diberi izin adalah kontrak {reactor} milik UniswapX sebagaimana dipublikasikan, di alamat yang dicantumkan UniswapX untuk jaringan dengan ID {chain} (daftar Elume; apakah kode di alamat itu memang reactor ini tidak diperiksa di sini){canonical|true:|false:, dan kontrak verifikasi berperilaku seperti Permit2, padahal di sini tidak demikian (lihat risikonya)}',
	RestsSafeVersion:
		'Safe di alamat verifikasi adalah Safe versi 1.1.1 atau lebih baru, sebagaimana dipublikasikan',
	RestsSeaport: 'kontrak verifikasi adalah Seaport, sebagaimana dipublikasikan',
	RestsNotSeaport:
		'kontrak verifikasi berperilaku seperti Seaport, padahal di sini tidak demikian (lihat risikonya)',
	RestsCow:
		'kontrak verifikasi adalah kontrak settlement CoW Protocol, sebagaimana dipublikasikan (GPv2Order)',
	RestsNotCow:
		'kontrak verifikasi berperilaku seperti kontrak settlement CoW Protocol, padahal di sini tidak demikian (lihat risikonya)',
	RestsOneInch:
		'kontrak verifikasi adalah router 1inch, dan maker traits order ini disusun sesuai MakerTraitsLib yang dipublikasikan protokol tersebut (dibaca dari kode sumbernya, tidak dicocokkan dengan kode yang ada di blockchain)',
	RestsNotOneInch:
		'kontrak verifikasi berperilaku seperti router 1inch, padahal di sini tidak demikian (lihat risikonya)',
	OrderPaysTheOfferer:
		'Untuk {n} item yang diberikannya, order ini membayar pembuat order {back}, sesuai yang ditandatangani. Harga tidak diketahui di sini: bandingkan nilai item-item itu dengan jumlah tersebut.',
	SigDeadlineFarOff:
		'Tenggat tanda tangan ini adalah {time}: sampai saat itu, tanda tangan ini dapat dikirimkan kapan saja sampai nonce-nya terpakai.',
	CancelPermitNonce:
		'Sampai dikirimkan, tanda tangan ini dapat dipakai hingga tenggatnya. Mengatur allowance ke 0 tidak membatalkannya: itu membiarkan nonce permit pemilik apa adanya, sehingga tanda tangan ini masih dapat dikirimkan sesudahnya. Hanya memakai habis nonce itu yang membatalkannya: mengirimkan permit lain milik pemilik dengan nonce yang sama (EIP-2612 dan DAI tidak mendefinisikan fungsi untuk membatalkan permit).',
	CancelPermit2Allowance:
		'Sampai dikirimkan, tanda tangan ini dapat dipakai hingga tenggatnya. Mencabut allowance Permit2 (approve ke 0, atau lockdown) tidak membatalkannya: keduanya tidak mengubah nonce yang ditandatanganinya, dan mengirimkannya sesudahnya akan menetapkan allowance lagi. {function} milik Permit2, dikirim dari akun penanda tangan, membatalkannya dengan memajukan nonce itu.',
	CancelPermit2Unordered:
		'Sampai dipakai, tanda tangan ini dapat digunakan hingga tenggatnya, allowance mana pun yang dicabut. {function} milik Permit2, dikirim dari akun penanda tangan, membatalkannya dengan menandai nonce-nya sebagai terpakai.',
	SafeModuleActsAlone:
		'Panggilan ini mengaktifkan {module} sebagai modul Safe: sejak saat itu alamat tersebut dapat mengeksekusi transaksi apa pun dari Safe (execTransactionFromModule), memindahkan apa saja yang dipegangnya, tanpa tanda tangan pemilik mana pun, sampai modul itu dinonaktifkan.',
	UxEveryOutputToOthers:
		'Setiap output membayar alamat lain, tidak satu pun ke penanda tangan: {outputs}.',
	UxOutputTo: 'paling sedikit {amount} token {token} ke {to}',
	FormatNotContractDetail:
		'Pesan ini berformat {what}, tetapi domainnya menyebut {at}, bukan kontrak kanonik {what}. Hanya kode di {at} yang menentukan apa yang dilakukan tanda tangan ini di sana.',
	RecipientNotSigned:
		'Spender ({spender}) menentukan ke mana token pergi saat memakai tanda tangan ini.',
	WitnessSigned: 'sebuah {kind}, ditampilkan di pesan di atas',
	WitnessNotInterpreted:
		'Witness ({kind}) ditandatangani bersama transfer ini; apa yang dijanjikannya (sebuah order, output-nya, penerimanya) ditentukan oleh kode spender dan tidak ditafsirkan di sini.'
} satisfies Partial<Record<MsgKey, Template>>;
